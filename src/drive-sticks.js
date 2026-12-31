// Display only. The driver owns the inputs, the handoff and all mastery credit.
const clamp=v=>Math.max(-1,Math.min(1,v))
function axis(delta,reach) {
  return Math.sign(delta)*Math.max(0,Math.abs(delta)-5)/(reach-5)
}

function pad(node) {
  const {style}=node,data=node.dataset??={}
  let previous='',thumb=''
  return (point,x,y,mode,demo)=>{
    const left=point?point.sx+'px':'',top=point?point.sy+'px':''
    if(style.left!==left||style.top!==top){
      style.left=left
      style.top=top
      style.setProperty?.('--contact-x',left)
      style.setProperty?.('--contact-y',top)
      node.classList?.toggle('floating',!!point)
    }
    const contact=point?'yes':'no'
    if(data.contact!==contact)data.contact=contact
    if(data.mode!==mode)data.mode=mode
    if(data.demo!==demo)data.demo=demo
    // A circular gate limits the cap. Tilt about the axis perpendicular to
    // the drag, keeping the socket at the original touch even across centre.
    const length=Math.hypot(x,y)
    const reach=21/Math.max(1,length)
    const dx=Math.round(x*reach),dy=Math.round(y*reach)
    const shift='translate3d('+dx+'px,'+dy+'px,0)'
    const pose=mode==='walk'?shift:shift+' rotate3d('+(-dy)+','+dx+',0,'+Math.round(Math.min(1,length)*28)+'deg)'
    if(pose!==previous){
      style.setProperty?.('--pad-pose',pose)
      previous=pose
    }
    // Keep the teaching hand in the HUD's own opacity layer, aligned with
    // the cap but free of its 3D tilt. The actual sticks stay translucent.
    if(demo==='steer'&&shift!==thumb){
      node.parentElement?.style.setProperty('--thumb-shift',shift)
      thumb=shift
    }
  }
}

// Normalized cap movements. Pause briefly at contact, demonstrate a straight
// push, then arc gently to both sides while maintaining forward pressure.
const solo=[[0,0,0],[.45,0,0],[1.22,0,-.92],[1.55,0,-.92],[2.25,.58,-.8],[3.36,-.58,-.8],[4,0,-.9],[4.62,0,0]]
const pedal=[[0,0,0],[.7,0,-.95],[2.65,0,-.95],[3.38,0,0]]
const steering=[[0,0,0],[.32,0,0],[1,-.95,0],[1.25,-.95,0],[2.46,.95,0],[2.71,.95,0],[3.38,0,0]]
const look=[[0,0,0],[.25,0,0],[.95,-.95,-.27],[1.2,-.95,-.27],[2.45,.95,.18],[2.7,.95,.18],[3.38,0,0]]
function sample(path,preview) {
  // The game stretches each full path over its lesson. The standalone
  // practice track still passes its original time in seconds.
  const t=preview.time??preview.fraction*path.at(-1)[0]
  for(let i=1;i<path.length;i++){
    const [start,x,y]=path[i-1],[end,u,v]=path[i]
    if(t>end)continue
    const f=(t-start)/(end-start),ease=f*f*(3-2*f)
    return [x+(u-x)*ease,y+(v-y)*ease]
  }
  return [0,0]
}

export function drivingSticks(leftElement,rightElement) {
  const primary=pad(leftElement),secondary=pad(rightElement)
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  let intro,travel,invitation,paired
  function reset(){
    intro=travel=invitation=0
    paired=false
    primary(null,0,0,'','')
    secondary(null,0,0,'','')
  }
  reset()

  // The main game provides its saved practice clock. Real touches own
  // both the origin and cap, including a stationary finger or a pinch.
  function show(gesture,mode,preview,pedalReach=60){
    const {left,right,wheel}=gesture
    const walking=mode==='walk'
    const push=(preview?.hand==='solo'||preview?.pedal)&&!left&&!right
    const turn=preview?.hand==='steer'&&!right
    // Walking uses the original .58 px per pixel, capped at 21 px.
    const walk=p=>[(p.x-p.sx)*.58/21,(p.y-p.sy)*.58/21]
    const [x,y]=left
      ? walking?walk(left):[mode==='split'?0:axis(left.x-(left.steerX??left.sx),44),axis(left.y-left.sy,pedalReach)]
      : push&&!reduced?.matches?sample(preview.pedal?pedal:solo,preview):[0,0]
    const [u,v]=right
      ? walking?walk(right):[wheel?clamp(axis(right.x-right.sx,44)):0,0]
      : turn&&!reduced?.matches?sample(walking?look:steering,preview):[0,0]
    primary(left,x,y,mode,push?'solo':'')
    secondary(right,u,v,mode,turn?'steer':'')
  }

  // The practice track starts fresh on reset without persisted lessons.
  function update(dt,gesture,steer,power,speed,pedalReach){
    const {left,right,wheel}=gesture
    const split=!!(wheel||left?.throttleOnly)
    if(split)paired=true
    const driving=gesture.first||Math.abs(speed)>.15
    if(driving)travel+=dt
    const invited=paired||travel>=3
    if(left||right||driving||power||steer)intro=11
    intro+=dt
    if(invited&&!right)invitation+=dt
    const preview=intro<10&&intro%5<4.62&&!paired?{hand:'solo',time:intro%5}:
      invited&&!paired&&!right&&invitation<8&&invitation%4<3.38?{hand:'steer',time:invitation%4}:null
    show(gesture,split?'split':'drive',preview,pedalReach)
    return invited||right?3:1
  }
  return {show,update,reset}
}
