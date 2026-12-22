// The watersports compound on Malmöhusvägen includes two separate boat
// sheds. Keep the public path and both flights to the floating quay clear.
import {from,tint,loops,length} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,lathe,ridge} from './detail.js'
import {front,casement,pane,flag} from './heritage.js'
import {sconce,table,blooms,fixture} from './streetcraft.js'

const {PI,abs,sin,cos,min,max,ceil,round}=Math
const paint=0x5c4337,wood=0x846045,board=0x987551,light=0xdcdbca,stone=0x908679,
  zinc=0x758186,white=0xf5f2e7,red=0xad462d,copper=0x9e6244,blue=0x234e71,
  coal=0x212826,iron=0x434b47,glass=0x7f9a9b,cream=0xe6d7bd,brass=0xc5934a
function panelling(f,H,c,near){
  f.panel(0,.281,f.w,H-.391,c,.03,A.oak,[0,0,f.w/4.77,H/4.33])
  if(near){
    const n=round(f.w/.264)
    for(let i=0;i<n;i++)f.panel((i+.5)*f.w/n,.295,.021,H-.407,0x2d2621,.048)
    for(const u of [.067,f.w-.067])f.box(u,H*.5,.135,H,.16,tint(c,.712),.059,A.oak)
  }
  f.lip(f.w*.5,.124,f.w+.031,.32,.115,stone)
  f.lip(f.w*.5,H-.086,f.w+.249,.212,.453,coal,.022,true)
  f.lip(f.w*.5,H-.236,f.w+.136,.065,.331,iron)
}

function club(b,q,near){
  const f=front(b,q,9),H=q.h
  b.extrude(q.ring,-.022,H,paint,A.oak)
  ridge(b,...f.pt(7.493,-13.684),28.183,17.264,f.angle+PI*.5,H,2.733,0x43494b,paint,A.roof,3.862)
  f.box(-3.321,2.103,4.147,4.201,14.427,0x684d3e,-9.285,A.oak)
  f.box(-3.321,4.207,4.789,.219,14.887,iron,-9.285,A.roof)
  for(let i=0;i<q.ring.length;i++){
    const g=front(b,q,i),n=round(g.w/2.661)
    if(g.w<3.1)continue
    panelling(g,H,paint,near)
    for(let j=0;j<n;j++){
      const u=g.w*(j+.5)/n
      const door=i===5&&(j===2||j===3)||i===3&&j===0
      if(door){
        g.box(u,1.35,g.w/n-.033,2.616,.128,0x2f3739,.096)
        g.panel(u-.819,.689,1.648,1.464,0x839fa1,.173,A.reflection)
        g.lip(u,2.708,g.w/n,.147,1.241,wood,.022,true)
        g.box(u,1.111,.16,.09,.171,brass,.23)
      }else if(g.w>4.612){
        const W=2.077
        g.panel(u-W/2,.913,W,1.329,0xa9aea9,.082,A.sash,pane(j))
        if(near){
          g.lip(u,.924,W+.139,.084,.162,light)
          g.box(u,1.554,.073,1.238,.073,light,.12)
        }
      }
      if(i!==3){
        const W=g.w/n-.132
        g.panel(u-W*.5,3.758,W,1.613,glass,.109,A.reflection)
        g.box(u,4.574,.057,1.625,.064,white,.135)
        g.lip(u,3.771,W+.051,.091,.178,iron)
        g.lip(u,5.39,W+.032,.086,.164,white)
      }
    }
  }
  for(const i of [9,5]){
    const g=front(b,q,i)
    g.sign(g.w/2,3.058,9.43,.648,'MALMÖ KANOTKLUBB','#00000000','#f1e8cd',.262,'bold',32)
  }
  if(near){
    for(let i=0;i<3;i++){
      const u=f.w*.5+(i-1)*3.261
      f.box(u,2.429,3.236,.161,.866,iron,.473)
    }
  }
}

function shed(b,q,near){
  const north=q.id===810362,i=north?2:3,f=front(b,q,i),H=q.h
  b.extrude(q.ring,-.015,H,paint,A.oak)
  ridge(b,...f.pt(f.w*.5,-4.114),f.w+.77,8.843,f.angle,H,q.rise,iron,paint,A.roof)
  for(let j=0;j<4;j++){
    const g=front(b,q,j)
    panelling(g,H,0x62493a,near)
    if(i===j){
      const n=north?7:5
      for(let k=0;k<n;k++){
        const w=g.w/n,u=(k+.5)*w
        g.box(u,1.542,w-.267,2.925,.083,0x3e423a,.081,A.cast)
        g.panel(u-w*.5+.194,2.364,w-.388,.458,0x829c99,.139,A.reflection)
        g.box(u,1.601,.062,2.831,.085,coal,.155)
        if(near){
          for(let l=0;l<12;l++)g.panel(u-w*.5+.217,.186+.181*l,w-.434,.017,coal,.166)
          g.box(u,1.021,.336,.089,.133,light,.219)
          g.box(u+w*.5-.401,2.633,.13,.084,.025,light,.19)
        }
      }
    }else if(j%2!==i%2){
      g.box(g.w*.5,1.419,4.647,2.623,.091,coal,.111)
      g.panel(g.w*.5-2.161,.333,4.322,2.177,0x615644,.168,A.oak)
    }else{
      const n=round(g.w/4.31)
      for(let k=0;k<n;k++){
        const u=(k+.5)*g.w/n
        g.panel(u-1.144,2.224,2.287,.608,0x9bb7ae,.149,A.reflection)
      }
    }
  }
}

// A slim, edged hull with tapered bow, stern and cockpit lip. Mounted
// and floating exemplars use exactly the same profile.
const kayaks=[0xe9a933,0xc8482b,0x307ca4,0xf0f0dc,0x267867]
export function kayak(b,x,y,z,a,k,near){
  const c=kayaks[k%5],tone=tint(c,.618)
  const profiles=[[-2.782,.014,.134],[-2.123,.133,.079],[-.745,.314,.055],
    [.278,.324,.066],[1.437,.211,.098],[2.217,.118,.123],[2.739,.004,.177]]
  const pt=(i,d,h=0)=>{
    const [u,v,r]=profiles[i]
    const [e,s]=from(x,z,a,u,d*v)
    return [e,y+r+h,s]
  }
  for(let i=0;i<6;i++){
    for(let j of [-1,1]){
      b.face(pt(i,0,.119),pt(i,j),pt(i+1,j),pt(i+1,0,.119),c)
      b.face(pt(i,j),pt(i,0,-.243),pt(i+1,0,-.243),pt(i+1,j),tone)
      if(near)b.link(pt(i,j),pt(i+1,j),.018,coal,4)
    }
  }
  const [e,s]=from(x,z,a,-.137)
  lathe(b,e,s,[[y+.122,.459],[y+.233,.453],[y+.247,.386],[y+.226,0]],coal,-1,near?10:6,.519,a)
  if(near){
    const [E,S]=from(x,z,a,-.441)
    b.box(E,y+.249,S,.163,.134,.342,iron,a)
  }
}
function rack(b,x,z,a,near){
  for(const u of [-1.66,1.665]){
    const [e,s]=from(x,z,a,u)
    b.box(e,1.118,s,.122,2.216,.124,iron,a)
    for(const y of [.339,1.106,1.873])b.box(e,y,s,.083,.086,1.694,zinc,a)
  }
  for(let i=0;i<3;i++)for(const d of [-1,1]){
    const [e,s]=from(x,z,a,0,.428*d)
    kayak(b,e,.524+i*.779,s,a,(i*2+(d>0?1:0))%5,near)
  }
}

function jetty(b,r,h,near){
  b.extrude(r,h-.411,.409,0x625546,A.oak,5.98,board)
  for(const edge of [0,4]){
    const f=elevation(b,r[edge],r[edge+1])
    const v=edge===4?1.072:-1.323
    const n=ceil(f.w/.252)
    if(near)for(let k=0;k<n;k++){
      const w=f.w/n
      f.box((k+.5)*w,h+.009,w-.014,.045,2*abs(v),tint(board,.954+.054*sin(k*2.35)),v,A.oak)
    }
    const N=ceil(f.w/6.324)
    for(let j=0;j<N;j++){
      const x=(j+.5)*f.w/N
      f.box(x,h-.026,.172,.39,.132,coal,v*.116)
      f.box(x,h+.119,.195,.141,.174,zinc,v*.11)
      f.box(x,h+.185,.317,.044,.163,zinc,v*.11)
    }
  }
}
const docks=[[-1007.9,583.6],[-966.4,596.0],[-965.6,593.5],[-983.1,588.3],[-982.4,586.2],
  [-1018.7,575.4],[-1019.3,577.5],[-1007.2,581.2]]
const stairs=[[-982.3,579.7,-984,585.8],[-988.6,577.8,-990.1,583.9]]
function landing(b,q,near){
  jetty(b,docks,-3.855,near)
  for(const [x,z,u,v] of stairs){
    const f=elevation(b,[x,z],[u,v]),n=21
    for(const s of [-1,1]){
      f.line(0,-.273,s*1.163,f.w,-4.136,s*1.163,.165,wood,5)
      f.line(0,.977,s*1.156,f.w,-2.899,s*1.156,.042,iron)
      for(let i=0;i<6;i++)f.box(f.w*i/5,.369-i*.761,.053,1.216,.057,iron,s*1.164)
    }
    if(near)for(let i=0;i<n;i++)f.box((i+.5)*f.w/n,-.148-i*3.823/n,f.w/n,.123,2.416,board,0,A.oak)
  }
  for(const [i,[x,z]] of [[-1001.56,586.314],[-980.521,592.547],[-974.07,594.479]].entries()){
    kayak(b,x,-4.109,z,-.288,i,near)
  }
  rack(b,-985.778,573.18,-.286,near)
  rack(b,-979.277,575.072,-.286,near)
  flag(b,-972.758,578.685,8.329,0x1767a0,-.286,2.883)
}

function pavilion(b,q,near){
  const f=front(b,q,3),H=q.h,L=f.w
  b.extrude(q.ring,-.031,H,paint,A.oak)
  ridge(b,...f.pt(L/2,-7.545),L+.802,16.198,f.angle,H,q.rise,0x55514c,copper,A.roof,5.132)
  for(let i=0;i<4;i++){
    const g=front(b,q,i),n=i%2?7:4
    panelling(g,H,0x51352d,near)
    for(let j=0;j<n;j++){
      const w=g.w/n,u=w*(j+.5)
      const main=(i===3&&j===3)||(i===2&&j===1)
      if(main){
        g.box(u,1.336,2.632,2.648,.148,copper,.111,A.cast)
        g.panel(u-1.119,.201,2.237,2.276,0x889192,.215,A.reflection)
        g.box(u,1.329,.087,2.492,.071,iron,.232)
        if(near)for(const d of [-1,1])g.box(u+d*.18,1.117,.06,.577,.116,brass,.287)
        g.lip(u,.107,2.878,.222,.414,stone)
      }else{
        const W=min(w-.315,2.327)
        g.panel(u-W/2,.559,W,1.958,light,.093,A.retail,[.01,.04,.497,.496])
        g.lip(u,.546,W+.169,.104,.169,copper)
        g.box(u,1.527,.055,2.077,.091,iron,.148)
      }
    }
  }
  f.sign(L/2,3.026,8.217,.543,'MAT & VIN I SLOTTSPARKEN','#50312a','#f0dab3',.144,'bold',29)
  if(near){
    for(const u of [1.046,8.389,12.129,18.877])sconce(b,f,u,2.723)
  }
}
export const clubHouses={901163:pavilion,416046:club,810362:shed,816911:shed}
export function clubFurniture(data,nav,add,claim){
  const block=(...args)=>fixture(data,nav,null,...args)
  block(-985.778,573.18,-.286,5.214,1.566,2.27)
  block(-979.277,575.072,-.286,5.214,1.566,2.27)
  block(-972.758,578.685,0,.129,.129,8.329)
  claim({name:'Kanotbryggan',x:-985,z:586,l:-1020,r:-964,t:570,d:598},landing,237,59)
}
