// Smedjegatan runs between the Kapellgatan classroom blocks and
// Södra Förstadsgatan. Retain the operating garage on Vesslan 14,
// rather than treating a zoning application as a completed building.
import {tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {carDecks} from './nyhamnen.js'
import {front,casement,pane,awningDoor} from './heritage.js'
import {frontage,blade} from './retail.js'
import {row} from './rows.js'
import {streetDoor} from './addresses.js'
import {sconce} from './streetcraft.js'

const {round,min,max}=Math
const black=0x29302f,stone=0xb2aba0,metal=0x686966,white=0xe7e6dc,brick=0xfde0d4,
 red=0xa12622, shutter=0x777d7b

function garage(b,q,near){
  const {f,H,dy}=carDecks(b,q,near,4,5,6,i=>i>0&&i!==5)
  const span=f.w/6
  const label='#24538a'
  f.panel(-.02,.04,f.w+.04,dy-.253,0x353934,-1.03)
  const west=front(b,q,0)
  for(const g of [west,f]){
    const density=round(g.w/.372)
    const start=g===f?2.674:.66
    if(near){
      for(let j=0;j<density;j++){
        const x=g.w*j/density
        g.panel(x,start,.069,H-start,0x949e9a,.381)
      }
    }
    for(let k=0;k<8;k++){
      const x=g.w*(k+.5)/8
      g.box(x,(start+H)*.5,.245,H-start,.385,stone,.242,A.cast)
    }
    g.lip(g.w/2,H-.074,g.w,.161,.526,metal,.014,true)
  }
  f.lip(f.w/2,2.781,f.w,.751,.519,tint(0x756e63,.785),.028,true)
  f.sign(2.567,2.478,4.382,.609,'P   Smedjegatan',label,'#f8f6df',.553,'bold',33)
  f.box(f.w-2.838,7.416,3.575,3.826,.272,stone,.4)
  f.sign(f.w-2.838,5.668,3.26,3.366,'Parking',undefined,undefined,.551)
  for(let k=0;k<6;k++){
    const u=(k+.5)*span
    if(k===0){
      f.panel(.075,.035,span,2.517,0x696b6a,.104,A.cast)
      streetDoor(f,u,.028,1.959,2.102,{trim:white,rock:stone},'5',false,q.id)
      continue
    }
    if(k===1||k===5){
      f.panel(u-.5*span,.011,span,dy-.079,0x89877e,.123,A.concrete)
      f.panel(u-.314*span,1.23,.628*span,.914,0x8d9596,.137,A.reflection)
      if(near)for(let l=-6;l<=6;l++)f.panel(u+l*.368,1.202,.034,.972,metal,.146)
      continue
    }
    // A ribbed roller gate inside each of the three vehicle bays.
    const w=span-.744
    f.panel(u-.5*w,.079,w,2.382,shutter,-.11,A.cast)
    f.panel(u-.5*w,1.027,w,.613,0x3e4543,-.069)
    f.box(u,2.356,w,.174,.159,white,.131)
    if(!near)continue
    for(const s of [-1,1]){
      f.box(u+w*.5*s,1.173,.133,2.349,.263,black)
      f.panel(u+w*.444*s,.26,.239,1.752,0xd1a045,.155)
    }
    for(let j=1;j<=16;j++){
      const v=.126+j*.12
      if(v<1.064||v>1.635)f.panel(u-w*.5,v,w,.032,0x494c49,-.072)
    }
    for(let j=0;j<10;j++){
      const x=u-w/2+w*j/10
      f.panel(x,1.018,.072,.624,shutter,-.049)
      f.panel(x+.057,2.297,w*.047,.117,red,.217)
    }
  }
}

function upper(b,q,near){
  const corner=q.id===926673,west=q.id===635813
  const walls=corner?[1,2]:west?[2]:[1]
  const H=q.h
  b.extrude(q.ring,-.041,H+.041,brick,A.bond,3.64,0x535456)
  b.surface(q.poly,H+.013,0x646768,A.roof,3.73)
  for(const i of walls){
    const f=front(b,q,i),w=f.w,n=max(3,round(w/3.451)),gap=w/n
    f.lip(w*.5,H-.054,w,.269,.363,metal,.019,true)
    f.lip(w*.5,4.009,w,.259,.488,stone,.028,true)
    if(corner||!west){
      const onCorner=corner&&i===1
      frontage(f,.068,w-.136,3.938,onCorner?'ICA Supermarket':corner?'ICA  •  SÖDER':null,near,
        {stock:'press',frame:red,stone,entry:onCorner?.174:-1,bg:'#a11922',fg:'#fffaf6',step:3.71,seed:2+i})
      if(near&&corner){
        f.lip(w*.5,3.19,w,.14,.922,metal,.028,true)
        blade(b,f,1.43,2.438,1.357,.806,'ICA','#f8f5e8','#bc1320',near)
        if(onCorner)f.sign(w*.437,2.289,.563,.493,'83','#314860','#fff9ed',.475,'600',23)
      }
    }else{
      const opt={trim:stone,rock:stone}
      f.panel(0,.026,w,3.851,0xa7a098,.052,A.concrete,[0,0,w/4,1])
      for(let j=0;j<10;j++){
        const u=(j+.5)*w/10
        if(j===1||j===8){
          streetDoor(f,u,.021,1.858,2.823,opt,j===1?'5 B':'5 A',false,j)
          if(near)sconce(b,f,u,3.212)
        }else casement(f,u,.722,2.311,2.292,near,white,0,.115,7*j)
      }
    }
    for(let k=0;k<n;k++){
      const u=(k+.5)*gap,W=gap*(k%3===1?.715:.573)
      for(let j=0;j<3;j++){
        const y=4.97+j*3.239
        casement(f,u,y,W,1.986,near,white,0,.11,k*3+j,1)
        if(k%4===0&&!corner){
          f.box(u,y-.403,2.59,.188,1.013,stone,.524,A.concrete,2.291,true)
          f.panel(u-1.311,y-.282,2.622,.921,0xb7bbb3,1.035,A.cast)
          if(near)for(const d of [-1,1]){
            b.wall(f.pt(u+1.311*d,.04),f.pt(u+1.311*d,1.042),y-.34,1.064,white,A.cast)
          }
          f.lip(u,y+.737,2.696,.057,.168,black,.913)
        }
      }
    }
  }
}
function polonus(b,q,near){
  row(b,q,near,{sides:{0:{n:8},1:{n:16}},tile:A.plaster,wall:0xe9ca9f,stone:0xf2e5d1,
    base:4.418,balcony:(k,j,n,i)=>i===1&&k%6===1&&j%3===0,
    bay:(b,f,w,near,i,h)=>{
      if(i===0){
        frontage(f,.144,w-.288,h-.211,'POLONUS',near,
          {stock:'press',frame:0x553435,bg:'#9d1c28',fg:'#f9edda',step:3.677,entry:.692})
        if(near)blade(b,f,w-4.556,2.8,1.741,.617,'POLONUS','#a62024','#fffce4',near)
      }else{
        const n=round(w/3.745)
        for(let j=0;j<n;j++){
          const u=(j+.5)*w/n
          if(j===3||j===n-3)awningDoor(f,u,2.254,.064,3.211,null,near)
          else casement(f,u,.863,2.198,2.592,near,stone,.415,.087,3*j+1)
        }
      }
    }
  })
}
export const vesslan={937976:garage,926673:upper,672459:upper,635813:upper,507359:polonus}
