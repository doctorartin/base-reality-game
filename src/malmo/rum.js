// Four individual slate basins at the surveyed fountain nodes. Copper
// silhouettes interpret the 1958 Kulspel group and its restored jets.
import {from} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front} from './heritage.js'
import {elevation,ellipse,sphere} from './detail.js'
import {stream,fixture} from './streetcraft.js'
import {perennial} from './herbarium.js'

const {PI,sin,cos}=Math
const black=0x323532,grey=0x575955,cream=0xece3d0,umber=0x604836,
  slate=0x545450,red=0xad3928,dove=0x9bc4b2,sand=0xdfbe90
const old=[[-41.12,1058.074],[-42.33,1042.512],[-26.076,1056.649],[-26.762,1041.488]]
const table=[[-32.193,1081.44],[-32.193,1084.513],[-19.297,1103.203],[-31.078,1091.704]]
const tennis=[[-17.004,1100.265],[-20.28,1099.352]]
const caged=[[-45.64,1069.742],[-23.751,1068.568],[-41.411,1102.332],
  [-19.379,1088.84],[-38.047,1122.21],[-18.211,1126.61]]
const barrels=[[-45,1046.873],[-44.817,1054.819],[-22.274,1047.11],[-22.52,1054.872],
  [-46.781,1063.138],[-25.406,1066.11],[-20.14,1064.302],[-41.843,1074.181],
  [-21.413,1076.314],[-42.664,1085.93],[-19.433,1083.271],[-38.426,1093.473],
  [-43.806,1097.872],[-16.122,1091.043],[-39.062,1107.648],[-15.103,1106.549],
  [-37.442,1112.883],[-28.891,1110.021],[-32.42,1129.162],[-19.401,1120.681]]
const benches=[[-39.21,1065.642],[-29.996,1064.028],[-39.736,1074.257],
  [-26.717,1073.624],[-37.026,1085.785],[-21.66,1084.051],[-40.044,1094.053],
  [-18.489,1093.836],[-16.222,1118.446],[-33.154,1112.607],[-24.554,1125.693]]
const angle=.0778,brass=0xb48e59,copper=0x476953
const chess=[-27.658,1117.691]
function forms(b,x,z,j,near){
  const n=near?20:9
  const loop=(a,k,p)=>{
    const u=a[k],v=a[(k+1)%a.length]
    b.link(u,v,p,copper,near?7:4)
  }
  b.post(x,.486,z,.456,.284,0x456051,8,.192)
  if(j===0){
    // Curled open sphere.
    for(let i=0;i<5;i++){
      const a=i*PI/5
      const ring=Array.from({length:n},(_,k)=>{
        const t=2*PI*k/n,r=.668*sin(t)
        return [x+r*cos(a),1.551+.679*cos(t),z+r*sin(a)]
      })
      for(let k=0;k<n;k++)loop(ring,k,.043)
    }
    sphere(b,x,1.446,z,.288,.278,.288,brass,near?5:3)
  }else if(j===1){
    const t=j*2.351
    b.box(x,1.487,z,.858,1.144,.261,copper,t,A.oxidized)
    for(let k=0;k<4;k++){
      const [u,v]=from(x,z,t,k%2?.359:-.359)
      b.box(u,1.114+k*.286,v,.516,.175,.587,k%2?0x597156:0x5c6551,t,A.oxidized)
    }
  }else{
    for(let i=0;i<3;i++){
      const turn=i*PI/3
      const ring=Array.from({length:n},(_,k)=>{
        const t=2*PI*k/n
        const r=(.288+.18*j*.5+.186*cos(t*2+(j-2)*1.982))*sin(t)
        return [x+cos(turn)*r,1.476+cos(t)*(.534+i*.129),z+sin(turn)*r]
      })
      for(let k=0;k<n;k++)loop(ring,k,j===2?.114:.086)
    }
    sphere(b,x,1.392,z,.231,.235,.216,copper,near?5:3)
  }
  if(near){
    for(let i=0;i<3;i++){
      const a=i*PI*.667+j
      stream(b,x,z,a,1.809,.541,.287,1.034,.020,8)
      const u=x+1.031*cos(a),v=z+1.031*sin(a)
      ellipse(b,u,.558,v,.099,.081,0,0x80a1a1,A.jet,10)
    }
  }
}
function pools(b,q,near){
  for(const [j,[x,z]] of old.entries()){
    const W=2.956
    b.box(x,.104,z,W+.191,.194,W+.191,0x92908b,angle,A.granite)
    b.box(x,.321,z,W,.341,W,slate,angle,A.dressed)
    for(const k of [-1,1]){
      const [u,v]=from(x,z,angle,0,k*1.391)
      b.box(u,.53,v,W,.181,.212,0x6a6b63,angle,A.granite)
      const [l,h]=from(x,z,angle,k*1.391,0)
      b.box(l,.531,h,.21,.182,W-.318,0x6a6b63,angle,A.granite)
    }
    b.flat(x,.542,z,2.597,2.603,angle,0x6e9495,A.reflection)
    forms(b,x,z,j,near)
  }
}
function flowers(b,q,near){
  for(const i of [2,3]){
    const f=front(b,q,i),n=i===2?7:5
    for(let j=0;j<n;j++){
      if(j===1||j===2)continue
      const u=.633+j*1.233
      const [x,z]=f.pt(u,.727)
      f.box(u,.329,1.162,.582,.731,0xac825b,.727,A.oak,1.416,true)
      f.box(u,.641,1.096,.069,.669,black,.733)
      if(!near)continue
      for(const y of [.107,.294,.468])f.panel(u-.584,y,1.167,.044,0x594534,1.103)
      perennial(b,x,z,f.angle,1.173,.65,.532+.232*sin(j*13.463),j%3,true,.626,j)
      for(const k of [-1,1]){
        const [u0,v0]=f.pt(u+k*.243,1.337)
        b.post(u0,.042,v0,.29,.151,grey,7,.213)
        perennial(b,u0,v0,f.angle,.417,.356,.413,(j+1)%3,false,.315)
      }
    }
  }
}
function ping(b,x,z,a,near){
  const f=elevation(b,from(x,z,a,-1.37),from(x,z,a,1.37))
  for(const u of [.526,2.214]){
    f.box(u,.417,.126,.738,1.236,grey,0,A.cast)
    f.box(u,.087,.424,.093,1.412,stone,0,A.granite)
  }
  f.box(1.37,.749,2.74,.092,1.525,0x32564a,0,A.plaster,1.514,true)
  b.box(x,.894,z,.014,.194,1.773,0x2d3b39,a)
  if(!near)return
  b.box(x,.991,z,.026,.023,1.78,cream,a)
  for(const k of [-.745,0,.745]){
    const [u,v]=from(x,z,a,0,k)
    b.flat(u,.8,v,2.741,.021,a,cream)
  }
  for(const k of [-1,1]){
    const [u,v]=from(x,z,a,1.351*k)
    b.flat(u,.8,v,.025,1.509,a,cream)
  }
}
const stone=0x9ca396
function cafeTable(b,x,z,a,near,j){
  const f=elevation(b,from(x,z,a,-.934),from(x,z,a,.934))
  f.box(.934,.801,1.881,.102,.794,umber,0,A.oak,1.741,true)
  const colour=j%2?red:dove
  for(const u of [.227,1.645]){
    f.box(u,.414,.126,.753,.609,colour,0,A.cast)
    f.box(u,.119,.201,.106,.714,colour)
  }
  if(near)for(let k=0;k<5;k++)f.box(.934,.858,1.871,.031,.148,sand,(k-2)*.158,A.oak)
}
function meeting(b,q,near){
  const [x,z]=chess
  b.flat(x,.039,z,8.678,8.679,angle,0xb19d83,A.gravel,[0,0,3.717,3.717])
  const s=.92
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    const [u,v]=from(x,z,angle,(i-3.5)*s,(j-3.5)*s)
    b.flat(u,.045,v,s,s,angle,(i+j)%2?0x586967:0xe6d6ad,A.concrete)
  }
  for(const [j,[e,k]] of table.entries())cafeTable(b,e,k,angle+PI/2,near,j)
  for(const t of tennis)ping(b,...t,PI/2-.229,near)
  for(const [i,[u,v]] of caged.entries()){
    b.post(u,.018,v,.827,.989,i%2?0x926852:0x817564,near?14:7,1.062)
    b.post(u,.813,v,.153,1.068,0x9c9382,near?14:7,1.068)
    b.post(u,.921,v,.069,1.023,0x433422,near?14:7)
    if(near)for(let k=0;k<9;k++){
      const a=k*2*PI/9
      perennial(b,u+.759*cos(a),v+.759*sin(a),a,.677,.318,.437,k%3,false,.976)
    }
  }
  for(const [i,[u,v]] of barrels.entries()){
    b.post(u,.03,v,.621,.494,i%3?0x886049:0x65665c,near?11:6,.562)
    b.post(u,.604,v,.113,.579,0x866d51,near?11:6,.597)
    if(near){
      b.post(u,.294,v,.047,.542,grey,11)
      perennial(b,u,v,angle,.897,.781,.694,i%3,true,.681,i,i%2?0xffcd6d:0xf9ebe6)
    }
  }
}

export function publicRooms(data,nav,claim,add){
  const block=(...a)=>fixture(data,nav,null,...a)
  for(const [x,z] of old)block(x,z,angle,3.126,3.115,1.676)
  claim({name:'Kulspel',x:-34,z:1049.5,l:-44,r:-24,t:1039,d:1060},pools,181,54)
  const q=data.houses.find(q=>q.id===910304)
  for(const i of [2,3]){
    const f=front(null,q,i),n=i===2?7:5
    for(let j=0;j<n;j++){
      if(j===1||j===2)continue
      block(...f.pt(.633+j*1.233,.799),f.angle,1.17,1.411,.819)
    }
  }
  claim({name:'Davidshall · blomsterhandel',x:q.x,z:q.z,l:q.l-2,r:q.r,t:q.t,d:q.d+2,
    get covered(){return q.covered}},(b,_,near)=>flowers(b,q,near),133,52)
  for(const [x,z] of table){
    const a=angle+PI/2
    block(x,z,a,1.872,.797,.84)
    for(const k of [-1,1])add('bench',...from(x,z,a,0,.974*k),k>0?a:a+PI,1.923,.441,.509,{picnic:true})
  }
  for(const p of tennis)block(...p,PI/2-.229,2.749,1.517,.942)
  for(const [i,[x,z]] of caged.entries())add('tree',x,z,0,1.971,1.971,6.178+i%4,{garden:true,variety:1})
  for(const p of barrels)block(...p,angle,1.02,1.021,.874)
  for(const [i,p] of benches.entries())add('bench',...p,angle+(i%2===0?PI:0),1.983,.53,.937,{paint:dove})
  claim({name:'Sommartorg',x:-32.294,z:1079.124,l:-54,r:-8,t:1026,d:1132},(b,q,near)=>{
    // OSM 29920699 is the old asphalt plot, inside the surrounding setts.
    const corners=[[-53.6,1029.4],[-45.7,1131.5],[-11,1128.8],[-18.9,1026.7]]
    b.surface([corners],.013,0xcac8c3,A.road,5.384)
    for(let i=0;i<4;i++){
      const left=corners[i],right=corners[(i+1)%4]
      b.strip(left,right,.022,.27,0x948979,A.granite)
    }
    meeting(b,q,near)
  },266,64)
}

