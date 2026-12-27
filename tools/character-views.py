"""Matched in-game character views. Run from a built checkout with TEST_DIR set.
Use the same file against the previous preview for before views. No profile or network.
"""
import base64, json, os, sys, shutil
from pathlib import Path
sys.path.insert(0,str(Path.cwd()/"tools/creator"))
import browser as h
probe="""// in scene
window.studio7=(()=>{
 const people=[player,...outside.people]
 const {sin,cos}=Math
 const mt=new T.Vector3()
 const img=(x,y,z,at,yaw,distance,w,h,fov,quick=false)=>{
  renderer.setPixelRatio(1);renderer.setSize(w,h,false)
  camera.fov=fov;camera.near=.04;camera.zoom=1;camera.aspect=w/h
  camera.updateProjectionMatrix()
  camera.position.set(x+sin(yaw)*distance,y,z+cos(yaw)*distance)
  camera.lookAt(x,at,z);camera.updateMatrixWorld(true)
  outside.sky.position.copy(camera.position)
  drawPeople.prepare()
  drawPeople(renderer,outside.scene,camera)
  return [renderer.domElement.toDataURL('image/jpeg',.965).split(',')[1],renderer.info.render.triangles,renderer.info.render.calls,camera.position.toArray()]
 }
 const x=-6,z=8.5
 function marks(ids){
   for(const p of people){
     p.g.visible=ids.includes(people.indexOf(p))
     if(p.distant)p.distant.visible=false
   }
   for(let j=0;j<ids.length;j++){
    const p=people[ids[j]]
    p.detail(false)
    Object.assign(p,{x:x+(j-(ids.length-1)/2)*.82,z,angle:.19-j*.13,pace:0,turn:0,level:0,t:1.824,stride:0,nwDeferred:false,nwCold:false})
    p.action='';p.nwSteps=null
    p.body.visible=true
    pose(p)
    fieldPose(p,.016,true)
   }
   gaze.reset()
 }
 function still(k){
   const line=k==='line'||k==='back',roll=k.startsWith('cast')
   const ids=line?[0,2,5]:roll?[...Array(4)].map((_,i)=>i+4*Number(k.slice(4))):[Number(k.split('-')[0])]
   marks(ids)
   if(roll||line)return img(x,1.22,z,.944,k==='back'?3.14159:.025,3.55,1072,740,34.8)
   const p=people[ids[0]],ay=(p.trunk.position.y+.676)*p.body.scale.y
   const ref=k.endsWith('side')?-.68:.32
   return img(x,ay+.012,z,ay-.021,ref,.73,614,688,36)
 }
 // For a fixed camera, cache only the empty street. The gameplay and
 // character draws use the current rig, WebGL shaders and street lights.
 // Film clips are illustrative and must never be used for frame timing.
 let ready=false,at=0,mode='',tick=0
 const warm=(ids,w,h,lookY,distance,yaw)=>{
   if(ready)throw Error('Use a clean document for each motion study.')
   marks([])
   highlight?.(null)
   img(x,lookY+.22,z,lookY,yaw,distance,w,h,36)
   const canvas=document.createElement('canvas')
   canvas.width=w;canvas.height=h
   canvas.getContext('2d').drawImage(renderer.domElement,0,0)
   const plate=new T.CanvasTexture(canvas)
   plate.colorSpace=T.SRGBColorSpace
   outside.scene.background=plate
   renderer.shadowMap.autoUpdate=false
   const actors=new Set(people.map(p=>p.g))
   for(const obj of outside.scene.children){
     if(obj.isLight||actors.has(obj)||obj.name==='NPC rigid palette')continue
     let light=false;obj.traverse(o=>{if(o.isLight)light=true})
     if(!light)obj.visible=false
   }
   marks(ids)
   for(const id of ids){
     const p=people[id]
     if(p.walker){
       p.walker=false;p.leaveDaily?.()
       p.daily=null;p.dailyPose=null
     }
   }
   ready=true
 }
 function reel(name,i,frames=24){
   const b=people[5],r=people[2],a=people[0]
   const walking=name==='motion',pair=name==='embrace',fall=name==='impact'
   if(!ready){
     warm(walking?[0,5]:[0,5,2],768,496,.95,walking?4.05:3.64,walking?.01:.31)
     const put=(p,left,facing,dz=0)=>{
       Object.assign(p,{x:x+left,z:z+dz,angle:facing,t:.01,action:'',pace:0,turn:0,
          nwSteps:null,home:[x+left,z+dz,facing]})
       pose(p)
     }
     put(a,walking?-1.85:-1.36,Math.PI*.5,walking?.25:0)
     put(b,walking?1.83:.37,-Math.PI*.5,walking?-.85:0)
     if(!walking)put(r,1.51,-1,-1.23)
     mode=name
   }
   if(mode!==name||tick!==i)throw Error('film order')
   const step=1/frames/2
   for(let j=0;j<2;j++){
     at+=step
     if(walking){
       const ease=u=>T.MathUtils.smoothstep(u,0,1)
       const stride=(p,yaw,v,r=1)=>{
         p.t+=step
         p.pace+=((Math.min(1,v/3.5))-p.pace)*Math.min(1,step*16)
         p.x+=v*step*sin(yaw);p.z+=v*step*cos(yaw)
         p.angle=yaw
         p.stride+=Math.min(v*3.25,11.3)*step
         pose(p);fieldPose(p,step,true)
       }
       stride(a,Math.PI*(.5-ease((at-2.51)/.71)),
         1.57*ease((at-.16)/.27)*(1-ease((at-2.24)/.28))+
         4.52*ease((at-3.34)/.24)*(1-ease((at-4.1)/.23)))
       stride(b,-Math.PI/2+.24*ease((at-2.27)/.78),1.08*ease((at-.27)/.5)*(1-ease((at-3.37)/.27)))
     }else{
       if(tick===Math.round(.59*frames)&&j===0){
         if(!reactions.start(b,pair,null))throw Error('blocked contact at '+a.x+','+a.z)
       }
       reactions.update(step,true)
       pose(a);fieldPose(a,step,!a.action)
       reactions.pose?.(step)
     }
   }
   tick++
   drawPeople.prepare()
   drawPeople(renderer,outside.scene,camera)
   return [renderer.domElement.toDataURL('image/jpeg',.955).split(',')[1],a.x,b.x,a.action,b.action,b.mind?.mood,r.mind?.mood,b.ragdoll?.settled,renderer.info.render.triangles]
 }
 return {still,reel,marks,img,people,x,z,drawPeople,pose,gaze,reactions,fieldPose}
})()
"""
def snap(q,name,call):
 data,tri,draw,pos=q(call)
 assert len(data)>2000
 (h.P/(name+".jpg")).write_bytes(base64.b64decode(data))
 h.log(name,tri,draw,[round(a,4) for a in pos])
def check(s):
 s.main('/')
 q=s.e
 q('()=>{G.cam(-6,8.5,0,.1);G.dt(24,7)}')
 q('()=>Promise.all([...document.images].filter(el=>el.complete).map(el=>el.decode().catch(()=>{})))')
 h.log("cast",q('studio7.people.slice(0,14).map(p=>[p.g.name,p.head?.position.y,p.body.scale.y])'))
 for view in sys.argv[1:] or ['line','0','2','5','0-side','back','cast1','cast2']:
  if view.startswith("film-"):
   name=view[5:]
   rate=int(os.getenv("REEL_HZ",24))
   span={'embrace':3.8,'impact':4.3,'motion':4.94}[name]
   for i in range(round(rate*span)):
    data,*sample=q(f"studio7.reel('{name}',{i},{rate})")
    (h.P/('%04d.jpg'%i)).write_bytes(base64.b64decode(data))
    if i%(max(1,rate//3))==0:h.log(name,i,sample)
   continue
  snap(q,view,'studio7.still('+json.dumps(view)+')')
 assert not s.bad,s.bad
def run(check,probe=probe,mobile=False):
 assert h.P
 h.P.mkdir(exist_ok=True,parents=True)
 with h.sync_playwright() as pw:
  h.pw=pw;h.worker=h.Worker()
  try:
   h.app=h.instrument(probe)
   b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
     args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas','--disable-gpu-rasterization','--disable-dev-shm-usage','--enable-webgl'])
   s=h.Session(b,mobile)
   try:check(s)
   except Exception:s.report();raise
   finally:s.close();b.close()
  finally:h.worker.close()
if __name__=='__main__':run(check)
