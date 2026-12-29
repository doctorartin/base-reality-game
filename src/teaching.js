// Teaching is local to this browser. The game never consults these counters
// to accept input. Times below are seconds of foreground play, not wall time.
export const lessonKey = 'base-reality.controls.1'
const skills = ['walk','look','walkPair','drive','steer','drivePair','zoom','aim','cycle']
const fresh = () => Object.fromEntries(skills.map(k=>[k,0]))
const complete = 3
const learningTime = 120
const lessonTime = 2
const clocks = () => ({walk:0,drive:0,look:0,armed:0,steer:0})
const pass = 8 // First show how to walk, then invite the second thumb.

export function lessons(storage) {
  let uses=fresh(),seconds=clocks(),keep=false
  try {
    const saved=JSON.parse(storage?.getItem(lessonKey))
    for(const k of Object.keys(seconds))if(Number.isFinite(saved?.seconds?.[k]))
      seconds[k]=Math.max(0,Math.min(k==='walk'||k==='drive'?learningTime:lessonTime,saved.seconds[k]))
    for(const key of skills)if(Number.isInteger(saved?.[key]))uses[key]=Math.max(0,Math.min(complete,saved[key]))
  } catch {} // Private mode and disabled storage still get the current visit.
  function save() {
    try { storage?.setItem(lessonKey,JSON.stringify({...uses,seconds})) } catch {}
  }

  let time=0,mode='',until=0,next=0,reminder='',eligibleSince=0
  let preview=null,demo='',elapsed=0,waiting=0,practicing=false
  let zoomDue=60,aimDue=60,lastPinch=0,invited=false
  const side=()=>mode==='drive'?'steer':'look'
  function showSticks(duration) {
    reminder='sticks'
    until=time+duration
    next=until+(uses[mode]>=complete?24:11)
  }
  function enter(nextMode) {
    mode=nextMode
    demo=''
    elapsed=0
    waiting=0
    keep=seconds[mode]<learningTime
    invited=false
    eligibleSince=time
    if(uses[mode]<complete)showSticks(8)
    else { reminder='';next=time+10 }
  }
  function restore(){
    preview=null
    demo=''
    practicing=false
    uses=fresh()
    seconds=clocks()
    save()
    mode=''
    zoomDue=aimDue=Math.max(time+8,60)
  }
  // A tap on the visible cap can invite the other thumb. It cannot
  // earn a movement use or retire any guide.
  function activate(){
    if(!mode||uses[mode]||invited)return
    invited=true
    showSticks(5)
  }
  function used(feature) {
    if(!Object.hasOwn(uses,feature)||uses[feature]===complete)return
    ++uses[feature]
    save()
    if(feature==='aim'||feature==='zoom'){
      if(feature==='aim')aimDue=time+30
      else zoomDue=time+30
      if(reminder===feature)reminder=''
    }else if(feature===mode||feature===side()){
      // First successful release opens a window for the other thumb.
      showSticks(feature===mode&&uses[feature]===1?6:1.6)
    }
  }

  // Keep the 120 s practice window and release counts independent from
  // the right-thumb lessons. Three quick swipes can't retire a lesson.
  function practice(dt,lesson,contact){
    const before=seconds[lesson]
    if(contact?.practicing&&dt>0&&before<lessonTime){
      const after=before+dt
      seconds[lesson]=after>=lessonTime-1e-8?lessonTime:after
      if(Math.floor(before*4)!==Math.floor(seconds[lesson]*4))save()
      practicing=true
    }else if(practicing&&!contact){
      practicing=false
      save()
    }
    // Keep the floating cap under a real thumb through release even
    // when it finishes this lesson after the practice window expired.
    return seconds[lesson]<lessonTime||practicing
  }

  function demonstrate(dt,lesson,solo){
    if(lesson!==demo){demo=lesson;elapsed=0}
    elapsed+=dt
    if(lesson){
      // Repeat a clear, brisk sweep without a blank interval. When the
      // accelerator is still new show the vertical push alongside it.
      preview={hand:'steer',fraction:elapsed%3.2/3.2,pedal:solo&&mode==='drive'}
    }else if(solo&&elapsed%pass<pass-1){
      preview={hand:'solo',fraction:elapsed%pass/(pass-1)}
    }
  }

  function tick(dt,context) {
    const {drive,touch,ready,held,left,right,armed,pinching}=context
    const zoom=context.zoom&&uses.zoom<complete
    const aim=context.aim&&uses.aim<complete
    preview=null
    time+=dt
    if(!touch){mode='';return 0}
    const current=drive?'drive':'walk'
    if(current!==mode)enter(current)
    // Separate foreground practice windows. Never retire a visible stick
    // in the middle of a drag even if the clock has just crossed 120 s.
    const before=seconds[mode]
    if(ready&&before<learningTime){
      seconds[mode]=Math.min(learningTime,before+dt)
      if(Math.floor(before/5)!==Math.floor(seconds[mode]/5))save()
    }
    keep=seconds[mode]<learningTime||held&&keep
    const mastered=uses[mode+'Pair']>=complete
    const leftEligible=keep||!mastered&&uses[mode]<complete
    const first=context.first&&uses[mode]===0
    const moving=uses[mode]>0||first
    const lesson=drive?'steer':armed?'armed':'look'
    const available=!drive||context.steerable!==false
    const contact=available&&ready&&!pinching&&!!right?.drive===!!drive?right:null
    const pending=practice(dt,lesson,contact)
    const introduced=drive||armed||moving||invited||seconds[mode]>=pass
    const teaching=available&&pending&&(introduced||right)
    const rightEligible=available&&(keep||!mastered&&uses[side()]<complete)&&introduced
    if(!ready&&!held)return 0
    // Do not rotate or time out a visual lesson under a finger.
    if(!held){
      if(time>=until||reminder==='aim'&&!aim||reminder==='zoom'&&!zoom)reminder=''
      if(!reminder){
        if(time-eligibleSince>=7&&time-lastPinch>=13&&((aim&&time>=aimDue)||(zoom&&time>=zoomDue))){
          reminder=aim&&time>=aimDue?'aim':'zoom'
          lastPinch=time
          if(reminder==='aim')aimDue=time+34
          else zoomDue=time+34
          until=time+4.5
          next=Math.max(next,until+6)
        }else if(time>=next&&(leftEligible||rightEligible))showSticks(5)
      }
    }
    if(ready&&!pinching&&!right&&(!held||left)){
      const solo=!held&&!mastered&&!uses[mode]
      // Until the player first tries walking, keep alternating the hands.
      // Equipping a weapon or moving deliberately invites look immediately.
      const waitingToWalk=solo&&!armed&&!drive&&!invited
      if(waitingToWalk)waiting+=dt
      const showRight=teaching&&(!waitingToWalk||waiting%(2*pass)>=pass)
      if(showRight||reminder!=='aim'&&reminder!=='zoom')demonstrate(dt,showRight?lesson:'',solo)
    }
    const prompt=keep||reminder==='sticks'
    return (preview?.hand==='solo'||preview?.pedal||leftEligible&&(prompt||left)?1:0) |
      (teaching||rightEligible&&(prompt||first||right)?2:0) |
      (zoom&&reminder==='zoom'?4:0) | (aim&&reminder==='aim'?8:0)
  }
  return {activate,used,restore,tick,save,get preview(){return preview},get progress(){return uses},get seconds(){return time}}
}
