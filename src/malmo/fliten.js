// Norregatan 20. The old Östra folkskolan has a long street wall to the
// north and returns around its yard. The court is the footprint of
// OSM 1130701328. The games and plantings are illustrative.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,awningDoor,pane} from './heritage.js'
import {roof} from './facades.js'
import {nameplate} from './addresses.js'
import {sconce,fixture} from './streetcraft.js'
import {lathe} from './detail.js'

const {min,cos,sin,PI}=Math
const white=0xeedfc3,iron=0x323838,trim=0xbe9158,copper=0x547e69,cream=0xffe6bc
const red=0xb83229,blue=0x295a96,sun=0xe19a26,steel=0xb4babb

export function school(b,q,near){
  b.extrude(q.ring,-.08,q.h+.08,cream,A.lintel,3.54,iron)
  roof(b,q,{cover:0x755145,roofTile:A.pantile},near)
  // 19 bays on the west return. The green hood and lettering belong
  // on Norregatan, not on the longest stretch of road visible at spawn.
  for(const [i,n,gate] of [[11,19,9],[0,17],[1,15],[2,3],[3,11,4],[6,13,6],[9,15,7],[10,3]]){
    const f=front(b,q,i),w=f.w,gap=w/n
    f.panel(0,0,w,.942,0x94887b,.025,A.dressed,[0,0,w/2.87,.33])
    f.lip(w*.5,.899,w,.182,.138,0xb8a893,.022,true)
    for(const y of [4.858,9.192]){
      f.lip(w*.5,y,w,.193,.179,trim,.02,true)
      if(near)f.lip(w*.5,y+.181,w,.117,.215,white)
    }
    f.lip(w*.5,q.h,w,.175,.365,iron,.042,true)
    for(let k=0;k<n;k++){
      const u=(k+.5)*gap,W=min(gap*.556,2.14),L=u-W*.5
      if(near&&(k===0||k===1||k===n-1||k===gate||k-1===gate)){
        const U=k*gap+(k===0?.34:0)
        f.box(U,4.995,.439,8.123,.23,tint(cream,.934),.074,A.lintel)
        f.lip(U,8.944,.618,.161,.267,trim)
      }
      for(let j=0;j<2;j++){
        if(k===gate&&!j)continue
        const Y=1.555+j*4.05
        if(near){
          f.panel(L-.12,Y-.076,W+.24,2.796,0x705038,.061)
          f.lip(u,Y-.079,W+.48,.141,.217,0xc0ad8e,.017,true)
          for(let t=0;t<7;t++)f.panel(L-.14+t*(W+.28)/7,Y+2.693,(W+.28)/7-.014,.217,t%2?trim:0xc69b69,.078)
        }
        f.panel(L,Y,W,2.636,0xf2eee3,.083,A.frame,pane(k,j+1))
        if(near){
          for(const d of [L+.025,u-.039,L+W-.08])f.panel(d,Y,.068,2.636,0xf5ebd7,.102)
          f.panel(L,Y+1.793,W,.084,white,.107)
          f.panel(L,Y+.888,W,.051,white,.107)
        }
      }
      if(k!==gate)continue
      f.panel(u-1.566,.023,3.132,3.568,0x6a543f,.094)
      awningDoor(f,u,2.901,.096,2.651,null,near,copper)
      f.panel(u-1.47,2.78,2.94,.628,0xc4d8c8,.128,A.frame,pane(1,1))
      f.awning(u,3.62,3.966,1.556,.326,copper)
      if(!near)continue
      if(i===11){
        f.sign(u,4.296,4.922,.587,'ÖSTERPORTSKOLAN','#00000000','#292b26',.219,'bold',42)
        f.sign(u+1.785,2.102,.289,.357,'20','#123f55','#fbeec6',.158,'bold',22)
      }
      f.box(u,.059,3.447,.122,.64,0xa99e8d,.314,A.dressed)
      for(const s of [-1,1]){
        const v=u+s*1.666
        f.line(v,4.35,.032,v,3.321,1.445,.029,iron)
        sconce(b,f,v,2.675,.394,.122)
      }
    }
    if(!near)continue
    for(const u of [.259,w-.218])b.post(...f.at(u,.04,.241),9.42,.071,iron,6)
    const plate=q.plates?.[i]
    if(plate?.[0])nameplate(f,{name:plate[0],block:plate[3],u:plate[1]?w-2.118:2.118,width:3.133},3.784)
  }
}

const stadium=[751.517,428.427,.1611,19.914,10.433]
function ball(b,near){
  const [x,z,a,w,d]=stadium
  const p=(u,v)=>from(x,z,a,u,v)
  b.flat(x,.031,z,w,d,a,0x738868,A.lawn,[0,0,w/4,d/4])
  if(!near)return
  const mark=(u,v,x,z)=>b.strip(p(u,v),p(x,z),.052,.083,white)
  for(const s of [-1,1]){
    mark(-8.57,s*4.8,8.57,s*4.8)
    mark(s*8.567,-4.8,s*8.567,4.8)
    b.rail(p(s*8.56,-1.47),p(s*8.56,1.47),1.983,.109,.114,white)
    for(const j of [-1,1]){
      const [e,t]=p(8.56*s,1.47*j)
      b.post(e,0,t,2.021,.067,white,6)
      const [u,v]=p(s*9.671,j*1.47)
      b.link([e,1.958,t],[u,.036,v],.064,steel,4)
      b.rail([e,t],[u,v],.058,.083,.086,steel)
      mark(s*8.56,3.12*j,s*6.107,3.12*j)
    }
    b.rail(p(s*9.672,-1.493),p(s*9.672,1.493),.06,.091,.092,steel)
    mark(s*6.107,-3.12,s*6.107,3.12)
  }
  mark(0,-4.82,0,4.82)
  for(let i=0;i<20;i++){
    const pt=t=>p(1.632*cos(t*PI/10),1.632*sin(t*PI/10))
    b.strip(pt(i),pt(i+1),.061,.074,white)
  }
}

const play=[745.08,390.66,.163]
const p=(u,v)=>from(...play,u,v)
function draw(b,q,near){
  ball(b,near)
  const [x,z,a]=play
  const pt=(u,y,v)=>{const [e,s]=p(u,v);return [e,y,s]}
  const rod=(u,y,v,g,Y,h,w,c)=>b.link(pt(u,y,v),pt(g,Y,h),w,c,5)
  const box=(u,y,v,w,h,d,c)=>b.box(...pt(u,y,v),w,h,d,c,a,-1,1,true)
  b.flat(x,.029,z,14.992,10.85,a,0xeccf97,A.concrete,[0,0,5.02,3.42])
  const color=[sun,copper,red,blue,0xa86fa9]
  for(let i=0;i<18;i++){
    const t=i*PI/9+.27
    const [u,v]=p(6.76*cos(t),4.859*sin(t))
    lathe(b,u,v,[[.012,.476],[.331,.486],[.523,.346],[.548,0]],color[i%5],-1,6,.884,t)
  }
  box(-1.01,1.329,0,1.877,.182,1.879,blue)
  for(const t of [-1,1]){
    for(const j of [-1,1])box(-1.01+t*.833,1.397,j*.828,.145,2.794,.145,red)
    box(-1.01,1.91,t*.832,1.715,.93,.118,blue)
    box(-1.01,2.505,t*.832,1.715,.164,.134,sun)
    rod(-2.968,.043,t*.472,-1.803,1.864,t*.472,.058,copper)
    rod(-.091,1.635,t*.557,2.942,.409,t*.557,.113,red)
    rod(2.94,.409,t*.557,3.645,.388,t*.557,.11,red)
  }
  const twin=(u,y,w=.51)=>[pt(u,y,-w),pt(u,y,w)]
  for(const [i,g] of [[[-.104,1.423],[2.943,.203]],[[2.943,.203],[3.653,.198]]]){
    const [r,t]=twin(...i),[h,j]=twin(...g)
    b.face(t,h,r,null,0x96a6a7)
    b.face(t,j,h,null,steel)
    b.face(r,h,j,t,steel)
  }
  if(!near)return
  for(let i=0;i<6;i++)rod(-2.887+i*.178,.196+i*.218,-.491,-2.887+i*.178,.196+i*.218,.491,.054,sun)
  for(let i=0;i<3;i++)box(-1.01,1.765+i*.221,-.93,1.682,.047,.045,white)
  for(let i=0;i<4;i++)box(-1.653+.415*i,2,-.927,.039,.801,.045,white)
}
export function schoolyard(data,nav,claim,q,add){
  const [x,z,a]=stadium
  for(const u of [-8.564,8.564])for(const v of [-1.47,1.47])
    fixture(data,nav,q,...from(x,z,a,u,v),a,.173,.173,2.037)
  const t=play[2]
  for(let i=0;i<18;i++){
    const d=i*PI/9+.27
    fixture(data,nav,q,...p(6.76*cos(d),4.859*sin(d)),d,.777,.741,.531)
  }
  fixture(data,nav,q,...p(-1.401,0),t,2.794,1.75,2.758)
  fixture(data,nav,q,...p(1.739,0),t,3.54,1.052,1.557)
  for(const j of [-1,1]){
    add('bench',...p(3.252*j,-7.696),t,1.935,.542,.953)
    add('bench',...p(4.767*j,8.2),t+PI,1.932,.55,.951)
    for(const i of [-1,1])add('tree',...p(11.282*j,i*8.819),t,.412,.412,8.16+i*.678+j*.304)
    for(const i of [-1,1])add('bicycle_parking',...p(1.91*j,i*16.176),t,1.645,1.821,1.153)
  }
  claim({name:'Skolgård · Fliten',x:744,z:400,l:722,r:770,t:366,d:438},draw,236,63)
}
