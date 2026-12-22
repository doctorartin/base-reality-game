// Wall-mounted Swedish enamel signs. The road and house-number points
// are independent sources. Only mapped city blocks get a Kv. line.
import {A} from './materials.js'
import {length} from '../stockholm/geometry.js'
const {floor,min,max}=Math
const paint='#e7e7df',ink='#1e2836',edge=0x323d49
const address=name=>'Nº '+name
const street=name=>'Gata · '+name
const area=name=>'Kv. '+name
const scale=name=>min(10.3,max(3.21,.476*name.length+.52))
function type(name,size){
  return (ctx,x,y,w,h)=>{
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillStyle=ink
    ctx.font=size+'px sans-serif'
    ctx.fillText(name,x+w*.5,y+h*.54,w*.949)
  }
}
function number(mats,n){
  const k=address(n)
  mats.letter(k,paint,ink,1.51,type(n,16),19)
  return k
}

// Deterministic allocation. Do not stamp a chain of identical plaques
// along a chamfer or a block with many short bends near the same corner.
export function planSigns(data,mats){
  const markers=new Map()
  const proposed=[]
  for(const q of data.houses)if(!q.old&&!q.custom){
    q.enamel={}
    for(const key in q.plates){
      const [name,side,doors,block]=q.plates[key],i=Number(key)
      if(!q.front.includes(i)||q.h<2.8)continue
      const left=q.ring[(i+1)%q.ring.length],right=q.ring[i]
      const W=length(left,right),angle=Math.atan2(left[1]-right[1],right[0]-left[0])
      const row=q.enamel[key]={doors:new Map()}
      for(const [where,n] of doors){
        const index=floor(where*.001*max(1,Math.round(W/q.appearance.columns)))
        if(row.doors.has(index))continue
        row.doors.set(index,number(mats,n))
      }
      if(!name||name.length>27||W<6.2||q.pass?.cuts[i])continue
      const width=scale(name)*.228
      const u=side?W-.51-width*.5:.51+width*.5
      const x=left[0]+u*Math.cos(angle),z=left[1]-u*Math.sin(angle)
      proposed.push({row,width,u,x,z,name,block,angle,len:W})
    }
  }
  for(const a of proposed.sort((a,b)=>b.len-a.len)){
    const {name,block}=a
    const ends=markers.get(name)||[]
    if(ends.some(s=>(a.x-s.x)**2+(a.z-s.z)**2<29**2&&Math.cos(a.angle-s.angle)>.34))continue
    ends.push(a);markers.set(name,ends)
    a.row.sign={u:a.u,width:a.width,name:street(name),block:block&&area(block)}
    mats.letter(street(name),paint,ink,scale(name),type(name,15),19)
    if(block)mats.letter(area(block),paint,ink,scale(area(block)),type(area(block),11),14)
  }
}

export function nameplate(f,a,y){
  if(!a)return
  const {name,block,u,width:w}=a
  const H=.229+(block?.127:0)
  const bottom=y+.021
  f.lip(u,bottom+.5*H,w+.045,H+.05,.044,edge,.246,true)
  f.panel(u-.5*w,bottom,w,H,0xe6e5df,.294)
  f.sign(u,bottom+H-.229,w,.229,name,paint,ink,.299)
  if(block)f.sign(u,bottom,min(w,1.126),.13,block,paint,ink,.299)
}

// Recess, lock, painted kickboard, letter slot, doorbell and a small
// frosted light. Keep all geometry within the frame or existing step.
export function streetDoor(f,u,y,w,h,t,name,arched,seed){
  f.door(u,y,w,h)
  const brass=seed%2===0?0xc6ac71:0xb1b5b2,wood=[0x675044,0x4c4840,0x455b53,0x864432,0x444444][seed%5]
  f.panel(u-w/2-.138,y,w+.276,h+.15,t.trim,.042)
  f.panel(u-w/2-.047,y,w+.094,h+.052,0x342c28,.061)
  f.panel(u-w/2,y,w,h,wood,.066,A.oak)
  const upper=y+h*.443
  f.panel(u-w*.409,upper,w*.818,h*.487,0xafaba6,.087,46,[.21,.195,.82,.83])
  if(seed%2===0){
    f.panel(u-.028,upper,.056,h*.488,wood,.106)
    f.panel(u-w*.41,y+h*.773,w*.82,.053,wood,.113)
  }
  f.panel(u-w*.482,y+.075,w*.964,.139,brass,.097,A.oxidized)
  f.panel(u-w*.396,y+.292,w*.79,h*.168,wood,.112,A.oak,[.17,.23,.8,.69],.61)
  f.panel(u-.162,y+.908,.305,.068,brass,.103)
  f.panel(u-.151,y+.922,.282,.028,0x242323,.107)
  f.box(u+w*.36,y+1.04,.05,.35,.086,brass,.143)
  const x=u-w/2-.114
  f.panel(x-.055,y+1.278,.145,.287,0x363839,.142)
  f.panel(x-.042,y+1.333,.117,.198,0xa9a6a2,.146,A.oxidized)
  f.panel(x-.025,y+1.449,.081,.061,0x253837,.148)
  f.lip(u,y+h+.15,w+.47,.14,.23,t.trim,.059,true)
  f.lip(u,y+.057,w+.31,.11,.33,t.rock)
  if(arched)f.voussoirs(u,y+h-.12,w*.58,.35,.15,t.trim,.095,9)
  if(name){
    f.panel(x-.162,y+1.813,.343,.231,edge,.145)
    f.sign(x+.009,y+1.828,.306,.197,name,paint,ink,.152)
  }
  if(h>2.43&&seed%3!==0){
    f.lip(x,y+2.29,.251,.437,.116,0x324142,.107,true)
    f.panel(x-.096,y+2.115,.192,.354,0xffe6b4,.229)
    f.panel(x-.105,y+2.249,.21,.023,edge,.246)
  }
}
