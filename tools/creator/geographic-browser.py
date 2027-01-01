"""Exercise the production picker and the same kit in two isolated Chromium
instances. No outgoing requests, live claims, analytics or map overrides.
Default runs the release client, then uses a controlled clock for the long
physical walk/drive. Set TEST_DIR outside the checkout for screenshots.
"""
import importlib, io, json, os, shutil, sys, zipfile
from pathlib import Path
import browser as h

mobile = importlib.import_module('interim-browser')
journey = mobile.j
tools = Path('tools/creator')
probe = (tools/'regional-probe.js').read_text() + (tools/'geographic-drive.js').read_text()
road_pin = '55.5947009,12.992765'

def launch():
    return h.pw.chromium.launch(executable_path=shutil.which('chromium'), args=[
        '--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader',
        '--disable-dev-shm-usage','--enable-webgl','--disable-background-timer-throttling'])

def ready(s):
    s.at('#kitButton:enabled').wait_for(timeout=42000)
    s.p.wait_for_timeout(650)
    mobile.wait_map(s)
    label = s.at('#siteName').inner_text()
    info = s.at('.geographic-info').inner_text()
    size = s.at('.city-size output').inner_text()
    h.log('unit',label,info,size)
    assert 'both sides' not in info and size and 'Kit' in s.at('#sheetContent').inner_text()
    assert s.at('#kitButton').is_visible()
    return label,size,info

def search(s,pin):
    s.at('#findAddress').fill(pin)
    s.click(s.at('#findResults button').first)
    return ready(s)

def check_picker(s):
    s.main('/?qa=owner')
    s.click('#buildMode')
    s.at('#placeMarks button.map-label').first.wait_for()
    mobile.wait_map(s)
    for name,pin,target in [
        ('park','55.5902778,12.9922222','Pildammsparken'),
        ('sports','55.59763,12.98752','Hästhagens'),
        ('street-mouth','55.5970611,12.9892012','')]:
        label,size,info = search(s,pin)
        assert target in label,(label,info)
        assert s.at('.city-size button:first-child').is_disabled()
        if target:
            s.shot(name,False)
    s.click('#closeSheet')
    s.p.wait_for_timeout(850)
    s.click('.map-plus[aria-label*="Erik"]')
    label,size,info = ready(s)
    assert 'Erik' in label and 'playable boundary' in info.lower(),(label,info)
    s.shot('erik',False)
    first = search(s,road_pin)
    assert 'Roskildevägen' in first[0]
    s.shot('road',False)
    s.click('.city-size button:last-child')
    second = ready(s)
    assert second[1] != first[1] and s.at('.city-size button:first-child').is_enabled()
    s.shot('expanded',False)
    # Intercept the outgoing login before navigation. The local browser
    # stores only this expanded canonical boundary and a ten-minute expiry.
    # No OAuth service, return payload, remote hold or identity is needed.
    anchor=s.at('.kit-options a[href*="reserve"]')
    if anchor.count():
        s.click('#areaEffort')
        s.at('#kitLocation').fill('Never copy this local name')
        anchor.evaluate("a=>a.addEventListener('click',e=>e.preventDefault(),{once:true})")
        href=anchor.get_attribute('href')
        assert href=='/signin-with-chatgpt?return_to=%2F%3Fcreate%3Darea%26reserve%3Dreturn'
        s.click(anchor)
        assert s.e('''()=>{
          const key='br-reserve-return',raw=sessionStorage.getItem(key)
          sessionStorage.removeItem(key)
          const [block,expiry]=JSON.parse(raw)
          return !raw.includes("Never copy") && JSON.parse(block.slice(4))[0].length===2 &&
            expiry>Date.now() && expiry<=Date.now()+600000
        }''')
        s.at('#kitLocation').fill(first[0])
        s.click('#areaEffort')
        h.log('PASS reservation login link carries no geometry, account or local label')
    s.click('.city-size button:first-child')
    assert ready(s) == first
    return first

def issue(s):
    s.click('#kitButton')
    s.p.wait_for_function("""()=>!!document.querySelector('#downloadAgain')||
         document.querySelector('#kitButton')?.textContent.includes('Retry')""",polling=150,timeout=60000)
    assert s.at('#downloadAgain').count(),s.at('#sheetContent').inner_text()
    s.shot('attempt',False)
    data = journey.download(s,'#downloadAgain')
    raw,site = journey.finish(data)
    assert json.loads(raw)['selection']==site['selection']
    assert len(site['units']['ids'])==1 and site['selection']['block'].startswith('ug1:')
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        assert archive.testzip() is None
        edges=json.loads(archive.read('world/edges.json'))
        assert edges
    h.log('PASS ZIP generated, download retrieved, offline finish',len(data),'bytes',site['units'])
    if h.P:
        (h.P/'area.json').write_text(json.dumps(site))
        (h.P/'returned.json').write_bytes(raw)
        (h.P/'edges.json').write_text(json.dumps(edges))
    return raw,site

def water():
    b=launch()
    s=mobile.profile(b,False,True)
    try:
        # Same fragment links as the review handoff. No external pin request.
        s.main('/?qa=owner&create=area#at='+road_pin)
        assert ready(s)[0]=='Roskildevägen'
        s.shot('first',False)
        s.click('.city-size button:last-child')
        while True:
            label,size,info=ready(s)
            if s.at('.city-size button:last-child').is_disabled():
                assert '10 h' in info
                break
            s.click('.city-size button:last-child')
        s.shot('maximum',False)
        label,size,info=search(s,'55.5898,12.9951')
        assert 'Pildammarna' in label
        s.shot('lake',False)
        raw,site=issue(s)
        street=json.loads(raw)['street']
        assert site['units']['terrain']=='water' and not street['lanes'] and street['patches'][0]['holes']
        mobile.preview(s,raw,site)
        s.shot('water-world',False)
        s.click('#buildBadge')
        assert journey.download(s,s.p.get_by_role('button',name='Download original file',exact=True))==raw
        mobile.excluded(s)
        h.log('PASS deep link, maximum reason, lake kit to actual playable preview, original bytes and privacy')
    except Exception:
        s.report()
        raise
    finally:
        s.close()
        b.close()

def release():
    b=launch()
    s=mobile.profile(b,True,True)
    try:
        s.device='short'
        check_picker(s)
        raw,site=issue(s)
        mobile.preview(s,raw,site)
        s.shot('world',False)
        return raw,site
    except Exception:
        s.report()
        raise
    finally:
        s.close()
        b.close()

def route(s,goal,cross=None,street=False):
    segment=s.e('p=>G.road(p)' if street else 'p=>G.walk(p)',goal)
    assert segment['remaining']<.45 and segment['step']<.25,(goal,segment)
    if cross is not None:
        assert segment['flips']==1 and segment['inside']==cross,(goal,segment)
    return segment['m']

def driver(s):
    for p in [[-28.5,70],[-25.5,69.8],[-24.4,68]]:
        route(s,p)
    s.e('G.lookAt([-25.52,66.61])')
    assert s.at('#primaryHint').inner_text()=='Enter car'
    s.click('#primaryHint')
    s.e('G.dt(35,52)')
    assert s.e('G.carStart().car')

def drive(s,direction,start=False):
    # The crossing is a ground-level street through the actual authored edge.
    course=[[44,9.28],[62.59,-3.94],[77.30,-14.29]]
    if start:
        course.insert(0,[24,26.5])
    if direction<0:
        course=[[62.59,-3.94],[44,9.28],[27,23.58]]
    result=s.e('a=>G.crossRoad(...a)',[course,direction,10 if direction<0 else 14])
    assert result['remaining']<1.6 and result['body'] and result['seated'],result
    assert result['maxAltitude']<.001 and result['maxStep']<.4,result
    assert len(result['speeds'])==1,result
    speed,x,z,inside=result['speeds'][0]
    assert inside==(direction<0) and speed*direction>8 and abs(x-62.59)<1 and abs(z+3.94)<1,result
    h.log('PASS drive',round(result['total'],1),'m, signed speed',round(speed,2),'m/s at seam, max step',round(result['maxStep'],3))

def publish(s):
    s.e('G.dt(10,1)')
    assert s.at('#buildBadge').is_visible()
    s.click('#buildBadge')
    s.click('#publishBuild')
    assert s.at('#anonymousPublish').is_disabled()
    s.at('#publishRights').check()
    before=s.e('G.savedPose()')
    s.click('#anonymousPublish')
    s.p.wait_for_function("""()=>location.search.startsWith('?build=')||
        !document.querySelector('#buildFeedback').hidden||document.querySelector('#verifyPublication')""",polling=200,timeout=60000)
    assert s.e("location.search.startsWith('?build=')"),s.at('#buildPanel').inner_text()
    assert s.e('G.savedPose()')==before
    s.click('#closeBuildPanel')
    assert s.e('!G.created.primary.draft && !G.created.primary.place.by && G.created.primary.place.own')
    assert s.writes.count('/api/creator/publish')==1 and not s.steps and not s.bad
    h.log('PASS rights, isolated anonymous publication, same car, position and velocity')

def visit(s,site,raw,reload):
    if reload:
        s.p.reload(wait_until='domcontentloaded',timeout=200000)
        s.ready()
        s.e('q=>G.configure(q)',site['selection'])
    # Route from Stortorget. Walk using the actual collision solver with the
    # keyboard held, turning at these waypoints. No position setting or warps.
    waypoints=[
        [87, 307], [85, 309], [25, 369], [15, 377], [17, 421], [-1, 435], [-3, 437],
        [-21, 451], [15, 567], [15, 569], [-3, 579], [-17, 579], [-19, 581], [-21, 583],
        [-31, 595], [-19, 639], [-19, 647], [-28, 654], [-21, 659], [-23, 673], [-56, 687],
        [-188, 779], [-222, 797], [-226, 797], [-228, 799], [-228, 969], [-256, 1077], [-308, 1121],
        [-278, 1255], [-282, 1259], [-282, 1335], [-296, 1499], [-354, 1555]]
    distance=sum(route(s,p,street=True) for p in waypoints)
    assert distance>1500
    s.p.wait_for_function('()=>{G.advance();return G.nearby().some(a=>a[0])}',polling=160,timeout=140000)
    assert not s.e('!!G.created.current')
    for goal,inside in [([44,9.28],True),([77,-14.29],False),([44,9.28],True)]:
        route(s,goal,inside)
    info=s.e('G.details()')
    assert info['visible'] and info['authored'] and not info['preview'] and info['topology'][:4]==[2,8,2,7],info
    assert s.e('pkg=>JSON.stringify(G.actor().pkg.street.lanes)===JSON.stringify(pkg.street.lanes)',json.loads(raw))
    h.log('PASS',round(distance,1),'m approach and three crossings, reload',reload,info['topology'])
    if not reload:
        route(s,[31,20])
        s.e('G.lookAt([10,-8])')
        s.shot('public-facade')
        return
    route(s,[30.8,14])
    # The exact pavement clips can move a doorway to another frontage.
    # Approach the submitted entrance from its outward normal on foot.
    houses=json.loads(raw)['street']['houses']
    house=houses[0]
    if house['entry'][0]!=2:
        house=houses[1]
        assert house['entry'][0]==2
        for waypoint in [[7,19],[-13,19]]:
            route(s,waypoint)
    j,t=house['entry']
    a,b=house['ring'][j],house['ring'][(j+1)%len(house['ring'])]
    dx,dz=b[0]-a[0],b[1]-a[1]
    normal=1.76/(dx*dx+dz*dz)**.5
    x,z=a[0]+t*dx,a[1]+t*dz
    route(s,[x-dz*normal,z+dx*normal])
    s.e('p=>G.lookAt(p)',[x,z])
    assert s.at('#primaryHint').inner_text()=='Open door',(s.e('G.status()'),s.e('G.details()'))
    s.click('#primaryHint')
    s.e('G.dt(40,26)')
    s.e("()=>{G.keys.add('KeyW');G.dt(35,21);G.keys.clear();G.dt(25,4)}")
    assert s.e("!!G.inside || !!G.status().inside || !!G.room || !!G.walkIn"),s.e('G.status()')
    s.shot('inside')
    h.log('PASS visited the room from the street on foot')

def pair(raw,site):
    h.app=h.instrument(probe)
    a=launch()
    b=launch()
    s=mobile.profile(a,True)
    second=mobile.profile(b,False)
    try:
        s.main('/?qa=owner')
        journey.open_build(s)
        s.file('#uploadBuild',raw)
        s.at('#confirmPreview').wait_for()
        h.confirm(s)
        journey.play(s)
        info=s.e('q=>G.configure(q)',site['selection'])
        assert info['preview'] and info['topology'][:4]==[2,8,2,7],info
        assert info['collision']==['published',None,'published']
        driver(s)
        drive(s,1,True)
        drive(s,-1)
        drive(s,1)
        second.main('/?qa=owner&area=MMA-STORTORGET')
        second.e('q=>G.configure(q)',site['selection'])
        assert not second.e('G.nearby().length || G.created.primary')
        if second.e("async()=> (await indexedDB.databases()).some(db=>db.name==='base-reality.creator')"):
            assert not journey.values(second)
        h.log('PASS no private geometry or draft in independent instance')
        publish(s)
        drive(s,-1)
        drive(s,1)
        for reload in [False,True]:
            visit(second,site,raw,reload)
        mobile.excluded(second)
        assert not s.bad and not s.unsafe and not s.steps
    finally:
        second.close()
        s.close()
        b.close()
        a.close()

if __name__=='__main__':
    with h.sync_playwright() as pw:
        h.pw=pw
        h.worker=h.Worker()
        try:
            if '--water' in sys.argv:
                water()
                sys.exit(0)
            if '--reuse' in sys.argv:
                root=Path(sys.argv[sys.argv.index('--reuse')+1])
                raw=(root/'returned.json').read_bytes()
                site=json.loads((root/'area.json').read_text())
                assert site['selection']==json.loads(raw)['selection']
            else:
                raw,site=release()
            if '--release-only' not in sys.argv:
                pair(raw,site)
        finally:
            h.worker.close()
