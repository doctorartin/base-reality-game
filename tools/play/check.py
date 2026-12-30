"""Run from the root of a private build. Real WebGL and input, fixed-step
clock, disposable Worker/SQLite, no remote writes or device FPS claims.
"""
from pathlib import Path
import math,sys,os,shutil,json,time
sys.path.insert(0,str(Path('tools/creator').resolve()))
import browser as h

probe=Path('tools/rooms/probe.js').read_text()+"""
Object.assign(G,{gear,vehicle,vendors,games,activity,balance,props})
G.read=()=>({at:[player.x,player.z,player.level].map(q=>+q.toFixed(2)),act:interaction?.primary?.label,
 alt:interaction?.alternate?.label,toast:el('toast').hidden?'':el('toast').textContent,
 slot:balance.equipped,cash:balance.cash,health:hp,armor,water:!!player.swimming,phase:vehicle.phase,
 ride:vehicle.occupied?.kind,carrying:!!vehicle.occupied?.loadItem,firing:gear.firing,
 in:homes.inside?.b.id,shop:vendors.current?.kind,focus:vendors.focus?.id,offer:board?.kind,
 text:document.querySelector('#activity').hidden?'':document.querySelector('#activity').innerText.slice(0,164)})
G.entry=()=>[...homes.active.values()].find(a=>a.b.counter)
G.item=id=>{
 const q=vendors.current,o=q.items.find(o=>o.id===id)
 const p=q.at(o.offset,1.32)
 const m=go([p])
 face(o)
 G.dt(34,12)
 return [m,G.read(),G.screen(o.x,o.level+1.01,o.z)]
}
G.clerk=()=>{
 const a=vendors.guard.face,q=vendors.current
 return {hasAim:a?.offerShot,visible:a&&homes.visible(a),active:a?.g.visible,
   closed:vendors.guard.locked(q),armed:!!a?.heldArcade,down:a?.staysDown,
   selected:!!a&&a===interaction?.target,at:a?G.screen(a.x,a.level+1.48,a.z):null,
   focus:vendors.focus?.id,angle:q?.angle}
}
G.counters=()=>[...homes.active.values()].map(q=>[q.b.id,q.b.counter?.kind,q.b.doors.map(k=>k.slot)])
G.screen=(x,y,z)=>{
 camera.updateMatrixWorld()
 const v=new T.Vector3(x,y,z).project(camera)
 return [Math.round((v.x+1)*innerWidth/2),Math.round((1-v.y)*innerHeight/2)]
}
"""

def run(s,route):
 q=s.e
 route={'root':'','shop':'try=equipment','ski':'drive=jetski','fork':'drive=forklift','stunt':'course=mma.stunt.quay'}.get(route,route)
 title=route.split('=')[-1] or 'free'
 def shot(label='start'):
  if os.environ.get('FAST'):return
  s.shot(title+'-'+label)
  h.log('draws',q('drawStats()'))
 def read():
  data=q('G.read()')
  h.log(title,data)
  return data
 def tick(n,ms=34):
  q('a=>G.dt(...a)',[ms,n])
 def press(xy=None,alt=False,n=31):
  if s.mobile:
   if not xy and alt and s.at('#alternateHint').is_visible():
    s.click('#alternateHint')
   else:
    if not xy:
     rail=q("G.el('actionHint').getBoundingClientRect().toJSON()")
     xy=[rail['x']+rail['width']*.64,rail['y']+16] if rail['width'] else [235,380]
    s.p.touchscreen.tap(*xy)
    if alt:s.p.touchscreen.tap(*xy)
   s.p.wait_for_timeout(390)
  else:s.p.mouse.click(*(xy or [616,372]),button='right' if alt else 'left')
  tick(n)
 def shoulder(aim):
  if s.mobile:
   cdp=s.ctx.new_cdp_session(s.p)
   def touch(op,x):
    points=[] if x is None else [dict(id=1,x=235,y=423),dict(id=2,x=x,y=423)]
    cdp.send('Input.dispatchTouchEvent',dict(type=op,touchPoints=points))
   touch('touchStart',267 if aim else 393)
   touch('touchMove',393 if aim else 267)
   touch('touchEnd',None)
   cdp.detach()
  else:s.p.keyboard.press('z')
  tick(5)
  assert q('!!G.player.aimZoom')==aim
 def advance(n=17):
  h.step(s,'w',n,34)
  tick(2)
 if route in ['map','shoppers','stock','regement']:
  h.enterMap(s)
  query,match={'regement':('Regementsgatan','Delivery'),'map':('Nordenskiöldsgatan','Stunt jump'),'shoppers':('Equipment','Equipment · Malmö'),'stock':('Sibyllegatan','Street race')}[route]
  s.at('#findAddress').fill(query)
  hit=s.at('#findResults button').filter(has_text=match).first
  hit.wait_for(timeout=4800)
  s.click(hit)
  s.at('#visitActivity').wait_for(timeout=4800)
  h.settled(s)
  h.log('map detail',s.at('#mapSheet').inner_text()[:250])
  assert '$' in s.at('#mapSheet').inner_text()
  s.shot(route+'-card',False)
  s.click('#visitActivity')
  s.at('#creatorMap[open]').wait_for(state='detached',timeout=65000)
  tick(6)
  info=read()
  shot('arrival')
  pins=q("""()=>{
    const signs=G.outside.scene.children.filter(n=>n.name==='Street sign'&&n.visible)
    const markers=signs.map(n=>[n.userData.point.kind,n.userData.point.row.id])
    const c=document.getElementById('radar').getContext('2d')
    const seen=new Set(),a=c.getImageData(0,0,256,256).data
    for(let i=0;i<a.length;i+=4){
      if(a[i]===49&&a[i+1]===89&&a[i+2]===159)seen.add('race')
      if(a[i]===166&&a[i+1]===77&&a[i+2]===52)seen.add('shop')
    }
    return {markers,seen:[...seen]}
  }""")
  h.log('signs and minimap',pins)
  kind='shop' if route=='shoppers' else 'race'
  assert kind in pins['seen'] and any(t[0]==kind for t in pins['markers']),pins
  if route=='regement':
   assert ['race','mma.delivery.press'] in pins['markers']
   assert q("Math.hypot(G.games.startPoint.x-G.player.x,G.games.startPoint.z-G.player.z)>2.5")
   pole=q('G.screen(G.games.startPoint.x,2.65,G.games.startPoint.z)')
   s.click('#activityExit')
   tick(6)
   assert not q('!!G.games.startPoint')
   press(pole,n=6)
   assert q('G.games.startPoint?.id')=='mma.delivery.press'
  if route=='shoppers':assert info.get('act')=='Open door',info
  else:
   assert query in info['text'],info
   s.click('#activityStart')
   tick(5)
   assert q('G.games.active')
   h.step(s,'w',20,34)
 elif route in ['upload','automatic']:
  h.enterMap(s)
  raw=Path(os.environ['PLAY_SAVE'],('waterfront' if route=='upload' else 'automatic')+'.br.json').read_bytes()
  s.click('#modeBuild')
  s.file('#uploadBuild',raw,'Quayside 3D package.br.json')
  h.confirm(s)
  s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=170000)
  s.ready()
  assert q('G.created.current.pkg')==json.loads(raw)
  h.log('creator',q('''()=>{const {play,place}=G.created.current;return [play.routes.map(o=>o.kind),play.shops.map(o=>o.kind),G.games.routes.filter(o=>o.place===place.id).map(o=>o.id),G.outside.fleet.filter(o=>o.place).map(o=>o.kind)]}'''))
  assert q('G.created.current.play.routes.length>0&&G.games.routes.some(o=>o.place===G.created.current.place.id)')
  assert q('G.vendors.shops().some(o=>o.place===G.created.current.place.id)&&G.outside.fleet.some(o=>o.kind==="jetski"&&o.place)')
  if route=='upload': assert q('G.created.current.play.routes.some(o=>o.kind==="delivery")')
  else:assert q('G.created.current.play.routes.some(o=>o.auto)')
 else:s.main('/?'+route if route else '/')
 tick(6)
 data=read()
 shot()
 if route in ['try=equipment','try=cafe','try=arms','try=sports','try=dealer']:
  h.log('near',q('G.counters()'))
  assert data['cash']==1200 and data['act']=='Open door',data
  # With equipment visible, clicking your own back cycles slots. Click
  # the upper leaf, above the character and still inside the door outline.
  press(q('()=>{const d=G.entry().b.counter.door;return G.screen(d.x,2.14,d.z)}') if title=='dealer' and not s.mobile else None)
  data=read()
  assert data['act']=='Close door',data
  h.log('walk in',q('()=>{const a=G.entry(),d=a.b.counter.door,path=a.plan.approach(d);return [d.slot,d.x,d.z,d.nx,d.nz,a.b.doors.map(k=>[k.slot,k.open]),path.map(v=>[v.x,v.z]),go(path.slice(1))]}'))
  data=read()
  assert data['shop']==('arms' if title=='dealer' else title),data
  h.log('aisle',q('()=>{const f=G.vendors.current;const m=go([f.via,f.front]);face(f.anchor);return [f.via,f.front,m,G.read()]}'))
  tick(13)
  shot('counter')
  if title=='dealer':
   h.log('counter guard',read(),q('G.clerk()'))
   assert q('G.clerk().selected&&G.read().health===100&&!G.clerk().armed'),q('G.clerk()')
   press(q('G.clerk().at') if not s.mobile else None)
   state=read()
   assert state['health']==100 and q('G.clerk().closed&&G.clerk().down'),q('G.clerk()')
   assert not q('G.vendors.purchase(G.vendors.current.items[0])')
   tick(74)
   assert q('G.clerk().down && G.read().cash===1200 && !G.vendors.focus')
   shot('secured')
   assert not s.bad,s.bad
   h.log("PASS",s.device,title)
   return
  for item,price in {'equipment':[('armor',25),('grapple',30),('crowbar',15)],'arms':[('minigun',750)],'cafe':[('food',5)],'sports':[('paintball',25),('bow',60)]}[title]:
   move,before,xy=q('q=>G.item(q)',item)
   h.log('approach',move,before)
   assert before['focus']==item
   assert '$'+str(price) in q('G.el("primaryName").textContent')
   assert q('()=>{const r=G.el("primaryName"),t=G.el("toast");return r.offsetHeight<=G.el("primaryHint").offsetHeight && (t.hidden || t.getBoundingClientRect().bottom<=r.getBoundingClientRect().top || t.getBoundingClientRect().right<=r.getBoundingClientRect().left)}')
   press(None if s.mobile else xy)
   after=read()
   assert after['cash']==before['cash']-price
   if item=='food':assert after['health']==82
   elif item=='armor':assert after['armor']==50
   else:assert after['slot']==item
   shot(item)
  if title=='arms':
   # Confirm the shop aim rail wins over browsing. Interrupt during
   # spin-up so this purchase case does not change dealer state.
   shoulder(True)
   assert read().get('act')=='Start firing'
   press(n=2)
   assert read()['firing']
   press(n=2)
   assert not read()['firing']
   shoulder(False)
   q('()=>{const f=G.vendors.current;go([f.front]);face(f.anchor);G.dt(34,8)}')
   h.log('before aim',read(),q('G.clerk()'))
   assert read()['health']==100
   shoulder(True)
   h.log('guard reaction',read(),q('G.clerk()'))
   assert read()['health']<100 and q('G.clerk().armed')
   shot('guard')
   shoulder(False)
 elif route.startswith('drive='):
  assert data.get('act'),data
  if title=='speedboat':
   assert data.get('alt')=='Swim'
   press(alt=True,n=38)
   swim=read()
   assert swim['water']
   assert q("()=>{const p=G.player,c=G.camera.position;return p.g.visible && p.basin.wet(c.x,c.z,.3)}")
   shot('swimming')
   assert 'Climb out' in [swim.get('act'),swim.get('alt')],swim
   press(alt=swim.get('alt')=='Climb out',n=39)
   shore=read()
   assert not shore['water'] and shore.get('act')=='Board speedboat',shore
   press(alt=True,n=40)
   assert read().get('act')=='Board speedboat'
  press(n=46)
  data=read()
  assert data['phase']=='driving',data
  if title=='forklift':
   assert data.get('act')=='Lift load'
   press(n=28)
   assert read()['carrying']
   shot('lift')
  advance(26)
  moved=read()
  assert math.dist(data['at'][:2],moved['at'][:2])>.25
  shot('moving')
  if title=='speedboat':
   tick(75)
   s.click('#leaveCar')
   tick(60)
   assert read()['phase']=='foot'
 elif route.startswith('course='):
  assert data['text']
  s.click('#activityStart')
  tick(3)
  data=read()
  assert q('G.games.active')
  shot('active')
  if route=='course=mma.parkour.square':
   # Script only the facing and movement duration. Grapple with a
   # single contextual tap at each gate. Respect wall-clock verification.
   start=time.monotonic()
   points=q('G.games.routes.find(r=>r.id==="mma.parkour.square").points')
   elapsed=0
   for i,point in enumerate(points[1:],1):
    for attempt in range(5):
     d=q('''v=>{const x=G.player.x-v.x,z=G.player.z-v.z
       G.faceWalk(Math.atan2(x,z));G.dt(18)
       return Math.hypot(x,z)}''',point)
     elapsed+=.018
     if d<14:break
     steps=math.ceil((d-13)/(.034*5))
     advance(steps)
     elapsed+=(steps+2)*.034
    h.log('gate',i,d)
    assert read().get('act')=='Grapple'
    if i==len(points)-1:
     s.p.wait_for_timeout(max(1,1000*(elapsed+1.35-(time.monotonic()-start))))
    press(n=9)
    elapsed+=.306
    assert q('G.gear.moving && G.player.level>.14')
    if i==1:shot('air')
    tick(36)
    elapsed+=1.224
    assert math.dist(q('[G.player.x,G.player.z]'),[point['x'],point['z']])<.2
   s.p.wait_for_function("!document.querySelector('#activityShare').hidden",polling=80,timeout=5000)
   assert read()['cash']==120
   tick(6)
   assert not q('G.balance.loan') and not read().get('slot')
   shot('finish')
  if route=='course=mma.stunt.quay':
   # Real-time ticket acceptance is independent of the fixed game clock.
   s.p.wait_for_timeout(1250)
   advance(121)
   data=read()
   s.p.wait_for_function("!document.querySelector('#activityShare').hidden",polling=80,timeout=4200)
   tick(6)
   data=read()
   assert 'First win' in data['text'] and data['cash']==60,data
   shot('finish')
   q('()=>{Object.defineProperty(navigator,"share",{value:async d=>{window.copied=d},configurable:true})}')
   s.click('#activityShare')
   copy=q('window.copied')
   assert copy['url'].startswith(h.origin+'/?challenge=') and 'Beat ' in copy['text']
   s.click('#activityRetry')
   tick(3)
   assert q('G.games.active') and read()['cash']==60
   s.p.goto('about:blank')
   friend=h.Session(s.ctx.browser,mobile=not s.mobile)
   try:
    replies=[]
    friend.p.on('response',lambda r:replies.append((r.url,r.status)) if '/play/' in r.url else None)
    friend.main(copy['url'][len(h.origin):])
    friend.e('G.dt(34,5)')
    message=friend.e('G.read()')
    h.log('friend',message)
    assert 'Beat ' in message['text'] and message['cash']==0
    assert friend.e('G.activity.invite.id')=='mma.stunt.quay'
    if not os.environ.get('FAST'):friend.shot('friend-received')
    friend.click('#activityStart')
    friend.e('G.dt(34,4)')
    h.step(friend,'w',48,34)
    friend.p.wait_for_timeout(420)
    assert any('moved?id=' in url and status==200 for url,status in replies),replies
    assert not friend.bad,friend.bad
   finally:friend.close()
 elif route=='try=grapple':
  assert data['slot']=='grapple' and data['act']=='Grapple',data
  target=q("""()=>{const t=G.play.interaction.target
   return {id:t.building?.id,walk:t.walkIn,y:t.level,base:G.player.level,
    step:t.tread?.(t.x,t.z,t.level),valid:t.valid?.(),active:t.building?.active(),
    distance:Math.hypot(t.x-G.player.x,t.z-G.player.z,t.level-G.player.level),
    anchor:t.anchor,via:t.via}}""")
  h.log("roof target",target)
  assert target['distance']<=18 and target.get('valid')!=False,target
  press(n=18)
  assert q('G.gear.moving && G.player.level>1')
  shot('rise')
  tick(60)
  before=read()
  assert q("G.homes.status()?.zone==='roof'")
  shot('top')
  def turn(drop):
   if s.mobile:
    finger=s.ctx.new_cdp_session(s.p)
    try:
     for event,pt in [('touchStart',(246,350)),('touchMove',(327,443 if drop else 350)),('touchEnd',None)]:
      finger.send('Input.dispatchTouchEvent',dict(type=event,touchPoints=[dict(x=pt[0],y=pt[1],id=2)] if pt else []))
      tick(4)
    finally:finger.detach()
   else:
    q('G.look(Math.atan2(.993453,.11424)'+('+Math.PI,.56)' if drop else '-Math.PI/2,.12)'))
  # Two right-thumb swipes. Turn along the ledge and then down over it.
  turn(False)
  tick(5)
  h.step(s,'w',18 if s.mobile else 25,34)
  assert math.dist(before['at'][:2],read()['at'][:2])>1.5
  turn(True)
  tick(8)
  assert read().get('act')=='Rappel'
  shot('edge')
  press(n=35)
  assert q('G.gear.rappelling && G.player.g.visible && G.player.level>1 && G.player.level<16')
  shot('down')
  tick(58)
  assert q('!G.gear.moving && !G.homes.inside && G.player.level<.33')
  shot('land')
 elif route=='try=cart':
  assert data['act']=='Push cart' and data['alt']=='Steer cart'
  press(alt=True,n=8)
  a=read()
  assert a.get('act')=='Let go'
  advance(22)
  assert math.dist(a['at'][:2],read()['at'][:2])>.25
  assert q('''()=>{const p=G.player,b=[...G.outside.cargo].find(b=>b.riding)
   return !!b&&(b.x-p.x)*Math.sin(b.yaw)+(b.z-p.z)*Math.cos(b.yaw)>.95&&
    p.limbs.every(l=>l.elbow.localToWorld(p.g.position.clone().set(0,-.33,0)).distanceTo(
      b.mesh.localToWorld(p.g.position.clone().set(l.s*.204,1.005,-.488)))<.06)}''')
  shot('ride')
  press(n=9)
  assert read().get('act')!='Let go'
 elif route=='try=football':
  assert data['act']=='Pick up ball' and data['alt']=='Kick'
  # The mouse targets the object under the cursor. The centre of a
  # landscape shot is above a ball on the ground.
  def on_ball():
   if s.mobile:return None
   return q("""()=>{
     const d=o=>Math.hypot(G.player.x-o.x,G.player.z-o.z)
     const [a]=[...G.outside.cargo].filter(o=>o.id==='football').sort((a,b)=>d(a)-d(b))
     return G.screen(a.x,(a.level||0)+.13,a.z)
   }""")
  press(on_ball(),n=23)
  shot('reach')
  tick(23)
  assert read().get('act')=='Kick ball' and q("G.gear.held?.id==='football'")
  q('()=>{G.matchBall=G.gear.held}')
  press(alt=True,n=32)
  assert q('!G.gear.held && !G.matchBall.broken')
  if not s.mobile:
   s.p.mouse.move(*on_ball())
   tick(4)
  assert read().get('alt')=='Kick'
  at=q('[G.matchBall.x,G.matchBall.z]')
  press(on_ball(),alt=True,n=13)
  shot('swing')
  tick(16)
  assert read().get('act')!='Pick up ball'
  assert math.dist(at,q('[G.matchBall.x,G.matchBall.z]'))>.45
  shot('bounce')
 elif route=='try=carry':
  assert data.get('slot')=='minigun'
  # Desktop unscoped fire needs a target clear of the player's back.
  facade=None if s.mobile else q('[innerWidth*.64,innerHeight*.38]')
  press(facade,n=12)
  assert read()['firing']
  shot('spin')
  tick(20)
  assert not read()['firing']
  shoulder(True)
  press(n=38)
  assert read()['firing']
  shot('aim')
  press(n=4)
  assert not read()['firing']
  shoulder(False)
  for expected in [None,'paintball','minigun']:
   if s.mobile:press(q('G.screen(G.player.x,1.14,G.player.z)'),n=7)
   else:s.p.keyboard.press('q');tick(5)
   assert read().get('slot')==expected
  press(facade,n=8)
  assert read()['firing']
  s.click('#globe')
  s.at('#creatorMap[open]').wait_for()
  assert not q('G.gear.firing')
 assert not s.bad,s.bad
 h.log("PASS",s.device,title)

if __name__=='__main__':
 with h.sync_playwright() as pw:
  h.pw=pw;h.worker=h.Worker()
  try:
   h.app=h.instrument(probe)
   browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
    args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas','--disable-gpu-rasterization','--disable-dev-shm-usage','--enable-webgl'])
   failed=[]
   for route in sys.argv[1:] or ['shop','fork','ski','try=carry','stunt']:
    s=h.Session(browser,mobile=bool(os.getenv('TOUCH')))
    try:run(s,route)
    except Exception as err:
     import traceback
     s.report()
     traceback.print_exc()
     failed.append(route)
    finally:s.close()
   browser.close()
   if failed:raise AssertionError(failed)
  finally:h.worker.close()
