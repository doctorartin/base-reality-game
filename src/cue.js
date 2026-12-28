import { controlsUsed, event, journey } from './community.js'
import { pedalPosition } from './drive-feel.js'
import { speedRuler } from './drive-ruler.js'
import { drivingSticks } from './drive-sticks.js'
import { lessons } from './teaching.js'

const el=id=>document.getElementById(id)
const walkHint=el('walkHint')
let storage
try{storage=window.localStorage}catch{}
let dialEnabled=true
try{dialEnabled=storage?.getItem('br.drive.dial')!=='off'}catch{}
const dial=speedRuler(el,{enabled:dialEnabled,save(value){
  try{storage?.setItem('br.drive.dial',value?'on':'off')}catch{}
}})
const coach=lessons(storage)
window.addEventListener('pagehide',coach.save)
const sticks=[el('moveStick'),el('lookStick')]
const pads=drivingSticks(...sticks)
const cues=[...sticks,el('zoomCue'),el('aimCue')]
let walked=false,reportedMove=false,visible=-1,layout=''
walkHint.hidden=controlsUsed.touch

// Only manual locomotion after collision resolution retires the desktop hint.
export function walkedStep(x, z, player, dx, dz) {
  if (walked || !(dx || dz) || Math.hypot(player.x-x,player.z-z) <= .0001) return
  walked=true
  walkHint.hidden=true
  // Restoring the visual hint must not count another first movement.
  if(!reportedMove){
    reportedMove=true
    journey.move()
    event('first_move')
  }
}
// The knobs are visual only. Leave the entire half-screen available for
// drags, and reserve a stationary left-knob press for introducing look.
export function onStick(point) {
  const i=point.x<innerWidth/2?0:1
  if(visible<0||!(visible&(1<<i)))return false
  // A second tap can arrive before the first release has rendered.
  if(sticks[i].style.left)return false
  const r=sticks[i].getBoundingClientRect()
  return Math.hypot(point.x-r.left-r.width/2,point.y-r.top-r.height/2)<=r.width*.62
}
export function activate(){coach.activate()}
export function used(feature){coach.used(feature)}
export function cycleHint(){
  if(coach.progress.cycle>=3)return ''
  return controlsUsed.touch?'Tap yourself to switch gear':'Click your avatar or press Q to switch gear'
}
export function restore(){
  coach.restore()
  pads.reset()
  walked=false
}
export function frame(dt,context) {
  const touch=controlsUsed.touch
  const {drive,zoom,aim,ready,gesture}=context
  const {left,right,held,first,wheel}=gesture
  if(walkHint.hidden!==!!(walked||touch||drive))walkHint.hidden=walked||touch||drive
  const mode=drive?(wheel||left?.throttleOnly?'split':'drive'):'walk'
  if(mode!==layout){
    if(mode==='walk'&&layout)pads.reset()
    layout=mode
    el('touchGuides').dataset.mode=mode
  }
  // A removed weapon or a car transition must not advertise a stale action.
  if(cues[3].hidden===aim)cues[3].hidden=!aim
  if(cues[2].hidden===zoom)cues[2].hidden=!zoom
  let flags=coach.tick(dt,{drive,touch,ready,held,left:left?.moved,right:!!right,pinching:context.pinching,first,zoom,aim})
  const car=context.car
  const road=drive&&touch&&ready&&car?.tune
  const demand=road&&left&&car.pedalHeld?pedalPosition(left.sy-left.y,road.pedalReach):0
  if(drive&&touch){
    // Keep the delayed steering invitation and allow either real thumb
    // immediately, even after the 120-second guide has retired.
    if(!coach.progress.steer&&!wheel&&!right&&!coach.turnReady)flags&=~2
    if(left)flags|=1
    if(right)flags|=2
  }
  if(touch)pads.show(gesture,mode,coach.preview,car?.tune?.pedalReach)
  else if(visible>0)pads.reset()
  dial.draw(road?left:null,car,demand,!!(road&&(flags&1)))
  if(flags!==visible){
    visible=flags
    for(let i=0;i<cues.length;i++)cues[i].classList.toggle('shown',!!(flags&(1<<i)))
  }
}

// Restart the same feedback at contact two, including when a gesture
// commits between render frames. It never intercepts the next contact.
export function tap(point,n){
  const node=el('tapResponse')
  node.hidden=false
  node.style.left=Math.max(26,Math.min(innerWidth-26,point.sx))+'px'
  node.style.top=Math.max(43,Math.min(innerHeight-9,point.sy))+'px'
  el('tapCount').textContent=String(n)
  for(const a of node.getAnimations?.({subtree:true})||[]){a.currentTime=0;a.play()}
  node.onanimationend=e=>{if(e.animationName==='tapFade')node.hidden=true}
}
