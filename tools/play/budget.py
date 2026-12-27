"""Matched work samples in Chromium. Run against a built checkout, from
that checkout. The sample clock is stepped. No attempt to infer device FPS.
"""
from pathlib import Path
import math,sys,os,shutil,json
sys.path.insert(0,str(Path('tools/creator').resolve()))
import browser as h

probe="""
// in scene
G.stage=route=>{
 document.body.dataset.creatorPreview=''
 history.replaceState(null,'','/?drive='+route)
 stageDrive()
 G.dt(25,12)
 const m=outside.fleet.find(o=>route==='impact'?o.id==='car-13':o.kind===route)
 camera.updateMatrixWorld()
 const v=camera.position.clone().set(m.x,1+(m.basin?.y??0),m.z).project(camera)
 return [innerWidth*(1+v.x)/2,innerHeight*(1-v.y)/2]
}
G.cost=(move,n)=>{
 // Drain previous software draws. Avoid the test shell's HUD text
 // reads, which force a browser layout inside every measured update.
 const gl=renderer.getContext()
 gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
 window.skipPaint=true
 const times=[]
 for(let i=0;i<n;++i){
   if(i===0&&move)keys.add('KeyW')
   if(i===move)keys.delete('KeyW')
   const t=performance.now()
   runFrame(last+25)
   times.push(performance.now()-t)
 }
 keys.delete('KeyW')
 const worst=times.indexOf(Math.max(...times))
 times.sort((a,b)=>a-b)
 const pct=v=>+times[Math.floor(v*n)].toFixed(2)
 return {n,worst,ms:[pct(.5),pct(.95),pct(.99)],over33:times.filter(t=>t>33.33).length,
  p:budget.pressure,phase:vehicle.phase,people:outside.people.filter(o=>o.g.visible).length,
  at:[player.x,player.z].map(x=>+x.toFixed(1))}
}
G.draw=trace=>{
 const parts=[],undo=[]
 if(trace)for(const m of outside.fleet){
   const row=[m.kind||m.id,Math.round(Math.hypot(m.x-player.x,m.z-player.z)),0,0]
   m.mesh.traverse(o=>{
     if(!o.isMesh)return
     const f=o.onAfterRender
     o.onAfterRender=function(...args){
       row[2]++
       row[3]+=((o.geometry.index||o.geometry.attributes.position).count/3)*(o.isInstancedMesh?o.count:1)
       f.apply(this,args)
     }
     undo.push(()=>o.onAfterRender=f)
   })
   parts.push(row)
 }
 G.dt(25,1,true)
 for(const reset of undo)reset()
 const {calls,triangles}=renderer.info.render
 return {calls,triangles,parts:trace?parts.filter(r=>r[2]):undefined}
}
"""

def sample(s,key,n=200,move=0):
 row=s.e('a=>G.cost(...a)',[move,n])
 draw=s.e('G.draw('+('true' if os.getenv('TRACE') else 'false')+')')
 assert draw['calls']>0 and not s.bad
 print(json.dumps({'build':Path.cwd().name,'mode':s.device,'scene':key,**row,**draw}),flush=True)
 if h.P:s.shot(key+'-cost',False)
def run(s,extras):
 s.main('/')
 s.e('G.dt(25,50)')
 sample(s,'Central')
 for car in (['impact','forklift','jetski'] if extras else ['impact']):
  if car!='impact':
   # Start each extra class with its own clean vehicle and prop state.
   s.main('/?drive='+car)
   s.e('G.dt(25,12)')
   point=None
  else:point=s.e('v=>G.stage(v)',car)
  if s.mobile:
   rail=s.e("G.el('actionHint').getBoundingClientRect().toJSON()")
   s.p.touchscreen.tap(rail['x']+rail['width']*.64,rail['y']+16)
  else:s.p.mouse.click(*point)
  s.p.wait_for_timeout(330)
  s.e('G.dt(25,73)')
  assert s.e('G.hot.vehicle.phase')=='driving',s.e('G.status()')
  if car=='forklift':
   assert s.e("G.el('primaryName').textContent")=='Lift load',s.e('G.status()')
   if s.mobile:
    rail=s.e("G.el('actionHint').getBoundingClientRect().toJSON()")
    s.p.touchscreen.tap(rail['x']+rail['width']*.64,rail['y']+16)
   else:s.p.mouse.click(616,372)
   s.p.wait_for_timeout(330)
   s.e('G.dt(25,48)')
   assert s.e('!!G.hot.vehicle.occupied.loadItem')
  sample(s,car,154,100)
  assert s.e('G.hot.vehicle.phase==="driving"')
  s.click('#reset')
  s.e('G.dt(25,10)')
 if extras:
  s.main('/?course=mma.stunt.quay')
  s.click('#activityStart')
  s.e('G.dt(25,5)')
  sample(s,'jump',121,121)

if __name__=='__main__':
 with h.sync_playwright() as pw:
  h.pw=pw;h.worker=h.Worker()
  try:
   h.app=h.instrument(probe)
   browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
     args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas','--disable-gpu-rasterization','--disable-dev-shm-usage','--enable-webgl'])
   for layout in sys.argv[1:] or ['mobile','desktop']:
    s=h.Session(browser,mobile=layout=='mobile')
    try: run(s,s.mobile and os.getenv('EXTRA'))
    finally:s.close()
   browser.close()
  finally:h.worker.close()
