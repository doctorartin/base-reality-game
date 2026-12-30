"""Private, local browser QA with real inputs and an instrumented game clock.
TOUCH=1 uses Chrome touch emulation. No publication or service writes.
"""
from pathlib import Path
import math,sys,os,shutil,json
sys.path.insert(0,str(Path('tools/creator').resolve()))
import browser as h

probe=Path('tools/rooms/probe.js').read_text()+"""
G.reports=[]
G.line=()=>({moving:gear.moving,at:G.info(),opening:interaction?.target?.opening,deck:!!interaction?.target?.balcony,
  floors:[...homes.active.values()].flatMap(a=>a.panels.list.filter(p=>p.exterior&&p.broken).map(q=>q.storey))})
G.breach=()=>{
 const parts=[...homes.active.values(),...homes.hits.pool.shown.values()].flatMap(a=>a.panels.list)
 const f=parts.find(p=>p.fracture?.source)?.fracture??parts.find(p=>p.fracture)?.fracture
 const count=name=>outside.scene.getObjectByName('Rooms · '+name)?.count
 return {source:f?.source,points:f?.rim.length,panes:f?.panes.length,area:f?.limits,
  lined:parts.filter(p=>p.gaps).length,dust:count('dust'),stones:count('fragments'),shards:count('shards'),cracks:count('fissures')}
}
const impactFeedback=outside.surfaceFeedback
outside.surfaceFeedback=r=>{
  if(r)G.reports.push({...r,point:r.point?.toArray()})
  impactFeedback(r)
}
G.screen=(x,y,z)=>{
  camera.updateMatrixWorld()
  const v=new T.Vector3(x,y,z).project(camera)
  return [Math.round((v.x+1)*innerWidth/2),Math.round((1-v.y)*innerHeight/2)]
}
G.cast=(x=innerWidth/2,y=innerHeight/2)=>{
  camera.updateMatrixWorld()
  const d=new T.Vector3(x*2/innerWidth-1,1-y*2/innerHeight,.6).unproject(camera).sub(camera.position).normalize()
  const c=homes.hits.trace(camera.position,d,actionRange())
  return {point:c?.point.toArray(),mesh:c?.draw?.name,glass:c?.face?.glass,fit:c?.face?.bounds,sealed:!!c?.sealed,deck:c?.slab?.k,dist:c?.distance}
}
G.seen=()=>[...homes.hits.pool.shown.values()].map(({panels})=>panels.list.map(p=>[p.id,p.kind,p.damage]))
G.arm=id=>{
  const item=props.items.find(i=>i.id===id&&i.find)
  if(!item)return false
  balance.drop(player);balance.equipBranch(item);item.state='taken';G.dt(32,7)
  return balance.equipped===id
}
"""

def run(s,route):
 q=s.e
 if route=='creator':
  raw=Path(os.environ['ROOM_PACKAGE']).read_bytes()
  h.enterMap(s)
  s.click('#modeBuild')
  s.file('#uploadBuild',raw,'Connected entrances · practice 3D package.br.json')
  h.confirm(s)
  s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=190000)
  s.ready()
  assert q('G.created.current.pkg')==json.loads(raw) and q('G.created.current.place.draft')
  assert q("G.arm('pop')")
 else:
  s.main('/?drive=wall' if route=='drive' else '/?rooms='+route)
 q('G.dt(32,7)')
 def shot(name):
  if not os.environ.get('FAST'):s.shot(route+'-'+name)
 def third():
  view=q('G.view()')
  h.log("chase",view)
  assert view['visible'] and view['centre'] and view['distance']>.28,view
 def debris(kind=None):
  data=q('G.breach()')
  h.log('debris',data)
  assert 0<data['stones']<=24 and 0<=data['shards']<=120
  if kind:
   assert data.get('source')==kind and data['points']>=6,data
  return data
 def click(at=None,n=32):
  if s.mobile:
   if not at:
    rail=q("G.el('actionHint').getBoundingClientRect().toJSON()")
    at=[rail['x']+rail['width']*.64,rail['y']+16] if rail['width'] else [235,380]
   s.p.touchscreen.tap(*at)
   s.p.wait_for_timeout(405)
  else:
   # The avatar at the centre now cycles gear. Use the exposed part
   # of the panel for desktop actions, or a side window of the car.
   if not at:at=[616,299] if route=='glass' else [572,368]
   s.p.mouse.click(*at)
  q('n=>G.dt(40,n)',n)
 def last():
  hit=q('G.reports.at(-1)')
  assert hit, q('[G.info(),G.cast(),G.seen()]')
  h.log('impact',hit)
  return hit
 def restore():
  s.click('#reset')
  q('G.dt(35,12)')
  assert q("!G.seen().length&&[...G.homes.active.keys()].every(id=>G.homes.damage(id).broken===0)")
  d=q("G.breach()")
  assert not any(d[k] for k in ('dust','stones','shards','cracks','lined'))
 h.log('at',route,q('[G.info(),G.cast()]'))
 if route in ('chain','balcony'):
  def trip(up,expected=None):
   a=q("G.line()")
   h.log("line",a)
   assert a["at"].get("action")==("Grapple" if up else "Rappel"),a
   if expected:assert a.get("opening")==expected,a
   if route=='balcony' and up:assert a["deck"],a
   # Click the visible opening away from the avatar's equipment switch.
   click(None if s.mobile else [835,298],n=1)
   def follow(n):
    failed=q("""n=>{
     const missed=[]
     for(let i=0;i<n;i++){
      G.dt(38)
      const v=G.view()
      if(!v.visible||!v.centre||v.distance<.26)missed.push([i,G.me.slice(0,3),v])
     }
     return missed
    }""",n)
    assert not failed,(len(failed),failed[:2])
   follow(10)
   assert q("G.line().moving"),q("G.line()")
   third()
   if up:shot('flight-'+str(expected or 'deck'))
   follow(88)
   third()
   b=q("G.line()")
   assert not b["moving"] and ((b["at"]["me"][2]-a["at"]["me"][2])*(1 if up else -1)>1.65),b
   if expected:assert b['at']['building']['level']==expected,b
  def look(down=False):
   yaw=math.atan2(.993453,.11424) if route=='chain' else 1.533202
   q("([a,b])=>{G.look(a+Math.PI,b);G.dt(35,12)}",[yaw,.43 if down else -.22])
  shot('approach')
  if route=='chain':
   trip(True,1)
   look()
   shot('out')
   trip(True,2)
   look()
   trip(True,3)
   look(True)
   shot('upper')
   for k in (2,1,None):
    trip(False,k)
    if k:look(True)
  else:
   trip(True)
   assert abs(q('G.me[2]')-4.445)<.03
   look()
   shot('deck')
   trip(True)
   assert q("G.me[2]>6.3")
   look(True)
   trip(False)
   assert abs(q('G.me[2]')-4.445)<.03
   look(True)
   trip(False)
  assert q('G.me[2]<.36 && !G.homes.inside'),q('G.line()')
  s.click('#reset')
  q('G.dt(35,14)')
  assert q("G.info().action==='Grapple'"),q('G.line()')
 elif route=='drive':
  assert q("G.info().action==='Drive car'")
  shot('before')
  car=q('()=>{const p=G.play.interaction.target;return G.screen(p.x,1.08,p.z)}')
  click(None if s.mobile else car,n=53)
  assert q("G.hot.vehicle.phase==='driving'")
  if s.mobile:
   c=s.ctx.new_cdp_session(s.p)
   def touch(k,y=0):
    pts=[] if not y else [{'id':1,'x':84,'y':y}]
    c.send('Input.dispatchTouchEvent',{'type':'touch'+k,'touchPoints':pts})
   touch('Start',676)
   for y in [656,630,600,569]:touch('Move',y)
  else:s.p.keyboard.down('w')
  for i in range(13):
   q('G.dt(34,7)')
   if q('G.reports.length'):break
  if s.mobile:touch('End')
  else:s.p.keyboard.up('w')
  q('G.dt(31,8)')
  assert last()['broken'] and q('G.reports.length')==1
  assert q('G.homes.active.size && [...G.homes.active.values()].some(a=>a.panels.list.some(p=>p.broken))')
  d=debris('car')
  assert d['panes'] and d['lined']>1
  shot('impact')
  restore()
  assert q("G.info().action==='Drive car'")
 elif route in ('slab','roof'):
  expect=1 if route=='slab' else 2
  first=q('G.cast()')
  assert q("G.info().action==='Pulse' && G.info().building.level===1")
  third()
  assert first.get('deck')==expect,first
  shot('before')
  click(None if s.mobile else [616,372],n=31)
  hit=last()
  assert hit['broken'] and hit['label']==('Floor broken' if expect==1 else 'Roof broken'),hit
  assert q("G.homes.inside.panels.slabs.length>0")
  q("G.dt(34,30)")
  after=q("G.cast()")
  third()
  h.log("through deck",after)
  assert after.get('deck')!=expect and not after['sealed'],after
  shot('after')
  if route=='slab':
   a=q("""()=>{const p=G.reports[0].point
    return walkTo({x:p[0],z:p[2]},36)}""")
   h.log("drop",a)
   assert q("Math.abs(G.me[2]-G.homes.inside.b.base)<.003"),a
   shot('landed')
  restore()
  assert q("G.cast().deck")==expect
 elif route=='hatch':
  third()
  assert q("G.info().action==='Open hatch' && G.info().building.level===1")
  shot('before')
  click(n=24)
  assert q("G.homes.inside.live.hatch.open===1")
  shot('open')
  q("steer(trail(1))")
  third()
  h.log("roof",q("G.info()"))
  assert q("G.info().building.zone==='roof'")
  shot('roof')
  q("G.dt(35,24)")
  third()
  shot('settled')
  h.log("sight",q("[G.view(),G.rifle(),G.obstruction()]"))
  assert q("G.info().alt==='Equip sniper' && !G.obstruction().length")
  xy=q("G.rifle().point")
  assert xy and all(0<a<b for a,b in zip(xy,q('[innerWidth,innerHeight]')))
  click(xy,n=36)
  h.log("pickup",q("[G.info(),G.rifle()]"))
  assert q("G.rifle().weapon==='vista' && G.info().action==='Fire'")
  shot('armed')
  assert q('G.rifle().canFire')
  # Aim away from the character. Clicking the avatar cycles inventory.
  click(None if s.mobile else [742,297],n=3)
  h.log("fired",q("[G.rifle(),G.view()]"))
  assert q("!G.rifle().canFire && G.rifle().weapon==='vista' && G.view().visible")
  q("G.dt(40,23)")
  q("steer(trail(1).reverse())")
  assert q("G.info().building.level===1")
  restore()
 elif route=='corner':
  # A passing pedestrian can change the label until the wall is pointed at.
  assert q("['Pulse','Fire Harbour launcher'].includes(G.info().action)"),q('G.info()')
  # The mouse ray follows the cursor. Pitch down so the point just above
  # the avatar hits at standing height, as a centre-aimed mobile shot does.
  if not s.mobile:q("()=>{G.cam(57.264,33.5364,Math.atan2(.77,-.638),.079);G.dt(36,8)}")
  shot('before')
  click(None if s.mobile else [616,309],n=1)
  for i in range(45):
   if q('G.reports.length'):break
   q('G.dt(32,1)')
  q('G.dt(35,5)')
  hit=last()
  assert hit['broken'] and q('G.reports.length')==1
  d=debris('puff')
  q('G.dt(40,48)')
  shot('after')
  through=q('G.cast()')
  h.log("through",through)
  assert hit['open'] and not through['sealed'] and (not through.get('point') or through['point'][0]<49.8),through
  p=hit['point']
  assert abs(p[0]-51.7)<.21 and abs(p[2]-37.4)<1.17,p
  # The same hollow must be visible from the second street. The camera
  # change is only for inspection. Hit and reset use normal player input.
  q("()=>{G.cam(50.84,31.2,Math.PI,-.059);G.dt(36,9)}")
  shot('return')
  view=q('G.cast()')
  h.log('return',view)
  assert not view['sealed'] and (not view.get('point') or view['point'][2]>38.74),view
  # Fire from the other street too. Avoid clicking over the avatar.
  q("up=>{G.cam(48.45,31.2,Math.PI,up);G.dt(36,16)}",-.054 if s.mobile else .085)
  h.log("adjacent",q('G.cast()'))
  click(None if s.mobile else [616,309],n=24)
  second=last()
  assert q('G.reports.length')==2 and second['broken'] and math.dist(second['point'],p)<3.7,second
  q('G.dt(38,57)')
  q("()=>{G.cam(55.73,31.64,2.50,-.074);G.dt(36,10)}")
  shot('overlap')
  a=q("""()=>{G.cam(54,38.14657,Math.PI/2,0);G.dt(36,9)
    return walkTo({x:49.9,z:38.14657},3)}""")
  h.log('through corner',a)
  assert q("!!G.homes.inside") and a['distance']<.35,a
  shot('inside')
  restore()
  assert q("G.cast().point&&!G.cast().sealed")
 elif route in ('pulse','masonry'):
  assert q("G.info().action==='Pulse'")
  shot('before')
  click(n=1)
  # Freeze the clock relative to the impact, regardless of flight time.
  for i in range(45):
   if q('G.reports.length'):break
   q('G.dt(32,1)')
  q('G.dt(35,6)')
  d=debris('puff')
  if route=='pulse':assert d['panes'] and d['shards'] and d['lined']>1
  shot('falling')
  q('G.dt(40,44)')
  hit=last()
  if route=='masonry':
   assert hit['open'] and hit['label']=='Passage open' and q('G.reports.length')==1
   assert d['points']>=15 and d['lined']>1 and not d['panes'] and d['dust']
   shot('after')
   a=q("""()=>{const p=G.reports[0].point
     return walkTo({x:p[0]+.11,z:p[2]-.85},3)}""")
   assert q("!!G.homes.inside") and a['distance']<.35,a
   h.log('walked through curved opening',a)
   restore()
   assert not s.bad,s.bad
   h.log("PASS",s.device,route)
   return
  assert hit['broken'] and hit['open'] and q('G.reports.length')==1
  assert q('G.homes.active.size && [...G.homes.active.values()].some(a=>a.panels.list.some(p=>p.broken))')
  shot('after')
  a=q("""()=>{const p=G.reports[0].point
    return walkTo({x:p[0]-.85,z:p[2]-.07},3)}""")
  assert a['zone']=='hall' and a['distance']<.35,a
  assert q("G.homes.inside.index.size===2&&info().building.doors.every(d=>!d.open)")
  h.log('walked in',a)
  shot('inside')
  restore()
  assert q('G.cast().glass')
 elif route=='glass':
  assert q("G.info().action==='Fire'&&G.cast().glass")
  shot('before')
  click(n=1)
  d=debris()
  assert 0<d['cracks']<d['shards']
  shot('splinter')
  q('G.dt(39,8)')
  later=debris()
  assert later['cracks']>d['cracks'] and later['shards']==d['shards']
  shot('falling')
  q('G.dt(40,33)')
  assert not q('G.breach().shards')
  hit=last()
  assert hit['glass'] and hit['broken'] and not hit['open']
  through=q('G.cast()')
  assert not through['sealed'] and (not through.get('point') or math.dist(through['point'],hit['point'])>.2),through
  shot('shattered')
  xy=q('G.screen(14.98,3.04,.02)')
  brick=q('v=>G.cast(...v)',xy)
  h.log('off-axis',xy,brick)
  assert brick['glass']==False
  for i in range(3):
   # The second and third rays should meet the carved face. Measure the
   # real target for this shot instead of expecting the old surface depth.
   target=q('v=>G.cast(...v)',xy)
   assert target['glass']==False and math.dist(brick['point'][:2],target['point'][:2])<.075,target
   assert 0<=brick['point'][2]-target['point'][2]<.143,target
   if i:assert target['point'][2]<brick['point'][2]-.06
   click(xy,n=5 if i==2 else 32)
   if i==2:
    d=debris('pop')
    assert not d['shards'] and d['dust']
    shot('rubble')
    q('G.dt(40,38)')
   hit=last()
   assert (not hit['glass'] and hit['broken']==(i==2) and
    math.dist(hit['point'],target['point'])<.01 and q('G.reports.length')==2+i)
   if i==0:shot('crack')
  shot('wall')
  restore()
  assert q('G.cast().glass')
 elif route in ('stockholm','tower','creator'):
  if route!='creator':assert q("G.arm('pop')")
  xy=q("()=>[Math.round(innerWidth*.62),Math.round(innerHeight*.2)]")
  c=q('v=>G.cast(...v)',xy)
  h.log("upper aim",c)
  assert c['glass'] is not None and c['point'][1]>2.5
  count=1 if c['glass'] else 3
  for i in range(count):
   target=q('v=>G.cast(...v)',xy)
   assert math.dist(target['point'],c['point'])<.25
   click(xy)
   hit=last()
   assert hit['glass']==c['glass'] and hit['broken']==(i==count-1)
   assert math.dist(hit['point'],target['point'])<.01
  assert q('G.reports.length')==count
  new=q("v=>G.cast(...v)",xy)
  assert not new.get('point') or math.dist(new['point'],c['point'])>.08,new
  shot('upper')
  restore()
 assert not s.bad,s.bad
 h.log("PASS",s.device,route)
if __name__=='__main__':
 with h.sync_playwright() as pw:
  h.pw=pw;h.worker=h.Worker()
  try:
   h.app=h.instrument(probe)
   browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
    args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas','--disable-gpu-rasterization','--disable-dev-shm-usage','--enable-webgl'])
   for route in sys.argv[1:] or ['glass','pulse','drive','masonry']:
    s=h.Session(browser,mobile=bool(os.getenv('TOUCH')))
    try:run(s,route)
    except Exception:s.report();raise
    finally:s.close()
   browser.close()
  finally:h.worker.close()
