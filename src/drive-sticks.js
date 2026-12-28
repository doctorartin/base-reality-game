// Display only. The driver owns the inputs, the handoff and all mastery credit.
const clamp=v=>Math.max(-1,Math.min(1,v))
function axis(delta,reach) {
  return Math.sign(delta)*Math.max(0,Math.abs(delta)-5)/(reach-5)
}

function pad(node) {
  const {style}=node,data=node.dataset??={}
  let previous=''
  return (point,x,y,mode,demo)=>{
    const left=point?point.sx+'px':'',top=point?point.sy+'px':''
    if(style.left!==left||style.top!==top){
      style.left=left
      style.top=top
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
    const pose='translate3d('+dx+'px,'+dy+'px,0) rotate3d('+(-dy)+','+dx+',0,'+Math.round(Math.min(1,length)*28)+'deg)'
    if(pose!==previous){
      style.setProperty?.('--pad-pose',pose)
      previous=pose
    }
  }
}

// Normalized cap movements. Pause briefly at contact, demonstrate a straight
// push, then arc gently to both sides while maintaining forward pressure.
const solo=[[0,0,0],[.45,0,0],[1.22,0,-.92],[1.55,0,-.92],[2.25,.58,-.8],[3.36,-.58,-.8],[4,0,-.9],[4.62,0,0]]
const steering=[[0,0,0],[.32,0,0],[1,-.95,0],[1.25,-.95,0],[2.46,.95,0],[2.71,.95,0],[3.38,0,0]]
function sample(path,t) {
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

  // Malmö supplies its existing lesson eligibility. The practice track
  // starts fresh on reset and needs no storage or synthetic game inputs.
  function update(dt,gesture,steer,power,speed,pedalReach=60,flags=3,progress={}){
    const {left,right,wheel}=gesture
    const split=!!(wheel||left?.throttleOnly)
    const mode=split?'split':'drive'
    if(split||progress.steer)paired=true
    const driving=gesture.first||Math.abs(speed)>.15
    if(driving||progress.drive)travel+=dt
    const invited=paired||travel>=3
    if(left||right||driving||power||steer||progress.drive)intro=11
    if(flags&1)intro+=dt
    const showSolo=intro<10&&intro%5<4.62&&!paired
    if(invited&&!right&&(flags&2))invitation+=dt
    const showTurn=invited&&!paired&&!right&&invitation<8&&invitation%4<3.38
    const [x,y]=left
      ? [split?0:axis(left.x-(left.steerX??left.sx),44),axis(left.y-left.sy,pedalReach)]
      : showSolo&&!reduced?.matches?sample(solo,intro%5):[0,0]
    const turn=right
      ? wheel?clamp(axis(right.x-right.sx,44)):0
      : showTurn&&!reduced?.matches?sample(steering,invitation%4)[0]:0
    primary(left,x,y,mode,showSolo?'solo':'')
    secondary(right,turn,0,mode,showTurn?'steer':'')
    // Input is always live, even before the optional second lesson.
    return (flags&~2)|(invited?flags&2:0)|(left?1:0)|(right?2:0)
  }
  return {update,reset}
}
