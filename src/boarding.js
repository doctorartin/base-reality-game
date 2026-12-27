import * as T from 'three'
import {grip} from './gestures.js'
import {hold} from './human/contact.js'
import {pose} from './people.js'
import {sound} from './soundscape.js'
const {cos,sin,PI,atan2}=Math
const smooth=T.MathUtils.smoothstep,mix=T.MathUtils.lerp

// The street models have continuous painted sides. Cut only the opening
// being used, in the coordinates of the correct articulated section.
export function doorwayRig(v,target,portal){
 const bus=v.bus,side=bus?portal.side:Math.sign((target.x-v.x)*sin(v.angle)+(target.z-v.z)*cos(v.angle))||1
 const root=bus?(portal.u< -1.475?v.tail:v.front):v.mesh
 const cab=v.kind==='van'||v.kind==='truck'
 const along=bus?portal.u+(root===v.tail?1.475:0):cab?(v.kind==='truck'?1.21:.94):.33
 root.updateWorldMatrix(true,true)
 const inverse=root.matrixWorld.clone().invert(),saved=[]
 const trim=0x14202b,chrome=0xc3cfce
 let paint=0x466278
 root.traverse(m=>{
   if(!m.visible||!m.isMesh||m.name==="Focus contour"||m.isInstancedMesh||Array.isArray(m.material))return
   if(m.material.color&&saved.length===0)paint=root.userData.panelColor??m.material.color.getHex()
   const toPanel=inverse.clone().multiply(m.matrixWorld)
   const mat=m.material.clone()
   saved.push([m,m.material,mat])
   mat.customProgramCacheKey=()=>bus?'entry-bus':cab?'entry-cab':'entry-car'
   mat.onBeforeCompile=shader=>{
     shader.uniforms.panelTransform={value:toPanel}
     shader.uniforms.panelCoord={value:new T.Vector2(along,side)}
     shader.vertexShader='uniform mat4 panelTransform; varying vec3 panelPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
       'panelPoint=(panelTransform*vec4(transformed,1.)).xyz;\n#include <project_vertex>')
     const cut=bus?'abs(panelPoint.z-panelCoord.x)<.64 && panelPoint.x*panelCoord.y>.49 && panelPoint.y>.29 && panelPoint.y<2.48':
       cab?'abs(panelPoint.x-panelCoord.x)<.612 && panelPoint.z*panelCoord.y>.38 && panelPoint.y>.63 && panelPoint.y<1.96':
       'abs(panelPoint.x-panelCoord.x)<.612 && panelPoint.z*panelCoord.y>.38 && panelPoint.y>.29 && panelPoint.y<1.416'
     shader.fragmentShader='uniform vec2 panelCoord; varying vec3 panelPoint;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',
       '#include <clipping_planes_fragment>\nif ('+cut+') discard;')
   }
   m.material=mat
 })
 const assembly=new T.Group(),leaves=[]
 assembly.name=bus?'Sliding bus doors':'Hinged front door'
 root.add(assembly)
 function box(parent,x,y,z,w,h,d,color){
   const part=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.57}))
   part.position.set(x,y,z);parent.add(part);return part
 }
 if(bus){
   box(assembly,.53*side,1.39,along,.05,2.25,1.36,0x141e22)
   for(let i=0;i<2;i++){
     box(assembly,side*(1.12-.29*i),.31+.15*i,along,.36,.15,1.26,0x526265)
     box(assembly,side*(1.28-.29*i),.395+.15*i,along,.05,.024,1.26,0xecc63a)
   }
   for(const s of [-1,1]){
     const leaf=new T.Group();assembly.add(leaf);leaves.push(leaf)
     box(leaf,0,1.39,0,.056,2.19,.635,trim)
     box(leaf,.032*side,1.51,0,.012,1.76,.54,0x304656)
     box(leaf,.045*side,1.22,0,.018,.042,.56,0xadc2bf)
     box(leaf,.058*side,1.17,-s*.245,.035,1.05,.029,0xece597)
   }
 }else{
   box(assembly,along,cab?1.291:.85,side*.4,1.28,cab?1.367:1.17,.03,trim)
   box(assembly,along,.307,side*.67,1.24,.048,.58,0x313e45)
   const leaf=new T.Group();assembly.add(leaf);leaves.push(leaf)
   leaf.position.set(along+.616,cab?.28:0,side*(cab?.938:.88))
   if(cab)leaf.scale.y=1.18
   box(leaf,-.616,.611,0,1.235,.621,.078,paint)
   box(leaf,-.616,.607,-side*.055,1.17,.49,.032,trim)
   box(leaf,-.966,.793,side*.047,.165,.044,.035,chrome)
   box(leaf,-.617,.687,-side*.102,.46,.085,.081,0x45535b)
   box(leaf,-.616,1.15,-.103*side,1.21,.53,.038,trim).rotation.x=-side*.31
   box(leaf,-.616,1.15,-.103*side,1.11,.445,.047,0x203c50).rotation.x=-side*.31
 }
 const a=v.angle+(bus&&root===v.tail?v.bend:0)
 const nx=(bus?-side:side)*sin(a),nz=(bus?-side:side)*cos(a)
 const px=bus?portal.x:v.x+(along-.09)*cos(a)+nx*.9,pz=bus?portal.z:v.z-(along-.09)*sin(a)+nz*.9
 const handle=bus?null:new T.Vector3()
  const grab=v.pilot
 let thud=false
 function animate(p,t,entering){
   // Time runs backwards on a stationary exit.
   const pull=grab?smooth(t,.23,.55):0
   const walk=smooth(t,0,.23),sit=smooth(t,grab?.55:.35,.84)
   const open=smooth(t,.13,.34)*(1-smooth(t,.78,1))
   if(bus)leaves.forEach((leaf,i)=>leaf.position.set(side*(1.277+open*.11),0,along+(i?1:-1)*(.32+.625*open)))
   else leaves[0].rotation.y=side*1.14*open
   const stepAside=grab?.41*sin(PI*pull):0
   const u=mix(.72,-.66,sit),k=bus?0:-.34-stepAside
   p.x=mix(target.x,px+nx*u+cos(a)*k,walk)
   p.z=mix(target.z,pz+nz*u-sin(a)*k,walk)
   const face=atan2(-nx,-nz)
   const yaw=face+atan2(sin(a+PI/2-face),cos(a+PI/2-face))*sit
   p.angle=target.angle+atan2(sin(yaw-target.angle),cos(yaw-target.angle))*walk
   p.pace=.6*(1-walk)+.65*sin(PI*sit)
   p.g.visible=t<.83
   if(grab){
     const n=grab,extend=smooth(t,.28,.59)
     n.x=px+nx*mix(-.58,1.34,extend)+cos(a)*mix(.1,-1.62,extend)
     n.z=pz+nz*mix(-.58,1.34,extend)-sin(a)*mix(.1,-1.62,extend)
     n.angle=atan2(nx,nz)
     n.g.visible=t>.19
     n.t=Math.max(0,(t-.39)*3.1)
     n.action=t>.39?'fall':''
     pose(n)
     n.body.position.y+=.21*sin(PI*extend)-.35*(1-extend)
     for(const l of n.limbs){
       l.hip.rotation.x-=1.1*(1-extend);l.knee.rotation.x+=1.36*(1-extend)
       l.arm.rotation.z+=l.s*1.3*sin(PI*extend)
     }
     if(!thud&&t>.6){sound.play('thud',v);thud=true}
   }
   if(handle)leaves[0].localToWorld(handle.set(-.966,.793,side*.047))
   return {t,sit,reach:smooth(t,.035,.15)*(1-smooth(t,.32,.49)),pull,open,bus,side,handle}
 }
 return {animate,close(){
   for(const [m,old,mat] of saved){m.material=old;mat.dispose()}
   assembly.removeFromParent()
   assembly.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}})
 }}
}
export function boardingPose(p,{t=0,sit,reach,pull,bus,side,locked,tug:strain,handle}){
 if(locked){
   p.trunk.rotation.x+=.34*reach-.17*strain
   p.trunk.rotation.y+=.21*reach
   p.body.position.y-=.072*reach
   for(const l of p.limbs){
     l.hip.rotation.x-=.23*reach
     l.knee.rotation.x+=.39*reach
     if(l.s<0){
       // Use the same two-bone reach as other prop interactions.
       const offset=side*(.95+.045*strain)
       grip(l,new T.Vector3(locked.x+offset*sin(locked.angle),.80,locked.z+offset*cos(locked.angle)),reach)
     }else l.arm.rotation.x+=.33*reach
   }
   return
 }
 const swing=sin(PI*sit),tug=sin(PI*pull)
 p.nwPose=true
 p.body.position.x+=side*(.041*reach-.055*swing)
 p.body.position.z+=.134*reach+.052*swing
 p.body.position.y+=bus?.4*sit:-.39*sit-.126*reach
 p.trunk.rotation.x+=.44*reach+.54*swing-.24*tug
 p.trunk.rotation.z+=side*(.126*reach-.194*swing)
 p.trunk.rotation.y+=side*(.4*reach-.73*tug)
 for(const l of p.limbs){
   const lead=l.s===side?reach:0
   l.arm.rotation.x-=1.35*lead+1.22*tug+.47*swing
   l.elbow.rotation.x-=.22*lead+1.19*tug+.58*swing
   if(handle&&lead){
     hold(l,handle,lead,.71,-.51)
     l.grip?.(.66*reach)
   }
   l.hip.rotation.x-=bus?swing*(.59+l.s*.36):1.24*sit+.41*l.s*swing
   l.knee.rotation.x+=bus?swing*(.84+l.s*.46):1.45*sit
   const step=sin(PI*smooth(t,.015,.25))*l.s*side
   const into=swing*l.s*side
   l.hip.rotation.x-=.39*reach+.21*step
   l.knee.rotation.x+=.774*reach+.27*Math.max(0,step)+.31*Math.max(0,into)
   l.hip.rotation.z+=l.s*(.084*reach+.243*swing)
   if(l.foot)l.foot.rotation.x-=.377*reach+.29*step+.34*swing
 }
}
