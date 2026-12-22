// Magistratsparken. The small metal installations are an original set
// of seven variations on the spiral, based on the city's play inventory.
// Dimensions within the mapped play area are approximations in metres.
import {from} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,ellipse,ridge,lathe} from './detail.js'
import {casement,front} from './heritage.js'
import {fixture} from './streetcraft.js'
import {studio} from './park-bronzes.js'
const {cos,sin,PI}=Math
const TAU=2*PI
const steel=0xcecebf,chrome=0xd9ddd8,post=0x5c6461,dark=0x3c4748,wood=0xa77847,
  brick=0xeddec7,sand=0xcfbd95,orange=0xd36c39,rust=0xa84229,rubber=0x282e2d,
  bronze=0x537065,light=0xeadec1,pale=0xb9a296,lemon=0xffd981,rock=0xadaca2

// Each layout is contained in the playground west or east of the park
// path. Keep a direct route through to the gallery along the mapped bend.
const stands=[
  [-62.424,1451.335,3.664,.385,4.27,1.944,1.954],
  [-53.732,1452.758,2.795,1.723,1.658,1.676,2.548],
  [-64.215,1461.131,3.122,-1.082,1.254,4.014,1.608],
  [-54.666,1464.359,4.23,1.414,2.923,2.843,2.279],
  [-54.411,1475.032,2.674,.537,.745,3.554,2.384],
  [-36.021,1466.926,3.431,.083,3.737,1.122,1.524],
  [-38.635,1481.587,2.572,.348,2.321,2.32,1.246]
]
const swings=[[-48.715,1447.462,3.25,.182,true],[-32.463,1472.589,2.953,-1.469,false]]

function spiral(b,vals,i,near){
  const [x,z,r,a,w,d,h]=vals
  const p=(u,y,v)=>{const[e,s]=from(x,z,a,u,v);return [e,y,s]}
  const pitch=near?84:36
  const k=near?6:4
  const link=(u,v,R=.047)=>b.link(u,v,R,steel,k)
  function coil(n,pt,c=chrome,t=.052){
    let u=pt(0)
    for(let i=1;i<=n;i++){
      const v=pt(i/n)
      b.link(u,v,t,c,k)
      u=v
    }
  }
  ellipse(b,x,.057,z,r,r,a,i%2?rust:orange,A.cast,near?24:12)
  if(i===0||i===2){
    // A horizontal steel worm and a half-hoop ladder.
    const turns=i?5.5:6.5,R=h*.48
    const tunnel=(u,y,d)=>i?p(u,y,d):p(d,y,u)
    coil(pitch,t=>tunnel(R*cos(t*TAU*turns),R+.071+R*sin(t*TAU*turns),4.055*(t-.5)))
    for(const s of [-1,1])link(tunnel(s*R*.751,.35,-2.015),tunnel(s*R*.751,.35,2.015),.042)
    return
  }
  if(i===1){
    b.post(x,.034,z,h,.079,post,8,.073,true)
    coil(pitch,t=>p(.81*cos(TAU*t*4),.072+t*h,.81*sin(TAU*t*4)))
    for(let j=0;j<=4;j++)link(p(0,h*j/4,0),p(.81,h*j/4,0))
    return
  }
  if(i===3){
    b.post(x,.046,z,h*.669,.123,steel,8)
    for(let j=0;j<6;j++){
      const a=TAU*j/6
      coil(near?19:8,t=>{
        const R=.712*(1-cos(t*TAU)),S=.54*sin(t*TAU),y=.126+.514*t+h*.697*sin(t*PI)
        return p(R*cos(a)-S*sin(a),y,R*sin(a)+S*cos(a))
      },j%2?steel:chrome,.063)
    }
    return
  }
  if(i===4||i===5){
    const base=i===4?0:.134
    const pose=(u,v)=>i===4?p(0,u,v):p(v,u,.26*sin(u))
    coil(near?40:20,t=>pose(h*(.5+.47*sin(2*t*TAU))+base,3.58*(t-.5)),chrome,.077)
    for(let j=0;j<=4;j++){
      const d=(j*.25-.5)*3.58
      link(pose(0,d),pose(h*.5+base,d),.047)
    }
    return
  }
  b.post(x,.014,z,h,.071,post,7)
  coil(pitch,t=>p((1-t)*1.153*cos(TAU*4*t),.046+t*h,(1-t)*1.153*sin(TAU*4*t)),chrome,.07)
}
export function cradle(b,[x,z,w,a,basket],near){
  const f=elevation(b,from(x,z,a,-w*.5),from(x,z,a,w*.5))
  const h=2.721
  ellipse(b,x,.046,z,2.312,2.915,a,sand,A.gravel,near?18:10)
  f.line(-.094,h,0,w+.09,h,0,.094,steel,6)
  for(const u of [0,w]){
    for(const s of [-1,1])f.line(u,.046,s*.979,u,h,0,.068,post,6)
    f.line(u,.566,-.781,u,.566,.781,.049,steel,5)
  }
  const m=w*.5,V=basket?.55:.261
  for(const s of [-1,1]){
    for(const j of [-1,1])f.line(m+.922*s,h,0,m+V*s,.605,.298*j,.019,post,4)
  }
  if(basket){
    lathe(b,x,z,[[.438,.388],[.571,.716],[.668,.742],[.702,.622],[.604,.54]],rubber,-1,16)
    if(near)for(let i=0;i<8;i++){
      const t=i*PI/8
      f.line(m+.658*cos(t),.559,.658*sin(t),m-.658*cos(t),.559,-.658*sin(t),.019,dark,5)
    }
  }else{
    f.box(m,.598,.681,.079,.634,rubber)
    f.box(m,.78,.681,.425,.062,rubber,-.317)
  }
}
function playground(b,q,near){
  for(const [i,t] of stands.entries())spiral(b,t,i,near)
  for(const p of swings)cradle(b,p,near)
  const x=-60.231,z=1470.879
  ellipse(b,x,.059,z,2.691,2.73,0,sand,A.gravel)
  lathe(b,x,z,[[.037,2.754],[.235,2.754],[.235,2.503],[.034,2.503]],wood,A.oak,14)
  if(near)for(let i=0;i<6;i++)b.post(x+.446*cos(i*.57),.059,z+.254*sin(i*.57),.139,.231,sand,6,.138,true)
}

export function pavilion(b,q,near){
  const h=q.h,f=front(b,q,0),d=front(b,q,1).w
  b.extrude(q.ring,0,h,lemon,A.plaster,4)
  ridge(b,...f.pt(f.w*.5,-d*.5),f.w+.652,d+.537,f.angle,h,3.673,0xb98a69,lemon,A.pantile,5.33)
  for(let i=0;i<4;i++){
    const wall=front(b,q,i),n=i%2?6:11,g=wall.w/n
    wall.panel(0,.01,wall.w,.942,rock,.021,A.dressed,[0,0,wall.w/3,.447])
    wall.lip(wall.w*.5,h-.036,wall.w+.44,.233,.31,light,.012,true)
    wall.lip(wall.w*.5,4.188,wall.w,.126,.133,light,.019,true)
    for(let j=0;j<n;j++){
      const x=(j+.5)*g,entry=i%2===0&&j===5
      for(let k=0;k<2;k++){
        if(entry&&k===0)continue
        casement(wall,x,1.338+k*3.284,1.594,2.092,near,light,.173,.016,i+j)
      }
      if(entry){
        wall.box(x,1.582,2.452,3.164,.415,light,.119,A.plaster)
        wall.panel(x-1.026,.061,2.052,2.993,0x4a533e,.333,A.oak)
        wall.lip(x,3.307,2.89,.155,.996,dark,.013,true)
        for(const s of [-1,1])wall.panel(x-.426+s*.49,1.396,.836,1.474,0x8c928e,.352,A.reflection)
      }
    }
    if(near)for(const x of [.322,wall.w-.322])wall.box(x,h*.5,.148,h,.192,post,.129)
  }
  for(const u of [-8.736,8.736])f.box(f.w*.5+u,h+3.377,1.114,3.043,1.075,brick,-d*.48,A.bond,2.795)
}

function parkPieces(b,q,near){
  const {x,z,a,harvest}=q
  const r=harvest?.693:.351,h=harvest?.681:1.886
  b.box(x,.085,z,r*2+.296,.174,r*2+.325,rock,a,A.cast)
  b.box(x,h*.489+.122,z,r*2,h,r*2,rock,a,A.granite)
  b.box(x,h+.161,z,r*2+.146,.136,r*2+.147,pale,a,A.dressed)
  const art=studio(b,q,near,h+.195,1.281)
  if(harvest){
    for(const s of [-1,1]){
      const leg=[.113*s,.587,.061*s]
      art.bone([s*.214,0,.231*s],leg,.082,.141,bronze)
      art.bone(leg,[s*.117,.935,.03],.112,.139,bronze)
      art.arm([s*.207,1.305,.222],[s*.414,1.499,.328],[s*.166,1.931,.188],1.085)
    }
    art.bone([0,.851,0],[0,1.386,.194],.248,.225)
    art.sculptureHead(-.036,1.541,.208,1.067)
    for(let j=0;j<(near?11:3);j++){
      const u=cos(j*.536)*.139,v=sin(j*.536)*.097
      art.bone([-.718,1.843+u,v],[0,1.895+u*.635,.173+v],.099,.044)
      art.bone([0,1.895+u*.635,.173+v],[.641,2.101+u,.274+v],.044,.076)
    }
  }else{
    art.oval(0,.158,0,.37,.229,.19,bronze)
    art.oval(0,.344,0,.253,.161,.183,bronze)
    art.sculptureHead(0,.556,0,1.213)
  }
}

export function magistrat(data,nav,claim,add){
  for(const [x,z,r,a,w,d,h] of stands)fixture(data,nav,null,x,z,a,w,d,h)
  for(const [x,z,w,a] of swings)fixture(data,nav,null,x,z,a,w+.091,1.713,2.753)
  fixture(data,nav,null,-60.231,1470.879,0,4.278,4.281,.238)
  claim({name:'Spirallekplatsen',x:-48.2,z:1464.1,l:-71,r:-25,t:1442,d:1488},playground,159,38)
  for(const [x,z,a] of [[-65.566,1444.861,-.213],[-51.351,1444.049,-.27],[-64.221,1471.065,1.515],
    [-46.577,1484.853,2.982],[-43.116,1486.34,2.948],[-30.283,1462.853,-.936]]){
    add('bench',x,z,a,1.946,.56,.915)
  }
  for(const [x,z,h] of [[-70.04,1450.97,9.74],[-71.614,1468.26,10.481],[-51.142,1441.016,9.697],[-55.677,1484.22,10.946],
    [-33.422,1456.477,8.213],[-33.819,1478.365,8.117],[-23.081,1450.647,11.291],[-68.975,1425.337,11.764],
    [-68.253,1399.18,13.512],[-81.193,1395.392,8.761],[-66.13,1363.997,12.519],[-53.333,1361.291,8.938],
    [-33.744,1376.341,9.228],[-15.163,1381.745,13.751],[-5.223,1395.848,8.722],[-12.117,1429.128,12.58]]){
    add('tree',x,z,.335,.47,.47,h)
  }
  for(const [x,z,a,harvest,name] of [[-53.683,1346.62,-.166,true,'Skörd'],[-106.136,1536.45,.971,false,'Pehr Henrik Ling']]){
    const span=harvest?1.433:.783
    fixture(data,nav,null,x,z,a,span,span,3.369)
    claim({name,x,z,a,l:x-1,r:x+1,t:z-1,d:z+1,harvest},parkPieces,221,35)
  }
}
