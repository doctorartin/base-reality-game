import {ll,es,outline,stops} from './places.js'
import {load} from './data.js'
import {paintExtent} from '../playable.js'

const {floor,abs,max,hypot}=Math
function path(polygons){
  const p=new Path2D()
  for(const rings of polygons)for(const r of rings){
    if(!r.length)continue
    p.moveTo(...r[0])
    for(let i=1;i<r.length;i++)p.lineTo(...r[i])
    p.closePath()
  }
  return p
}

// Everything, including the small compass, comes from the same clipped
// streets and water as collision. Cache paths once. Cull groups of smaller
// shapes instead of tessellating a whole city again for a tiny compass.
function layers(polys){
  const bins=new Map(),big=[]
  for(const p of polys){
    let l=Infinity,r=-Infinity,t=l,b=r
    for(const [x,z] of p[0]){
      if(x<l)l=x;if(x>r)r=x;if(z<t)t=z;if(z>b)b=z
    }
    if(r-l>204||b-t>204){big.push(p);continue}
    const x=floor((l+r)/304),z=floor((t+b)/304),id=x+z*256
    if(!bins.has(id))bins.set(id,{x:x*152+76,z:z*152+76,polys:[]})
    bins.get(id).polys.push(p)
  }
  const main=big.length?path(big):null
  const small=Array.from(bins.values(),g=>[g.x,g.z,path(g.polys)])
  return (c,X,Z,r,color,outline=false)=>{
    c.fillStyle=color
    if(main)c.fill(main,'evenodd')
    for(const [x,z,p] of small)if(abs(X-x)<r+182&&abs(Z-z)<r+182){
      c.fill(p,'nonzero')
      if(outline)c.stroke(p)
    }
  }
}

function make(data){
  const {ground}=data
  const park=layers(ground.lawn),harbour=layers(ground.water),paving=layers(ground.paving)
  const lanes=layers([...ground.asphalt,...ground.setts]),foot=layers([...ground.walk,...ground.foot,...ground.cycle])
  const houses=layers(data.houses.filter(q=>q.h>2).map(h=>h.poly))
  const platform=layers(ground.platform),rim=path([[outline]])
  const lines=new Path2D()
  for(const r of data.rails){
    lines.moveTo(...r[0])
    for(let j=1;j<r.length;j++)lines.lineTo(...r[j])
  }
  const names=[]
  for(const road of data.roads){
    if(!road.name)continue
    const l=road.line
    for(let i=1;i<l.length;i++){
      const [x,z]=l[i-1],[u,v]=l[i]
      const d=hypot(u-x,v-z)
      if(d<9)continue
      names.push({x:(x+u)/2,z:(z+v)/2,name:road.name,a:Math.atan2(v-z,u-x),rank:(d+26)*Math.min(14,road.w)})
    }
  }
  names.sort((a,b)=>b.rank-a.rank)
  function draw(c,x,z,r,metres,mini=false){
    c.save()
    c.clip(rim)
    c.fillStyle='#e2e8de';c.fillRect(x-r,z-r,r*2,r*2)
    paving(c,x,z,r,'#e4e9e2')
    park(c,x,z,r,'#b3d5ab')
    harbour(c,x,z,r,'#82c4e0')
    if(metres<4)foot(c,x,z,r,'#f8f6e8')
    lanes(c,x,z,r,'#fffefa')
    platform(c,x,z,r,'#cac9bd')
    c.lineWidth=.72;c.strokeStyle='#899996';c.stroke(lines)
    c.lineWidth=.45;c.strokeStyle='#769995'
    houses(c,x,z,r,mini?'#a1beb3':'#b5c8bf',metres<.81)
    c.restore()
  }
  function atlas(c,view){
    if(view.metres>24||abs(view.center[0]-13)>.32||abs(view.center[1]-55.607)>.24)return
    const [lon,lat]=view.center,x=(lon-12.99891)*63000,z=(55.60888-lat)*111320
    const [ox,oy]=view.project(ll(x,z)),[dx,dy]=view.project(ll(x+1,z+1))
    const r=hypot(view.w,view.h)*view.metres*.565
    c.save()
    c.transform(dx-ox,0,0,dy-oy,ox-x*(dx-ox),oy-z*(dy-oy))
    draw(c,x,z,r,view.metres)
    c.restore()
    if(view.metres>3.1)return
    const used=[]
    c.save();c.textBaseline='middle';c.textAlign='center'
    c.font='600 11px system-ui';c.fillStyle='#335c5c';c.strokeStyle='#ffffffde';c.lineWidth=3.1
    for(const r of names){
      const X=ox+(r.x-x)*(dx-ox),Y=oy+(r.z-z)*(dy-oy)
      if(X<9||Y<9||X>=view.w-8||Y>=view.h-8)continue
      if(used.some(([u,v,label])=>hypot(u-X,v-Y)<(label===r.name?238:111)))continue
      used.push([X,Y,r.name])
      c.save();c.translate(X,Y);c.rotate(Math.cos(r.a)<0?r.a+Math.PI:r.a)
      c.strokeText(r.name,0,0,133);c.fillText(r.name,0,0,133);c.restore()
      if(used.length>62)break
    }
    c.restore()
  }
  function radar(c,u,v,k,wide=false){
    const [x,z]=es(u,v)
    const w=c.canvas.width,h=c.canvas.height,r=hypot(w,h)*.545/k
    c.save();c.setTransform(1,0,0,1,0,0);c.fillStyle='#b9ccce';c.fillRect(0,0,w,h)
    c.setTransform(k*.275,-k*.961,k*.961,k*.275,w/2-k*(u+15),h/2-k*(v-25))
    // Streets just beyond the rim are context only. A light grey wash
    // separates them from ground on which walking is actually possible.
    draw(c,x,z,r,1/k,true)
    paintExtent(c,rim,1/k)
    for(const stop of stops){
      const [e,s]=es(...stop.spawn)
      if(abs(e-x)>r||abs(s-z)>r)continue
      c.beginPath();c.arc(e,s,(wide?6.2:4.7)/k,0,Math.PI*2);c.fillStyle='#08795f';c.fill()
      c.strokeStyle='#fff';c.lineWidth=1.6/k;c.stroke()
    }
    c.restore()
  }
  return {atlas,radar}
}
let chart
export async function southMap(){
  const data=await load()
  return chart??=make(data)
}
