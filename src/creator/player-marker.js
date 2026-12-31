// A game pose, never the device location. Convert both the point and a
// forward metre: the original Malmö and Stockholm axes are not north-up.
import {delta} from './site.js'
export function bearingAt(project,p,car){
  const {x,z,angle:a=0}=car||p
  if(!Number.isFinite(x+z+a))return
  const ll=project(x,z)
  const to=car?project(x+Math.cos(a),z-Math.sin(a)):project(x+Math.sin(a),z+Math.cos(a))
  const [e,s]=delta(ll,to)
  if(Number.isFinite(e+s))return {ll,heading:Math.atan2(e,-s)}
}
export function showBearing(node,point,heading){
  if(!node)return
  node.hidden=!point||!Number.isFinite(point[0]+point[1]+heading)
  if(node.hidden)return
  node.style.left=point[0]+'px'
  node.style.top=point[1]+'px'
  node.style.transform='translate(-50%,-50%) rotate('+heading+'rad)'
}

// A pin and the player can occupy exactly the same coordinate. Keep its
// tip registered and leave the arrow readable by moving only the pin head.
export function locationPin(c,x,y,color='#b63821',lean=0,player){
  c.save();c.translate(x,y)
  let lift=0
  if(player){
    const dx=x-player[0],dy=y-player[1]
    if(Math.hypot(dx+22*Math.sin(lean),dy-22*Math.cos(lean))<35){
      if(y<56||dy>9)lean=(Math.sign(dx)||1)*Math.PI*.5
      const u=dx*Math.sin(lean)-dy*Math.cos(lean)
      lift=Math.max(0,Math.ceil(Math.sqrt(Math.max(0,35**2-dx**2-dy**2+u**2))-u-22))
    }
  }
  if(lean)c.rotate(lean)
  c.shadowColor='#05221855';c.shadowOffsetY=3;c.shadowBlur=6
  c.fillStyle=color;c.strokeStyle='white';c.lineWidth=2.4
  c.beginPath();c.moveTo(0,1)
  c.bezierCurveTo(-4,-5-lift,-14,-14-lift,-14,-22-lift)
  c.arc(0,-22-lift,14,Math.PI,Math.PI*2);c.bezierCurveTo(14,-14-lift,4,-5-lift,0,1)
  c.closePath();c.fill();c.stroke()
  c.shadowBlur=0;c.shadowOffsetY=0;c.fillStyle='white'
  c.beginPath();c.arc(0,-22-lift,5,0,Math.PI*2);c.fill();c.restore()
}
