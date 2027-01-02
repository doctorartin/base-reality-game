// Arbetets ära, Möllevångstorget. Original geometry from the city history
// and Malmö Bildarkiv views 25400, 149749 & 235909. Dimensions estimated
// from the steps, seated people and the silhouettes in opposing views.
import {labourBase} from '../creator/public-art.js'
import {from,tint,tau} from '../stockholm/geometry.js'
import {A} from './materials.js'

const {cos,sin,hypot,PI}=Math
const sea=0x62aa9d,shade=0x34635f,verdigris=0x53978a,edge=0x8ac5ad
const mix=(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t)
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
function unit(p){
  const l=hypot(...p)||1
  return p.map(c=>c/l)
}

// A continuous bronze casting, built as indexed rings in the existing
// street material. Sharing the vertices keeps the contours and shadows
// smooth without spending an entire draw call on a limb.
function caster(b,point,detail,flip){
  const buf=b.buffer(-1)
  function loft(rings,n,axis=[0,1,0],color=verdigris){
    const j=buf.p.length/3
    const U=unit(cross(axis,Math.abs(axis[2])<.95?[0,0,1]:[0,1,0]))
    const V=cross(axis,U)
    for(const [r,[x,y,z,w,d=w,fx=1]] of rings.entries()){
      for(let i=0;i<n;i++){
        const t=i*tau/n,u=w*cos(t),v=d*sin(t)
        const pt=point(x+U[0]*u+V[0]*v,y+U[1]*u+V[1]*v,z+U[2]*u+V[2]*v)
        const weather=1.19+.147*sin(pt[0]*23+pt[1]*21)*cos(11*pt[2])+.091*sin(i*13+r*1.74)
        buf.vertex(...pt,tint(color,fx*weather),A.granite,pt[0]*1.52-pt[2]*1.33,pt[1]*1.47)
        if(!r)continue
        const a=j+(r-1)*n+i,c=j+(r-1)*n+(i+1)%n
        if(flip)buf.idx.push(a,a+n,c,c,a+n,c+n)
        else buf.idx.push(a,c,a+n,c,c+n,a+n)
      }
    }
  }
  function oval(p,w,h,d,color=sea){
    loft([[-1,.015],[-.61,.81],[.03,1],[.72,.73],[1,.015]].map(([t,r])=>
      [p[0],p[1]+t*h,p[2],r*w,r*d,.94+t*.15]),7,undefined,color)
  }
  function limb(a,e,ra,rm,re,swelling=.36,color=verdigris){
    const axis=unit(e.map((v,i)=>v-a[i]))
    const bands=detail?[[-.075,.45*ra,.74],[.05,ra,.97],[swelling,rm,1.1],[.87,re,1],[1.047,re*.54,.79]]:
      [[-.04,ra],[.42,rm],[1.03,re]]
    loft(bands.map(([t,r,k])=>[...mix(a,e,t),r,.93*r,k]),detail?8:4,axis,color)
  }
  return {loft,oval,limb}
}

function bearer(b,point,i,near,flip){
  const {loft,limb,oval}=caster(b,point,near,flip)
  // Coordinates relative to each worker's hips, facing the load. Alternate
  // forward knees and braced legs, with the outer arm clear of the core.
  const stride=[.01,-.064,.036,-.041,-.08,-.093][i],bend=[0,.08,-.07,.033,.165,.115][i]
  const hip=1.191+stride,neck=2.168+stride*.28,reach=.302+bend
  const waist=[.044,hip+.307,.011,.207,.165],shoulder=[reach,neck-.153,-.044,.275,.333,1.1]
  const pelvis=[-.015,hip,.036,.248,.218]
  loft(near?[
    [.005,hip-.201,.026,.134,.14,.77],pelvis,[-.023,hip+.128,.017,.25,.203],
    waist,[.151,hip+.527,-.014,.272,.227,1.05],shoulder,
    [reach+.036,neck-.04,-.042,.192,.212],[reach+.076,neck+.069,-.025,.125,.136]
  ]:[pelvis,waist,shoulder,[reach,neck,0,.142,.127]],near?11:6)
  const face=reach+.24
  loft([[face+.06,neck-.081,-.012,.083,.078],[face+.048,neck+.012,0,.152,.138],
    [face,neck+.144,-.01,.183,.155],[face-.031,neck+.279,-.034,.139,.116],
    [face-.059,neck+.318,-.039,.026,.041]],near?10:5,undefined,verdigris)
  if(near){
    oval([face-.028,neck+.186,-.008],.182,.158,.163,shade)
    oval([face-.055,neck+.068,.136],.051,.069,.023)
    oval([face+.186,neck+.021,.052],.057,.043,.032)
    limb([face+.101,neck+.084,.119],[face+.172,neck+.074,.051],.022,.025,.014,.6,edge)
    oval([-.096,hip+.011,.119],.209,.219,.156,verdigris)
    limb([reach-.218,neck-.202,.116],[-.091,hip+.245,.117],.127,.118,.061,.38,sea)
    for(let j=0;j<3;j++)limb([.018+j*.045,hip+.453+j*.089,.159],
      [.221+j*.056,hip+.337+j*.093,.116],.022,.048,.017,.53,verdigris)
  }
  for(const s of [-1,1]){
    const planted=s===1
    const root=[-.015,hip,planted?.124:.047]
    const knee=planted?[-.343+stride,.727,.241]:[.604+stride,.79+bend,.264]
    const heel=planted?[-.788+stride,.112,.35]:[.293+stride,.405+bend*.4,.346]
    limb(root,knee,.158,.195,.126,.36)
    limb(knee,heel,.115,.14,.069,.31,sea)
    const toe=[heel[0]+(planted?.237:.184),heel[1]-(planted?.056:.141),heel[2]+.033]
    limb([heel[0]-.031,heel[1]-.03,heel[2]],toe,.089,.091,.059,.43,shade)
    const arm=[reach-.038,neck-.17,.232*s]
    const elbow=[reach+.151+(planted?.098:.187),neck-.465+.029*s,.346*s]
    const wrist=[reach+.678+.015*s,2.364-.04*s,.161*s-.086]
    limb(arm,elbow,.125,.133,.083,.418)
    limb(elbow,wrist,.092,.113,.061,.27,sea)
    limb(wrist,[wrist[0]-.014,2.552,wrist[2]-.109],.062,.087,.059,.48,sea)
    if(!near)continue
    oval(arm,.154,.168,.129)
    oval(knee,.139,.161,.132)
    oval(elbow,.081,.09,.079,verdigris)
    oval(heel,.085,.088,.076,verdigris)
    if(planted){
      limb([-.097,hip+.065,.141],[-.23,hip-.22,.291],.108,.124,.058,.36,sea)
      limb([-.381,.673,.375],[-.56,.316,.384],.042,.073,.04,.41,verdigris)
      limb([reach-.019,neck-.168,.326],[reach+.252,neck-.481,.413],.064,.086,.041,.42,sea)
      limb([reach+.213,neck-.448,.406],[reach+.68,2.281,.128],.041,.058,.021,.27,verdigris)
    }
    if(planted)for(let j=-1;j<=2;j++){
      const h=wrist[0]+j*.036
      limb([h,2.493,wrist[2]-.031],[h+.025,2.564,wrist[2]-.146],.02,.021,.014,.5,edge)
    }
  }
}

// The slab is a split boulder. The industrial skyline sits in relief
// against a hewn face. It does not stand on top of the stone.
function stone(b,pt,box,near){
  const outline=[[-1,-.68],[-.89,-1],[-.62,-1],[-.25,-1],[.074,-1],[.48,-1],[.81,-1],[1,-.65],
    [.961,.05],[.906,.713],[.735,1],[.423,1],[.074,1],[-.233,1],[-.629,1],[-.824,1],[-1,.714],[-1,.134]]
  const profile=[[4.39,1.65,.786],[4.579,2.058,1.03],[5.006,2.201,1.157],
    [5.648,2.169,1.157],[5.956,1.933,.98],[6.118,1.575,.72]]
  let prev
  for(const [i,[h,w,d]] of profile.entries()){
    const ring=outline.map(([u,v],k)=>{
      const cut=(i===2||i===3)&&Math.abs(v)===1&&Math.abs(u)<.82
      const top=i>=4?.124:.057
      return pt(u*w+.063*sin(14*k+i),h+sin(3.7*k+i)*top-u*.094,
        v*d+(cut?0:.076*sin(k*1.28+i)))
    })
    for(let j=0;j<ring.length;j++){
      const k=(j+1)%ring.length,p=ring[j],q=ring[k]
      if(!i||i===profile.length-1)b.face(i?q:p,i?p:q,pt(0,h+(i?.086:-.036),0),null,i?0x9f948a:0x584941,A.granite)
      if(!i)continue
      const a=prev[k],c=prev[j],tone=tint(0xb59e87,.607+.09*i+.136*sin(j*7+i))
      if(near&&!(i===3&&Math.abs(outline[j][1])===1)){
        const mid=mix(mix(a,c,.45),mix(q,p,.61),.51)
        mid[1]+=.087*cos(4*j+i)
        mid[0]+=.069*cos(31*j+i)
        mid[2]+=.102*sin(31*j+i)
        // Smaller facets at the split stone edges, with intact borders.
        for(const [u,v] of [[a,c],[c,p],[p,q],[q,a]]){
          const m=mix(mix(u,v,.51),mid,.35)
          m[0]+=.027*sin(641*m[2]);m[2]+=.031*cos(603*m[0]);m[1]+=.02*sin(23*j+3*i)
          for(const [start,end] of [[u,v],[v,mid],[mid,u]])
            b.face(start,end,m,null,tint(tone,.96+.15*cos(232*end[0])),A.granite,[0,0,.166,.154])
        }
      }else b.face(a,c,p,q,tone,A.granite,[0,0,.33,.344])
    }
    prev=ring
  }
  for(const s of [-1,1]){
    box(0,5.168,2.559,.115,.07,shade,1.172*s)
    for(let j=0;j<16;j++){
      const h=.056+(j*7%5)*.021
      const unit=(j-7.5)*.156
      box(unit,5.204+h*.5,.155,h,.056,j%3?sea:verdigris,1.194*s)
      if(near&&j%5<3){
        const peak=5.204+h,z=1.224*s
        b.face(pt(unit-.077,peak-.005,z),pt(unit+.077,peak-.005,z),
          pt(unit+.054,peak+.068,z),null,sea)
      }
    }
    for(const [u,h] of [[-.65,.252],[-.441,.364],[-.214,.411],[.089,.387],[.598,.222]]){
      box(u,5.22+h*.5,.049,h,.069,edge,1.188*s)
      if(near){
        box(u,5.19+h,.078,.032,.081,verdigris,1.194*s)
        box(u,5.257,.13,.105,.041,verdigris,1.228*s)
      }
    }
  }
}

export const pedestal=labourBase
export function labour(b,{x,z,a},near){
  const pt=(u,h,v=0)=>{const [X,Z]=from(x,z,a,u,v);return [X,h,Z]}
  const box=(u,h,w,r,d,c,v=0,tile=-1)=>b.box(...pt(u,h,v),w,r,d,c,a,tile,2.31)
  box(0,.183,pedestal[0],.378,pedestal[1],0x887e78,0,A.granite)
  box(0,.524,5.552,.325,3.716,0x938881,0,A.granite)
  box(0,1.266,4.784,1.168,3.01,0x988982,0,A.granite)
  box(0,1.894,4.839,.092,3.083,0x426c64)
  if(near)for(const s of [-1,1])for(let i=0;i<3;i++){
    const h=.695+i*.389
    box(0,h,4.792,.014,.011,0xc9b6a3,1.506*s)
    for(let j=-1;j<=1;j++){
      box(j*1.354+(i%2?.64:0),h+.195,.016,.375,.011,0xc8b8a6,1.506*s)
    }
  }
  // Bronze core flares from the stone to meet the six relief figures.
  // Dense, shared vertices on the flared cast. Vary weathering in
  // metres, so it flows continuously across the profile and outer corners.
  const n=near?64:16,rows=near?29:8
  const buf=b.buffer(-1),offset=buf.p.length/3
  for(let i=0;i<=rows;i++){
    const t=i/rows,curve=(1-t)**2.57
    for(let j=0;j<n;j++){
      const k=j*tau/n
      const l=(Math.abs(cos(k))**5+Math.abs(sin(k))**5)**-.2
      const u=cos(k)*l,v=sin(k)*l
      const y=1.935+t*2.551
      const streak=sin(18*u+4*y+cos(14*v-y))*cos(9.43*v+y)
      const noise=sin(sin(927*i-7863*j+15.12)*572)
      const r=(.013*streak+.017*cos(15*k-9*y)+.021*noise)*sin(PI*t)
      const X=u*(1.261+1.1*curve+r),Z=v*(.754+.74*curve+r)
      const light=.835+.081*streak+.075*cos(38*y+sin(11*v+19*u)*4-14*u)+.154*noise
      const tarnish=.91+.12*cos(14*X-12*Z+5*y)
      const shadow=1-.41*t**5-.187*Math.exp(-18*(Math.abs(X)-1.12)**2)
      const c=tint(0x74c8b9,light*shadow)
      c.r*=tarnish;c.b*=2-tarnish
      buf.vertex(...pt(X,y,Z),c,A.granite,.73*X+.91*Z,y*.83)
      if(i){
        const a=offset+(i-1)*n+j,h=offset+(i-1)*n+(j+1)%n
        buf.idx.push(a,a+n,h,h,a+n,h+n)
      }
    }
  }
  stone(b,pt,box,near)
  for(const s of [-1,1]){
    for(const t of [-1,1])bearer(b,(u,h,v)=>pt(t*(1.325-u),1.936+h,s*(.968+v)),(s>0?0:2)+(t>0?0:1),near,t===s)
    bearer(b,(u,h,v)=>pt(s*(1.457+v),1.936+h,s*(.26-u*.92)),s>0?4:5,near,false)
  }
}
