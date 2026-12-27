import { dist } from './motion.js'
// A street silhouette has no animated body to intersect. On a roof,
// promote only the visible distant figures framed by the chase camera.
// During a pinch we prewarm the full horizontal radius so the first frame
// after a quick pan uses the same actors as the next one.
export function sightActors(people,player,range,frame=null){
  for(const p of people){
    if(p.g.visible||p.action==='fall'||dist(player,p)>=range)continue
    if(frame){
      if(!p.distant?.visible||p.action==='down')continue
      const v=frame.point.set(p.x,(p.level||0)+.92,p.z).project(frame.camera)
      if(v.z< -1||v.z>1||Math.abs(v.x)>1.12||Math.abs(v.y)>1.12)continue
    }
    p.g.visible=true
    if(p.distant)p.distant.visible=false
  }
}
export function stairs(x, z) {
  if (Math.abs(x) > 4.45 || z < 0.55 || z > 5.35) return 0
  return Math.min(6, 1 + Math.floor((5.35 - z) / 0.36)) * 0.155
}
// Slow admission, faster retirement. A missed frame cannot toggle a person.
export class Budget {
  average = 0
  pressure = 0
  time = 0
  sample(seconds) {
    if (seconds <= 0 || seconds > 1) return
    this.average += (seconds * 1000 - this.average) * (this.average ? 1 - Math.exp(-seconds / 2) : 1)
    const trend = this.average > 28 ? 1 : this.average < 22 ? -1 : 0
    this.time =
      trend === 0 ? 0 : Math.sign(this.time) === trend ? this.time + seconds * trend : seconds * trend
    if (this.time >= 2 || this.time <= -5) {
      this.pressure = Math.max(0, Math.min(3, this.pressure + trend))
      this.time = 0
    }
  }
}
// Near bodies keep their motion and detail ahead of crowd count. Limit
// optional full rigs, with hysteresis for ties and a protected touch range.
const candidates=[]
export function density(people, player, yaw, pressure) {
  candidates.length=0
  const limitHi=[6,5,4,3][pressure],range=[11.5,9.5,8,6.6][pressure]
  const sight={x:Math.sin(yaw),z:Math.cos(yaw)}
  for (const p of people) {
    const d = dist(player, p)
    p.level = p.streetFloor ? p.streetFloor() : stairs(p.x, p.z)
    if(!p.streetFloor)p.shoeFloor=Math.abs(p.x)<5&&p.z>=0&&p.z<6?stairs:null
    const seen = (player.x-p.x)*sight.x+(player.z-p.z)*sight.z>-.3*d
    const down = p.action === 'fall' && p.t > 1.3
    const threshold=down?[40,20,16,12][pressure]:[51,36,23,15][pressure]
    // Extra walkers use their one-draw silhouettes beyond the immediate
    // street, and cannot displace an existing active interaction.
    const extra=p.additional?[20,18,16,14][pressure]:threshold
    const limit = seen ? Math.min(threshold,extra) : Math.min(threshold, 12)
    const active=p.bump>0||p.angry||(p.action&&!down)||p.ragdoll&&(!p.ragdoll.settled||p.ragdoll.kind==='bump')
    // A roomy padded cone prewarms the rig before a pan. Retire it
    // off-axis, or at long range where the matched silhouette takes over.
    const hold=p.warm && seen && d<(p.additional?extra+2:36)
    p.g.visible = !!active || !!hold || d < limit + (p.g.visible ? 2 : 0)
    if(p.distant){
      p.warm=p.g.visible
      p.distant.visible=!p.g.visible && !down && (!p.additional||d<150)
      if(p.distant.visible){
        p.distant.position.set(p.x,p.level,p.z)
        p.distant.rotation.y=p.angle
      }
    }
    if(!p.g.visible)continue
    p.lodScore=d*(p.far?1:.86)+(!seen?2:0)
    p.lodDistance=d
    p.lodRequired=d<3.51||active&&d<8.5
    if(p.lodRequired||d<Math.max(range+1,11.6))candidates.push(p)
    else p.detail?.(true,d<23?'portrait':false)
  }
  candidates.sort((a,b)=>a.lodScore-b.lodScore)
  let used=0
  for(const p of candidates){
    const high=p.lodRequired||used<limitHi&&p.lodScore<(used<2?Math.max(range,10.6):range)
    if(high)used++
    p.detail?.(!high,!high&&(p.lodDistance<(pressure>=2?4.7:6.25)||'portrait'))
  }
}
