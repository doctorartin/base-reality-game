// HSB Turning Torso. The surveyed plan fixes the block at grade. A full
// quarter turn of that same section runs from Lilla Varvsgatan to +190 m.
import {from,loops,length} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,lathe,ellipse} from './detail.js'
const {cos,sin,PI,round,max}=Math
const center=[-1424,-489],high=190
const plan=[[-13.4,6.2],[-11.4,-2.7],[-7.5,-10.1],[13.8,-20],[12.7,3.3],[8.1,10.1],[0.2,15.4],[-7.1,11.8]]
const white=0xffffff,edge=0xe6e5e2,slate=0x20323b,steel=0xb6c1c6
function pos(p,y,k=1){
  const [x,z]=from(...center,-PI*.5*y/high,p[0]*k,p[1]*k)
  return [x,y,z]
}
// The occupied roof follows the top quarter-turn. Its parapet does not
// line up with the footprint at water level.
export const topRing=plan.map(p=>{
  const [x,,z]=pos(p,high)
  return [x,z]
})
function face(b,i,lo,hi,from=0,to=1,col=white,tile=-1,uv,offset=1){
  const a=plan[(i+1)%plan.length],d=plan[i]
  const at=(s,y)=>pos([a[0]+s*(d[0]-a[0]),a[1]+s*(d[1]-a[1])],y,offset)
  b.face(at(from,lo),at(to,lo),at(to,hi),at(from,hi),col,tile,uv,.9)
}
function terrace(b,y,c,scale=1){
  b.surface([plan.map(p=>{
    const [u,,v]=pos(p,y,scale)
    return [u,v]
  })],y,c,A.cast)
}
export function tower(b,q,near){
  const height=high/9,floor=(height-2.95)/5
  const lip=near?.094:.18
  for(let block=0;block<9;block++){
    const lo=block*height,top=lo+height,base=lo+2.86
    if(block>0)terrace(b,lo,0x939fa1)
    if(block===8)terrace(b,top,0x8c999d)
    loops(plan,(a,d,i)=>{
      const glaze=i===2||i===3,cols=glaze?11:max(2,round(length(a,d)/2.59))
      // Recessed mechanical floor between the nine five-storey sections.
      face(b,i,lo,base+.05,0,1,block?0x62747b:0x9abcca,A.curtain,[0,0,cols*.25,.25],block?.88:.935)
      face(b,i,base-.12,base+.23,0,1,white)
      face(b,i,top-.24,top,0,1,edge)
      if(!near&&!glaze){
        face(b,i,base+.23,top-.24,0,1,0xc0cfd2,A.curtain,[0,0,cols/4,1.25])
        for(let j=0;j<5;j++){
          const bottom=base+floor*j
          face(b,i,bottom,bottom+1.48,0,1,white,-1,undefined,1.009)
        }
        for(let j=0;j<=cols;j++)face(b,i,base,top,(j-.201)/cols,(j+.201)/cols,white,-1,undefined,1.012)
        return
      }
      for(let j=0;j<5;j++){
        const y=base+floor*j,H=y+floor
        const pane=y+(glaze?.22:.965),head=H-(glaze?.15:.52)
        face(b,i,y,pane,0,1,white,A.plaster,[0,0,cols*.4,.26])
        face(b,i,head,H,0,1,edge)
        face(b,i,y-.035,y+lip,0,1,0xbec5c8)
        if(glaze){
          face(b,i,pane,head,0,1,0xdee6e4,A.curtain,[0,0,cols*.25,.25],.994)
          for(let k=0;k<=cols;k++){
            const t=k/cols
            face(b,i,pane,head,t-.003,t+.003,0xa0adb2)
          }
        }else{
          face(b,i,pane-.07,head+.06,0,1,slate,-1,undefined,.972)
          for(let k=0;k<cols;k++){
            const offset=((j+k+i+block)%4)*.25
            const u=(k+.215)/cols,v=(k+.785)/cols
            face(b,i,pane+.082,head-.054,u+.009,v-.009,white,A.curtain,
              [offset+.019,.033,offset+.231,.23],.9993)
            face(b,i,pane,head,k/cols,u,white)
            face(b,i,pane,head,v,(k+1)/cols,white)
            face(b,i,pane,head,k/cols,k/cols+.005,edge,-1,undefined,1.003)
          }
        }
      }
    })
    // The triangular end is held by a continuous exterior spine. Two
    // diagonals tie each bay back to both shoulders of its glazed point.
    const tip=y=>pos(plan[3],y,1.081)
    const r=block<3?.69:.56
    const joint=tip(lo)
    b.link(joint,tip(top),r,white,near?10:6)
    if(near)b.post(joint[0],lo-.28,joint[2],.54,r+.18,edge,10)
    for(const i of [2,4]){
      const shoulder=pos(plan[i],top,1.083)
      // One diagonal is on the concave side of the helix. Three points
      // along the web keep it proud of the curtain wall from every angle.
      let prev=joint
      for(let j=1;j<=4;j++){
        const s=j*.25
        const u=pos(plan[i].map((e,k)=>e*s+plan[3][k]*(1-s)),lo+s*height,1.082)
        b.link(prev,u,.338,white,near?8:5)
        prev=u
      }
      b.link(tip(top),shoulder,.265,white,near?8:4)
      b.link(shoulder,pos(plan[i],top,1.003),.34,edge,5)
      if(near){
        for(let j=1;j<=4;j++){
          const y=lo+2.85+j*floor
          b.link(tip(y),pos(plan[i],y,1.014),.094,edge)
        }
      }
    }
  }
  lathe(b,...center,[[189.84,7],[190.37,7],[190.37,.1]],edge,A.cast,18)
  for(const p of plan){
    const t=pos(p,190)
    b.post(t[0],189.87,t[2],.63,.081,0x843d35,5,.076)
  }
  if(!near)return
  // The reflecting basin has its own shallow waterline. The surveyed
  // pedestrian bridge cuts the south-west lip at the revolving doors.
  for(const p of q.basin){
    b.surface(p,.042,0x243b39,A.water,2.52)
    loops(p[0],(u,v)=>{
      if(length(u,v)>.18)b.rail(u,v,.065,.132,.243,0xaba9a4,A.dressed)
    })
  }
  for(let j=0;j<8;j++){
    const a=pos(plan[j],.03,.984)
    b.link(a,pos(plan[j],3.02,1.009),.373,white,8)
    if(j!==5&&j!==6)b.link(a,pos(plan[(j+1)%8],2.96,1.01),.132,edge,7)
  }
  const ent=elevation(b,[-1434.513,-480.063],[-1426.887,-474.937])
  const m=ent.w*.5
  ent.door(m,.14,3.98,2.72,2.71)
  ent.box(m,.034,4.76,.147,8.933,0xcac8c3,4.108,A.dressed)
  ent.box(m,2.972,9.94,.37,4.22,white,.752,A.cast,3,true)
  ent.panel(.17,.14,ent.w-.34,2.66,0xeaf0ed,.032,A.reflection,[0,0,2,.858])
  for(let i=0;i<9;i++)ent.box(.031+i*(ent.w-.062)/8,1.532,.096,2.8,.22,steel,.14)
  const [x,z]=ent.pt(m,.672)
  ellipse(b,x,2.873,z,2.174,2.187,0,white,A.cast,32)
  lathe(b,x,z,[[2.622,2.148],[2.877,2.148],[2.903,1.845]],steel,A.cast,32)
  const curve=t=>ent.pt(m+1.867*cos(t),.67+1.867*sin(t))
  for(let j=0;j<14;j++){
    const a=curve(PI*j/14),c=curve(PI*(j+1)/14)
    b.post(a[0],.115,a[1],2.56,j%3===0?.048:.019,steel,5)
    b.wall(a,c,.132,2.523,0x557672,'glass')
    for(const y of [.156,2.512])b.rail(a,c,y,.082,.068,0x37484c)
  }
  for(const i of [1,8,11]){
    const p=curve(PI*i/14)
    b.wall([x,z],p,.118,2.438,0x5b858b,'glass')
    b.rail([x,z],p,1.068,.06,.098,0x34494a)
  }
  ent.box(m,2.909,4.36,.512,.167,0x233640,2.861)
  ent.sign(m,2.697,4.189,.407,'TURNING TORSO','#202e36','#ffffff',2.954,'500',38)
  for(const u of [m-2.248,m+2.248]){
    ent.line(u,.108,1.754,u,2.813,2.024,.082,white,8)
    ent.line(u,1.073,1.971,u,1.073,8.29,.041,white,8)
    for(let i=0;i<=6;i++)ent.line(u,.1,1.947+i*1.042,u,1.05,1.947+i*1.042,.029,white)
    for(const y of [.39,.63,.87])ent.line(u,y,1.951,u,y,8.19,.014,steel,4)
  }
  // Step nosings on the continuation of the mapped path to the promenade.
  for(let i=0;i<11;i++){
    const top=.091-.0067*i
    ent.box(m,top-.041,4.731,.082,.674,0xc0bcae,8.885+.67*i,A.concrete)
    ent.box(m,top+.001,4.731,.007,.063,0x706f6b,9.101+.67*i)
  }
}
export function basin(nav,q,rings){
  q.basin=rings
  for(const p of rings)nav.insert(p,-.2,.42,'basin')
  nav.block(-1431.08,-476.939,3.8,3.71,-.591,3.19)
}
