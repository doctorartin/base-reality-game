// Malmö IP. The club publishes a 105 × 66 m playing field and two
// entrances. Fit the markings inside the mapped turf, retaining the
// outline of each grandstand and every gate. View from the streets.
// Matchday entrances are closed, so there is no through walking route.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,ellipse,ridge} from './detail.js'
import {front,flag,pane} from './heritage.js'
import {fixture} from './streetcraft.js'

const {cos,sin,PI,round,max,min,abs}=Math
const TAU=2*PI
const yellow=0xe6c777,green=0x284737,white=0xe9ede8,black=0x242a2d,
  grey=0x8c9495,iron=0x455056,silver=0xb3bab5,dove=0x8f9b9a,dark=0x565e5b,
  slate=0x4a524e,paint=0x34593d,wood=0xb58655,glass=0x779197
const gates=[
  [[-284.88,1534.879],[-261.65,1519.99]],
  [[-218.39,1513.98],[-213.556,1513.765]],
  [[-178.963,1509.26],[-152.945,1516.154]],
  [[-135.465,1583.47],[-132.623,1589.694]],
  [[-137.113,1595.276],[-141.329,1598.479]],
  [[-253.396,1614.702],[-260.113,1614.279]],
  [[-260.488,1614.482],[-268.014,1618.795]],
  [[-274.989,1618.67],[-276.259,1602.056]],
  [[-142.977,1598.531],[-145.21,1597.94]]
]
const fenceCorner=[[-271.618,1531.88],[-156.21,1515.23],[-145.902,1586.741],[-262.860,1603.19]]
const X=-209.265,Z=1559.508,a=.1381
const point=(u,v)=>from(X,Z,a,u,v)

function field(b,_,near){
  // The mapped rectangle includes the run-off strip on the sides.
  b.flat(X,.021,Z,117.361,71.12,a,0x569855,A.lawn,[0,0,14.4,8.678])
  for(let j=0;j<14;j++){
    const [x,z]=point(-48.75+j*7.5,0)
    b.flat(x,.026,z,7.495,66,a,j%2?0x90b376:0x9ac581,A.lawn,[0,0,1.66,13.16])
  }
  const line=(u,v,h,k)=>b.strip(point(u,v),point(h,k),.035,.13,white)
  const circle=(u,v,r,start=0,end=TAU,n=30)=>{
    for(let i=0;i<n;i++){
      const p=start+(end-start)*i/n,q=start+(end-start)*(i+1)/n
      line(u+cos(p)*r,v+sin(p)*r,u+cos(q)*r,v+sin(q)*r)
    }
  }
  line(0,-33,0,33)
  circle(0,0,9.15)
  ellipse(b,X,.033,Z,.187,.187,a,white,-1,9)
  for(const s of [-1,1]){
    const x=52.5*s
    line(x,-33,x,33)
    line(-52.5,33*s,52.5,33*s)
    for(const [w,r] of [[16.5,20.16],[5.5,9.16]]){
      const d=x-s*w
      line(d,-r,d,r)
      for(const sign of [-1,1])line(x,r*sign,d,r*sign)
    }
    const [px,pz]=point(s*41.5,0)
    ellipse(b,px,.036,pz,.134,.134,a,white,-1,7)
    const offset=s>0?PI:0
    circle(s*41.5,0,9.15,offset-.926,offset+.926,12)
    if(near)for(const k of [-1,1]){
      const [x,z]=point(52.5*s,33*k)
      b.post(x,.022,z,1.456,.022,silver,5)
      b.panel(x,1.093,z,.443,.337,a,0xda5851)
    }
    const pt=(d,y,v)=>{const [u,z]=point(x+d*s,v);return[u,y,z]}
    for(const k of [-1,1]){
      const r=3.66*k
      b.link(pt(0,.026,r),pt(0,2.475,r),.071,white,6)
      b.link(pt(0,2.467,r),pt(1.944,.034,r),.027,silver,4)
      b.link(pt(1.918,.041,r),pt(0,.044,r),.039,white,5)
    }
    b.link(pt(0,2.461,3.664),pt(0,2.461,-3.664),.07,white,6)
    if(near){
      for(let j=0;j<18;j++){
        const d=7.32*(j/17-.5)
        b.link(pt(.01,2.432,d),pt(1.928,.018,d),.012,white,3)
      }
      for(let j=1;j<=6;j++)b.link(pt(.324*j,2.435-.397*j,-3.66),pt(.324*j,2.435-.397*j,3.66),.012,white,3)
    }
  }
  // The uncovered area between the two north-side portals.
  const accessible=elevation(b,[-177.156,1518.941],[-154.553,1515.814])
  accessible.box(11.301,.495,22.603,.932,3.584,slate,-1.911,A.cast)
  accessible.box(11.301,.98,22.705,.16,3.669,grey,-1.915,A.cast)
  accessible.box(11.301,1.902,22.667,.103,.071,iron,-.101)
  for(let i=0;i<=12;i++)accessible.box(i*22.622/12,1.477,.059,.913,.064,iron,-.115)
}

// Long horizontal runs make the terraces readable across the grass
// without spawning thousands of stand-alone seat objects.
const standsByFace={732714:2,280838:2,187961:0,394032:3,778578:1}
function stand(b,q,near){
  const k=standsByFace[q.id],f=front(b,q,k)
  const rear=front(b,q,(k+2)%4)
  const old=q.id===280838,main=q.id===187961
  const w=f.w,H=q.h,D=q.id===187961?9.793:old?9:8.018
  const n=main?11:9
  const woodClad=old||q.id===394032
  const panel=woodClad?yellow:0xaeb0a4
  const high=H+.471,low=H-.691
  rear.panel(0,.004,rear.w,low,panel,0,woodClad?A.oak:A.cast,[0,0,rear.w/1.981,1.932])
  rear.panel(0,.011,rear.w,.684,dark,.034,A.cast,[0,0,rear.w/2,.287])
  const count=round(rear.w/3.334),bay=rear.w/count
  for(let j=0;j<=count;j++)rear.box(j*bay,low*.5,.144,low,.17,woodClad?paint:iron,.021)
  if(near){
    for(let j=0;j<count;j++){
      const l=j*bay,u=l+bay*.5
      if(j%6===1&&!main){
        rear.box(u,1.329,1.957,2.611,.157,green,.061,A.oak)
        rear.sign(u,2.122,.564,.298,String(1+Math.floor(j/6)),'#f4edd7','#224236',.147)
        rear.box(u,1.018,.993,.067,.053,silver,.171)
        rear.lip(u,2.817,2.34,.101,.666,green,.171)
      }else if(j%3===0){
        rear.box(u,3.794,2.686,.821,.078,frameColor,.064)
        rear.panel(u-1.255,3.444,2.51,.675,glass,.109,A.frame,pane(j))
      }
    }
    for(const y of [2.767,low-.325])rear.box(rear.w*.5,y,rear.w,.077,.061,green,.101)
  }
  // Each end gable connects the actual survey corners to the rising roof.
  const l=f.pt(0),r=f.pt(w),p=rear.pt(rear.w),e=rear.pt(0)
  const top=(pair,h)=>[pair[0],h,pair[1]]
  b.face(top(l,high),top(r,high),top(e,low),top(p,low),dark,A.roof,[0,0,w/3.1,D/3.1])
  f.box(w*.5,high,w+.161,.279,.291,old?paint:slate,.056)
  for(const [front,back] of [[l,p],[r,e]]){
    b.wall(front,back,.014,4.355,panel,A.cast,[0,0,D/4,1.3])
    b.link(top(front,high),top(back,low),.152,iron,4)
    if(near){
      b.link(top(front,4.048),top(back,low),.052,steel,4)
      b.link(top(front,high),top(back,4.002),.052,steel,4)
    }
  }
  const m=round(w/7.663)
  for(let i=0;i<=m;i++){
    const u=i*w/m
    f.box(u,high*.5,.13,high,.157,old?paint:iron,.032)
    f.line(u,high-.112,0,u,low-.07,-D,.091,old?green:slate,4)
    if(near)f.line(u,high-1.377,0,u,high-.383,-D*.327,.057,old?paint:iron,4)
  }
  if(!near){
    f.panel(0,0,w,4.509,dove,-.43,A.cast,[0,0,w/11,2.341])
    return
  }
  const sections=round(w/9.066),pitch=w/sections
  for(let j=0;j<n;j++){
    const h=.433+.352*j,v=-.824-j*.776
    f.box(w*.5,h-.243,w,.413,.832,dark,v,A.cast,4.631)
    for(let i=0;i<sections;i++){
      const u=(i+.5)*pitch
      if(old){f.box(u,h+.144,pitch-.983,.107,.345,wood,v,A.oak);continue}
      f.panel(u-pitch*.5+.522,h+.044,pitch-1.044,.369,(j+i)%6?white:silver,v-.074)
      f.box(u,h+.066,pitch-1.061,.074,.334,i%3?dove:silver,v+.067)
      for(let k=1;k<11;k++)f.panel(u-pitch*.5+.522+(pitch-1.044)*k/11,h+.033,.042,.392,grey,v-.068)
    }
  }
  for(const y of [.133,.984])f.box(w*.5,y,w,.061,.084,iron,.201)
  for(let j=0;j<round(w/1.617);j++)f.box(j*1.617,.516,.068,1.024,.082,iron,.201)
}
const frameColor=0x53675e,steel=0x788385

function enclosure(b,q,near){
  field(b,q,near)
  // Two gated entrances and grilles at the gaps between the stands.
  for(const [j,g] of gates.entries()){
    const f=elevation(b,...g),n=max(2,round(f.w/2.187)),d=f.w/n
    const c=j<3||j>5?paint:iron
    f.box(f.w*.5,.204,f.w,.407,.162,c)
    for(const y of [.561,1.933,2.388])f.box(f.w*.5,y,f.w,.049,.068,c)
    for(let i=0;i<=n;i++)f.box(d*i,1.222,.126,2.444,.138,c)
    for(let i=0;i<n;i++){
      const count=near?12:5
      for(let k=1;k<count;k++)f.panel((k/count+i)*d-.019,.349,.042,2.013,c,.028)
    }
  }
  for(const [i,[x,z]] of fenceCorner.entries()){
    const h=21.313+(i%2)*2.329
    b.post(x,.014,z,h,.186,dove,6,.128,true)
    b.post(x,.023,z,.871,.394,grey,7,.319,true)
    const a=Math.atan2(X-x,Z-z)
    const f=elevation(b,from(x,z,a,-1.7),from(x,z,a,1.7))
    f.box(1.7,h,3.636,2.494,.408,iron,.096,A.cast,3,true)
    for(let j=0;j<3;j++)for(let k=0;k<5;k++){
      const u=(k+.5)*.694
      f.box(u,h-.867+j*.81,.604,.573,.367,silver,.34,-1,4,true)
      f.panel(u-.257,h-1.11+j*.81,.514,.495,0xe3e4db,.524)
    }
    if(!near)continue
    for(const dx of [-.141,.141])f.box(1.7+dx,h*.5,.029,h*.964,.029,steel,-.18)
    for(let j=0;j<51;j++)f.panel(1.539,1.62+j*.375,.319,.026,steel,-.225)
    f.box(1.7,h-1.319,3.774,.13,1.636,steel,-.254)
  }
}

function ticketHouse(b,q,near){
  const frontGate=q.id===144239,h=q.h,W=front(b,q,1)
  const w=W.w,u=w*.5,depth=front(b,q,0).w
  const p=W.pt(u,-depth*.5)
  b.extrude(q.ring,0,h,yellow,A.oak,1.127)
  ridge(b,...p,depth+.872,w+.943,W.angle+PI*.5,h,q.rise,green,yellow,A.roof,.001)
  for(let i=0;i<4;i++){
    const f=front(b,q,i),L=f.w*.5
    f.panel(0,.01,f.w,h,yellow,0.008,A.lintel,[0,0,f.w/4.428,1.278])
    f.panel(0,.023,f.w,.389,frameColor,.027)
    f.lip(L,h-.18,f.w,.248,.232,green,.01,true)
    for(const x of [.123,f.w-.123])f.box(x,h*.5,.212,h,.107,paint,.051)
    if(i===1||i===3){
      b.face(f.at(0,h,.469),f.at(f.w,h,.469),f.at(L,h+q.rise,.469),null,0xf2da83,A.plaster,[0,0,1.83,.715])
      for(const s of [-1,1])f.beam(L,h+q.rise+.053,L+s*(L+.448),h-.048,.247,green,.503)
      f.box(L,h+.079,f.w+.701,.145,.658,green,.157)
      if(!frontGate)continue
      f.box(L,h+.478,9.672,1.017,.204,green,.475)
      f.sign(L,h+.127,9.49,.721,'MALMÖ IDROTTSPLATS','#1d4b37','#fffdf0',.581,'bold',41)
      f.panel(L-1.26,h+1.089,2.52,.62,green,.477)
      if(near)for(let k=0;k<9;k++)f.panel(L-1.184+.271*k,h+1.142,.114,.52,black,.485)
    }
    const n=i%2&&frontGate?5:frontGate?3:2
    for(let k=0;k<n;k++){
      const x=(k+.5)*f.w/n,L=f.w/n-.424
      const entry=k===2&&(i===1||i===3)
      f.box(x,1.377,L,2.746,.143,green,.105)
      f.panel(x-L*.5+.116,entry?.07:.845,L-.232,entry?2.425:1.824,entry?0x353d36:glass,.178,A.reflection,pane(k))
      if(near){
        f.box(x,1.887,.055,1.343,.073,white,.204)
        f.box(x,2.068,L-.165,.077,.056,white,.204)
        if(!entry)f.lip(x,.963,L+.114,.117,.274,green,.124,true)
        for(let l=0;l<3;l++)f.panel(x-L*.5+.118+l*.296,1.204,.244,.367,0xe0dcc5,.218)
      }
    }
  }
}

function services(b,q,near){
  const h=q.h
  b.extrude(q.ring,0,h,0xcac294,A.lintel,2.389,0x828580)
  for(const i of [1,2,3]){
    const f=front(b,q,i),n=round(f.w/3.846),g=f.w/n
    f.lip(f.w*.5,h,f.w+.276,.214,.485,slate,.012,true)
    f.lip(f.w*.5,h*.5,f.w,.092,.166,slate)
    for(let j=0;j<n;j++){
      const x=(j+.5)*g,entry=j%6===1
      f.panel(j*g+.493,3.679,g-.986,1.925,glass,.021,A.frame,pane(j))
      if(!entry)f.panel(j*g+.493,1.748,g-.986,.821,glass,.021,A.frame,pane(j+1))
      else{
        f.box(x,1.288,2.169,2.576,.229,green,.067,A.oak)
        f.lip(x,2.711,2.773,.167,.973,paint,.011,true)
        f.box(x,1.046,.474,.048,.118,metal,.213)
        if(near)f.sign(x,1.967,1.873,.292,j<5?'MALMÖ IP':'PERSONAL','#f2ecd2','#283b2f',.188)
      }
      if(near&&j%3===0)f.box(j*g,h*.5,.111,h,.147,green,.114)
    }
  }
}
const metal=0xa7aaa5
function takeaway(b,q,near){
  const h=q.h
  b.extrude(q.ring,0,h,0x8c4c30,A.lintel,1.812,0x3f433f)
  for(let i=0;i<4;i++){
    const f=front(b,q,i),u=f.w*.5
    f.lip(u,h,f.w+.593,.254,.396,green,.031,true)
    f.panel(0,.008,f.w,.297,grey,.045)
    if(i===3||i===0){
      f.box(u,1.336,1.922,2.532,.08,white,.082,A.cast)
      f.panel(u-.813,.109,1.626,2.33,green,.127,A.oak)
      continue
    }
    f.lip(u,h-.513,f.w+.052,.446,.641,white,.079,true)
    f.sign(u,h-.726,f.w*.798,.392,'STATSFALAFEL & GRILL','#f3f1e4','#812c1a',.725,'bold',22)
    const n=round(f.w/2.093),g=f.w/n
    for(let j=0;j<n;j++){
      const x=(j+.5)*g
      f.box(x,1.892,g-.25,2.037,.156,white,.066)
      f.panel(x-.5*g+.197,.992,g-.391,1.845,j%5?glass:0xc2a68a,.176,A.retail,pane(j))
      f.lip(x,.99,g-.077,.093,.494,green,.047,true)
      if(!near)continue
      for(let k=0;k<3;k++){
        f.panel(j*g+.227+k*.471,2.088,.424,.624,[0xf4d478,0xc94b29,0xf2ebde][k],.191)
        for(let y=0;y<4;y++)f.panel(j*g+.252+k*.471,2.466-.052*y,.31-.042*y,.024,0x85352e,.199)
      }
    }
  }
}
export const ipHouses={732714:stand,280838:stand,187961:stand,394032:stand,778578:stand,144239:ticketHouse,449431:ticketHouse,414457:services,121347:takeaway}
export function ground(data,nav,claim,add){
  for(const [u,v] of gates){
    const f=elevation(null,u,v)
    nav.block(...f.pt(f.w*.5),f.w+.116,.136,f.angle,2.449)
  }
  for(const [x,z] of fenceCorner)fixture(data,nav,null,x,z,a,.76,.76,22.712)
  nav.block(-165.81,1515.367,22.39,3.474,.137,2.14)
  claim({name:'Malmö IP',x:X,z:Z,l:-286,r:-135,t:1509,d:1619},enclosure,467,74)
  for(const [x,z] of [[-139.798,1547.958],[-131.914,1607.137],[-140.587,1521.523],
    [-271.653,1520.517],[-136.013,1577.355],[-179.961,1505.036]]){
    add('tree',x,z,.311,.416,.416,9.617)
  }
  for(const [x,z] of [[-115.539,1577.418],[-132.344,1604.785],[-144.298,1590.036],[-145.716,1587.716]])add('lamp',x,z,.241,.181,.181,5.864)
  const banners=[[-116.455,1585.545],[-119.73,1590.494],[-128.04,1604.801]]
  for(const p of banners)nav.block(...p,.163,.163,0,7.56)
  claim({name:'Malmö IP • Pildammsvägen',x:-121.323,z:1593.54,l:-129,t:1583,r:-116,d:1606},(b,q,near)=>{
    for(let i=0;i<banners.length;i++)flag(b,...banners[i],7.582,i%2?0x4a2d65:0x684481,.334,2.127)
  },274,31)
  for(let i=0;i<6;i++)add('bicycle_parking',-129.01+i*.467,1533.147+i*3.711,1.459,1.69,1.739,1.11)
}
