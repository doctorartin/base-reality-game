// The glasshouses behind Malmöhus. Span count and glazing bars are
// approximations on the four measured walls of each OSM growing house.
import {from,length,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,casement} from './heritage.js'
import {elevation,lathe,ridge} from './detail.js'
import {perennial} from './herbarium.js'
import {sconce,table} from './streetcraft.js'
import {leaves} from './lund.js'

const {PI,ceil,min,max,cos,sin,round}=Math
const black=0x1e2926,panel=0xa9ccb8,glaze=0xc1dbce,lead=0x718378,post=0xabb7ac,
  iron=0x475249,tomato=0xa63d27,wood=0x84613f,white=0xf2eee2,brass=0xb99957,
  paper=0xe6e1d4,green=0x2d5945,clay=0x9d6658,zinc=0xb5b7a3
function glasshouse(b,q,near){
  const nursery=q.id===670540,cafe=q.id===536616,bay=q.id===631994
  const n=nursery?7:1,H=q.h,R=q.rise
  const k=cafe||bay?1:q.id===535604?2:0
  const [A0,B0,C0,D0]=Array.from({length:4},(_,j)=>q.ring[(j+k)%4])
  const width=length(D0,C0),depth=length(A0,D0),m=max(1,ceil(depth/1.147))
  const p=(s,d,y)=>{
    const x=(A0[0]+s*(B0[0]-A0[0]))*(1-d)+(D0[0]+s*(C0[0]-D0[0]))*d
    const z=(A0[1]+s*(B0[1]-A0[1]))*(1-d)+(D0[1]+s*(C0[1]-D0[1]))*d
    return [x,y,z]
  }
  const pos=(u,v)=>{const [x,y,z]=p(u,v,0);return [x,z]}
  const roof=(l,t,r,d,c=glaze)=>b.face(l,t,r,d,c,near?'glass':A.reflection,[0,.12,.84,.83])
  b.extrude(q.ring,-.012,.362,0x93907e,A.concrete)
  for(let i=0;i<4;i++){
    const f=front(b,q,i),w=f.w,w1=near?1.26:3.26,len=ceil(w/w1)
    f.panel(0,.334,w,H-.339,cafe?0xdae4dc:panel,.018,near?'glass':A.reflection)
    f.box(w*.5,.373,w,.118,.123,lead,.017)
    f.box(w*.5,H-.042,w,.213,.171,iron,.011)
    f.box(w*.5,H-.647,w,.076,.068,post,.038)
    for(let j=0;j<=len;j++){
      const u=w*j/len
      f.box(u,H*.5,.087,H,.081,post,.035)
      if(j%6===5&&near){
        f.line(u,H-.659,.026,u-w/len,.389,.036,.034,zinc,4)
        f.line(u,.389,.026,u-w/len,H-.659,.036,.024,zinc,4)
      }
    }
  }
  for(let i=0;i<n;i++){
    const u=i/n,v=(i+1)/n,t=(i+.5)/n
    const S=p(t,0,H+R),E=p(t,1,H+R)
    roof(p(u,0,H),p(v,0,H),S,null,panel)
    roof(p(v,1,H),p(u,1,H),E,null,panel)
    for(const s of [u,v]){
      roof(p(s,0,H),p(s,1,H),E,S)
      b.link(p(s,0,H),p(s,1,H),.084,post,5)
      const n=near?m:2
      for(let j=0;j<=n;j++){
        const d=j/n
        b.link(p(s,d,H),p(t,d,H+R),.049,post,4)
      }
      if(near){
        const x=s*.48+t*.52
        b.link(p(x,0,H+R*.52),p(x,1,H+R*.52),.032,post,4)
        for(const y of [0,1])b.link(p(s,y,H),p(s*.5+t*.5,y,H+R*.5),.041,lead,4)
      }
    }
    b.link(S,E,.087,lead,5)
    if(near){
      for(const end of [0,1]){
        for(let l=-2;l<=2;l++){
          const side=(i+.5+.163*l)/n
          b.link(p(side,end,H),p(side,end,H+R*(1-.327*Math.abs(l))),.032,zinc,4)
        }
      }
      const c=elevation(b,pos(t,.032),pos(t,.968))
      if(nursery)for(const d of [.14,.356,.594,.832]){
        const x=(i+d)/n
        const f=elevation(b,pos(x,.051),pos(x,.949))
        f.box(f.w*.5,1.076,f.w,.159,.916,0x656044,0,A.oak)
        perennial(b,...f.pt(f.w*.5),f.angle,f.w,.955,1.432,(i+round(d*6))%4,false,1.112)
        for(let j=0;j<7;j++){
          const [e,s]=f.pt((j+.5)*f.w/7)
          b.panel(e,1.089,s,1.707,1.376,f.angle+.72,0xcac995,'leaf',leaves((n+j)%2,j%2))
        }
      }
      if(cafe||bay){
        for(const s of [-1,1]){
          const v=s*(width*.269)
          for(let j=0;j<4;j++){
            const l=c.w*(j+.5)/4
            if(cafe)table(b,...c.pt(l,v),c.angle,0,false,j%2?0xdfb393:0x9e4633,.35)
            else{
              c.box(l,.816,2.053,.168,.931,wood,v)
              perennial(b,...c.pt(l,v),c.angle,2.023,.941,.981,(j+(s>0?1:0))%4,false,.94)
            }
            const B=c.pt(l,v*.79)
            lathe(b,...B,[[2.174,.149],[2.537,.233],[2.578,.251],[2.649,.246]],clay,-1,7)
            c.line(l,2.496,v*.79,l,H+.396,v*.738,.013,iron,4)
            perennial(b,...B,c.angle,.643,.423,.614,(j+2)%4,false,2.498)
          }
        }
        // A garland suspended from the roof purlins.
        for(let j=0;j<18;j++){
          const u=c.w*(j+.5)/18,y=3.246-.416*sin((j+.5)*PI/18)
          b.face(c.at(u-.163,y),c.at(u+.163,y),c.at(u,y-.403),null,
            [0xb34b38,0xc8b577,0xf1edcd,0x53817d][j%4])
        }
      }else if(!nursery){
        for(const v of [-1.112,1.146]){
          c.box(c.w*.5,.822,c.w-.744,.116,1.088,lead,v)
          perennial(b,...c.pt(c.w*.5,v),c.angle,c.w-.75,1.035,1.542,3,true,.915)
        }
      }
    }
  }
  const g=front(b,q,cafe?3:bay?2:2)
  const u=cafe?g.w*.53:bay?g.w*.681:g.w*.5
  g.box(u,2.345,2.493,.126,.112,iron,.138)
  for(const s of [-1,1]){
    g.box(u+s*1.178,1.19,.091,2.413,.119,iron,.146)
    g.box(u+s*.072,1.21,.061,2.321,.109,lead,.127)
    g.box(u+s*.154,1.107,.046,.314,.098,brass,.201)
  }
  if(bay)g.sign(u,2.577,3.546,.382,'SLOTTSTRÄDGÅRDEN','#254537','#f7f3e7',.18,'bold',27)
}

// Low, white cafe with the hatch on the south elevation. The terrace
// sits inside the surveyed seating area across the public garden path.
function cafe(b,q,near){
  b.extrude(q.ring,-.019,3.307,0xf3eddb,A.plaster,4.792)
  const f=front(b,q,4),U=f.w/2
  ridge(b,...f.pt(U,-4.422),f.w+.423,9.485,f.angle,3.282,2.288,0x8e502f,white,A.pantile,3.451)
  for(let i=0;i<q.ring.length;i++){
    const g=front(b,q,i)
    g.lip(g.w/2,.25,g.w,.427,.094,0x92867e)
    g.lip(g.w/2,3.205,g.w+.09,.149,.223,green)
    if(i===4||g.w<3.142)continue
    for(let j=0;j<Math.floor(g.w/2.677);j++){
      casement(g,g.w*(j+.5)/Math.floor(g.w/2.677),.895,1.445,1.704,near,green,.076,.034,j,1)
    }
  }
  f.box(U,1.635,9.335,1.893,.117,green,.057)
  for(let j=0;j<4;j++){
    const u=U+(j-1.5)*2.258
    f.panel(u-1.049,.921,2.098,1.525,0x726251,.124,A.room,[0,.12,.477,.742])
    f.box(u,.954,2.168,.101,.594,wood,.333,A.oak,1.146)
    f.box(u,1.83,.087,1.494,.084,green,.142)
    if(near){
      f.box(u,2.171,2.141,.053,.079,green,.142)
      for(let l=0;l<3;l++)f.box(u-.453+l*.203,1.146,.146,.271,.141,[0xe6dcc6,0xb78d63,tomato][l],.336)
    }
  }
  f.sign(U,2.887,7.597,.537,'SLOTTSTRÄDGÅRDENS KAFÉ','#00000000','#223c2d',.162,'bold',32)
  for(const s of [-1,1])if(near)sconce(b,f,U+s*4.932,2.469)
  f.box(U+.714,5.024,.644,1.702,.734,0xe3dbc6,-4.374)
  f.box(U+.716,5.901,.872,.168,.871,lead,-4.371)
}
export const growingHouses={670540:glasshouse,269480:glasshouse,535604:glasshouse,536616:glasshouse,631994:glasshouse,267883:cafe}
