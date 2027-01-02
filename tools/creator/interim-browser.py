"""Physical devices are separate. Compare the same V62 data, pin and kit in
fresh Chromium contexts. Persist no packages, build links, traces or accounts.
The test Worker uses throwaway SQLite. BR_CREATOR_PREVIEW=1 npm run build first.
"""
import importlib, io, json, os, re, shutil, subprocess, sys, zipfile
from urllib.parse import urlparse, quote
import browser as h

j=importlib.import_module('journey-browser')
probe="""import {xz as XZ,es as ES} from './malmo/places.js'
// in scene
const tri=XZ(80,1583)
const insideEdge=[1804.58623288,-22.46811736]
let parked
G.atPin=(key,kind)=>{
  if(parked)parked.broken=true
  const p=key==='station'?tri:insideEdge
  if(kind==='car'||kind==='closed'){
    parked={x:p[0],z:p[1],w:kind==='closed'?80:2,d:kind==='closed'?80:4.5,broken:false}
    pavements.push(parked)
  }
  return {cold:!malmo,state:travelBlocked()||'free',original:[player.x,player.z],point:p}
}
G.landingResult=key=>{
  const [x,z]=[player.x,player.z],goal=key==='station'?tri:insideEdge
  const d=Math.hypot(goal[0]-x,goal[1]-z)
  return [mapGround(x,z),mapFree(x,z),Math.round(d*100)/100,Math.round(x*100)/100,Math.round(z*100)/100]
}
G.horn=()=>{
  malmo.field.update(1055,-43.35,true)
  G.cam(...XZ(1055,-43.35))
  return [G.status(),el('buildMode').innerText]
}
"""
def profile(browser,x,release=False):
    s=h.Session(browser,True,release)
    s.device='embedded' if x else 'chrome'
    if x:
        s.ctx.add_init_script("Object.defineProperty(navigator,'userAgent',{value:navigator.userAgent+' TwitterAndroid'})")
        s.p.set_viewport_size(dict(width=390,height=594))
    s.unsafe=[]
    def private(req):
        # Do not log any links, package data or user text in the report.
        if 'kit1-' in req.url or 'kit1-' in str(req.headers) or req.method=='POST' and b'kit1-' in (req.post_data_buffer or b''):
            s.unsafe.append(urlparse(req.url).path)
    s.ctx.on('request',private)
    j.arrange(s)
    s.p.set_default_timeout(110000)
    return s
def excluded(s):
    assert not s.unsafe
    assert not s.steps and not any(p.startswith(('/api/build-checks','/api/journey','/api/trace','/api/replay','/api/creator/reserve','/api/creator/publish')) for p in s.writes),s.writes
    assert not s.bad
def wait_map(s):
    # The release build draws its real WebGL frame on software-rendered CI.
    s.p.wait_for_function("() => !document.querySelector('#creatorMap').dataset.flying",polling=80,timeout=90000)
def open_link(s,url,saved=None):
    # Bypass h.main's URL logging. Let the app handle its ordinary startup.
    assert url.startswith(h.origin+'/?create=area&qa=owner#kit1-')
    s.p.goto(url,wait_until='domcontentloaded',timeout=200000)
    s.ready()
    s.at('#creatorMap[open]').wait_for()
    # A fresh browser must drop the handoff entirely. An issuing browser
    # restores only its own independent, non-authorizing navigation reference.
    if saved is not None:
        with zipfile.ZipFile(io.BytesIO(saved)) as z:
            nav=json.loads(z.read('manifest.json'))['delivery']['navigation']
        assert re.fullmatch(r'[0-9a-f]{32}\.[0-9a-f]{64}',nav)
        s.p.wait_for_function('x=>location.hash==="#br-kit-"+x',arg=nav,timeout=42000)
    else:
        assert '#' not in s.p.url
    assert not any(key in s.p.url for key in ('kit1-','brw_','brr_'))
def clear_map(s,selector):
    # The heading is exact, so move the label rather than the arrow. A
    # clickable centre alone would miss a clipped recenter icon in X.
    assert s.e("""selector=>{
        const el=id=>document.querySelector(id)
        const box=id=>el(id).getBoundingClientRect()
        const area=box(selector),marker=box('#atlasPlayer')
        const shell=box('#atlasShell'),controls=box('#atlasControls')
        const overlap=(a,b)=>a.right>b.left&&a.left<b.right&&a.bottom>b.top&&a.top<b.bottom
        return marker.width>0 && area.width>0 && !overlap(area,marker)
          && !overlap(marker,controls) && !overlap(area,controls)
          && [area,marker,controls].every(q=>q.top>=shell.top-1 && q.left>=shell.left-1 &&
            q.right<=shell.right+1 && q.bottom<=box('#mapSheet').top+1)
          && ['#atlasMe','#atlasPlus','#atlasMinus'].every(id=>{
            const b=box(id)
            return el(id).contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))
          })
    }""",selector),selector
def issue(s):
    s.main('/?qa=owner&area=MMA-FRIISGATAN')
    state=s.e('G.horn()')
    h.log('Player at Hornsgatan',state)
    assert state[1]=='Build here'
    s.click('#buildMode')
    s.at('#kitButton:enabled').wait_for()
    h.settled(s)
    assert 'Hornsgatan' in s.at('#sheetContent').inner_text()
    assert s.at('#changeStreet').is_visible() and s.at('.city-size button:last-child').is_enabled()
    size=s.at('.city-size output')
    first=size.inner_text()
    clear_map(s,'.city-size')
    h.log('Starting area',first)
    s.shot('horn',False)
    s.click('.city-size button:last-child')
    s.at('#kitButton:enabled').wait_for()
    h.settled(s)
    assert size.inner_text()!=first
    h.log('Expanded area',size.inner_text())
    s.click('.city-size button:first-child')
    s.at('#kitButton:enabled').wait_for()
    h.settled(s)
    assert size.inner_text()==first
    # Change area and come back via the actual coordinate search.
    for coords,original in [('55.5947009, 12.992765',False),('55.6092669, 13.0156171',True)]:
        s.click('#changeStreet')
        assert not s.at('#kitButton').count()
        s.at('#findAddress').fill(coords)
        s.click(s.at('#findResults button').first)
        s.at('#kitButton:enabled').wait_for()
        wait_map(s)
        assert s.at('#changeStreet').is_visible()
        assert (first==size.inner_text())==original
    h.log('PASS change area, select another street, return to actual starting outline')
    s.e("""()=>{
      // A prevented download does not throw. There is deliberately no success signal.
      window.attempts=0
      document.addEventListener('click',e=>{
        if(e.target.closest?.('[download]')&&++window.attempts===1)e.preventDefault()
      },true)
    }""")
    attempted=[]
    s.p.on('download',lambda dl:attempted.append(True))
    s.click('#kitButton')
    s.at('#confirmZIP').wait_for(timeout=150000)
    h.settled(s)
    assert not attempted and s.e('attempts')==1
    assert 'Did you get the ZIP?' in s.at('#mapSheet').inner_text()
    assert not s.at('.ai-tiles,#stepAI').count()
    for part in ('#atlasPlus','#atlasMinus','#confirmZIP','#needHelp','#downloadAgain','#uploadFinished'):
        j.dimensions(s,part)
    clear_map(s,'.saved-area')
    s.shot('attempt',False)
    s.click('#needHelp')
    s.at('#copyBuildLink:enabled').wait_for()
    assert 'intent://' in s.at('#externalKit').get_attribute('href')
    assert s.at('#externalKit').evaluate("e=>e.classList.contains('gold')")
    for part in ('#externalKit','#copyBuildLink','#infoRedownload'):j.dimensions(s,part)
    s.shot('recovery',False)
    s.e("""()=>document.querySelector('#externalKit').addEventListener('click',e=>e.preventDefault())""")
    s.click('#externalKit')
    assert 'paste' in s.at('.handoff-feedback').inner_text()
    s.click('#copyBuildLink')
    s.at('.handoff-feedback').filter(has_text='Link copied').wait_for()
    url=s.e('navigator.clipboard.readText()')
    assert '#kit1-' in url and len(url)<1800
    assert len(j.values(s))==1 and j.values(s)[0]['kit']
    s.click('#infoBack')
    data=j.download(s,'#downloadAgain')
    raw,site=j.finish(data)
    assert site['ring']==j.values(s)[0]['ring']
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        survey=json.loads(z.read('map.json'))
        if 'units' in site:
            # Since the universal partition the exact existing unit, not an
            # arbitrary frontage count, is the handoff contract.
            units,_,_,boundary=json.loads(site['selection']['block'][4:])
            assert site['ring']==boundary and len(units)==1
            assert site['units']['ids']==units and site['units']['minutes']<=600
        else:
            street=survey['streetArea']
            assert len(street['buildings'])==1 and len(street['blocks'])==1
            assert sum(bool(a) for a in street['blocks'][0]['sides'])==1
        assert json.loads(z.read('world/index.json'))['selection']==[site['ring']]
        assert len(json.loads(z.read('world/edges.json'))[0]['roads'])>=2
    assert 'Did you get the ZIP?' in s.at('#mapSheet').inner_text()
    filename=s.at('#downloadAgain').get_attribute('title')
    assert filename and not s.at('.ai-tiles a').count()
    s.click('#confirmZIP')
    assert s.at('.build-steps .complete').count()==1
    assert not s.at('#downloadAgain,#needHelp,#externalKit').count()
    s.click('#stepKit')
    assert not s.at('#externalKit').count()
    assert s.at('#downloadAgain').get_attribute('title')==filename
    s.click('#stepAI')
    destinations=s.at('.ai-tiles a').evaluate_all("aa=>aa.map(a=>[a.href,a.target,a.rel])")
    h.log('Public AI destinations',destinations)
    request="I'll attach a Base Reality Builder Kit ZIP. Please unzip it and follow its instructions to build the area. If enabled, send progress and return the finished file to my private preview. Reply with just the preview link on success."
    assert [a[0] for a in destinations]==['https://chatgpt.com/codex/cloud','https://claude.ai/code/new?q='+quote(request)]
    assert s.at('#copyStart').is_visible() and s.at('#copyStart').get_attribute('title')==request
    assert all(target=='_blank' and 'noreferrer' in rel for _,target,rel in destinations)
    assert j.values(s)[0]['zipConfirmed']
    assert not s.at('#confirmZIP').count()
    assert s.at('#howToBuild').is_visible() and s.at('#uploadFinished').is_visible()
    h.settled(s)
    clear_map(s,'.saved-area')
    h.log('PASS short map, heading arrow, area readout and recenter clear at both steps')
    s.shot('ai',False)
    h.log('PASS prevented download, gesture retry, ZIP bytes',len(data),j.digest(data),'link bytes',len(url),'simulated user acknowledgement')
    return url,data,site,raw
def reprepare(s,url,site,data):
    open_link(s,url)
    s.at('#kitButton:enabled').wait_for()
    wait_map(s)
    if site.get('units'):
        # The link is a frozen receipt, not a fresh map tap. Resizing here
        # would silently switch to a different area in the recipient browser.
        assert not s.at('.city-size button:enabled').count()
        assert s.at('#kitButton').is_enabled()
    else:
        assert s.at('.city-size button:last-child').is_enabled()
    assert not j.values(s)
    assert 'Same area' in s.at('#mapSheet').inner_text()
    assert 'Hornsgatan' in s.at('#sheetContent').inner_text()
    s.shot('reopened',False)
    other=j.download(s,'#kitButton')
    _,again=j.finish(other)
    assert site['ring']==again['ring'] and site['selection']==again['selection']
    with zipfile.ZipFile(io.BytesIO(data)) as a,zipfile.ZipFile(io.BytesIO(other)) as b:
        differ=[p for p in a.namelist() if p not in b.namelist() or a.read(p)!=b.read(p)]
        h.log('Independent preparation',len(other),j.digest(other),'ZIP identical',data==other,'different member count',len(differ))
        assert sorted(a.namelist())==sorted(b.namelist())
        # Both profiles must own their own navigation and any private pass.
        # Compare actual geography/engine members, never copy a return key.
        assert 'manifest.json' in differ
        assert set(differ)<=set(['manifest.json','delivery.json','return.key']),differ
        assert json.loads(a.read('manifest.json'))['delivery']['navigation']!=json.loads(b.read('manifest.json'))['delivery']['navigation']
        h.log('PASS geometry and game match, isolated navigation and delivery metadata')
    assert 'Did you get the ZIP?' in s.at('#mapSheet').inner_text()
    s.click('#confirmZIP')
    s.shot('ai',False)
    h.log('PASS isolated fresh Chrome, same selection, site and map')
    excluded(s)
    s.new_tab()
    open_link(s,url,other)
    s.at('.ai-tiles').wait_for()
    assert s.at('.ai-tiles a').count()==2
    s.click('#howToBuild')
    assert len(j.values(s))==1 and j.download(s,'#infoRedownload')==other
    s.click('#infoClose')
    h.log('PASS Chrome also recovers its own ZIP from the original in-app link')
def preview(s,raw,site):
    s.file('#uploadFinished',raw,'returned.br.json')
    s.at('#confirmPreview').wait_for(timeout=33000)
    assert 'Build received · Preview ready' in s.at('#mapSheet').inner_text()
    assert any(d['selection']==site['selection'] and not d.get('kit') and d['status']=='matched' for d in j.values(s))
    h.confirm(s)
    j.play(s)
    assert any(d['selection']==site['selection'] and d['ready'] for d in j.values(s))
    h.log('PASS',s.device,'same file through chooser, matched and private renderer ready')
    excluded(s)
def builder(browser):
    first=profile(browser,True)
    other=None
    current=first
    try:
        url,data,site,raw=issue(first)
        excluded(first)
        first.p.close()
        other=current=profile(browser,False,True)
        reprepare(other,url,site,data)
        preview(other,raw,site)
        other.close()
        other=None
        current=first
        first.new_tab()
        open_link(first,url,data)
        first.at('.ai-tiles').wait_for()
        assert j.values(first)[0]['zipConfirmed']
        first.click('#howToBuild')
        assert j.download(first,'#infoRedownload')==data
        first.click('#infoClose')
        h.log('PASS same profile recovered exact ZIP and step after tab close')
        preview(first,raw,site)
    except Exception:
        if not current.p.is_closed():
            h.log('Visible controls',current.e("document.body.innerText.slice(-730)"))
            current.shot('error',False)
        raise
    finally:
        if other:other.close()
        first.close()
def landing(browser):
    previous=[]
    for x in (True,False):
        s=profile(browser,x)
        try:
            s.main('/?qa=owner&area=STO-SERGELS-TORG')
            results=[]
            first,second=('edge','station') if os.getenv('BR_EDGE_FIRST') else ('station','edge')
            for key,occupant in [(first,'car'),(first,'car'),(first,'clear'),(second,'car'),(second,'clear'),(first,'choose'),(first,'closed')]:
                s.click('#globe')
                s.at('#creatorMap[open] #findAddress').wait_for()
                s.at('#placeMarks button.map-label').first.wait_for(timeout=65000)
                wait_map(s)
                original=s.p.viewport_size
                if x and not results:s.p.set_viewport_size(dict(width=390,height=340))
                s.at('#findAddress').fill('Triangeln station' if key=='station' else '55.593275867, 13.007584123')
                option=s.at('#findResults button').first
                option.wait_for(state='visible')
                cx,cy=option.evaluate("""b=>{
                    const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
                    if(!b.contains(document.elementFromPoint(x,y)))throw Error('Search hit target is obstructed')
                    return [x,y]
                }""")
                s.p.touchscreen.tap(cx,cy)
                s.at('#findPanel').wait_for(state='hidden')
                if x and not results:s.p.set_viewport_size(original)
                wait_map(s)
                s.at('#visitPin:enabled').wait_for()
                if key=='station':assert 'Triangeln' in s.at('#siteName').inner_text()
                start=s.e('a=>G.atPin(...a)',[key,'car' if occupant=='choose' else occupant])
                assert start['cold']==(len(results)==0)
                assert start['state']=='free'
                h.log('Checking',s.device,key,occupant,'cold scene',start['cold'])
                s.click('#visitPin')
                s.p.wait_for_function("""()=>!document.querySelector('#creatorMap').open||
                    document.querySelector('#nearbyPin,#retryLanding')""",polling=100,timeout=170000)
                if occupant in ('choose','closed'):
                    target='#changeLanding' if occupant=='choose' else '#retryLanding'
                    assert s.at(target).inner_text()=='Choose another spot'
                    if occupant=='closed':
                        assert not s.at('#nearbyPin').count()
                        assert 'No safe path' in s.at('#sheetContent').inner_text()
                    s.click(target)
                    s.at('#creatorMap[open][data-mode=play][data-stage=browse]').wait_for()
                    assert start['original']==s.e('G.me.slice(0,2)')
                    assert not s.at('#nearbyPin').count()
                    s.click('#creatorBack')
                    s.at('#creatorMap').wait_for(state='hidden')
                    h.log('PASS',s.device,occupant,'map recovery without moving')
                    continue
                if occupant=='car':
                    h.log('On map',s.at('#sheetContent').inner_text()[:215])
                    assert s.at('#nearbyPin').is_visible() and s.at('#changeLanding').is_visible()
                    assert start['original']==s.e('G.me.slice(0,2)')
                    wait_map(s)
                    if len(results)==0:s.shot(key,False)
                    s.click('#nearbyPin')
                s.at('#creatorMap').wait_for(state='hidden',timeout=34000)
                result=s.e('key=>G.landingResult(key)',key)
                h.log('Landed',s.device,key,occupant,result)
                assert result[0] and result[1]
                if occupant=='car':assert 1<result[2]<=12
                else:assert result[2]<.15
                results.append(result)
            assert results[0]==results[1]
            if previous:assert results==previous
            previous=results
            excluded(s)
            h.log('PASS',s.device,'same named station and edge near/fresh and occupied, explicit approval')
        except Exception:
            s.report()
            s.shot('landing-error',False)
            raise
        finally:s.close()
def gestures(p):
    # The actual canvas, action rail and input code. Chromium dispatches
    # trusted pointer, capture and click events from Android touch input.
    js=subprocess.check_output(['node_modules/.bin/esbuild','--bundle','--log-level=error'],input=b"""
    import {controls} from './src/controls.js'
    import {action,actionHints,choice} from './src/interaction.js'
    const menu=choice({},action('hug','Hug'),action('attack','Punch'))
    const events=window.actions=[]
    const api=window.realInput=controls(el('view'),{paused:()=>false,offer:()=>menu,aim(){},
      act:op=>events.push(op.id),look(){},driving:()=>!!window.wheels})
    const show=actionHints(el)
    show.connect(api);show(menu,true)
    api.actionButton(el('leaveCar'),()=>1,()=>events.push('exit'))
    window.dual=()=>[!!api.gesture.left,!!api.gesture.right,api.gesture.wheel,api.pressingAction]
    """).decode()
    p.set_viewport_size(dict(width=390,height=512))
    p.evaluate("""()=>{
      delete visualViewport.offsetTop;delete visualViewport.height
      window.placeHud()
      el('actionHint').hidden=false
      el('buildProgress').hidden=el('speed').hidden=el('leaveCar').hidden=true
      el('lookStick').classList.remove('floating')
      el('aimCue').classList.remove('shown')
      el('touchGuides').dataset.mode='walk'
    }""")
    p.route(h.origin+'/input-check.js',lambda r:r.fulfill(body=js,content_type='text/javascript'))
    p.add_script_tag(url=h.origin+'/input-check.js')
    assert p.evaluate("innerWidth")==390
    def xy(id):
        return p.evaluate("""id=>{
            const b=el(id),r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
            return [x,y,document.elementFromPoint(x,y)?.closest('button,canvas')?.id]
        }""",id)
    primary=xy('primaryHint')
    alternate=xy('alternateHint')
    assert primary[2]=='primaryHint' and alternate[2]=='alternateHint',(primary,alternate)
    for x,y,_ in [primary,alternate]:p.touchscreen.tap(x,y)
    assert p.evaluate('actions')==['hug','attack'],p.evaluate('actions')
    session=p.context.new_cdp_session(p)
    def event(t,*points):
        session.send('Input.dispatchTouchEvent',dict(type='touch'+t,touchPoints=[
            dict(x=a,y=b,id=i) for i,(a,b) in enumerate(points,1)]))
    x,y=primary[:2]
    event('Start',(x,y))
    p.wait_for_timeout(280)
    assert p.evaluate('realInput.cameraHeld')
    event('Move',(x-42,y-1))
    assert p.evaluate('realInput.gesture.right?.drag&&realInput.gesture.right?.panned'),p.evaluate('realInput.gesture.right')
    event('Move',(x,y))
    event('End')
    assert p.evaluate('!realInput.gesture.held&&!realInput.pressingAction')
    event('Start',(x,y));event('Move',(x-55,y));event('Cancel')
    assert not any(p.evaluate('dual()'))
    leg=xy('moveStick')
    assert leg[2]=='view',leg
    left=leg[:2];forward=[left[0],left[1]-45]
    event('Start',left);event('Move',forward)
    assert p.evaluate('dual()[0]'),p.evaluate('dual()')
    event('Start',forward,(x,y))
    assert p.evaluate('dual()[3]'),p.evaluate('dual()')
    event('Move',forward,(x-44,y))
    p.evaluate('()=>new Promise(requestAnimationFrame)')
    assert p.evaluate('dual()')==[True,True,False,True],p.evaluate('dual()')
    event('End')
    assert not any(p.evaluate('dual()'))
    p.evaluate("wheels=true;el('actionHint').hidden=true;el('leaveCar').hidden=false;el('touchGuides').dataset.mode='split'")
    x,y,target=xy('leaveCar')
    assert target=='leaveCar',target
    event('Start',left);event('Move',forward)
    event('Start',forward,(x,y));event('Move',forward,(x+36,y))
    p.evaluate('()=>new Promise(requestAnimationFrame)')
    assert p.evaluate('dual()')==[True,True,True,True],p.evaluate('dual()')
    event('End')
    p.wait_for_timeout(300)
    assert not any(p.evaluate('dual()'))
    assert p.evaluate('actions')==['hug','attack'],p.evaluate('actions')
    p.touchscreen.tap(x,y)
    assert p.evaluate('actions')==['hug','attack','exit']
    p.evaluate("wheels=false;el('actionHint').hidden=false;el('leaveCar').hidden=true")
    p.locator('#primaryHint').focus()
    p.keyboard.press('Enter')
    assert p.evaluate('actions')==['hug','attack','exit','hug']
    h.log('PASS native tap, held look, drag-and-return, pointer cancel, simultaneous thumbs, steering, exit and keyboard')

def layout(browser):
    # The application's actual CSS, SVGs, buttons and visual viewport handler.
    # No WebGL context is needed to measure boxes in Chromium's layout engine.
    p=browser.new_page(has_touch=True,is_mobile=True,viewport=dict(width=390,height=572))
    p.route('**/*',lambda r:r.abort())
    html=h.Path('web/index.html').read_text()
    page=re.sub(r'<script\b.*?</script>|<link\b.*?>','',html,flags=re.S)
    p.route(h.origin+'/',lambda r:r.fulfill(body=page,content_type='text/html'))
    p.goto(h.origin+'/')
    p.add_style_tag(content=h.Path('web/style.css').read_text())
    source=h.Path('src/game.js').read_text()
    code=source[source.index('  function visibleControls()'):source.index("  window.visualViewport?.addEventListener('resize',visibleControls)")]
    p.evaluate('()=>{'+code+';window.placeHud=visibleControls}')
    p.evaluate("""()=>{
      window.el=id=>document.getElementById(id)
      el('loadingScreen').hidden=true
      el('primaryName').textContent='Hug'
      el('alternateName').textContent='Punch'
      el('hint').textContent='Jensen has the Tesla keys'
      el('hint').hidden=false
      el('buildMode').hidden=false
      el('speed').textContent='102 km/h'
      el('actionHint').dataset.input='touch'
      el('leaveCar').dataset.input='touch'
      for(const id of ['moveStick','lookStick'])el(id).classList.add('shown')
    }""")
    failures=[]
    for w,height,top,bottom in [(390,594,0,0),(360,500,0,0),(320,456,0,0),(412,840,0,0),(390,820,38,217),(740,360,0,0),(740,375,0,0),(844,390,0,0),(695,320,0,0),(690,420,12,100)]:
        p.set_viewport_size(dict(width=w,height=height))
        for mode in ['walk','aim','door','steer','drag']:
            boxes=p.evaluate("""([mode,top,bottom])=>{
              const v=window.visualViewport
              for(const [k,value] of Object.entries({offsetTop:top,height:innerHeight-top-bottom}))Object.defineProperty(v,k,{configurable:true,value})
              window.placeHud()
              const drive=mode==='steer'
              for(const id of ['actionHint','primaryHint','alternateHint'])el(id).hidden=drive
              el('aimCue').classList.toggle('shown',mode==='aim')
              const ctx=mode==='door'||mode==='steer'
              el('buildMode').dataset.state=ctx?'here':'building'
              el('buildMode').querySelector('span').textContent=ctx?'Build here':'Building 48%'
              el('buildProgress').hidden=!ctx
              el('buildProgress').dataset.state='building'
              el('buildProgress').querySelector('span').textContent='48%'
              el('leaveCar').hidden=el('speed').hidden=!drive
              el('touchGuides').dataset.mode=drive?'split':'walk'
              el('lookStick').classList.toggle('floating',mode==='drag')
              el('lookStick').style.setProperty('--contact-x',innerWidth-62+'px')
              el('lookStick').style.setProperty('--contact-y',innerHeight-top-bottom-155+'px')
              const boxes={}
              for(const id of ['moveStick','lookStick','primaryHint','alternateHint','buildProgress','leaveCar','speed','hint','buildMode',...(mode==='aim'?['aimCue']:[])]){
                const e=el(id)
                if(e.hidden)continue
                const r=e.getBoundingClientRect()
                boxes[id]=[r.left,r.top,r.right,r.bottom].map(Math.round)
              }
              return boxes
            }""",[mode,top,bottom])
            for i,(name,(l,t,r,b)) in enumerate(boxes.items()):
                if l<0 or t<top or r>w or b>height-bottom or r<=l or b<=t:
                    failures.append([w,height,mode,'viewport',name,[l,t,r,b]])
                for other,(x,y,z,k) in list(boxes.items())[:i]:
                    if l<z-1 and r>x+1 and t<k-1 and b>y+1:
                        failures.append([w,height,mode,name,other,[l,t,r,b],[x,y,z,k]])
            if mode=='walk' and w==390:h.log('HUD',height,boxes)
    if not failures:gestures(p)
    p.close()
    h.log('Overlaps',len(failures),failures[:9])
    assert not failures
    h.log('PASS 50 mobile HUD arrangements including reduced visual viewport, landscape, driving and floating stick')
if __name__=='__main__':
    with h.sync_playwright() as pw:
        h.pw=pw
        if sys.argv[1:]!=['layout']:h.app=h.instrument(probe)
        h.worker=h.Worker() if sys.argv[1:]!=['layout'] else None
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
            args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--enable-webgl'])
        try:
            for case in sys.argv[1:] or ['builder']:globals()[case](browser)
        finally:
            browser.close()
            if h.worker:h.worker.close()
