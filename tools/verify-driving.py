"""Private 6B links, real game inputs, stepped simulation on local Chromium.
Run after BR_CREATOR_PREVIEW=1 npm run build. Optional TEST_DIR for frames.
No credentials, requests to the live game or wall-clock performance claims.
"""
from creator import browser as h
import os,sys,shutil
probe="""
// in scene
const first=outside.fleet.find(m=>m.id==='car-13')
const second=outside.fleet.find(m=>m.id==='car-12')
window.D={stageDrive,
 repaint(){drawPeople(renderer,outside.scene,camera)},
 get resident(){return outside.people.find(p=>p.outfit===6&&!p.armed&&!p.guest)},
 get car(){return vehicle.occupied||first},
 get pair(){return [first,second].map(m=>[m.x,m.z,m.crushed,!!m.tumble,m.inverted,m.mesh.visible,m.angle,m.wear?.panes,m.wear?.zones.front])},
 get hud(){return [hp,el('hp').textContent,el('speed').textContent,vehicle.phase,interaction?.primary?.label,vehicle.occupied?.id]},
 get info(){const v=this.car;return [v.x,v.z,v.speed,v.angle,v.turn,v.skid,!!v.tumble,v.wear?.zones,!!v.braking,v.spec.kind,v.requested,!!input.gesture.wheel]},
 get frame(){return [camera.position.toArray(),camera.zoom,vehicle.stats]},
 get centre(){const m=this.car,p=camera.position.clone().set(m.x,1,m.z).project(camera)
   return [Math.round((1+p.x)*innerWidth/2),Math.round((1-p.y)*innerHeight/2)]},
}
"""
def verify(s):
 q,p=s.e,s.p
 finger=s.ctx.new_cdp_session(p)
 def finger_event(op,*pts):
  if op=='Start' and len(pts)==1:q('window.touchEvents={}')
  finger.send('Input.dispatchTouchEvent',dict(type='touch'+op,
    touchPoints=[dict(id=i+1,x=x,y=y) for i,(x,y) in enumerate(pts)]))
  if op=='Move':
   # A stationary second finger emits no move event during left-stick braking.
   p.wait_for_function("""pts=>pts.every(([x,y])=>Object.values(window.touchEvents)
     .some(pos=>Math.abs(pos[0]-x)<2&&Math.abs(pos[1]-y)<2))""",arg=pts,polling=20,timeout=30000)
 def step(n=1,t=48):return q('([n,t])=>{G.dt(t,n);return D.info}',[n,t])
 def wheel(x=0,both=False,dy=-58):
  if not s.mobile:return
  pts=[(83 if both else 83+x,619+dy)]
  if both:pts.append((297+x,574))
  finger_event('Move',*pts)
 def start():
  if s.mobile:
   finger_event('Start',(83,619));wheel()
  else:p.keyboard.down('w')
 def end():
  if s.mobile:finger_event('End')
  else:p.keyboard.up('w')
 def enter():
  h.log('approach',q('[D.hud,D.centre,D.pair]'))
  x,y=q('D.centre')
  if s.mobile:p.touchscreen.tap(x,y)
  else:p.mouse.click(x,y)
  p.wait_for_timeout(340)
  step(46)
  assert q('D.hud[3]==="driving"&&D.hud[5]==="car-13"'),q('D.hud')
 def contact():
  # The private approach changes the starting marks only. Pair real steering
  # and throttle with the ordinary game clock and crowd visibility budget.
  s.main('/?drive=contact')
  step(3)
  q("""()=>{window.touchEvents={};for(const type of ['pointermove','pointerdown'])
   document.addEventListener(type,e=>{window.touchEvents[e.pointerId]=[e.clientX,e.clientY]},true)}""")
  assert q('Math.abs(D.resident.x-15)<.02 && !D.resident.ragdoll')
  enter()
  start()
  launch=q("""()=>{
     let n=0
     while(!D.resident.ragdoll && ++n<165)G.dt(1000/48)
     return [n,D.resident.ragdoll?.driven,D.hud,D.info,D.frame[2].bumps]
  }""")
  h.log('approach and contact',launch)
  assert launch[1] and launch[3][2]>12 and launch[4]==1,launch
  step(9,1000/48)
  end()
  if s.mobile:
   finger_event('Start',(83,619));wheel(0,False,58)
  else:p.keyboard.down('s')
  record=q("""()=>{
     const r=D.resident.ragdoll
     let peak=0,lateral=0,steps=0
     while(D.car.speed>.9 && steps++<96){
       G.dt(1000/48)
       peak=Math.max(peak,r.hip.y)
       lateral=Math.max(lateral,Math.abs(D.resident.z-29.29))
     }
     return [steps,peak,lateral,r.age,D.hud,D.frame[2].bumps,D.resident.x]
  }""")
  if s.mobile:finger_event('End')
  else:p.keyboard.up('s')
  h.log('braking',record)
  assert record[0]<96 and record[1]>1.02 and record[5]==1 and record[6]>17,record
  settled=q("""()=>{
     const p=D.resident,r=p.ragdoll
     let n=0,ground=0,rise=0
     while(p.ragdoll&&++n<270){
       G.dt(1000/48)
       if(r.settled)ground||=n
       if(r.plan)rise||=n
     }
     return [n,ground,rise,r.reflected,r.solveCount,p.x,p.z,p.g.position.toArray(),D.hud,D.frame[2].bumps]
  }""")
  h.log('recovery',settled)
  assert 0<settled[1]<settled[2]<settled[0]<270 and settled[4]>60,settled
  assert abs(settled[5]-settled[7][0])<.01 and settled[8][0]==100 and settled[9]==1,settled
  s.click('#reset');step(4)
  assert q('Math.abs(D.resident.x-15)<.02 && !D.resident.ragdoll && !D.resident.vehicleHit && !D.frame[2].bumps')
  h.log('PASS sports car entry, single impact, follow-through, settled rise and reset',s.device)
 if os.getenv('CONTACT_ONLY'):
  contact()
  assert not s.bad,s.bad
  finger.detach()
  return
 s.main('/?drive=impact')
 step(3)
 q("""()=>{window.touchEvents={};for(const type of ['pointermove','pointerdown'])
  document.addEventListener(type,e=>{window.touchEvents[e.pointerId]=[e.clientX,e.clientY]},true)}""")
 s.shot('spawn')
 enter()
 assert abs(q('D.pair[1][0]')-60.5)<.1,q('D.pair')
 if s.mobile:
  for both in [False,True]:
   start()
   v=step(69)
   assert 15<v[2]<17,v
   if both:finger_event('Start',(83,561),(297,574))
   wheel(45,both);a=step(6)
   h.log('turn',both,v,a)
   assert a[2]>=v[2] and a[4]<-.32 and a[-1]==both and a[-2]==v[-2],a
   if both:
    fx=q("D.frame[2]")
    assert fx["marks"] and fx["smoke"],fx
    if h.P:
     # An adaptive resolution change at the end of a frame clears the
     # framebuffer. Repaint the same pose without advancing the simulation.
     rgb=q("""()=>{const gl=G.renderer.getContext(),px=new Uint8Array(4)
       const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
       G.dt(20,1,true)
       if(gl.drawingBufferWidth!==width||gl.drawingBufferHeight!==height)D.repaint()
       gl.readPixels(gl.drawingBufferWidth>>1,gl.drawingBufferHeight>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
       return [...px]}""")
     assert rgb[0]>rgb[1]*1.45 and rgb[3]>0,('sports car lost from chase camera',rgb)
     s.shot("slide",False)
   wheel(-46,both);b=step(8)
   h.log('counter',b,q('D.frame'))
   assert b[4]>.18 and abs(b[3])<.6,b
   wheel(0,both);straight=step(9)
   assert abs(straight[4])<.02 and straight[5]<.1,straight
   wheel(0,both,0);coast=step(2)
   assert not coast[8] and straight[2]-.5<coast[2]<straight[2],coast
   wheel(0,both,52);brake=step(2)
   assert brake[8] and brake[2]<coast[2]-1,brake
   end();s.click('#reset');step(4);enter()
  h.log('PASS single and split high-speed S, unchanged speed request, braking and recovery')
 start()
 # The normal 60 m run-up gives a repairable collision with the slower
 # launch. Check both cars and the graded HP loss through ordinary input.
 normal=q("""()=>{let frames=0;while(!D.frame[2].impacts&&++frames<150)G.dt(45)
   return [frames,D.hud,D.pair,D.info,D.frame]}""")
 h.log('normal launch and collision',normal)
 assert 95<normal[0]<150 and 10<normal[1][0]<100 and normal[1][3]=='driving',normal
 assert not normal[4][2]['totaled'] and all(a[8] for a in normal[2]),normal
 end()
 s.click('#reset');step(4);enter()
 # Separately stage a rolling start for the full-energy collision check.
 # No test-only velocity or route adjustment is included in the game.
 q("""()=>{const v=D.car;v.speed=28;v.vx=28*Math.cos(v.angle);v.vz=-28*Math.sin(v.angle)}""")
 start()
 report=q("""()=>{let frames=0;while(!D.car.tumble&&++frames<98)G.dt(45)
   return [frames,D.hud,D.pair,D.info,D.frame]}""")
 h.log('rolling start collision',report)
 assert report[1][0]==10 and all(a[2] and a[3] for a in report[2]),report
 end()
 step(9)
 h.log('flight',q('[D.hud,D.pair,D.frame]'))
 assert q('D.hud[1]==="10"&&D.pair[0][0]<D.pair[1][0]&&D.frame[1]<.98')
 s.shot('impact')
 step(115)
 result=q('[D.hud,D.pair,D.frame,G.me]')
 h.log('landed',result)
 assert result[0][0]==10 and result[0][3]=='foot' and all(v[5] and not v[3] for v in result[1]),result
 assert result[2][2]['totaled']==2 and result[2][2]['parts']>=2
 assert q('G.safeStep(G.player.x,G.player.z)&&G.player.g.visible')
 s.shot('settled')
 if h.P:
  q("""()=>{const v=D.car;G.cam(v.x+1.6,v.z-3.1,Math.atan2(2.4,-3.5),.05)}""")
  s.shot('crush')
 s.click('#reset');step(5)
 assert q('D.hud[0]===100&&D.frame[2].totaled===0&&!D.car.wear&&!G.outside.boxes.some(b=>b.fragment)')
 h.log('PASS two-car recoil, HP landing, persistent debris, egress and reset',s.device)
 if s.mobile:
  # Reuse the loaded city and each link's actual setup on reset. Only the
  # first impact link above is a cold navigation. Entry/steering stay real.
  speeds=[]
  for route,model_id in [('bus','bus-14'),('petrol','MMA-car-7'),('ev','car-11')]:
   q("route=>{history.replaceState(null,'','/?drive='+route);D.stageDrive()}",route)
   s.click('#reset');step(4)
   assert q("D.hud[4]")==('Board bus' if route=='bus' else 'Enter car'),q('D.hud')
   p.touchscreen.tap(343,434);p.wait_for_timeout(340);step(57)
   assert q('D.hud[5]')==model_id and q('G.hot.vehicle.driving'),q('D.hud')
   start()
   v=step(36)
   assert v[9]==route and v[2]>3,v
   speeds.append(round(v[2]*3.6))
   end()
  assert speeds[0]<speeds[1]<speeds[2]
  h.log("PASS bus, petrol car, EV via touch boarding and equal-duration launches",speeds)
 contact()
 assert not s.bad,s.bad
 finger.detach()
if __name__=='__main__':
 if h.P:h.P.mkdir(parents=True,exist_ok=True)
 with h.sync_playwright() as pw:
  h.pw=pw;h.worker=h.Worker()
  try:
   h.app=h.instrument(probe)
   b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
     args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas','--disable-gpu-rasterization','--disable-dev-shm-usage','--enable-webgl'])
   for device in sys.argv[1:] or ['desktop','touch']:
    s=h.Session(b,device=='touch')
    try:verify(s)
    except Exception:s.report();raise
    finally:s.close()
   b.close()
  finally:h.worker.close()
