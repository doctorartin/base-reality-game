// A street elevation in a rotated frame. +u follows the cornice and +v
// goes out over the pavement. All dimensions in metres.
import {from,tau,oval} from './geometry.js'
import {M} from './surfaces.js'
import {arch} from './landmarks.js'
import {timepiece} from './city-front.js'
const {sin,cos,PI}=Math
export const iron=0x293535,copper=0x497769,gold=0xf6c868,sill=0xe6d9bb,
  granite=0xbcb2a4,coal=0x394244,cream=0xffefda,oak=0x784c30,brass=0xb1905e
export function elevation(b,x,z,a){
  const at=(u,v=0)=>from(x,z,a,u,v)
  function pt(u,y,v=0){
    const [p,q]=at(u,v)
    return [p,y,q]
  }
  function block(u,y,v,w,h,d,c,t=-1,s=5,cap=false){
    b.box(...pt(u,y,v),w,h,d,c,a,t,s,cap)
  }
  function panel(u,y,v,w,h,c,t=-1,uv){
    b.panel(...pt(u,y,v),w,h,a,c,t,uv)
  }
  function sign(u,y,v,w,h,name,bg,fg,style,size){
    b.sign(...pt(u,y,v),w,h,a,name,bg,fg,style,size)
  }
  function frame(u,y,v,w,h,c=sill,dark=0x383c35,bars=2){
    panel(u,y-.085,v,w+.25,h+.2,c)
    panel(u,y,v+.014,w,h,dark)
    panel(u,y+.076,v+.019,w-.157,h-.15,0xc0cdd4,M.room,[.25,0,.49,.5])
    panel(u,y,v+.029,.058,h,dark)
    for(let i=1;i<=bars;i++)panel(u,y+i*h/(bars+1),v+.03,w,.061,dark)
    block(u,y-.059,v+.074,w+.37,.143,.266,c)
  }
  function clock(u,y,v,size,bg){
    timepiece(b,...pt(u,y,v),size,a,bg)
  }
  function column(u,y,v,r,h,c=sill,n=8){
    const [m,l]=at(u,v)
    b.post(m,y,l,h*.085,r*1.35,c,n,r)
    b.post(m,y+h*.085,l,h*.842,r,c,n,r*.85)
    b.post(m,y+h*.927,l,h*.066,r*.86,c,n,r*1.33)
    block(u,y+h*.986,v,r*2.71,h*.045,r*2.71,c)
  }
  function archway(u,y,v,w,h,c=iron,edge=sill,p=false){
    arch(b,...pt(u,y,v),w,h,a,c,edge,p)
  }
  return {at,pt,block,panel,sign,frame,clock,column,archway}
}
export function parasol(b,x,z,y,r,c,alt=0xffedcc){
  const H=y+2.18
  b.post(x,y,z,2.77,.047,oak,6)
  const p=(j,d,k)=>[x+r*d*cos(j*PI/6),H+k,z+r*d*sin(j*PI/6)]
  for(let i=0;i<12;i++){
    const s=i%2?c:alt
    b.face(p(i,1,0),p(i,.46,.294),p(i+1,.46,.294),p(i+1,1,0),s)
    b.face(p(i,1,0),p(i+1,1,0),p(i+1,1,-.114),p(i,1,-.114),s)
    b.face(p(i,.46,.294),[x,H+.565,z],p(i+1,.46,.294),null,s)
    if(i%2===0)b.link([x,H+.23,z],p(i,.98,-.015),.018,oak,3)
  }
}
export function cafe(b,x,z,y,a,c,shade=true){
  if(shade)parasol(b,x,z,y,1.56,c)
  b.post(x,y,z,.72,.066,iron,6)
  b.post(x,y+.72,z,.075,.59,0xad7542,12)
  b.post(x+.23,y+.8,z,.16,.075,0xfffcf6,6,.1)
  for(const s of [-1,1]){
    const [u,v]=from(x,z,a,s*.916)
    b.box(u,y+.465,v,.52,.085,.59,oak,a)
    const [m,n]=from(x,z,a,s*1.162)
    for(let i=0;i<3;i++)b.box(m,y+.636+i*.119,n,.081,.09,.58,oak,a)
    for(const k of [-1,1]){
      const [j,l]=from(m,n,a,0,k*.207)
      b.box(j,y+.46,l,.051,.906,.05,iron,a)
      const [p,q]=from(u,v,a,-s*.208,k*.206)
      b.box(p,y+.225,q,.055,.46,.05,iron,a)
    }
  }
}
export function flag(b,x,y,z,h,a=0,w=2.7){
  b.post(x,y,z,h,.052,0xf5eddf,6,.031)
  b.post(x,y+h,z,.11,.08,gold,6)
  const at=(u,v)=>{
    const [m,n]=from(x,z,a,u*w,.072*w*sin(u*8.15))
    return [m,y+h-w*(v/16+.04+u*.125+.038*sin(u*6)),n]
  }
  for(const [u,U] of [[0,.3125],[.3125,.4375],[.4375,.61],[.61,.812],[.812,1]])
    for(const [v,V] of [[0,4],[4,6],[6,10]])
      b.face(at(u,v),at(u,V),at(U,V),at(U,v),u===.3125||v===4?0xffc827:0x0b6397)
}
export function lantern(b,x,z,h=4.18,nav=null,w=.32){
  const attach=nav&&localProp(b,nav,'lamp',x,z)
  b.post(x,0,z,.33,.198,iron,8,.135)
  b.post(x,.33,z,h-.52,.107,iron,8,.05)
  b.post(x,h-.19,z,.155,.091,iron,6,.209)
  b.post(x,h-.05,z,.545,.2,0xffe6a3,6,.314)
  b.post(x,h+.48,z,.26,.379,iron,6,.089)
  b.post(x,h+.74,z,.168,.074,brass,5,.018)
  if(attach)attach(w,w,h+.91)
}
export function grass(b,x,z,w,d,a=0){
  const C=cos(a),D=sin(a)
  b.surface([oval(0,0,w/2,d/2,24,2.9).map(([m,n])=>[x+m*C+n*D,z-m*D+n*C])],-.004,0xf4ebbc,M.lawn,6)
}

// All coordinates of a public-space batch are local to the Stockholm
// origin. Trunks and canopies share a single break-away record.
import {removable} from '../creator/displacement.js'
export function localProp(b,nav,kind,x,z){
  const mark=b.mark()
  return (w,d,h,a=0,base=0)=>{
    const q=nav.box(x,z,w,d,a,base,h)
    if(!q)return
    removable(q,{x,z,kind,parts:mark()})
    ;(nav.fixtures??=[]).push(q)
    return q
  }
}
