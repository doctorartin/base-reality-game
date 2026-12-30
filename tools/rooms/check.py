"""Private, local browser QA. Real game inputs with deterministic steering
and frame clock. No remote writes. Set TEST_DIR for screen captures, TOUCH=1
for emulation, ROOM_PACKAGE for the untouched occupancy-test return.
"""
from pathlib import Path
import math,sys,os,shutil,json
sys.path.insert(0,str(Path('tools/creator').resolve()))
import browser as h
probe=Path(__file__).with_name('probe.js').read_text()
def run(s,route):
 q=s.e
 if route=='creator':
  rawfile=Path(os.environ.get('ROOM_PACKAGE',''))
  assert rawfile.is_file(), 'Set ROOM_PACKAGE to the practice return from occupancy-test.mjs'
  h.enterMap(s)
  s.click('#modeBuild')
  s.file('#uploadBuild',rawfile.read_bytes(),'Connected entrances · practice 3D package.br.json')
  h.confirm(s)
  s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=190000)
  s.ready()
  assert q('G.created.current.pkg')==json.loads(rawfile.read_bytes())
  assert q('G.created.current.place.draft')
 else:s.main('/?rooms='+('lift' if route=='rail' else route))
 q('G.dt(32,5)')
 h.log('STATE',q('G.info()'))

 def shot(key):
  if os.environ.get('FAST'):return
  s.shot(route+'-'+key)
  if h.P:
   stats=q('drawStats()')
   h.log(key,stats)
   assert max(stats['floors']+[0])<=3
 def click(alt=False,xy=None,steps=17):
  if s.mobile:
   if not xy and alt and s.at('#alternateHint').is_visible():
    s.click('#alternateHint')
   else:
    if not xy:
     rail=q('G.el("actionHint").getBoundingClientRect().toJSON()')
     xy=[rail['x']+rail['width']*.64,rail['y']+16] if rail['width'] else [235,380]
    s.p.touchscreen.tap(*xy)
    if alt:s.p.touchscreen.tap(*xy)
   s.p.wait_for_timeout(405)
  else:s.p.mouse.click(*(xy or [616,372]),button='right' if alt else 'left')
  q('n=>G.dt(40,n)',steps)
 def expect(label):
  assert q('info().action')==label,(label,q('info()'))
 def strike(label,alt=False):
  assert q('info().'+('alt' if alt else 'action'))==label,(label,q('info()'))
  # Direct desktop hits follow the projected panel. A shoulder camera
  # offsets the cross-screen position of a wall the avatar faces.
  point=q("G.wallPoint(wall)") if not s.mobile and label=='Strike wall' else None
  click(alt,point,steps=48)
 def picker():
  click(True,steps=1)
  assert q("G.el('floorPicker').open && info().pause && home().live.car.phase==='idle'"),q('info()')
  assert q("G.el('floorPicker').querySelectorAll('button:disabled').length===1")
 def ride(floor,alt=False):
  h.log('board',q('[inLift(),info().action,info().alt]'))
  assert q('info().building.zone')=='lift'
  assert alt and q("info().alt==='Choose floor'")
  picker()
  s.button('Floor '+str(floor) if floor else 'Ground')
  q('G.dt(40,17)')
  assert q("!G.el('floorPicker').open && home().live.car.riding")
  if route=='tower' and floor:
   q('G.dt(50,96)')
   assert 1<q('G.me[2]')<180
   shot('moving')
  result=q('k=>sail(k)',floor)
  h.log('arrive',result)
  assert q('k=>Math.abs(G.me[2]-home().plan.floor(k))<.015',floor)
  q('steer([home().plan.call,home().plan.lobby])')
 def heading(expr):
  q('face('+expr+')')
 def entry():
  front=q('G.me.slice(0,3)')
  expect('Open door')
  shot('front')
  click(xy=q('G.toDoor()'))
  expect('Close door')
  assert q('G.me.slice(0,3)')==front and q('!G.inside&&!G.homes.inside')
  shot('open')
  # Actual keyboard or Chromium touch events across the sill.
  positions=h.step(s,'w',18,42)
  assert max(math.dist(a,b) for a,b in zip(positions,positions[1:]))<.24
  q('steer(seq().slice(1))')
  assert q('!!G.homes.inside&&!G.inside&&info().building.zone==="hall"')
  q('window.address=home().b.id')
  heading('trail(0)[3]')
  h.log('entrance · outside to lobby',front,q('info()'))
  shot('hall')
 def stair(n,down=False):
  q('k=>steer(k[1]?trail(k[0]).reverse():trail(k[0]))',[n,down])
  assert q('i=>Math.abs(G.me[2]-home().plan.floor(i))<.035',n if down else n+1)
 def hatch():
  heading('home().plan.hatch.exit')
  expect('Open hatch')
  assert q('home().live.hatch.open===0')
  shot('hatch')
  click(steps=5)
  assert q('home().live.hatch.goal===1 && home().live.hatch.open<1')
  q('G.dt(40,16)')
  assert q('home().live.hatch.open===1')
  stair(top-1)
  assert q('info().building.zone==="roof"')
  heading('home().plan.lobby')
  shot('roof')
  stair(top-1,True)
  assert q('info().building.level===home().plan.topFloor')
  h.log("top landing, hinged hatch, roof and return",q('[G.me[2],info().building.zone]'))
 def outside(n):
  q('i=>steer([...seq(i)].reverse().slice(0,-1))',n)
  heading('at('+str(n)+',0)')
  if n:
   expect('Open door')
   click()
  q('i=>steer([at(i,2.1)])',n)
  assert not q('G.homes.inside||G.inside') and q('G.me[2]<.31')
  heading('at('+str(n)+',0)')
  expect('Close door')
  assert q('i=>info().door===home().b.doors[i].slot',n)
  h.log('returned through correct entrance',q('[G.me.slice(0,3),info().door]'))
 def assert_solid():
  assert q('!G.homes.npcStep(wall.x,wall.z,G.player.x,G.player.z)')
  assert q('home().step(wall.x,wall.z,wall.bottom,.29,G.player.x,G.player.z,!!G.homes.inside)===false')
 def breach():
  heading('wall')
  assert_solid()
  strike('Strike wall')
  assert q('wall.damage>0&&!wall.open')
  assert_solid()
  shot('chip' if q('wall.exterior') else 'partition-chip')
  strike('Strike wall')
  strike('Strike wall')
  assert q('wall.broken&&wall.open&&!!wall.rubble')
  assert q('G.homes.npcStep(wall.x,wall.z,G.player.x,G.player.z)')
  assert q('!G.homes.npcStep(wall.rubble.x,wall.rubble.z,G.player.x,G.player.z)')
  shot('breach' if q('wall.exterior') else 'partition-breach')
 def reset():
  s.click('#reset')
  assert q('G.dt(40,12);G.homes.damage(address).total===0&&!G.homes.inside')
  assert q('!home()||[...home().index.values()].every(p=>!p.open&&!p.broken)')
  shot('reset')
 if route in ('lift','rail'):
  assert q("info().building.zone==='lift' && home().plan.topFloor===53"),q('G.info()')
  expect('Lift ↑ Roof')
  shot('cab')
  picker()
  assert q("G.el('floorPicker').querySelectorAll('.liftGrid button').length===53")
  shot('chooser')
  s.click('#floorPicker .close')
  assert q("!info().pause && !home().live.car.exitPath && inLift()[0]===0")
  picker()
  s.button('Floor 21')
  q('G.dt(36,20)')
  assert q('home().live.car.riding && !home().live.car.exitPath')
  h.log("selected",q('sail(21)'))
  q('G.dt(32,5)')
  expect('Lift ↑ Roof')
  click()
  assert q('home().live.car.riding && home().live.car.exitPath!==null')
  h.log("express",q('sail(53)'))
  h.log("dock",q("[info(),G.view(),G.obstruction()]"))
  shot('arrive')
  end=q("""()=>{
    const car=home().live.car,a=[]
    for(let i=0;i<240&&car.exitPath;i++){
     G.dt(34)
     if(i%9===0||!car.exitPath)a.push([i,G.me.slice(0,3),car.exitPath?.length,G.view(),info().building.zone])
    }
    G.dt(34,12)
    return [a,info(),G.rifle(),G.obstruction()]
  }""")
  h.log("walk",len(end[0]),end[1:])
  assert all(frame[3]['visible'] and frame[3]['centre'] for frame in end[0]),end[0]
  shot('roof')
  assert q("info().building.zone==='roof' && home().live.hatch.open===1 && !home().live.car.exitPath"),end
  assert q("info().alt==='Equip sniper' && G.view().visible && G.view().centre"),end
  click(True,steps=34)
  assert q("G.rifle().weapon==='vista'"),q('info()')
  shot('armed')
  expect('Fire')
  assert q("G.rifle().canFire && info().alt==='Close hatch'")
  if route=='rail':
   from terrace import terrace
   return terrace(s,click,shot)
  click(steps=1)
  assert q("!G.rifle().canFire && home().live.hatch.open===1")
  s.click('#reset')
  assert q("G.dt(40,12);info().building.zone==='lift'&&!G.rifle().weapon&&!home().live.car.exitPath")
  h.log("PASS selected floor, direct roof, sniper, reset",s.device)
  return
 if route in ('ledge','roofledge'):
  roof=route=='roofledge'
  if roof:
   assert q("info().building.zone==='roof' && Math.abs(G.me[2]-16)<.01")
   shot('before')
  if not s.mobile:s.p.keyboard.down('Shift')
  start=q('G.me')
  h.step(s,'w',19 if roof else 26,55)
  end=q('G.me')
  h.log("climbed",start,end,q('[info(),G.view()]'))
  shot('up')
  assert abs(end[2]-start[2]-(1.13 if roof else 2))<.035 and start[0]-end[0]>1.8 and q("G.view().visible && G.view().centre")
  h.step(s,'s',22 if roof else 31,55)
  if not s.mobile:s.p.keyboard.up('Shift')
  h.log("down",q("G.me"))
  assert abs(q('G.me[2]')-start[2])<.03 and q("G.view().visible")
  if roof:assert q("info().building.zone==='roof'")
  h.log("PASS run, mantle, traverse and descend",s.device,route)
  return
 if route=='station':
  if not q('G.info().door'):h.step(s,'w',5)
  assert q('G.info().door')=='malmo-c.skeppsbron.01'
  click()
  assert q('G.inside&&!G.homes.inside'),q('info()')
  shot('authored')
  s.click('#exit')
  assert q('G.dt(40,3);!G.inside&&G.info().door==="malmo-c.skeppsbron.01"')
  h.log('PASS original authored room and its return door')
  return
 if route=='creator':
  # Full joystick deflection runs. Keyboard W walks unless Shift is down.
  h.step(s,'w',28 if s.mobile else 54,48)
  assert 6.85<q('G.status().local[1]')<7.45
  assert q('!!G.created.current?.place.draft')
 entry()
 top=q('home().plan.last')
 if route=='tower':
  assert top==54
  q('steer([home().plan.call,home().plan.cab])')
  ride(top-1,True)
  shot('53')
  hatch()
  q('steer([home().plan.call,home().plan.cab])')
  ride(0,True)
  outside(0)
 elif route=='stockholm':
  stair(0)
  shot('upper')
  stair(0,True)
  outside(0)
  click()
  expect('Open door')
  click()
  expect('Close door')
  q('steer([at(0,-1.95)])')
  heading('at(0,0)')
  click()
  expect('Open door')
  strike('Strike door',True)
  assert q('[...home().index.values()][0].damage>0')
  strike('Strike door',True)
  assert q('[...home().index.values()][0].broken')
  shot('broken')
  q('steer([at(0,1.8)])')
  assert not q('G.homes.inside')
  reset()
 else:
  assert top==(3 if route=='creator' else 5)
  for n in range(top-1):
   stair(n)
   if n==0:
    heading('home().plan.cab')
    shot('landing')
  hatch()
  q('steer([home().plan.call])')
  expect('Call lift')
  click()
  q('n=>sail(n)',top-1)
  q('steer([home().plan.cab])')
  ride(0,True)
  outside(1)
  click()
  expect('Open door')
  shot('second')
  if route=='creator':
   strike('Strike door',True)
   strike('Strike door',True)
  else:
   click()
   expect('Close door')
  q('steer([at(1,-1.18)])')
  assert q('address===info().building.id&&info().building.doors.length===2&&info().building.doors.every(d=>d.open)')
  h.log('two doors retain state',q('info().building'))
  if route=='block':
   q('window.wall=pickBay(0,p=>p.id==="face.0.0.3.37");steer([pad(wall)])')
   breach()
   q('steer([pad(wall,1.48)])')
   assert not q('G.homes.inside')
   heading('wall')
   shot('street')
   # Separate streaming stress, after the continuous walking proof. Move
   # the test observer away and back without using Reset or editing state.
   q('window.resume=G.me;G.cam(-23.2,36.32);G.dt(45,12)')
   assert q('!G.homes.active.has(address)')
   q('G.cam(resume[0],resume[1],resume[4]);G.dt(40,12);window.wall=pickBay(0,p=>p.id==="face.0.0.3.37");true')
   assert q('wall.open&&!!wall.rubble&&!G.homes.npcStep(wall.rubble.x,wall.rubble.z,G.player.x,G.player.z)')
   q('steer([pad(wall,-1.24)])')
   assert q('address===info().building.id')
   reset()
  else:
   q('window.pane1=pickBay(0,p=>p.id==="face.0.0.2.13");steer([pad(pane1)])')
   heading('pane1')
   strike('Crack glass')
   strike('Break glass')
   assert q('pane1.broken&&walkTo(pad(pane1,.62)).stuck>0&&!!G.homes.inside')
   shot('glass')
   q('steer([at(1,-1.2),at(1,2),atLocal(-10,7),atLocal(-10,-2.5)])')
   heading('atLocal(-8,-2.5)')
   assert q('info().door===G.created.current.street.doors[2].slot')
   click()
   assert q('G.inside&&G.created.current.pkg.objects[0].id==="receiver"')
   heading('{x:1.68,z:.22}')
   expect('Tune the radio')
   click(steps=50)
   assert q("G.created.current.actors[0].effect==='chime'")
   shot('authored')
   s.click('#exit')
   assert q('G.dt(40,8);!G.inside&&info().door===G.created.current.street.doors[2].slot')
   assert math.dist(q('G.status().local'),[-10,-2.5])<.13
   q('steer([atLocal(-10,6.7),atLocal(2.5,6.7)]);window.wall=pickBay(0,p=>p.id==="face.0.0.2.14")')
   assert q('G.homes.damage(address).broken===2')
   # The resident paces a six-metre path. Use the same approach on
   # both checks. A diagonal from the far end crosses the intact jamb.
   q('''window.resident=G.created.current.walkers[0]
   window.nearEnd=()=>{
     const r=resident,t=r.track[0]
     for(let i=0;i<140;i++){
       if(Math.hypot(r.x-t.x,r.z-t.z)<.43)return true
       G.dt(40,5)
     }
     return false
   };true''')
   assert q('nearEnd()')
   assert not q('resident.streetClear(wall.x,wall.z)')
   breach()
   assert q('nearEnd()')
   assert q('resident.streetClear(wall.x,wall.z)')
   assert not q('G.homes.npcStep(wall.x,wall.z,resident.track[1].x,resident.track[1].z)')
   q('steer([pad(wall,-.85),home().plan.lobby,atLocal(-1.7,2.4)])')
   q('window.wall=home().panels.list.find(p=>p.id==="partition.0.0");steer([pad(wall,1.3)])')
   breach()
   q('steer([pad(wall,-1)])')
   assert q('G.homes.damage(address).broken===4')
   assert q('G.created.current.pkg')==json.loads(rawfile.read_bytes())
   reset()
   assert q('G.created.current.pkg')==json.loads(rawfile.read_bytes())
 assert not s.bad,s.bad
 h.log('PASS continuous room route',s.device,route)
if __name__=='__main__':
 with h.sync_playwright() as pw:
  h.pw=pw;h.worker=h.Worker()
  try:
   h.app=h.instrument(probe)
   browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
    args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas','--disable-gpu-rasterization','--disable-dev-shm-usage','--enable-webgl'])
   for route in sys.argv[1:] or ['block']:
    s=h.Session(browser,mobile=bool(os.getenv('TOUCH')))
    try:run(s,route)
    except Exception:s.report();raise
    finally:s.close()
   browser.close()
  finally:h.worker.close()
