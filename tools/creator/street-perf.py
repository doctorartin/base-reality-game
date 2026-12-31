"""Measure street load and rendering with actual WebGL frames. No network, accounts or logs.
BR_CITY_SAMPLE should point at a combined, local city test fixture outside the checkout.
BR_SCALE=1 checks actual composited frames and needs no external package.
BR_CPU=1 is a separate run. Never step an unpainted scene between rendered samples.
BR_FRAMES controls the length of each sample. Run cold on a quiet machine. Results include
software GPU throughput and cannot stand in for physical Android performance.
"""
import json,os,shutil,time
from pathlib import Path
import browser as h

# Freeze between measurements (including the developer camera setup), and let
# native animation frames drive the entire measured period. No driver finish,
# pixel reads, artificial fps cap or skipped paints inside a sample.
probe="""import {cityPoint} from './creator/city-stream.js'
import {edgeDistance as side} from './creator/contract.js'
// in scene
G.stats=()=>{
 const geos=new Set(),mats=new Set(),maps=new Set(),buffers=new Set()
 let meshes=0
 outside.scene.traverseVisible(o=>{
  if(!o.isMesh)return
  meshes++
  geos.add(o.geometry)
  for(const m of Array.isArray(o.material)?o.material:[o.material]){
   if(mats.has(m))continue
   mats.add(m)
   for(const a of Object.values(m))if(a?.isTexture)maps.add(a)
   if(m.uniforms)for(const {value} of Object.values(m.uniforms))if(value?.isTexture)maps.add(value)
  }
 })
 for(const g of geos)for(const a of [g.index,...Object.values(g.attributes)])if(a?.array)buffers.add(a.array.buffer)
 const gl=renderer.getContext()
 return {meshes,materials:mats.size,mapped:maps.size,geometry:geos.size,
   bufferMiB:+([...buffers].reduce((s,b)=>s+b.byteLength,0)/1048576).toFixed(2),
   textureMP:+([...maps].reduce((s,m)=>s+(m.image?.width||0)*(m.image?.height||0),0)/1e6).toFixed(2),
   visibleActors:outside.people.filter(p=>p.g.visible).length,...renderer.info.memory,
   loaded:created.previewPlan()?.parts.filter(p=>created.previewPlan().asset(p)).map(p=>p.place.ordinal),
   device:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)}
}
G.seam=(a=0,b=-1,unloaded=false)=>{
 const plan=G.created.previewPlan(),parts=plan.parts,from=parts[a],data=G.created.primary
 const links=from.place.links.map(l=>({l,i:parts.findIndex(p=>p.place.id===l.id)}))
 links.sort((l,r)=>!!plan.asset(parts[l.i])-!!plan.asset(parts[r.i]))
 for(const {l,i} of links){
  if(b>=0&&i!==b)continue
  const to=parts[i],cold=!plan.asset(to)
  if(unloaded&&!cold)continue
  const [x,z]=cityPoint(data.site,l.ll)
  for(let j=0;j<32;j++){
    const dx=Math.cos(j*Math.PI/16),dz=Math.sin(j*Math.PI/16)
    const steps=Array.from({length:39},(_,n)=>[x+dx*(n-12)*.1,z+dz*(n-12)*.1])
    if(side(from.ring,...steps[0])<.6||side(to.ring,...steps.at(-1))<.5)continue
    if(!steps.slice(0,cold?6:12).every(p=>G.created.clear(...p)))continue
    Object.assign(player,{x:steps[0][0],z:steps[0][1],level:0,pace:0})
    yaw=displayYaw=Math.atan2(-dx,-dz);pitch=.11;player.angle=yaw+Math.PI
    const route={a,b:i,cold}
    G.route=route
    return route
  }
 }
 throw Error('No open crossing')
}
G.redisplay=(pressure)=>{
  if(pressure>=0) {
    budget.pressure=pressure
    budget.average=pressure>0?51:20
    budget.time=0
    sample=last-1600
    count=120
  }
  window.skipPaint=false
  runFrame(last+35)
  return [scale,renderer.domElement.width,renderer.domElement.height,renderer.info.render.calls]
}
G.scriptCost=(n=120)=>{
 const js=[]
 window.skipPaint=true
 for(let i=0;i<n;++i){
  const t=performance.now()
  runFrame(last+25)
  js.push(performance.now()-t)
 }
 window.skipPaint=false
 js.sort((a,b)=>a-b)
 return {n,p95:+js[Math.ceil(n*.95)-1].toFixed(2),max:+js.at(-1).toFixed(2),stalls:js.filter(t=>t>=250).length}
}
G.steps=()=>{
 const list=[]
 window.skipPaint=true
 keys.add('KeyW')
 try{
  for(let i=0;i<64;i++){
   const t=performance.now()
   runFrame(last+41)
   list.push([+(performance.now()-t).toFixed(2),G.created.current?.place.ordinal])
  }
 }finally{keys.delete('KeyW')}
 return list
}
G.sampleRun=(count,move)=>new Promise(resolve=>{
 window.skipPaint=false
 if(move)keys.add('KeyW')
 let prev=0
 const list=[]
 G.measure=(t,js)=>{
  if(prev)list.push([t-prev,js,renderer.info.render.calls,renderer.info.render.triangles,
    renderer.domElement.width,renderer.domElement.height,+scale.toFixed(2),created.current?.place.ordinal])
  prev=t
  if(list.length<count)return
  keys.delete('KeyW')
  G.measure=null
  window.freeRun=false
  resolve(list)
 }
 window.freeRun=true
 window.stepGame()
})
"""
def report(s,key,n,move=True):
 frames=s.e('([n,m])=>G.sampleRun(n,m)',[n,move])
 ts,js,calls,tris,width,height,scale,parts=zip(*frames)
 def p95(v):return round(sorted(v)[int(len(v)*.95-.001)],2)
 val=dict(sample=key,n=n,fps=round(1000*n/sum(ts),2),p95=p95(ts),max=round(max(ts),2),stalls=sum(t>=250 for t in ts),js95=p95(js),
    calls=[min(calls),max(calls)],triangles=[min(tris),max(tris)],sizes=sorted(set(zip(width,height,scale))),parts=list(dict.fromkeys(parts)),
    **s.e('G.stats()'))
 # Keep the last measured frame on screen. Even advancing a stationary
 # simulation without painting can resize and clear its drawing buffer.
 h.log('PERF',json.dumps(val))
 assert not s.bad
 if h.P:
  save=h.P/os.environ.get('BR_PROFILE','street-perf.jsonl')
  s.shot(save.stem+'-'+key,False)
  with save.open('a') as f:f.write(json.dumps(val)+'\n')
 return parts

def check_scale(s):
 # Reproduce pressure changes at the normal sampling boundary. A valid
 # draw count alone did not catch a cleared WebGL buffer on mobile.
 from io import BytesIO
 from PIL import Image,ImageStat
 s.main('/?qa=owner')
 readings=[]
 for i,pressure in enumerate([-1,3,-1,0,-1]):
  scale,w,hgt,calls=s.e('k=>G.redisplay(k)',pressure)
  png=s.p.screenshot(type='png',timeout=140000)
  if h.P:(h.P/('scale-frame-'+str(i)+'.png')).write_bytes(png)
  with Image.open(BytesIO(png)) as image:
   rgb=image.convert('RGB').crop((65,230,348,550))
   contrast=sum(ImageStat.Stat(rgb).stddev)/3
  assert calls>0 and contrast>8,(i,w,hgt,calls,contrast)
  readings.append([round(scale,2),w,hgt,round(contrast,1)])
 assert [r[0] for r in readings]==[1,1,.88,.88,.94],readings
 assert readings[2][1]<readings[4][1]<readings[0][1] and not s.bad
 h.log('PASS scene stays visible through both resolution changes',readings)

def test(s):
 if 'BR_SCALE' in os.environ:return check_scale(s)
 n=int(os.environ.get('BR_FRAMES',24))
 raw=Path(os.environ['BR_CITY_SAMPLE']).read_bytes()
 s.main('/?qa=owner')
 cpu='BR_CPU' in os.environ
 if 'BR_SKIP_BASE' not in os.environ:
  if cpu:h.log('No-paint opening',s.e('G.scriptCost(140)'))
  else:report(s,'malmo',n)
 s.click('#buildMode')
 s.at('#creatorMap[open] #uploadBuild').wait_for()
 s.file('#uploadBuild',raw)
 h.confirm(s)
 s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=170000)
 s.ready()
 h.until(s,"!location.search.includes('check=')")
 assert s.at('#street').text_content()
 h.log('At first frame',s.e('G.stats()'))
 if cpu:
  h.log('No-paint within',s.e('G.scriptCost(135)'))
  route=s.e('G.seam(0,-1,true)')
  def cross(label,route):
   frames=s.e('G.steps()')
   ts=[t for t,i in frames]
   h.log(label,dict(n=len(ts),p95=sorted(ts)[int(len(ts)*.95-.001)],max=max(ts),
     stalls=sum(t>=250 for t in ts),stepsOver33=sum(t>33 for t in ts),route=route))
   assert route['b'] in [i for t,i in frames] and not s.bad
  cross('No-paint forced approach',route)
  cross('No-paint return',s.e('i=>G.seam(i,0)',route['b']))
  return
 report(s,'within',n)
 cold='BR_COLD' in os.environ
 route=s.e('c=>G.seam(0,-1,c)',cold)
 h.log('Crossing',route)
 there=report(s,'cold-seam' if cold else 'first-seam',n)
 assert route['b'] in there,(route,there)
 back=s.e('([a,b])=>G.seam(a,b)',[route['b'],0])
 h.log('Return',back)
 assert 0 in report(s,'return-seam',n)
 h.log('PASS route')
if __name__=='__main__':
 with h.sync_playwright() as pw:
  h.pw=pw
  h.stepper=h.stepper.replace('cb === current','!window.freeRun && cb === current')
  b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-gpu-rasterization','--enable-webgl'])
  h.worker=h.Worker()
  h.app=h.instrument(probe,timing='BR_CPU' not in os.environ)
  s=h.Session(b,True,False)
  try:test(s)
  finally:
   s.close()
   b.close()
   h.worker.close()
