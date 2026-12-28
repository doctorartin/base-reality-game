import * as T from 'three'
import {carFlare,turbulence} from './car-flare.js'

// One transient effect per arcade animation. The trail is a single draw
// of translucent billboards. Old samples expand and rise as the core passes.
export function flightFX(scene,arrive){
 const group=new T.Group(),tip=new T.Group()
 const blast=carFlare(scene)
 group.name='Arcade comet'
 scene.add(group);group.add(tip)
 const hot=new T.MeshBasicMaterial({color:0xfff0a2,toneMapped:false})
 const core=new T.Mesh(new T.CapsuleGeometry(.071,.33,4,10).rotateX(Math.PI/2),new T.MeshStandardMaterial({color:0x403b33,roughness:.43}))
 const glow=new T.Mesh(new T.ConeGeometry(.099,.6,10).rotateX(-Math.PI/2),hot)
 glow.position.z=-.49;tip.add(core,glow)
 const start=new T.Vector3(),end=new T.Vector3()
 const uniforms={startPoint:{value:start},endPoint:{value:end},duration:{value:1},age:{value:0},noiseMap:{value:turbulence()}}
 const fx=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
 vertexShader:`
 uniform vec3 startPoint,endPoint;
 uniform float duration,age;
 varying vec2 q;
 varying float k,seed;
 void main(){
   float i=float(gl_InstanceID);
   float pct=i/71.;
   seed=i*.283;
   float t=age-duration*pct;
   k=clamp(t/.84,0.,1.);
   q=2.*uv-1.;
   vec3 pos=mix(startPoint,endPoint,pct);
   pos+=vec3(cos(i*3.17)*.13+k*.28,.69*k+sin(i*1.76)*.09,sin(i*2.7)*.13)*k;
   vec4 center=modelViewMatrix*vec4(pos,1.);
   float size=(.083+min(.64,length(endPoint-startPoint)*pct*.014)+.58*k)*(.78+.36*fract(seed));
   center.xy+=q*size*step(0.,t);
   gl_Position=projectionMatrix*center;
 }`,
 fragmentShader:`
 uniform sampler2D noiseMap;
 varying vec2 q;
 varying float k,seed;
 void main(){
   float noise=texture2D(noiseMap,q*.24+vec2(seed,k*.42)).r;
   float f=1.-smoothstep(.17,.95,length(q)+.68*(.54-noise));
   float heat=1.-smoothstep(.0,.075,k);
   vec3 color=mix(vec3(.44,.42,.41),vec3(.94,.92,.87),noise);
   gl_FragColor=vec4(mix(color,vec3(1.,.51,.09),heat),(.35+.62*heat)*f*(1.-smoothstep(.08,1.,k)));
 }`})
 const trail=new T.InstancedMesh(new T.PlaneGeometry(),fx,72)
 trail.frustumCulled=false;trail.renderOrder=7;group.add(trail)
 let event=null,time=0,duration=0
 group.visible=false
 return {
  launch(player,to,subject,muzzle){
   const yaw=Math.atan2(to.x-player.x,to.z-player.z)
   start.set(player.x+.29*Math.cos(yaw)+.64*Math.sin(yaw),(player.level||0)+1.28,player.z-.29*Math.sin(yaw)+.64*Math.cos(yaw))
   end.copy(to)
   // Keep the original flight clock even if a close wall is already
   // inside the visible barrel. Never animate a reverse flight.
   duration=uniforms.duration.value=Math.min(1.36,.24+start.distanceTo(end)*.009)
   if(muzzle)start.copy(muzzle)
   const aim=player.weaponAim
   const blocked=aim&&muzzle&&((end.x-start.x)*Math.sin(aim.yaw)+(end.z-start.z)*Math.cos(aim.yaw))*
     Math.cos(aim.pitch)-(end.y-start.y)*Math.sin(aim.pitch)<=0
   if(blocked)start.copy(end)
   event={subject,blocked};uniforms.age.value=time=0
   tip.position.copy(start);tip.lookAt(end)
   tip.visible=group.visible=!blocked
  },
  update(dt,street){
   blast.update(dt,street)
   if(!event)return
   time+=dt;uniforms.age.value=time
   group.visible=street&&!event.blocked
   tip.visible=!event.blocked&&time<duration
   tip.position.lerpVectors(start,end,Math.min(1,time/duration))
   if(!event.done&&time>=duration){
    event.done=true
    blast.start({x:end.x,z:end.z,level:Math.max(0,end.y-.78)},1.12)
    blast.update(0,street)
    arrive(end,event.subject)
   }
   if(time>=duration+.84){event=null;group.visible=false}
  },
  reset(){event=null;group.visible=false;blast.reset()}
 }
}
