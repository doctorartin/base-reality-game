import { Driver, threshold, topSpeed } from './control.js'

// All distances are CSS pixels from touch-down. The local frame is fixed
// even while the follow camera turns, so an arc can be retraced exactly.
export const direct = Object.freeze({
  jitter: 2.5,
  axisDead: 3,
  peek: 11,
  reverse: 40,
  relax: 5,
  slope: 0.72,
  lead: 0.18,
  maxLead: 0.12,
})
const angleDelta = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
function vector(p) {
  const x = p.x - p.originX
  const down = p.y - p.originY
  const lateral = Math.sign(x) * Math.max(0, Math.abs(x) - direct.axisDead)
  const up = Math.max(0, -down)
  return { x, down, angle: Math.atan2(lateral, up), length: Math.hypot(x, up) }
}

// Driver owns right-touch gating, B2 steering and handoff.
// Direct replaces only the solo path.
export class DirectDriver extends Driver {
  forwardReach(p) {
    // Like V5, a second right drag after handoff starts at the equivalent
    // forward reach of the retained velocity, without old overtravel.
    if (p.direct?.holdView) return p.direct.splitY - p.y
    return p.originY - p.y
  }
  anchor(p, motion, returning = false) {
    const s = vector(p)
    p.direct = {
      axis: this.speed ? this.heading - s.angle : this.yaw,
      lastX: p.x,
      lastY: p.y,
      locked: false,
      recovering: false,
      // Never interpret a split-stick backpedal as a fresh solo pull.
      blocked: returning && s.down > direct.relax,
      holdView: returning,
      splitY: p.y,
    }
  }
  moveSolo(p) {
    const g = p.direct
    const { x, down, angle, length } = vector(p)
    const delta = Math.hypot(p.x - g.lastX, p.y - g.lastY)
    if (g.holdView && delta <= threshold) return
    const centered = Math.abs(x) <= direct.axisDead + direct.slope * Math.max(0, down)
    if (down <= direct.relax) {
      g.blocked = false
      if (g.locked || this.rear) {
        g.locked = this.rear = false
        g.recovering = true
        this.target = this.heading
        g.lastX = p.x
        g.lastY = p.y
        if (length <= direct.peek) return
      }
    }
    if (!g.blocked && centered && down >= direct.peek) {
      if (g.locked) return
      g.lastX = p.x
      g.lastY = p.y
      if (down >= direct.reverse) {
        // A fast pull may cross both thresholds in a single sample.
        if (!this.speed) {
          this.heading = g.axis
          this.speed = topSpeed
        }
        this.heading += Math.PI
        g.axis += Math.PI
        g.locked = true
        g.holdView = false
        this.rear = false
        this.target = this.heading
      } else if (this.speed) {
        this.rear = true
        g.holdView = false
        this.target = this.heading + Math.PI
      } else g.recovering = true
      return
    }
    if (g.locked || this.rear || g.blocked || delta < direct.jitter) return
    // Carry the current velocity across the neutral zone. Sampling a pull
    // slowly must not introduce a pause or drain speed before the peek.
    if (down > 0 && Math.abs(x) <= down + threshold) return
    if (length <= threshold || (!this.speed && g.recovering && length <= direct.peek)) return
    const speed = topSpeed * clamp((length - threshold) / 30, 0, 1)
    // When easing out of a pull, the short return path is not a new walk.
    // Wait for the previous throttle radius or a distinct sideways steer.
    if (g.recovering && speed < this.speed && Math.abs(x) <= threshold + 1) return
    const across = Math.abs(p.x - g.lastX)
    const drop = p.y - g.lastY
    const inward =
      Math.abs(x) <= direct.axisDead || (Math.abs(x) < Math.abs(g.lastX - p.originX) && across <= 1.35 * drop)
    if (
      this.speed &&
      drop > 0 &&
      (inward || across <= direct.axisDead + drop * direct.slope) &&
      Math.abs(x) <= threshold + Math.max(0, -down) * direct.slope
    )
      return
    g.recovering = false
    g.lastX = p.x
    g.lastY = p.y
    g.holdView = false
    this.speed = speed
    this.heading = g.axis + angle
    this.target = this.heading
  }
  updateSolo() {
    const g = this.left?.direct
    if (!g || g.holdView || this.rear || g.locked || !this.speed) return
    const turn = angleDelta(this.heading - this.face)
    this.target = this.heading + clamp(turn * direct.lead, -direct.maxLead, direct.maxLead)
  }
}
