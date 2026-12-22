import { dist } from './motion.js'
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
export function density(people, player, yaw, pressure) {
  for (const p of people) {
    const d = dist(player, p)
    p.level = p.streetFloor ? p.streetFloor() : stairs(p.x, p.z)
    const seen = (player.x - p.x) * Math.sin(yaw) + (player.z - p.z) * Math.cos(yaw) > -0.3 * d
    const down = p.action === 'fall' && p.t > 1.3
    const threshold = down ? [40, 13, 6, 3][pressure] : [80, 44, 26, 15][pressure]
    // Extra walkers use their one-draw silhouettes beyond the immediate
    // street, and cannot displace an existing active interaction.
    const extra=p.additional?[20,18,16,14][pressure]:threshold
    const limit = seen ? Math.min(threshold,extra) : Math.min(threshold, 12)
    const active = p.bump>0 || p.angry || (p.action && !down)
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
    // Keep neighbours detailed as the frame budget contracts. Distant
    // walkers drop their fine face and garment meshes before disappearing.
    const detailRange=[15,12,9,6][pressure]
    if (p.g.visible) p.detail?.(!active && d > detailRange*(p.far?.8:1))
  }
}
