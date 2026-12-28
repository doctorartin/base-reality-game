import { Driver, split, threshold, topSpeed } from './control.js'

const wrap = a => Math.atan2(Math.sin(a),Math.cos(a))
const reorient = Math.PI/10

export class DirectDriver extends Driver {
  moveStick(p) {
    const x=p.x-p.originX, up=p.originY-p.y
    const length=Math.hypot(x,up)
    if(length<=threshold){
      p.stick=null
      this.speed=0
      this.target=this.yaw
      return
    }

    // One radial gate for all directions, including a direct crossover
    // from forward to reverse without a sampled frame at the centre.
    const angle=Math.atan2(x,up)
    const s=p.stick??={axis:this.yaw,reference:angle}
    // The automatic camera mustn't steer the player back into a loop.
    // Keep its world course through radius changes and small corrections.
    // A deliberate turn or a fresh push uses the view the player now sees.
    if(!this.speed||Math.abs(wrap(angle-s.reference))>=reorient){
      s.axis=this.yaw
      s.reference=angle
      if(up<0)this.delay=split.grace
    }
    s.angle=angle
    this.speed=topSpeed*Math.min(1,(length-threshold)/30)
    this.heading=s.axis+angle
  }
  updateSolo(dt) {
    if(!this.speed)return
    if(this.delay>0){
      this.delay=Math.max(0,this.delay-dt)
      this.target=this.yaw
      return
    }
    this.manual=false
    this.target=this.heading
    const turn=wrap(this.target-this.yaw)*(1-Math.exp(-dt*8))
    this.yaw+=Math.max(-5*dt,Math.min(5*dt,turn))
  }
}
