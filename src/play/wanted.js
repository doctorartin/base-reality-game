// Separate from karma, inventory and the six-second civilian reaction. Only
// accepted events from gameplay reach this ledger. All times are play seconds.
const points={noise:2,punch:1,damage:1,theft:2,collision:2,shot:4,person:5,blast:4,wreck:4,officer:6}
const thresholds=[0,1,6,16,34,72]
const searchDelay=3.25
const loseStarTime=level=>level*1.35+4.5
const observable=new Set(['punch','damage','theft','collision'])
const refill={noise:2,punch:1,damage:2,theft:6,collision:3,shot:1,person:2,blast:.6,wreck:8,officer:1}

export function wanted(){
  const last={x:0,z:0,level:0}
  let clock,score,serious,episodes,first,window,charged,heavy,unseen,stars,history,recent
  // The initial search delay counts toward the first star only. Show that
  // time immediately without changing when patrols start searching.
  let delay
  function reset(){
    clock=score=serious=episodes=charged=unseen=stars=0
    first=window=-Infinity
    delay=searchDelay
    heavy=false
    history=new WeakMap()
    recent={}
  }
  reset()
  function spot(at){
    last.x=at.x;last.z=at.z;last.level=at.level||0
    delay=searchDelay
    unseen=0
  }
  function report(kind,at,subject,witnessed=false){
    const minor=observable.has(kind)
    if(!points[kind]||minor&&!witnessed)return false
    const unique=subject&&typeof subject==='object'
    const times=unique?history.get(subject)||{}:recent
    if(clock-(times[kind]??-Infinity)<refill[kind])return false
    times[kind]=clock
    if(unique)history.set(subject,times)
    // An explosion and all its secondary hits share one short incident
    // budget. The fifth star needs sustained serious damage over time.
    if(clock-window>=.92){window=clock;charged=0;heavy=false}
    const cost=Math.min(points[kind],(minor?3:8)-charged)
    if(cost<=0)return false
    charged+=cost
    if(!minor&&kind!=='noise'){
      if(!episodes)first=clock
      if(!heavy){episodes++;heavy=true}
      serious+=cost
    }
    score=Math.max(score,Math.min(kind==='noise'?15:96,score+cost))
    while(stars<4&&score>=thresholds[stars+1])stars++
    if(!minor&&kind!=='noise'&&score>=thresholds[5]&&serious>=56&&episodes>=12&&clock-first>=24)stars=5
    spot(at)
    return true
  }
  function update(dt,seen){
    clock+=dt
    if(!stars)return
    if(seen){spot(seen);return}
    unseen+=dt
    const duration=delay+loseStarTime(stars)
    if(unseen+1e-8<duration)return
    // Fresh contact stops the search. Evasion costs dispatch real progress
    // so a trivial later offence cannot restore a previous military pursuit.
    stars--
    if(stars===0){reset();return}
    score=Math.min(score,thresholds[stars+1]-5)
    score=Math.max(score,thresholds[stars])
    serious=Math.min(serious,score)
    episodes=Math.min(episodes,stars*2)
    delay=0
    unseen=Math.max(0,unseen-duration)
  }
  // The caller limits this to a private, unscored practice start.
  function stage(level,at){
    reset()
    stars=level
    score=thresholds[level]
    spot(at)
  }
  return {report,update,reset,stage,last,
    get stars(){return stars},get searching(){return stars>0&&unseen>=delay},
    get cooldown(){
      return stars&&(unseen>0||delay===0)?Math.max(0,1-unseen/(delay+loseStarTime(stars))):0
    },
    get score(){return score},get episodes(){return episodes}}
}
