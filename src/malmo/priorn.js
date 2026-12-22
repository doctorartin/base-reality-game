// From S:t Johannesplan to Pildammsvägen. The terminal slab has brick
// punching above shops. The western office is a framed, glazed block.
// The two should look distinct even from across the station square.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,pane,awningDoor} from './heritage.js'
import {roof} from './facades.js'
import {frontage,blade,storefront} from './retail.js'
import {fixture,sconce,blooms,crowdRail} from './streetcraft.js'
import {elevation,ellipse} from './detail.js'
import {cradle} from './magistrat.js'

const {PI,abs,min,max,round}=Math
const black=0x323535,iron=0x535b5c,cream=0xede4ce,nickel=0xb3ada1,stone=0x958e83
const trim=0x9d8b73,brown=0x67452e,terrace=0x626963
function eastShops(b,f,near){
  // The mapped convenience store and bakery are 36% and 12% along
  // the *inward* wall, respectively. Their signs face the station.
  const w=f.w,sep=w*.522,end=w*.754
  frontage(f,.233,sep-.307,3.54,'',near,{step:3.32,entry:.25,stock:'office',labelHeight:.47,frame:iron})
  frontage(f,sep,end-sep,3.54,'7-ELEVEN',near,{step:2.99,stock:'press',
    bg:'#f5ece1',fg:'#125743',frame:0x146641,labelHeight:.696})
  for(const [j,col] of [0xe76e20,0xd6462b,0x227653].entries()){
    f.panel(sep,3.385+j*.086,end-sep,.087,col,.412)
  }
  frontage(f,end,w-end-.233,3.54,'GATEAU',near,{step:3.08,stock:'bakery',
    bg:'#181c20',fg:'#fff9f0',frame:0x241e1b,labelHeight:.623})
  if(near){
    blade(b,f,end+1.6,2.846,.705,.641,'G','#282424','#fff4d8',true)
    f.sign(5.816,3.122,1.58,.363,'RÅDMANSGATAN 13','#343334','#fcf5e4',.421,'600',28)
  }
}

function abbedissan(b,q,near){
  const west=q.id!==908911,east=q.id===121809,newest=q.id===456299
  const H=q.h,height=west?4.058:3.711
  const col=!west?0xf9eddd:east?0xd4c0a5:newest?0xebe0cb:0xbdad99
  const tile=!west?A.bond:east?A.granite:newest?A.dressed:A.lintel
  b.extrude(q.ring,-.034,H+.027,col,tile,4.14,iron)
  roof(b,q,{cover:0x515459,roofTile:A.roof},near)
  for(const i of q.ring.keys()){
    const f=front(b,q,i),w=f.w
    if(w<2.74)continue
    const n=max(1,round(w/(west?2.894:2.617))),step=w/n
    const full=west||i>7||i===0
    const g=height
    f.lip(w*.5,H-.074,w,.171,.312,nickel,.013,true)
    f.panel(0,H-.367,w,.147,tint(iron,.815),.033)
    if(!west&&i===12)eastShops(b,f,near)
    else if(!west&&i===11){
      frontage(f,.116,w-.232,height-.234,'',near,{frame:0x195039,stock:'bakery',labelHeight:.539,step:2.51})
    }else{
      const entry=newest&&i===3||east&&i===4||!west&&i===15
      f.panel(0,-.021,w,g+.123,west?0x8c8278:0xaa927b,.031,A.dressed,[0,0,w/4,1.1])
      const door=round((n-1)*.52)
      for(let j=0;j<n;j++){
        const u=(j+.5)*step
        if(near&&entry&&j===door){
          storefront(f,u,step-.228,g-.27,'',true,{door:true,frame:iron})
          f.lip(u,g-.145,step+.57,.215,.987,black,.05,true)
          if(newest)f.sign(u,g-.173,step*.87,.283,'PILDAMMSVÄGEN 6','#222527','#fff6eb',1.092,'600',24)
        }else{
          f.panel(u-step*.437,.179,step*.874,g-.471,0xb7bbb4,.054,A.reflection)
          if(near&&full){
            f.lip(u,g-.434,step*.855,.051,.071,iron,.06)
            f.panel(u-.041,.18,.082,g-.486,black,.091)
            f.panel(u-step*.441,2.581,step*.89,.079,black,.085)
          }
        }
      }
    }
    const dy=(H-g-.412)/(q.floors-1)
    f.lip(w*.5,g,w,.237,.217,west?nickel:cream,.01,true)
    if(!near&&!full){
      f.panel(.131,g+.4,w-.262,H-g-.85,0xf5ebdf,.042,A.frame,[0,0,w/11,(q.floors-1)/3])
      continue
    }
    for(let j=1;j<q.floors;j++){
      const y=g+dy*(j-1)
      if(west)f.panel(0,y+.142,w,.316,tint(col,.91),.023,A.concrete)
      for(let k=0;k<n;k++){
        const u=step*(k+.5),W=step*(west?.798:.665)
        const h=dy*(west?.762:.61),lo=y+dy*(west?.172:.243)
        f.panel(u-W/2,lo,W,h,0xe3e0d4,.038,A.frame,pane(k,j))
        if(!near||!full)continue
        f.lip(u,lo,W+.11,.099,west?.311:.207,nickel,.028,true)
        if(west){
          const c=k%5===1?trim:col
          f.box(u+W*.5+.056,lo+h*.49,.141,h+.058,.295,c,.132,A.dressed)
          f.panel(u+W*.116,lo,.073,h,iron,.075)
          f.panel(u-W*.5,lo+h*.778,W,.051,iron,.073)
        }else{
          f.panel(u-W*.5-.057,lo,.066,h,cream,.076)
          f.panel(u-W*.5,lo+h,W,.084,cream,.077)
        }
      }
    }
    if(newest&&i===3){
      f.sign(9.27,H-1.865,6.835,1.036,'vasakronan','#353c3b','#f2f1e2',.424,'bold',53)
      f.sign(w-7.155,H-1.877,4.241,1.072,'COWI','#ecf2ee','#37455d',.432,'bold',48)
    }
  }
  if(newest){
    const f=front(b,q,3)
    for(let j=0;j<4;j++)for(let k=0;k<8;k++){
      const u=3.817+k*7.289,d=-4.425-j*3.049
      b.face(f.at(u,H+.41,d),f.at(u+6.812,H+.41,d),f.at(u+6.812,H+.128,d+2.416),
        f.at(u,H+.128,d+2.416),0x363f4d,A.reflection,[0,0,2.689,.776])
      if(near)for(let a=1;a<6;a++)f.line(u+a*1.126,H+.423,d,u+a*1.126,H+.134,d+2.416,.027,nickel,4)
    }
  }
}

function operetten(b,q,near){
  const H=q.h
  b.extrude(q.ring,-.017,H+.01,0xe5ccae,A.lintel,3.632,black)
  roof(b,q,{cover:0x6a6b63,roofTile:A.roof},near)
  for(const [i,n] of [12,4,7,24,4,29].entries()){
    const f=front(b,q,i),w=f.w,gap=w/n
    const frontDoor=i===5
    const dy=(H-.886)/8
    f.panel(0,.002,w,.941,0x8c8376,.03,A.dressed,[0,0,w/4,.32])
    f.lip(w*.5,H-.098,w,.227,.28,nickel,.007,true)
    for(let k=0;k<n;k++){
      const u=(k+.5)*gap,W=gap*(k%4===0?.521:.671)
      const idx=frontDoor?[5,13,24].indexOf(k):-1
      const has=frontDoor?idx<0&&(k%4===1||k%7===4):i===3?k%3===0:k%3===2
      if(idx>=0){
        f.panel(u-gap*.47,0,gap*.94,3.322,0xa59884,.031,A.dressed)
        awningDoor(f,u,2.05,.074,2.474,null,near,brown)
        f.lip(u,2.739,2.752,.139,.849,black,.027,true)
        f.sign(u,2.879,.566,.303,['8A','8B','8C'][idx],'#e8e4de','#323233',.174,'bold',24)
        if(near)sconce(b,f,u+1.234,2.09,.312,.127)
      }
      for(let j=idx>=0?1:0;j<8;j++){
        const bay=has&&j>=1,base=j*dy+.508
        const height=bay?2.461:1.923,y=base+2.706-height
        f.panel(u-W*.5,y,W,height,0xe4ddca,.049,A.frame,pane(k,j))
        if(near){
          f.lip(u,y,W+.088,.076,.155,stone,.022,true)
          f.panel(u+W*.171,y,.082,height,iron,.075)
          f.panel(u-W*.5,y+height-.067,W,.067,cream,.072)
        }
        if(!bay)continue
        const l=gap*.872
        f.box(u,y-.097,l,.158,1.149,0xaaa18e,.549,A.concrete,2.62,true)
        f.panel(u-l*.5,y+.911,l,.063,terrace,1.089)
        f.panel(u-l*.5,y+.124,l,.769,j%3===2?0xa9aea4:0x9da39e,1.078,A.cast)
        if(near){
          for(let a=-2;a<=2;a++)f.panel(u+a*l*.241-.027,y+.058,.055,.893,iron,1.115)
          for(const s of [-1,1])b.wall(f.pt(u+s*l*.5),f.pt(u+s*l*.5,1.097),y+.122,.845,0x807d72,A.cast)
          if((k+j)%5===0)f.box(u-.363,y+.983,.856,.157,.171,0x73865c,1.034)
        }
      }
    }
  }
}

// The school is beside the open north side of Källängsparken. A low
// masonry plinth and the projecting window are visible along Nunnegången.
function preschool(b,q,near){
  b.extrude(q.ring,-.034,q.h+.034,0xe5dfcf,A.lintel,3.8,nickel)
  roof(b,q,{cover:0x626264,roofTile:A.roof},near)
  for(const [i,n] of [10,5,10,5].entries()){
    const f=front(b,q,i),w=f.w,s=w/n
    f.panel(0,-.013,w,.468,stone,.017,A.dressed,[0,0,w/3.3,.28])
    f.lip(w*.5,q.h-.021,w,.208,.266,nickel,.019,true)
    for(let k=0;k<n;k++){
      const u=(k+.5)*s,L=s*(k%5===3?.531:.733)
      const entry=k===2&&i===3
      if(entry){
        awningDoor(f,u,2.486,.06,2.62,null,near,0xa27b4f)
        f.lip(u,2.984,4.039,.167,1.321,iron,.015,true)
        f.sign(u,3.119,3.449,.358,'Källängens förskola','#efede3','#28322d',.142,'600',27)
      }
      for(let j=entry?1:0;j<3;j++){
        const Y=.774+j*3.301
        const oriel=i===3&&k===1&&j===1
        const d=oriel?.981:.045
        if(oriel)f.box(u,Y+1.049,L+.216,2.382,.913,black,.476,A.cast,2,true)
        f.panel(u-L*.5,Y,L,2.095,0xf2e5ce,d,A.frame,pane(k,j))
        if(near){
          f.lip(u,Y,L+.173,.091,.119,stone,d,true)
          f.panel(u-.054,Y,.109,2.091,brown,d+.034)
          f.panel(u-L*.5,Y+1.591,L,.057,brown,d+.036)
        }
      }
    }
  }
}

function kaplanen(b,q,near){
  const south=q.id===280259,elbow=q.id===43038
  const H=q.h
  const wall=south?0xd4be9e:elbow?0xefe3d5:0xf0ddbe
  const rail=south?0x3e6683:elbow?0xb7b795:0x566e5c
  b.extrude(q.ring,-.066,H+.064,wall,elbow?A.bond:A.lintel,3.36,stone)
  roof(b,q,{cover:0x8f684e,roofTile:A.pantile},near)
  for(const i of q.ring.keys()){
    const f=front(b,q,i),w=f.w
    if(w<2.19)continue
    const n=max(1,round(w/3.308)),gap=w/n
    const back=elbow?i===5||i===4:i>=1&&i<=3
    const first=elbow?i===2:i===8||back
    f.panel(0,-.097,w,1.096,stone,.024,A.dressed,[0,0,w/3.75,.368])
    f.lip(w*.5,H-.04,w,.204,.407,nickel,.019,true)
    f.panel(0,H-.241,w,.109,black,.094)
    if(south&&i===6){
      frontage(f,.072,w-.176,3.177,'STUDIO 23',near,{step:2.616,stock:'office',
        frame:0x2d2726,bg:'#211f21',fg:'#efefdf'})
    }
    const dy=(H-.68)/5
    for(let k=0;k<n;k++){
      const u=(k+.5)*gap,W=gap*(k%5===1?.4:.593)
      const entry=first&&n>6&&(k===round(n*.341)||k===round(n*.737))
      const bal=!entry&&k%4===2||back&&k%5===3
      if(entry){
        awningDoor(f,u,1.656,.13,2.338,null,near,0x70462d)
        f.lip(u,2.647,2.371,.136,.713,brown,.087,true)
        if(near){
          sconce(b,f,u+1.204,1.873,.438,.137)
          for(const d of [-1,1])f.box(u+d*.997,1.332,.079,2.676,.114,brown,.673)
          for(let a=-3;a<=3;a++)f.box(u+a*.321,2.719,.072,.118,1.104,brown,.556)
        }
        if(!back&&q.id!==918178)f.sign(u,2.843,.671,.306,south?'21':'26','#f1e6d5','#302f2e',.167,'bold',23)
      }
      for(let j=entry||south&&i===6?1:0;j<5;j++){
        const active=bal&&j>=1&&w>6
        const y=.386+j*dy+(active?.121:.79)
        const h=active?2.387:1.715
        f.panel(u-W/2,y,W,h,0xf3e9d8,.066,A.frame,pane(k,j))
        if(near){
          f.panel(u-W*.167,y,.053,h,cream,.081)
          f.lip(u,y,W+.081,.087,.132,nickel,.042,true)
        }
        if(!active)continue
        f.box(u,y-.085,2.423,.134,1.167,nickel,.573,A.concrete,2.66,true)
        f.panel(u-1.189,y,2.378,.926,rail,1.142,A.cast,[0,0,.941,.408])
        if(near){
          f.panel(u-1.197,y+.897,2.398,.064,iron,1.154)
          for(const d of [-1,1]){
            b.wall(f.pt(u+d*1.196,.081),f.pt(u+d*1.196,1.148),y,.949,rail,A.cast)
            f.panel(u+d*.391,y,.026,.897,tint(rail,.742),1.159)
          }
        }
      }
    }
  }
}

function snack(b,q,near){
  b.extrude(q.ring,-.059,q.h+.058,0x9e6248,A.lintel,3.23,black)
  roof(b,q,{cover:0x444344,roofTile:A.roof},near)
  for(const i of [0,1,2,3]){
    const f=front(b,q,i),w=f.w
    f.lip(w*.5,q.h-.072,w,.226,.578,black,.018,true)
    if(i===1||i===0)frontage(f,.678,w-1.35,3.42,i===1?'SNABBT & GOTT':'',near,
      {stock:'counter',frame:0x412c24,bg:'#5d1913',fg:'#f0ddba'})
  }
}
export const priory={456299:abbedissan,121809:abbedissan,629865:abbedissan,908911:abbedissan,
  503696:operetten,342248:preschool,43038:kaplanen,918178:kaplanen,280259:kaplanen,924203:snack}


// Schools and the apartment courts sit on either side of the through
// walks. Retain the Nunnans plats service lane, even in the planters.
const yard=[[-15.17,1761.63],[-14.43,1750.46],[-5.58,1750.94],[-1.27,1668.42],
  [-28.43,1667.97],[-29.65,1696.12],[-42.63,1695.04],[-41.06,1760.69],[-35.62,1760.94]]
function web(b,x,z,seed,near){
  const n=7,C=0x2a7084,O=0xcd6b37
  const p=(j,y,r)=>[x+r*Math.cos(j*2*PI/n),y,z+r*Math.sin(j*2*PI/n)]
  for(let k=0;k<n;k++){
    const [u,,v]=p(k,0,1.336)
    b.post(u,0,v,2.911,.071,C,near?7:4)
    if(!near)continue
    for(const [h,r] of [[.731,1.104],[1.274,.854],[1.786,.977],[2.464,1.184]]){
      b.link(p(k,h,r),p(k+1,h,r),.039,O,4)
      b.link(p(k,h,r),p(k+.2,h+.452,r+.124),.028,O,4)
    }
    b.link(p(k,2.464,1.184),p(k,2.844,1.337),.032,black,4)
    b.link(p(k,.731,1.104),p(k,.142,1.337),.021,black,4)
    b.link(p(k,.731,1.104),[x,.717,z],.05,O,4)
  }
  ellipse(b,x,.042,z,3.83+seed*.302,3.341,.14,0xcdb382,A.gravel,near?24:12)
}
function courtGarden(data,nav,claim,add,x,z){
  const at=(u,v)=>from(x,z,-.052,u,v)
  const bounds={name:'Kv. Kaplanen',x,z,l:x-26,t:z-18,r:x+26,d:z+18}
  const chain=[]
  for(const s of [-1,1]){
    for(const i of [-17.62,-9.783,-2.116,10.229]){
      const [x0,z0]=at(i,s*7.636)
      add('tree',x0,z0,.719,.326,.326,6.53+abs(i%3),{garden:true,variety:i===10.229?0:1})
    }
    add('bench',...at(-6.631,s*9.172),s===1?PI-.052:-.052,1.923,.535,.972)
    add('lamp',...at(-4.324,s*9.219),0,.138,.138,4.259)
    // Keep the mapped circular vehicle turnaround and its throat clear.
    for(const i of [-10.03,4.71,17.92]){
      const u=x===21.8?min(i,-2.738):i
      if(x===21.8&&i>4.71)continue
      const center=at(u,s*(x===21.8?.964:5.263))
      const w=i<0?6.469:3.231
      fixture(data,nav,null,...center,-.052,w,.79,.723)
      chain.push([...center,w])
    }
  }
  claim(bounds,(b,q,near)=>{
    for(const [e,s,w] of chain){
      b.box(e,.321,s,w,.71,.793,0x61734b,-.052,A.lawn,1.63)
      if(near){
        b.box(e,.607,s,w+.067,.215,.856,0x76834e,-.052,A.lawn,1.15)
        b.box(e,.092,s,w+.147,.115,.953,0x746e5e,-.052,A.concrete)
      }
    }
  },151,58)
}
export function prioryCourt(data,nav,claim,add){
  const planters=[]
  for(let k=0;k<8;k++){
    const x=-55.41+k*14.613,z=1663.49+x*.059
    const a=-.055
    add('tree',x+1.673,z+1.942,a,.294,.294,6.91+k%4,{garden:true,variety:1})
    if(k%2===0)add('bench',x-3.111,z+1.931,PI+a,1.912,.527,.91)
    else add('lamp',x-3.706,z+1.937,0,.162,.162,4.415)
    const w=2.274
    fixture(data,nav,null,x+4.775,z+2.202,a,w,.824,.901)
    planters.push([x+4.775,z+2.202,a,w])
  }
  claim({name:'Nunnans plats',x:0,z:1666.62,l:-60,r:60,t:1659,d:1674},(b,q,near)=>{
    for(const [x,z,a,w] of planters){
      if(near)blooms(b,x,z,a,w,0,0x9a4e7a,iron)
      else b.box(x,.436,z,w,.882,.863,0x606748,a)
    }
  },187,72)
  const swings=[[-12.381,1703.46,2.641,-.057,true],[-16.063,1703.26,2.641,-.057,false]]
  for(const [x,z,w,a] of swings)fixture(data,nav,null,x,z,a,w+.135,1.981,2.821)
  const webs=[[3.72,1793.92],[10.822,1794.362]]
  for(const [x,z] of webs)fixture(data,nav,null,x,z,.035,2.606,2.618,2.918)
  const edges=[]
  for(let j=1;j<yard.length;j++){
    const f=elevation(null,yard[j-1],yard[j])
    const [u,v]=f.pt(f.w*.5)
    fixture(data,nav,null,u,v,f.angle,f.w,.066,1.16)
    edges.push([u,v,f.angle,f.w])
  }
  claim({name:'Källängsparken',x:-17.51,z:1734.29,l:-42.72,r:14.11,t:1667.84,d:1797.35},(b,q,near)=>{
    for(const [i,p] of webs.entries())web(b,...p,i,near)
    for(const s of swings)cradle(b,s,near)
    b.surface([[...yard,[-17.18,1761.67]]],.021,0x89935c,A.lawn,4.118)
    for(const [x,z,a,w] of edges){
      b.box(x,.182,z,w,.305,.068,0xa59f94,a)
      if(near)crowdRail(b,x,z,a,w,0x526557,.076,1.094,true)
      else b.box(x,.931,z,w,.137,.048,0x526557,a)
    }
  },210,63)
  for(const [x,z,h] of [[-12.31,1678.42,9.12],[-16.66,1685.73,6.15],[-25.93,1692.09,7.618],
    [-9.16,1717.89,6.26],[-11.26,1744.16,8.48],[-35.51,1712.82,5.93],[-40.1,1720.92,7.1],
    [-11.821,1761.592,8.34],[-9.441,1777.654,10.55],[-11.063,1798.968,7.373],
    [3.632,1779.419,8.562],[16.36,1781.521,6.631],[23.79,1798.782,7.88],[34.152,1778.21,6.31],
    [40.241,1796.281,8.542],[55.372,1778.51,9.172],[61.551,1790.718,7.323]]){
    add('tree',x,z,.018,.349,.349,h,{garden:true})
  }
  for(const [x,z,a] of [[-9.254,1773.639,3.09],[2.119,1774.393,3.09],[28.548,1770.31,2.68],
    [-2.46,1791.106,1.424],[17.174,1789.868,-1.318],[47.794,1770.32,3.082],[58.229,1770.814,3.082]]){
    add('bench',x,z,a,1.913,.536,.921)
    add('lamp',...from(x,z,a,2.316,-.24),.03,.158,.158,4.124)
  }
  courtGarden(data,nav,claim,add,21.8,1716.674)
  courtGarden(data,nav,claim,add,18.55,1839.729)
}

