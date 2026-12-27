"""Take the ordinary lift and use the registered Turning Torso rail and street NPCs.
Only camera direction and the frame clock are scripted. No teleport or injected hit.
"""
def terrace(s,click,shot):
 import browser as h
 q=s.e
 assert q("G.rifle().weapon==='vista' && G.edge().me[2]>190")
 def move(n):
  if not s.mobile:s.p.keyboard.down('Shift')
  h.step(s,'w',n,46)
  if not s.mobile:s.p.keyboard.up('Shift')
  held=q("G.edge()")
  q("G.dt(40,25)")
  return held,q("G.edge()")
 q("G.look(1.6412,.12)")
 held,rest=move(50)
 assert held['perch'] and rest['perch'] and abs(rest['me'][2]-191.3785)<.012,(held,rest)
 assert q("G.view().visible && G.view().centre"),q('G.view()')
 h.log("rail",rest)
 shot('rail')
 _,rest=move(12)
 assert not rest['perch'] and rest['high'] and abs(rest['me'][2]-190)<.01,rest
 shot('terrace')
 q("G.look(1.44,.55)")
 _,rest=move(21)
 assert rest['high'] and rest['me'][0]<-888 and abs(rest['me'][2]-190)<.01,rest
 shot('lip')
 if s.mobile:
  cdp=s.ctx.new_cdp_session(s.p)
  def touch(op,x):
   points=[] if x is None else [dict(id=1,x=235,y=423),dict(id=2,x=x,y=423)]
   cdp.send('Input.dispatchTouchEvent',dict(type=op,touchPoints=points))
  touch('touchStart',267)
  touch('touchMove',393)
  touch('touchEnd',None)
  cdp.detach()
 else:s.p.keyboard.press('z')
 q('G.dt(34,5)')
 assert q("G.edge().lens && G.edge().action==='Fire'"),q('G.edge()')
 if s.mobile:
  # Exercise real steep motion before steering the last few degrees.
  cdp=s.ctx.new_cdp_session(s.p)
  for _ in range(3):
   for kind,y in [('touchStart',195),('touchMove',350),('touchMove',520),('touchMove',679),('touchEnd',None)]:
    points=[] if y is None else [dict(id=1,x=259,y=y)]
    cdp.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=points))
    q("G.dt(20,1)")
   h.log("swipe",q("G.edge()"))
  cdp.detach()
  assert q("G.me[5]>1.28 && G.edge().lens && G.rifle().canFire"),q('G.edge()')
 framed=q("G.frameStreet()")
 h.log("framed",framed)
 assert framed.get('distance',0)>190,framed
 assert q("G.camera.zoom>12 && G.el('reticle').classList.contains('overhead')")
 shot('framed')
 # Taking a screenshot steps the street. Recenter on the moving actor.
 assert q("G.frameStreet().distance>190")
 click(steps=1)
 assert q("G.report().result==='actor' && G.report().action==='fall'"),q('G.report()')
 h.log("PASS rail, release, outer terrace, scope and contact",s.device,q('G.report()'))
 shot('hit')
