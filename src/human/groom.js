// SPDX-License-Identifier: MIT
// Sculpted hairline with directional locks. Distances are local metres.
// Sweep the locks from roots inside the scalp. Share the original hull
// parameters with a small distant silhouette and keep everything in one draw.
import {BufferGeometry,Float32BufferAttribute,Color} from 'three'
const {cos,sin,abs,max,min,PI}=Math, tau=2*PI
const cache=new Map()
let scalpProfile
const edge=(x,l,h)=>{const u=max(0,min(1,(x-l)/(h-l)));return u*u*(3-2*u)}
function comb(id,shade,highlight,skull,short,skin){
 let seed=51239+id
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const hair=new Color(id===5?0x382a23:shade),light=new Color(highlight||shade).lerp(new Color(0x937765),.13)
 const v=[],idx=[],tints=[],street=[]
 function strip(segments,sides,sample,step=0,columns=1){
   // Emit the same shell and long locks at street scale. A second index
   // uses the same positions, colours and normals, without tiny flyaways.
   const base=v.length/3,span=sides+1
   if(step)for(let y=0;y<segments;y+=step)for(let x=0;x<sides;x+=columns){
     const a=base+y*span+x,b=a+min(columns,sides-x),dy=min(step,segments-y)*span
     street.push(a,a+dy,b,b,a+dy,b+dy)
   }
   for(let j=0;j<=segments;j++)for(let k=0;k<=sides;k++){
     const [x,y,z,tint]=sample(j/segments,k/sides)
     const h=v.length/3,prev=h-sides-1
     if(j&&k)idx.push(prev-1,h-1,prev,prev,h-1,h)
     v.push(x,y,z);tints.push(...tint.toArray())
   }
 }
 // Keep different partings readable at street distance. Shape the existing
 // ribbons and cap together so there is no extra geometry at a distance.
 const high=id===10||id===13
 const fringe=id===8
 const sweep=id===4||id===11||id===6
 const crop=id===5||id===1||id===10,coil=id===0||id===3||id===9||id===14
 const flow=id===2||id===15,tied=id===6||id===8||id===11
 const cut=id===0?.008:crop?.006:coil?.010:fringe?.012:sweep?.013:.01
 const part=id===10||id===2||id===11?1:-1
 const wave=id*.57
 // Interpolate the same skull sections as the face. The nape and temples
 // sit against the head even under a close crop or a swept parting.
 const taper=scalpProfile??=Array.from({length:197},(_,y)=>{
   const i=skull.findIndex(row=>row[0]>=y)
   const a=skull[i-1],b=skull[i],h=(y-a[0])/(b[0]-a[0])
   return a.map((v,k)=>(v+(b[k]-v)*h)*.001)
 })
 function scalp(a,t,offset){
   const f=cos(a),front=max(0,f),side=sin(a)
   const temple=edge(f,.19,.59)
   const ear=Math.exp(-((f/.176)**2))
   const root=.008+.047*edge(f,-1,-.06)+.046*ear+.091*temple
    -.006*front**7+.0017*cos(a*7+wave)+.0023*sin(4*a+wave)
    +.0015*front*sin(17*a+wave)
   const recess=high?.014*front+.01*temple:fringe?-front*(.016+.022*side+.003*sin(6*a)):
     sweep?front*(.004+side*part*.017+.002*cos(8*a)):flow?.014*front*side:0
   const templePeak=Math.exp(-(((abs(side)-.664)/.202)**2))
   const breaks=.0022*sin(13*a+wave)+.0014*cos(21*a+wave)+.0017*sin(32*a+wave)
   const line=root+recess+(crop?.004*front:0)+front*(
      (crop?.006:coil?.0045:.002)*templePeak+.57*breaks-.0018*front**7)
   const u=sin(t*PI*.5)
   const y=max(.001,min(.196,line+(.196-line)*u))
   const j=min(195,y*1000|0),r=y*1000-j
   const v=taper[j],b=taper[j+1]
   const w=(v[1]+(b[1]-v[1])*r)*(short?1:.962)
   const c=v[3]+(b[3]-v[3])*r
   const zFace=f>0?2:4
   const z=v[zFace]+(b[zFace]-v[zFace])*r
   const ridges=sin(a*23+4*t+wave)+.41*sin(a*37+t*6)+.52*cos(a*16-3*t)
   const crown=sin(min(1,max(0,t))*PI)
   const parting=Math.exp(-(((side*part+.49)/.1)**2))
   const styled=sweep||id===13?.014*(1+.67*part*side-.88*parting)*front*crown:
     fringe?.006*front*(1+crown)*(.72+.28*sin(9*a)):0
   const silhouette=front*side*side*.012
   const tapering=edge(t,-.024,crop?.24:.103)
   const mass=offset+tapering*(cut+styled+.00082*ridges+.002*crown*sin(6*a+t*8+wave))
   const radius=cos(t*PI*.5)
   return [
     side*(w+radius*mass)+.004*part*u*t,
     y+mass*u,
     c+abs(f)*(z-c)+silhouette*min(1,w/.047)+f*mass*radius-.004*u*t
   ]
 }
 const scalpTint=new Color(skin)
 const n=crop?61:64
 const layers=crop?10:11
 strip(layers,n,(t,j)=>{
   const a=tau*j+.22*t*part
   const step=1/layers
   const h=t===0?0:.029+(t-step)*.971/(1-step)
   const p=scalp(a,h,t===0?-.0027:.0026*(1-h)**4)
   const tint=hair.clone().lerp(light,.045+.05*t)
   tint.multiplyScalar(.72+.43*t+.11*sin(a*27+6*t))
   if(t<.5){
     const taper=max(0,1-.94*max(0,cos(a)))
     const fade=crop?.32:coil?.053:.09
     tint.lerp(scalpTint,((coil?.018:.081)+fade*taper)*Math.pow(1-t/.5,2))
   }
   return [...p,tint]
 },2,3)
 if(coil){
   const loops=id===0?196:104
   for(let i=0;i<loops;i++){
     const rootA=i*2.399963+wave
     const rootV=-.015+.94*(i+.33)/loops
     const radius=(.0025+.0024*rand())*(id===0?1:.76)
     const spin=rand()*6.28,turn=(rand()>.42?1:-1)*(.73+.65*rand())*tau
     const tone=hair.clone().lerp(light,.035+.104*rand()).multiplyScalar(.69+.72*rand())
     const crest=.003+.0081*rand()
     strip(id===0?7:6,2,(t,j)=>{
       const phi=spin+turn*t
       const width=(j-.5)*(.0027+.004*sin(PI*t))*(1-t*t)
       const a=rootA+(.006*t+radius*sin(phi)+width*cos(phi))/.074/max(.33,1-rootV)
       const y=rootV+(radius*cos(phi)-width*sin(phi))/.128+.027*t
       const p=scalp(a,min(.997,y),-.001+crest*sin(PI*t)**.79+(j===.5?.001:0))
       return [...p,tone.clone().multiplyScalar((j===.5?1.21:.73)*(.75+.46*t))]
     })
   }
 }else{
   const count=crop?78:104
   for(let i=0;i<count;i++){
     const a=tau*i/count+.035*rand(),width=(.024+.04*rand())*(crop?.7:1)
     const base=crop?.046+.25*rand():.11*rand()-.007
     const length=crop?.39+.298*rand():.48+.51*rand()
     const tint=hair.clone().lerp(light,rand()*(crop?.065:.38)).multiplyScalar(.7+rand()*.63)
     strip(crop?3:7,2,(t,j)=>{
       const w=2*(j-.5)
       const yaw=a+(crop?.36:sweep?.965:fringe?.78:.58)*part*sin(t*PI*.72)*length+.017*sin(11*t+a*2)
       const level=min(.993,base+length*t)
       const p=scalp(yaw+width*w*(.15+.85*sin(PI*t)**.5),level,
         (crop?.0008:.004)*sin(t*PI)**.65+(1-w*w)*(crop?.0007:.0017)-.0001)
       return [...p,tint.clone().multiplyScalar(1-.24*abs(w)+.17*cos(17*t+a))]
     })
   }
 }
 // Tapered flyaways turn the continuous cap into an irregular hairline.
 // Keep the edge dense at the part and short at the sideburns.
 {
   const count=coil||crop?116:98
   for(let i=0;i<count;i++){
     const a=((i+rand())/count-.5)*3.54
     const root=.028+rand()*.078
     const tip=fringe?-.006-.077*rand():-.003-(crop?.028:.039)*rand()
     const length=.012+.067*rand()
     const tint=hair.clone().lerp(light,.04+.21*rand())
     const curve=rand()-.5
     strip(4,1,(t,j)=>{
       const b=a+curve*length*t*3+(j-.5)*(.008+.015*sin(3.14*t))*(1-t)
       const h=root+(tip-root)*t
       const p=scalp(b,h,.0017+.0016*sin(3.14*t))
       return [...p,tint.clone().multiplyScalar(.69+.72*t)]
     })
   }
 }
 if(flow||tied){
   const locks=flow?70:35
   for(let i=0;i<locks;i++){
     const side=i%2?1:-1,k=(i+rand())/locks
     const a=side*(1.24+k*1.83)
     const tipY=flow?-.103+rand()*.067+.027*cos(7*a):id===8?-.17+rand()*.045:.024+.052*rand()
     const root=scalp(a,.55,.002),tint=hair.clone().lerp(light,.06+.32*rand())
     const width=.009+.006*rand(),swing=rand()*5.1
     strip(9,2,(u,j)=>{
       const taper=sin(PI*(.02+.98*u))**.45
       const bend=.005*sin(7*u+swing)
       const loose=id===11
       const x=flow||loose?sin(a)*(.078+(loose?.022:.012)*u+.005*max(0,cos(a))):sin(a)*(.088-.067*u*u)
       const z=flow||loose?cos(a)*.115-.021+.021*(1-k)*u:-.147-(id===8?.04:0)*u
       const w=(2*j-1)*width*taper
       const f=flow||loose?min(1,4*u):u
       const bulge=sin(u*PI)*.012+(j===.5?.003:0)
       return [root[0]+f*(x-root[0])+side*bend*u+cos(a)*w+sin(a)*bulge,
         root[1]+u*(tipY-root[1]),root[2]+f*(z-root[2])-w*sin(a)+cos(a)*bulge+bend*u,
         tint.clone().multiplyScalar((.73+.46*abs(sin(6*u+a)))*(j===.5?1.19:.76))]
     },4,2)
   }
 }
 const g=new BufferGeometry()
 g.userData.street=new Uint16Array(street)
 g.setAttribute('position',new Float32BufferAttribute(v,3))
 g.setAttribute('color',new Float32BufferAttribute(tints,3))
 g.setIndex(idx);g.computeVertexNormals()
 return g
}
export function groom(b,loft,id,hair,shine,age,skull,short,skin){
 const mature=age>.52
 const key=[id,hair,skin,!!short,mature].join(':')
 if(!cache.has(key)){
   const salt=new Color(0x918b84)
   const base=mature?new Color(hair).lerp(salt,id===10||id===13?.43:.13):hair
   const strands=mature?new Color(shine).lerp(salt,.44):shine
   cache.set(key,comb(id,base,strands,skull,short,skin))
 }
 b.geometry(cache.get(key),false)
 b.node.hairIndex=cache.get(key).userData.street
 const long=id===2||id===15
 loft(hair,[[long?-.099:.025,.075,.062,-.058],[.1,.089,.092,-.021],
  [.152,.083,.101,-.008],[.2,.058,.068,-.011],[id===5?.201:.217,0,0,-.013]],
  [0,1,2,3,4],0)
}
