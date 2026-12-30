// In-game replay 1. A new schema always needs a new consent decision.
// No arbitrary objects, strings, text nodes, DOM paths or browser events.
import {encode,decode,seq,age,scales} from '../play-events.js'
import {validCheck,linkPermission,replayStage} from '../creator/check-codes.js'
import {validScene} from './scene-wire.js'

export const version=1,maxTime=1_800_000,maxParts=48,maxFrames=240,maxEvents=960
const range=(l,h)=>n=>Number.isSafeInteger(n)&&n>=l&&n<=h
const words=s=>{const set=new Set(s.split(' '));return word=>set.has(word)}
export const featureNames='move look dual steer interact drive aim shoot damage map select kit upload preview publish share feedback help trailer search reserve'.split(' ')
const features=new Set(featureNames)
const point=range(0,1000)
const extra=Object.assign(Object.create(null),{
  screen:{screen:words('game help map build preview share feedback account knockout redacted trailer loading'),
    zoom:range(0,22),scale:x=>x==='none'||scales(x)},
  label:{playable:range(0,1)},
  surface:{surface:words('wall window door slab'),source:words('hand car puff vista pop burst minigun shotgun bow brick bat crowbar other'),broken:range(0,1)},
  // A separately permissioned extension, never part of V60's check allowlist.
  builder:{permission:v=>v===linkPermission,step:()=>true,flow:()=>true,scope:()=>true},
  check:{step:()=>true,flow:()=>true,scope:()=>true,file:()=>true,size:()=>true,version:()=>true},
  feature:{feature:x=>features.has(x),stage:words('eligible shown attempt success failure exit'),
    reason:words('none blocked missed unavailable conflict invalid cancelled offline denied failed interrupted ended unsupported changed locked held')},
  point:{id:range(1,3),phase:words('down move up cancel'),x:point,y:point,role:words('map button')}
})
for(const k in extra)extra[k]=Object.entries(extra[k])
// Freeze the subset of the older packet schema used here. New events must
// be deliberately reviewed. Positions, camera, city IDs and private state
// do not enter this channel through the legacy state/selection fields.
const common=words('ready spawn playable move look dual stop resume hidden leave pulse view press drag release cancel tap pinch sticks button key focus attempt action gear fire hit hurt pickup drive exit crash slide drift zoom stat aim menu pursuit down ko respawn change_city reset help map search map_exit map_gesture region upload_open publish_start warning signin_needed blocked select resize kit_start kit upload preview reserve renew unreserve publish signin error share copied returned cancelled manual unavailable feedback_open feedback_sent feedback_error challenge shop interior roof restore opt_in gap')
export function encodeEvent(n,t,kind,fields){
  if(!seq(n)||!age(t)||t>maxTime||typeof kind!=='string')return
  if(common(kind)){
    if(kind==='button'&&(fields?.ui==='other'||fields?.ui==='profile'))return
    return encode(n,t,kind,fields)
  }
  if(kind==='city')kind='label'
  const def=extra[kind]
  if(!def)return
  const row=[n,t,kind]
  for(const [name,check] of def){
    const value=fields?.[name]
    if(!check(value))return
    row.push(value)
  }
  if((kind==='check'||kind==='builder')&&!decodeEvent(row))return
  return row
}
export function decodeEvent(row){
  if(!Array.isArray(row)||typeof row[2]!=='string'||!seq(row[0])||!age(row[1])||row[1]>maxTime)return
  const [n,t,kind]=row
  if(common(kind)){
    const e=decode(row)
    // The v1 packet names its crash subtype "kind" too.
    if(kind==='crash'&&e)return {...e,kind,impact:row[3]}
    if(kind==='button'&&(e?.ui==='other'||e?.ui==='profile'))return
    return e
  }
  const def=extra[kind]
  if(!def||row.length!==def.length+3)return
  const fields={}
  for(let i=0;i<def.length;i++){
    const [key,check]=def[i],value=row[3+i]
    if(!check(value))return
    fields[key]=value
  }
  if(kind==='check'&&!validCheck(fields))return
  if(kind==='builder'&&!replayStage(fields.step,fields.flow,fields.scope))return
  return {n,t,kind,...fields}
}

// An independent checkpoint at every chunk boundary and at least every
// 2 s of dense motion. Subsequent rows hold sorted index/value changes.
// Absolute page time permits seeking and preserves suspension gaps.
export function packFrame(t,scene,previous,checkpoint){
  if(!previous||scene.length!==previous.length||t-checkpoint>=2000)return [t,0,...scene]
  const row=[t,1]
  for(let i=0;i<scene.length;i++)if(scene[i]!==previous[i])row.push(i,scene[i])
  return row.length<=scene.length+2?row:[t,0,...scene]
}
function visitFrames(chunk,out){
  let prev=null,last=-1,checkpoint=-1
  for(const row of chunk.frames){
    if(!Array.isArray(row)||row.length<2||row.length>322)return false
    const [t,type]=row
    if(!Number.isSafeInteger(t)||t<chunk.start||t>chunk.end||t<=last)return false
    let scene
    if(type===0){
      scene=row.slice(2)
      checkpoint=t
    }else if(type===1){
      if(!prev||t-checkpoint>=2000||row.length%2||row.length>prev.length+2)return false
      scene=prev.slice()
      let index=-1
      for(let i=2;i<row.length;i+=2){
        const j=row[i]
        if(!Number.isSafeInteger(j)||j<=index||j>=prev.length||row[i+1]===prev[j])return false
        scene[j]=row[i+1]
        index=j
      }
    }else return false
    if(!validScene(scene))return false
    if(out)out.push({t,scene})
    prev=scene;last=t
  }
  return true
}
export function expandFrames(chunk){
  const frames=[]
  return visitFrames(chunk,frames)?frames:[]
}
const keys=['v','start','end','frames','events','lost']
export function validateChunk(chunk){
  if(!chunk||typeof chunk!=='object'||Object.keys(chunk).length!==keys.length||
    !keys.every(k=>Object.hasOwn(chunk,k))||chunk.v!==version||
    !range(0,maxTime)(chunk.start)||!range(chunk.start,maxTime)(chunk.end)||!range(0,1_000_000)(chunk.lost)||
    !Array.isArray(chunk.frames)||chunk.frames.length>maxFrames||
    !Array.isArray(chunk.events)||chunk.events.length>maxEvents||!(chunk.frames.length||chunk.events.length))return false
  let n=0,t=chunk.start
  for(const row of chunk.events){
    const event=decodeEvent(row)
    if(!event||event.n<=n||event.t<t||event.t>chunk.end)return false
    t=event.t;n=event.n
  }
  return visitFrames(chunk)
}
