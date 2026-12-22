import * as T from 'three'
const {cos,sin,PI,max,min,atan2}=Math
const {smoothstep:ease,lerp:mix}=T.MathUtils
const V=T.Vector3, down=new V(0,-1,0), up=new V(0,1,0)

// One continuous hand-lettered monogram, a looped capital, the small
// counters and the returning underline. Coordinates in hundredths of the face.
const lettering=[
 [6,59],
 [8,45,34,13,28,33], [25,46,13,77,13,71],
 [14,62,47,10,40,33], [34,52,24,71,29,60],
 [48,24,66,8,54,30], [38,62,37,72,56,47],
 [63,37,53,35,48,52], [43,67,58,51,61,40],
 [51,63,64,55,72,32], [83,0,49,65,68,51],
 [75,46,79,31,76,43], [71,59,80,40,83,36],
 [88,31,72,58,94,40], [99,36,90,54,68,59],
 [49,63,6,74,19,78], [32,83,59,58,88,66]
]
function track(pass,shape){
 const curve=new T.CurvePath()
 const point=(x,y)=>{
   x=x/100-.5;y=y/100-.5
   const angle=[0,.41,-.56,1.31][pass]
   const u=cos(angle)*x-sin(angle)*y
   const v=sin(angle)*x+cos(angle)*y+[0,-.17,.16,0][pass]
   if(shape==='triangle')return new T.Vector2(.5+u*.64,.30+v*.54)
   return new T.Vector2(.5+u,.5+v)
 }
 if(pass>=4){
   // A broad, overlapping zigzag rolls over the remaining paper. The
   // centre of the nib stays on the enamel, even at the edges of a disc.
   const sweep=[]
   for(let j=0;j<=6;j++){
     const y=.035+j*.155
     const r=shape==='circle'?Math.sqrt(.25-(y-.5)**2):shape==='triangle'?.5*(1-y):.49
     const d=(j%2?1:-1)*r
     sweep.push(new T.Vector2(.5-d,y),new T.Vector2(.5+d,y))
   }
   for(let j=1;j<sweep.length;j++)curve.add(new T.LineCurve(sweep[j-1],sweep[j]))
 }else{
   let start=point(...lettering[0])
   for(const [a,b,c,d,e,f] of lettering.slice(1)){
     const end=point(e,f)
     curve.add(new T.CubicBezierCurve(start,point(a,b),point(c,d),end))
     start=end
   }
 }
 const samples=curve.getPoints(20)
 // Snap overhangs to the edge of shaped plates. Advance by distance,
 // so long flourishes don't teleport between tight loops.
 for(const pt of samples){
   pt.y=T.MathUtils.clamp(pt.y,.01,.99)
   const r=shape==='circle'?Math.sqrt(.25-(pt.y-.5)**2):shape==='triangle'?.5*(1-pt.y):.49
   pt.x=T.MathUtils.clamp(pt.x,.5-r,.5+r)
 }
 const line=new T.CurvePath()
 for(let i=1;i<samples.length;i++)if(!samples[i].equals(samples[i-1]))
   line.add(new T.LineCurve(samples[i-1],samples[i]))
 return line.getSpacedPoints(336)
}

function face(b,p){
 let yaw=b.normal?atan2(b.normal.x,b.normal.z):b.faceYaw||0
 let y=b.signY??b.h-.32,w=b.inkWidth||.624,h=b.inkHeight||w,shape=b.signShape||'square'
 const side=sin(yaw)*(p.x-b.x)+cos(yaw)*(p.z-b.z)>=0?1:-1
 let front=.064,back=.012
 if(b.normal||b.inkWidth){front=(b.inkOffset||0)+.005;back=-front}
 if(b.stockProp&&b.h===1.88){
   yaw=PI/2;y=1.37;w=1.2;h=.86;front=.066;back=-front
 }else if(b.stockProp){
   // The compiled plates are material batches. Measure their actual
   // transverse span, not the narrow collision box for the mounting pole.
   let lo=Infinity,hi=-Infinity
   for(const {src} of b.parts)for(let i=0;i<src.length;i+=3){
     const x=(src[i]-b.x)*cos(yaw)-(src[i+2]-b.z)*sin(yaw)
     lo=min(lo,x);hi=max(hi,x)
   }
   w=h=hi-lo;y=b.h-h/2
   // The cycle pictogram, too, sits on a square plate.
   front=b.parts.length===2?.032:w<.8?.054:.060;back=-.026
 }else if(shape==='triangle'){
   w=side>0?.724:.68;h=side>0?.635:.60
   if(side<0)y-=.01
   back=.048
 }else if(shape==='circle'){back=.045;if(side<0)w=h=.636}
 else if(b.doubleSided)back=-.004
 else if(side<0&&!b.normal&&!b.inkWidth)w=h=.61
 if(side<0)yaw+=PI
 const pitch=-Math.asin(T.MathUtils.clamp((b.normal?.y||0)*side,-1,1))
 const normal=new V(sin(yaw)*cos(pitch),-sin(pitch),cos(yaw)*cos(pitch))
 const center=new V(b.x,y,b.z).addScaledVector(normal,side>0?front:-back)
 const right=new V(cos(yaw),0,-sin(yaw))
 return {w,h,shape,center,yaw,pitch,side,normal,right,vertical:new V().crossVectors(normal,right)}
}
function sheet(scene,f){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=256
 const ctx=canvas.getContext('2d')
 ctx.scale(256,256);ctx.beginPath()
 if(f.shape==='circle')ctx.arc(.5,.5,.5,0,2*PI)
 else if(f.shape==='triangle'){ctx.moveTo(0,0);ctx.lineTo(1,0);ctx.lineTo(.5,1);ctx.closePath()}
 else ctx.roundRect(0,0,1,1,.025)
 ctx.clip()
 ctx.strokeStyle='#08070a';ctx.lineCap=ctx.lineJoin='round'
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=T.LinearFilter
 const mesh=new T.Mesh(new T.PlaneGeometry(f.w,f.h),new T.MeshBasicMaterial({
   map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
 }))
 mesh.name='Marker ink'
 mesh.renderOrder=3;mesh.position.copy(f.center);mesh.rotation.set(f.pitch,f.yaw,0,'YXZ')
 scene.add(mesh)
 return {mesh,ctx,map,count:0}
}

// One transparent, reusable decal per approached face. A failed approach
// never consumes a pass. A cancelled gesture leaves only its actual lines.
export function inkSurface(scene,b){
 const sides=new Map()
 return {
   stroke(p){
     const f=face(b,p)
     let layer=sides.get(f.side)
     if(!layer){layer=sheet(scene,f);b.attach?.attach(layer.mesh);sides.set(f.side,layer)}
     const pass=min(4,layer.count),path=track(pass,f.shape)
     let i=0
     f.write=t=>{
       const end=Math.round(t*(path.length-1))
       if(end>i){
         const {ctx,map}=layer
         const width=[.034,.052,.082,.117,.238][pass]
         while(i<end){
           const a=path[i],c=path[++i]
           ctx.lineWidth=width*(pass===4?1:.7+.23*sin(i*.112)+.3*max(0,(c.y-a.y)*75))
           ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(c.x,c.y);ctx.stroke()
         }
         if(i===path.length-1)layer.count=min(4,pass+1)
         map.needsUpdate=true
       }
       const pt=path[i]
       return f.center.clone().addScaledVector(f.right,(pt.x-.5)*f.w).addScaledVector(f.vertical,(.5-pt.y)*f.h)
     }
     return f
   },
   update(){for(const {mesh} of sides.values())mesh.visible=!b.broken},
   reset(){
     for(const {mesh,map} of sides.values()){
       mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();map.dispose()
     }
     sides.clear();delete b.tag
   }
 }
}

function bendArm({arm,elbow,s},v,weight){
 const upper=-elbow.position.y,palm=.312
 const d=T.MathUtils.clamp(v.length(),.025,upper+palm-.002)
 v.normalize()
 const along=(upper*upper-palm*palm+d*d)/(2*d)
 const bend=new V(s*.55,-1,-.12)
 bend.addScaledVector(v,-bend.dot(v)).setLength(Math.sqrt(max(0,upper*upper-along*along))).addScaledVector(v,along)
 const end=v.multiplyScalar(d).sub(bend).normalize()
 const qa=new T.Quaternion().setFromUnitVectors(down,bend.normalize())
 const qb=new T.Quaternion().setFromUnitVectors(down,end.applyQuaternion(qa.clone().invert()))
 arm.quaternion.slerp(qa,weight);elbow.quaternion.slerp(qb,weight)
 return qa.multiply(qb)
}

// Solve the writing arm in trunk space, including the player's nonuniform
// body scale. The positive end of the marker lands exactly on the ink sample.
function reach(p,hand,marker,target,weight){
 const {arm,elbow}=hand
 const nib=p.trunk.worldToLocal(target.clone())
 const v=nib.clone().sub(arm.position)
 const upper=-elbow.position.y,palm=.312,pen=.125
 const direction=v.clone().normalize().lerp(new V(0,.15,1),.29).normalize()
 v.addScaledVector(direction,-pen)
 if(v.length()>upper+palm-.002){
   const delta=v.clone().sub(v.setLength(upper+palm-.002))
   const shift=p.trunk.localToWorld(delta).sub(p.trunk.getWorldPosition(new V()))
   p.g.position.addScaledVector(shift,weight)
 }
 direction.applyQuaternion(bendArm(hand,v,weight).invert())
 marker.quaternion.setFromUnitVectors(up,direction)
 marker.position.set(0,-palm,0).addScaledVector(direction,pen-.1025)
}

// Called after the base pose. The non-writing hand braces the player on
// high posts. The opening and closing beats take the pen to and from the face.
export function inkPose(ink,p,hand,marker,t){
 const {normal,right,center,yaw}=ink
 const weight=ease(t,0,.24)*(1-ease(t,.83,1))
 const point=ink.write(T.MathUtils.clamp((t-.24)/.59,0,1))
 const offset=point.clone().sub(center),across=offset.dot(right)
 const height=center.y-(p.level||0)
 const lift=max(0,height-1.57)
 const crouch=ease(1.23-height,0,.73)*weight
 const climb=min(1,lift*2)*weight
 const angle=yaw+PI-p.angle
 p.g.rotation.y=p.angle+weight*atan2(sin(angle),cos(angle))
 const stance=center.clone().addScaledVector(normal,.47).addScaledVector(right,-.142+.24*across)
 const base=p.g.position.y
 stance.y=base+lift
 p.g.position.lerp(stance,weight)
 p.trunk.rotation.y+=weight*(-.13-.56*across)
 p.body.position.y-=.53*crouch
 p.trunk.rotation.x+=weight*(.11-.22*offset.y)+.22*crouch
 p.trunk.rotation.z+=weight*.32*across
 if(p.head){p.head.rotation.x-=weight*(.07+.64*offset.y);p.head.rotation.y-=weight*.59*across}
 marker.visible=weight>.05
 reach(p,hand,marker,point,weight)
 for(const l of p.limbs){
   const beat=l.s*sin(t*PI*12)*(1-weight)
   l.hip.rotation.x-=climb*(.72+beat+.24*l.s)+(1.05+.43*l.s)*crouch
   l.knee.rotation.x+=climb*(1.12+.55*beat)+2.05*crouch
   if(l!==hand&&climb>0){
     const grip=center.clone().addScaledVector(right,-ink.w*.27)
       .addScaledVector(ink.vertical,-.14+.16*beat).addScaledVector(normal,.025)
     bendArm(l,p.trunk.worldToLocal(grip).sub(l.arm.position),climb)
   }
 }
 return p.g.position.y-base
}
