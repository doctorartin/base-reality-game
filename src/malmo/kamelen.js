// Storgatan / Davidshallstorg. Retain the three open courts in the
// former police building, including the round rear light well. A second
// wall plane takes the projecting clock front, in line with the portal.
import {loops,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {leaves} from './lund.js'
import {elevation} from './detail.js'
import {clock,awningDoor} from './heritage.js'
import {sconce,fixture} from './streetcraft.js'
import {roof} from './facades.js'

const {sin,cos,min,max,abs,round}=Math
const black=0x32362d,leafGreen=0x33534b,stone=0xbeb4a3,ivory=0xf6edd8,iron=0x4c5654
const warm=0xefdecb
const projecting=[[-57,1014.641],[-20.636,1011.728]]
// Branches terminate at different floors. Crowns from the foliage
// atlas bridge the masonry spandrels, leaving clear glass openings.
function vine(f,u,y,w,h,near,j,base=.211){
  const k=(j*1457+817)%97
  const shade=[0xd5cc81,0xd3eabe,0xb7d397,0xc9d189][k%4]
  const dr=.161*sin(k),twist=sin(k*.814)
  const l=u-w*.5
  const col=tint(shade,.817+.173*cos(k*.73))
  // Trim the most regular part of the crown away. A varying-width
  // ribbon climbs a joint before it spills over the adjacent sill.
  const ivy=(left,low,width,height,v,colour,variety)=>{
    const uv=leaves(variety,k%3===0)
    uv[1]+=.063;uv[3]-=.023
    const u0=left+width*(.03+.086*twist),u1=left+width
    f.face(f.at(u0,low,v),f.at(u1,low+.09*twist,v),
      f.at(u1-.127+.213*twist,low+height,v),f.at(u0-.152-.18*twist,low+height-.243*twist,v),colour,'leaf',uv)
  }
  ivy(l+dr,y-.133,w*1.261,h,base+.008*twist,col,k%2)
  if(near){
    ivy(l+.371*dr,y+.183*h,w*1.092,h*.838,base+.073,shade,0)
    ivy(l-.272*twist,y+h*.322,w*.827,h*.571,base+.086,tint(col,1.26),1)
  }
}
function wing(b,f,n,H,near,op,main=false){
  const step=f.w/n
  const top=H-.433,base=1.173,dy=(top-base)/6
  const bolt=op?0xefe9d9:0xe6d9bf
  f.lip(f.w*.5,H-.054,f.w,.19,.383,iron,.008,true)
  f.lip(f.w*.5,H-.334,f.w,.219,.209,stone,.01,true)
  f.panel(0,.01,f.w,1.041,stone,.029,A.granite,[0,0,f.w/3,.325])
  for(let k=0;k<n;k++){
    const u=(k+.5)*step
    const W=step*.522
    for(let i=0;i<6;i++){
      const y=base+i*dy,h=dy*(i<5?.594:.461)
      const low=y+(i===5?.821:.297)
      const d=main&&abs(k-(n-1)*.5)<1.9
      if(d&&i===0)continue
      const shade=(k+3*i)%9
      f.panel(u-W/2-.078,low-.102,W+.156,h+.193,bolt,.047)
      f.panel(u-W/2,low,W,h,0xe8ece7,.067,A.frame,
        [((k+shade)%4+.025)/4,(i%3+.067)/3,((k+shade)%4+.968)/4,(i%3+.953)/3])
      if(near){
        f.lip(u,low-.054,W+.287,.103,.179,stone,.045,true)
        f.panel(u-.041,low,.082,h,ivory,.097)
        f.panel(u-W*.5,low+h*.657,W,.049,ivory,.092)
        if(op&&i>0&&i!==5&&((k+7*i)%12<5))f.awning(u,low+h+.119,W+.189,.855,.863,
          k%4===0?0x2d515e:leafGreen)
      }
      if(op&&i<5&&shade!==3&&!(d&&i<2)){
        vine(f,u,low+h-.307,step+.444,dy-h+1.285,near,i*41+k+3)
      }
    }
  }
  if(op)for(let k=0;k<=n;k++){
    const u=step*k
    if(main&&abs(u-f.w*.5)<4.275)continue
    const h=14.712+sin(k*2.452)*3.447+cos(k*.706)*3.763
    if(near&&k%3===1){
      f.beam(u-.333,.015,u-.257,3.8,.039,0x453924,.126)
      f.beam(u-.257,3.8,u+.134,h,.058,0x463d24,.147)
    }
    for(let j=0;j<5;j++){
      const y=.109+1.431*(j===0&&k%3===0?1:0)+dy*j
      if(y>h&&k%3!==0)break
      vine(f,u,y,1.623+sin(j*3.871+k*.925)*.225,dy+1.672,near,k*51+j*13+2,.184)
    }
  }
}

function clockWing(b,near){
  const f=elevation(b,...projecting),w=f.w,U=w*.5,h=23.22
  f.box(U,h*.5,w,h,3.723,warm,-1.868,A.bond,3.32)
  wing(b,f,13,h,near,true,true)
  const granite=0xd6c6af
  f.box(U,2.822,8.458,5.697,.384,granite,.233,A.dressed,2.632)
  f.arch(U,.14,4.478,4.303,1.586,0x393834,.441,A.cast,16)
  f.voussoirs(U,2.861,2.297,1.643,.331,stone,.569,13,A.dressed)
  f.lip(U,5.493,9.039,.256,.691,granite,.161,true)
  f.lip(U,5.762,9.243,.137,.739,stone,.167,true)
  for(const s of [-1,1]){
    const u=U+s*3.637
    f.box(u,2.741,.618,5.151,.256,granite,.492,A.granite,2.74)
    f.box(u,.634,.861,1.201,.533,stone,.579,A.dressed)
    if(near){
      f.lip(u,5.168,.797,.219,.239,stone,.424,true)
      sconce(b,f,U+s*2.882,2.996,.882,.227)
    }
  }
  awningDoor(elevation(b,f.pt(U-1.519,.402),f.pt(U+1.519,.402)),1.519,2.896,.226,3.183,null,near,0x544536)
  f.sign(U,4.851,4.017,.397,'P O L I S V E R K E T','#c6b8a0','#544132',.48,'bold',32)
  f.lip(U,.093,5.957,.188,1.083,stone,.124,true)
  f.lip(U,.22,5.571,.145,.806,granite,.153,true)
  for(const u of [U-5.581,U+5.556])vine(f,u,.066,2.923,5.122,near,53)
  // Low pediment, a recessed face and clock above the old main door.
  const g=22.917,T=26.693
  for(const s of [-1,1]){
    f.face(f.at(U,g,.26),f.at(U+12.788*s,g,.26),f.at(U,T,.26),null,warm,A.bond,[0,0,3.744,1.189])
    f.beam(U,g+(T-g),U+12.974*s,g,.31,iron,.361)
    f.beam(U,T-.244,U+12.422*s,g-.153,.111,stone,.373)
    f.face(f.at(U,T+.14,.291),f.at(U+s*12.971,g+.148,.291),
      f.at(U+s*12.971,g+.148,-4.24),f.at(U,T+.14,-4.24),iron,A.roof,[0,0,4,.816])
  }
  clock(f,U,24.081,1.581,.463,0x826842,0xe4d5b6,0x343e38)
  const [x,z]=f.pt(U,-1.169)
  b.post(x,T+.043,z,4.824,.047,0xe5e2d6,6,.031)
}
export function neo(b,q,near){
  const {h}=q
  for(const ring of q.poly)loops(ring,(a,d,i)=>{
    const f=elevation(b,d,a),w=f.w
    const outside=ring===q.ring
    f.panel(0,-.045,w,h+.042,warm,.0,A.bond,[0,0,w/3.35,h/3.35])
    if(!outside||i===0){
      const margin=min(w*.111,.812)
      f.panel(margin,1.507,w-margin*2,h-2.161,outside?0xfef1e2:0xb1a899,.045,A.stucco,
        [0,0,w/13.25,2])
    }else if(i===2){
      const t=18.852,u=55.843
      wing(b,elevation(b,f.pt(0),f.pt(t)),7,h,near,true)
      wing(b,elevation(b,f.pt(u),f.pt(w)),11,h,near,true)
      awningDoor(f,w-13.448,1.825,.121,2.671,null,near,0x584936)
      f.sign(w-13.448,3.093,.762,.287,'43 A','#404242','#faf1d8',.146,'bold',24)
    }else{
      wing(b,f,max(1,round(w/3.024)),h,near&&i!==4,i!==4)
    }
  })
  roof(b,q,{cover:0x4c4a49,roofTile:A.roof},near)
  clockWing(b,near)
}
export function entrance(data,nav,q){
  const f=elevation(null,...projecting)
  fixture(data,nav,q,...f.pt(f.w*.5,-1.368),f.angle,f.w,2.916,23.22)
  fixture(data,nav,q,...f.pt(f.w*.5,.515),f.angle,8.991,1.137,5.513)
}
