// Local +X is forward. The stick requests a speed, independent of how long it is held.
const {abs,min,max,sin,cos,tan,sign}=Math
export const clamp=v=>max(-1,min(1,v))
export function startMotion(m){
  if(m.bus)Object.assign(m,{recoil:0,contactHold:0,pitchRate:0,rollRate:0})
  Object.assign(m,{airTime:0,rest:0,alt:0,up:0,rollSpeed:0,yawRate:0,spin:0,nose:0,slide:false,speed:0,vx:0,vz:0,steering:0,turn:0,slip:0,braking:false,brakeTime:0,spring:0,lift:0,roll:0,pitch:0,rate:0,bank:0})
}
export function pedal(m,input,h){
  const bike=m.bike
  const cap=bike?(input<0?2:6.4):(input<0?7:18)
  // Trim just the last part of the speed range in tight turns.
  const requested=clamp(input)*cap*(bike||input<0?1:1-.22*m.steering**2)
  const braking=m.speed*(requested-m.speed)<0
  const rate=braking?(bike?10:input===0?17:25):(bike?7:input<0?13:20)
  if(braking && abs(requested-m.speed)>.25)m.brakeTime=.14
  else m.brakeTime=max(0,m.brakeTime-h)
  m.braking=m.brakeTime>0
  return clamp((requested-m.speed)/(rate*h))*rate
}
export function chassis(m,steer,speedStick,h,grip){
  const a=m.angle,c=cos(a),s=sin(a),bike=m.bike
  if(!bike&&abs(m.speed)>9&&abs(steer)>.64&&abs(m.steering-steer)>.62)m.slip=.32
  m.slip=max(0,m.slip-h)
  if(steer*m.steering<0){m.steering=0;m.turn=0}
  m.steering+=(steer-m.steering)*(1-Math.exp(-h*21))
  const acc=pedal(m,speedStick,h)
  const v=m.speed+=acc*h,speed=abs(v)
  const lock=bike?.52:.72/(1+speed*.044)
  const target=-v*tan(lock*m.steering)/(bike?1.14:2.65)
  const limit=bike?1.97:1.94
  m.turn+=(clamp(target/limit)*limit-m.turn)*(1-Math.exp(-h*23))
  m.angle+=h*m.turn
  // Slip is lateral only. Drop opposing momentum immediately on countersteer.
  const lateral=m.vx*s+m.vz*c
  const nc=cos(m.angle),ns=sin(m.angle)
  const carry=((lateral*m.steering>0?0:lateral)+v*m.turn*h)*Math.exp(-h*(bike?38:m.slip?6.5:26)*grip)
  const side=clamp(carry/2.5)*min(2.5,speed*.19)
  m.vx=v*nc+side*ns
  m.vz=-v*ns+side*nc
  m.slide=!bike&&m.slip>0&&abs(side)>1.02
  m.rate+=h*((-acc*.004-m.pitch)*65-m.rate*11)
  m.pitch+=m.rate*h
  m.bank+=h*((clamp(v*m.turn/13)*(bike?-.43:.094)-m.roll)*84-m.bank*12)
  m.roll+=m.bank*h
}
