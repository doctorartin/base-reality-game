// Stone setting-out for older Malmö. The openings are measured in metres,
// and sit above the terrain datum regardless of the orientation of a street.
import {from,loops,length,tint} from '../stockholm/geometry.js'
import {elevation,lathe,ridge,sphere} from './detail.js'
import {arcadeDeck,arcadeFace} from './arcades.js'
import {A} from './materials.js'
const {cos,sin,PI,abs,min,max,round}=Math
const white=0xffffff,shadow=0x342e29,ash=0xb3a38a,iron=0x44403a,ivory=0xe6dcc4
export const front=(b,q,i)=>elevation(b,q.ring[(i+1)%q.ring.length],q.ring[i])
export const pane=(n,row=1,cols=4,rows=3)=>[
  ((n%cols)+.042)/cols,((row%rows)+.044)/rows,((n%cols)+.958)/cols,((row%rows)+.962)/rows
]
export function casement(f,u,y,w,h,near,trim=ivory,rise=0,v=.05,ix=0,style=0){
  const a=u-w/2
  // Niches, voussoirs and jambs stand forward. Don't put a stepped box
  // behind an arch. The face of the glass itself is recessed.
  const tile=style===2?A.retail:style===1?A.sash:A.frame
  const uv=style===2?pane(ix,0,2,1):pane(ix,Math.floor(y/3))
  if(!near){
    f.panel(a,y,w,h,0xf1f0e2,v,rise?A.arch:tile,uv)
    return
  }
  if(rise){
    f.arch(u,y-.06,w+.18,h+.17,rise+.083,shadow,v,-1,8)
    f.arch(u,y,w,h,rise,white,v+.02,tile,10,uv)
    f.voussoirs(u,y+h-rise,w/2+.065,rise+.066,.145,trim,v+.165,9)
    f.box(u,y+h+.14,.26,.33,.15,tint(trim,1.08),v+.179)
  }else{
    f.panel(a-.07,y-.06,w+.14,h+.12,shadow,v)
    f.panel(a,y,w,h,white,v+.016,tile,uv)
    f.lip(u,y+h+.1,w+.48,.152,.172,trim,v)
  }
  for(const s of [-1,1]){
    const x=u+s*(w/2+.131)
    f.panel(x-.073,y-.025,.146,h-rise+.065,trim,v+.16)
    const inside=x-.072*s
    f.panel(inside-.033,y,.073,h-rise,ash,v+.127)
    if(rise&&h>2.42)f.box(x,y+h-rise,.325,.125,.23,trim,v+.088)
  }
  f.lip(u,y-.068,w+.53,.13,.243,trim,v,true)
}
export function flag(b,x,z,h,color=0x1767a0,a=0,w=2.7,emblem){
  b.post(x,0,z,h,.048,0xe3e0d0,6,.026)
  b.post(x,h,z,.129,.072,0xe9b24c,6,.04)
  const bottom=h-w*.68
  const pt=(t,s,face=0)=>{
    const [u,v]=from(x,z,a,t*w,.084*sin(t*7)+.042*sin(5*t+s*2)+face)
    return [u,bottom+s*w*.625-.168*t+.072*sin(t*6),v]
  }
  const gold=color===0x1767a0||color===0xb62423
  const d=[0,.16,.3125,.4375,.65,.82,1]
  function band(left,right,y,h,c){
    b.face(pt(left,y),pt(right,y),pt(right,y+h),pt(left,y+h),c)
  }
  for(let i=1;i<d.length;i++){
    if(gold&&i!==3){
      band(d[i-1],d[i],0,.395,color)
      band(d[i-1],d[i],.395,.2,0xfeca23)
      band(d[i-1],d[i],.595,.405,color)
    }else band(d[i-1],d[i],0,1,gold?0xfeca23:color)
  }
  if(!emblem)return
  for(const side of [-.031,.031]){
    function mark(c,...pts){
      const p=pts.map(([t,s])=>pt(t,s,side))
      b.face(p[0],p[1],p[2],p[3]||null,c)
    }
    const yellow=0xf5c500
    if(emblem==='EU'){
      for(let j=0;j<12;j++){
        const t=PI*j/6,u=.5+.192*cos(t),y=.5+.308*sin(t)
        mark(yellow,[u-.024,y],[u,y+.041],[u+.024,y],[u,y-.037])
      }
    }else{
      // Malmö's crowned red griffin, simplified for a small waving flag.
      const red=0xb72226
      mark(red,[.39,.242],[.49,.572],[.598,.555],[.659,.206])
      mark(red,[.376,.577],[.436,.704],[.604,.689],[.577,.458])
      mark(red,[.604,.677],[.655,.765],[.636,.566],[.558,.516])
      mark(red,[.393,.603],[.354,.584],[.321,.467],[.428,.533])
      mark(red,[.489,.481],[.334,.448],[.422,.414])
      mark(yellow,[.405,.71],[.39,.844],[.503,.753],[.6,.865])
      mark(yellow,[.402,.706],[.455,.829],[.6,.841],[.595,.701])
      mark(iron,[.414,.616],[.426,.65],[.456,.618],[.43,.591])
    }
  }
}
export function clock(f,u,y,r,v=.34,metal=0xb18742,dial=0x27342f,hand=0xf5df9e){
  function disc(rad,depth,col){
    for(let i=0;i<32;i++){
      const pt=t=>f.at(u+rad*cos(t),y+rad*sin(t),depth)
      const a=i*PI/16,b=(i+1)*PI/16
      const center=f.at(u,y,depth)
      // Face normal toward the street.
      f.face(center,pt(a),pt(b),null,col)
    }
  }
  disc(r,v,metal)
  disc(r*.915,v+.025,dial)
  for(let k=0;k<12;k++){
    const t=k*PI/6
    f.beam(u+r*.73*sin(t),y+r*.73*cos(t),u+r*.854*sin(t),y+r*.854*cos(t),.046,hand,v+.044)
  }
  for(const [a,d] of [[-.94,.49],[1.13,.718]]){
    f.beam(u-r*.136*sin(a),y-r*.136*cos(a),u+r*d*sin(a),y+r*d*cos(a),.067,hand,v+.059)
  }
  f.box(u,y,r*.115,r*.115,.083,metal,v+.082)
}
export function scrollGable(b,f,u,y,w,h,v,brick,tile,trim,near){
  // The cut-stone volutes have a reverse S profile with a level sill
  // either side of the main riser.
  const seq=[[.5,0],[.5,.075],[.404,.091],[.355,.14],[.323,.246],[.32,.41],
    [.354,.45],[.354,.474],[.267,.482],[.227,.516],[.19,.626],[.19,.723],
    [.22,.736],[.22,.774],[.162,.795],[.114,.852],[.077,.914],[0,.935]]
  for(let i=1;i<seq.length;i++){
    const [x,t]=seq[i-1],[X,T]=seq[i]
    const lo=y+h*t,hi=y+h*T
    if(X>0)b.face(f.at(u-x*w,lo,v),f.at(u+x*w,lo,v),f.at(u+X*w,hi,v),f.at(u-X*w,hi,v),brick,tile,[0,t*h/3,2*x*w/3,T*h/3])
    else b.face(f.at(u-x*w,lo,v),f.at(u+x*w,lo,v),f.at(u,hi,v),null,brick,tile)
    for(const s of [-1,1]){
      const a=u+s*x*w,c=u+s*X*w
      f.beam(a,lo,c,hi,w*.021,trim,v+.076)
      if(near)b.face(f.at(a,lo,v+.076),f.at(c,hi,v+.076),f.at(c,hi,v-.54),f.at(a,lo,v-.54),tint(trim,.85))
    }
  }
  for(const [y0,width] of [[.06,1.04],[.465,.738],[.763,.468]])f.lip(u,y+y0*h,width*w,.166,.228,trim,v,true)
  const [x,z]=f.pt(u,v)
  b.post(x,y+h*.922,z,h*.125,w*.031,trim,7,w*.015)
  if(near){
    sphere(b,x,y+h*1.056,z,w*.032,w*.044,w*.032,trim,4)
    for(const side of [-1,1])for(const [a,k] of [[.44,.113],[.287,.529],[.171,.811]]){
      const [x,z]=f.pt(u+w*a*side,v+.125)
      sphere(b,x,y+h*k,z,w*.044,w*.044,w*.036,tint(trim,.93),5)
    }
  }
}
export function mansion(b,q,near,h,col,tile,rows,skip=[],stone=ivory,scale=3.25){
  const lift=q.pass?.height??-.08
  b.extrude(q.ring,lift,h-lift-.01,col,tile,scale,iron)
  if(q.pass)arcadeDeck(b,q,near,col,tile)
  loops(q.ring,(a,d,i)=>{
    if(skip.includes(i))return
    const f=elevation(b,d,a),w=f.w
    if(w<2.8)return
    const cut=q.pass?.cuts[i]
    if(cut)arcadeFace(b,q,i,near,stone)
    const n=max(1,round(w/3.31)),step=w/n
    f.lip(w*.5,h-.2,w,.323,.269,stone)
    if(!cut)f.panel(0,0,w,.76,0xbeb9b0,.024,A.dressed,[0,0,w/3,.25])
    const H=(h-1.6)/rows
    for(let j=cut?1:0;j<rows;j++){
      if(j>0)f.panel(0,.852+j*H,w,.149,stone,.062)
      for(let k=0;k<n;k++){
        const xi=(k+.5)*step
        casement(f,xi,1.54+j*H,min(1.43,step*.584),H*.691,
          near&&q.front.includes(i),stone,j?0:.31,.057,k)
      }
    }
  })
}
export function awningDoor(f,u,width,y,h,label,near,oak=0x735547,bg='#28443d'){
  const l=u-width*.5
  f.panel(l-.09,y,width+.18,h+.092,0x211c19,.094)
  f.panel(l,y,width,h,oak,.126,A.oak)
  for(const s of [-1,1]){
    const a=u+s*width*.248
    f.panel(a-width*.215,y+.75,width*.43,h-1,0xf4f1e7,.158,A.reflection)
    if(near){
      for(const k of [.185,.475])f.panel(a-width*.187,y+k,width*.377,.217,tint(oak,.82),.159)
      f.box(u+s*.089,y+1.14,.033,.43,.09,0xb79141,.2)
      f.panel(a-.023,y+.75,.046,h-1,oak,.184)
    }
  }
  f.lip(u,y+.076,width+.17,.128,.455,0x81796a)
  if(label){
    f.box(u,y+h+.274,width+.45,.519,.145,iron,.123)
    f.sign(u,y+h+.047,width+.41,.465,label,bg,'#fde9bf',.213)
  }
}
