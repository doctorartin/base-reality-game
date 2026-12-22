// Kapellryggen. Each lamellhus is long enough to show four repeating
// entrance groups. The rendered ends, stairs and paired balconies are
// independent of the garden plantings between them.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,pane,awningDoor} from './heritage.js'
import {roof} from './facades.js'
import {fixture,sconce} from './streetcraft.js'
import {elevation,ellipse} from './detail.js'
import {cradle} from './magistrat.js'

const {PI,abs,cos,sin}=Math
const black=0x323631,green=0x446450,iron=0x535b5c,cream=0xece5ce,nickel=0xb3ada1,stone=0x958e83
const rows=[935650,335596,735799,126478]
function wall(b,q,near){
  const j=rows.indexOf(q.id)
  const plaster=[0xe9dfca,0xd4c19c,0xebe4da,0xe9e1d3][j]
  const trim=j===1?0x704834:green
  const wpaint=j>1?0x91a78a:0xdfdbc6
  b.extrude(q.ring,-.034,q.h+.034,plaster,A.plaster,4.521,iron)
  roof(b,q,{cover:0x494b4b,roofTile:A.roof},near)
  for(const i of [0,1,2,3]){
    const f=front(b,q,i),w=f.w,n=i%2?20:4,gap=w/n
    const entries=i===1
    f.panel(0,-.013,w,.932,0x9c9486,.02,A.dressed,[0,0,w/3.3,.28])
    f.lip(w*.5,q.h-.047,w,.158,.345,nickel,.013,true)
    f.panel(0,q.h-.292,w,.145,tint(iron,.815),.033)
    for(let k=0;k<n;k++){
      const u=(k+.5)*gap,W=gap*(k%5===2?.486:.616)
      const stair=entries&&k%5===2
      if(stair){
        const idx=3-Math.floor(k/5)
        const nr=j===0&&idx?String(1+idx*2):['A','B','C','D'][idx]
        f.panel(u-1.144,.013,2.288,2.895,0xb7aa8f,.057,A.dressed)
        awningDoor(f,u,1.916,.092,2.374,null,near,trim)
        f.lip(u,2.678,2.37,.102,.724,iron,.03,true)
        f.sign(u,2.726,.659,.276,nr,'#efeee7','#252929',.178,'600',23)
        if(near){
          sconce(b,f,u+1.353,2.068,.257,.122)
          f.box(u-.154,.059,2.283,.12,.663,stone,.339,A.granite)
        }
      }
      for(let m=0;m<4;m++){
        if(stair&&m===0)continue
        const hasDoor=m>0&&i===3&&(k%5===1||k%5===3)
        const h=hasDoor?2.206:stair?1.56:1.602,y=1.525+m*3.153-(stair?1.25:0)+(1.602-h)
        const width=stair?W*.665:W
        const l=u-width*.5
        if(near)f.panel(l-.071,y-.042,width+.142,h+.132,0x6d665c,.051)
        f.panel(l,y,width,h,0xf5f2ea,.074,A.sash,pane(k,m))
        if(near){
          f.lip(u,y-.059,width+.246,.085,.134,stone)
          for(const d of [l-.039,l+width-.025])f.panel(d,y,.063,h,wpaint,.107)
          f.panel(l+width*.311,y,.054,h,wpaint,.121)
          if(stair)f.panel(u-.027,y,.05,h,trim,.124)
        }
        if(!hasDoor)continue
        // Smooth folded metal aprons. Joints are inboard of the returns.
        const U=u+(k%5===1?.351:-.351)
        f.box(U,y-.15,2.814,.153,1.214,nickel,.606,A.concrete,2.6,true)
        f.panel(U-1.403,y-.079,2.806,.933,trim,1.195,A.cast)
        for(const s of [-1,1]){
          const x=U+s*1.396
          b.wall(f.pt(x,.036),f.pt(x,1.197),y-.079,.927,trim,A.cast)
          if(near)f.line(x,y+.93,.025,x,y+.93,1.209,.027,black,4)
        }
        if(near){
          f.lip(U,y+.922,2.833,.054,.059,black,1.158,true)
          for(let l=-3;l<=3;l++)f.panel(U+l*.349,y-.074,.013,.913,tint(trim,.627),1.209)
        }
      }
    }
    if(i===2||i===0){
      const road=i===2?'Nikolaigatan':'Kapellgatan'
      const sign=j>1?road+' '+(i===2?(j===2?'3':'5'):(j===2?'16':'18')):road
      f.sign(i===2?w-1.458:1.369,3.625,2.121,.376,sign,'#24425b','#edf1ec',.081,'600',23)
    }
    if(near&&w>42){
      for(const x of [.346,w*.243,w*.499,w*.751,w-.346]){
        f.line(x,.253,.103,x,q.h,.103,.059,0x777e76,5)
        f.line(x,.385,.103,x,.132,.286,.068,0x777e76,5)
      }
    }
  }
}
export const solHouses=Object.fromEntries(rows.map(id=>[id,wall]))

function springs(b,x,z,a,paint){
  const f=elevation(b,from(x,z,a,-.836),from(x,z,a,.836))
  f.box(.844,.571,1.107,.145,.38,paint)
  f.box(.476,.741,.438,.57,.084,paint)
  f.box(.878,.762,.059,.376,.377,iron)
  for(const s of [-1,1])f.box(.716,.397,.542,.114,.095,black,s*.311)
  const p=t=>f.at(.836+.151*cos(t),.082+t*.027,.148*sin(t))
  for(let j=0;j<20;j++)b.link(p(j*.8),p(j*.8+.8),.025,0x454954,4)
}
function climb(b,x,z,a,near){
  const f=elevation(b,from(x,z,a,-1.15),from(x,z,a,1.15))
  for(const s of [0,2.3])for(const v of [-1.128,1.128]){
    f.line(s,.052,v,s,2.325,v,.066,0x8c5431,5)
    f.box(s,2.343,.163,.077,.167,0x476166,v)
  }
  for(const v of [-1.128,1.128]){
    for(const y of [.611,1.239,2.19])f.line(0,y,v,2.3,y,v,.053,0x987048)
    for(let j=1;j<5;j++)f.line(.46*j,.067,v,.46*j,2.19,v,.014,0x434a4d,4)
  }
  if(near)for(let k=0;k<=8;k++)f.line(0,2.16,-1.07+k*.272,2.3,2.16,-1.07+k*.272,.032,0x558593,5)
}

export function kapellplan(data,nav,claim,add){
  const swings=[[253.668,1749.51,2.533,-.071,true],[256.687,1749.715,2.533,-.071,false],
    [259.71,1749.92,2.533,-.071,false]]
  for(const [x,z,w,a] of swings)fixture(data,nav,null,x,z,a,w+.097,1.816,2.74)
  const gym=[265.446,1761.251,.182]
  fixture(data,nav,null,...gym,2.338,2.326,2.343)
  const play=[[256.52,1763.159,-1.827,0x337095],[254.059,1762.826,-.893,0xd39844]]
  for(const [x,z,a] of play)fixture(data,nav,null,x,z,a,1.119,.694,.96)
  fixture(data,nav,null,259.983,1762.475,-.067,1.815,.638,.508)
  claim({name:'Kapellplan',x:274.24,z:1753.27,l:244,r:304,t:1739,d:1768},(b,q,near)=>{
    for(const s of swings)cradle(b,s,near)
    const [x,z,a]=gym
    ellipse(b,x,.036,z,2.619,2.672,a,0xd8bc8a,A.gravel,near?24:12)
    climb(b,...gym,near)
    for(const p of play){
      ellipse(b,p[0],.041,p[1],1.412,1.198,p[2],0xb29c72,A.gravel,near?19:10)
      if(near)springs(b,...p)
    }
    const f=elevation(b,[258.069,1762.374],[261.892,1762.59])
    const [X,Z]=f.pt(1.919)
    b.flat(X,.046,Z,3.994,3.612,f.angle,0xeccba2,A.gravel,[0,0,1.6,1.71])
    for(const u of [.021,3.812])f.box(u,.142,.135,.205,3.608,0x968166,.019,A.oak)
    for(const h of [-1.826,1.808])f.box(1.919,.142,3.983,.223,.126,0x968166,h,A.oak)
    for(const u of [1.32,2.47])f.box(u,.225,.112,.488,.371,0x775131)
    f.box(1.917,.487,1.815,.098,.638,0x916343,0,A.oak)
  },176,54)
  for(const [e,s,a] of [[266.98,1750.732,-1.214],[273.34,1762.158,2.51],[279.413,1752.573,.126],
    [290.697,1757.327,-.237],[291.443,1764.371,-2.706],[252.483,1754.368,.304]]){
    add('bench',e,s,a,1.943,.536,.993)
  }
  for(const r of rows.slice(0,3)){
    const q=data.houses.find(q=>q.id===r)
    const f=front(null,q,3)
    const a=f.angle
    const garden=(u,v)=>f.pt(u,v)
    for(const u of [8.681,24.281,39.889,55.931]){
      add('tree',...garden(u,5.483+(u%3)),a,.378,.378,8.5+u%3)
      add('tree',...garden(u+2.01,12.338),a,.338,.338,6.11+u%5)
      add('bench',...garden(u-1.228,8.618),a,1.912,.529,.918)
      add('bicycle_parking',...garden(u-5.156,15.711),a,1.733,1.671,1.315)
    }
    for(const u of [15.278,31.407,47.763])add('lamp',...garden(u-1.511,5.615),a,.177,.177,4.59)
    const beds=[]
    for(let i=0;i<4;i++){
      const u=f.w*(i+.5)*.25
      const center=garden(u,8.364)
      const [x,z]=center
      beds.push((b,near)=>{
        b.flat(x,.026,z,12.538,10.16,a,0x9ca763,A.lawn,[0,0,3.784,3.239])
        if(!near)return
        for(const v of [-1,1]){
          b.strip(garden(u-6.347,8.364+v*5.13),garden(u+6.347,8.364+v*5.13),.04,.177,0xaaa490,A.concrete)
          const line=[garden(u+6.244*v,3.184),garden(u+6.244*v,13.526)]
          b.rail(...line,.043,.423,.277,0x687740,A.lawn)
          b.strip(...line,.471,.314,0x6a764a,A.lawn)
        }
      })
      for(const v of [-1,1])fixture(data,nav,q,...garden(u+6.244*v,8.347),a,.277,10.235,.421)
    }
    const [x,z]=garden(f.w/2,8.314)
    claim({name:'Kapellryggen',x,z,l:x-32,r:x+32,t:z-7,d:z+7},(b,q,near)=>{
      for(const bed of beds)bed(b,near)
    },214,41)
  }
}

