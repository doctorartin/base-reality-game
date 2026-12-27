// The game and Worker replay the same finite course, including arrivals,
// the stopping interval, grapple receipts and observed jump arc. Events
// carry time and position, never a score, reward, UID, or a proposed route.
// A replay is a consistency check, not a trusted client or a ghost recording.
const {hypot,min,max,round,abs}=Math
export const driving=kind=>kind==='race'||kind==='delivery'||kind==='stunt'
export const separation=(a,b)=>hypot(a.x-b.x,a.z-b.z)
export const gateRadius=(r,p)=>p.action==='token'?1.46:p.action==='tag'?15:
  p.action==='hook'?.85:p.action==='drop'?5.4:driving(r.kind)?5.8:3.1
export const cue={sample:0,cast:1,land:2,tag:3,ramp:4,ground:5,pursuit:6}
export const scoreText=(route,score)=>{
  if(route.kind==='stunt')return (score/100).toFixed(2)+' m'
  const t=round((1000000-score)/10)*10
  return Math.floor(t/60000)+':'+((t%60000)/1000).toFixed(2).padStart(5,'0')
}
export function lineDistance(q,a,b){
  const u=b.x-a.x,v=b.z-a.z
  const t=max(0,min(1,((q.x-a.x)*u+(q.z-a.z)*v)/(u*u+v*v||1)))
  return hypot(q.x-a.x-t*u,q.z-a.z-t*v)
}
export function beginRun(route){
  return {route,index:1,elapsed:0,events:[],previous:null,fail:'',result:null,
    cast:null,launch:null,peak:0,stop:null,patrol:0}
}
export const sample=(ms,p,note=0,height=0)=>[round(ms),round(p.x*100),round(p.z*100),note,round(height*100)]

export function record(run,event){
  const {route,previous,index,events}=run,{kind,points}=route
  if(run.fail||run.result)return false
  const fail=reason=>{run.fail=reason;return false}
  if(!Array.isArray(event)||event.length!==5||!event.every(Number.isSafeInteger)||events.length>=700)
    return fail('Invalid course sample')
  const [ms,u,v,note,h]=event,q={x:u*.01,z:v*.01,t:ms}
  if(ms<0||ms>route.limit*1000||route.rival&&ms>=route.rival)return fail('Time up')
  const goal=points[index],range=separation(q,goal)
  if(!previous){
    if(ms!==0||note||h||separation(q,route)>(kind==='race'?1.64:.32))return fail('Missed the start')
  }else{
    const dt=(ms-previous.t)/1000,d=separation(q,previous)
    if(dt<=0||dt>.56)return fail('Run interrupted')
    const motor=driving(kind)
    // Includes the native nine metre/second overview pace and the cubic
    // hook sweep. Limit early vehicle samples by acceleration from rest.
    const maxSpeed=motor?min(kind==='delivery'?59:79,2+ms*.019):run.cast?24:10.4
    if(d>maxSpeed*dt+.045)return fail('Outside the course speed range')
    if(lineDistance(q,points[index-1],goal)>(motor?23:kind==='hunt'?45:30))
      return fail('Left the route')
    if(!run.launch&&h!==0||note<0||note>cue.pursuit)return fail('Unexpected event')
    let gate=range<=gateRadius(route,goal)
    switch(goal.action){
      case 'hook':
        gate=false
        if(note===cue.cast){
          if(run.cast||range<1.78||range>17.15)return fail('Missed grapple ring')
          // Ground-to-ground trajectory from launchPath, allowing the two
          // input boundaries to fall on adjacent game frames.
          run.cast={...q,until:ms+540+39*range}
        }else if(note===cue.land){
          if(!run.cast||abs(ms-run.cast.until)>130||range>.85)
            return fail('Missed grapple landing')
          run.cast=null;gate=true
        }else if(note||run.cast&&(ms-run.cast.until>130||lineDistance(q,run.cast,goal)>.48))
          return fail('Grapple interrupted')
        break
      case 'tag':
        if(note&&(!gate||note!==cue.tag))return fail('Target out of reach')
        gate=note===cue.tag
        break
      case 'ramp':{
        if(note&&note!==cue.ramp)return fail('Missed jump')
        const a=points[0],along=((q.x-a.x)*(goal.x-a.x)+(q.z-a.z)*(goal.z-a.z))/34
        if(note===cue.ramp){
          if(!gate||along<32||along>38||lineDistance(q,a,points[2])>2.42||d<8.5*dt)
            return fail('Line up with the ramp and accelerate')
          // Use the same observed approach speed for the live impulse and
          // replay. A better run-up buys distance and more time in the air.
          run.launch={...q,lift:min(7.5,max(5.85,4.35+.088*d/dt))}
        }else if(along>38)return fail('Missed the ramp')
        gate=!!run.launch
        break
      }
      case 'runout':{
        const t=(ms-run.launch.t)/1000,lift=run.launch.lift,flight=lift/6.5
        if(t>flight+.10||lineDistance(q,points[0],goal)>8||abs(h*.01-max(0,t*(lift-6.5*t)))>.32)
          return fail('Jump interrupted')
        run.peak=max(h,run.peak)
        if(note===cue.ground){
          const cm=round(separation(q,run.launch)*100)
          if(t<flight-.014||run.peak<103||h||cm<900||cm>5500)return fail('Land a clean jump of 9 m or more')
          run.distance=cm
        }else if(note)return fail('Invalid landing')
        gate=note===cue.ground
        break
      }
      case 'drop':
        if(note)return fail('Unexpected delivery event')
        if(gate&&d<=2.2*dt+.025)run.stop??=previous.t
        else run.stop=null
        gate=run.stop!==null&&ms-run.stop>=480
        if(gate)run.stop=null
        break
      default:
        if(note){
          if(note!==cue.pursuit||kind!=='escape'||run.patrol===index||separation(q,points[index-1])>5)
            return fail('Unexpected event')
          run.patrol=index
        }
        if(gate&&kind==='escape'&&run.patrol!==index)return fail('Missed pursuit')
    }
    if(gate&&++run.index===points.length)run.result={score:run.distance||1000000-ms,elapsed:ms}
  }
  run.previous=q
  events.push(event)
  return true
}

export function verifyRun(route,events){
  if(!route||!Array.isArray(events)||events.length<3||events.length>700)return null
  const run=beginRun(route)
  for(const event of events)if(!record(run,event))return null
  return run.result
}
