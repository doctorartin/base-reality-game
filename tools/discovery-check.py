"""Offline browser proof for the stock game, map, Help and owner activity report.

Build first. Python Playwright, Chromium and Node 24 required. No network server.
All browser requests are intercepted in-process. Use --step on CPU-only WebGL
machines to advance the 3D loop manually after the first real draw. The UI,
atlas, collisions and input handlers are the deployed code paths. No FPS claims.
"""
import argparse
import base64
import json
import os
from pathlib import Path
import shutil
import subprocess
import time
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("out", type=Path)
parser.add_argument("--step", action="store_true")
parser.add_argument("--actions", action="store_true", help="Run the real input test on an isolated Malmö door fixture")
parser.add_argument("--only", choices=["desktop", "mobile"])
args = parser.parse_args()
args.out.mkdir(parents=True, exist_ok=True)
dist = Path("dist").resolve()
assert (dist / "server/index.js").exists(), "Run npm run build first"
start = time.monotonic()
events, errors = [], []


def log(*msg):
    print(round(time.monotonic() - start, 1), *msg, flush=True)


def action_build():
    # Instrument the isolated browser response only. No test hooks in dist/.
    source = Path("src/game.js").read_text()
    marker = "  renderer.setAnimationLoop((now) => {"
    assert source.count(marker) == 1
    setup = """
    const entry=doors[0],passer=outside.people[0],log=[]
    function walkBy(dx) {
      Object.assign(passer,{x:entry.x+dx,z:entry.z+1.23,level:0,walker:false,bump:0,action:null})
      passer.g.visible=true
      passer.g.position.x=passer.x
      passer.g.position.z=passer.z
    }
    Object.assign(player,{x:entry.x,z:entry.z+2.17,angle:Math.PI})
    displayYaw=yaw=0
    pitch=.12
    walkBy(1.35)
    for (const id of ['try','roomResume'])el(id).addEventListener('click',()=>log.push(id))
    window.addEventListener('contextmenu',e=>log.push(e.defaultPrevented?'handled':'native'))
    window.testView={
      log, get inside(){return inside},
      close(){editor.close();targets(0)},
      path(){
        const q=new T.Vector3(entry.x,entry.sill+entry.height*.60,entry.z).project(camera)
        return [(q.x+1)*innerWidth/2,(1-q.y)*innerHeight/2]
      },
      check(){
        for(let i=0;i<14;i++){
          walkBy(2.7-i*.185)
          targets(0)
          if(interaction?.target!==entry||near||!outside.scene.getObjectByName('Entry frame').visible||
             passer.body.getObjectByName('Focus contour'))return false
        }
        return dist(passer,player)<dist(entry,player)
      }
    }
    """
    cmd = ["../node_modules/.bin/esbuild", "--bundle", "--minify",
           "--loader:.gz=binary", "--loader:.zip=binary", "--loader:.md=text",
           "--loader:.webp=dataurl", "--loader:.svg=dataurl"]
    return subprocess.check_output(cmd, cwd="src", input=source.replace(marker, setup + marker).encode())


def check_actions(p, ctx, kind):
    mobile = kind == "mobile"
    p.goto("https://game.invalid/?area=core")
    p.locator("#loadingScreen").wait_for(state="hidden")
    assert not p.locator("#recovery").is_visible()
    x, y = p.evaluate("testView.path()")
    log(kind, "entry point", x, y)
    if not mobile:
        p.mouse.move(x, y)
    assert p.evaluate("testView.check()")
    assert p.locator("#primaryName").inner_text() == "Open door"
    assert p.locator("#alternateName").inner_text() == "Edit room"
    assert p.locator("#actionHint").get_attribute("data-input") == ("touch" if mobile else "mouse")
    assert p.locator("#actionHint").evaluate("""el => {
        const r=el.getBoundingClientRect()
        return r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
          document.elementFromPoint(r.left+r.width/2,r.top+r.height/2).id==='view' &&
          [...el.querySelectorAll('button:not([hidden])')].every(e=>getComputedStyle(e).pointerEvents==='auto')
    }""")
    p.screenshot(path=args.out / (kind + "-door.jpg"), quality=95)
    log(kind, "PASS exact door ray under approaching pedestrian, action buttons receive taps and gaps pass through")
    if mobile:
        cdp = ctx.new_cdp_session(p)
        for event, dx in [("touchStart", 0), ("touchMove", 56), ("touchMove", 0), ("touchEnd", None)]:
            points = [] if dx is None else [dict(x=x+dx, y=y)]
            cdp.send("Input.dispatchTouchEvent", dict(type=event, touchPoints=points))
    else:
        p.mouse.down()
        p.mouse.move(x+55, y)
        p.mouse.move(x, y)
        p.mouse.up()
    p.wait_for_timeout(320)
    assert p.evaluate("!testView.inside && !testView.log.length && !document.querySelector('dialog[open]')")
    if mobile:
        p.touchscreen.tap(x, y)
        p.touchscreen.tap(x, y)
    else:
        p.mouse.click(x, y, button="right")
    p.wait_for_timeout(330)
    assert p.locator("#editor").is_visible()
    assert p.evaluate("!testView.inside")
    if not mobile:
        assert p.evaluate("testView.log") == ["handled"]
        p.locator("#roomName").click(button="right")
        assert p.evaluate("testView.log") == ["handled", "native"]
    else:
        assert p.evaluate("testView.log") == []
    p.evaluate("testView.close()")
    if mobile:
        p.touchscreen.tap(x, y)
        assert not p.evaluate("testView.inside")
    else:
        p.mouse.click(x, y)
    p.wait_for_timeout(380)
    assert p.evaluate("testView.inside && testView.log.filter(x=>x==='try').length===1")
    assert not p.locator("#editor").is_visible()
    assert not errors, errors
    log(kind, "PASS drag cancelled, alternate only, single entry", p.evaluate("testView.log"))


fixture = action_build() if args.actions else None


def intercept(route):
    req = route.request
    url = urlparse(req.url)
    if url.hostname != "game.invalid":
        errors.append("Unexpected external request")
        return route.abort()
    path = url.path
    if fixture and path == "/game.js":
        return route.fulfill(content_type="text/javascript", body=fixture)
    if path.startswith("/api/") or path == "/session-active":
        headers = {k: v for k, v in req.headers.items()
                   if k in ["origin", "content-type", "x-junction", "x-visit"]}
        payload = dict(path=path + ("?" + url.query if url.query else ""),
                       headers=headers, method=req.method, body=req.post_data)
        worker.stdin.write(json.dumps(payload) + "\n")
        worker.stdin.flush()
        result = json.loads(worker.stdout.readline())
        body = base64.b64decode(result["data"])
        if result["status"] >= 400:
            errors.append((path, result["status"], body[:90]))
        if path == "/api/event":
            signal = req.post_data_json
            if "platform" in signal:
                event = (signal["platform"], signal["input"], signal["kind"])
                if event not in events:
                    log("signal", *event)
                events.append(event)
        return route.fulfill(status=result["status"], content_type=result["mime"], body=body)
    path = {"/": "index.html", "/admin": "admin.html"}.get(path, path.lstrip("/"))
    file = (dist / path).resolve()
    if not file.is_relative_to(dist) or not file.is_file():
        errors.append("Unexpected asset " + path)
        return route.abort()
    return route.fulfill(path=file)


# Keep Playwright, map rendering and all other rAFs live. Hold only the recurring
# callback that completes the initial WebGL draw and re-queues itself.
stepper = """() => {
  const request = window.requestAnimationFrame.bind(window)
  let current, pending
  window.requestAnimationFrame = cb => {
    if (cb === current && document.getElementById('loadingScreen')?.hidden) {
      pending = cb
      return -1
    }
    return request(t => {
      current = cb
      try { cb(t) } finally { current = null }
    })
  }
  window.stepGame = () => {
    if (!pending) throw Error('No frame queued')
    const cb = pending
    pending = null
    return new Promise(resolve => {
      window.requestAnimationFrame(cb)
      request(() => resolve(true))
    })
  }
}"""


def session(kind):
    mobile = kind == "mobile"
    w, h = (390, 844) if mobile else (1366, 768)
    ctx = browser.new_context(viewport=dict(width=w, height=h), device_scale_factor=1,
                              is_mobile=mobile, has_touch=mobile, service_workers="block",
                              **({"user_agent": pw.devices["Pixel 7"]["user_agent"]} if mobile else {}))
    ctx.route("**/*", intercept)
    p = ctx.new_page()
    p.set_default_timeout(600000)
    p.on("pageerror", lambda e: errors.append(str(e)))
    if args.step or args.actions:
        p.add_init_script("(" + stepper + ")()")
    log("Fresh", kind, w, h)
    if args.actions:
        check_actions(p, ctx, kind)
        ctx.close()
        return
    p.goto("https://game.invalid/?area=STO-SERGELS-TORG&kit=legacy")  # Classic flow coverage. New default covered in tools/creator/browser.py.
    p.locator("#loadingScreen").wait_for(state="hidden")
    assert not p.locator("#recovery").is_visible()
    assert p.locator("#city").inner_text() == "Stockholm"
    assert p.locator("#walkHint").is_visible() != mobile
    assert p.locator("#globe .mapLabel svg").is_visible()
    assert p.locator("#globe").get_attribute("aria-keyshortcuts")=="M"
    assert p.locator("#globe").get_attribute("aria-label") == "Open map"
    assert not p.locator("#expandMap").is_visible()
    assert not p.locator("dialog[open]").count()

    def frame():
        if args.step:
            p.evaluate("window.stepGame()")
        else:
            p.evaluate("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))")

    def shot(tag):
        p.screenshot(path=args.out / (kind + "-" + tag + ".jpg"), quality=94)
        log(kind, "captured", tag)

    def activate(selector):
        item = p.locator(selector)
        x, y = item.evaluate("""el => {
          const b = el.getBoundingClientRect(), x=b.left+b.width/2, y=b.top+b.height/2
          if (!el.contains(document.elementFromPoint(x,y)) || el.closest('button')?.disabled)
            throw Error('Not a usable hit target ' + el.id)
          return [x,y]
        }""")
        if mobile:
            p.touchscreen.tap(x, y)
        else:
            p.mouse.click(x, y)

    def open_map():
        p.locator("#picker").wait_for(state="visible")
        p.locator("#expandMap:enabled").wait_for(state="visible")
        p.wait_for_function("document.getElementById('plan').width > 300")
        p.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")
        assert p.locator("#expandMap").inner_text().strip() == "Expand the map"
        assert p.locator("#globe").get_attribute("aria-expanded") == "true"

    assert not p.locator("#person,#social,#contact,#firstAction").count()
    shot("entry")
    if p.locator("#hint").is_visible():
        hint = p.locator("#hint").inner_text().lower()
        assert ("click" if mobile else "tap") not in hint, hint
    activate("#globe .mapLabel")
    open_map()
    shot("map")
    activate("#expandMap")
    p.locator("#plotList button").first.wait_for(state="visible")
    assert "Stockholm" in p.locator("#plotIntro").inner_text()
    log(kind, "choices", p.locator("#plotList").all_inner_texts())
    shot("plots")
    activate("#plotList button:first-child")
    assert p.locator("#providers").is_visible()
    assert p.locator("#chatgpt").is_visible() and p.locator("#claude").is_visible()
    assert "Stockholm" in p.locator("#areaType").inner_text()
    shot("builder")
    activate("#unitClose")
    activate("#resume")
    assert p.locator("#globe").get_attribute("aria-expanded") == "false"
    activate("#help")
    assert p.locator("#touchGuide" if mobile else "#keyGuide").is_visible()
    assert not p.locator("#keyGuide" if mobile else "#touchGuide").is_visible()
    controls = p.locator(".actionGuide").inner_text().lower()
    assert all(t in controls for t in (["one tap", "two taps"] if mobile else ["left click", "right click"])), controls
    assert "primary action" in controls and "alternate action" in controls
    shot("help")
    activate("#keyboardMode" if mobile else "#touchMode")
    assert p.locator("#keyGuide" if mobile else "#touchGuide").is_visible()
    activate("#guideMap")
    open_map()
    if not mobile:
        # A movement key in the map cannot be a successful walking step.
        p.keyboard.press("w")
        assert p.locator("#walkHint").is_visible()
    activate("#resume")
    if mobile:
        cdp = ctx.new_cdp_session(p)
        for action, points in [("touchStart", [dict(x=80, y=h-190)]),
                               ("touchMove", [dict(x=80, y=h-260)])]:
            cdp.send("Input.dispatchTouchEvent", dict(type=action, touchPoints=points))
        frame()
        cdp.send("Input.dispatchTouchEvent", dict(type="touchEnd", touchPoints=[]))
    else:
        p.keyboard.press("Shift+m")
        assert not p.locator("#picker").is_visible()
        p.keyboard.press("m")
        open_map()
        activate("#findMap")
        p.locator("#query").fill("m")
        p.keyboard.press("m")
        assert p.locator("#query").input_value() == "mm"
        assert p.locator("#picker").is_visible()
        p.keyboard.press("Escape")
        assert not p.locator("#searchMap").is_visible()
        p.keyboard.press("m")
        assert not p.locator("#picker").is_visible()
        assert p.locator("#walkHint").is_visible()
        if args.step:
            p.keyboard.press("w")
            assert p.locator("#walkHint").is_visible()
            p.keyboard.down("s")
            p.keyboard.down("w")
            frame()
        assert p.locator("#walkHint").is_visible()
        assert ("desktop", "keyboard", "first_move") not in events
        shot("stationary")
        if args.step:
            p.keyboard.up("s")
        else:
            p.keyboard.down("w")
        frame()
        p.keyboard.up("w")
        assert not p.locator("#walkHint").is_visible()
        shot("moved")
    if mobile:
        # Repeat on the dial itself and check the same controls after rotation.
        p.set_viewport_size({"width": h, "height": w})
        activate("#globe")
        open_map()
        shot("landscape-map")
        activate("#expandMap")
        activate("#plotList button:first-child")
        assert p.locator("#providers").is_visible()
    p.wait_for_timeout(300)
    assert (kind, "touch" if mobile else "keyboard", "first_move") in events, events
    assert not errors, errors
    log("PASS", kind)
    ctx.close()


def dashboard():
    ctx = browser.new_context(viewport=dict(width=1366, height=920), service_workers="block")
    ctx.route("**/*", intercept)
    p = ctx.new_page()
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto("https://game.invalid/admin")
    p.locator("#platforms td").first.wait_for()
    report = {}
    for table in ["platforms", "inputs"]:
        rows = p.locator("#" + table + " tr").evaluate_all(
            "rows=>rows.map(row=>Array.from(row.cells,cell=>cell.textContent))")
        report[table] = rows
        log(table, rows)
    panel = p.locator("#controlsReport")
    panel.screenshot(path=args.out / "dashboard.png")
    (args.out / "check.json").write_text(json.dumps(dict(tables=report, stepped=args.step), indent=2))
    for label, *values in report["platforms"][1:]:
        assert label in ["Desktop", "Mobile"]
        count = "1" if not args.only or label.lower() == args.only else "0"
        assert values[:5] == [count] * 5, (label, values)
    by_input = {r[0]: r[1:6] for r in report["inputs"][1:]}
    if args.only != "mobile":
        assert by_input["Keyboard"] == ["1", "1", "1", "0", "0"]
        assert by_input["Mouse"] == ["1", "0", "1", "1", "1"]
    if args.only != "desktop":
        assert by_input["Touch"] == ["1"] * 5
    assert not errors, errors
    ctx.close()
    log("PASS actual UI, Worker activity and dashboard")


with subprocess.Popen(["node", "tools/discovery-worker.mjs"], stdin=subprocess.PIPE,
                      stdout=subprocess.PIPE, text=True) as worker, sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or shutil.which("chromium"),
                                 args=["--enable-unsafe-swiftshader", "--disable-background-networking",
                                       "--disable-extensions", "--disable-dev-shm-usage"])
    try:
        for name in ([args.only] if args.only else ["desktop", "mobile"]):
            session(name)
        if not args.actions:
            dashboard()
    finally:
        browser.close()
        worker.stdin.close()
