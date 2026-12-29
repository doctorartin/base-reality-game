"""Local comparison on real game code, instrumented clock and camera marks.
Build the preview, then run district-test.mjs and pass its output directory.
Use TEST_DIR for evidence outside the repo. Only browser storage is written.
"""
from pathlib import Path
import os,base64,json,math,shutil,subprocess,sys,traceback
import browser as h

def capture(s):
 rows=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""import {survey} from './tools/creator/district-sample.mjs'
 process.stdout.write(JSON.stringify(survey().native))"""]))
 compare=s.e('rows=>G.reference(rows)',rows)
 h.log('reference mesh counts',compare)
 assert min(compare[k]['triangles'] for k in ('importer','native'))>500
 for name,pose in [('street',[-2,14,0]),('facade',[2,7,.94]),('opposite',[-1.4,-7,-1.98]),('overhead',[0,0,0])]:
  for staged in [True,False]:
   key=('native-' if staged else 'import-')+name
   data=s.e('a=>G.take(...a)',[staged,name,pose])
   photo=base64.b64decode(data.pop('image').split(',')[1])
   assert len(photo)>5000
   if h.P:(h.P/(key+'.jpg')).write_bytes(photo)
   compare[key]=data
   h.log(key,data)
 s.e('G.finishPair()')
 if h.P:(h.P/'comparison.json').write_text(json.dumps(compare,indent=2))

def check(s,root,full):
 if full:
  h.enterMap(s)
  h.attempt(s,(root/'place.br.json').read_bytes(),False)
  s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=190000)
  s.ready()
  assert s.e('!!G.created.current?.place.draft')
  assert 'Review' in s.at('#buildBadge').inner_text()
 else:s.main('/?build=frihamnsallen')
 h.log('mount',s.e('G.status()'))
 assert s.e('G.created.current?.pkg')==json.loads((root/'place.br.json').read_bytes())
 assert s.e('G.firstStreet')
 q=s.e
 s.e("""()=>{
  window.street=G.created.current
  window.walk=street.walkers[0]
  window.car=street.parked
  window.xz=m=>street.here(m.x,m.z)
  window.mark=(u,v,a=0)=>{G.cam(...street.world(u,v),a,.105);G.dt(28,3)}
  window.input=()=>({local:G.inside?[G.player.x,G.player.z]:xz(G.player),level:G.me[2],action:G.player.action,phase:G.hot.vehicle.phase,inside:G.inside,
    primary:G.play.interaction?.primary.label,other:G.play.interaction?.alternate?.label,
    target:G.status().target,door:G.door,npc:!!G.play.near,notice:G.el('toast').textContent})
  window.aimAt=(m,y=.94)=>{
   const a=Math.atan2(G.player.x-m.x,G.player.z-m.z)
   G.look(a,.12);G.dt(42,4)
   const p=G.camera.position.clone().set(m.x,y,m.z).project(G.camera)
   return [Math.round((p.x+1)*innerWidth*.5),Math.round((1-p.y)*innerHeight*.5)]
  }
 }""")
 h.log('initial',q('[input(),xz(walk),xz(car),street.street.doors.map(d=>[xz(d),d.placeRoof()?.level])]'))
 if full and not os.environ.get('SKIP_PAIR'):capture(s)
 def tick(n):return s.e('n=>{G.dt(52,n);return input()}',n)
 def click(xy=None,alt=False):
  if xy is None:xy=[int(v/2) for v in s.p.viewport_size.values()]
  if s.mobile:
   s.p.touchscreen.tap(*xy)
   if alt:s.p.touchscreen.tap(*xy)
   s.p.wait_for_timeout(460)
  else:s.p.mouse.click(*xy,button='right' if alt else 'left')
 def start():
  s.click('#reset')
  return tick(3)
 def walking():
  before=q('xz(walk)')
  state=tick(22)
  h.log('walking rig',state,q('[xz(walk),walk.angle,walk.pace,walk.g.visible,walk.limbs.length]'))
  assert math.dist(before,q('xz(walk)'))>.36 and q('walk.g.visible && !!walk.head')
  trace=h.step(s,'w',8 if s.mobile else 14)
  assert math.dist(trace[0],trace[-1])>1
  assert max(math.dist(a,b) for a,b in zip(trace,trace[1:]))<.38
  h.log('PASS real movement and live pedestrian',s.device,q('input()'))
 def npc():
  q('(()=>{const [x,z]=xz(walk);mark(x-.6,z+1.43)})()')
  point=q('aimAt(walk,1.24)')
  state=q('input()')
  h.log('at pedestrian',point,state)
  assert state['npc'] and 'Hug' in [state.get('primary'),state.get('other')]
  click(point,state.get('other')=='Hug')
  state=tick(6)
  h.log('after hug input',state,q('walk.action'))
  assert 'hug' in str([state['action'],q('walk.action')]).lower()
  s.shot('resident')
  tick(75)
 def prop():
  q("(()=>{const [x,z]=xz(street.actors.find(o=>o.o.id==='litter'));mark(x,z+1.68)})()")
  point=q("aimAt(street.actors.find(o=>o.o.id==='litter'),.63)")
  h.log('at bin',point,q('input()'))
  assert q("input().primary==='Kick bin'")
  click(point);state=tick(58)
  h.log('bin contact',state)
  assert q("street.actors.find(o=>o.o.id==='litter').root.rotation.x< -1.4")
  s.shot('bin')
 def drive():
  q('(()=>{const [x,z]=xz(car);mark(x+1.86,z-.09)})()')
  point=q('aimAt(car)')
  h.log('at car',point,q('input()'))
  assert q("input().primary==='Enter car'")
  click(point);state=tick(48)
  h.log('board',state)
  assert state['phase']=='driving'
  z=q('xz(car)[1]')
  h.step(s,'w',27)
  h.log('drive',q('[input(),xz(car)]'))
  assert q('xz(car)[1]')<z-4 and q('G.hot.vehicle.driving')
  s.shot('driving')
  h.step(s,'w',100)
  h.log('brake',q('[input(),xz(car),car.speed,car.wrecked]'))
  assert q('!car.wrecked&&Math.abs(car.speed)<.01&&!G.el("playLimit").hidden&&street.clearance(car.x,car.z)>1.8')
  s.click('#leaveCar');state=tick(54)
  assert state['phase']=='foot' and q('street.contains(G.player.x,G.player.z)')
  h.log('PASS enter, drive, stop at boundary, exit',s.device,state)
 street_version=q('street.pkg.street.version')
 def door():
  q('(()=>{const d=street.street.doors[0];G.cam(d.x+1.61*d.nx,d.z+1.61*d.nz,Math.atan2(d.nx,d.nz),.13)})()')
  point=q('aimAt(street.street.doors[0],1.2)')
  h.log('at entrance',point,q('input()'))
  assert 'Open' in q("input().primary||''")
  projected=q('G.homes.door(street.street.doors[0])?.a.b.id')
  if street_version==2:assert projected, 'Known eligible place/2 must use the shared footprint'
  before=q('G.me.slice(0,3)')
  click(point)
  state=tick(22);h.log('door response',state)
  if projected:
   assert not state['inside'] and state['primary']=='Close door' and before==q('G.me.slice(0,3)')
   q('window.starting=street.street.doors[0];window.localShell=G.homes.active.get('+json.dumps(projected)+');true')
   q('window.address=localShell.b.doors.find(d=>d.slot===starting.slot);window.pathIn=localShell.plan.approach(address)')
   assert q('pathIn.length>=2&&localShell.plan.roof')
   h.log('approach',q('pathIn'))
   q('steer(pathIn)')
   assert q('G.homes.inside===localShell')
   s.shot('lobby')
   if q('!!localShell.live.car'):
    q('steer([localShell.plan.call,localShell.plan.cab])')
    assert q("input().primary==='Lift ↑ Roof' && input().other==='Choose floor'")
    s.click('#primaryHint')
    tick(12)
    q('sail(localShell.plan.topFloor)')
    q('()=>{for(let i=0;i<240&&localShell.live.car.exitPath;++i)G.dt(34);G.dt(34,12)}')
    assert q('localShell.live.hatch.open===1 && !localShell.live.car.exitPath')
   else:
    q('()=>{for(let k=0;k<localShell.plan.last;k++)steer(localShell.plan.route(k))}')
   assert q('G.me[2]>=17&&G.info().building.zone==="roof"')
   s.shot('roof')
   if q('!!localShell.live.car'):
    q('steer(localShell.plan.route(localShell.plan.topFloor).reverse())')
    q('steer([localShell.plan.call,localShell.plan.cab])')
    assert q("input().other==='Choose floor'")
    s.click('#alternateHint')
    assert s.at('#floorPicker').is_visible()
    s.button('Ground')
    tick(12)
    q('sail(0)')
    q('steer([localShell.plan.call,localShell.plan.lobby])')
   else:
    q('()=>{for(let k=localShell.plan.last-1;k>=0;k--)steer(localShell.plan.route(k).reverse())}')
   q('steer([...pathIn].reverse().concat(pad(address,1.52)))')
   assert not q('G.homes.inside||G.inside') and math.dist(q('G.me.slice(0,3)'),before)<.44
   h.log('PASS walk through existing door, roof and correct outside anchor',s.device,projected)
   return
  assert state['inside']
  q('G.look(-.81)')
  h.step(s,'w',9 if s.mobile else 11)
  state=tick(3)
  h.log('by lift',state)
  assert state['primary']=='Ride lift'
  s.shot('lobby')
  click();state=tick(96)
  h.log('roof',state)
  assert not state['inside'] and state['level']>=17
  s.shot('roof')
  assert 'Return to lobby' in [state['primary'],state['other']]
  click(alt=state['other']=='Return to lobby');assert tick(20)['inside']
  s.click('#exit')
  assert not tick(10)['inside']
  h.log('PASS enter door, take lift to roof, return to the street',s.device)
 errors=[]
 for fn in [walking,npc,prop,drive,door]:
  try:
   if fn!=walking:start()
   fn()
   h.log('PASS',s.device,fn.__name__)
  except Exception:
   traceback.print_exc()
   errors.append(fn.__name__)
   h.log('FAIL',fn.__name__,q('input()'))
 if errors:raise AssertionError(errors)
 assert q('G.evictStreet()')
 h.log('PASS unload residents, parked vehicle and barriers',s.device)

if __name__=='__main__':
 root=Path(sys.argv[1])
 with h.sync_playwright() as pw:
  h.pw=pw;h.worker=h.Worker()
  try:
   trace=Path('tools/rooms/probe.js').read_text().split('// in scene\n',1)[1]
   h.app=h.instrument(Path('tools/creator/parity-probe.js').read_text()+'\n'+trace)
   browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
    args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas','--disable-gpu-rasterization','--disable-dev-shm-usage','--enable-webgl'])
   for device in sys.argv[2:] or ['desktop','touch']:
    s=h.Session(browser,mobile=device=='touch')
    try:check(s,root,device=='desktop' or os.getenv('FULL_UPLOAD'))
    except Exception:s.report();raise
    finally:s.close()
   browser.close()
  finally:h.worker.close()
