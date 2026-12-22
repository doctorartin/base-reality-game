// Konsthallstorget • Malmö Konsthall, Mellanrummet and the former
// Hantverkshuset. Use the same envelope as the path map. None of the
// views through the glass lead into a playable interior.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,ellipse,lathe,ridge} from './detail.js'
import {front,casement,pane} from './heritage.js'
import {fixture,stream,tables} from './streetcraft.js'

const {cos,sin,abs,min,max,PI,round}=Math
const TAU=2*PI
const wall=0xe0ded2,white=0xf5f2e7,cement=0xbebcaf,metal=0xa7aaa4,slate=0x555e61,
  soot=0x232628,glass=0x96a8ac,teak=0x7d5842,oxide=0x86392b,brick=0xf4dfd4,
  granite=0x878987,black=0x252326,brass=0xcab995
const top=5.173
function roofLight(b,f,near){
  // The field of lanterns breaks for a high bank of northlights.
  // 33 × 18 less the 11 × 4 opening gives 550 lower covers.
  const dx=(f.w-2.2)/33,dz=1.647
  if(near){
    for(let i=0;i<33;i++)for(let j=0;j<18;j++){
      if(i>=16&&i<27&&j>=2&&j<6)continue
      const x=1.1+(i+.5)*dx,z=-.6-(j+.5)*dz
      const l=.743,d=.541
      for(const s of [-1,1]){
        b.face(f.at(x-s*l,top,z+s*d),f.at(x+s*l,top,z+s*d),f.at(x+s*.612,top+.254,z+s*.362),f.at(x-s*.612,top+.254,z+s*.362),metal)
        b.face(f.at(x+s*l,top,z+s*d),f.at(x+s*l,top,z-s*d),f.at(x+s*.612,top+.254,z-s*.362),f.at(x+s*.612,top+.254,z+s*.362),cement)
      }
      b.flat(...f.at(x,top+.254,z),1.224,.724,f.angle,0xe5e6db)
    }
  }else{
    for(let j=0;j<18;j++)f.box(f.w*.5,top+.061,f.w-2.23,.139,1.066,0xcbcfcf,-.6-(j+.5)*dz)
  }
  const l=1.1+16*dx,r=l+11*dx
  const p=-.6-2*dz,z=p-4*dz,h=top+4.658
  const a=f.at(l,top,p),c=f.at(r,top,p),d=f.at(r,h,z),e=f.at(l,h,z)
  b.face(a,c,d,e,0x829aa3,A.reflection,[0,0,3.719,.771])
  b.wall(f.pt(r,z),f.pt(l,z),top,4.658,slate,A.roof,[0,0,6,1])
  b.face(a,e,f.at(l,top,z),null,cement)
  b.face(c,f.at(r,top,z),d,null,cement)
  for(let j=0;j<=18;j++)f.line(l+j*(r-l)/18,top,p,l+j*(r-l)/18,h,z,.089,white,4)
  f.box((l+r)*.5,h,r-l+.121,.183,.156,slate,z)
}

function southGlazing(b,f,near,isWest){
  const n=isWest?16:9,g=f.w/n,H=4.376
  f.lip(f.w/2,H+.393,f.w+.031,.831,.081,cement)
  f.panel(0,.01,f.w,.154,slate)
  if(near){
    f.panel(0,.137,f.w,H-.136,0x99b3b8,.012,'glass')
    f.panel(0,.087,f.w,H+.045,white,-6.542,A.plaster,[0,0,f.w/4,1.2])
    f.box(f.w/2,.055,f.w,.091,6.566,0xd4b68f,-3.263,A.oak)
    f.box(f.w/2,H+.006,f.w,.163,6.568,white,-3.265,A.cast,4,true)
    for(const u of [0,f.w])f.box(u,2.214,.128,4.361,6.654,cement,-3.227)
    for(let j=0;j<n;j++){
      const u=(j+.5)*g
      f.box(u,4.175,1.121,.064,.151,0xfff0cc,-2.682)
      if(j%3===0)f.box(u,2.228,.191,4.456,.293,wall,-2.177)
      if(j%4===0){
        f.box(u,2.173,1.821,2.373,.089,0x8f6845,-6.446)
        f.panel(u-.837,1.089,1.674,2.172,0xf5dbb6,-6.39)
        f.panel(u-.718,1.171,1.026,1.656,[0x405e6c,0x713b3a,0x374443][j%3],-6.355)
        f.panel(u-.227,1.384,.921,1.217,0xbb7447,-6.339)
      }
    }
  }else f.panel(0,.129,f.w,H,glass,.019,A.curtain,[0,0,n/4,1])
  for(let j=0;j<=n;j++){
    const u=j*g
    f.box(u,2.216,j%2?.058:.11,4.368,.123,slate,.05)
    if(near&&j%2===0)f.box(u,2.224,.072,4.408,.087,metal,.118)
  }
  f.box(f.w*.5,2.796,f.w,.102,.127,slate,.044)
  if(isWest)return
  const u=f.w*.5
  f.sign(u,4.514,13.325,.557,'M A L M Ö    K O N S T H A L L','#b8b8b0','#253136',.136,'bold',27)
  for(let j=0;j<2;j++){
    const x=(j?2.45:6.55)*g
    f.box(x,1.413,3.437,2.833,.209,slate,.132)
    for(const d of [-1,1]){
      const l=x+d*.821
      f.panel(l-.77,.088,1.54,2.601,0x8b9089,.246,A.reflection,pane(j+1))
      f.panel(l-.766,1.016,1.541,.071,white,.268)
      if(!near)continue
      f.box(x+d*.117,1.359,.044,1.343,.052,metal,.299)
      f.panel(l-.114,1.47,.273,.383,white,.287)
    }
    const p=f.pt(x,.481)
    if(near){
      b.flat(p[0],.014,p[1],3.718,.942,f.angle,slate,A.cast)
      b.strip(f.pt(x,1.065),f.pt(x,4.67),.017,.373,cement,A.cast)
      b.flat(...f.at(x,.026,.841),.822,.453,f.angle,white,A.street,[.009,.008,.492,.492])
      for(let d=-1;d<=1;d++)b.strip(f.pt(x+d*.113,1.064),f.pt(x+d*.113,4.67),.022,.025,0x535553)
    }
  }
  for(const s of [-1,1]){
    const x=u+s*6.858
    f.box(x,2.036,1.744,3.634,.157,white,.208)
    f.panel(x-.826,.276,1.651,3.521,s===-1?0x2a433b:0xab4228,.294)
    for(let i=0;i<15;i++){
      const d=cos(i*.31)+.17
      f.beam(x-.527*d,.55+i*.19,x+.626,1.313+i*.135,.031,0xf3ddad,.304)
    }
  }
}

function hanse(b,q,near){
  const h=13.538
  // The short returns on both sides of the brick block are taller
  // than the covered link behind the narrow middle stretch.
  const edge=elevation(b,q.ring[20],q.ring[15])
  const footprint=[...q.ring.slice(11,22),[3.243,1524.509],[6.682,1526.338],[9.248,1520.941]]
  b.extrude(footprint,0,h,brick,A.bond,3.4,0x956447)
  ridge(b,...edge.pt(edge.w*.5,-5.985),edge.w+.36,12.554,edge.angle,h,4.275,0xcf9d7c,oxide)
  for(const k of [12,14,15,16,17,18,19,20]){
    const f=front(b,q,k),n=max(1,round(f.w/2.917)),g=f.w/n,u=f.w*.5
    f.panel(0,0,f.w,.981,granite,.029,A.dressed,[0,0,f.w/3,.367])
    f.lip(u,h-.322,f.w+.037,.147,.162,oxide)
    f.lip(u,5.206,f.w+.06,.167,.122,0xb67558)
    for(let j=0;j<n;j++){
      const x=(j+.5)*g,entry=k===17&&abs(x-u)<2.477
      for(let i=0;i<3;i++){
        if((entry&&i===0)||(k===20&&j===1))continue
        const large=i===0,w=min(large?1.664:1.482,g-.689),y=1.617+i*3.737
        casement(f,x,y,w,large?2.941:2.556,near,0xa8684b,large?.397:.193,.047,j+i,1)
      }
      if(near&&j%3===0)f.box(j*g+.105,h*.5,.087,h,.092,roofColor,.19)
    }
    if(k===17){
      f.arch(u,.023,4.162,4.278,1.986,0x432e24,.058,A.oak,14)
      f.arch(u,.023,3.994,4.194,1.914,0x222623,.076,-1,14)
      f.voussoirs(u,2.274,2.108,2.081,.341,0x975139,.123,23)
      f.sign(u,4.776,2.772,.604,'S M A K','#a92222','#ffefdf',.167,'bold',31)
      f.box(u,1.529,2.806,3.058,.132,teak,.152)
      f.panel(u-1.281,.058,2.562,2.877,glass,.224,A.curtain)
      f.box(u,1.516,.127,3.032,.061,teak,.24)
      if(near){
        for(const s of [-1,1])for(let i=0;i<4;i++)f.box(u+s*(1.526+i*.127),1.097,.031,2.194,.036,black,.209)
      }
    }
    if(k===20){
      const x=1.385*g
      f.box(x,7.338,1.812,10.629,.236,white,.179)
      for(let j=0;j<2;j++){
        const text=j?'KONSTHALL':'MALMÖ'
        for(let l=0;l<text.length;l++){
          f.sign(x-.41+.827*j,11.347-.884*l,.782,.891,text[l],'#e9eadf','#202322',.318,'bold',28)
        }
      }
      for(let j=0;j<8;j++){
        f.box(u,h+.226+j*.524,f.w*(1-j/8),.54,.675,brick,.053,A.bond)
        f.box(u,h+.475+j*.524,f.w*(1-j/8)+.065,.077,.714,oxide,.053)
      }
    }
  }
}
const roofColor=0x454947
export function gallery(b,q,near){
  const main=[...q.ring.slice(0,11),[16.375,1516.019],[16.094,1517.31],...q.ring.slice(21)]
  b.surface([main],top,slate,A.roof,3.615)
  for(let i=0;i<q.ring.length;i++){
    if(i>10&&i<21)continue
    const f=front(b,q,i),w=f.w
    if(i===0||i===25){southGlazing(b,f,near,i===0);continue}
    if(i!==1)f.panel(0,.004,w,top+.061,wall,0,A.cast,[0,0,w/4.148,1.284])
    f.lip(w*.5,top+.019,w+.065,.118,.123,metal,.046)
    if(i===1){
      roofLight(b,f,near)
      // The flank returns *into* the gallery around the former elm.
      const x=39.128
      for(const [l,r] of [[0,x-2.449],[x+2.449,w]]){
        f.panel(l,0,r-l,top,wall,0,A.cast,[0,0,(r-l)/4.148,1.284])
        if(near){
          const n=round((r-l)/2.55)
          for(let j=0;j<n;j++)f.panel(l+j*(r-l)/n,0,.022,top,0x777b78,.01)
          for(let j=0;j<7;j++)f.panel(l,.743*j,r-l,.018,0x8e9089,.016)
        }
      }
      for(const s of [-1,1])b.wall(f.pt(x+s*2.449),f.pt(x,-.745),0,top,wall,A.cast)
    }
    if(i===8)f.panel(.184,.722,w-.367,3.463,glass,.029,A.curtain,[0,0,2.276,.945])
    if(i>=23){
      f.lip(w*.5,top*.659,w*.721,.071,.089,metal)
      f.panel(.74,.138,w-1.261,top*.59,slate,.081,A.curtain,pane(i))
    }
  }
  const link=[q.ring[21],[16.094,1517.31],[16.375,1516.019],q.ring[10],q.ring[11],[9.248,1520.941],[6.682,1526.338],[3.243,1524.509]]
  b.extrude(link,0,4.294,glass,A.curtain,7.738,roofColor)
  hanse(b,q,near)
}

const scene=[-56.812,1534.321],stones=[[-42.21,1545.798,11.582],[-39.382,1546.442,12.137],[-36.505,1545.836,11.934]]
const jets=[-25.331,1535.078]
function ensemble(b,q,near){
  // Three independently curved spines, each with a twisting elliptical
  // profile. The bronze is brighter on the upper edge of each rib.
  for(const [j,[x,z,H]] of stones.entries()){
    const n=near?13:7,m=near?65:19
    b.post(x,.014,z,.26,.922,granite,n,1.015,true)
    const p=(k,i)=>{
      const t=k/m,a=i*TAU/n+8.934*t+j*.453
      const u=x+.429*sin(7.499*t+j)+.216*sin(t*24.71-j)
      const v=z-.345*cos(11.57*t+j)-.127*sin(22*t+j)
      const r=.881+.172*sin(31*t+j)+.077*sin(t*132)-.273*cos(t*PI)*cos(t*PI)
      return [u+cos(a)*r,.154+t*H+.265*sin(a)*sin(13*t+j),v+sin(a)*r*.744]
    }
    for(let i=0;i<n;i++){
      for(let k=0;k<m;k++){
        const c=tint(brass,.842+.192*cos(i*TAU/n+6.6+k*.412)-.137*cos(k*2.114))
        b.face(p(k,i),p(k,i+1),p(k+1,i+1),p(k+1,i),c)
      }
      b.face(p(m,i),p(m,i+1),p(m,0),null,brass)
    }
  }
}

function openStage(b,q,near){
  const [x,z]=scene
  lathe(b,x,z,[[.012,8.448],[.283,8.448],[.32,8.923],[.491,8.923]],wall,A.cast,near?64:32,1,0,3.664)
  lathe(b,x,z,[[.041,8.453],[.269,8.453]],0x81847d,-1,near?64:32)
  ellipse(b,x,.491,z,8.923,8.923,0,0xe1e0cf,A.cast,near?64:32)
  const [a,c]=jets
  ellipse(b,a,.019,c,3.106,3.106,0,0xb6b9b4,A.water,near?28:16)
  for(let i=0;i<17;i++){
    const r=i>10?1.174:2.477,d=i>10?i*TAU/6:i*TAU/11
    const u=a+r*cos(d),v=c+r*sin(d)
    if(near){
      b.post(u,.012,v,.011,.116,0x67665f,7,.133,true)
      b.flat(u,.025,v,.093,.093,.082,black)
    }
    stream(b,u,v,d+PI,.041,.016,.274+.057*(i*7%13),.128,.021,near?6:3)
  }
  stream(b,a,c,PI,.041,.019,1.577,.25,.041)
  if(near){
    for(let j=0;j<5;j++){
      const d=j*TAU/5+.324
      for(const s of [-1,1]){
        const v=d+.248*s
        b.face([a+cos(d)*3.392,.021,c+sin(d)*3.392],[a+cos(v)*4.464,.021,c+sin(v)*4.464],
          [a+cos(v+.194*s)*3.118,.021,c+sin(v+.194*s)*3.118],null,0xd3d1c3,A.cast)
      }
    }
  }
}

export function fairground(data,nav,claim,q,add){
  for(const [x,z,h] of stones)fixture(data,nav,q,x,z,.187,1.897,1.782,h)
  claim({name:'Konsthallstorget • Points of View',x:-39.376,z:1546.44,l:-43.795,r:-35.28,t:1543.93,d:1547.737},ensemble,356,65)
  const [x,z]=scene
  const p=(a,r)=>from(x,z,a,0,r)
  nav.insert([Array.from({length:48},(_,i)=>p(-i*TAU/48,8.923))],0,.491,'fixture')
  // Register one sitting location per sector of White's circular stage.
  // The collision map is the continuous disc, including between seats.
  const places=data.builtSeats??=[]
  for(let i=0;i<24;i++){
    const a=TAU*i/24
    const [u,v]=p(a,8.662)
    places.push({x:u,z:v,a,h:.495})
  }
  claim({name:'Konsthallstorget • Öppen scen',x:-43,z:1534.5,l:-67,r:-20,t:1523,d:1546},openStage,211,45)
  for(const [u,v,h] of [[-21.64,1512.05,9.413],[-31.639,1512.975,11.36],[-46.173,1513.417,10.367],
     [-5.334,1541.722,8.96],[-76.046,1529.857,12.842],[-6.467,1521.68,9.487],[26.144,1552.091,9.477]]){
    add('tree',u,v,.186,.48,.48,h)
  }
  for(const [u,v] of [[-73.66,1510.939],[-48.714,1550.058],[-10.227,1536.667]])add('lamp',u,v,1.2,.162,.162,6.214)
  for(let i=0;i<4;i++)add('bicycle_parking',-75.91,1534.888+i*2.24,PI*.49,1.838,1.665,1.209)
  // Access to Smak is on S:t Johannesgatan rather than Munkgatan.
  tables(data,nav,claim,q,'S:t Johannesgatan • Smak',cafe=>{
    cafe(17,[2.189,5.641,17.402,20.455],[.582,21.944],0xd7cbb4,[7.575,'SMAK'],0x905334,1.09)
  })
}
