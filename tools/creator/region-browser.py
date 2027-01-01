"""Private mobile browser checks for physical Malmö portal crossings and the real Build here UI.
Use the normal built test worker (no production access). This is a physics test, not a frame benchmark.
"""
import json,shutil,os,zipfile,io
import browser as h

probe="""import {compactPlan as streetPlan,loadStreets as loadOffers} from './creator/compact-street.js'
import links from './malmo/region-route.json'
import {xz as XZ,es as ES} from './malmo/places.js'
import {startMotion as initCar} from './chassis.js'
// in scene
G.checkSite=async(site)=>{
 const clear=(x,z)=>malmo.nav.safe(x,z,0,.29,null,true)&&malmo.nav.ground(x,z)==null
 const choice=streetPlan({cities:{},pin:site.pin},[],links.route[6],clear,await loadOffers()).choices[0]
 const expected=choice.site
 return JSON.stringify(expected.selection)===JSON.stringify(site.selection)&&JSON.stringify(expected.ring)===JSON.stringify(site.ring)
}
G.returnPoint=()=>G.cam(...XZ(...links.approaches[1].at(-1)))
G.overlook=()=>{
 const [a,b]=links.route.slice(6,8),[x,z]=XZ(...a),[u,v]=XZ(...b)
 return G.cam(x,z,Math.atan2(x-u,z-v),.12)
}
G.drive=(back=false,wide=false)=>{
 const next=[264281923,1467147380,1304052811,1304052748,1304052606]
 const line=wide?next.flatMap((id,n)=>map.sparse.roads.find(r=>r[0]===id)[3].slice(n?1:0)):[...links.approaches[0].slice(1).reverse(),...links.route,...links.approaches[1].slice(1)].map(p=>XZ(...p))
 if(back)line.reverse()
 const [x,z]=line[0],m=G.car
 const angle=Math.atan2(z-line[1][1],line[1][0]-x)
 initCar(m)
 const initial=wide?23:16
 Object.assign(m,{x,z,angle,speed:initial,vx:Math.cos(angle)*initial,vz:-Math.sin(angle)*initial})
 Object.assign(player,{x:m.x,z:m.z,level:0})
 if(wide)malmo.field.update(...ES(x,z),true)
 const state=[],legs=[]
 let total=0
 for(let i=1;i<line.length;i++){
  const [x,z]=line[i-1],[u,v]=line[i]
  let d=Math.hypot(u-x,v-z)
  legs.push({x,z,ux:(u-x)/d,uz:(v-z)/d,len:d,start:total})
  total+=d
 }
 const fit=(x,z)=>legs.map(p=>{
   const s=Math.max(0,Math.min(p.len,p.ux*(x-p.x)+p.uz*(z-p.z)))
   return [p.start+s,Math.hypot(x-p.x-p.ux*s,z-p.z-p.uz*s)]
 }).sort((a,b)=>a[1]-b[1])[0]
 const point=d=>{
  const p=legs.find(p=>p.start+p.len>=d)||legs.at(-1),s=d-p.start
  return [p.x+s*p.ux,p.z+s*p.uz]
 }
 const turns=legs.map((p,i)=>i&&Math.abs(legs[i-1].ux*p.uz-legs[i-1].uz*p.ux)>.52?p.start:null).filter(Boolean)
 for(let i=0;i<(wide?3600:2400);i++){
   const [d,error]=fit(m.x,m.z)
   const [u,v]=point(d+Math.min(8,2.1+m.speed*.31)),bearing=Math.atan2(m.z-v,u-m.x)
   const change=bearing-m.angle,steer=Math.max(-1,Math.min(1,-2.14*Math.atan2(Math.sin(change),Math.cos(change))+.21*m.turn))
   const next=turns.find(t=>t>d-6)??1e5
   const goal=Math.min(wide?25:17,Math.sqrt(Math.max(0,next-d-7)*10+29))
   const pedal=m.speed>goal+1?-.82:m.speed<goal-.3?1:goal/m.spec.top
   vehicle.update(.02,steer,pedal)
   malmo.field?.update(...ES(m.x,m.z))
   malmo.region.update(...ES(m.x,m.z),.02)
   state.push([+d.toFixed(2),+m.speed.toFixed(2),+error.toFixed(2),+m.alt.toFixed(2),unbuiltStreet(m.x,m.z),+steer.toFixed(2),+goal.toFixed(1),+pedal.toFixed(1)])
   if(d>=total-1||!Number.isFinite(error)||error>6||m.alt>0||m.speed<.05)break
 }
 return state
}
G.delayLanding=()=>{
 const fetch=window.fetch
 const path='/'+links.cells[0].hash+'.json'
 const release=new Promise(resolve=>{G.allowLanding=resolve})
 window.fetch=async (url,args)=>{
   const response=await fetch(url,args)
   if(String(url).endsWith(path)){G.waiting=true;await release}
   return response
 }
}
G.portal=async(i,back=false,initial=29,late=false)=>{
 const [p,...line]=links.approaches[i]
 const [x,z]=XZ(...p),[a,b]=XZ(...line.at(-1)),len=Math.hypot(x-a,z-b)
 const ux=(x-a)/len*(back?-1:1),uz=(z-b)/len*(back?-1:1)
 const car=malmo.regionalCars[i]
 if(!vehicle.active&&!vehicle.seat(car))throw Error('Missing car')
 const m=G.car??=car
 initCar(m)
 const angle=Math.atan2(-uz,ux)
 Object.assign(m,{x:x-ux*17,z:z-uz*17,angle,speed:initial,vx:ux*initial,vz:uz*initial})
 Object.assign(player,{x:m.x,z:m.z,level:0})
 const state=[]
 // The ride accumulator runs at 90 Hz. Sample two complete ticks for
 // an exact instantaneous distance check even if a prior step left debt.
 const dt=2/90
 for(let n=0;n<68;n++){
   const k=[m.x,m.z,m.angle,m.speed]
   vehicle.update(dt,0,1)
   malmo.region.update(...ES(m.x,m.z),dt)
   if(late&&(n===0||n===40)){
     const landing=malmo.region.cells[0]
     const current=()=>[m.x,m.z,m.speed,m.angle,m.alt,m.vx,m.vz]
     const p=current()
     if(n===0){
       for(let j=0;!G.waiting&&j<80;j++)await new Promise(r=>setTimeout(r,10))
       if(!G.waiting||landing.near)throw Error('Missing delayed detail')
     }else{
       if(landing.near||!landing.shell?.visible)throw Error('Base was retired early')
       G.allowLanding()
       for(let j=0;!landing.near&&j<80;j++){
         await new Promise(r=>setTimeout(r,10))
         malmo.region.update(...ES(m.x,m.z),dt)
       }
       if(!landing.near?.visible||landing.shell.visible)throw Error('No atomic handoff')
       G.swapped={n,metresBeyond:ux*(m.x-x)+uz*(m.z-z),time:landing.time}
     }
     if(current().some((q,j)=>q!==p[j]))throw Error('Detail arrival displaced vehicle')
   }
   state.push([+(ux*(m.x-x)+uz*(m.z-z)).toFixed(2),+m.speed.toFixed(2),
      +Math.hypot(m.x-k[0],m.z-k[1]).toFixed(3),+(m.angle-k[2]).toFixed(5),
      +player.level.toFixed(2),unbuiltStreet(m.x,m.z),+m.alt.toFixed(2)])
 }
 return state
}
G.info=()=>({people:outside.people.filter(o=>o.g.visible&&unbuiltStreet(o.x,o.z)).length,cars:malmo?.regionalCars?.map(m=>ES(m.x,m.z)),pos:ES(player.x,player.z),r:malmo?.region?.stats?.(),
 status:malmo?.region?.cells.map(t=>[t.config.kind,!!t.near,t.shell?.visible,t.time]),ui:el('buildMode').innerText,
 label:el('place').innerText,off:el('edgeOffer').hidden&&el('here').hidden})
G.fetchAll=async(point)=>{
 for(let n=0;n<90;n++){
  malmo.region.update(...(point||ES(player.x,player.z)),.025)
  await new Promise(resolve=>setTimeout(resolve,16))
  if(malmo.region.stats().inflight===0&&n>=12&&malmo.region.cells.every(c=>!c.ready))break
 }
 return G.info()
}
"""
def selection(s):
    s.click('#buildMode')
    s.at('#creatorMap[open]').wait_for()
    s.at('#kitButton:enabled').wait_for(timeout=80000)
    h.settled(s)
    text=s.at('#sheetContent').inner_text()
    h.log('Selected',text[:260])
    assert 'Ängelholmsgatan' in text and 'Street area' in text
    assert s.at('#uploadBuild').is_visible()
    s.shot('build-here',False)
    minus=s.at('[aria-label="Shrink street area"]')
    plus=s.at('[aria-label="Expand street area"]')
    area=s.at('.city-size output')
    first=area.inner_text()
    assert minus.is_disabled()
    for b in (plus,minus):
        s.click(b)
        s.at('#kitButton:enabled').wait_for(timeout=24000)
        h.settled(s)
        assert (first!=area.inner_text())==(b is plus)
    with s.p.expect_download(timeout=160000) as download:s.click('#kitButton')
    raw=download.value.path().read_bytes()
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        assert not z.testzip()
        area=json.loads(z.read('site.json'))
        survey=json.loads(z.read('map.json'))
        ref=survey['streetArea']
        world=json.loads(z.read('world/index.json'))
        assert world['selection']==[area['ring']]
        assert 'ODbL' in world['credit']
        assert z.read('world/atlas.json.gz')==h.Path('src/malmo.gz').read_bytes()
        assert z.read('world/field.json.gz')==h.Path('src/malmo/region-field.gz').read_bytes()
        edges,=json.loads(z.read('world/edges.json'))
        assert edges['selection']==0 and len(edges['roads'])>=2
        assert all(abs(sum(n*n for n in p['inward'])-1)<.001 for p in edges['roads'])
        assert survey['world']['crossings']=='world/edges.json' and b'world/map.svg' in z.read('BUILD.md')
        import xml.etree.ElementTree as ET
        tree=ET.fromstring(z.read('world/map.svg'))
        # Some offline readers ignore the overflow of a nested SVG. Keep
        # source geometry inside the map window and out of the legend.
        assert tree.find(".//{*}clipPath[@id='window']/{*}rect") is not None
        assert tree.find("./{*}g[@clip-path='url(#window)']") is not None
        assert all(e.get('href')==None and not e.tag.endswith('script') for e in tree.iter())
        assert all(set(p)<=set('name kind revision mark ring trip'.split()) for p in world['published'])
        if os.getenv('BR_PILOT_FRAMES')=='1':
            assert {p.get('trip') for p in world['published']} >= {'emporia','ovagen'}
        if h.P:(h.P/'world.svg').write_bytes(z.read('world/map.svg'))
        h.log('PASS route kit context',world['counts'],len(edges['roads']),[p.get('trip') for p in world['published']])
        ids={v.get('id') for v in survey['vectors'] if v.get('geometry')=='building outline'}
        # Pin the compact starter to the original Friisgatan gap. Previously
        # this chose the full pilot corridor to include the opposite row.
        assert ref['buildings']==[121] and 121 in ids
        assert len(ref['blocks'])==1
        sides=ref['blocks'][0]['sides']
        assert len(sides)==2 and sorted(sides)==[[],[121]]
        assert area['selection']['block']==';'.join(str(round(x*10))+','+str(round(z*10)) for x,z in area['outline'])
        assert s.e('s=>G.checkSite(s)',area)
        h.log('PASS matching street ZIP',len(raw),len(area['ring']),len(ref['buildings']))
    s.at('#downloadAgain').wait_for()
    assert s.at('#uploadFinished').is_visible() and s.at('#needHelp').is_visible()
    assert s.at('#howToBuild').is_visible() and not s.at('#kitButton,#allDrafts').count()
    s.shot('build-ready',False)
    s.click('#creatorBack')
    s.at('#creatorMap').wait_for(state='hidden',timeout=8000)
    s.click('#buildMode')
    s.at('#downloadAgain').wait_for(timeout=28000)
    assert not s.at('#kitButton').count()
    with s.p.expect_download(timeout=85000) as dl:s.click('#downloadAgain')
    assert dl.value.path().read_bytes()==raw
    h.log('PASS same street returns to the exact saved ZIP')
    s.click('#creatorBack')
    s.at('#creatorMap').wait_for(state='hidden',timeout=8000)
    assert s.at('#buildMode').inner_text()=='Build here'
    s.e('G.returnPoint()')
    h.until(s,"document.getElementById('buildMode').innerText==='Resume build'")
    assert 'Unbuilt area' not in s.at('#place').inner_text()

def walk_and_board(s):
    # Start on the normal public-place route. Turn no camera and keep the
    # virtual clock separate from render throughput.
    start=s.e('G.info().pos')
    path=h.step(s,'w',139,46,74)
    here=s.e('G.info()')
    h.log('Forward from Friisgatan',start,here['pos'],here['ui'])
    assert here['ui']=='Build here' and 'Unbuilt area' in here['label']
    assert here['off'] and not s.e('G.door')
    assert all(abs(q[0]-p[0])<.52 and abs(q[1]-p[1])<.52 for p,q in zip(path,path[1:]))
    # Aim towards the parked car and continue on foot. Use both touch
    # actions and let the normal door animations and collision checks run.
    s.e('G.dt(46,8)')
    finger=s.ctx.new_cdp_session(s.p)
    try:
        # Keep the direction camera-relative, just like steering the left
        # stick by hand. Aim for the near door, not the middle of the car.
        finger.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':100,'y':622,'id':1}]})
        for i in range(31):
            x,y,d=s.e("""()=>{
                const m=G.hot.malmo.regionalCars[1],a=G.me[4]
                const dx=m.x-Math.sin(m.angle)*1.95-G.player.x,dz=m.z-Math.cos(m.angle)*1.95-G.player.z
                const d=Math.hypot(dx,dz)||.001
                return [(dx*Math.cos(a)-dz*Math.sin(a))/d,(dx*Math.sin(a)+dz*Math.cos(a))/d,d]
            }""")
            if d<.24:break
            finger.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':100+x*70,'y':622+y*70,'id':1}]})
            s.e('n=>G.dt(46,n)',min(6,max(1,int(d/.23))))
    finally:
        finger.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        finger.detach()
    s.e('G.dt(46,9)')
    choice=s.e("""()=>{
        const m=G.hot.malmo.regionalCars[1]
        G.look(Math.atan2(G.player.x-m.x,G.player.z-m.z),.14)
        G.dt(34,16)
        const d=q=>+Math.hypot(q.x-G.player.x,q.z-G.player.z).toFixed(2)
        return [G.info().ui,G.el('primaryName').textContent,!G.el('primaryHint').getClientRects().length,
          d(m),G.info().pos,G.play.near?d(G.play.near):null,G.info().people]
    }""")
    h.log('Touch approach',choice)
    assert choice[:3]==['Build here','Enter car',False],choice
    assert not choice[-1],choice
    s.at('#primaryHint').tap()
    s.e('G.dt(58,42)')
    assert s.e('G.hot.vehicle.driving') and s.at('#leaveCar').is_visible()
    s.at('#leaveCar').tap()
    s.e('G.dt(58,42)')
    assert not s.e('G.hot.vehicle.active') and s.e('G.info().ui')=='Build here'
    h.log('PASS natural touch approach and native compact touch actions')
    # This synthetic clock verifies only the control, never phone performance.
    s.click('#help')
    if not s.at('#perf').is_visible():s.click('details:has(#perf) > summary')
    s.click('#perf')
    s.e('G.dt(40,56)')
    trial=s.at('#fps').text_content()
    assert 'Scale' in trial and '≥250 ms' in trial and 'Min ' in trial,trial
    s.click('#help')
    if not s.at('#perf').is_visible():s.click('details:has(#perf) > summary')
    s.click('#perf')
    assert not s.at('#fps').is_visible()
    h.log('PASS opt-in local frame details and dismissal')

def workflow(s):
    block=os.getenv('BR_NO_LANDING')
    if block:
        atlas=json.loads(h.Path('src/malmo/region-route.json').read_text())
        for card in atlas['cells']:
            if card['kind']=='landing':s.ctx.route('**/regions/*/'+card['hash']+'.json',lambda r:r.fulfill(status=503,body=''))
    s.main('/?qa=owner&area=MMA-FRIISGATAN')
    arrival=s.e('G.fetchAll()')
    h.log('Local approach',arrival)
    assert arrival['ui']=='Build'
    assert len(arrival['cars'])==2
    assert any(q[1] for q in arrival['status'] if q[0]=='landing')==bool(not block)
    if os.getenv('BR_EXTEND'):
        s.e('G.car=G.hot.malmo.regionalCars[1];G.hot.vehicle.seat(G.car)')
        for back in (False,True):
            path=s.e("b=>G.drive(b,true)",back)
            h.log('Native wide drive',back,len(path),path[0][1],path[-1][:2],max(q[2] for q in path),min(q[1] for q in path),s.e('G.hot.malmo.field.stats()'))
            assert path[-1][0]>824 and max(q[2] for q in path)<3 and all(q[1]>2 and not q[3] for q in path)
            assert all(q[4] for q in path[-260:] if not back) and all(q[4] for q in path[:260] if back)
            assert s.e('G.hot.malmo.field.stats().peak')<60
        h.log('PASS Ystadsgatan at speed through the outer cells and back')
        return
    if os.getenv('BR_WALK'):
        walk_and_board(s)
        return
    if os.getenv('BR_LATE'):
        assert not block and not arrival['status'][0][1]
        s.e('G.delayLanding()')
        trace=s.e('G.portal(0,true,29,true)')
        handoff=s.e('G.swapped')
        assert 5<handoff['metresBeyond']<16
        assert sum(q[5]!=p[5] for q,p in zip(trace,trace[1:]))==1
        assert all(v>=28.8 and .28<dist<.73 and abs(dist-v/45)<.0025 and abs(turn)<.00001 and abs(y)<.001 and alt==0 for d,v,dist,turn,y,ghost,alt in trace)
        h.log('PASS delayed authored approach after crossing',handoff)
        return
    s.e('G.overlook()')
    v=s.e('G.fetchAll()')
    h.log('At centre',v)
    assert v['ui']=='Build here' and 'Unbuilt area' in v['label'] and v['off'] and v['r']['mounted']>0
    assert v['r']['peak']<=2 and v['r']['bytes']<=65536
    if block:assert all(not q[1] and q[2] for q in v['status'] if q[0]=='landing')
    left=s.at('#place').bounding_box();right=s.at('#buildMode').bounding_box()
    assert left['x']+left['width']+4<=right['x'],[left,right]
    if os.getenv('BR_PHOTO'):s.shot('unbuilt')
    if os.getenv('BR_KIT'):selection(s)
    for i,back,initial in [(i,b,v) for v in (29,40) for i,b in [(0,False),(1,True),(1,False),(0,True)]]:
        path=s.e('([i,r,v])=>G.portal(i,r,v)',[i,back,initial])
        edge=[k for k in range(1,len(path)) if path[k][5]!=path[k-1][5]]
        def check_step(step):
            d,v,dist,turn,y,ghost,alt=step
            return v>=min(initial-.2,38) and .28<dist<.94 and abs(dist-v/45)<.0025 and abs(turn)<.00001 and abs(y)<.001 and alt==0
        assert len(edge)==1 and path[0][5]==back and path[-1][5]!=back,(edge,path[0],path[-1])
        assert all(map(check_step,path)),(i,back,initial,[k for k in path if not check_step(k)][:2])
        assert all(abs(q[1]-p[1])<.15 for p,q in zip(path,path[1:]))
        h.log('PASS drive',i,back,'seams',edge,'speed min',min(k[1] for k in path),'max',max(k[1] for k in path))
    for back in (False,True):
        path=s.e('r=>G.drive(r)',back)
        if h.P:(h.P/('drive-'+str(back)+'.json')).write_text(json.dumps(path))
        h.log('Route',back,len(path),path[0][1],path[-1][:2],max(q[2] for q in path),min(q[1] for q in path))
        assert path[-1][0]>389 and not path[0][4] and not path[-1][4] and sum(q[4]!=p[4] for p,q in zip(path,path[1:]))==2
        assert all(q[1]>2 and not q[3] for q in path)
    h.log('Return',s.e('G.fetchAll()'))
    assert not s.bad
if __name__=='__main__':
    with h.sync_playwright() as pw:
        h.pw=pw
        browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--enable-webgl'])
        h.worker=h.Worker()
        h.app=h.instrument(probe)
        s=h.Session(browser,True,False)
        try:workflow(s)
        except Exception:
            s.report()
            raise
        finally:s.close();h.worker.close();browser.close()
