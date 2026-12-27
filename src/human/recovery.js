// SPDX-License-Identifier: MIT
// One retargeter from a live fall to a supported rise and back to the
// current locomotion pose. All construction is in world axes relative to
// the fall origin. There are no frame-rate dependent animation offsets.
import {Vector3,Matrix4,Euler,Quaternion,MathUtils} from 'three'
const {min,max,sin,cos,acos,atan2,PI,abs}=Math
const {smoothstep:fade,clamp,lerp}=MathUtils
const V=()=>new Vector3(),Q=()=>new Quaternion()
const A=V(),B=V(),C=V(),D=V(),E=V(),d=V(),x=V(),y=V(),z=V(),pole=V()
const ankle=V(),wrist=V(),pelvis=V(),base=V(),pivot=V(),axis=V()
const floorAxis=V(),arc=V(),plane=V()
const up=new Vector3(0,1,0),right=new Vector3(1,0,0)
const e=new Euler(),basis=new Matrix4()
const yaw=Q(),inv=Q(),core=Q(),spine=Q(),current=Q(),orient=Q(),joint=Q(),q=Q(),heel=Q()
const rotate=(out,x,y,z)=>out.setFromEuler(e.set(x,y,z,'YXZ'))

function snapshot(p,r){
 // Saved once per encounter. Re-sample the live animation only while
 // blending out, including the player's bike landing or a pursuit.
 if(!r.live){
   const parts=[p.body,p.trunk]
   if(p.head)parts.push(p.head)
   for(const l of p.limbs)parts.push(l.arm,l.elbow,l.hip,l.knee,l.foot)
   r.live=parts.map(node=>({node,pos:V(),q:Q()}))
 }
 for(const v of r.live){
   v.pos.copy(v.node.position)
   v.q.copy(v.node.quaternion)
 }
}
function blocked(r,x,z){
 if(r.hit?.onDeck&&!r.hit.onDeck(x,z,.305))return true
 for(const b of r.walls)if(!b.broken&&!b.covered&&abs(x-b.x)<b.w*.5+.32&&abs(z-b.z)<b.d*.5+.32)return true
 const m=r.hit?.car
 if(!m)return false
 const a=x-m.x,b=z-m.z,c=cos(m.angle),s=sin(m.angle)
 return abs(a*c-b*s)<m.length*.5+.37&&abs(a*s+b*c)<m.width*.5+.37
}

function plan(r,p){
 // Face away from the crown when supine, towards it when prone. When
 // lying on a side, brace with the lower arm before turning onto a knee.
 const supine=r.Z.y>0,sign=supine?-1:1
 const a=atan2(sign*r.Y.x,sign*r.Y.z)
 const heading=r.Y.y>.91?p.angle:a
 const side=abs(r.X.y)>.07?(r.X.y<0?1:-1):r.side
 const at=V(),aim=V()
 if(r.driven){
   // Put weight just ahead of the pelvis where a foot can actually land.
   // Pick a nearby clear side if a kerb, wall or parked chassis is there.
   at.copy(r.hip);at.y=0
   let found=false
   for(const radius of [.23,.39,.61,.85,1.08,1.39,1.62]){
     for(const theta of [0,.62,-.62,1.28,-1.28,1.8,-1.8,2.52,-2.52,PI]){
       const h=heading+side*theta
       aim.copy(r.hip);aim.y=0
       aim.x+=radius*sin(h);aim.z+=radius*cos(h)
       if(!blocked(r,aim.x+r.ox,aim.z+r.oz)){found=true;break}
     }
     if(found)break
   }
   if(!found)aim.copy(at)
 }else aim.set(0,0,0)
 const turn=atan2(sin(heading-p.angle),cos(heading-p.angle))
 return {heading,supine,side,at,aim,turn,original:p.angle}
}

// Signed two-link IK. A shoulder and a hip are ball joints, a knee and
// elbow can only flex about their own X axis, in opposite directions.
// Use the actual, non-uniformly scaled bone hierarchy to compute reach.
function chain(root,upper,lower,end,polePoint,sc,trunk,leg,limb,floor,dt,remember=true){
 const a=-lower.position.y,b=leg?-limb.j.foot.position.y:.314
 d.subVectors(end,root).applyQuaternion(inv).divide(sc)
 pole.subVectors(polePoint,root).applyQuaternion(inv).divide(sc)
 if(trunk){
   q.copy(trunk.quaternion).invert()
   d.applyQuaternion(q)
   pole.applyQuaternion(q)
 }
 const span=d.length()
 const length=clamp(span,leg?.294:.163,a+b-.00046)
 if(span<.001)d.set(0,-1,0)
 else d.multiplyScalar(1/span)
 const angle=acos(clamp((a*a+length*length-b*b)/(2*a*length),-1,1))
 const flex=acos(clamp((length*length-a*a-b*b)/(2*a*b),-1,1))
 y.copy(d).negate()
 pole.addScaledVector(y,-pole.dot(y))
 if(!leg)pole.negate()
 const previous=leg?limb.kneePole:limb.elbowPole
 if(pole.lengthSq()<.00009){
   if(previous)pole.copy(previous)
   else pole.set(.17*limb.s,0,1)
 }
 pole.normalize()
 // A nearly straight chain has no reliable pole. Parallel transport
 // the preceding normal into its new plane, avoiding a sudden 180° roll.
 if(previous){
   arc.copy(previous).addScaledVector(y,-previous.dot(y))
   if(arc.lengthSq()>.0001){
     arc.normalize()
     axis.crossVectors(arc,pole)
     const change=atan2(axis.dot(y),arc.dot(pole))
     const speed=leg?10:13
     const limit=dt*speed*(flex<.34?.85:1.04)
     pole.copy(arc).applyAxisAngle(y,clamp(change,-limit,limit))
   }
 }
 // Rotate in the available hinge plane before allowing a knee or elbow
 // to go through the deck. This doesn't move the pelvis or either hand.
 floorAxis.copy(up).applyQuaternion(inv).multiply(sc)
 if(trunk)floorAxis.applyQuaternion(q)
 const midY=root.y-a*cos(angle)*y.dot(floorAxis)
 plane.copy(floorAxis).addScaledVector(y,-floorAxis.dot(y))
 const normal=plane.length()
 if(normal>1e-4){
   plane.multiplyScalar((leg?1:-1)/normal)
   const need=clamp((floor+(leg?.062:.052)-midY)/(a*sin(angle)*normal),-1,1)
   const dot=plane.dot(pole)
   if(dot<need){
     pole.addScaledVector(plane,-dot)
     if(pole.lengthSq()<1e-8)pole.crossVectors(y,plane).multiplyScalar(limb.s)
     pole.setLength(Math.sqrt(max(0,1-need*need))).addScaledVector(plane,need)
   }
 }
 x.crossVectors(y,pole).normalize()
 if(x.lengthSq()<.1)x.crossVectors(y,abs(y.x)<.8?right:up).normalize()
 z.crossVectors(x,y).normalize()
 if(remember){
   if(previous)previous.copy(z)
   else if(leg)limb.kneePole=z.clone()
   else limb.elbowPole=z.clone()
 }
 orient.setFromRotationMatrix(basis.makeBasis(x,y,z))
 upper.quaternion.copy(orient).multiply(joint.setFromAxisAngle(right,leg?-angle:angle))
 lower.quaternion.setFromAxisAngle(right,leg?flex:-flex)
}
function offset(target,sx,sy,sz){
 return target.set(sx,sy,sz).applyQuaternion(yaw).add(base)
}
function transform(target,start,delta,sc,parent=null){
 target.copy(delta)
 if(parent)target.applyQuaternion(parent.quaternion)
 return target.multiply(sc).applyQuaternion(core).add(start)
}

function rise(p,r,t){
 const {supine,side,aim,at,heading,turn,original}=r.plan
 const roll=sin(PI*fade(t,0,.54)),sit=fade(t,.05,.43),squat=fade(t,.32,.66),finish=fade(t,.57,.99)
 const stand=fade(t,.43,.98),early=fade(t,0,.32)
 const h=p.body.scale.y
 yaw.setFromAxisAngle(up,heading)
 base.copy(aim);base.y=(p.level||0)-r.oy
 if(r.driven){
   A.lerpVectors(at,aim,fade(t,.12,.765))
   p.x=r.ox+A.x;p.z=r.oz+A.z
   p.g.position.set(p.x,p.level||0,p.z)
 }
 if(!p.festival&&!p.angry){
   // Rebase the incoming idle pose gradually. Never drag a lying body
   // back to a pre-impact heading while its feet are planted.
   p.angle=original+turn*fade(t,0,.67);p.g.rotation.y=p.angle
 }
 const settle=fade(t,.09,.63)
 const reach=1-stand
 offset(A,side*(.065*roll-.059*sin(PI*squat)),0,-.156*reach)
 const py=lerp(r.hip.y,base.y+.193*h,early)+h*(.148*sit+.149*squat+.42*stand)
 pelvis.lerp(A,settle);pelvis.y=py
 // A back landing coils onto the side and sits before a crouch. A
 // face-down landing posts the hands and brings the free knee through.
 const rollTilt=.46*side*roll
 const lean=supine?-.79+1.6*fade(t,.19,.53):1.24-.43*fade(t,.22,.52)
 const bend=lean*(1-finish)
 core.slerp(q.copy(yaw).multiply(rotate(joint,bend*.58,side*.12*roll,rollTilt*.5)),fade(t,0,.43))
 spine.slerp(q.copy(yaw).multiply(rotate(joint,bend,side*.20*roll,rollTilt)),fade(t,0,.34))
}
// A folded shin still occupies space. When the heel draws in close to
// the hip, pass it around the outside instead of through the thigh.
function foldClear(target,root,radius,sign){
 const delta=D.subVectors(target,root),span=delta.length()
 if(span>=radius)return
 const side=E.set(sign,0,0).applyQuaternion(yaw)
 // When the fallen limb starts across the body, guide the folded limb
 // around it. Never reflect a crossed wrist to the other side in one tick.
 const influence=fade(radius-span,0,radius*.7)
 const bias=delta.dot(side)<0?.41:1
 delta.addScaledVector(side,influence*bias*radius)
 if(delta.lengthSq()<.0001)delta.copy(side)
 target.copy(root).add(delta.setLength(radius))
}
function legPose(l,r,p,t,sc){
 const {j,s}=l
 const plan=r.plan
 const lead=s!==plan?.side
 const rear=plan&&!plan.supine&&!lead
 const fold=fade(t,.05,lead?.354:.49)
 const plant=rear?fade(t,.53,.78):fold
 transform(pivot,pelvis,C.copy(j.hip.position).sub(p.trunk.position),sc)
 // Preserve the actual landing until the leg is drawn in. One heel
 // stays put as the other knee comes through from behind the chest.
 ankle.copy(l.ankle)
 if(t){
   const h=base.y+.076*sc.y
   const gap=rear?.18*(1-plant):0
   offset(A,s*.149,h-base.y+gap,lead?.125:-.098-.414*(rear?1-plant:0))
   ankle.lerp(A,fold)
   ankle.addScaledVector(B.set(s,0,0).applyQuaternion(yaw),(lead&&!plan.supine?.232:.128)*sin(PI*fold))
   if(rear)ankle.y+=sin(PI*plant)*.078
 }
 const ground=lerp(l.ankle.floor,t?base.y:0,fold)
 ankle.y=max(ground+.075*sc.y,ankle.y)
 // Aim knees with the pelvis while keeping the twisting plane from
 // the physical knee, even on a side landing.
 A.copy(l.knee)
 B.set(.32*s,.05,1).applyQuaternion(core).add(pivot)
 if(t)B.lerp(C.set(s*.37,.026,1).applyQuaternion(yaw).add(pivot),fade(t,0,.37))
 A.lerp(B,.106+.894*fade(t,0,.345))
 for(let i=0;i<3;i++){
   if(t)foldClear(ankle,pivot,.314*sc.y*fade(t,0,.12),s)
   chain(pivot,j.hip,j.knee,ankle,A,sc,null,true,l,ground,r.dt,false)
   current.copy(core).multiply(j.hip.quaternion).multiply(j.knee.quaternion)
   // Settle the ankle only after the load-bearing leg is planted.
   rotate(heel,-.06-.22*sin(j.knee.rotation.x),s*.094,s*.028)
   if(t){
     // Interpolate the planted shoe in world space. A recovering shin
     // can cross the quaternion seam as it sweeps forward past the hip.
     if(!l.restFoot)l.restFoot=current.clone().multiply(heel)
     q.copy(yaw).multiply(rotate(joint,rear?.85*(1-plant):0,s*.081,0))
     heel.copy(l.restFoot).slerp(q,fold).premultiply(current.invert())
   }
   j.foot.quaternion.copy(heel)
   // Test both ends of the actual scaled shoe, including anisotropic
   // scaling of the hip. Correct the IK target and solve again if needed.
   let height=Infinity
   for(const tip of [.138,-.066]){
     D.set(0,-.052,tip).applyQuaternion(heel).add(j.foot.position)
       .applyQuaternion(j.knee.quaternion).add(j.knee.position).multiply(j.hip.scale)
       .applyQuaternion(j.hip.quaternion).multiply(sc).applyQuaternion(core)
     height=min(height,pivot.y+D.y)
   }
   if(i===2||height>=ground+.015){
     if(!l.kneePole)l.kneePole=V()
     l.kneePole.copy(z)
     break
   }
   ankle.y+=min(.13,ground+.018-height)
 }
}
function armPose(l,r,p,t,sc){
 const {j,s}=l
 transform(pivot,pelvis,j.arm.position,sc,p.trunk)
 wrist.copy(l.hand)
 A.copy(l.elbow)
 if(t){
   const {side,supine}=r.plan
   const post=s===side
   const brace=fade(t,.009,post?.27:.375)
   const open=fade(t,post?.388:.28,post?.717:.618)
   const drop=fade(t,.57,.97)
   // Bear weight on the lower palm, then let the arms counterbalance
   // the hips. Keep the palm over a fixed patch of the actual floor.
   offset(B,s*.349,.061,supine?(post?-.351:.11):.362)
   if(!post&&supine)B.y+=.21
   C.set(s*.093,-.382-.205*drop,.348-.298*drop).applyQuaternion(yaw).add(pivot)
   B.lerp(C,open)
   wrist.lerp(B,brace)
   if(!post)wrist.y+=sin(PI*brace)*.067
   B.set(s*(.55-.42*drop),-.43,-.33).applyQuaternion(yaw).add(pivot)
   A.lerp(B,brace)
 }
 wrist.y=max(wrist.y,.05+lerp(l.hand.floor,t?base.y:0,fade(t,0,.34)))
 if(t)foldClear(wrist,pivot,.181*sc.y*fade(t,0,.12),s)
 chain(pivot,j.arm,j.elbow,wrist,A,sc,p.trunk,false,l,l.hand.floor,r.dt)
}

export function renderFall(p,r,t){
 const {body,trunk}=p,sc=body.scale
 const blend=fade(t,.815,1)
 if(blend)snapshot(p,r)
 pelvis.copy(r.hip)
 spine.setFromRotationMatrix(basis.makeBasis(r.X,r.Y,r.Z)).normalize()
 core.setFromRotationMatrix(basis.makeBasis(r.H,r.Y,D.crossVectors(r.H,r.Y))).normalize()
 if(t>0){
   if(!r.plan)r.plan=plan(r,p)
   rise(p,r,t)
 }
 inv.copy(core).invert()
 trunk.quaternion.copy(inv).multiply(spine)
 trunk.position.x=trunk.position.z=0
 const floor=(p.level||0)-r.oy
 // Lift only for actual trunk/head contact. Limb reach is solved
 // independently and cannot lever the torso off the ground.
 const head=D.set(0,.666,.022).applyQuaternion(trunk.quaternion).multiply(sc).applyQuaternion(core).y
 const ribs=E.set(0,.414,0).applyQuaternion(trunk.quaternion).multiply(sc).applyQuaternion(core).y
 pelvis.y=max(pelvis.y,floor+.116,floor+.112-head,floor+.136-ribs)
 if(p.head){
   D.subVectors(r.head,r.chest).applyQuaternion(q.copy(spine).invert()).normalize()
   p.head.rotation.set(clamp(atan2(D.z,D.y)-.10,-.44,.65),r.side*.13,clamp(-D.x,-.42,.42))
   if(t){
     const nod=sin(PI*fade(t,0,.69))
     p.head.quaternion.slerp(rotate(q,(r.plan.supine?.38:-.39)*nod,.19*r.plan.side*nod,0),fade(t,0,.24))
   }
 }
 for(const l of r.limbs){
   legPose(l,r,p,t,sc)
   armPose(l,r,p,t,sc)
 }
 q.setFromAxisAngle(up,-p.angle)
 body.quaternion.multiplyQuaternions(q,core)
 body.position.copy(pelvis).add(A.set(r.ox-p.x,-floor,r.oz-p.z))
   .sub(B.set(0,trunk.position.y*sc.y,0).applyQuaternion(core)).applyQuaternion(q)
 if(blend){
   for(const v of r.live){
     v.node.position.lerp(v.pos,blend)
     v.node.quaternion.slerp(v.q,blend)
   }
 }
 if(t&&p.expression)p.expression.lid.value*=1-fade(t,.04,.32)
 p.nwPose=true
}
