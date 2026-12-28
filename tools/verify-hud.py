"""Push 6A mobile Chromium regression. Run after BR_CREATOR_PREVIEW=1 npm run build.
TEST_DIR outside the checkout records optional screenshots. The real game and
local Worker run with a stepped frame clock. No live accounts or network.
"""
import os,shutil,sys,math
from creator import browser as h

probe="""
const splashLink=document.getElementById('startupCredit')
const bounds=splashLink.getBoundingClientRect()
window.splashOK=splashLink.href==='https://www.openstreetmap.org/copyright'&&
  splashLink.textContent.includes('OpenStreetMap')&&bounds.top>0&&bounds.bottom<=innerHeight+1&&
  bounds.width>100&&parseFloat(getComputedStyle(splashLink).fontSize)>=13
// in scene
window.HUD={input,balance,vehicle,player,tour,props,gesture,
 get state(){return [player.action,gesture.kind,gesture.active,tour.car.locked,tour.keys.base.visible,vehicle.phase]},
 arm(id){const a=props.items.find(o=>o.id===id&&o.find);G.cam(a.x,a.z+.72);return balance.start('claim',a)},
 get hp(){return hp},set hp(v){hp=v;hud()},get lens(){return lens},get zoomed(){return zoomed},get inspect(){return inspect},
 get selected(){return [interaction?.primary?.label,interaction?.alternate?.label,near?.guest,!!board,!!pointed]},
 get feedback(){return [hp,balance.cash,balance.karma,...['hp','cash','karma'].map(k=>el(k).textContent)]},
 get progress(){return JSON.parse(localStorage.getItem('base-reality.controls.1')||'{}')},
 get cues(){return Array.from(document.querySelectorAll('#touchGuides .shown'),e=>e.id)},
 screen(p,y=1){const pt=camera.position.clone().set(p.x,y,p.z).project(camera); return [Math.round((1+pt.x)*innerWidth/2),Math.round((1-pt.y)*innerHeight/2)]},
}
"""
def run(fn):
 if h.P:h.P.mkdir(parents=True,exist_ok=True)
 with h.sync_playwright() as pw:
  h.pw=pw;h.worker=h.Worker()
  try:
   h.app=h.instrument(probe)
   b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
    args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas','--disable-gpu-rasterization','--disable-dev-shm-usage','--enable-webgl'])
   s=h.Session(b,True)
   try:fn(s)
   except Exception:s.report();raise
   finally:s.close();b.close()
  finally:h.worker.close()

def verify(s):
 p,q=s.p,s.e
 s.main()
 finger=s.ctx.new_cdp_session(p)
 def observe_moves():
  q("""()=>document.addEventListener('pointermove',e=>{window.moveX=e.clientX;window.moveY=e.clientY},true)""")
 observe_moves()
 def touch(op,*pts):
  if op=='Move':q('window.moveX=window.moveY=-1')
  finger.send('Input.dispatchTouchEvent',dict(type='touch'+op,
    touchPoints=[dict(id=i+1,x=x,y=y) for i,(x,y) in enumerate(pts)]))
  if op in ('End','Cancel'):
   # Wait for the browser to dispatch releases before stepping the game.
   # The live simulation does not advance between these test inputs.
   p.wait_for_function('() => !HUD.input.gesture.held&&!HUD.input.pinching',polling=20,timeout=5000)
  if op=='Move':
   # Some mobile compositor frames coalesce the second thumb's move.
   # Advance simulation only once that actual pointer event arrived.
   x,y=pts[-1]
   p.wait_for_function('([x,y])=>Math.abs(window.moveX-x)<2&&Math.abs(window.moveY-y)<2',arg=[x,y],polling=20,timeout=5000)
 def tick(n=2,t=60):q('([t,n])=>G.dt(t,n)',[t,n])
 def cues():return q('HUD.cues')
 def progress():return {k:v for k,v in q('HUD.progress').items() if k!='seconds'}
 def forward(n):
  touch('Start',(72,620));touch('Move',(72,565));tick(n,65);touch('End');tick(2)
  h.log('approach',q('[G.me,HUD.selected,HUD.cues]'))
 def start():
  s.click('#reset')
  tick(4)
 def tap(obj,alt=False):
  pos=q('HUD.screen(HUD.tour.'+obj+')')
  assert q('([x,y])=>document.elementFromPoint(x,y).id==="view"',pos),pos
  p.touchscreen.tap(*pos)
  if alt:p.touchscreen.tap(*pos)
  p.wait_for_timeout(340)
 def drag(where,dx,dy):
  x,y=where
  touch('Start',(x,y));touch('Move',(x+dx,y+dy));tick(3)
  touch('End');tick()
 def translucent(n):
  p.wait_for_function("""n=>{
    const nodes=[...document.querySelectorAll('.stick.shown')]
    return nodes.length===n&&nodes.every(el=>getComputedStyle(el).opacity==='0.5'&&
      getComputedStyle(el).pointerEvents==='none')
  }""",arg=n,polling=30,timeout=3000)
 def cap(stick,x,y,dx=0,dy=0):
  # Measure the rendered anchor and cap separately, including split axes.
  actual=q("""id=>{
    const node=G.el(id), rect=node.getBoundingClientRect()
    const offset=new DOMMatrix(getComputedStyle(node.firstElementChild).transform)
    return [rect.x+rect.width/2,rect.y+rect.height/2,offset.m41,offset.m42,offset.m33]
  }""",stick)
  if q('HUD.vehicle.driving'):
   dx=math.copysign(max(0,abs(dx)-5)/39,dx)
   dy=math.copysign(max(0,abs(dy)-5)/55,dy)
   limit=21/max(1,math.hypot(dx,dy))
   if dx or dy:assert actual[4]<1,('expected pivoting cap',actual)
  else:limit=min(.58,21/(math.hypot(dx,dy) or 1))
  assert stick in cues() and math.dist(actual[:4],[x,y,round(dx*limit),round(dy*limit)])<1.6,(stick,actual,x,y,dx,dy,cues())
 def pair(driving=False,check=False):
  # Use deliberately different heights, well away from the resting icons.
  x,y=121,615
  u,v=287,363
  dy=-27 if driving else -40
  dx=-27 if driving else 40
  touch('Start',(x,y))
  if check:
   tick(1,8)
   cap('moveStick',x,y)
  touch('Move',(x,y+dy));tick(1 if driving else 2)
  touch('Start',(x,y+dy),(u,v))
  if check:
   tick(1,8)
   cap('moveStick',x,y,0,dy)
   cap('lookStick',u,v)
  touch('Move',(x,y+dy),(u+dx,v));tick(3 if driving else 4,50)
  if check:
   cap('moveStick',x,y,0,dy)
   cap('lookStick',u,v,dx,0)
   translucent(2)
   h.log('PASS floating origins, independent cap movement and half opacity', 'driving' if driving else 'on foot')
 def release():
  touch('End');tick(1,28)
 def spread(x,a,b):
  touch('Start',(x,477),(x+a,477))
  touch('Move',(x,477),(x+b,477));tick(1,10)
  assert not s.at('.stick.shown.floating').count()
  release()
 def capture(name,delay=0):
  if h.P:
   if delay:p.wait_for_timeout(delay)
   s.shot(name)
 both=['moveStick','lookStick']
 tick()
 if 'first' in groups:
  assert cues()==['moveStick'] and not progress(),(cues(),progress())
  assert s.at('#actionHint').is_hidden(),q('HUD.selected')
  assert not s.at('#splashLink').count()
  translucent(1)
  capture('first')
  home=s.at('#moveStick').bounding_box()
  touch('Start',(156,621));tick(1)
  cap('moveStick',156,621)
  touch('Move',(221,602));tick(1)
  cap('moveStick',156,621,65,-19)
  touch('Cancel');tick()
  after=s.at('#moveStick').bounding_box()
  assert after==home and not progress(),(home,after,progress(),cues())
  h.log('PASS press center, drag through midline, cancellation and safe resting position')
  start()
  assert q('window.splashOK') and s.at('#startupCredit').count()==0
  s.click('#help')
  assert s.at('#mapCredit a').count()>=3
  tick(150,500)
  s.click('#guide .close');tick()
  assert cues()==['moveStick']
  drag((310,400),34,0)
  assert not q('HUD.gesture.active') and not progress().get('walk')
  start()
  forward(13)
  assert q('HUD.selected.slice(0,3)')==['Hug','Punch','trump']
  assert s.at('#tapDemo').is_visible() and s.at('#primaryHint').is_hidden()
  assert s.at('#demoName').inner_text()=='Hug'
  capture('single')
  tick(24)
  assert s.at('#demoName').inner_text()=='Punch' and s.at('#demoCount').inner_text()=='2'
  capture('double')
  tick(22)
  assert s.at('#tapDemo').is_hidden() and s.at('#alternateHint').is_visible()
  capture('buttons')
  r=s.at('#alternateHint').bounding_box()
  drag((r['x']+16,r['y']+16),-34,0)
  assert not q('HUD.player.action')
  s.click('#alternateHint');tick(3)
  assert q('HUD.player.action==="strike"'),q('HUD.state')
  start();forward(13)
  for n in (1,2):
   p.touchscreen.tap(344,310)
   assert q("G.el('tapCount').textContent")==str(n)
  p.wait_for_timeout(345);tick(3)
  assert q('HUD.player.action==="strike"'),q('HUD.state')
  start();forward(33)
  tap('guests[0]',True);tick(3)
  h.log('double',q('HUD.state'))
  assert q('HUD.player.action==="strike"')
  tick(32);assert q('HUD.tour.keys.base.visible&&HUD.balance.karma<0')
  assert s.at('#momentCue').is_visible()
  capture('share')
  s.click('#dismissMoment')
  assert s.at('#momentCue').is_hidden()
  h.log('PASS timed pause, camera drag and direct double tap without primary')
  start()
  before=q('G.me')
  h.step(s,'w',4);tick()
  assert math.dist(before[:2],q('G.me.slice(0,2)'))>.2 and progress()['walk']>=1
  assert cues()==both and not q('HUD.gesture.active')
  capture('walk',290)
  start()
  for i in range(3):
   pair(check=i==0)
   if i==0:
    assert cues()==both
    capture('floating',280)
   release()
   h.log('walk pair',i+1,progress())
   assert progress()['walkPair']==i+1
   start()
  assert cues()==both
  h.log('PASS walking, actual look, paired gestures and two-minute practice window')
 if 'drive' in groups:
  start()
  forward(13);tick(48)
  assert q('HUD.selected[2]')=='trump'
  s.click('#primaryHint');tick(4)
  assert q('HUD.player.action==="hug"')
  tick(47)
  forward(20)
  assert q('HUD.selected[2]')=='huang' and 'Tesla keys' in s.at('#hint').inner_text()
  tap('guests[0]');tick(5)
  assert q('HUD.player.action==="hug"')
  tick(37);h.log('hug',q('[HUD.feedback,HUD.state]'))
  assert q('HUD.tour.keys.base.visible&&HUD.tour.car.locked&&HUD.balance.karma>0')
  if s.at('#momentCue').is_visible():
   capture('share')
   s.click('#dismissMoment')
  assert s.at('#primaryName').inner_text()=='Pick up keys'
  capture('keys')
  s.click('#primaryHint');tick(2)
  assert not q('HUD.tour.car.locked')
  tap('car,1.12');tick(44)
  assert q('HUD.vehicle.driving') and cues()==['moveStick'],q('[HUD.state,HUD.cues]')
  translucent(1)
  assert q('G.el("moveStick").dataset.demo==="solo"')
  assert q("getComputedStyle(G.el('moveStick').firstElementChild,'::after').backgroundImage!=='none'")
  capture('drive')
  drag((66,730),0,-24)
  assert cues()==['moveStick'] and progress()['drive']==1,(progress(),cues())
  assert q('parseFloat(G.el("speed").textContent)>0')
  tick(52)
  assert cues()==both and q('G.el("lookStick").dataset.demo==="steer"')
  assert q('G.el("touchGuides").dataset.mode==="drive"')
  capture('optional-steering')
  for i in range(3):
   pair(True,i==0)
   assert q('G.el("touchGuides").dataset.mode==="split"'),q('[HUD.state,HUD.input.gesture.wheel,HUD.input.looking,HUD.cues]')
   if i==0:capture('steer',300)
   release()
   h.log('drive pair',i+1,progress(),q('[HUD.vehicle.speed,HUD.vehicle.occupied.angle,!!HUD.vehicle.occupied.stunt]'))
   assert progress()['drivePair']==i+1
  assert cues()==both
  b=s.at('#leaveCar').bounding_box()
  drag((b['x']+16,b['y']+16),-32,0)
  assert q('HUD.vehicle.driving')
  s.click('#leaveCar');tick(32)
  assert not q('HUD.vehicle.active'),q('HUD.state')
  h.log('PASS direct single, keys, drive, independent controls, drag guard and tap exit')
 if 'reload' in groups:
  saved=progress()
  p.reload(wait_until='domcontentloaded');s.ready()
  observe_moves();tick()
  assert progress()==saved and cues()==both
  forward(13)
  b=s.at('#primaryHint').bounding_box()
  p.touchscreen.tap(b['x']+32,b['y']+12);p.wait_for_timeout(330)
  tick(3)
  assert q('HUD.player.action==="hug"')
  start()
  pos=q('G.me.slice(0,2)')
  drag((65,720),0,-36)
  assert cues()==both and math.dist(pos,q('G.me.slice(0,2)'))>.25
  h.log('PASS saved mastery after reload, tap the gesture rail and move with practice sticks')
 if 'stats' in groups:
  start()
  # One simultaneous sample, including the actual seven-digit prize.
  q('HUD.balance.reward(1000000);HUD.balance.social(false);HUD.hp=80')
  tick(3,55)
  assert q('HUD.feedback')==[80,1000000,-1,'100','0','0']
  assert q('document.querySelectorAll(".stat-flight").length')==3
  capture('flight')
  tick(4,55)
  assert q('HUD.feedback')==[80,1000000,-1,'80','1M','-1']
  boxes=q("""Array.from(document.querySelectorAll('.stat-delta'),el=>{
    const b=el.getBoundingClientRect();return [b.left,b.right,el.textContent]})""")
  assert [b[2] for b in boxes]==['−20','+$1,000,000','−1'] and all(a[1]<=b[0] for a,b in zip(boxes,boxes[1:])),boxes
  capture('landed')
  q('HUD.hp=60');tick(2)
  start()
  assert q('HUD.feedback')==[100,0,0,'100','0','0']
  assert not s.at('.stat-flight,.stat-delta').count()
  h.log('PASS simultaneous flights, exact landing, no overlap, reset')
 if 'pinch' in groups:
  start()
  s.click('#help');s.click('#restoreGuides');tick()
  assert cues()==['moveStick'] and not any(progress().values())
  assert q("HUD.arm('pop')")
  tick(30)
  assert q("HUD.balance.equipped==='pop'")
  history=q("""()=>Array.from({length:220},()=>{G.dt(500,1);return HUD.cues.filter(id=>id.endsWith('Cue'))})""")
  h.log('pinch prompts',history.index(['aimCue']) if ['aimCue'] in history else '-',history.index(['zoomCue']) if ['zoomCue'] in history else '-')
  assert ['aimCue'] in history and ['zoomCue'] in history
  for i in range(3):
   spread(226,*([147,34] if i==1 else [34,147]))
   h.log('aim',i,q('HUD.lens'),progress())
   assert progress()['aim']==i+1
  spread(226,147,34)
  assert q('HUD.lens===0') and progress()['aim']==3
  start()
  assert not q('HUD.balance.equipped')
  for i in range(3):
   spread(25,*([34,150] if i==1 else [150,34]))
   h.log('zoom',i,q('HUD.zoomed'),progress())
   assert progress()['zoom']==i+1
  spread(25,34,150)
  assert q('HUD.zoomed===0') and progress()['zoom']==3
  assert q('visualViewport.scale')==1 and not q('HUD.gesture.active')
  assert not q("Array.from({length:120},()=>{G.dt(500,1);return HUD.cues.some(id=>id.endsWith('Cue'))}).some(Boolean)")
  h.log('PASS restore, armed aim, zoom and no accidental action or browser scaling')
 if 'small' in groups:
  start();forward(13);tick(48)
  for w,hgt in [(320,568),(690,320),(412,840)]:
   p.set_viewport_size(dict(width=w,height=hgt))
   tick()
   p.wait_for_timeout(480)
   assert q("""()=>{const r=id=>G.el(id).getBoundingClientRect()
     const m=r('globe'),s=r('stats'),a=r('primaryHint'),b=r('alternateHint'),c=r('lookStick')
     return m.right<=innerWidth&&s.right<m.left&&m.bottom<a.top&&b.bottom<c.top&&c.bottom<=innerHeight}"""),(w,hgt)
   capture(str(w))
   x,y=round(w*.32),round(hgt*.74)
   touch('Start',(x,y));touch('Move',(x,y-25));tick()
   cap('moveStick',x,y,0,-25)
   touch('Cancel');tick()
  box=s.at('#globe').bounding_box()
  drag((box['x']+32,box['y']+32),-24,0)
  assert not s.at('#creatorMap[open]').count()
  s.click('#globe')
  assert s.at('#creatorMap[open]').is_visible() and s.at('#uploadBuild').is_visible()
  assert s.at('#atlasCredits a[href*="openstreetmap"]').is_visible()
  h.log('PASS smallest portrait, short landscape, minimap opens map')
 finger.detach()

groups=sys.argv[1:] or ['first','drive','reload','stats','pinch','small']
if __name__=='__main__':run(verify)
