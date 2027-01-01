// Play, Build and the local preview share the same public footprint layer.
// Small marks are points, never a made-up coverage hull. Project one world
// copy of each polygon, including a footprint that crosses longitude 180.
import {northing} from '../viewport.js'
import {project,wrap} from './site.js'

const shapes=new WeakMap()
function projected(row,base){
  let s=shapes.get(row)
  if(s)return s
  const ring=base?row.outline.map(p=>project(row.geo,p)):row.ring
  if(!ring?.length)return
  let l=Infinity,r=-Infinity,t=l,b=r
  const x0=ring[0][0]
  const points=ring.map(([lon,lat])=>{
    const x=x0+wrap(lon-x0),y=northing(lat)
    l=Math.min(x,l);r=Math.max(x,r)
    t=Math.min(y,t);b=Math.max(y,b)
    return [x,y]
  })
  const x=(l+r)/2,y=(t+b)/2
  // Use the actual public map pin, falling back only to a point on the edge.
  const [u,v]=base?row.geo[0]:row.mark||ring[0]
  s={x,y,w:r-l,h:b-t,points,pin:[wrap(u-x),northing(v)-y]}
  shapes.set(row,s)
  return s
}

export function paintCoverage(c,v,atlas,live){
  const inv=1/v.scale,groups=new Map()
  function marker(x,y){
    if(x<-10||y<-10||x>v.w+10||y>v.h+10)return
    const a=Math.floor(x/20),b=Math.floor(y/20)
    for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
      const group=groups.get(i+','+j)
      if(group&&Math.hypot(group.x-x,group.y-y)<20){
        group.total++
        return
      }
    }
    const key=a+','+b
    // Keep an actual anchor for each group. Every additional place is
    // revealed at its own position when the player zooms in.
    const group=groups.get(key)
    if(group)group.total++
    else groups.set(key,{x,y,total:1})
  }
  function draw(row,base){
    const s=projected(row,base)
    if(!s)return
    const x=v.mid[0]+wrap(s.x-v.x)*inv,y=v.mid[1]+(s.y-v.y)*inv
    const w=s.w*inv,h=s.h*inv
    if(x+w/2<-11||x-w/2>v.w+11||y+h/2<-11||y-h/2>v.h+11)return
    if(Math.max(w,h)<15||w*h<65){
      marker(x+s.pin[0]*inv,y+s.pin[1]*inv)
      return
    }
    c.beginPath()
    for(const [u,z] of s.points)c.lineTo(x+(u-s.x)*inv,y+(z-s.y)*inv)
    c.closePath()
    c.fillStyle=base?(v.metres<1?'#32c38429':'#23bd815c'):'#29bd8066'
    c.fill()
    c.strokeStyle=base?'#008361':'#006e55'
    c.lineWidth=base?2.2:1.9
    c.stroke()
  }
  c.save()
  c.lineJoin='round'
  for(const a of Object.values(atlas?.cities||{}))if(a.outline?.length)draw(a,true)
  for(const p of live||[]){
    if(p.kind==='interior'||p.protectedOnly||p.draft||p.sample||p.study||!p.ring?.length)continue
    draw(p,false)
  }
  for(const {x,y,total} of groups.values()){
    c.beginPath();c.arc(x,y,total>1?8:6.25,0,Math.PI*2)
    c.fillStyle='#00785e';c.fill()
    c.strokeStyle='#fff';c.lineWidth=2;c.stroke()
    if(total>1){
      c.beginPath();c.arc(x,y,3.8,0,Math.PI*2)
      c.fillStyle='#99f6ce';c.fill()
    }
  }
  c.restore()
}

// A locked draft is still private even when it is a revision of a live area.
export function previewOutline(c,draw,scale=1){
  c.save()
  c.beginPath();draw()
  c.lineWidth=4.5/scale;c.strokeStyle='#fff';c.stroke()
  c.setLineDash([7/scale,4/scale])
  c.lineWidth=2.6/scale;c.strokeStyle='#064a3e';c.stroke()
  c.restore()
}
