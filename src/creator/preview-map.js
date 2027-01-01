// Same north-up geography as Play/Build. Only local geometry is selectable.
// No external tile requests, builder tools or URL coordinates.
import {previewOutline} from './coverage-map.js'
import {project,local,delta} from './site.js'
import {Viewport} from '../viewport.js'
import {showBearing,locationPin} from './player-marker.js'
import {edgeDistance,touches,waterBox,houseBox,streetBox,installed} from './contract.js'
import {mapShortcut} from '../input-context.js'

const el=id=>document.getElementById(id)
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const rect=([l,t,r,b])=>[[l,t],[r,t],[r,b],[l,b]]
function mapPart(part){
  const {site,pkg}=part,street=pkg.street
  const ring=part.ring||(site.outline||rect(site.bounds)).map(p=>project(site.game,p))
  const houses=street?.houses?.map(houseBox)||[]
  const patches=street?.patches||[]
  const water=patches.filter(p=>p.surface==='water').map(waterBox)
  const props=(pkg.objects||[]).filter(o=>Object.hasOwn(installed,o.mesh)&&o.mesh!=='br/walker@1').map(streetBox)
  const obstacles=[...houses,...water,...props]
  return {part,site,ring,houses,patches,props,obstacles,lanes:street?.lanes||[]}
}
export function localPlan(source){
  const parts=source.parts.map(mapPart)
  let l=Infinity,r=-Infinity,t=l,b=r
  for(const p of parts)for(const [x,z] of p.ring){
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,z);b=Math.max(b,z)
  }
  const span=Math.max(r-l,b-t)
  function clear(p,x,z,asset){
    const [u,v]=local(p.site.game,[x,z])
    const walls=asset?.blocks||p.obstacles
    if(walls.some(a=>touches(a,u,v,.43)))return false
    if(p.site.entry&&p.site.reserve?.some(([l,t,r,b],i)=>i&&u>=l-.12&&u<=r+.12&&v>=t-.12&&v<=b+.12))return false
    if(asset?.clear(x,z)===false)return false
    return source.free(x,z)
  }
  // A tap on a roof can select the nearest pavement. Keep the final point
  // inside the same footprint and show its real position before moving.
  function choose(x,z){
    if(!Number.isFinite(x)||!Number.isFinite(z))return
    const p=parts.find(p=>edgeDistance(p.ring,x,z)>=0)
    if(!p)return
    const asset=source.asset(p.part)
    const valid=(u,v)=>edgeDistance(p.ring,u,v)>=.52&&clear(p,u,v,asset)
    if(valid(x,z))return {p,x,z}
    const limit=Math.min(24,span*.24)
    for(let d=.6;d<=limit;d+=d>5?1:.6){
      const n=Math.min(48,Math.ceil(d*9)+5)
      for(let j=0;j<n;j++){
        const a=2*Math.PI*j/n,u=x+Math.sin(a)*d,v=z+Math.cos(a)*d
        if(valid(u,v))return {p,x:u,z:v,near:true}
      }
    }
    return null
  }
  function visit(choice){
    if(!choice||!parts.includes(choice.p))return false
    const {p,x,z}=choice
    if(!Number.isFinite(x)||!Number.isFinite(z)||edgeDistance(p.ring,x,z)<.52||!clear(p,x,z,source.asset(p.part)))return false
    const asset=source.destination(p.part,x,z)
    if(!asset||!clear(p,x,z,asset))return false
    return source.spawn(x,z,asset)
  }
  return {parts,bounds:[l,t,r,b],choose,visit}
}

function path(c,ring){
  c.moveTo(...ring[0])
  for(let i=1;i<ring.length;i++)c.lineTo(...ring[i])
  c.closePath()
}
function polygon(c,ring,fill,holes=[]){
  c.beginPath();path(c,ring)
  for(const hole of holes)path(c,hole)
  c.fillStyle=fill;c.fill('evenodd')
}
function footprint(c,a,color){
  if(a.broken)return
  if(a.ring)polygon(c,a.ring,color,a.holes)
  else{c.fillStyle=color;c.fillRect(a.x-a.w/2,a.z-a.d/2,a.w,a.d)}
}
function drawPart(c,p,source,k){
  c.save()
  const [o,u,v]=p.site.game
  c.beginPath();path(c,p.ring);c.clip()
  c.transform(u[0]-o[0],u[1]-o[1],v[0]-o[0],v[1]-o[1],...o)
  for(const patch of p.patches){
    polygon(c,patch.ring,patch.surface==='water'?'#86c6df':patch.surface==='lawn'?'#8ad6ad':'#d2efde')
  }
  c.lineCap='round'
  for(const [x,z,u,v,w] of p.lanes){
    c.beginPath();c.moveTo(x,z);c.lineTo(u,v)
    c.strokeStyle='#fffef6';c.lineWidth=Math.max(1.7/k,w);c.stroke()
  }
  for(const a of p.houses){
    footprint(c,a,'#7cb69f')
    c.strokeStyle='#629e88';c.lineWidth=Math.min(.55,.65/k);c.stroke()
  }
  if(k>2.8||!p.houses.length){
    const blocks=source.asset(p.part)?.blocks||p.props
    for(const a of blocks)if(a.houseIndex==null&&!a.id?.startsWith?.('water '))footprint(c,a,'#558e7b')
    if(p.site.entry)for(const [l,t,r,b] of p.site.reserve?.slice(1)||[])polygon(c,rect([l,t,r,b]),'#86b29e')
  }
  c.restore()
}
export function previewMap(source,name,exit,track){
  const dialog=el('previewMap')
  if(dialog.open)return
  const {parts,bounds:[l,t,r,b],choose,visit}=localPlan(source)
  const canvas=el('previewPlan'),c=canvas.getContext('2d'),hint=el('previewMapHint'),go=el('previewSpawn')
  const ruler=el('previewRuler'),fit=el('previewFit'),plus=el('previewPlus'),minus=el('previewMinus')
  const abort=new AbortController(),bind=(target,type,fn)=>target.addEventListener(type,fn,{signal:abort.signal})
  let w,h,ratio,k=1,base,scale=1,cx=(l+r)/2,cz=(t+b)/2,dx,dy,pending,choice,focus,done=false
  const stats=source.room?'Tap a clear spot in the room.':'Tap inside the dashed preview outline.'
  el('previewMapName').textContent=name
  hint.textContent=stats;go.disabled=true
  const root=parts[0].site
  const toLL=(x,z)=>project(root.geo,local(root.game,[x,z]))
  const [ox,oz]=root.game[0]
  const axis=[[0,0],delta(root.geo[0],toLL(ox+1,oz)),delta(root.geo[0],toLL(ox,oz+1))]
  const dots=parts.flatMap(p=>p.ring.map(([x,z])=>project(axis,[x-ox,z-oz])))
  const xx=dots.map(p=>p[0]),zz=dots.map(p=>p[1])
  const lo=Math.min(...xx),hi=Math.max(...xx),top=Math.min(...zz),bottom=Math.max(...zz)
  const spanX=hi-lo,spanZ=bottom-top
  const centre=local(axis,[(lo+hi)/2,(top+bottom)/2])
  const home=()=>{scale=1;cx=ox+centre[0];cz=oz+centre[1]}
  home()
  const outside=source.here&&parts.every(p=>edgeDistance(p.ring,...source.here)<-3)
  if(outside)[cx,cz]=source.here
  function screen(x,z){
    const [u,v]=project(axis,[x-cx,z-cz])
    return [u*k+dx,v*k+dy]
  }
  function point(x,y){
    const [u,v]=local(axis,[(x-dx)/k,(y-dy)/k])
    return [u+cx,v+cz]
  }
  function pan(x,y){
    const [u,v]=local(axis,[x/k,y/k])
    cx+=u;cz+=v
  }
  function paint(){
    pending=null
    if(done||!dialog.open||!w||!h)return
    // Setting either canvas dimension clears every pixel, even if the
    // value is unchanged. Resize and paint in the same frame so the
    // initial observer notification cannot erase the map under the arrow.
    const width=Math.round(w*ratio),height=Math.round(h*ratio)
    if(canvas.width!==width)canvas.width=width
    if(canvas.height!==height)canvas.height=height
    c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h)
    const v=new Viewport(w,h,toLL(cx,cz),1/k)
    v.move(1,[dx,dy])
    c.save()
    source.terrain?.(c,v)
    c.restore()
    c.save();c.translate(dx,dy);c.scale(k,k);c.transform(...axis[1],...axis[2],0,0);c.translate(-cx,-cz)
    // Fill with a single path, so internal cuts never draw as borders.
    const border=source.perimeter?.length?source.perimeter:parts.map(p=>p.ring)
    c.beginPath();for(const ring of border)path(c,ring)
    c.fillStyle='#b8ead4';c.fill('evenodd')
    for(const p of parts)drawPart(c,p,source,k)
    c.lineJoin='round'
    previewOutline(c,()=>{for(const ring of border)path(c,ring)},k)
    c.restore()
    const pose=source.here&&screen(...source.here)
    showBearing(el('previewPlayer'),pose,source.heading)
    if(choice)locationPin(c,...screen(choice.x,choice.z),'#005448',0,pose)
    const m=[.1,.2,.5,1,2,5,10,20,50,100,200,500,1000].filter(x=>x*k<87).pop()||.1
    ruler.style.width=m*k+'px'
    ruler.textContent=m<1?Math.round(m*100)+' cm':m+' m'
    plus.disabled=scale>=14;minus.disabled=k<=1/150
  }
  function move(){
    k=base*scale
    if(done)return
    if(!pending)pending=requestAnimationFrame(paint)
  }
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight
    ratio=Math.min(2,devicePixelRatio||1)
    dx=w/2-(w<700?19:0);dy=h/2+6
    base=Math.max(.001,Math.min(Math.max(60,w-104)/spanX,Math.max(60,h-106)/spanZ))
    if(outside&&!pending&&!focus&&scale===1)scale=Math.max(.001,Math.min(1,1.8/base))
    move()
  }
  function zoom(by,x=dx,y=dy){
    const [u,v]=point(x,y)
    scale=clamp(scale*by,1/(150*base),14)
    k=scale*base
    cx=u;cz=v;pan(dx-x,dy-y)
    move()
  }
  function select(x,z){
    focus=[x,z]
    choice=choose(x,z)
    go.disabled=!choice
    hint.textContent=choice===undefined?'Choose a spot inside the dashed preview outline.':!choice?
      'That spot is blocked. Try an open space.':choice.near?'Nearest clear spot selected.':'Spawn at the pin?'
    if(choice){
      const [u,v]=screen(choice.x,choice.z)
      pan(u-clamp(u,25,w-72),v-clamp(v,46,h-26))
    }
    move()
  }
  const touches=new Map()
  let tap,span
  function pos(e){
    const r=canvas.getBoundingClientRect()
    return [e.clientX-r.left,e.clientY-r.top]
  }
  function spread(){
    const [[a,b],[x,y]]=[...touches.values()]
    return [Math.max(1,Math.hypot(x-a,y-b)),(a+x)*.5,(b+y)*.5]
  }
  bind(canvas,'pointerdown',e=>{
    if(e.button!==0||touches.size>=2)return
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId,pos(e))
    tap=touches.size===1?pos(e):null
    if(!tap)span=spread()
  })
  bind(canvas,'pointermove',e=>{
    const a=touches.get(e.pointerId)
    if(!a)return
    const p=pos(e)
    touches.set(e.pointerId,p)
    if(touches.size===2){
      const [d,x,y]=spread()
      zoom(d/span[0],x,y)
      pan(span[1]-x,span[2]-y)
      span=[d,x,y];move();return
    }
    if(tap&&Math.hypot(p[0]-tap[0],p[1]-tap[1])<=7)return
    tap=null;pan(a[0]-p[0],a[1]-p[1]);move()
  })
  for(const type of ['pointerup','pointercancel','lostpointercapture'])bind(canvas,type,e=>{
    if(!touches.delete(e.pointerId))return
    const [x,y]=pos(e)
    if(type==='pointerup'&&tap&&Math.hypot(x-tap[0],y-tap[1])<=7)select(...point(x,y))
    tap=null
  })
  bind(canvas,'wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(-e.deltaY*.002,-.5,.5)),...pos(e))})
  bind(plus,'click',()=>zoom(1.65))
  bind(minus,'click',()=>zoom(1/1.65))
  bind(fit,'click',()=>{home();move()})
  el('previewMe').disabled=!source.here
  bind(el('previewMe'),'click',()=>{
    if(!source.here)return
    ;[cx,cz]=source.here
    scale=clamp(2/base,1,14)
    move()
  })
  const close=()=>dialog.close()
  bind(el('stayPreview'),'click',close)
  bind(el('leavePreview'),'click',()=>{
    if(done)return
    done=true
    track('map_exit')
    exit()
  })
  bind(go,'click',()=>{
    if(done||!choice||go.disabled)return
    go.disabled=true
    if(visit(choice)){
      done=true
      track('respawn')
      close()
      return
    }
    const {x,z}=choice
    select(x,z)
    hint.textContent=choice?'That spot is occupied. Try the new pin.':'No clear landing there. Try another spot.'
  })
  bind(dialog,'keydown',e=>{
    e.stopPropagation()
    if(mapShortcut(e)){e.preventDefault();close();return}
    const delta=({ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]})[e.key]
    if(delta){
      e.preventDefault()
      const [u,v]=focus||source.here||[cx,cz],by=e.shiftKey?1:Math.max(.15,12/k)
      const [a,bz]=local(axis,[delta[0]*by,delta[1]*by])
      select(clamp(u+a,l,r),clamp(v+bz,t,b))
      canvas.focus()
    }else if(['+','=','-'].includes(e.key)){e.preventDefault();zoom(e.key==='-'?.65:1.55)}
    else if(e.key==='Enter'&&e.target===canvas&&!go.disabled){e.preventDefault();go.click()}
  })
  const observer=new ResizeObserver(resize)
  bind(dialog,'close',()=>{
    done=true;abort.abort();observer.disconnect();cancelAnimationFrame(pending)
    track('map_exit')
    canvas.width=canvas.height=1
    el('globe').setAttribute('aria-expanded','false')
  })
  dialog.showModal();el('globe').setAttribute('aria-expanded','true')
  observer.observe(canvas)
  resize();track('map')
  return move
}
