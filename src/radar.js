import {tilt,inStockholm} from './stockholm/places.js'
import {edge} from './malmo/places.js'
import {streets,installedStreet} from './areas.js'

// Cache the costly base layer, then pan player and people independently.
export function radar(map,player,people){
 const canvas=document.getElementById('radar'),ctx=canvas.getContext('2d')
 const plate=document.createElement('canvas'),base=plate.getContext('2d')
 const arc=document.getElementById('fireArc')
 canvas.width=canvas.height=256;plate.width=plate.height=448
 let x0=Infinity,z0=Infinity,at=-Infinity,scale=0,painted=0,hazard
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
 function update(now,yaw,driving,markers){
  const {x,z,angle}=player
  if(hazard){
   const dx=hazard.x-x,dz=hazard.z-z
   arc.style.transform='rotate('+Math.atan2(dx*Math.cos(yaw)-dz*Math.sin(yaw),-dx*Math.sin(yaw)-dz*Math.cos(yaw))+'rad)'
   arc.style.opacity=Math.max(0,Math.min(1,(hazard.until-now)/500))
   if(now>=hazard.until)hazard=null
  }
  if(now-at<66)return
  at=now
  const k=driving?1.32:2.08
  if(k!==scale||Math.hypot(x0-x,z0-z)*k>80||now-painted>2300)repaint(x,z,k,now)
  ctx.setTransform(1,0,0,1,0,0)
  ctx.clearRect(0,0,256,256)
  ctx.translate(128,128)
  const remote=installedStreet(x,z)
  const rotation=inStockholm(x,z)?-tilt:map.places?.remote||
    remote?.world&&!remote.attached&&remote.id!=='MMA-RUNDELEN'?0:Math.atan2(.961,.275)
  if(rotation)ctx.rotate(rotation)
  ctx.drawImage(plate,(x0-x)*k-224,(z0-z)*k-224)
  for(const p of people){
   if(!p.g.visible||p.staysDown)continue
   const u=(p.x-x)*k,v=(p.z-z)*k
   if(u*u+v*v>119**2)continue
   ctx.beginPath();ctx.arc(u,v,p.angry?6:4,0,Math.PI*2)
   ctx.fillStyle=p.angry?'#ff3039':p.armed?.police?'#3577fb':'white'
   ctx.strokeStyle='#183541';ctx.lineWidth=2;ctx.fill();ctx.stroke()
  }
  map.places?.current?.street?.guide?.paint(ctx,player,k)
  markers?.paint(ctx,k,rotation)
  ctx.rotate(-angle)
  ctx.lineJoin='round';ctx.beginPath()
  ctx.moveTo(0,17);ctx.lineTo(-11,-11);ctx.lineTo(0,-6);ctx.lineTo(11,-11);ctx.closePath()
  ctx.lineWidth=7;ctx.strokeStyle='#082c42';ctx.stroke()
  ctx.fillStyle='#1da0ff';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.stroke()
 }
 return {update,warn(p){hazard={x:p.x,z:p.z,until:performance.now()+1120}}}
}
