"""Inspect a Base Reality draft in the game from its original, trusted kit.
Offline by default. Local screenshots, input traces and measurements are private.
Run with --refresh only when explicitly authorized to read a public release.
"""
import argparse, base64, gzip, hashlib, io, json, math, os, platform, shutil
import subprocess, sys, tempfile, time
from pathlib import Path
from urllib.parse import urlsplit

STAMP = None
# STAMP RELEASE HERE
FILES = ('index.html', 'style.css', 'game.js', 'registry')
HOSTS = {'https://base-reality-first-three.claynoodle64.chatgpt.site',
         'https://malmo-junction.claynoodle64.chatgpt.site'}
LOCAL = 'https://draft.invalid'
digest = lambda b: hashlib.sha256(b).hexdigest()

def read(name, limit=2000000):
    p = Path(name)
    if p.is_symlink() or p.stat().st_size > limit:
        raise ValueError('Unsafe or oversized local file: '+str(name))
    return json.loads(p.read_bytes())

def verify(data, manifest):
    if set(data) != set(FILES) or manifest['basis']['renderer'] != manifest['hashes']['game.js']:
        raise ValueError('Incomplete release manifest or wrong renderer stamp')
    for key in FILES:
        if len(data[key]) != manifest['sizes'][key] or digest(data[key]) != manifest['hashes'][key]:
            raise ValueError('Release mismatch in '+key+'; use a fresh, complete ZIP')
    return data

def local_release(manifest):
    if STAMP is None or any(manifest.get(k) != v for k,v in STAMP.items()) or not manifest.get('offline'):
        raise ValueError('Missing or changed release stamp. Export a complete Build Kit from the game.')
    if digest(Path('contract.mjs').read_bytes()) != STAMP['basis']['schema']:
        raise ValueError('Checker does not match the game in this kit.')
    data = {}
    for key in FILES:
        p = Path('viewer')/(key+'.gz')
        try:
            if p.is_symlink() or p.stat().st_size > 24000000:
                raise ValueError('Invalid cache')
            with gzip.open(p, 'rb') as f:
                data[key] = f.read(STAMP['sizes'][key]+1)
        except Exception as e:
            raise ValueError('Missing or corrupt '+str(p)+'. Re-extract the original ZIP.') from e
    return verify(data, STAMP)

def refresh(manifest):
    # Not reached in the default path. No cookies, credentials, query, draft,
    # user labels or photos. No download is allowed to replace a pinned file.
    import urllib.request
    origin = manifest['origin']
    if origin not in HOSTS:
        raise ValueError('Refresh requires a trusted public game origin.')
    class PinnedHost(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *args, **kwargs):
            raise ValueError('Release redirect refused')
    client = urllib.request.build_opener(PinnedHost())
    def get(path, limit):
        with client.open(origin+path, timeout=16) as res:
            if res.status != 200: raise ValueError('Bad release response')
            payload = res.read(limit+1)
            if len(payload) > limit: raise ValueError('Oversized game part')
            return payload
    current = json.loads(get('/api/creator/core', 4_000_000))
    data = {}
    for name in FILES:
        parts = current['parts'][name]
        if len(parts) > 16: raise ValueError('Unexpected chunk count')
        buf = io.BytesIO()
        for i,(_,_,n,sha) in enumerate(parts):
            if len(sha)!=64 or any(c not in 'abcdef0123456789' for c in sha) or not 1<=n<=4000000:
                raise ValueError('Invalid release part')
            chunk=get('/api/creator/bytes/'+sha+'/'+name+'/'+str(i),n)
            if digest(chunk)!=sha: raise ValueError('Newer game failed verification')
            buf.write(chunk)
        data[name]=buf.getvalue()
    verify(data,current)
    if current['basis'] != STAMP['basis']:
        for name, source in current['reference'].items():
            p=Path(name)
            if p.suffix!='.js' or p.is_absolute() or '..' in p.parts or p.parts[0]!='src':
                raise ValueError('Unexpected reference path')
            out=Path('views/current')/p
            out.parent.mkdir(parents=True,exist_ok=True)
            out.write_text(source,encoding='utf-8')
    return data,current['basis']

def ready(args, report):
    m=read('release.json')
    report['stage']='release verification'
    data=local_release(m)
    report.update(kit=m['basis'],used=m['basis'],release='verified export',externalRequests=[],blockedWrites=[])
    if args.refresh:
        report['stage']='authorized read of current release'
        data,report['used']=refresh(m)
        report['release']='verified refresh'
    report['stage']='local tools'
    if sys.version_info<(3,9): raise RuntimeError('Python 3.9+ required.')
    node=shutil.which('node')
    if not node: raise RuntimeError('No Node.js. Use a host with Node 24 for the checker.')
    report['node']=subprocess.check_output([node,'--version'],text=True,timeout=12).strip()
    if int(report['node'][1:].split('.')[0])<18: raise RuntimeError('Use Node 18 or later. Tested with Node 24.')
    with tempfile.TemporaryFile() as f: f.write(b'local scratch')
    report['python']=platform.python_version()
    report['diskFreeMiB']=shutil.disk_usage('views').free//1048576
    memory=Path('/proc/meminfo')
    if memory.is_file():
        for line in memory.read_text().splitlines():
            if line.startswith('MemAvailable:'):report['hostAvailableMiB']=int(line.split()[1])//1024
    try:
        from importlib.metadata import version
        from playwright.sync_api import sync_playwright
        report['playwright']=version('playwright')
    except ImportError as e:raise RuntimeError('Use a host with Python Playwright and local Chromium. No runtime was downloaded.') from e
    print(report['release'], report['used']['renderer'][:12],flush=True)
    return data,sync_playwright

def run(args,report):
    data,sync_playwright=ready(args,report)
    report['stage']='Chromium'
    with sync_playwright() as pw:
        exe=os.getenv('CHROMIUM') or shutil.which('chromium') or pw.chromium.executable_path
        if not Path(exe).is_file():raise RuntimeError('No Chromium. Set CHROMIUM to a local Chromium executable.')
        browser=pw.chromium.launch(executable_path=exe,args=['--enable-webgl','--enable-unsafe-swiftshader',
           '--disable-accelerated-2d-canvas','--disable-gpu-rasterization',
           '--disable-background-networking','--disable-sync','--no-first-run','--disable-component-update',
           '--host-resolver-rules=MAP * ~NOTFOUND','--disable-dev-shm-usage'])
        report.update(chromium=browser.version,stage='WebGL 2')
        pre=browser.new_context(offline=True,service_workers='block')
        probe=pre.new_page()
        report['gpu']=probe.evaluate("""()=>{
          const gl=document.createElement('canvas').getContext('webgl2')
          if(!gl)return ''
          const ext=gl.getExtension('WEBGL_debug_renderer_info')
          return gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)
        }""")
        pre.close()
        if not report['gpu']:raise RuntimeError('WebGL 2 unavailable. Use Chromium with WebGL 2 or software WebGL.')
        if args.preflight:
            report['status']='ready for local rendering'
            print('PASS preflight, exact game and checker, offline Chromium, WebGL 2:',report['gpu'])
        else:
            report['stage']='private import'
            package=read('place.br.json',1048576)
            report['package']=digest(Path('place.br.json').read_bytes())
            report['format']=package.get('format')
            # No site API, even for an installed city. Use public footprint
            # masks saved in this export, never cookies or a live catalogue.
            nearby=read('map.json',6000000).get('nearby',[])
            render(browser,data,package,args,report,nearby,pw.devices["Pixel 7"]["user_agent"] if args.mobile else None)
            if report['externalRequests'] or report['errors']:raise RuntimeError('Unexpected external request or game error. Inspect the local report.')
            if not report['captures']: raise RuntimeError('No capture. Visual review blocked.')
            report['status']='captured, requires visual review'
        browser.close()

def render(browser,data,package,args,report,nearby,ua=None):
    def serve(r):
        u=urlsplit(r.request.url)
        if u.scheme!='https' or u.netloc!='draft.invalid':
            report['externalRequests'].append(u.hostname or u.scheme)
            return r.abort()
        if r.request.method!='GET':
            report['blockedWrites'].append(u.path)
            return r.abort()
        if u.path=='/seed':
            return r.fulfill(content_type='text/html',body='<!doctype html><title>Local draft</title>')
        if u.path in ('/','/index.html','/game.js','/style.css','/api/creator/registry'):
            k=u.path.split('/')[-1] or 'index.html'
            mime={'index.html':'text/html; charset=utf-8','game.js':'text/javascript','style.css':'text/css','registry':'application/gzip'}
            return r.fulfill(content_type=mime[k],body=data[k])
        if u.path.startswith('/api/') or u.path=='/session-active':
            return r.fulfill(json={'places':nearby,'notices':[],'signed':False,'profile':None})
        return r.abort()
    vp={'width':390,'height':844} if args.mobile else {'width':1040,'height':650}
    ctx=browser.new_context(viewport=vp,has_touch=args.mobile,is_mobile=args.mobile,user_agent=ua,
            device_scale_factor=1,offline=True,service_workers='block')
    ctx.route('**/*',serve)
    report.update(viewport=vp,devicePixelRatio=1,device='touch emulation' if args.mobile else 'desktop browser',errors=[])
    page=ctx.new_page()
    page.on('pageerror',lambda e: report['errors'].append(str(e)[:250]))
    page.on('console',lambda msg:report['errors'].append(msg.text[:240]) if msg.type=='error' and ('Game frame' in msg.text or 'Shader Error' in msg.text) else None)
    page.set_default_timeout(240000)
    if args.mobile:page.add_init_script("Object.defineProperty(navigator,'maxTouchPoints',{value:5})")
    page.goto(LOCAL+'/seed')
    page.evaluate("""pkg=>new Promise((ok,no)=>{
       const r=indexedDB.open('base-reality.creator',1)
       r.onupgradeneeded=()=>r.result.createObjectStore('builds',{keyPath:'id'})
       r.onerror=no
       r.onsuccess=()=>{
         const t=r.result.transaction('builds','readwrite')
         t.objectStore('builds').put({id:'kit-test',package:pkg,trial:true})
         t.oncomplete=()=>{r.result.close();ok()};t.onabort=no
       }
    })""",package)
    t=time.monotonic()
    # This isolated offline render is a QA session. Do not invite a replay,
    # grant consent, or let a prompt cover the draft and controls.
    page.goto(LOCAL+'/?draft=kit-test&qa=owner',wait_until='domcontentloaded')
    print('Opening private draft. Cold software WebGL may take several minutes.',flush=True)
    page.wait_for_function("() => !!window.brDraftViews || document.querySelector('#loadingScreen')?.hidden || document.querySelector('#recovery')?.hidden===false",timeout=600000,polling=280)
    if not page.evaluate('!!window.brDraftViews'):
        raise ValueError('No valid mounted draft. '+page.locator('body').inner_text()[:320])
    report.update(stage='captures',loadSeconds=round(time.monotonic()-t,2))
    play='window.brDraftViews.play'
    state=lambda:page.evaluate(play+'.state()')
    advance=lambda frames,paint=True:page.evaluate('a=>'+play+'.advance(a,48,'+('true' if paint else 'false')+')',frames)
    out=args.out
    def hud(key):
        if page.locator('#traceInvite').is_visible():
            raise ValueError('Replay prompt over offline kit viewer')
        page.screenshot(path=out/(key+'.jpg'),quality=92,type='jpeg',timeout=200000)
        report['captures'].append({'file':key,'hud':True,**state(),**image_record(out,key)})
    hud('input-arrival' if args.interactions else 'arrival')
    def snap(key,point):
        result=page.evaluate('a=>window.brDraftViews.capture(...a)',[key,point])
        data=base64.b64decode(result.pop('image').split(',')[1])
        if len(data)<1900:raise ValueError('Blank or incomplete frame: '+key)
        (out/(key+'.jpg')).write_bytes(data)
        report['captures'].append({**result,**image_record(out,key)})
        print(key,result['triangles'],'triangles',flush=True)
    poses=page.evaluate('window.brDraftViews.poses')
    roofs=page.evaluate('window.brDraftViews.roof')
    report.update(marks=poses,roofMarks=roofs)
    if args.navigation or args.debug:
        report['geometry']=page.evaluate(play+'.targets()')
    if not args.only and not args.interactions:
        for key,point in poses.items():snap(key,point)
    for i,point in enumerate((args.pose or [])+(args.view or [])):snap('local-'+str(i+1),point)
    if args.roof and roofs:snap('roof',roofs[0])
    if args.roof and not roofs:report['roof']='No safe landing in this draft'
    if args.panorama:
        origin=(args.pose or args.view or [poses['eye']])[0]
        if args.roof and roofs:origin=roofs[0]
        fov=2*math.atan(math.tan(math.radians(65)/2)*vp['width']/vp['height'])
        count=max(8,math.ceil(math.tau/(.90*fov)))
        for k in range(count):
            mark=[*origin];mark[2]+=k*math.tau/count
            snap('bearing-'+str(k).zfill(2),mark)
    report['stage']='input'
    if args.start:
        page.evaluate('a=>'+play+'.start(a)',args.start)
        hud('approach')
    if args.interactions or args.steps:
        script=read(args.steps,32000) if args.steps else [['forward',10]]
        replay(page,script,args,state,advance,hud,report)
    if 'geometry' in report:
        report['stage']='movement diagram'
        navigation(out,report,package)
    ctx.close()

def replay(page,script,args,state,advance,hud,report):
    if not isinstance(script,list) or not 1<=len(script)<=120:raise ValueError('Provide a list of 1–120 steps')
    steps=report['steps']=[]
    report['input']='incomplete'
    # Keep two physical CDP touch gestures 120 ms apart on the page
    # clock, even under a busy software GPU. Input, hit testing and the
    # actual 255 ms recognizer all stay game-owned. Never use as FPS.
    if args.mobile:
        if not hasattr(page,'clock'):raise RuntimeError('Touch replay needs Playwright 1.45+ with Clock. Static views still work.')
        start=time.time()
        page.clock.install(time=start)
        page.clock.pause_at(start+30)
        report['inputClock']='Playwright Clock for touch, 120 ms tap interval'
    for k,row in enumerate(script):
        if not isinstance(row,list) or not row:raise ValueError('Expected [verb, frames] or [expect, key, value]')
        verb=row[0]
        before=state()
        n=1
        if verb in ('expect','distance','cross'):
            if verb=='expect':
                passed=len(row)==3 and row[1] in before and before[row[1]]==row[2]
            else:
                last=next((s for s in reversed(steps) if s['input'][0] in ('forward','reverse','mark','reset')),None)
                if not last or last['input'][0] not in ('forward','reverse'):
                    raise ValueError('Place '+verb+' immediately after moving')
                if verb=='distance':
                    passed=len(row)==2 and 0<row[1]<=250 and math.dist(last['before']['local'],last['state']['local'])>=row[1]
                else:
                    chain=[]
                    for x,z,h,support,blocked,*_ in last['trace']:
                        if not chain or support!=chain[-1]:chain.append(support)
                    passed=len(row)>=3 and row[1:]==chain
            if not passed:raise ValueError('Expectation failed '+str(row)+' with '+str(before)[:380])
            steps.append({'input':row,'before':before,'state':before,'trace':[],'asserted':True})
            continue
        elif verb in ('mark','look'):
            if verb=='mark':
                page.evaluate('a=>brDraftViews.play.start(a,false)',row[1:])
            else:
                page.evaluate('a=>brDraftViews.play.look(...a)',row[1:])
        elif verb in ('forward','reverse','wait'):
            n=row[1]
            if not isinstance(n,int) or not 1<=n<=250:raise ValueError('Step requires 1–250 frames')
        elif verb in ('primary','alternate'):
            x,y=row[1:] if len(row)==3 else [v/2 for v in page.viewport_size.values()]
            if args.mobile:
                page.touchscreen.tap(x,y)
                if verb=='alternate':
                    page.clock.fast_forward(120)
                    page.touchscreen.tap(x,y)
                page.clock.fast_forward(390)
            else:page.mouse.click(x,y,button='right' if verb=='alternate' else 'left')
        elif verb in ('reset','leaveCar','exit'):
            button=page.locator('#'+verb)
            if args.mobile:
                bb=button.bounding_box(timeout=15000)
                if not bb:raise ValueError('Button not visible for '+verb)
                page.touchscreen.tap(bb['x']+bb['width']/2,bb['y']+bb['height']/2)
                page.clock.fast_forward(360)
            else:button.click(timeout=15000)
        elif verb=='shot':pass
        else:raise ValueError('Unsupported local input: '+str(verb))
        moving=verb in ('forward','reverse')
        if moving:
            key='w' if verb=='forward' else 's'
            if args.mobile:
                cdp=page.context.new_cdp_session(page)
                def finger(event,offset):
                    cdp.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':[] if event=='touchEnd' else [{'id':1,'x':91,'y':626+offset}]})
                finger('touchStart',0);finger('touchMove',-43 if key=='w' else 43)
            else:page.keyboard.down(key)
        try:
            result=advance(n,verb=='shot' or all(v and v[0] in ('expect','distance','cross') for v in script[k+1:]))
        finally:
            if moving:
                if args.mobile:finger('touchEnd',0);cdp.detach()
                else:page.keyboard.up(key)
        if args.mobile and verb in ('mark','wait','forward','reverse'):page.clock.fast_forward(n*48)
        if verb=='shot':hud('step-'+str(k))
        steps.append({'input':row,'before':before,**result})
        print(k,verb,result['state']['local'],result['state'].get('primary',''),flush=True)
    hud('after-input')
    if not args.steps:
        travelled=math.dist(steps[0]['before']['local'],state()['local'])
        if travelled<.16:raise ValueError('Little forward movement. Check facing and blockers; test a known clear route with --steps.')
        report['input']='forward movement observed; other interactions unverified'
    else:report['input']='steps executed; only explicit expectations asserted'

def image_record(out,key):
    p=out/(key+'.jpg')
    data=p.read_bytes()
    if not data.startswith(b'\xff\xd8') or not data.endswith(b'\xff\xd9') or len(data)<1900:
        raise ValueError('Missing or incomplete capture '+key)
    return {'jpegBytes':len(data),'sha256':digest(data)}

def evidence_file(path,sha,stamp,required):
    try:
        log=read(path,16000000)
        if log['package']!=sha or log['used']!=stamp:raise ValueError('stale package or release')
        if log.get('status')!='captured, requires visual review' or log.get('errors'):
            raise ValueError(log.get('error','incomplete run'))
        records=log.get('captures',[])
        names={r['file'] for r in records}
        missing=set(required)-names
        if missing:raise ValueError('missing '+', '.join(sorted(missing)))
        for item in records:
            name=item['file']
            if not name.replace('-','').isalnum():raise ValueError('invalid capture name')
            if image_record(path.parent,name)['sha256']!=item.get('sha256'):raise ValueError('image changed '+name)
        return log,None
    except Exception as e:
        return None,str(e)[:320]

def verify_actions(steps):
    # Repositioning, a primary press alone and an unchanged HUD label
    # do not establish displacement or a game response.
    moved=0.
    outcomes=[]
    action=None
    for row in steps:
        key=row['input'][0]
        if key in ('mark','reset','exit','leaveCar'):action=None
        if key in ('forward','reverse'):
            a,b=row['before'],row['state']
            if (a['inside']==b['inside'] and a['phase']==b['phase'] and
                bool(a['support'])==bool(b['support'])):
                moved=max(moved,math.dist(a['local'],b['local']))
        if key in ('primary','alternate'):action=row
        if action and row.get('asserted') and key=='expect':
            field=row['input'][1]
            if field in ('action','busy','phase','roof','seat','broken','tagged','direction','support','inside','walkIn','openDoors','brokenPanels','storey','feedback') and (
                action['before'].get(field)!=row['state'].get(field)):
                outcomes.append([action['input'][0],field,row['state'].get(field)])
                action=None
    return round(moved,3),outcomes

def review(practice=False):
    root=Path('views')
    summary={'visual':'requires human comparison','phone':'not measured','independentBuild':'unverified'}
    ok=False
    try:
        m=read('release.json')
        local_release(m)
        sha=digest(Path('place.br.json').read_bytes())
        summary.update(release=m['basis'],package=sha)
        # Import only the authenticated, bundled checker. Do not execute
        # files named in a draft. The game will also derive its own site.
        node=shutil.which('node')
        if not node:raise RuntimeError('No Node.js checker available')
        selection='examples/pavilion.site.json' if practice else 'site.json'
        read(selection)
        read('place.br.json',1048576)
        summary['scope']='fictional rehearsal only • never upload' if practice else 'selected pin'
        cmd=('import {checkPackage} from "./contract.mjs";import {readFileSync as file} from "node:fs";'
             'const read=n=>JSON.parse(file(n,"utf8"));'
             'console.log(JSON.stringify(checkPackage(read("place.br.json"),read(process.argv[1]),false).stats))')
        proc=subprocess.run([node,'--input-type=module','-e',cmd,selection],capture_output=True,timeout=60)
        if proc.returncode:
            msg=next((line for line in proc.stderr.decode(errors='replace').splitlines() if line.startswith('Error:')),'Rerun the checker.')
            raise ValueError('Final checker rejected the file for '+selection+'. '+msg+' For the fictional example only, use --report --practice.')
        summary.update(structure='checked against '+selection,cost=json.loads(proc.stdout))
        ok=True
        for label,target in [('desktop',root),('touch emulation',root/'mobile')]:
            result=summary[label]={}
            shots,error=evidence_file(target/'check.json',sha,m['basis'],['arrival','eye','reverse','overhead'])
            if shots is None:
                ok=False
                result['captures']='unverified • '+error
            else:
                result['captures']=[s['file'] for s in shots['captures']]
                result['resolution']=shots.get('viewport')
                result['startupSeconds']=shots.get('loadSeconds')
                result['peakReportedTriangles']=max(r['triangles'] for r in shots['captures'])
                result['peakReportedCalls']=max(r.get('calls',0) for r in shots['captures'])
                resources=[r['inventory'] for r in shots['captures'] if 'inventory' in r]
                if resources:
                    result['peakResident']={k:max(r[k] for r in resources) for k in ('geometryCount','materialCount','textureCount','geometryBytes','baseTexels')}
                    result['drawingBuffers']=[list(p) for p in sorted({tuple(r['buffer']) for r in resources})]
                result['context']=shots.get('geometry',{}).get('context',{}).get('rendered','not inspected')
            run,reason=evidence_file(target/'inputs.json',sha,m['basis'],['after-input'])
            if run is None:
                ok=False
                result['input']='unverified • '+reason
            else:
                steps=run.get('steps',[])
                actions=sum(row['input'][0] in ('primary','alternate') for row in steps)
                checks=[row['input'] for row in steps if row.get('asserted')]
                displacement,outcomes=verify_actions(steps)
                result.update(input=run.get('input'),actionInputs=actions,assertions=checks,
                              longestMoveMetres=displacement,observedResponses=outcomes)
                if not (outcomes and displacement>=.16):
                    ok=False
                    result['play']='unverified • move at least 0.16 m and assert a changed state after a real action'
                else:result['play']='review the trace • only listed assertions passed'
    except Exception as e:
        ok=False
        summary.update(structure='unverified',reason=str(e)[:500])
    summary['evidence']='captures and probes ready for review' if ok else 'incomplete'
    text=json.dumps(summary,ensure_ascii=False,indent=2)
    (root/'quality.json').write_text(text)
    print(text)
    return 0 if ok else 2

def navigation(out,report,package):
    """Standalone, non-executable plan with local positions, contact
    outlines and measured input traces. No new renderer or web fetch."""
    from html import escape
    bounds=report['geometry']['bounds']
    l,t,r,b=bounds
    side=864/max(r-l,b-t)
    X=lambda x:round(48+(x-l)*side,2)
    Z=lambda z:round(80+(z-t)*side,2)
    content=['<svg xmlns="http://www.w3.org/2000/svg" width="960" height="1040" viewBox="0 0 960 1040">',
             '<rect width="100%" height="100%" fill="#f3f5f3"/>',
             '<g font-family="sans-serif" fill="#143a39" font-size="16"><text x="48" y="31" font-size="22">Local movement and clearances</text>',
             '<text x="48" y="58">+X right · +Z down    /    blue map    /    charcoal contact    /    gold terrace    /    teal walk    /    red rejection</text>',
             '<defs><clipPath id="lot"><rect x="48" y="80" width="%g" height="%g"/></clipPath></defs>'%((r-l)*side,(b-t)*side),
             '<g clip-path="url(#lot)">']
    def route(ps,color,width):
        if not ps:return
        coords=' '.join('%g,%g'%(X(x),Z(z)) for x,z,*_ in ps)
        content.append('<polyline points="%s" stroke="%s" stroke-width="%g" fill="none"/>'%(coords,color,width))
    def poly(s,color,alpha):
        rows=[s['ring'],*(s.get('holes') or [])]
        line=' '.join('M'+' L'.join('%g %g'%(X(x),Z(z)) for x,z in path)+' Z' for path in rows)
        content.append('<path d="%s" fill="%s" fill-opacity="%g" stroke="%s" stroke-width="1.25" fill-rule="evenodd"/>'%(line,color,alpha,color))
    def point(x,z,color,label):
        content.append('<circle cx="%g" cy="%g" r="4" fill="%s"/><text x="%g" y="%g" font-size="12" fill="%s">%s</text>'%(X(x),Z(z),color,X(x)+5,Z(z)-4,color,escape(str(label)[:32])))
    for row in read('map.json',6000000).get('vectors',[]):
        path=row.get('points',[])
        if path:route(path+([path[0]] if 'outline' in row.get('geometry','') else []),'#65a8d7',2)
    geo=report['geometry']
    for block in geo.get('blocks',[]):
        if not block.get('ring'):
            x,z=block['x'],block['z']
            block=dict(block,ring=[[x+i*block['w']*.5,z+j*block['d']*.5] for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))])
        poly(block,'#234051',.24)
    street=package.get('street',{})
    for row in [*street.get('decks',[]),*[q for q in street.get('houses',[]) if q.get('terrace')]]:
        poly(row,'#b17f0c',.16)
        x,z=row['ring'][0]
        point(x,z,'#906117',row['id']+' • '+str(row.get('level',row.get('height')))+' m')
    for detail in geo.get('roofDetails') or []:
        colour='#902f27' if detail['solid'] else '#327268'
        poly(detail,colour,.38)
        point(*detail['ring'][0],colour,detail['kind']+' / '+detail['id'])
    for guard in geo.get('guards') or []:
        route([guard['from'],guard['to']],'#9c390d' if guard['hole'] else '#82592b',1.45)
    for link in geo.get('links') or []:
        for gate in link['gates']:
            route(gate['ends'],'#007439',3.3)
            point(gate['x'],gate['z'],'#007439',link['a']+' ↔ '+link['b'])
    for row in street.get('panels',[]):
        for edge in [*row['net'],*zip(*row['net'])]:
            route([[p[0],p[2]] for p in edge],'#c18355',.62)
    for d in geo.get('doors',[]):
        route([d['at'],d['approach']],'#068565',2)
        point(*d['approach'],'#007059','door')
    for row in geo.get('cityProps',[]):point(*row['at'],'#2b4157',row['id'])
    for item in report.get('steps',[]):
        if item['input'][0] not in ('forward','reverse') or item['before'].get('inside'):continue
        row=item['trace']
        if not row:continue
        route(row,'#00a37d',3)
        x,z,h,support,blocked,*_=row[-1]
        contact=next((v for v in row if v[4] and len(v)>5),None)
        if contact:
            point(*contact[5],'#ba3530',contact[4])
        point(x,z,'#ba3530' if blocked else '#006952',blocked or support or str(round(h,2))+' m')
    content+=['</g>','<text x="48" y="982">Orange lines show panel controls. Blue traces require local source vectors.</text>',
              '<text x="48" y="1010">Check camera contact, other levels and actor movement in the game and input traces.</text></g></svg>']
    (out/'movement.svg').write_text('\n'.join(content))

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument('--offline',action='store_true',help='Use only the local release (default)')
    mode.add_argument('--refresh',action='store_true',help='Optional authorized public read for this run only')
    for flag in ('mobile','panorama','only','roof','interactions','navigation','debug','preflight','report'):
        parser.add_argument('--'+flag,action='store_true')
    parser.add_argument('--pose',type=float,nargs=3,action='append',metavar=('X','Z','YAW'))
    parser.add_argument('--view',type=float,nargs=4,action='append',metavar=('X','Z','YAW','UP'))
    parser.add_argument('--start',type=float,nargs=4,metavar=('X','Z','YAW','DOWN'))
    parser.add_argument('--steps',help='Local JSON input sequence, kept out of the return file')
    parser.add_argument('--practice',action='store_true',help='Check the fictional rehearsal with --report')
    parser.add_argument('--tag',help='New local views subfolder for this run')
    args=parser.parse_args()
    if args.tag and (not args.tag.replace('-','').isalnum() or len(args.tag)>50):parser.error('Use a short alphanumeric tag')
    root=Path('views')
    args.out=root/(args.tag or ('mobile' if args.mobile else 'desktop') if args.mobile or args.tag else '')
    if args.refresh:args.out=args.out/'refresh'
    args.out.mkdir(exist_ok=True,parents=True)
    if args.practice and not args.report:parser.error('--practice can only be used with --report')
    if args.report:return review(args.practice)
    path=args.out/('preflight.json' if args.preflight else 'inputs.json' if args.interactions or args.steps else 'check.json')
    report={'status':'unverified','input':'not run','visual':'requires review','phonePerformance':'not measured','captures':[],'stage':'startup'}
    started=time.monotonic()
    try:
        run(args,report)
        return 0
    except Exception as e:
        report['error']=str(e)[:600]
        print('UNVERIFIED at '+report['stage']+':',report['error'],file=sys.stderr)
        return 1
    finally:
        report['seconds']=round(time.monotonic()-started,2)
        text=json.dumps(report,indent=2)
        path.write_text(text)
        if args.steps and not (args.interactions or args.only or args.preflight):
            (args.out/'check.json').write_text(text)
        print(path,report['status'],'· keep captures private')
if __name__=='__main__':sys.exit(main())
