"""Matched city render costs. Use a clean Push 2 checkout with npm ci as control.
Both sides use the same local game loop, seed, fixed-step poses, NPC rigs,
crowd settings, antialiasing and shadow settings. Times include a one-pixel
WebGL readback in both builds to wait for submitted work. This deliberately
serializes GPU work. It does not measure phone FPS or production sessions.
"""
import argparse,json,math,os,shutil,subprocess,time
from pathlib import Path
from statistics import median
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument('control',type=Path)
parser.add_argument('out',type=Path)
parser.add_argument('--frames',type=int,default=36)
parser.add_argument('--warmup',type=int,default=7)
parser.add_argument('--cities',nargs='+',default=['malmo','stockholm'])
parser.add_argument('--reverse',action='store_true')
args=parser.parse_args()
args.out.mkdir(parents=True,exist_ok=True)
stepper=Path('tools/discovery-check.py').read_text().split('stepper = """')[1].split('"""')[0]
start=time.monotonic()
def log(*a):print(round(time.monotonic()-start,1),*a,flush=True)
setup="""
  const stock=stockActive
  const scene=stock?{x:7962.77,z:8011.25,a:-1.195,pitch:-.203}:{x:-23.20,z:36.32,a:-.628,pitch:-.147}
  const angle=scene.a+.103
  if(stock&&!arriveStockholm({...stockholmStop('STO-SERGELS-TORG'),spawn:[scene.x,scene.z],pitch:scene.pitch,yaw:angle}))throw Error('No safe landing')
  Object.assign(player,{x:scene.x,z:scene.z,angle:angle+Math.PI,level:0})
  displayYaw=yaw=angle;pitch=scene.pitch
  // Put the two existing guest rigs in frame on the control too. New
  // objects, their effects and the selectable car stay candidate-only.
  for(const [i,id] of ['huang','trump'].entries()){
    const p=outside.people.find(o=>o.guest===id),u=i?1.24:-1.24,d=1.8,a=scene.a
    p.leaveDaily?.();p.daily=null;p.walker=false;p.initialDirection=0
    p.home=[scene.x+u*Math.cos(a)-d*Math.sin(a),scene.z-u*Math.sin(a)-d*Math.cos(a),a+(i?-.46:.46)]
    matchGuest(p)
  }
  window.seedGame(93)
  const gl=renderer.getContext(),pixel=new Uint8Array(4)
  window.profileRoute=(i,n)=>{
    const t=i/n,a=angle+.315*Math.sin(2*Math.PI*t)
    const u=.46*Math.sin(2*Math.PI*t),d=.39*(1-Math.cos(2*Math.PI*t))
    player.x=scene.x+u*Math.cos(angle)+d*Math.sin(angle)
    player.z=scene.z-u*Math.sin(angle)+d*Math.cos(angle)
    displayYaw=yaw=a;pitch=scene.pitch+.041*Math.sin(4*Math.PI*t)
    const before=performance.now()
    runFrame(last+40)
    const submitted=performance.now()
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    const done=performance.now()
    if(gl.isContextLost())throw Error('Context lost')
    const visible=outside.people.filter(o=>o.g.visible)
    return {ms:done-before,submit:submitted-before,calls:renderer.info.render.calls,tris:renderer.info.render.triangles,
      pose:[...camera.position.toArray(),...camera.quaternion.toArray()].map(k=>+k.toFixed(5)),
      rigs:outside.people.length,visible:visible.length,guests:visible.filter(o=>o.guest).length,
      settings:[gl.drawingBufferWidth,gl.drawingBufferHeight,gl.getContextAttributes().antialias,renderer.shadowMap.enabled,renderer.shadowMap.type]}
  }
"""
def compile_at(root):
    source=(root/'src/game.js').read_text()
    marker="  renderer.setAnimationLoop((now) => {"
    assert source.count(marker)==1
    source="import {resetActor as matchGuest} from './people.js'\n"+source.replace(marker,setup+marker)
    cmd=['../node_modules/.bin/esbuild','--bundle','--minify','--loader:.gz=binary','--loader:.zip=binary','--loader:.md=text','--loader:.webp=dataurl','--loader:.svg=dataurl']
    return subprocess.check_output(cmd,cwd=root/'src',input=source.encode())

def check(root,build,city):
    bundle=compile_at(root)
    def route(r):
        u=urlparse(r.request.url)
        if u.hostname!='compare.invalid':return r.abort()
        if u.path=='/game.js':return r.fulfill(body=bundle,content_type='text/javascript')
        if u.path.startswith('/api/') or u.path=='/session-active':return r.fulfill(json={'places':[],'signed':False})
        return r.fulfill(path=root/'dist'/(u.path.lstrip('/') or 'index.html'))
    ctx=browser.new_context(viewport=dict(width=640,height=360),device_scale_factor=1,service_workers='block')
    ctx.route('**/*',route)
    p=ctx.new_page()
    p.set_default_timeout(390000)
    issues=[]
    p.on('pageerror',lambda e:issues.append(str(e)))
    p.add_init_script('('+stepper+')()')
    p.add_init_script('window.seedGame=s=>{Math.random=()=>((s=(1664525*s+1013904223)>>>0)/4294967296)};seedGame(791)')
    name=build+'-'+city
    log(name,'loading')
    try:
        p.goto('https://compare.invalid/?test&area='+('core' if city=='malmo' else 'STO-SERGELS-TORG'))
        p.locator('#loadingScreen').wait_for(state='hidden')
        assert not issues and not p.locator('#recovery').is_visible(),issues
        results=[]
        for i in range(-args.warmup,args.frames):
            data=p.evaluate('([i,n])=>profileRoute(i,n)',[i,args.frames])
            if i>=0:results.append(data)
            if i%12==0:log(name,i,round(data['ms'],1),'ms',data['visible'],'visible')
        assert not issues,issues
        (args.out/(name+'.json')).write_text(json.dumps(results))
        def summary(field):
            seq=sorted(r[field] for r in results)
            return [round(f,2) for f in (min(seq),median(seq),seq[math.ceil(.95*len(seq))-1],max(seq))]
        log(name,'summary min/median/p95/max',{k:summary(k) for k in ['ms','submit','calls','tris','rigs','visible','guests']},'over50',sum(r['ms']>50 for r in results))
        return results
    finally:ctx.close()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
       args=['--enable-unsafe-swiftshader','--disable-background-networking','--disable-extensions','--disable-sync','--no-default-browser-check'])
    log(browser.version)
    try:
        for i,city in enumerate(args.cities):
            pairs=[(args.control,'push2'),(Path('.'),'push3')]
            if bool(i%2)!=args.reverse:pairs.reverse()
            first,second=[check(root,build,city) for root,build in pairs]
            for a,b in zip(first,second):
                assert a['settings']==b['settings'] and a['pose']==b['pose'],(a,b)
                assert a['rigs']==b['rigs'],(a['rigs'],b['rigs'])
            log(city,'matched cameras, crowds and settings',first[0]['settings'])
    finally:browser.close()
