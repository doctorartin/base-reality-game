import * as T from 'three'
import {solveLeg} from '../pedestrian-study.js'
const {cos,sin,PI,min,max,sqrt,abs,hypot}=Math
const tau=2*PI,smooth=T.MathUtils.smoothstep,blend=(a,b,k)=>a+(b-a)*k
// One small indexed mesh is merged into the existing bone. Tilted and
// tapered locks vary in section along the curve instead of identical rings.
export function curls(b){
 const v=[],color=[],idx=[]
 const vec=(x,y,z)=>new T.Vector3(x,y,z),up=vec(0,1,0)
 const baseColor=new T.Color(0x393840),glint=new T.Color(0x5b575a)
 for(let i=0;i<111;i++){
   const a=2.39996323*i+.04*sin(i*1.275)
   const r=i<79?sqrt((i+.5)/79):.96+.057*cos(i*7.42)
   const front=max(0,cos(a)),q=.45+.55*cos(a*3.8)
   const center=vec(.084*r*sin(a),.219-.046*r*r-.016*front*r+.006*sin(a*13)+.004*sin(7*i),.101*r*cos(a)-.003)
   const outward=vec(sin(a)*r,1-r*.83,cos(a)*r).normalize()
   const u=vec(cos(a),0,-sin(a)),v0=outward.clone().cross(u).normalize()
   const phase=3.1*sin(i*7),sign=cos(i*13.9)>.12?1:-1,radius=.010+.0025*sin(7*i)
   const n=7,m=3
   const positions=[]
   for(let j=0;j<=n;j++){
     const t=j/n,beta=phase+sign*5.72*t
     const rad=radius*(1-.46*t*t)
     const p=center.clone().addScaledVector(u,rad*cos(beta)+.007*t)
       .addScaledVector(v0,rad*sin(beta)*(.81+.24*q))
       .addScaledVector(outward,-.009+.016*sin(t*PI)+.004*t)
     if(i>=79)p.y-=.017*(1-t)*(.66+front*.37)
     positions.push(p)
   }
   for(let j=0;j<=n;j++){
     const p=positions[j]
     const dir=positions[min(n,j+1)].clone().sub(positions[max(0,j-1)]).normalize()
     const tangent=dir.clone().cross(Math.abs(dir.dot(outward))>.97?up:outward).normalize()
     const perp=tangent.clone().cross(dir).normalize()
     const width=.0056*(.68+.21*cos(i*5)+.46*sin(j*PI/n))*(1-.53*(j/n)**3)
     for(let k=0;k<m;k++){
        const a=tau*k/m
        const norm=perp.clone().multiplyScalar(cos(a)).addScaledVector(tangent,sin(a))
        const x=p.clone().addScaledVector(norm,width)
        const light=.65+.26*sin(i*.88)+.89*max(0,norm.y)+.13*norm.x
        const tint=baseColor.clone().lerp(glint,.43*max(0,norm.y)).multiplyScalar(light)
        v.push(x.x,x.y,x.z);color.push(...tint.toArray())
        if(j){const h=v.length/3-1,q=h-k+(k+1)%m;idx.push(h-m,q-m,h,q-m,q,h)}
     }
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
 geo.setIndex(idx);geo.computeVertexNormals()
 b.geometry(geo,false)
}
export function collar({loft,line,ribbon},torso){
 const dark=0x18272e,middle=0x31535a,seam=0x507176,zip=0x99a6a4
 // Shoulder yoke over the original garment with a raised, lined collar.
 loft(middle,[[.328,.182,.128,-.012],[.378,.213,.147,-.008],[.443,.208,.145,-.014],[.485,.159,.131,-.016],[.495,.122,.127,-.013],[.529,.111,.117,-.015],[.556,.088,.097,-.011],[.553,.078,.084,-.014,0,dark],[.517,.061,.071,.001,0,dark]],
   [0,2,4,6,8],32,(p,a,i,tone)=>{
      const front=max(0,cos(a)),cut=front**7,s=sin(a)
      if(i<4)p[1]+=.011*sin(2*a+.17)-.046*s*s*(1-i*.20)
      if(i>=2)p[1]-=cut*(i>=5?.085:.037)
      if(i>=4)p[2]+=.01*sin(4*a+i)-.009*(i-4)*cut
      tone.multiplyScalar((.89+.09*cos(a*3.2+i*.74)+.05*cos(a*11))*(i===0||i===4?.57:i===6?1.38:1))
   })
 // Black ribbed shirt nestled in the collar, separate rolled edge.
 loft(0x1d212b,[[.424,.087,.113,.013],[.486,.104,.119,.022],[.526,.088,.104,.016],[.536,.074,.084,.013],[.511,.056,.073,.011]],
     [0,2,4],24,(p,a,i,tone)=>{p[1]-=.024*max(0,cos(a));tone.multiplyScalar((i===3?1.84:.99)+.25*sin(18*a))})
 const path=[[0,-.074,.18],[0,-.02,.16],[0,.077,.131],[0,.134,.13],[0,.18,.145],[0,.29,.151],[0,.34,.15],[0,.397,.157],[0,.425,.15]]
 line(dark,path,.0081)
 line(0x5a6869,path.map(([,y,z])=>[.001,y,z+.0065]),.0024)
 torso.band(zip,.002,.412,.162,.015,.022,.005,.12)
 torso.band(0x252928,.006,.385,.169,.01,.036,.004,.19)
 torso.band(0x96836a,.008,.365,.168,.011,.01,.005,.19)
 for(const s of [-1,1]){
    const mirror=arr=>arr.map(([x,...rest])=>[x*s,...rest])
    line(0x678187,mirror([[.008,.427,.155],[.035,.446,.14],[.063,.493,.107],[.088,.528,.046],[.089,.54,-.016],[.058,.551,-.093],[.001,.548,-.114]]),.0025)
    line(0x162528,mirror([[.012,.413,.157],[.043,.442,.14],[.079,.485,.094],[.104,.506,.031]]),.0042)
    // Double-stitched load straps with a lashing point and anodised slider.
    const strap=mirror([[.113,.337,-.193],[.131,.451,-.096],[.137,.485,.012],[.143,.424,.113],[.136,.334,.132],[.136,.242,.128],[.155,.145,.081],[.177,.103,-.012]])
    line(0x21323f,strap,.021)
    line(0x415766,mirror([[.138,.485,.031],[.139,.429,.131],[.134,.334,.153],[.134,.244,.148],[.155,.145,.098]]),.0044)
    for(const k of [-1,1])line(0x0e1e29,mirror([[.141+k*.01,.42,.133],[.136+k*.01,.335,.152],[.136+k*.01,.257,.149]]),.0023)
    torso.band(0x182028,s*.135,.297,.151,.044,.036,.011,s*.027)
    torso.band(0x91968e,s*.135,.305,.158,.037,.007,.006,s*.027)
    torso.band(0x676e6d,s*.135,.288,.157,.041,.005,.009,s*.027)
    line(0x19323b,mirror([[.012,.348,.151],[.055,.351,.143],[.10,.352,.128],[.171,.33,.083]]),.0035)
    line(0x45646b,mirror([[.013,.355,.149],[.055,.358,.142],[.10,.359,.127],[.17,.337,.081]]),.0014)
    // Compression tapes on the pack. Keep the existing tintable fabric.
    line(0x111f2a,mirror([[.131,.086,-.217],[.162,.126,-.17],[.159,.27,-.191],[.125,.36,-.208]]),.006)
    line(0x617382,mirror([[.119,.095,-.272],[.139,.166,-.25],[.137,.245,-.233],[.123,.337,-.229]]),.0028)
    torso.band(0x424e56,s*.114,.18,-.279,.024,.021,.014,-s*.104)
 }
 ribbon(dark,[[.026,.255,.145,.006],[.065,.258,.141,.007],[.106,.266,.121,.005]])
 line(0x72817e,[[.026,.258,.149],[.065,.262,.145],[.106,.27,.125]],.0016)
 torso.band(0xbe9358,.038,.241,.15,.008,.023,.004,-.196)
 // Two short paths break up the large back panel and follow its volume.
 line(0x607382,[[-.093,.336,-.24],[0,.352,-.268],[.091,.336,-.24]],.0022)
 line(0x111d29,[[-.098,.124,-.295],[0,.122,-.314],[.098,.124,-.295]],.0033)
}
export function neck(skin,loft){
 loft(skin,[[.438,.107,.079,-.014],[.487,.086,.07,-.009],[.515,.065,.061,.002],[.536,.055,.057,.006],[.558,.052,.059,.009],[.577,.053,.058,.013],[.604,.057,.059,.014],[.625,.058,.061,.015]],
  [0,1,3,5,7],26,(p,a,i,tone)=>{
    const tendon=Math.exp(-(((abs(sin(a))-.37-.083*i)/.145)**2))*max(0,cos(a))
    p[2]+=.0038*tendon+.0025*max(0,cos(a))**4*max(0,1-abs(i-3)*.65)
    const jawShadow=.92-.41*max(0,cos(a))*smooth(i,2,5)-.12*smooth(i,3,6)
    tone.multiplyScalar(jawShadow*(.90+.235*tendon)*(i<3?.69:1))
  })
}
// Distance-based foot placement. The existing controls own heading, speed and
// world position. Only adjust the rest-of-frame pose while freely walking.
export function stepPlan(distance,side=1,reverse=false){
 const cycle=1.55,contact=.504,half=cycle*contact/2
 const a=((distance/cycle+(side<0?.5:0))%1+1)%1
 const dir=reverse?-1:1
 let ahead=0,lift=0,tilt=0
 if(a<contact){
   ahead=half-cycle*a
   tilt=-.159*(1-smooth(a,0,.115))+.284*smooth(a,contact-.12,contact)
 }else{
   const t=(a-contact)/(1-contact)
   const f=t*t*(3-2*t)
   ahead=-half+2*half*f-cycle*(1-contact)*t*(1-t)*(1-2*t)
   lift=.092*sin(PI*t)**2*(1+.278*cos(PI*t))
   tilt=.284*(1-f)-.159*f+.243*sin(tau*t)*sin(PI*t)
 }
 const pitch=dir*tilt
 const footHeight=.073*cos(pitch)+sin(pitch)*(pitch>0?.161:-.069)
 return {phase:a,ahead:dir*ahead,lift,footHeight,pitch,contact:a<contact}
}
export function travellerPose(p,allowed){
 const w=allowed&&!p.action&&!p.angry&&!p.bump&&!p.heldArcade?
     smooth(p.pace,.07,.29)*(1-smooth(p.pace,.78,.996)):0
 if(!w&&!p.offsetStudy)return
 p.offsetStudy=w
 p.body.position.x=0
 if(!w)return
 const distance=p.stride/3.25,angle=tau*distance/1.55
 const x=sin(angle),z=cos(angle),forward=p.reverse?-1:1
 const scale=p.body.scale.y
 let drop=.022+.053*z*z
 const states=p.limbs.map(l=>stepPlan(distance,l.s,p.reverse))
 for(const f of states){
   const below=sqrt(max(.05,.824**2-f.ahead**2))
   drop=max(drop,(.91-below-f.footHeight)*scale-f.lift)
 }
 p.body.position.y=blend(p.body.position.y,-drop,w)
 p.body.position.x=.018*x*w
 p.body.rotation.z=blend(p.body.rotation.z,-.022*x,w)
 p.trunk.rotation.set(blend(p.trunk.rotation.x,.042+.029*p.pace-.012*cos(angle*2-.5),w),
   blend(p.trunk.rotation.y,.124*z*forward,w),blend(p.trunk.rotation.z,.032*x,w))
 for(const [j,l] of p.limbs.entries()){
   const f=states[j]
   const reach=.91-(drop+f.lift)/scale-f.footHeight
   const leg=solveLeg(f.ahead,reach,f.pitch)
   l.hip.rotation.set(blend(l.hip.rotation.x,leg.hip,w),blend(l.hip.rotation.y,l.s*.024,w),blend(l.hip.rotation.z,-.016*x,w))
   l.knee.rotation.x=blend(l.knee.rotation.x,leg.knee,w)
   if(l.foot)l.foot.rotation.x=blend(l.foot.rotation.x,leg.ankle,w)
   const counter=cos(angle-.165)*l.s*forward,wind=sin(angle-.20)*l.s*forward
   l.arm.rotation.set(blend(l.arm.rotation.x,.14+.392*counter,w),blend(l.arm.rotation.y,-.072*l.s+.048*wind,w),blend(l.arm.rotation.z,l.s*(.165+.034*wind),w))
   l.elbow.rotation.set(blend(l.elbow.rotation.x,-.422+.171*counter-.054*wind,w),blend(l.elbow.rotation.y,-l.s*.042,w),blend(l.elbow.rotation.z,-l.s*.111,w))
 }
}
