// Western Citytunneln stair pavilions. North and south have different
// footprint corners and lift positions. No invented second route between
// them: the translucent envelope shows the machinery above street level.
import {from} from '../stockholm/geometry.js'
import {front} from './heritage.js'
import {elevation} from './detail.js'
import {frontage} from './retail.js'
import {fixture} from './streetcraft.js'
import {rescue,ladders} from './kajen.js'
import {A} from './materials.js'
const {cos,sin,PI,max,round}=Math
const black=0x25292a,steel=0xb6b8b2,slab=0xd4cdc1,graphite=0x535456,glaze=0x9fcbc8,
  amber=0xeecf73,warm=0xffe6a2,clear='#00000000'

function escalator(f,u){
  for(const s of [-1,1]){
    const x=u+s*.655
    f.box(x,.328,.107,.698,6.273,steel,-4.491)
    f.line(x,.967,-1.363,x,.967,-3.18,.042,black,6)
    f.line(x,.967,-3.18,x,.081,-4.872,.042,black,6)
    f.line(x,.967,-1.363,x,.658,-1.075,.042,black,6)
    f.line(x,.658,-1.075,x,.38,-1.219,.042,black,6)
    f.face(f.at(x,.109,-1.372),f.at(x,.109,-4.55),f.at(x,.894,-3.169),f.at(x,.894,-1.372),0xe2f8f2,'glass')
  }
  for(let k=0;k<15;k++)f.box(u,.084,1.14,.083,.176,0x6a6e6f,-1.168-.19*k)
}
function entrance(b,q,near){
  const first=q.id===624816
  const edge=first?0:2,back=(edge+2)%4
  const f=front(b,q,edge),w=f.w,u=w*.5,h=4.345
  const [X,Z]=first?[-138.972,-29.066]:[-121.861,8.727]
  b.surface(q.poly,.058,0x777e7a,A.pavement,3.8)
  b.surface(q.poly,h,0x3d4447,A.oxidized,3.386)
  if(near){
    f.box(u,h-.202,w-.348,.194,13.114,0xe5e4d7,-6.531,A.dressed,4,true)
    for(let i=0;i<5;i++){
      const U=1.37+i*2.354
      f.box(U,h-.392,.142,.112,12.827,warm,-6.587)
      f.box(U,h-.244,.358,.178,12.864,steel,-6.587)
    }
    for(const d of [1.71,4.52,10.951])for(const a of [-1,1]){
      const [x,z]=f.pt(u+a*4.204,-d)
      b.post(x,.077,z,4.057,.128,0x8e9795,8)
    }
    for(const v of [-1,1])escalator(f,u+2.357*v)
    f.box(u,.193,2.699,.316,5.483,0x475151,-4.086)
    for(let k=0;k<13;k++)f.box(u,.325,2.448,.12,.233,0x71777a,-1.434-.247*k)
    for(const s of [-1,1])f.line(u+s*1.314,1.209,-1.328,u+s*1.314,.121,-5.141,.053,steel,6)
    // Visible structure of the lift, not a hollow transparent crate.
    b.box(X,2.15,Z,2.512,4.29,2.752,steel,f.angle,A.oxidized)
    const l=elevation(b,from(X,Z,f.angle,-1.256,1.387),from(X,Z,f.angle,1.256,1.387))
    l.panel(.492,.081,1.53,2.238,0x717b78,.018,A.oxidized)
    l.panel(1.241,.086,.029,2.217,black,.023)
    l.sign(1.256,2.385,1.493,.433,'Hiss','#232e39','#f5f8ee',.02)
    for(let i=1;i<4;i++)f.box(i*w/4,1.133,.819,2.091,.411,i===1?0x457850:metalGray,-9.438,A.oxidized)
  }
  for(let i=0;i<4;i++){
    const p=front(b,q,i),L=p.w,n=8,g=L/n
    p.lip(L/2,h+.029,L+.383,.378,.186,graphite,.014,true)
    if(i!==edge)p.lip(L/2,.132,L,.233,.125,metalGray)
    if(!near)p.panel(0,.067,L,h-.067,glaze,.023,A.curtain,[0,0,n*.25,.249])
    for(let j=0;j<n;j++){
      const x=j*g
      if(near){
        p.panel(x+.027,.123,g-.043,h-.162,glaze,.066,'glass')
        p.box(x+.039,2.184,.086,h,.173,0x648282,.041)
        p.box(x+g*.5,2.92,g,.071,.138,0x405a5a,.069)
        p.panel(x+.083,1.166,g-.12,.056,0xe2e1d3,.085)
        if((i===edge||i===back)&&(j===0||j===7))p.sign(x+g*.5,1.467,g-.144,.752,
          i===edge?'Malmö C':'Spår 1–4','#1d3247','#ffffff',.166)
      }
    }
  }
  f.box(u,3.385,8.785,.92,.35,black,.139)
  f.sign(u,3.027,6.988,.697,'M A L M Ö   C','#252829','#eef7ed',.327,'bold',38)
  if(!near)return
  f.box(u,2.936,7.623,.119,.982,black,.374,-1,3,true)
  for(const d of [-1,1]){
    f.box(u+3.702*d,1.436,.233,2.95,.681,steel,.277,A.oxidized)
    f.box(u+1.757*d,1.406,.066,2.883,.222,graphite,.182)
    f.box(u+1.757*d,1.168,.136,.801,.093,steel,.312)
    const [x,z]=f.pt(u+1.312*d,2.71)
    b.flat(x,.038,z,.328,4.7,f.angle,amber,A.lintel,[0,0,.074,1.712])
  }
}

const metalGray=0x969b9a
function voyager(b,q,near){
  const f=front(b,q,3),W=f.w,base=4.167
  b.extrude(q.ring,-.09,19.771,graphite,A.oxidized,3.529,metalGray,false)
  b.surface(q.poly,19.681,0x777877,A.roof,3.71)
  for(let i=0;i<q.ring.length;i++){
    const p=front(b,q,i),w=p.w
    const n=max(1,round(w/1.733)),g=w/n
    p.panel(0,.134,w,base,glaze,.034,A.curtain,[0,0,n*.256,.24])
    p.panel(0,base,w,15.36,0xa5b3b0,.127,A.curtain,[0,0,n*.252,1.001])
    for(let k=0;k<n;k++){
      const u=(k+.5)*g
      p.panel(u-.11,base,.235,15.517,black,.162)
      if(!near)continue
      if(k%2===0)p.box(k*g+.111,2.106,.215,base,.281,0x65594b,.093,A.oxidized)
      p.box(k*g+.073,11.675,.172,15.292,.234,0x4a4b4c,.174,A.oxidized)
    }
    for(let j=0;j<4;j++){
      const y=base+3.791*j
      if(near)p.lip(w*.5,y+.462,w,.859,.278,0x4b4b4b,.043,true)
      else p.panel(0,y,w,.892,0x4b4b4b,.205)
    }
    p.lip(w*.5,19.44,w+.243,.448,.321,dark)
  }
  frontage(f,.56,15.723,4.116,'7–ELEVEN',near,{stock:'press',entry:.122,frame:0x26433d,bg:'#16533d'})
  frontage(f,W-24.813,24.536,4.143,'McDonald’s',near,{stock:'counter',entry:.752,frame:0x25292b,bg:'#1e2524'})
  door(f,W*.516,near)
  if(near)for(const [y,title,wide,off] of [[17.053,'pwc',3.3,1.2],[15.692,'Qred',3.269,1.2],
    [13.072,'Gjensidige',5.81,1.18],[9.199,'SIGEMAN & CO',6.475,1.2],[12.97,'Coeli',4.126,.434]]){
    const U=off>1?W-wide*.5-1.42:3.573
    f.sign(U,y,wide,.844,title,clear,'#ffffff',.37,'bold',34)
  }
  f.sign(W-2.214,4.531,2.338,2.111,'M',clear,'#ffcb13',.357,'900',43)
  f.sign(3.772,4.628,1.845,1.915,'7','#ffffee','#b73127',.353,'900',42)
}
const dark=0x3b4142
function door(f,u,near){
  f.box(u,1.945,5.38,4.016,.364,black,.267)
  for(const s of [-1,1])f.panel(u+s*1.165-1.084,.159,2.18,3.233,0xa4b6b0,.511,A.reflection)
  f.sign(u,3.448,4.939,.475,'ANNA LINDHS PLATS','#151c21','#ffffff',.493,'bold',24)
  f.lip(u,4.092,6.111,.149,2.361,black,.234,true)
  if(near)for(const s of [-1,1])f.box(u+.187*s,1.197,.038,1.036,.084,steel,.601)
}
export const stepsMap={624816:entrance,454380:entrance,83928:voyager}
const waterline=[[-115.4,-72.9],[-156.4,-67.2]]
function deck(b,q,near){
  const f=elevation(b,...waterline),u=f.w*.474
  // Keep the entire walk flush. The seaward tiers descend outside
  // the existing bank, down to the shared canal water datum.
  for(let j=0;j<9;j++){
    const y=.023-j*.458
    f.box(u,y-.316,24.337,.632,.86,0xb7b0a5,.316+.794*j,A.dressed,3.846)
    f.lip(u,y,24.364,.086,.877,0xd3cabb,-.147+.798*j)
    if(near){
      for(let k=0;k<8;k++)f.panel(u-10.63+3.11*k,y-.37,.018,.376,0x726f66,.772+.794*j)
    }
  }
  for(const s of [-1,1]){
    const U=u+11.751*s
    f.line(U,1.06,0,U,-2.61,7.173,.037,steel)
    for(let k=0;k<5;k++)f.line(U,.05-.918*k,.387+1.586*k,U,.947-.918*k,.387+1.586*k,.037,steel)
    if(near)ladders(b,f,u+15.79*s,.034)
    rescue(b,f,u+13.819*s,-1.462,near)
  }
  // Existing barriers and seated contacts are registered independently.
  for(const xp of [1.872,f.w-1.618]){
    f.box(xp,.192,2.318,.382,.548,0xb0aaa1,-.369,A.dressed)
  }
  if(!near)return
  for(const j of [4,8.5,13,17.5,22,26.5,31])f.box(f.w*.5,.014,f.w,.023,.112,0xa08c73,-j)
}
// A small bronze knot on a stone plinth marks the anti-violence
// monument at Bagers plats, outside the two Citytunneln pavilions.
function knot(b,q,near){
  const f=elevation(b,from(q.x,q.z,q.a,-1.359),from(q.x,q.z,q.a,1.358))
  f.box(1.359,.441,2.669,.884,.717,0xb48477,0,A.granite,1.73)
  f.box(1.359,.892,2.71,.122,.743,0xae877f,0,A.granite,2.47)
  const bronze=0x4e5e56
  f.line(.586,1.013,0,.943,1.869,0,.241,bronze,near?8:4)
  f.box(1.042,1.868,.846,.514,.353,bronze)
  f.line(.778,2.01,0,1.406,2.01,0,.265,bronze,near?10:4)
  f.line(.865,2.029,0,2.022,2.029,0,.112,bronze,near?10:4)
  if(near){
    for(let i=0;i<11;i++){
      const t=PI*i/11,T=t+PI/11
      f.line(1.171+.366*cos(t),1.685-.318*sin(t),0,1.171+.366*cos(T),1.685-.318*sin(T),0,.032,bronze,5)
    }
    for(const s of [-1,1])f.sign(1.359,.615,.868,.127,'NON VIOLENCE','#594e43','#d4c393',s*.373,'bold',18)
  }
  const knot=t=>[2.103+.336*sin(t*PI*2)+(t-.5)*.436,2.04+.341*(1-cos(t*PI*2)),
    .248*sin(4*PI*t)]
  const n=near?24:11
  for(let i=0;i<n;i++)f.line(...knot(i/n),...knot((i+1)/n),.103,bronze,near?8:4)
  f.line(2.304,2.044,0,2.716,2.196,0,.105,bronze,7)
}
export function lindhSquare(data,nav,add,claim){
  const f=elevation(null,...waterline),U=f.w*.474
  claim({name:'Anna Lindhs plats',x:-136,z:-63,l:-157,r:-107,t:-83,d:-16},deck,222,72)
  for(const s of [-1,1]){
    fixture(data,nav,null,...f.pt(U+13.819*s,-1.462),f.angle,.871,.434,2.117)
    fixture(data,nav,null,...f.pt(s<0?1.872:f.w-1.618,-.369),f.angle,2.318,.548,.383)
  }
  for(const u of [4.402,7.102,10.014,15.853,18.653,24.224,27.038,30.122,34.311]){
    add('bench',...f.pt(u,-2.826),f.angle,1.986,.627,.922)
  }
  for(const u of [4.441,36.211])add('lamp',...f.pt(u,-6.744),f.angle,.161,.161,5.884)
  for(const [x,z] of [[-144,-51],[-139.6,-53.071],[-114,29.046],[-111.53,28.011],[-129.1,49.866]]){
    add('bicycle_parking',x,z,.414,1.783,1.445,1.135)
  }
  const x=-97.001,z=14.093,a=1.271
  claim({name:'Non Violence',x,z,a,l:x-2,r:x+2,t:z-2,d:z+2},knot,144,61)
  fixture(data,nav,null,x,z,a,2.699,.781,1.178)
  for(const [x,z] of [[-99.31,5.016],[-96.181,19.343],[-137.21,29.511],[-147.21,33.116]]){
    add('bench',x,z,1.273,1.996,.657,.922)
  }
}
