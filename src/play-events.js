// The only values allowed into a replay. No DOM values, raw world objects,
// file paths, player names, search strings, URLs or browser event payloads.
const range=(min,max)=>v=>Number.isSafeInteger(v)&&v>=min&&v<=max
const words=list=>{const values=new Set(list.split(' '));return v=>values.has(v)}
export const age=range(0,86400000),seq=range(1,1000000)
export const token=s=>typeof s==='string'&&/^[a-f0-9]{32}$/.test(s)
export const platforms=words('desktop mobile unknown')
export const cities=words('malmo stockholm community world')
export const campaigns=words('direct friend meta instagram facebook google tiktok youtube reddit x snapchat bing newsletter linkedin other')
export const tag=v=>typeof v==='string'&&(!v||/^[a-z][a-z0-9_-]{0,31}$/.test(v)&&!/[0-9]{7}/.test(v))
export const scales=words('centre district block interior')
export const categories=words('feedback feature'),entries=words('help knockout')
const bit=range(0,1),point=range(0,1000),percent=range(-100,100)
const coord=range(-100000,100000),distance=range(0,10000000),angle=range(-180,180)
const motion=words('walk drive ride swim indoor train')
const input=words('touch pen mouse keyboard unknown')
const mode=words('walk drive'),side=words('left right zoom aim mouse')
const fingers={side,input,mode,count:range(1,2),dual:bit}
const contact={...fingers,x:point,y:point}
const source=words('help knockout guide player map published interaction find escape roof')
const vehicle=words('car bike bus patrol boat train cart truck heavy other')
const what=words('person officer object car door window wall animal weapon item ground building activity shop other none')
const verb=words('hug punch attack slam shoot grapple kick drop take return drive enter exit ride open close build lift climb vault inspect wave use aim switch run dodge search sit paint clean tag talk repair throw draw buy pet other board try_door keys boost stairs slide roof inspect_activity object plead push carry knock break rattle hoist brake stop')
const tool=words('empty pop paintball bottle brick toolkit burst shotgun vista bow minigun puff bat crowbar grapple extinguisher hose other')
const scale={scale:scales}
const ui=words('help reset fullscreen map primary secondary exit close share copy spawn profile build search upload publish download expand shrink district block centre reserve release zoom feedback feature respawn change_city settings controls other')
const stage=words('load map select kit upload preview publish claim share game')
const cause=words('hit fall crash other')
const schemas={
  arrival:{city:cities},refresh:{},playable:{city:cities},ready:{},spawn:{city:cities},move:{},look:{},dual:{mode},stop:{},resume:{},hidden:{},leave:{},
  pulse:{active:age,fps:range(0,300),slow:range(0,10000)},view:{ratio:range(100,5000)},
  press:contact,drag:contact,release:{...contact,ms:age},cancel:{...contact,ms:age},
  tap:{...contact,ms:age,direct:bit,repeat:range(1,2)},pinch:{...contact,change:percent},sticks:{...fingers,turn:percent,power:percent},
  button:{ui,x:point,y:point,input},key:{key:words('forward back left right interact alternate sprint fire jump map reset aim switch zoom_in zoom_out'),down:bit},
  state:{city:cities,mode:motion,gx:coord,gz:coord,height:coord,dir:angle,view:angle,speed:range(-500,500),metres:distance,hp:range(0,100),wanted:range(0,5)},
  focus:{what,verb,target:range(0,1000000)},attempt:{what,verb,target:range(0,1000000)},action:{verb},
  gear:{tool},fire:{tool,held:bit},hit:{what,tool,target:range(0,1000000)},hurt:{cause},pickup:{},drive:{vehicle},exit:{},crash:{kind:words('vehicle wall object corner total impact'),speed:range(0,500)},
  slide:{speed:range(0,500)},drift:{speed:range(0,500)},zoom:{aim:bit},
  stat:{stat:words('health cash karma'),delta:range(-1e9,1e9),total:range(-1e9,1e9)},
  aim:{on:bit},camera:{pitch:angle,view:angle},menu:{},pursuit:{stars:range(0,5)},down:{},ko:{cause},respawn:{},change_city:{},reset:{},help:{},map:{},search:{},map_exit:{},
  map_gesture:{gesture:words('tap pan zoom pin'),x:point,y:point},region:{city:cities},
  upload_open:{},publish_start:scale,warning:scale,signin_needed:{},blocked:{},
  city:{city:range(1,1e11),playable:bit},select:scale,resize:{...scale,change:range(-1,1)},kit_start:scale,kit:scale,upload:{},preview:scale,
  reserve:{},renew:{},unreserve:{},publish:scale,signin:{},error:{stage,reason:words('invalid conflict offline denied failed')},
  share:{source},copied:{source},returned:{source},cancelled:{source},manual:{source},unavailable:{source},
  feedback_open:{category:categories,source:entries},feedback_sent:{category:categories,source:entries},feedback_error:{category:categories,source:entries},
  challenge:{},shop:{},interior:{},roof:{},restore:{},opt_in:{},gap:{count:seq}
}
// Packet rows are [sequence, milliseconds since load, event, ...integer/enum values].
// JSON stores no repeated keys. field order is immutable within this schema.
export const schema=1
const layout=Object.create(null)
for(const [kind,fields] of Object.entries(schemas))layout[kind]=Object.entries(fields)
export function encode(n,t,k,fields){
  const def=layout[k]
  if(!def)return
  const row=[n,t,k]
  for(const [key,check] of def){
    const value=fields?.[key]
    if(!check(value))return
    row.push(value)
  }
  return row
}
export function decode(row){
  if(!Array.isArray(row)||!seq(row[0])||!age(row[1])||typeof row[2]!=='string')return
  const def=layout[row[2]]
  if(!def||def.length!==row.length-3)return
  const event={n:row[0],t:row[1],kind:row[2]}
  for(let i=0;i<def.length;i++){
    const [key,check]=def[i]
    if(!check(row[i+3]))return
    event[key]=row[i+3]
  }
  return event
}
// Only cumulative milestones and totals are collected without replay consent.
// An ordered funnel advances on the next matching action, even after retries.
export const funnels={
  play:['arrival','ready','move','action','drive'],
  build:['map','select','kit_start','kit','upload','preview','publish'],
  share:['ready','share','handoff'],
  recovery:['ko','recover']
}
export const milestones=words('arrival ready spawn move look dual action pickup drive crash slide drift zoom pursuit down ko menu ko_share respawn change_city reset map search select resize kit_start warning kit upload_open upload preview publish_start publish blocked signin_needed reserve renew signin error share handoff copied returned cancelled unavailable help feedback_sent challenge shop interior roof')
export const totals=['active','metres','earned','spent','slow','missing','driveMs','walkMs','dualMs','soloMs','fpsSamples','fpsSum']
export const statuses=words('active hidden leave')
export const limits={rows:64,parts:5000,bytes:24576}
export function progress(){
  return {marks:{},counts:{},steps:{play:0,build:0,share:0,recovery:0},places:[],kits:{},...Object.fromEntries(totals.map(key=>[key,0])),last:'arrival'}
}
export function mark(p,k,t){
  if(milestones(k)){
    p.marks[k]??=t
    p.counts[k]=(p.counts[k]||0)+1
    p.last=k
  }
  for(const key in funnels)if(funnels[key][p.steps[key]]===k)p.steps[key]++
  if((k==='copied'||k==='returned')&&p.steps.share===2)p.steps.share++
  if((k==='respawn'||k==='spawn')&&p.steps.recovery===1)p.steps.recovery++
}
export function validProgress(p){
  if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==6+totals.length||
    !Array.isArray(p.places)||new Set(p.places).size!==p.places.length||
    !p.kits||typeof p.kits!=='object'||Array.isArray(p.kits)||
    !Object.entries(p.kits).every(([k,n])=>scales(k)&&age(n))||
    !milestones(p.last)||!totals.every(k=>range(0,1e11)(p[k]))||
    !p.steps||typeof p.steps!=='object'||Array.isArray(p.steps)||Object.keys(p.steps).length!==Object.keys(funnels).length)return false
  for(const [k,v] of Object.entries(funnels))if(!range(0,v.length)(p.steps[k]))return false
  for(const obj of [p.counts,p.marks])if(!obj||typeof obj!=='object'||Array.isArray(obj))return false
  const keys=Object.keys(p.counts)
  return keys.length===Object.keys(p.marks).length&&keys.every(k=>milestones(k)&&seq(p.counts[k])&&age(p.marks[k]))
}
export function actionName(id=''){
  if(verb(id))return id
  if(typeof id!=='string')return 'other'
  if(/^(malmo|stockholm)-/.test(id)){
    const opening=id.split('-')[1]
    return ({huang:'hug',trump:'punch',pole:'slam',punch:'punch',keys:'keys',tesla:'boost'})[opening]||'other'
  }
  if(id==='tryDoor')return 'try_door'
  if(id==='floors'||id==='up')return 'lift'
  if(id==='activity')return 'inspect_activity'
  if(id==='roomUse'||id==='roomOther'||id==='useHeld')return 'use'
  if(id==='vehicleShot')return 'shoot'
  if(id==='cycleGear')return 'switch'
  if(id==='brakeCart')return 'brake'
  if(id==='ladder')return 'climb'
  if(id==='gear:hook')return 'grapple'
  if(id==='gear:stop'||id==='gear:cancel')return 'stop'
  if(id==='gear:tipBin')return 'push'
  if(id==='sitHere')return 'sit'
  if(id==='purchase')return 'buy'
  if(id==='gear:start'||id==='fire')return 'shoot'
  if(id==='gear:drop'||id==='dropHeld')return 'drop'
  if(id==='hook')return 'grapple'
  if(/shoot|fire|pulse|spray|snipe|rocket/i.test(id))return 'shoot'
  if(/car|board|mount|ride|drive/i.test(id))return 'ride'
  if(/loot|pickup|claim|grab|equip|collect/i.test(id))return 'take'
  if(/punch|hit|strike|stomp/i.test(id))return 'attack'
  if(/enter|open|door/i.test(id))return 'open'
  return 'other'
}

// Campaign tags are short, non-personal slugs set by the ad owner. Ignore
// click IDs, referring URLs, arbitrary query keys and unrecognised values.
export function campaign(query){
  const read=k=>(query.get('utm_'+k)||'').toLowerCase()
  const name=read('source'),ad=read('campaign'),creative=read('content')
  const friend=query.get('via')==='friend'
  const source=friend?'friend':!name?'direct':campaigns(name)&&!['friend','direct'].includes(name)?name:'other'
  return {source,campaign:friend||!tag(ad)?'':ad,creative:friend||!tag(creative)?'':creative}
}
