// The Dutch mill on Bastion Stenbock. The fixed sails clear the stage.
// Keep the sail frame, shingle silhouette and gallery readable from the
// opposite bank even when most of the fine lattice has been retired.
import {from,tint,loops} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,casement,pane} from './heritage.js'
import {elevation,lathe,ridge} from './detail.js'
import {mill,course} from './kvarnplan.js'

const {PI,cos,sin,abs}=Math
const black=0x1d2324,wood=0x6a5842,dark=0x292c2c,timber=0x484035,red=0x9e462c,
  zinc=0x737572,stone=0xa79d89,white=0xe6e1d3,pale=0xd4cdba,glass=0x859195,
  oak=0x92734f,green=0x38504a,steel=0x4d5652,iron=0x252928
const {x,z,direction:a,deck:H}=mill
const radial=(u,y,v)=>{const [e,s]=from(x,z,a,u,v);return [e,y,s]}

function lattice(b,near){
  const axle=16.463
  const g=elevation(b,from(x,z,a,-1),from(x,z,a,1))
  g.line(1,axle+.358,.996,1,axle,5.384,.261,iron,10)
  g.line(1,axle+.015,4.913,1,axle,5.714,.398,black,10)
  // Two rectangular stocks pass one another at the head. All four sails
  // have a narrow leading spar and a larger, pitched lattice to leeward.
  for(let k=0;k<4;k++){
    const t=k*PI*.5+.649,c=cos(t),s=sin(t),off=5.173+.284*(k%2)
    const p=(r,u,v=0)=>radial(c*r-u*s,axle+s*r+u*c,off-.089*(s*r+c*u)+v-.183*u)
    const timberBeam=(r,R,u,w,d,C=timber,end=w)=>{
      const p0=p(r,u-w,d),p1=p(r,u+w,d),p2=p(R,u+end,d),p3=p(R,u-end,d)
      const n0=p(r,u-w,-d),n1=p(r,u+w,-d),n2=p(R,u+end,-d),n3=p(R,u-end,-d)
      b.face(p0,p1,p2,p3,C,A.oak,[0,0,.2,2.1])
      b.face(n0,n3,n2,n1,C,A.oak,[0,0,2.1,.2])
      b.face(n0,p0,p3,n3,tint(C,.8))
      b.face(n1,n2,p2,p1,tint(C,1.18))
      b.face(n3,p3,p2,n2,C)
    }
    timberBeam(.007,10.415,0,.169,.138,0x56493a,.082)
    timberBeam(2.824,10.349,-.377,.036,.059,0x907351)
    timberBeam(2.824,10.349,1.334,.041,.046,0x635540)
    timberBeam(2.824,10.349,.579,.043,.045,0x78614a)
    b.face(p(3.66,-.34),p(10.285,-.34),p(10.285,-.071),p(3.66,-.071),0x72604a,A.oak,[0,0,2,.104])
    if(near){
      for(const u of [.259,.978])timberBeam(2.837,10.349,u,.023,.025,0x736047)
      for(let j=0;j<13;j++){
        const d=.025
        const l=2.877+j*.594
        b.face(p(l,-.366,.023),p(l+2*d,-.366,.023),p(l+2*d,1.397,.023),p(l,1.397,.023),iWood(j))
        b.face(p(l,-.366,.023),p(l,-.366,-.042),p(l,1.397,-.042),p(l,1.397,.023),timber)
        b.face(p(l,-.366,-.042),p(l+2*d,-.366,-.042),p(l+2*d,1.397,-.042),p(l,1.397,-.042),wood)
      }
      for(const r of [.49,1.168,2.751,5.583,9.943]){
        const v=r>5?.139:.198
        b.face(p(r,-v,.147),p(r+.079,-v,.147),p(r+.079,v,.147),p(r,v,.147),black)
      }
    }else{
      for(let j=0;j<6;j++){
        const r=2.873+j*1.475
        b.face(p(r,-.357),p(r+.106,-.357),p(r+.106,1.391),p(r,1.391),wood)
      }
    }
  }
  g.box(1,axle,.51,.51,.24,timber,5.798,A.oak)
  if(near){
    for(const i of [-1,1])for(const j of [-1,1]){
      g.box(1+i*.142,axle+j*.142,.082,.082,.066,zinc,5.931)
    }
  }
}
const iWood=j=>j%4===0?0x997d5b:0x796144

function roundhouse(b,near){
  const base=course(5.278),stage=course(8.325)
  b.extrude(base,-.11,H-.29,stone,A.dressed,3.722)
  b.extrude(stage,H-.266,.266,wood,A.oak,4.1)
  b.surface([stage],H-.261,0x594b39,A.oak,3.426)
  loops(base,(u,v,i)=>{
    const g=elevation(b,v,u),U=g.w*.5
    g.lip(U,.284,g.w+.066,.578,.093,0x786e64,.013)
    g.lip(U,H-.394,g.w+.229,.287,.174,timber,.021)
    if(i===0||i===4){
      g.arch(U,.077,2.172,2.927,.54,0x2a2a27,.151)
      g.arch(U,.099,1.995,2.796,.522,0x563e2d,.171,A.oak)
      g.voussoirs(U,2.464,1.087,.562,.24,stone,.236,11,A.dressed)
      for(const d of [-1,1]){
        g.box(U+d*1.214,1.28,.232,2.431,.236,stone,.133,A.dressed)
        if(near){
          for(const y of [.394,1.851])g.box(U+d*.588,y,.741,.073,.082,iron,.231)
          for(let j=1;j<=6;j++)g.box(U+d*j*.144,1.32,.014,2.389,.031,0x382a1e,.188)
          g.box(U+d*.123,1.09,.046,.277,.133,black,.254)
        }
      }
      g.box(U,1.516,.066,2.81,.06,timber,.228)
      g.sign(U,3.522,2.315,.331,'SLOTTSMÖLLAN','#392e25','#ecdec6',.211,'bold',23)
    }else if(near){
      g.panel(U-.562,1.682,1.124,1.305,white,.082,A.sash,pane(i))
      for(const d of [-1,1]){
        g.box(U+d*.599,2.32,.114,1.483,.136,white,.078)
        g.box(U,2.32+d*.684,1.226,.115,.152,white,.078)
      }
      g.box(U,2.321,.05,1.331,.066,pale,.101)
      g.box(U,2.312,1.07,.049,.066,pale,.101)
    }
  })
  loops(stage,(u,v,i)=>{
    const g=elevation(b,v,u),U=g.w*.5
    g.box(U,H-.163,g.w+.017,.397,.194,0x534c3e,.022,A.oak)
    for(const y of [H+.353,H+1.092])g.box(U,y,g.w+.083,.113,.126,white,.047,A.oak)
    const m=near?5:3
    for(let k=0;k<m;k++){
      const n=g.w*k/m
      g.box(n,H+.449,.118,1.377,.137,white,.046,A.oak)
      if(near&&k!==0)g.line(n,H+.426,.061,n+g.w/m,H+1.078,.061,.039,0xbeb99e)
    }
    const p=base[i]
    b.link([p[0],.923,p[1]],[u[0],H-.176,u[1]],.176,timber,6)
    if(near){
      for(const U of [1.476,g.w-1.476]){
        g.line(U,H-.334,-.112,U*.63+g.w*.185,1.191,-2.886,.127,0x504438,6)
        g.box(U,H-.266,.209,.183,2.916,0x433e31,-1.364,A.oak,3.57,true)
      }
      g.line(.066,H-.366,-.199,g.w-.066,H-3.398,-2.738,.094,0x60533e)
    }
  })
}

function tower(b,q,near){
  const bottom=course(4.667),top=course(2.779)
  const Y=15.673
  loops(bottom,(u,v,i)=>{
    const m=top[i],n=top[(i+1)%8]
    const g=elevation(b,v,u),U=g.w*.5
    b.face([v[0],H,v[1]],[u[0],H,u[1]],[m[0],Y,m[1]],[n[0],Y,n[1]],i%2?0x495056:0x515555,A.roof,[0,0,1.368,3.361])
    b.link([v[0],H,v[1]],[n[0],Y,n[1]],.087,black)
    // The glazing and fine reveals follow the taper of the wall.
    const V=(y)=>-.15851*(y-H)+.043
    for(let j=0;j<3;j++){
      if(j===0&&i%2===1||j===1&&i%2===0)continue
      const y=H+[.386,3.611,7.452][j],h=j===0?1.801:1.034,w=j===0?1.05:.792
      const p=(u,v,d=0)=>g.at(U+u*w,y+h*v,V(y+h*v)+d)
      b.face(p(-.52,0),p(.52,0),p(.52,1),p(-.52,1),j===0?0x66543c:glass,j===0?A.oak:A.reflection)
      for(const s of [-1,1])b.link(p(s*.551,-.04),p(s*.551,1.056),.067,white,5)
      for(const h of [0,1])b.link(p(-.602,h),p(.602,h),.066,white)
      if(near){
        for(const s of [-1,1]){
          b.link(p(0,0),p(s*.5,.5),.03,white)
          b.link(p(s*.5,.5),p(0,1),.03,white)
        }
        b.link(p(0,0),p(0,1),.029,white)
        b.link(p(-.5,.5),p(.5,.5),.03,white)
      }
    }
    if(near)for(let k=1;k<31;k++){
      const y=H+(Y-H)*k/31,r=(U-.718*k/31)-.01
      g.beam(U-r,y,U+r,y,.016,0x232423,V(y)-.028)
    }
  })
  lathe(b,x,z,[[Y-.162,2.693],[Y-.036,3.164],[Y+.29,3.257],[Y+.774,3.116],
    [Y+1.68,2.582],[Y+2.269,1.749],[Y+2.631,.778],[Y+2.761,.125],[Y+2.79,0]],
    0x333635,A.roof,near?16:10,1.439,a)
  lathe(b,x,z,[[Y-.147,2.879],[Y-.135,3.228],[Y+.026,3.319],[Y+.123,3.294]],0x262525,A.oak,16,1.446,a)
  b.post(x,18.386,z,.768,.054,steel)
  lattice(b,near)
  // The long winding arm reaches the opposite side of the gallery.
  const brace=(u,y,v,U,T,V,r,c=wood)=>b.link(radial(u,y,v),radial(U,T,V),r,c,5)
  brace(0,16.98,-3.734,0,H+.792,-8.664,.178,0x594738)
  for(const s of [-1,1]){
    brace(4.871*s,16.369,0,0,H+1.29,-8.493,.113)
    brace(4.78*s,16.372,0,0,16.372,0,.139)
    if(near)brace(2.234*s,16.388,-3.372,0,H+3.696,-7.471,.136)
  }
  roundhouse(b,near)
}

function cottage(b,q,near){
  b.extrude(q.ring,.014,2.913,0xfffaeb,A.plaster,4.239)
  const f=front(b,q,1)
  ridge(b,...f.pt(f.w*.5,-3.285),8.646,6.949,f.angle,2.921,2.454,0x956244,0xf5ebd6,A.pantile)
  for(let i=0;i<4;i++){
    const g=front(b,q,i),n=i%2?3:2
    g.lip(g.w/2,.137,g.w,.305,.071,0x756958)
    g.lip(g.w/2,2.852,g.w+.066,.163,.184,pale)
    for(let j=0;j<n;j++){
      const u=g.w*(j+.5)/n
      if(i===1&&j===1){
        g.box(u,1.286,1.162,2.236,.118,green,.052,A.oak)
        g.lip(u,.105,1.445,.171,.442,stone)
        g.lip(u,2.462,1.405,.139,.183,white)
        if(near)g.box(u+.339,1.043,.184,.076,.067,oak,.144)
      }else casement(g,u,.927,.954,1.309,near,green,.038,.028,j,1)
    }
  }
  f.box(5.263,5.324,.621,1.497,.726,0xf4ead8,-3.234,A.plaster)
  f.box(5.263,6.029,.814,.142,.841,dark,-3.24)
}
export function millSupports(nav,q){
  const base=course(5.278),stage=course(8.325)
  loops(stage,(u,v,i)=>{
    const g=elevation(null,v,u)
    const s=mill.direction+(.5-i)*Math.PI/4
    nav.block(...from(x,z,s,0,5.631),.379,.946,s,2.139).house=q
    for(const n of [1.476,g.w-1.476]){
      nav.block(...g.pt(n*.703+g.w*.148,-2.678),.253,.659,g.angle,1.922).house=q
    }
  })
}
export const millBuildings={422855:tower,863946:cottage}
