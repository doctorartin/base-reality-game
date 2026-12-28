// Local +X is forward. Speeds are m/s, accelerations m/s² and mass is in
// tonnes. Grip is an arcade lateral acceleration budget, not a speed cap.
const {abs,min,max,sin,cos,tan,sign,exp}=Math
export const clamp=v=>max(-1,min(1,v))
export const models={
  sport:{kind:'sport',top:77,reverse:12,mass:1.75,launch:5.34,brake:20,grip:25,lock:.68,rack:11},
  ev:{kind:'ev',top:55,reverse:10,mass:2.08,launch:3.49,brake:16.6,grip:20,lock:.63,rack:9},
  petrol:{kind:'petrol',top:47,reverse:8.5,mass:1.38,launch:3.22,brake:14.2,grip:16,lock:.65,rack:8},
  compact:{kind:'compact',top:43,reverse:7.8,mass:1.17,launch:2.98,brake:14.5,grip:16,lock:.72,rack:10},
  estate:{kind:'estate',top:51,reverse:8,mass:1.71,launch:3.03,brake:14.4,grip:16.5,lock:.59,rack:8},
  police:{kind:'police',top:57,reverse:9,mass:1.94,launch:4.14,brake:16.7,grip:20,lock:.62,rack:10},
  van:{kind:'van',top:39,reverse:6.4,mass:2.39,launch:2.5,brake:11.8,grip:13,lock:.58,rack:8},
  truck:{kind:'truck',top:28,reverse:5.7,mass:4.96,launch:2.04,brake:9.8,grip:10.9,lock:.52,rack:7.4},
  motorcycle:{kind:'motorcycle',top:53,reverse:2.3,mass:.298,launch:12.3,brake:15.8,grip:19,lock:.47,rack:15},
  scooter:{kind:'scooter',top:7.15,reverse:1.67,mass:.113,launch:4.28,brake:8.45,grip:12,lock:.72,rack:22},
  forklift:{kind:'forklift',top:4.65,reverse:3.85,mass:3.42,launch:3.94,brake:7,grip:10,lock:.92,rack:9},
  speedboat:{kind:'speedboat',top:18.4,reverse:4.2,mass:1.34,launch:5.3,brake:5.1,rack:4.9},
  jetski:{kind:'jetski',top:20.8,reverse:3.7,mass:.391,launch:8.7,brake:6.6,rack:8.3},
  bus:{kind:'bus',top:23,reverse:4.7,mass:14,launch:2.15,brake:9,grip:9,rack:7},
  bike:{kind:'bike',top:6.4,reverse:2,mass:.098,launch:7,brake:10,grip:13,lock:.52,rack:21}
}
const roadster={...models.sport,launch:7.93}
// Clones used across the cities share the original geometry. Remember the
// authored drivetrain on that geometry without modifying the shared mesh.
const engines=new WeakMap()
export function drivetrain(m){
  if(m.tesla)return roadster
  if(m.kind&&models[m.kind])return models[m.kind]
  if(m.bus)return models.bus
  if(m.bike)return models.bike
  const tag=m.mesh?.userData.driveModel
  if(tag)for(const o of m.mesh.children)if(o.geometry&&!o.isInstancedMesh)engines.set(o.geometry,tag)
  const kind=tag||m.mesh?.children.map(o=>engines.get(o.geometry)).find(Boolean)
  return models[kind]||models.ev
}
export function startMotion(m){
  m.spec??=drivetrain(m)
  if(m.bus)Object.assign(m,{recoil:0,contactHold:0,pitchRate:0,rollRate:0})
  Object.assign(m,{airTime:0,rest:0,alt:0,up:0,rollSpeed:0,yawRate:0,spin:0,nose:0,spinout:null,jTurn:null,
    wallDrive:null,wheelSlip:0,
    slide:false,speed:0,vx:0,vz:0,steering:0,turn:0,slip:0,braking:false,brakeTime:0,
    spring:0,lift:0,roll:0,pitch:0,rate:0,bank:0,skid:0,load:0,brakeForce:0,
    driftSign:0,pedalHeld:false,lastSteer:0,brakeSlide:0,requested:0,shiftTime:0,ramp:0,hitYaw:0,skate:0,wallSlide:0,wallEase:0,contactTime:0,lastPeer:null,unsteady:0})
}
// A caught front corner kicks the car away from the façade. Slide on the
// road heading while the body rotates independently, then feed the remaining
// speed back to the tyres. The driver tests each proposed pose for contact.
export function startSpinout(m,side,street,{bend,depth,kickAngle,turns}){
  const {angle,speed}=m
  let across=4.25+min(1.4,max(0,speed-9)*.065),correction=bend
  if(street){
    const gap=side*((m.x-street.x)*sin(angle)+(m.z-street.z)*cos(angle))
    const delta=street.angle-angle-bend
    // Account for streets digitised in the opposite direction. Ignore
    // perpendicular cross streets or a road on the wrong side of the car.
    if(gap>2&&abs(sin(delta))<.15){
      across=max(3.9,min(6.3,gap-street.width*.23))
      correction+=Math.asin(sin(delta)*sign(cos(delta)))
    }
  }
  // Give an extra turn time to read on a phone. Keep the highest angular
  // rate below twelve radians per second even at the fast end of a band.
  const span=turns===1?1.58:turns===3?2.7:2.1-min(.15,max(0,speed-13)*.015)
  const kick=min(21,speed*.92)
  // A deep return needs more sideways travel before the nose can rotate.
  const clearance=depth+(turns===1?.64:.22)
  const release=max(1.12/kick,span*(1-(1-clearance/across)**(across/(kick*span))))
  m.spinout={angle,side,turns,correction,across,span,kick,kickAngle,release,carry:min(24,speed*.76),time:0}
  m.turn=m.steering=m.hitYaw=m.skate=m.wallSlide=m.slip=m.brakeSlide=0
  m.rate=-.36-kick*.036;m.bank=side*(.43+kick*.05)
  m.slide=m.braking=true;m.skid=1
}
export function spinoutStep(m,h){
  const f=m.spinout
  const {angle,side,correction,across,span,kick,carry}=f
  // Integrate the lateral kick exactly even when the physics step divides
  // at speed. Free the nose before either forward travel or yaw can grow.
  const spread=t=>across*(1-(1-t/span)**(kick*span/across))
  const before=spread(f.time)
  f.time=min(span,f.time+h)
  const drift=side*(spread(f.time)-before)/h
  const u=max(0,(f.time-f.release)/(span-f.release))
  const turn=u*u*(3-2*u)
  const road=angle+correction,forward=carry*min(1,u*9)*(1-.36*u)
  m.angle=angle+(correction-side*f.turns*2*Math.PI)*turn
  m.vx=cos(road)*forward-sin(f.kickAngle)*drift
  m.vz=-sin(road)*forward-cos(f.kickAngle)*drift
  m.speed=Math.hypot(m.vx,m.vz)
  m.skid=min(1,(1-u)*7)
  m.slide=m.braking=m.skid>.15
  m.rate+=h*(-m.pitch*65-m.rate*11)
  m.pitch+=m.rate*h
  m.bank+=h*((side*.053*m.skid-m.roll)*84-m.bank*12)
  m.roll+=m.bank*h
  if(f.time===span)m.spinout=null
}
export function pedal(m,input,h){
  const p=m.spec
  const condition=1-(m.wear?.power||0)
  input=clamp(input)
  const requested=input*(input<0?p.reverse:p.top)*condition
  const speed=abs(m.speed),fraction=min(1,speed/p.top)
  const car=!m.bike&&!m.forklift
  const reversing=input*m.speed<0,slowing=abs(requested)<speed
  const holding=!!m.tune&&m.pedalHeld
  const braking=reversing||(!car||holding&&input===0)&&slowing
  let diff=requested-m.speed
  let rate=p.launch*condition*(m.bike?1:(input<0?.74:1)*(1-.83*fraction**1.55))
  if(car){
    // Keep a low stick position useful for parking. Give a fresh pedal a
    // short torque ramp, retaining it through changes of steering hand.
    if(!input||input*m.requested<=0)m.shiftTime=0
    const forward=m.tune&&input>0&&m.speed<0
    if(reversing){
      // Brake to zero first. A forward command coming out of reverse
      // picks up drive on the next step, with the throttle already open.
      diff=-m.speed
      rate=p.brake*(holding?1:.35+.65*abs(input))
      if(forward)rate*=1.6
      m.shiftTime=forward?0:.24
    }else if(m.shiftTime>0){
      m.shiftTime=max(0,m.shiftTime-h)
      diff=0
    }else if(holding&&slowing){
      // Reduce speed progressively above centre. No brake lights or
      // brake-induced drift until the stick actually reaches neutral.
      rate=braking?p.brake:min(p.brake*.43,1.9+.66*abs(diff)+speed*.04)
    }else if(slowing){
      // Rolling resistance plus aerodynamic drag. Lifting a thumb or
      // relaxing to a lower setpoint never applies the service brakes.
      rate=1.38+speed*.04+.0008*speed**2+max(0,1-speed/3)
    }
    const backing=m.tune&&input<0
    m.ramp=forward?.64:!input||reversing||m.shiftTime?0:min(1,m.ramp+h/(backing?.32:.72))
    if(!braking&&!slowing)rate*=(.28+.72*m.ramp)*(.54+.46*Math.sqrt(abs(input)))
    if(m.tune&&!braking&&!slowing){
      // Keep parking and the first few centimetres of launch gentle.
      // Once the pedal is loaded, close the gap to a higher target sooner.
      if(backing)rate*=min(2.85,9/(p.launch*.74))
      else{
        rate*=(m.tesla?1.06:p.kind==='sport'?1.16:1.32)*(1+.36*(1-m.ramp))
        rate*=1+.125*m.ramp*min(1,max(0,(requested-3)/4))
      }
    }
  }else if(braking)rate=p.brake*(reversing?1.18:1)
  const acc=clamp(diff/(rate*h))*rate
  m.requested=requested
  m.brakeForce=braking?min(1,abs(diff)/2.5)*min(1,abs(m.speed)):0
  if(m.brakeForce>.1)m.brakeTime=.13
  else if(holding&&!braking)m.brakeTime=0
  else m.brakeTime=max(0,m.brakeTime-h)
  m.braking=m.brakeTime>0
  m.load+=((braking||slowing?0:abs(acc)/p.launch)-m.load)*(1-exp(-h*12))
  return acc
}
// Full lock at reversing speed breaks lateral grip. Keep the world
// velocity through the broadside part of the turn, then let the driven
// wheels pull along that direction as the nose comes round.
function reverseSlide(m,steer,power,h){
  if(!m.jTurn){
    if(m.speed> -5.2||power>0||abs(steer)<.72||m.skate||m.wallEase||
       abs(m.lastSteer)>=.72&&sign(steer)===sign(m.lastSteer))return false
    const side=sign(steer)
    const slip=Math.atan2(m.vx*sin(m.angle)+m.vz*cos(m.angle),-m.speed)
    m.jTurn={side,heading:m.angle+side*Math.PI+slip}
    m.shiftTime=m.brakeTime=m.brakeSlide=m.slip=0
    m.braking=false
  }
  const {side,heading}=m.jTurn
  const gap=side*(heading-m.angle)
  if(steer*side<-.32||gap>2.65&&abs(steer)<.3&&power<=0){
    m.jTurn=null
    m.skate=.18
    return false
  }
  const speed=Math.hypot(m.vx,m.vz)
  const rate=min(5.65,3+speed*.28)*(1-(m.wear?.steer||0))
  const desired=side*min(rate,gap*9)
  m.turn+=(desired-m.turn)*(1-exp(-h*17))
  m.angle+=side*min(gap,max(0,side*m.turn*h))
  m.lastSteer=steer
  m.steering+=(steer-m.steering)*(1-exp(-h*12))
  const drive=max(0,power)*(1-(m.wear?.power||0))
  const grip=max(0,cos(gap))
  const pull=drive*grip*m.spec.launch*h
  const drag=exp(-h*(.27+.13*grip))
  m.vx=m.vx*drag+cos(m.angle)*pull
  m.vz=m.vz*drag-sin(m.angle)*pull
  m.speed=m.vx*cos(m.angle)-m.vz*sin(m.angle)
  m.ramp=drive?.8:0
  m.requested=power*(power<0?m.spec.reverse:m.spec.top)
  m.skid=min(1,gap*2,abs(m.turn)*.47)
  m.slide=m.skid>.15
  m.bank+=h*((side*.085*m.skid-m.roll)*84-m.bank*12)
  m.roll+=m.bank*h
  if(gap<.035){
    m.jTurn=null
    m.turn=m.steering=m.skid=0
    m.slide=false
  }
  return true
}
export function chassis(m,steer,speedStick,h,roadGrip=1){
  if(m.tune&&!m.bike&&!m.forklift&&reverseSlide(m,steer,speedStick,h))return
  const a=m.angle,c=cos(a),s=sin(a),bike=m.bike,p=m.spec
  const grip=roadGrip*(1-(m.wear?.grip||0))
  const acc=pedal(m,speedStick,h)
  m.speed+=acc*h
  if(abs(m.speed)<1e-8)m.speed=0
  const v=m.speed,speed=abs(v)
  const t=m.tune
  // Latch once per wide sweep. Real fingers cross the threshold over
  // several frames. Sampling one frame's delta used to miss most drifts.
  if(t&&(abs(steer)<.36||sign(steer)!==m.driftSign))m.driftSign=0
  const turnIn=t?abs(steer)>=t.turnIn&&!m.driftSign:abs(steer)>.8 && abs(steer-m.steering)>.54 && abs(steer-m.lastSteer)>.045
  const brakeTurn=m.brakeForce>.45&&abs(steer)>(t?.turnIn??.56)&&m.speed>8
  if(!bike){
    if(t&&turnIn&&v>t.minSpeed){
      m.slip=t.hold
      m.driftSign=sign(steer)
    }else if(!t&&turnIn&&speed>max(12,p.grip*grip*.63))m.slip=.49
    if(brakeTurn)m.brakeSlide=.32
  }
  m.lastSteer=steer
  const neutral=abs(steer)<.06
  const centering=neutral||steer*m.steering<0
  m.steering+=(steer-m.steering)*(1-exp(-h*(centering?22:p.rack*(t?.rack??1))))
  const recovery=neutral?5:abs(steer)<.5?2.8:1
  m.slip=max(0,m.slip-h*recovery)
  m.brakeSlide=max(0,m.brakeSlide-h*recovery)
  const swing=min(1,max(m.slip/.27,m.brakeSlide/.2))
  const moto=m.kind==='motorcycle'
  const lock=p.lock/(bike&&!moto?1:1+speed*.046)
  const target=-v*tan(lock*m.steering)/(moto?1.49:bike?1.14:m.forklift?1.79:2.65)
  const limit=bike&&!moto?1.97:min(1.86,(p.grip*grip/max(1,speed)+.11)*(1+swing*(m.brakeSlide?.53:.23)))
  // Scale the whole rack to the available grip at speed. Clamping only
  // the result would give a small correction the same yaw as full lock.
  const fraction=abs(m.steering)
  const available=!t?(bike||m.forklift?limit:limit*fraction):
    min(2.16,limit*t.yaw*(1+swing*(t.slide-.23)))*
      min(1,fraction*(1.28+.32*fraction))
  const demand=sign(target)*min(abs(target),available)*(1-(m.wear?.steer||0))
  m.turn+=(demand-m.turn)*(1-exp(-h*(centering?24:15)))
  m.angle+=h*(m.turn+m.hitYaw)
  m.hitYaw*=exp(-h*4.4)
  // Rotate velocity into the new body frame and recover lateral grip. No
  // stored world heading: neutral always rolls out along the new heading.
  const lateral=m.vx*s+m.vz*c
  const decay=bike?38:centering?21:t?15-(12.4+min(1.45,speed*.045))*swing:17-(14+min(1.42,speed*.034))*swing
  const carry=(lateral+v*m.turn*h)*exp(-h*decay*grip)
  const cap= min(13,speed*(.16+(t?.slide??.30)*swing))
  const side=m.skate>0?lateral*exp(-h*(m.wallSlide>0?1.55:4)):clamp(carry/max(.001,cap))*cap
  m.skate=max(0,m.skate-h)
  m.wallSlide=max(0,m.wallSlide-h)
  m.wallEase=max(0,m.wallEase-h)
  const nc=cos(m.angle),ns=sin(m.angle)
  m.vx=v*nc+side*ns;m.vz=-v*ns+side*nc
  const slipAngle=abs(side)/max(6,speed)
  m.skid=bike?0:min(1,max(0,(slipAngle-.075)*3.65)*min(1,speed/10)+
    swing*abs(m.steering)*min(1,speed/24)*.22+
    (brakeTurn?.16:0)+max(0,m.brakeForce-.82)*min(1,speed/21)*.65)
  m.slide=m.skid>.15&&speed>4.5
  m.rate+=h*((-acc*.0037-m.pitch)*65-m.rate*11)
  m.pitch+=m.rate*h
  m.bank+=h*((clamp(v*m.turn/16)*(bike?-.43:.094)-m.roll)*84-m.bank*12)
  m.roll+=m.bank*h
}
