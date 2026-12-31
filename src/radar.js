import {tilt,inStockholm} from './stockholm/places.js'
import {edge,bearing as northUp} from './malmo/places.js'
import {streets,installedStreet} from './areas.js'
import {cuePose,distanceLabel} from './malmo/proximity.js'

function distanceCue(){
 const cue=document.getElementById('builtCue')
 if(!cue?.firstElementChild)return ()=>{}
 const point=cue.firstElementChild,tag=cue.lastElementChild
 let dial=cue.parentElement.offsetWidth,wide=0,previous='',last
 function layout(){
   if(cue.hidden||last===undefined)return
   const p=cuePose(last,dial||84,wide||previous.length*7+12)
   point.style.transform='rotate('+last+'rad)'
   tag.style.transform='translate(-50%,-50%) translate('+p.x+'px,'+p.y+'px)'
   cue.classList.toggle('topMap',p.topMap)
   cue.classList.toggle('overNorth',p.cover)
   cue.classList.toggle('small',p.near)
 }
 // No layout reads per frame. Observe the actual HUD, including compact,
 // embedded and landscape sizes. The observer never moves a hit target.
 const observer=typeof ResizeObserver==='function'&&new ResizeObserver(entries=>{
   for(const e of entries){
     if(e.target===tag)wide=e.borderBoxSize?.[0]?.inlineSize||tag.offsetWidth
     else dial=e.borderBoxSize?.[0]?.inlineSize||cue.parentElement.offsetWidth
   }
   layout()
 })
 if(observer){observer.observe(cue.parentElement);observer.observe(tag)}
 return target=>{
   const text=target&&distanceLabel(target.metres)
   if(!text){
     if(!cue.hidden){
       cue.hidden=true;last=undefined
       cue.parentElement.removeAttribute('aria-description')
     }
     return
   }
   if(text!==previous||cue.hidden){
     tag.textContent=previous=text
     cue.parentElement.setAttribute('aria-description','Nearest built area · '+text+' in a straight line')
     cue.hidden=false
   }else if(last===target.angle)return
   last=target.angle
   layout()
 }
}

// Cache the costly base layer, then pan player and people independently.
export function radar(map,player,people){
 const canvas=document.getElementById('radar'),ctx=canvas.getContext('2d')
 const plate=document.createElement('canvas'),base=plate.getContext('2d')
 const arc=document.getElementById('fireArc'),showDistance=distanceCue()
 canvas.width=canvas.height=256;plate.width=plate.height=448
 let zoom=0,x0=Infinity,z0=Infinity,at=-Infinity,scale=0,painted=0,hazard
 function repaint(x,z,k,now){
  scale=k;x0=x;z0=z;painted=now
  if(inStockholm(x,z)&&map.stock){map.stock.radar(base,x,z,k);base.setTransform(k,0,0,k,224-k*x,224-k*z);map.places?.draw(base,k,x,z);return}
  const local=installedStreet(x,z)
  const remote=local?.world&&!local.attached&&local.id!=='MMA-RUNDELEN'
  if(remote||map.places?.added){
   base.setTransform(1,0,0,1,0,0);base.fillStyle='#30474f';base.fillRect(0,0,448,448)
  }else if(map.south&&edge(x,z)>=0)map.south.radar(base,x,z,k)
  else map.terrain(plate,x,z,448/k)
  base.setTransform(k,0,0,k,224-k*x,224-k*z)
  map.places?.draw(base,k,x,z)
  map.regional?.guide?.radar(base,k,x,z)
  function region(rings){
    base.beginPath()
    for(const ring of rings){
      base.moveTo(...ring[0])
      for(const pt of ring)base.lineTo(...pt)
      base.closePath()
    }
    base.fillStyle='#23bc952f';base.strokeStyle='#05674f';base.lineWidth=1.6/k
    base.fill('evenodd');base.stroke()
  }
  for(const s of streets)if(s.loaded&&s.corners?.length>2&&(!remote||s.city===local.city))region([s.corners],true)
 }
 function clear(){hazard=null;arc.style.opacity=0}
 function bearing(now,camera){
  if(!hazard)return
  if(now>=hazard.until)return clear()
  // Project against the actual horizontal camera axes. The chase camera
  // can turn independently of both the car and the requested orbit yaw.
  const dx=hazard.x-player.x,dz=hazard.z-player.z,e=camera.matrixWorld.elements
  arc.style.transform='rotate('+Math.atan2(dx*e[0]+dz*e[2],dx*e[2]-dz*e[0])+'rad)'
  arc.style.opacity=Math.min(1,(hazard.until-now)/490)
 }
 function update(now,camera,driving,markers,speed=0,response,indoors=false,locate){
  bearing(now,camera)
  if(indoors){showDistance(null);return}
  const {x,z,angle}=player
  if(now-at<66)return
  const dt=now-at
  at=now
  showDistance(locate?.())
  // Scale the cached plate smoothly, rebuilding only on large changes.
  const goal=driving?1.32-.68*Math.max(0,Math.min(1,(speed-5)/27)):2.08
  zoom+=(goal-zoom)*(1-Math.exp(-dt/570))
  const k=zoom
  if(!scale||Math.abs(k/scale-1)>.14||Math.hypot(x0-x,z0-z)*k>53||now-painted>2300)repaint(x,z,k,now)
  ctx.setTransform(1,0,0,1,0,0)
  ctx.clearRect(0,0,256,256)
  ctx.translate(128,128)
  const remote=installedStreet(x,z)
  const rotation=inStockholm(x,z)?-tilt:map.places?.remote||
    remote?.world&&!remote.attached&&remote.id!=='MMA-RUNDELEN'?0:northUp
  if(rotation)ctx.rotate(rotation)
  const side=448*k/scale
  ctx.drawImage(plate,(x0-x)*k-side/2,(z0-z)*k-side/2,side,side)
  for(const p of people){
   if(!p.g.visible||p.staysDown||p.responseGuard)continue
   const u=(p.x-x)*k,v=(p.z-z)*k
   if(u*u+v*v>119**2)continue
   ctx.beginPath();ctx.arc(u,v,p.angry?6:4,0,Math.PI*2)
   ctx.fillStyle=p.angry?'#ff3039':p.armed?.police?'#3577fb':'white'
   ctx.strokeStyle='#183541';ctx.lineWidth=2;ctx.fill();ctx.stroke()
  }
  map.places?.current?.street?.guide?.paint(ctx,player,k)
  markers?.paint(ctx,k,rotation)
  response?.paint(ctx,k)
  ctx.rotate(-angle)
  ctx.lineJoin='round';ctx.beginPath()
  ctx.moveTo(0,17);ctx.lineTo(-11,-11);ctx.lineTo(0,-6);ctx.lineTo(11,-11);ctx.closePath()
  ctx.lineWidth=7;ctx.strokeStyle='#082c42';ctx.stroke()
  ctx.fillStyle='#1da0ff';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.stroke()
 }
 return {update,clear,warn(p){hazard={x:p.x,z:p.z,until:performance.now()+1230}}}
}
