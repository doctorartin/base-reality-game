// Scene v1. Shared by the recorder, Worker and owner viewer. No DOM or
// renderer dependency. Only integers, no extensible dictionaries or keys.
// Positions are centimetres in one of the two *game* worlds. Never lat/lon.
// Headings use 10,000 units/radian. FOV is tenths of a degree. Zoom/aspect
// are thousandths. Three 8-bit joint angles fit in a single integer.
export const cities=['malmo','stockholm','community','world']
export const modes=['walk','drive','indoor','ride','train','swim','hidden']
export const controls=['move','look','dual','interact','drive','aim','shoot','damage','map','help']
export const actions=['','other','hug','attack','board','try_door','use','shoot','break','take','exit','keys',
  'open','climb','grapple','buy','boost','sit','hoist','plead','return','switch','drop','inspect','talk',
  'enter','carry','lift','push','drive','repair','ride']
export const models=['car','bike','bus','roadster','compact','estate','ev','petrol','sport','police',
  'truck','van','motorcycle','scooter','forklift','speedboat','jetski','patrol','tank','responseTruck','barrier']
export const flags={
  avatar:1,scope:2,roof:4,crouch:8,firing:16,traversal:32,fall:64,armed:128,inspect:256,
  opening:512,keys:1024,peopleLimit:2048,fleetLimit:4096,damageLimit:8192,gesture:16384
}
export const person={selected:1,fall:2,action:4,angry:8,guest:16,officer:32,distant:64,detail:128}
export const car={selected:1,occupied:2,spin:4,inverted:8,air:16,total:32,brakes:64,
  impact:128,damage:256,locked:512,slide:1024,wreck:2048,lamps:4096,reverse:8192}
export const surfaces=['wall','window','door','slab','chip']
export const sceneSize=108
export const maxCuts=4

// 0..21 common header. 22..36 avatar pose. 37..57 closest full actor.
// 58..77 two compact actors. 78..107 three vehicles. Unused slots are
// zero-filled to preserve deltas. Optional tail contains the two secondary
// actors' full poses during falls, the key drop, and measured exterior cuts.
const within=(n,min,max)=>n>=min&&n<=max
const turn=n=>within(n,-31416,31416)
const word=n=>within(n,0,0xffffff)
function zeros(a,i,n){
  for(let end=i+n;i<end;i++)if(a[i]!==0)return false
  return true
}
function pose(a,i,n=15){
  for(let end=i+n;i<end;i++)if(!word(a[i]))return false
  return true
}
function location(a,i){
  const centre=a[1]===1?800000:0
  return within(a[i]-centre,-400000,400000)&&within(a[i+1],-20000,60000)&&
    within(a[i+2]-centre,-400000,400000)
}
export function validScene(a){
  if(!Array.isArray(a)||a.length<3||a.length>sceneSize+30+4+maxCuts*8||a[0]!==1)return false
  for(let i=0;i<a.length;i++)if(!Number.isSafeInteger(a[i]))return false
  if(!within(a[1],0,3)||!within(a[2],0,6))return false
  // Redaction markers have no optional fields. An unsupported city cannot
  // carry poses even if the caller sends an otherwise well-formed frame.
  if(a[2]===6||a[2]===2||a[2]===4)return a.length===3&&(a[2]===6||a[1]<2)
  if(a[1]>1||a.length<sceneSize||!within(a[3],0,32767)||!within(a[4],0,1023)||
    !within(a[5],0,100)||!within(a[6],0,5)||!within(a[7],-500,500)||
    !location(a,8)||!turn(a[11])||!location(a,12)||!turn(a[15])||!turn(a[16])||!turn(a[17])||
    !within(a[18],600,910)||!within(a[19],100,24000)||!within(a[20],100,5000)||
    !within(a[21],0,1023)||(a[21]>=32&&!(a[21]%32)))return false
  if(a[3]&flags.avatar?!pose(a,22):!zeros(a,22,15))return false
  let end=sceneSize
  for(const i of [37,58,68]){
    const key=a[i],kind=a[i+1],full=i===37
    if(!key){if(!zeros(a,i,full?21:10))return false;continue}
    const id=key>>9,model=key&511
    if(!within(key,512,524287)||model<32||(model&31)>28||!within(kind,0,255)||
      !location(a,i+2)||!turn(a[i+5]))return false
    if((i>37&&id===a[37]>>9)||(i>58&&id===a[58]>>9))return false
    if((kind&person.guest)&&model!==14*32&&model!==15*32)return false
    if(kind&person.distant){
      if((kind&person.detail)||!zeros(a,i+6,full?15:4))return false
    }else if(!pose(a,i+6,full?15:4))return false
    if(kind&person.detail){
      if(full||!pose(a,end)||!zeros(a,i+6,4))return false
      end+=15
    }
  }
  let occupied=false
  for(const i of [78,88,98]){
    const key=a[i]
    if(!key){if(!zeros(a,i,10))return false;continue}
    const id=key>>8,model=key&255
    if(!within(key,256,1048575)||model>=models.length*8||(model&7)===7||
      !within(a[i+1],0,16383)||!location(a,i+2)||!turn(a[i+5])||!turn(a[i+6])||
      !turn(a[i+7])||!turn(a[i+8])||!within(a[i+9],0,65535))return false
    if((i>78&&id===a[78]>>8)||(i>88&&id===a[88]>>8))return false
    if((model>>3)!==2&&a[i+8])return false
    if(a[i+1]&car.occupied){
      if(occupied||a[2]!==1&&a[2]!==3)return false
      occupied=true
    }
  }
  if(a[3]&flags.keys){
    if(!(a[3]&flags.opening)||!location(a,end)||!turn(a[end+3]))return false
    end+=4
  }
  if(a.length<end||(a.length-end)%8||a.length-end>maxCuts*8)return false
  for(let i=end;i<a.length;i+=8){
    if(!within(a[i],0,surfaces.length-1)||!location(a,i+1)||!turn(a[i+4])||
      !within(a[i+5],1,1600)||!within(a[i+6],1,1600)||!within(a[i+7],1,800))return false
  }
  return true
}
function summary(a){
  const visible=a.length!==3
  return {city:cities[a[1]],mode:modes[a[2]],x:visible?a[8]/100:null,z:visible?a[10]/100:null,
    yaw:visible?a[11]/10000:null,view:visible?a[16]/10000:null,hp:visible?a[5]:null,
    wanted:visible?a[6]:null,speed:visible?a[7]:null,available:visible?controls.filter((_,i)=>a[4]&(1<<i)):[]}
}
export function sceneSummary(a){
  return validScene(a)?summary(a):null
}
const point=(a,i)=>({x:a[i]/100,y:a[i+1]/100,z:a[i+2]/100})
// Decoder for the owner viewer and deterministic comparisons. A missing
// camera, unlike a real frame at (0,0), must never become a default spawn.
export function sceneView(a){
  if(!validScene(a))return null
  const info=summary(a),people=[],vehicles=[],damage=[]
  if(a.length===3)return {...info,player:null,camera:null,actions:[],people,vehicles,damage}
  const player={...point(a,8),yaw:info.yaw,visible:!!(a[3]&flags.avatar),pose:a.slice(22,37)}
  const camera={...point(a,12),pitch:a[15]/10000,yaw:info.view,roll:a[17]/10000,
    fov:a[18]/10,zoom:a[19]/1000,aspect:a[20]/1000}
  let end=sceneSize
  for(const i of [37,58,68])if(a[i]){
    const bits=a[i+1],detailed=bits&person.detail
    const at=detailed?end:i+6
    people.push({id:a[i]>>9,outfit:(a[i]>>5)&15,variant:a[i]&31,bits,...point(a,i+2),
      yaw:a[i+5]/10000,pose:a.slice(at,at+(i===37||detailed?15:4))})
    if(detailed)end+=15
  }
  for(const i of [78,88,98])if(a[i]){
    const n=a[i+9]
    vehicles.push({id:a[i]>>8,model:models[(a[i]>>3)&31],paint:a[i]&7,bits:a[i+1],
      ...point(a,i+2),pitch:a[i+5]/10000,yaw:a[i+6]/10000,roll:a[i+7]/10000,bend:a[i+8]/10000,
      wear:{front:n&15,rear:(n>>4)&15,left:(n>>8)&15,right:(n>>12)&15}})
  }
  let keys=null
  if(a[3]&flags.keys){keys={...point(a,end),yaw:a[end+3]/10000};end+=4}
  for(let i=end;i<a.length;i+=8)damage.push({kind:surfaces[a[i]],...point(a,i+1),angle:a[i+4]/10000,
    w:a[i+5]/100,h:a[i+6]/100,d:a[i+7]/100})
  return {...info,bits:a[3],camera,player,people,vehicles,damage,keys,
    actions:[actions[a[21]&31],actions[a[21]>>5]].filter(Boolean)}
}
