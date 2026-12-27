import {salvage} from './salvage.js'
import * as T from 'three'
import {carFlare,turbulence} from './car-flare.js'
import {doorPoint} from './transit.js'

// The scorched finish belongs only to the struck instance. Fleet paint,
// windows and lights commonly share materials across different vehicles.
export function wrecks(scene){
  const rubble=new Map(),pending=[]
  const coal=new T.MeshStandardMaterial({color:0x28272a,roughness:.97,metalness:.18,side:T.DoubleSide})
  const ash=new T.MeshStandardMaterial({color:0x494447,roughness:.82,side:T.DoubleSide})
  const fragments=salvage(scene,coal)
  const bursts=[carFlare(scene)]
  let cursor=0
  const clock={value:0}
  const fire=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock,noiseMap:{value:turbulence()}},
    vertexShader:`
    uniform float clock;
    varying vec2 q;
    varying float age;
    varying float ember;
    void main(){
      float i=float(gl_InstanceID);
      q=uv*2.-1.;
      ember=step(13.,i);
      age=fract(clock*mix(.86,.43,ember)+i*.75488);
      vec3 drift=vec3(sin(i*2.761+age)*.89,age*(1.9+ember*4.8),cos(i*2.761)*.54);
      drift.x+=age*age*(.34+ember*1.1)+sin(clock*5.+i)*.08;
      vec4 c=modelViewMatrix*vec4(drift,1.);
      c.xy+=q*mix(vec2(.43,.88)*(1.-age*.6),vec2(.61+age*1.14),ember);
      gl_Position=projectionMatrix*c;
    }`,
    fragmentShader:`
    uniform sampler2D noiseMap;
    uniform float clock;
    varying vec2 q;
    varying float age;
    varying float ember;
    void main(){
      float n=texture2D(noiseMap,vec2(q.x*.34+age*.31,q.y*.27-clock*.39)).r;
      float d=length(q)+.73*(.51-n);
      float heat=1.-age*.83-d*.66;
      vec3 flame=mix(vec3(1.,.14,.015),vec3(1.,.95,.49),smoothstep(.21,.76,heat));
      float a=(1.-smoothstep(.12,1.,d))*smoothstep(0.,.09,age)*(1.-smoothstep(.46,1.,age));
      gl_FragColor=vec4(mix(flame,vec3(.09,.08,.08)+n*.26,ember),a*mix(.94,.56,ember));
    }`})
  const quad=new T.PlaneGeometry()
  const origin=(v,i)=>v.bus?doorPoint(v,[0,5.9,-6.1][i],0):v
  function burn(v){
    if(v.bike||v.wrecked)return false
    const saved=[],jets=[]
    v.wrecked=true
    v.mesh.traverse(o=>{
      if(!o.isMesh)return
      saved.push([o,o.material])
      const charred=saved.length%5?coal:ash
      o.material=Array.isArray(o.material)?o.material.map(()=>charred):charred
    })
    fragments.strip(v)
    for(let i=0;i<(v.bus?3:1);i++){
      const plume=new T.InstancedMesh(quad,fire,24)
      plume.frustumCulled=false;plume.visible=false;plume.renderOrder=8
      scene.add(plume);jets.push(plume)
      pending.push({v,i,wait:.16+i*.36})
    }
    rubble.set(v,{saved,jets})
    return true
  }
  function update(dt,street){
    fragments.update(dt,street)
    clock.value+=dt
    for(let k=pending.length-1;k>=0;k--){
      const e=pending[k]
      if((e.wait-=dt)>0)continue
      const {v,i}=e
      const {x,z}=origin(v,i)
      const slot=cursor++%7
      if(!bursts[slot])bursts[slot]=carFlare(scene)
      bursts[slot].start({x,z,level:v.bus?1:0},v.bus?1.57:1.26)
      fragments.shatter({x,z},v.bus?1.85:1.13)
      rubble.get(v).jets[i].userData.active=true
      pending.splice(k,1)
    }
    for(const f of bursts)f.update(dt,street)
    for(const [v,{jets}] of rubble){
      for(const [i,p] of jets.entries()){
        p.visible=!!(p.userData.active&&street&&v.mesh.visible)
        if(!p.visible)continue
        const at=origin(v,i)
        p.position.set(at.x,(v.lift||0)+(v.alt||0)+(v.bus?2.82:1.04),at.z)
      }
    }
  }
  // The extinguisher cools only this wreck. Its driving state, finish and
  // collision shell stay damaged until a separate repair completes.
  function extinguish(v){
    const record=rubble.get(v)
    if(!record?.jets.length)return false
    for(let i=pending.length-1;i>=0;i--)if(pending[i].v===v)pending.splice(i,1)
    for(const p of record.jets){p.removeFromParent();p.dispose()}
    record.jets.length=0
    return true
  }
  function restore(v){
    const record=rubble.get(v)
    if(!record)return
    extinguish(v)
    fragments.restore(v)
    for(const [part,material] of record.saved)part.material=material
    rubble.delete(v)
    v.wrecked=false
  }
  function reset(){
    for(const v of rubble.keys())restore(v)
    fragments.reset()
    for(const f of bursts)f.reset()
    pending.length=0
  }
  return {burn,update,reset,restore,extinguish,burning:v=>!!rubble.get(v)?.jets.length,shatter:fragments.shatter}
}
