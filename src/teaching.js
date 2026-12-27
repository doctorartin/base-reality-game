// Teaching is local to this browser. The game never consults these counters
// to accept input. Times below are seconds of foreground play, not wall time.
export const lessonKey = 'base-reality.controls.1'
const skills = ['walk','look','walkPair','drive','steer','drivePair','zoom','aim','cycle']
const fresh = () => Object.fromEntries(skills.map(k=>[k,0]))
const complete = 3

export function lessons(storage) {
  let uses=fresh()
  try {
    const saved=JSON.parse(storage?.getItem(lessonKey))
    for(const key of skills)if(Number.isInteger(saved?.[key]))uses[key]=Math.max(0,Math.min(complete,saved[key]))
  } catch {} // Private mode and disabled storage still get the current visit.
  function save() {
    try { storage?.setItem(lessonKey,JSON.stringify(uses)) } catch {}
  }

  let time=0,mode='',until=0,next=0,reminder='',eligibleSince=0
  let zoomDue=60,aimDue=60,lastPinch=0,invited=false
  const side=()=>mode==='drive'?'steer':'look'
  function showSticks(duration) {
    reminder='sticks'
    until=time+duration
    next=until+(uses[mode]>=complete?24:11)
  }
  function enter(nextMode) {
    mode=nextMode
    invited=false
    eligibleSince=time
    if(uses[mode]<complete)showSticks(8)
    else { reminder='';next=time+10 }
  }
  function restore(){
    uses=fresh()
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

  function tick(dt,context) {
    const {drive,touch,ready,held,left,right}=context
    const zoom=context.zoom&&uses.zoom<complete
    const aim=context.aim&&uses.aim<complete
    time+=dt
    if(!touch){mode='';return 0}
    const current=drive?'drive':'walk'
    if(current!==mode)enter(current)
    const mastered=uses[mode+'Pair']>=complete
    const leftEligible=!mastered&&uses[mode]<complete
    const first=context.first&&uses[mode]===0
    const rightEligible=!mastered&&uses[side()]<complete&&(uses[mode]>0||first||invited)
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
    const prompt=reminder==='sticks'
    return (leftEligible&&(prompt||left)?1:0) |
      (rightEligible&&(prompt||first||right)?2:0) |
      (zoom&&reminder==='zoom'?4:0) | (aim&&reminder==='aim'?8:0)
  }
  return {activate,used,restore,tick,get progress(){return uses},get seconds(){return time}}
}
