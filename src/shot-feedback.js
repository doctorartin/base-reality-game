import * as T from 'three'

// Keep the muzzle trail transient. Only the first-person
// scope has no visible muzzle, so that wisp starts below the sight.
export function shotFeedback(scene){
 const smoke=new T.Mesh(new T.CylinderGeometry(.009,.025,1,7,1,true),
   new T.MeshBasicMaterial({transparent:true,depthWrite:false,color:0xe9f7ff,side:T.DoubleSide}))
 smoke.name='Shot trail'
 smoke.visible=false
 scene.add(smoke)
 const up=new T.Vector3(0,1,0)
 let age=1,life=.52
 function show(eye,end,direction,scope,muzzle,rotary=false){
   const side=direction.clone().cross(up).normalize()
   const start=muzzle||eye.clone().addScaledVector(direction,.22)
     .addScaledVector(side,scope?.008:.09).addScaledVector(side.clone().cross(direction),scope?-.024:-.14)
   const delta=end.clone().sub(start)
   // A compressed shoulder camera can hit scenery before the model tip.
   // Never draw a trail backwards through the avatar.
   life=rotary?.115:.52
   age=delta.dot(direction)>0?0:life
   smoke.material.color.setHex(rotary?0xffdda1:0xe9f7ff)
   smoke.position.lerpVectors(start,end,.5)
   smoke.scale.set(scope?.26:1,delta.length(),scope?.26:1)
   smoke.quaternion.setFromUnitVectors(up,delta.normalize())
 }
 function update(dt,street){
   age+=dt
   smoke.visible=street&&age<life
   if(smoke.visible){
     smoke.position.y+=dt*.065
     smoke.material.opacity=.67*(1-age/life)**2
     smoke.scale.x=smoke.scale.z=smoke.scale.x+dt*.88
   }
 }
 function reset(){age=1;smoke.visible=false}
 return {show,update,reset}
}
