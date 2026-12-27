// SPDX-License-Identifier: MIT
// Per-life state, deliberately small. No storage, wall clock, network or scene
// references. A pooled route owns its own mind, never its borrowed mesh.
const {sin,cos,abs,min,max,atan2,hypot}=Math
const approach=(a,b,k)=>a+(b-a)*k
const clamp=(x,limit=1)=>max(-limit,min(limit,x))
const wrap=x=>atan2(sin(x),cos(x))
const kinds=[
 // trust, nerve, space, natural step length, upper body swing, rest
 ['easygoing', .85,.35, .9, 1.01,1.08,-.9],
 ['reserved', .35,.34,1.17,.95,.85,.67],
 ['watchful', .45,.88,1.08,.993,.94,.52],
 ['hurried', .59,.21,1.12,1.06,1.12,-.63],
 ['outgoing', .97,.62,.94,1.02,1.06,.87],
 ['cautious', .25,.18,1.26,.91,.91,-.76]
]
export const temperaments=kinds.map(([key,warmth,nerve,space,stride,swing,rest])=>
 Object.freeze({key,warmth,nerve,space,stride,swing,rest}))
export function roleOf(p){
 return p.festival?'player':p.guest?'guest':p.armed?.police?'police':p.staff?'shop':
  p.dog?'handler':p.placeActor?'resident':p.armed?'guard':p.outfit===5&&p.home[0]===11&&p.home[1]===7.65?'Arvin':
  p.southRoute||p.stockRoute?'resident':p.walker?'commuter':'local'
}
export function resident(p,seed=p.outfit*83+Math.round(p.home[0]*100)*7+Math.round(p.home[1]*100)*13){
 const n=((Math.imul(seed,2654435761)>>>0)^(seed*137))>>>0
 const kind=roleOf(p)==='Arvin'?4:roleOf(p)==='police'?2:n%kinds.length
 return {id:n,traits:temperaments[kind],phase:(n%537)*.0117,events:[],
   clock:0,look:0,elevation:0,noticed:false,check:0,lastVisit:-20,near:false,spaceTime:0,
   mood:'rest',until:0,greeting:0,x:0,z:0,response:'',ease:0,acknowledged:false}
}
export function resetPresence(p){
 p.mind=resident(p)
 p.nwSteps=null
 p.expression?.face.set(0,0,0,0)
 if(p.phone)p.phone.visible=false
 p.pair=null
 p.ragdoll=null
 p.vehicleHit=null
 p.flightSeen=null
 p.fallSpeed=0
 p.stopFor=null
 p.routeScan=0
 p.routine=null
}
export function remember(p,event,x=p.x,z=p.z){
 const m=p.mind
 if(!m)return
 // Keep the latest encounter even if the remaining slots fill with witnesses.
 const direct=['hug','decline','hurt','forgiven','hit'].includes(event)
 const record={event,x,z,at:m.clock}
 if(direct)m.encounter=record
 if(m.events.length===5)m.events.shift()
 m.events.push(record)
}
export function react(p,mood,seconds,x=p.x,z=p.z){
 const m=p.mind
 if(!m||p.guest)return
 m.mood=mood;m.x=x;m.z=z;m.until=m.clock+seconds;m.since=m.clock
}
export function accepts(p){
 const m=p.mind
 if(!m||p.guest||p.guided||p.dog)return true
 const last=m.encounter
 if(last?.event==='hurt'||last?.event==='hit')return false
 if(last?.event==='hug'&&m.clock-last.at<6&&m.traits.warmth<.8)return false
 if(last?.event==='decline'&&m.clock-last.at<8)return false
 return m.mood!=='fear'&&m.mood!=='avoid'&&!(m.spaceTime>1.2&&m.traits.warmth<.5)
}
// Read-only interface for later presentation. Actual action gating stays in
// social(), including line of sight, inventory and pursuit rules.
export function disposition(p){
 const m=p.mind
 return {role:roleOf(p),temperament:m.traits.key,attention:m.noticed,feeling:m.mood,
  response:m.response,welcomesContact:accepts(p),encounter:m.encounter?.event||null,
  history:m.events.map(e=>({...e}))}
}
export function observe(p,player,d,dt,visible){
 const m=p.mind
 if(!m||p.guest)return
 m.clock+=dt
 if(m.until<=m.clock){m.mood='rest';m.response=''}
 const free=!p.action&&!p.angry&&!p.bump&&!p.flee&&!p.guided&&!p.cycle
 const close=d<6.2&&abs((p.level||0)-(player.level||0))<1.6&&!player.swimming&&player.g.visible
 if(!close)m.noticed=false
 else if((m.check-=dt)<=0||d<1.2&&!m.near){
   const frontal=cos(p.angle)*(player.z-p.z)+sin(p.angle)*(player.x-p.x)
   m.noticed=(frontal>-.2*d||d<1.7)&&visible(p,player)
   m.check=.14+m.phase*.016
 }
 const visit=m.noticed&&d<3.6
 if(visit&&free&&!m.near&&m.mood==='rest'&&m.clock-m.lastVisit>3.5){
   const last=m.encounter?.event
   const wary=last==='hurt'||last==='decline'||last==='hit'
   if(wary)react(p,'avoid',2.4,player.x,player.z)
   else if(last==='hug'||last==='forgiven'||(m.traits.warmth>.82&&m.mood==='rest'&&d>1.8))
     react(p,'greet',1.64,player.x,player.z)
   m.lastVisit=m.clock
 }
 m.near=visit
 const intrusive=free&&visit&&d<m.traits.space&&!p.chat&&!p.resting
 m.spaceTime=intrusive?min(8,m.spaceTime+dt):max(0,m.spaceTime-2*dt)
 if(intrusive&&m.spaceTime>.45&&m.mood==='rest'){
   react(p,m.traits.warmth>.76?'curious':'avoid',1.5,player.x,player.z)
 }
 if(!p.head||p.far||!free)return
 const partner=p.chat?.with
 const where=(m.mood==='startled'||m.response==='smile')?m:partner||(m.mood!=='rest'&&!visit?m:visit?player:null)
 const toward=where?atan2(where.x-p.x,where.z-p.z)-p.angle:0
 const degrees=where?clamp(wrap(toward),1.04):.15*sin(m.clock*.69+m.phase*3)+.08*sin(m.clock*1.35)
 const gazeY=partner||visit?atan2((p.level||0)+1.55*p.body.scale.y-(where?.level||0)-1.51,max(.65,d)):0
 m.look=approach(m.look,degrees,1-Math.exp(-dt*(where?7:2.1)))
 m.elevation=approach(m.elevation,clamp(gazeY,.34),1-Math.exp(-6*dt))
}
export function expressionPose(p,dt){
 const m=p.mind
 if(!m||p.guest)return
 const a=p.action
 const gone=a==='down'||a==='fall'||p.bump>0
 const mood=p.flee?'fear':m.mood
 const fright=gone||mood==='fear'||mood==='startled'||mood==='avoid'||mood==='decline'||a==='brace'
 const stern=p.angry||a==='strike'||a==='ouch'
 const bright=a==='hug'||mood==='greet'||mood==='pleased'||p.chat
 const clock=m.clock+m.phase
 const k=1-Math.exp(-dt*(fright?14:7.8))
 if(p.expression){
   // Eye-line leads the neck. The separate lid uniform belongs to blink().
   const face=p.expression.face
   const eyes=m.noticed?.63*m.look:.17*sin(clock*1.67)+.11*sin(clock*3.13)
   const glance=mood==='phone'?.96:gone?0:.73*m.elevation+.09*sin(clock*2.7)
   face.set(approach(face.x,eyes,k),approach(face.y,glance,k),
     approach(face.z,gone?-.38:fright||stern?-.86:bright?.98:.04*sin(clock),k),
     approach(face.w,stern?-.84:fright?.88:bright?.46:.09*cos(clock*.85),k))
 }
 if(!p.head||p.far||gone||p.guided)return
 const talk=!!p.chat
 const free=(!a||a==='decline')&&!p.angry&&!p.flee
 const weight=free?(p.cycle?.27:talk?.6:.85):0
 p.head.rotation.y=clamp(p.head.rotation.y*.5+m.look*weight,.96)
 p.head.rotation.x+=weight*(m.elevation+.025*sin(clock*1.47))
 p.head.rotation.z+=weight*.024*sin(.91*clock)
 if(!free||p.cycle||talk)return
 const age=m.clock-(m.since||0)
 const envelope=max(0,min(1,age*4.4,(m.until-m.clock)*3.2))
 if(!envelope)return
 if(mood==='greet'||mood==='curious'){
   p.head.rotation.x+=sin(age*6.8)*.127*envelope
   p.head.rotation.z-=.107*envelope
   if(mood==='greet'&&!p.resting){
     const {arm,elbow}=p.limbs[0]
     arm.rotation.z=approach(arm.rotation.z,-.69,envelope)
     arm.rotation.x=approach(arm.rotation.x,-.74,envelope)
     elbow.rotation.x=approach(elbow.rotation.x,-2.16,envelope)
     elbow.rotation.z=approach(elbow.rotation.z,.38+.38*sin(12*age),envelope)
   }
 }else if(fright){
   const no=mood==='decline'
   p.trunk.rotation.x-=(no?.14:.093)*envelope
   p.trunk.rotation.y+=.21*envelope
   p.head.rotation.y+=.26*sin(age*12)*envelope
   for(const l of p.limbs){
     l.arm.rotation.z+=l.s*.26*envelope
     l.arm.rotation.x-=(no?.88:.38)*envelope
     l.elbow.rotation.x-=(no?.92:1.75)*envelope
   }
 }
}
