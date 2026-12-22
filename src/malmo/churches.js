import {from,tint,loops,length,quad,oval} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {tree} from './lund.js'
import {elevation,lathe,ridge,frustum,sphere} from './detail.js'
const {abs,sin,cos,min,max,hypot,PI,round}=Math
const ivory=0xe6e1d8,snow=0xffefd4,gold=0xd6ac5a,amber=0xe6a765,metal=0x465854,
  iron=0x35312d,lead=0x212528,light=0xe4c3a0,slate=0x484645,
  copper=0x6da292,brick=0xf5c1a8,sand=0xdfbd8b,mason=0xb97864

function ringFace(b,w,u,h,r,col,v=.272,n=32){
  const at=t=>w.at(u+r*cos(t*PI*2/n),h+r*sin(t*PI*2/n),v)
  for(let i=0;i<n;i++)b.face(w.at(u,h,v),at(i),at(i+1),null,col)
}
export function timepiece(b,w,u,h,r=1.36,near=true){
  ringFace(b,w,u,h,r,0x56352b,.209,20)
  ringFace(b,w,u,h,r*.918,gold,.24,24)
  ringFace(b,w,u,h,r*.865,0x242d32,.26,24)
  if(near)for(let i=0;i<12;i++){
    const c=cos(i*PI/6),s=sin(i*PI/6)
    w.beam(u+r*.73*c,h+r*.73*s,u+r*.832*c,h+r*.832*s,.088,gold,.32)
  }
  w.beam(u,h,u-r*.475,h+r*.332,.142,snow,.36)
  w.beam(u,h,u+r*.57,h+r*.47,.11,snow,.39)
  ringFace(b,w,u,h,r*.089,gold,.43,10)
}
function rose(b,w,u,y,r,near){
  ringFace(b,w,u,y,r+.38,light,.235)
  ringFace(b,w,u,y,r+.24,0x783c28,.265)
  ringFace(b,w,u,y,r,0x2d4047,.289)
  if(!near)return
  for(let i=0;i<12;i++){
    const c=cos(i*PI/6),s=sin(i*PI/6)
    w.beam(u,y,u+c*r,y+s*r,r*.043,light,.32)
    const j=i*PI/6+PI/12
    ringFace(b,w,u+cos(j)*r*.729,y+sin(j)*r*.729,r*.168,sand,.345,9)
    ringFace(b,w,u+cos(j)*r*.729,y+sin(j)*r*.729,r*.134,0x3e5960,.35,9)
  }
  ringFace(b,w,u,y,r*.351,sand,.379,14)
  ringFace(b,w,u,y,r*.262,0x6c4542,.397,12)
}
function lancet(b,w,u,base,width,height,profile,near,door=false,v=.054){
  const r=width*.5
  const head=base+height-(profile?width*.87:r)
  const wall=door?0xbd9d7e:0x9ca5a6
  const tile=door?A.oak:A.reflection
  w.panel(u-r-.159,base,width+.318,head-base,0x4c3029,v)
  w.panel(u-r,base+.04,width,head-base,wall,v+.035,tile,[0,0,width/2.5,height/4],.62)
  if(profile){
    const vector=(k,angle,p,t)=>w.at(u+k*(r-2*r*(1-cos(angle))),head+(2*r+p)*sin(angle),t)
    for(const k of [-1,1]){
      const n=near?6:3
      for(let i=0;i<n;i++){
        const a=i*PI/(3*n),d=(i+1)*PI/(3*n)
        const p=vector(k,a,0,v+.046),q=vector(k,d,0,v+.046)
        b.face(p,q,w.at(u,head,v+.046),null,door?0x553826:0x344248)
        const s=[p[0],p[1],p[2]],f=[q[0],q[1],q[2]]
        s[0]+=cos(w.angle)*k*.18;s[2]-=sin(w.angle)*k*.18;s[1]+=.31*sin(a)
        f[0]+=cos(w.angle)*k*.18;f[2]-=sin(w.angle)*k*.18;f[1]+=.31*sin(d)
        b.face(p,q,f,s,i%2?0xa35a3d:0x834134)
      }
    }
  }else{
    w.arch(u,head-.02,width,r+.02,r,0x2d3e41,v+.044,-1,near?10:4)
    if(near)w.voussoirs(u,head,r,r,.215,0xad6d4b,v+.157,12)
  }
  if(!near)return
  for(const s of [-1,1]){
    w.box(u+s*(r+.09),(head+base)*.5,.17,head-base,.211,0xb47458,v+.075)
    if(!door)w.panel(u+s*width*.201-.035,base,.07,head-base+r*.59,0x8e7561,v+.076)
    else w.box(u+s*.14,base+1.246,.065,.431,.091,gold,v+.147)
  }
  if(!door){
    for(let j=base+.772;j<head;j+=1.075)w.panel(u-r,j,width,.043,iron,v+.082)
    if(width>2.21)ringFace(b,w,u,head+width*.29,width*.101,0x795442,v+.095,12)
  }
  w.panel(u-.055,base,.11,head-base+r*.564,door?lead:light,v+.101)
  w.lip(u,base,width+.67,.21,.376,door?0x938577:sand,v)
}
function cross(b,x,z,y,h,gild=false){
  const color=gild?gold:lead
  b.post(x,y,z,h,.079*h*.3,color,6,.053)
  b.box(x,y+.67*h,z,h*.42,.038*h,.054*h,color,.127)
  if(gild)sphere(b,x,y+.18*h,z,.31,.31,.31,gold)
}
function steeple(b,x,z,a,kind,near){
  const john=kind==='john',petri=kind==='petri'
  const H=john?35.42:petri?46.14:21.3
  const W=john?11.05:petri?14.72:8.2
  const y=H-(petri?16:12)
  const corners=quad(x,z,W,W,a)
  b.extrude(corners,0,H,brick,A.bond,3.98,0x574739)
  loops(corners,(p,q,i)=>{
    const w=elevation(b,q,p),c=W*.5
    for(const h of [13,17.1,y-.45,y+2,H-.342]){
      if(h>=H)continue
      w.lip(c,h,W+.32,.37,.31,h<21?mason:0xbb7256)
      if(near)w.panel(-.025,h+.23,W+.05,.077,sand,.17)
    }
    for(const k of [-1,1]){
      w.box(c+k*(c-.57),H*.5,.92,H,.5,brick,.141,A.bond,4.14)
      if(near){
        w.panel(c+k*(c-1.11),20,.12,H-21,0x6b3225,.108)
        w.box(c+k*(c-.57),H-.46,1.3,1.1,.71,0xab5738,.39)
      }
    }
    const n=john?3:2
    for(let j=0;j<n;j++){
      const u=c+(j-(n-1)*.5)*(W-3.1)/n
      const ht=petri?7.53:5.11,width=(W-3.52)/n*.743,foot=y+2.42
      lancet(b,w,u,foot,width,ht,petri,near)
      if(near)for(let l=foot+.3;l<foot+ht-width*.74;l+=.436)
        w.panel(u-width*.47,l,width*.94,.169,0x27211e,.205)
    }
    if(john)timepiece(b,w,c,H-2.14,1.52,near)
    if(petri){
      timepiece(b,w,c,H-3,2.053,near)
      for(let j=0;j<3;j++)lancet(b,w,c+(j-1)*2.65,18,1.825,9.931,true,near)
      if(near){
        for(let j=0;j<9;j++){
          w.panel(.687+j*1.526,H-.36,.7,.84,0x99452f,.217)
          w.panel(.52+j*1.526,14.4,.91,1.42,0x632f23,.098)
        }
        for(const s of [-1,1])w.panel(c+s*4.02-.13,18,.25,10,0x723728,.118)
      }
      if(i===3){
        lancet(b,w,c,.265,4.82,8.35,true,near,true,.38)
        rose(b,w,c,11.02,1.54,near)
      }
    }
  })
  if(john){
    frustum(b,x,z,W+1.04,W+1.04,a,H-.25,3.52,8.99,8.99,0xcbdfc8,A.copper)
    // Swept copper crown, narrow lantern and short staff.
    lathe(b,x,z,[[38.41,5.08],[39.35,5.61],[40.6,4.84],[42.84,3.95],
      [44.37,3.51],[45.26,3.83],[46.37,3.02],[51.67,.67],[54.48,.24]],0xe4ecd5,A.copper,12)
    for(let i=0;i<8;i++){
      const j=PI*i/4
      b.link([x+cos(j)*3.812,45.263,z+sin(j)*3.812],[x+cos(j)*.7,51.57,z+sin(j)*.7],.061,metal)
    }
    cross(b,x,z,54.32,5.68,true)
  }else if(petri){
    frustum(b,x,z,15.77,15.77,a,H-.25,4.55,9.02,9.02,0x67736d,A.roof)
    lathe(b,x,z,[[48.75,6.11],[53.5,5.35],[55.19,5.72],[91.1,.405],[94.74,.116]],0x625e56,A.roof,8,1,a+PI/8)
    for(let i=0;i<8;i++){
      const p=PI*i*.25+a+PI/8
      b.link([x+5.73*cos(p),55.19,z+5.73*sin(p)],[x+.433*cos(p),91.12,z+.433*sin(p)],.09,0x847767)
    }
    for(const [u,v] of corners){
      b.post(u,H-2.51,v,6.1,1.24,0x9d543b,8,1.16)
      b.post(u,H+3.45,v,.42,1.41,0x633f32,8)
      b.post(u,H+3.87,v,5.79,1.386,metal,8,.014)
      b.post(u,H+9.58,v,1.55,.048,gold,5)
    }
    cross(b,x,z,94.47,3.53,true)
  }else{
    lathe(b,x,z,[[H,6.1],[H+1,6.14],[H+1.74,4.41],[H+6.6,1.47],[H+14,.16]],ivory,A.copper,8)
    cross(b,x,z,H+13.8,2.35)
  }
}
function nave(b,q,near,kind){
  const john=kind==='john',petri=kind==='petri'
  const H=john?13.09:petri?13.63:11.52
  const tint0=john?0xf9cab2:petri?0xe8c5a5:0xf5b59f
  const roof=john?0x956854:0x605956
  b.surface(q.poly,H,0x6d5244,A.roof)
  loops(q.ring,(p,d,i)=>{
    const w=elevation(b,d,p),L=w.w
    if(L<.001)return
    w.panel(0,0,L,H,tint0,0,A.bond,[0,0,L/3.6,H/3.6],.71)
    w.panel(0,0,L,1.141,0x8f8475,.045,A.dressed,[0,0,L/2,.72])
    if(near){
      w.lip(L/2,1.14,L,.168,.267,0xb29b80)
      w.lip(L/2,H-.42,L,.365,.326,0x8d422b)
      w.panel(0,H-.784,L,.096,sand,.063)
    }
    if(!q.open.includes(i)||L<2.8) return
    const n=max(1,round(L/(john?4.7:5.36)))
    for(let j=0;j<n;j++){
      const u=L*(j+.5)/n,wid=min(2.97,L/n*.59)
      lancet(b,w,u,2.35,wid,(H-4.19),petri,near)
      if(near&&L/n>3.74){
        w.box(u+L/n*.481,5.56,.663,11.32,.835,tint0,.297,A.bond,4)
        w.lip(u+L/n*.481,6.3,.84,.28,1.027,0xe4b591)
        w.box(u+L/n*.481,11.18,.82,.22,1.11,roof,.42)
      }
    }
  })
}
function westEnd(b,x,z,a,width,H,apex,near,john){
  const p=u=>from(x,z,a,u)
  const w=elevation(b,p(-width*.5),p(width*.5))
  const c=width*.5
  b.face(w.at(-.15,0),w.at(width+.15,0),w.at(width+.15,H),w.at(-.15,H),brick,A.bond,[0,0,width/4,H/4],.736)
  b.face(w.at(-.16,H),w.at(width+.16,H),w.at(c,apex),null,brick,A.bond,[0,0,width/4,(apex-H)/4])
  for(const j of [0,width]){
    w.beam(j,H,c,apex,.42,light,.36)
    w.beam(j-.26*Math.sign(j-c),H-.252,c,apex-.696,.205,mason,.337)
    w.box(j,6.91,.924,14,.91,brick,.047,A.bond,3.34)
  }
  rose(b,w,c,john?11.78:13.33,john?2.98:2.27,near)
  lancet(b,w,c,.29,4.331,6.53,!john,near,true,.071)
  for(const side of [-1,1]){
    w.box(c+2.5*side,2.49,.47,4.752,.622,0x9b4838,.26)
    w.box(c+2.5*side,4.63,.67,.637,.882,light,.26)
    w.box(c+1.66*side,.81,.21,1.15,.22,metal,.31)
  }
  if(near){
    for(let k=0;k<3;k++)w.lip(c,.06+k*.093,6.68-k*.29,.14,1.447-k*.345,0xa89984,.03,true)
    w.voussoirs(c,4.685,2.45,2.48,.424,light,.423,18)
    w.voussoirs(c,4.685,2.876,2.92,.166,0x82341e,.354,18)
    for(let i=0;i<3;i++)lancet(b,w,c-1.84+i*1.84,15.85,.88,i===1?4.556:3.01,false,true)
  }
}
export function church(b,q,near){
  const john=q.name==='Sankt Johannes kyrka',petri=q.name==='Sankt Petri kyrka'
  if(john){
    nave(b,q,near,'john')
    const a=-.056
    ridge(b,176.1,1634.43,46.79,22.26,a,12.79,11.8,0xb68672,0xa24e32,A.pantile,1.04)
    ridge(b,185.54,1635,32.4,13.43,a+PI/2,12.39,8.91,0x8e5647,0xa2492c,A.pantile)
    westEnd(b,148.72,1633,-PI/2+a,11.72,15.55,24.78,near,true)
    for(const side of [-1,1]){
      const u=155.54-side*.63,v=1633.15+11.18*side
      lathe(b,u,v,[[0,2.3],[1.25,2.3,0x968473,A.dressed],[15.2,2.06,brick,A.bond],[16.51,2.34,brick,A.bond],
        [17.36,2.02,ivory,A.copper],[18.58,1.68,ivory,A.copper],[21.67,.42,ivory,A.copper],[22.33,.047,ivory,A.copper]],brick,A.bond,12)
      b.post(u,22.33,v,1,.058,gold,5)
    }
    lathe(b,198,1636,[[12.93,10.03],[13.31,10.97],[21.46,0]],0xa97b5e,A.pantile,16)
    steeple(b,186.5,1625.3,a,'john',near)
  }else if(petri){
    nave(b,q,near,'petri')
    const a=.031
    const run=quad(279.3,216.25,60.87,12.23,a)
    b.extrude(run,13.21,6.46,light,A.bond,3.725)
    ridge(b,279.3,216.25,61.74,13.5,a,19.5,11.51,slate,0x904932,A.roof,1.49)
    for(const s of [-1,1]){
      const x=280.1+.267*s,z=216.2+9.21*s
      ridge(b,x,z,55.66,7.53,a,13.51,4.91,0x57534c,0x853825,A.roof)
      const w=elevation(b,from(279.3,216.25,a,-27*s,6.164*s),from(279.3,216.25,a,27*s,6.164*s))
      for(let i=0;i<11;i++)lancet(b,w,3.1+4.82*i,15.97,1.751,3.11,true,false)
    }
    ridge(b,284.1,224.3,22.66,14.91,PI/2+a,13.21,10.643,slate,0xba5737,A.roof)
    const w=elevation(b,[276.52,236.11],[291.23,235.53])
    for(let i=0;i<13;i++){
      const H=10.964-abs(i-6)*1.554
      w.box((i+.5)*w.w/13,13.11+H*.5,w.w/13+.012,H,.584,brick,.23,A.bond,3)
      w.box((i+.5)*w.w/13,13.14+H,w.w/13+.116,.193,.735,0x713729,.266)
      if(i%2!==0&&H>3.7)w.panel((i+.5)*w.w/13-.273,14.053,.613,H-1.823,0x793729,.558)
    }
    lathe(b,306,215,[[13.2,11],[13.9,11.35],[20.26,4.7],[29.02,0]],0x62574f,A.roof,12)
    steeple(b,246.97,214.49,a,'petri',near)
  }else{
    nave(b,q,near,'caroli')
    ridge(b,490,160,29.24,18.48,.013,11.45,9.23,0xac6c55,brick,A.pantile)
    ridge(b,489,160,27.8,14.2,PI/2,11.37,8.06,0xb27f62,brick,A.pantile)
    steeple(b,477.44,160.02,0,'caroli',near)
  }
}

// The six-sided Pauli church is on Kungsgatan in the eastern context
// ring. It appears down Hjalmar Gullbergsgatan across the canal. There
// is no playable shortcut across the block or through the tower.
export function pauli(b,q){
  const x=974.78,z=652.53,wall=0xffe6b5,tin=0xc0ccd0,sill=0xc9a16d,H=14.6
  b.extrude(q.ring,-.28,H+.28,wall,A.lintel,3.8,lead)
  const dome=[[H-.21,20.56],[H+.32,20.9,0x64666a],[19.85,7.23,tin],
    [20.14,7.11,0x707070],[21.5,6.37,wall,A.lintel],
    [25.37,6.37,wall,A.lintel],[25.82,6.67,iron],
    [28.58,4.76,tin],[32.18,4.62,tin],[32.52,5.08,0x656566],
    [34.14,4.19,tin],[43.99,.86,tin],[46.89,.134,tin]]
  lathe(b,x,z,dome,tin,-1,6)
  cross(b,x,z,46.89,2.77,true)
  // Trees in the Kungsgatan allée. This is skyline planting, outside
  // the city limit, with no associated navigable surface.
  let index=0
  for(const s of [-1,1])for(const offset of [-11.4,11.4]){
    for(let i=0;i<6;i++)tree(b,{x:x+.849*s*(31+i*8.46)+offset*.531,
      z:z-.531*s*(31+i*8.46)+offset*.849,i:index++,h:11+(i*7)%6,
      woodland:true,garden:true},false)
  }
  const point=(i,r)=>[x+cos(i*PI/6)*r,z+sin(i*PI/6)*r]
  for(let i=0;i<6;i++){
    const f=elevation(b,q.ring[(i+1)%6],q.ring[i])
    f.panel(0,0,f.w,1.97,0x958476,.06,A.dressed,[0,0,f.w/3,.74])
    for(const h of [5.64,13.26,14.01])f.panel(0,h,f.w,.245,sill,.072)
    for(let k=0;k<5;k++)f.arch(f.w*(k+1)/6,6.26,1.98,5.76,.99,0x383c46,.137,-1,5)
    for(const k of [-1,0,1]){
      const u=f.w*.5+3.325*k
      f.arch(u,.071,k?1.882:2.91,4.059,k?.948:1.425,k?0x4f4240:0x32281f,.088,-1,6)
      f.voussoirs(u,k?3.23:2.711,k?.964:1.492,k?.95:1.425,.306,sill,.149,6)
    }
    const drum=elevation(b,point(i*2+2,6.37),point(i*2,6.37))
    for(const u of [1.579,3.18,4.79])drum.arch(u,21.6,1.099,3.34,.544,lead,.114,-1,5)
    timepiece(b,elevation(b,point(i*2+2,4.81),point(i*2,4.81)),2.405,30.29,1.56,false)
    const [e,s]=point(i*2,18.86)
    lathe(b,e,s,[[0,2.22],[1.97,2.22,0x83796a,-1],[15.6,2.22],
      [16.17,2.49,sill],[17.04,2.02,tin,-1],[23.36,.21,tin,-1],[24.54,.04,gold,-1]],
      wall,A.lintel,6)
    const [u,v]=point(i*2+1,8.59)
    lathe(b,u,v,[[17,1.4],[24.92,1.4],[25.5,1.61,sill],[26.24,1.14,tin,-1],
      [32.08,.14,tin,-1],[33.56,.038,gold,-1]],wall,A.lintel,6)
  }
}
