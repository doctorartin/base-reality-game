import * as T from 'three'

// One fading wisp and a bounded ring of chips. A ray through the lens
// would foreshorten to a dot, so the wisp begins just below the sight.
export function shotFeedback(scene){
 const smoke=new T.Mesh(new T.CylinderGeometry(.009,.025,1,7,1,true),
   new T.MeshBasicMaterial({transparent:true,depthWrite:false,color:0xe9f7ff,side:T.DoubleSide}))
 smoke.name='Shot trail'
 smoke.visible=false
 scene.add(smoke)
 const chips=[],up=new T.Vector3(0,1,0),front=new T.Vector3(0,0,1)
 const surface=new T.CircleGeometry(1,13)
 const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
   vertexShader:`varying vec2 v;
     void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 v;
     void main(){
       float a=atan(v.y,v.x),r=length(v)+.10*sin(7.*a)+.055*sin(13.*a);
       vec3 c=mix(vec3(.045,.037,.033),vec3(.82,.76,.62),smoothstep(.42,.64,r));
       gl_FragColor=vec4(c,1.-smoothstep(.55,.89,r));
     }`
 })
 let index=0,age=1
 function show(eye,end,direction,normal,scope){
   const side=direction.clone().cross(up).normalize()
   const start=eye.clone().addScaledVector(direction,.22)
     .addScaledVector(side,scope?.008:.09).addScaledVector(side.clone().cross(direction),scope?-.024:-.14)
   const delta=end.clone().sub(start)
   smoke.position.lerpVectors(start,end,.5)
   smoke.scale.set(scope?.26:1,delta.length(),scope?.26:1)
   smoke.quaternion.setFromUnitVectors(up,delta.normalize())
   age=0
   if(!normal)return
   if(!chips[index]){
     const m=new T.Mesh(surface,material)
     m.name='Impact chip';scene.add(m);chips.push(m)
   }
   const chip=chips[index]
   index=(index+1)%16
   chip.position.copy(end).addScaledVector(normal,.005)
   chip.quaternion.setFromUnitVectors(front,normal)
   chip.rotateZ(index*1.7)
   chip.scale.setScalar(scope?.106:.067)
   chip.visible=true
 }
 function update(dt,street){
   age+=dt
   smoke.visible=street&&age<.52
   if(smoke.visible){
     smoke.position.y+=dt*.065
     smoke.material.opacity=.67*(1-age/.52)**2
     smoke.scale.x=smoke.scale.z=smoke.scale.x+dt*.88
   }
 }
 function reset(){age=1;smoke.visible=false;for(const m of chips)m.visible=false}
 return {show,update,reset}
}
