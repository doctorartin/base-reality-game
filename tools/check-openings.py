"""Run the real browser handlers against bundled streets, without a server.
The test-only build exposes projection and manual frames, never game actions.
Use --static on the generated preview to check the uninstrumented bundle too.
"""
import argparse, json, os, shutil, subprocess, time
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument('out',type=Path)
parser.add_argument('--cases',nargs='+',default=['malmo-desktop','stockholm-mobile'])
parser.add_argument('--static',type=Path)
parser.add_argument('--keep-going',action='store_true')
parser.add_argument('--tap-gap',type=int,default=0,help='Optional pause between touch driver calls in ms. The real event gap must still be within 255 ms.')
parser.add_argument('--entry-only',action='store_true',help='Check the unmodified guest files at first frame, holding only the recurring game rAF on software WebGL')
args=parser.parse_args()
if args.entry_only and not args.static:parser.error('--entry-only requires --static DIR')
args.out.mkdir(parents=True,exist_ok=True)
t0=time.monotonic()
def log(*a):print(round(time.monotonic()-t0,1),*a,flush=True)
dist=args.static or Path('web')
start='https://playtest.invalid/'
stepper=Path('tools/discovery-check.py').read_text().split('stepper = """')[1].split('"""')[0]
setup="""
  // Observe trusted input timing. Slow software WebGL can otherwise turn
  // two driver calls into unrelated taps without identifying the cause.
  const touchReleases=[]
  document.addEventListener('pointerup',ev=>{
    if(ev.isTrusted&&ev.pointerType==='touch'&&ev.target===canvas){
      touchReleases.push(ev.timeStamp)
      if(touchReleases.length>2)touchReleases.shift()
    }
  },true)
  window.testOpening={
    touchReleases,
    status(){
      const project=(item,height=1.15)=>{
        const q=new T.Vector3(item.x,height,item.z).project(camera)
        return [Math.round((q.x+1)*innerWidth/2),Math.round((1-q.y)*innerHeight/2)]
      }
      return {pose:[player.x,player.z,player.level,displayYaw,pitch],act:interaction?.primary.id,
        locked:tour?.car.locked,visible:player.g.visible,
        wallet:tour&&props?.items.some(o=>o.owner===tour.guests[0]&&o.state==='ground'),points:tour?[...tour.guests.map(o=>project(o)),project(tour.keys,.57),project(tour.car,1.12),project(tour.lamp,2.13)]:undefined,
        subject:interaction?.target?.object===tour?.lamp&&tour?'pole':interaction?.target?.guest ?? (interaction?.target?.tesla?'tesla':interaction?.primary.id),alt:interaction?.alternate?.label,
        active:vehicle.phase, car:tour&&[tour.car.x,tour.car.z,tour.car.speed],jet:tour?.car.stunt?.t??0,
        flips:tour?.car.landings,gift:tour?.keys.base.visible&&outside.scene.getObjectByName("Tesla keys")?.parent===tour.keys.base,cash:balance.cash,hp,busy:gesture.active,motion:gesture.kind,render:renderer.info.render.calls,
        tris:renderer.info.render.triangles,npc:outside.people.filter(p=>p.g.visible).length}
    },
    advance(n){
      for(let i=0;i<n;i++){
        window.skipPaint=i<n-1
        runFrame(last+65)
      }
    }
  }
"""
def fixture():
    source=Path('src/game.js').read_text()
    marker="  renderer.setAnimationLoop((now) => {"
    assert source.count(marker)==1
    source=source.replace(marker,setup+marker)
    source=source.replace('drawPeople(renderer,inside ? room.scene : outside.scene, camera)', 'if(!window.skipPaint)drawPeople(renderer,inside ? room.scene : outside.scene, camera);else player.g.updateMatrixWorld()')
    cmd=['../node_modules/.bin/esbuild','--bundle','--minify','--loader:.gz=binary','--loader:.zip=binary','--loader:.md=text','--loader:.webp=dataurl','--loader:.svg=dataurl']
    return subprocess.check_output(cmd,cwd='src',input=source.encode())
bundle=fixture() if not args.static else None
def check(case):
    city,device,*suffix=case.split('-')
    mobile=device=='mobile'
    stock=city=='stockholm'
    prefix=city+'-'
    mode=suffix[0] if suffix else 'opening'
    moments=['huang','trump','tesla','pole','keys','punch']
    area='STO-SERGELS-TORG' if stock else 'core'
    url=start+'?area='+area
    if mode=='classic':url+='&opening=classic'
    elif mode not in ['opening','getaway','lock','hit']:url+='&moment='+prefix+mode+'&via=friend&from=interaction&ref='+'a'*32
    path=args.out/(prefix+mode+'.url')
    if mode in moments and path.is_file():
        url=path.read_text()
        assert url.startswith(start)
        log(case,'following browser copy from sender')
    errors,requests=[],[]
    def route(r):
        u=urlparse(r.request.url)
        requests.append(u.path)
        if u.hostname!='playtest.invalid':errors.append('external request');return r.abort()
        if u.path=='/game.js' and bundle:return r.fulfill(body=bundle,content_type='text/javascript')
        if u.path.startswith('/api/') or u.path=='/session-active':
            if args.static: errors.append('network path '+u.path)
            return r.fulfill(json={'places':[],'signed':False})
        return r.fulfill(path=dist/(u.path.lstrip('/') or 'index.html'))
    w,h=(390,844) if mobile else (1120,630)
    ctx=br.new_context(viewport=dict(width=w,height=h),is_mobile=mobile,has_touch=mobile,device_scale_factor=1,service_workers='block',
                       **({'user_agent':pw.devices['Pixel 7']['user_agent']} if mobile else {}))
    ctx.route('**/*',route)
    ctx.grant_permissions(['clipboard-read','clipboard-write'],origin=start.rstrip('/'))
    p=ctx.new_page()
    p.set_default_timeout(390000)
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('console',lambda m: (log(m.type,m.text[:350]),errors.append(m.text[:250])) if m.type=='error' else None)
    if not args.static or args.entry_only:p.add_init_script('('+stepper+')()')
    def snap(name):
        p.screenshot(path=args.out/(case+'-'+name+'.jpg'),quality=92)
    def check_controls():
        ui('help')
        assert p.locator('#touchGuide' if mobile else '#keyGuide').is_visible()
        assert p.locator('#shareHere').is_visible() and p.locator('#copyHere').is_visible()
        assert not p.locator('#profileButton').is_visible()
        ui('guideMap')
        assert p.locator('#expandMap').is_visible()
        if not mobile:
            p.keyboard.press('w')
            assert p.locator('#walkHint').is_visible()
        ui('resume')
        assert not cue()
    def state():
        return p.evaluate('testOpening.status()') if bundle else {'act':p.locator('#primaryName').text_content()}
    def tick(n=1):
        if bundle:
            p.evaluate('n=>testOpening.advance(n)',n)
        else:
            p.evaluate("""n=>new Promise(r=>{let i=0;function frame(){if(++i>n)r(1);else requestAnimationFrame(frame)}requestAnimationFrame(frame)})""",n)
    def use(x,y):
        if mobile:p.touchscreen.tap(x,y)
        else:
            p.mouse.move(x,y)
            p.mouse.click(x,y)
    def ui(selector):
        item=p.locator('#'+selector)
        assert item.is_visible(),selector
        if mobile:item.tap()
        else:item.click()
    def cue():return p.locator('#momentCue').is_visible()
    cdp=ctx.new_cdp_session(p)
    def thrust(on):
        if mobile:
            if on:
                for e,y in [('touchStart',h*.66),('touchMove',h*.44)]:
                    cdp.send('Input.dispatchTouchEvent',dict(type=e,touchPoints=[dict(x=80,y=y)]))
            else:cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        elif on:p.keyboard.down('w')
        else:p.keyboard.up('w')
    def walk_to(stop):
        # From reset, walk straight using the normal controls. No pose
        # injection. The instrumented clock advances by 65 ms per frame.
        if stock:return
        assert not state().get('subject'),state()
        thrust(True)
        try:
            tick(13 if mobile else 25)
            first=state()
            assert first.get('subject')=='trump' and first['alt']=='Punch',first
            if stop=='trump':return
            tick(3 if mobile else 6)
            post=state()
            assert post.get('subject')=='pole' and post['alt']=='Slam Trump',post
            if stop=='pole':return
            tick(17 if mobile else 32)
            holder=state()
            assert holder.get('subject')=='huang' and holder['act']=='hug',holder
        finally:thrust(False)
    def point(index,alternate=False):
        v=state()
        x,y=v['points'][index]
        assert 0<x<w and 0<y<h,(v,w,h)
        assert p.evaluate("([x,y])=>document.elementFromPoint(x,y).id==='view'",[x,y]),(x,y)
        if alternate:
            if mobile:
                p.touchscreen.tap(x,y)
                if args.tap_gap:p.wait_for_timeout(args.tap_gap)
                p.touchscreen.tap(x,y)
                stamps=p.evaluate("testOpening.touchReleases")
                log(case,'double tap',index,round(stamps[1]-stamps[0],1),'ms')
                assert len(stamps)==2 and stamps[1]-stamps[0]<=255,stamps
            else:
                p.mouse.move(x,y);p.mouse.click(x,y,button='right')
        else:use(x,y)
        if mobile and index<2:p.wait_for_timeout(360)
    def locked():
        before=state()
        assert before['locked']
        point(3);tick(19)
        log(case,'tug',state())
        snap('tug')
        assert state()['active']=='trying' and state()['visible'] and not cue()
        tick(28)
        log(case,'denied',state());snap('denied')
        assert state()['active']=='foot' and state()['locked'] and state()['car']==before['car'] and not cue()
    def earn(hit=False):
        assert state()['locked'] and not state()['gift']
        point(0,hit);tick(32 if hit else 38)
        log(case,'dropped',state(),cue());snap('drop')
        assert state()['gift'] and state()['locked'] and cue() and state()['cash']==0 and not state().get('wallet')
        copied('copyMoment','punch' if hit else 'huang')
        pickup()
    def pickup():
        assert state()['locked']
        point(2);tick(2)
        log(case,'pickup',state());snap('pickup')
        assert not state()['locked'] and not state()['gift'] and state()['active']=='foot' and not cue()
        ui('help');copied('copyHere','keys')
        p.locator('#guide .close').first.click()
    def tesla():
        point(3);tick(44)
        log(case,'board',state())
        assert state()['active']=='driving',state()
        thrust(True);tick(14)
        for _ in range(24):
            if state()['jet']:break
            tick(2)
        thrust(False)
        log(case,'takeoff',state())
        assert state()['jet']>0 and state()['hp']==100,state()
        tick(12);snap('roll');tick(22)
        log(case,'recovery',state(),cue())
        assert state()['flips']==1 and state()['hp']==100 and state()['active']=='driving',state()
        snap('landing')
    def copied(button,expected):
        # A transient toast can expire before a slow software-WebGL frame.
        # Check the durable clipboard and the outcome label independently.
        p.evaluate("navigator.clipboard.writeText('')")
        ui(button)
        p.wait_for_function("async ()=>(await navigator.clipboard.readText()).includes('via=friend')",polling=200,timeout=60000)
        assert p.locator('#guideStatus' if button=='copyHere' else '#shareStatus').text_content()=='Link copied'
        raw=p.evaluate("navigator.clipboard.readText()")
        q=parse_qs(urlparse(raw).query)
        assert q['moment']==[prefix+expected] and q['area']==[area] and len(q['ref'][0])==32 and q['via']==['friend'],q
        assert 'ref=' not in p.url and not cue()
        (args.out/(case+'-link.txt')).write_text(raw)
        if mode=='opening': (args.out/(prefix+expected+'.url')).write_text(raw)
        log(case,'real browser copy',q['moment'])
    log(case,'load',mode)
    try:
        p.goto(url)
        p.locator('#loadingScreen').wait_for(state='hidden')
        assert not errors,errors
        assert not p.locator('#recovery').is_visible()
        assert p.locator('#city').text_content()==('Stockholm' if stock else 'Malmö Central')
        assert not p.locator('dialog[open]').count() and not cue()
        assert p.locator('#walkHint').is_visible()!=mobile
        log(case,'start',state())
        snap('entry')
        if mode in ('gone','gpu','print'):
            assert 'no longer available' in p.locator('#toast').inner_text()
            assert not cue()
        elif mode=='classic':
            if bundle:assert not state().get('points'),state()
        elif mode=='getaway' and bundle:
            walk_to('trump')
            point(1,True);tick(29)
            assert cue()
            ui('dismissMoment')
            if not stock:
                thrust(True);tick(20 if mobile else 38);thrust(False)
            point(3);tick(46)
            log(case,'getaway',state())
            assert state()['active']=='foot' and state()['locked'] and not cue(),state()
        elif mode in ('lock','hit') and bundle:
            walk_to('huang')
            if mode=='lock':
                locked()
            earn(mode=='hit')
            point(3);tick(47)
            log(case,'enter',state());snap('drive')
            assert state()['active']=='driving' and not cue()
            ui('reset');tick(3)
            assert state()['locked'] and not state()['gift']
        elif mode!='opening':
            assert 'ref=' not in p.url
            if bundle:
                assert state().get('subject')==(mode if mode in moments[:4] else 'huang'),state()
                if mode=='tesla':locked()
                elif mode in ('keys','punch'):earn(mode=='punch')
                elif mode=='pole':
                    # Target at rest, named action and a clear touch point by
                    # the shoulder together. A centered pole hides in the bag.
                    post=state()
                    assert post['alt']=='Slam Trump' and post['points'][4][0]-w/2>h*.044,post
                    point(4,True);tick(56)
                elif mode=='trump':point(1,True);tick(36)
                else:point(0);tick(36)
                log(case,'friend payoff',state(),cue())
                snap('arrival')
                if mode not in ('tesla','keys','punch'):
                    assert cue()
                    copied('copyMoment',mode)
            else:
                assert p.locator('#primaryHint').is_visible()
                if args.entry_only:
                    ui('help');copied('copyHere',mode)
                    p.locator('#guide .close').first.click()
                if mode=='huang' and not args.entry_only:
                    assert p.locator('#targetNote').count()==0 and p.locator('#primaryName').inner_text()=='Hug'
                    ui('primaryHint')
                    p.locator('#momentCue').wait_for(state='visible',timeout=155000)
                    copied('copyMoment',mode)
                if mode=='pole':assert p.locator('#alternateName').inner_text()=='Slam Trump'
                if mode=='tesla':assert p.locator('#primaryName').inner_text()=='Try door'
        elif args.static:
            # Exercise the actual shipped files, without injected hooks, mock
            # share, account, API responses, stored progress or a managed login.
            if stock:
                assert p.locator('#primaryName').inner_text()=='Hug'
                assert p.locator('#alternateName').inner_text()=='Punch'
            else:
                assert not p.locator('#actionHint').is_visible()
            check_controls()
            if args.entry_only:
                ui('help');ui('copyHere')
                p.wait_for_function("async ()=>(await navigator.clipboard.readText()).includes('via=friend')",polling=200)
                link_query=parse_qs(urlparse(p.evaluate('navigator.clipboard.readText()')).query)
                assert 'moment' not in link_query and link_query.get('area')==[area],link_query
                assert len(link_query['ref'][0])==32
            else:
                if stock:
                    use(*( (110,482) if mobile else (460,367) ))
                else:
                    thrust(True)
                    try:
                        for label in ('Hug','Swing','Hug'):
                            p.locator('#primaryName',has_text=label).wait_for(state='visible',timeout=45000)
                    finally:thrust(False)
                    ui('primaryHint')
                p.locator('#momentCue').wait_for(state='visible',timeout=155000)
                assert 'Jensen' in p.locator('#shareLabel').text_content()
                snap('gift')
                copied('copyMoment','huang')
            assert not cue()
        elif bundle:
            if stock:assert state().get('subject') in ('huang','trump','tesla'),state()
            else:assert not state().get('subject'),state()
            pose=state()['pose']
            # Walk away, then use the game's own reset. No opening timer.
            if mobile:
                cdp=ctx.new_cdp_session(p)
                for e,y in [('touchStart',h*.62),('touchMove',h*.82)]:
                    cdp.send('Input.dispatchTouchEvent',dict(type=e,touchPoints=[dict(x=80,y=y)]))
                tick(27)
                cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
            else:
                p.keyboard.down('s');tick(29);p.keyboard.up('s')
            log(case,'walk away',state())
            assert sum((u-v)**2 for u,v in zip(pose[:2],state()['pose'][:2]))>1
            assert not cue() and not p.locator('dialog[open]').count()
            assert not p.locator('#walkHint').is_visible()
            snap('away')
            ui('reset');tick(3)
            log(case,'reset',state())
            walk_to('huang')
            point(0)
            log(case,'hug',state())
            tick(37)
            log(case,'gift',state(),cue())
            snap('gift')
            assert cue() and state()['gift']
            if (mobile and not stock) or (not mobile and stock):copied('copyMoment','huang')
            else:ui('dismissMoment')
            assert not cue()
            pickup()
            tesla()
            assert not cue()
            ui('help');copied('copyHere','tesla')
            p.locator('#guide .close').first.click()
            ui('leaveCar');tick(32)
            assert state()['active']=='foot' and not state()['locked'],state()
            ui('reset');tick(3)
            walk_to('trump')
            point(1,True)
            tick(14);snap('cash');tick(21)
            log(case,'cash',state())
            assert state()['cash']>=1000000 and not cue()
            ui('help');copied('copyHere','trump')
            p.locator('#guide .close').first.click()
            ui('reset');tick(3)
            walk_to('pole')
            point(4)
            if mobile:p.wait_for_timeout(360)
            tick(5)
            log(case,'post primary',state())
            assert state().get('motion')=='spin' and not cue(),state()
            tick(46)
            assert not state()['busy'] and not cue() and state()['cash']==0
            ui('reset');tick(3)
            walk_to('pole')
            point(4,True)
            tick(36);snap('post');tick(22)
            log(case,'slam',state())
            tick(26)
            assert not cue() and state()['cash']==1000000,state()
            ui('help');copied('copyHere','pole')
            p.locator('#guide .close').first.click()
            ui('reset');tick(3)
            assert state()['locked'] and not state()['gift']
        if args.static: log(case,'guest paths',sorted(set(requests)))
        if errors:raise AssertionError(errors)
        log('PASS',case)
    except Exception:
        log('FAIL',case,errors)
        try:snap('failed')
        except Exception:pass
        raise
    finally:
        ctx.close()

with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
       args=['--enable-unsafe-swiftshader','--disable-background-networking','--disable-extensions','--disable-sync','--no-default-browser-check'])
    failures=[]
    try:
        for case in args.cases:
            try:check(case)
            except Exception as e:
                if not args.keep_going:raise
                log('ERROR',case,repr(e));failures.append(case)
    finally:br.close()
    assert not failures,failures
