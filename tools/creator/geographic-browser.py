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
    assert s.at('#howToBuild').is_visible() and not s.at('.geographic-info,#allowReturn').count()
    s.click('#howToBuild')
    info = s.at('#infoOptions').inner_text()
    s.click('#infoBack')
    assert s.at('#siteName').inner_text()==label
    size = s.at('.city-size output').inner_text()
    h.log('unit',label,info,size)
    assert 'both sides' not in info and size and 'Kit' in s.at('#sheetContent').inner_text()
    assert s.at('#kitButton').is_visible()
    return label,size,info

def search(s,pin):
    s.at('#findAddress').fill(pin)
    s.click(s.at('#findResults button').first)
    return ready(s)

def directions(s):
    """From the ordinary Sankt Knuts torg sheet, compare an eastern
    button with the default + and check two exact undo operations."""
    mobile.wait_map(s)
    def buttons():
        data=s.e("""()=>{
          const parts=Array.from(document.querySelectorAll('.grow-unit'))
          const obstacles=Array.from(document.querySelectorAll('.grow-unit,#atlasControls,#atlasCredits,#atlasScale,#atlasFallback,#mapSheet,.city-size,#atlasPlayer'))
          return parts.map(e=>{
            const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
            const overlaps=obstacles.filter(t=>t!==e&&t.offsetWidth&&getComputedStyle(t).visibility!=='hidden').filter(t=>{
              const b=t.getBoundingClientRect()
              return Math.min(r.right,b.right)>Math.max(r.left,b.left)&&Math.min(r.bottom,b.bottom)>Math.max(r.top,b.top)
            }).map(t=>t.id||t.className)
            return {label:e.title,clear:e.contains(document.elementFromPoint(x,y))&&!overlaps.length,
              size:Math.min(r.width,r.height),overlaps}
          })
        }""")
        assert all(b['size']>=43 and b['clear'] for b in data),data
        return data
    def wait_changed(old):
        s.p.wait_for_function("v=>document.querySelector('.city-size output')?.innerText!==v",arg=old,timeout=12000)
        s.at('#kitButton:enabled').wait_for(timeout=33000)
        mobile.wait_map(s)
        s.p.wait_for_timeout(500)
        return s.at('.city-size output').inner_text()
    start='4,962 m²'
    target='.grow-unit[aria-label^="Expand east ·"][aria-label*="3,919"]'
    assert len(buttons())>=3
    # Guard the smallest embedded viewport. At this height the old sheet
    # crowded out every directional expansion target.
    for w,height in [(320,494),(390,594)]:
        s.p.set_viewport_size(dict(width=w,height=height))
        s.p.wait_for_function('([w,h])=>innerWidth===w&&innerHeight===h&&Math.abs(visualViewport.height-h)<1',arg=[w,height])
        mobile.wait_map(s)
        s.p.wait_for_timeout(620)
        s.at('.grow-unit').first.wait_for(timeout=16000)
        assert len(buttons())>=(1 if w==320 else 3)
        assert s.at('#kitPrivacy').is_visible() and s.at('#kitButton').is_visible()
        assert s.e('''()=>Array.from(document.querySelectorAll('.city-size button,#kitPrivacy,#kitButton')).every(el=>{
          const b=el.getBoundingClientRect()
          return b.top>=0&&b.bottom<=innerHeight+1&&b.left>=0&&b.right<=innerWidth+1&&el.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))
        })''')
        if w==320:s.shot('small-directions',False)
    s.shot('direction-start',False)
    ids=s.at(target).evaluate('b=>[...b.action.base.site.units.ids,b.action.unit]')
    # A pointer that turns into a pan must not change the selected units.
    box=s.at(target).bounding_box()
    x,y=box['x']+22,box['y']+22
    s.p.mouse.move(x,y)
    s.p.mouse.down()
    s.p.mouse.move(x-28,y-5,steps=6)
    s.p.mouse.up()
    s.p.wait_for_timeout(400)
    assert s.at('.city-size output').inner_text()==start
    s.click('.city-size button:last-child')
    compact=wait_changed(start)
    assert compact!=start
    s.click('.city-size button:first-child')
    assert wait_changed(compact)==start
    s.click(target)
    grown=wait_changed(start)
    assert grown=='8,881 m²' and grown!=compact
    assert buttons()
    selected=s.at('.grow-unit').first.evaluate('b=>b.action.base.site')
    assert selected['units']['ids']==ids
    s.shot('direction-east',False)
    s.click(s.at('.grow-unit').last)
    third=wait_changed(grown)
    s.click('.city-size button:first-child')
    assert wait_changed(third)==grown
    assert s.at('.grow-unit').first.evaluate('b=>b.action.base.site.ring')==selected['ring']
    s.click('.city-size button:first-child')
    assert wait_changed(grown)==start and s.at('.city-size button:first-child').is_disabled()
    s.at(target).press('Enter')
    assert wait_changed(start)==grown
    s.click('#howToBuild')
    s.click('#infoClose')
    assert s.at('.grow-unit').first.evaluate('b=>b.action.base.site.ring')==selected['ring']
    s.expected_ids=ids
    s.expected_ring=selected['ring']
    assert not any('/reserve' in url for url in s.writes)
    h.log('PASS per-unit touch, keyboard and pan separation, different compact +, exact two-level undo, info and back, no claim')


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
    assert not s.at('.kit-options,#kitLocation,#reserveArea,#reserveCity,a[href*="reserve"]').count()
    assert not any('/reserve' in url for url in s.writes)
    h.log('PASS expanding an area creates no claim and displays no reservation options')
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

def ghost_walk(s):
    # The southern edge opens into the unbuilt continuation. The north-east
    # edge at x=62.59 is the actual signed edge of already-authored Malmö.
    for target,inside in [([-45,84.8],False),([-37.16,78.27],True)]:
        route(s,target,inside)
        s.e('G.dt(20,7)')
        notice=s.at('#streetCrossing').text_content()
        assert notice==('Entering preview area · Not yet published' if inside else 'Entering an unbuilt area'),(notice,s.e('G.status()'))
        assert s.at('#streetCrossing').is_visible()
        assert s.at('#buildMode').is_hidden() and 'Review & publish' in s.at('#buildBadge').text_content()
        if not inside:
            assert s.at('#street').text_content()=='Unbuilt area'
            assert s.at('#city').text_content()=='' and s.at('#city').is_hidden()
            assert s.at('#place .area-warning').is_visible()
            s.e("document.getElementById('streetCrossing').getAnimations().forEach(a=>{a.pause();a.currentTime=530})")
            s.shot('preview-walk-out',False)
            s.e("document.getElementById('streetCrossing').getAnimations().forEach(a=>a.play())")
            s.click('#buildBadge')
            assert s.at('#publishBuild').is_visible()
            s.click('#closeBuildPanel')
            h.log('PASS walk beyond private coverage, unbuilt HUD and original review')
        else:
            h.log('PASS return on foot',notice)
def driver(s):
    import math
    car=s.e("()=>G.actor().pkg.objects.find(o=>o.id==='parked')")
    # Approach the door facing the carriageway. The assistant can put the
    # car on either side of the road. Do not patch its location for the test.
    x,z=car['x'],car['z']
    a=math.radians(car['turn'])
    side=1 if (x+24.72)*math.sin(a)+(z-67.55)*math.cos(a)<0 else -1
    dx,dz=1.89*side*math.sin(a),1.89*side*math.cos(a)
    for p in [[x+dx-3.1*math.cos(a),z+dz+3.1*math.sin(a)],[x+dx,z+dz]]:
        route(s,p)
    s.e('p=>G.lookAt(p)',[x,z])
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
    private=s.e('!!G.created.primary?.draft')
    words=s.at('#streetCrossing').text_content()
    if private:
        assert words.startswith('Welcome to ' if direction>0 else 'Entering preview area · Not yet published'),words
        assert 'Unbuilt area' not in s.at('#street').text_content()
        assert s.at('#buildMode').is_hidden() and s.at('#buildBadge').is_visible()
        assert 'Review & publish' in s.at('#buildBadge').text_content()
    h.log('PASS crossing feedback',words)
    h.log('PASS drive',round(result['total'],1),'m, signed speed',round(speed,2),'m/s at seam, max step',round(result['maxStep'],3))

def ghost_drive(s):
    # Follow the same road south-west out to the continuation and back.
    # Start seated on the private side, in reverse after the Malmö crossing.
    course=[[4,43.2],[-25.4,68.3],[-39.69,80.43],[-49,88.45]]
    for route,direction,expect in [(course,-1,'Entering an unbuilt area'),
             ([[-39.69,80.43],[-25.4,68.3],[4,43.2],[27,23.58]],1,'Entering preview area · Not yet published')]:
        result=s.e('a=>G.crossRoad(...a)',[route,direction,10 if direction<0 else 14])
        assert result['remaining']<1.6 and result['body'] and result['seated'],result
        assert result['maxAltitude']<.001 and result['maxStep']<.4,result
        assert len(result['speeds'])==1,result
        speed,x,z,inside=result['speeds'][0]
        assert inside==(direction>0) and speed*direction>8 and abs(x+39.69)<2 and abs(z-80.43)<1,result
        assert s.at('#streetCrossing').text_content()==expect,(expect,s.e('G.status()'))
        assert s.at('#buildMode').is_hidden() and s.at('#buildBadge').is_visible()
        if direction<0:
            assert s.at('#streetCrossing').is_visible()
            s.e("document.getElementById('streetCrossing').getAnimations().forEach(a=>{a.pause();a.currentTime=530})")
            s.shot('preview-drive-out',False)
            s.e("document.getElementById('streetCrossing').getAnimations().forEach(a=>a.play())")
        h.log('PASS drive through unbuilt seam',round(speed,2),'m/s',expect)

def publish(s):
    s.e('G.dt(10,1)')
    assert s.at('#buildBadge').is_visible()
    s.click('#buildBadge')
    s.click('#publishBuild')
    assert s.at('#anonymousPublish').is_disabled()
    assert not s.at('#publishRights').is_checked()
    s.shot('rights',False)
    s.at('#publishRights').check()
    before=s.e('G.savedPose()')
    s.click('#anonymousPublish')
    s.p.wait_for_function("""()=>location.search.startsWith('?build=')||
        !document.querySelector('#buildFeedback').hidden||document.querySelector('#verifyPublication')""",polling=200,timeout=60000)
    assert s.e("location.search.startsWith('?build=')"),s.at('#buildPanel').inner_text()
    assert s.e('G.savedPose()')==before
    s.at('#getUpdateKit').wait_for()
    s.shot('published',False)
    s.click('#closeBuildPanel')
    assert s.e('!G.created.primary.draft && !G.created.primary.place.by && G.created.primary.place.own')
    assert s.writes.count('/api/creator/publish')==1 and not s.steps and not s.bad
    h.log('PASS rights, isolated anonymous publication, same car, position and velocity')

def check_mounted(s,raw,info):
    # The same regional selection can be authored with different placements.
    # Check the returned package, not the object count from a different kit.
    pkg=json.loads(raw)
    houses=pkg['street']['houses']
    assert len(houses)==2 and len(pkg['objects'])>0
    assert info['topology'][:3]==[len(houses),len(pkg['objects']),sum(bool(v.get('entry')) for v in houses)],info
    assert info['topology'][3]>=len(houses) and info['model'] and info['visible'],info
    if not pkg.get('play'):
        assert info['topology'][:4]==[2,8,2,7],info  # original V66 route
    assert s.e('''pkg=>{
      const a=G.actor().pkg,same=(u,v)=>JSON.stringify(u)===JSON.stringify(v)
      const houses=rows=>rows.map(h=>[h.id,h.ring,h.entry,h.levels,h.wall,h.roof])
      const objects=rows=>rows.map(o=>[o.id,o.mesh,o.x,o.z])
      return a.pin===pkg.pin&&a.selection.block===pkg.selection.block&&
        same(a.street.lanes,pkg.street.lanes)&&
        same(houses(a.street.houses),houses(pkg.street.houses))&&
        same(objects(a.objects),objects(pkg.objects))
    }''',pkg)
    h.log('PASS matching pin, footprint, every lane, wall, entrance and object',info['topology'])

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
    assert info['visible'] and info['authored'] and not info['preview'],info
    check_mounted(s,raw,info)
    h.log('PASS',round(distance,1),'m approach and three crossings, reload',reload,info['topology'])
    objects=json.loads(raw)['objects']
    # The V67 AI fixture places a lime tree on the older test route and
    # parks the shared car further south. Walk the pavement around them.
    court=any(o.get('mesh')=='br/tree@2' and abs(o['x']-4.7151)<.01 and abs(o['z']-18.6597)<.01 for o in objects)
    if not reload:
        route(s,[31,20])
        s.e('G.lookAt([10,-8])')
        s.shot('public-facade')
        if court:
            for point in [[22,29],[-19.78,65.65],[-23.58,68.89]]:
                route(s,point)
            driver(s)
            drive(s,1,True)
            drive(s,-1)
            h.log('PASS second guest entered the submitted car and drove out and back')
        return
    # Cross by the zebra, keeping clear of the submitted lamp post and trees.
    route(s,[31,20])
    # The exact pavement clips can move a doorway to another frontage.
    # Approach the submitted entrance from its outward normal on foot.
    houses=json.loads(raw)['street']['houses']
    house=houses[0]
    if house['entry'][0]!=2:
        house=houses[1]
        assert house['entry'][0]==2
        approach=[[11,21.5],[-13,21.5]] if court else [[7,19],[-13,19]]
        for waypoint in [*approach,[-21,12.4]]:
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
        s.p.bring_to_front()
        h.settled(s)
        s.shot('confirm',False)
        h.confirm(s)
        journey.play(s)
        info=s.e('q=>G.configure(q)',site['selection'])
        assert info['preview'],info
        check_mounted(s,raw,info)
        assert info['collision']==['published',None,'published']
        s.click('#globe')
        s.at('#previewMap').wait_for()
        s.shot('preview-map',False)
        s.click('#stayPreview')
        ghost_walk(s)
        driver(s)
        drive(s,1,True)
        drive(s,-1)
        ghost_drive(s)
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
        # Publication and both live owner crossings are complete. Keep the
        # independent guest running while the publisher leaves the game.
        s.p.close()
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
