// The camera owns right-touch gating and manual orbit. DirectDriver maps
// the walking stick to a heading and takes over when the camera is free.
const clamp = (v, l, h) => Math.max(l, Math.min(v, h))
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export const topSpeed = 6.5
export const threshold = 5
// The gate is radial, measured from touch-down, not cumulative travel.
export const split = Object.freeze({ drag: 9, yaw: 0.022, pitch: 0.005, grace: 1.5 })

export class Driver {
  constructor() {
    this.yaw = this.target = this.pitch = this.heading = this.face = this.speed = 0
    this.sensitivity = 1
    this.stop()
  }
  stop() {
    this.left = this.right = this.pending = null
    this.speed = 0
    this.target = this.yaw
    this.manual = false
    this.delay = 0
  }
  // Manual orbit continuously changes the frame of the movement stick,
  // even when the left finger hasn't delivered a new pointer event.
  takeView() {
    this.manual = true
    this.delay = split.grace
    this.target = this.yaw
    const s = this.left?.stick
    if (s) {
      s.axis = this.yaw
      s.reference = s.angle
      this.heading = s.axis + s.angle
    }
  }
  press(id, x, y, width, time = performance.now()) {
    const p = { id, x, y, time, originX: x, originY: y }
    if (x < width / 2) {
      if (this.left) return false
      this.left = p
    } else {
      if (this.pending || this.right) return false
      this.pending = p
      this.takeView()
    }
    return true
  }
  release(id) {
    if (this.pending?.id === id || this.right?.id === id) {
      this.takeView()
      this.pending = this.right = null
    } else if (this.left?.id === id) {
      this.left = null
      this.speed = 0
      this.target = this.yaw
    }
  }
  move(id, x, y, time = performance.now()) {
    if (this.pending?.id === id) {
      const r = this.pending
      const dx = x - r.x,
        dy = y - r.y,
        distance = Math.hypot(dx, dy)
      if (distance <= split.drag) return
      // Consume the dead zone. Only the excess moves the camera, including
      // when Chrome delivers the first drag in one large event.
      r.x += (dx * split.drag) / distance
      r.y += (dy * split.drag) / distance
      this.pending = null
      this.right = r
    }
    if (this.right?.id === id) {
      const r = this.right
      // Preserve fast sweeps while making small corrections at high zoom possible.
      const gain=this.precision==null?1:this.precision*Math.min(1,.14+.058*Math.hypot(x-r.x,y-r.y))
      // In a run one full finger sweep must cover the same arc whether
      // it arrives as 1 or 48 events. Keep precise pitch and scoped aim.
      const orbit = this.left?.stick && this.speed && !this.scoped && !this.inspecting
      this.yaw += (x - r.x) * split.yaw * this.sensitivity * (orbit ? 1 : gain)
      this.pitch = clamp(this.pitch + (r.y - y) * split.pitch * gain, this.scoped?.074-Math.PI/2:-.55,this.scoped?.074+Math.PI/2:(this.lookCeiling??.31))
      this.takeView()
      r.x = x
      r.y = y
      return
    }
    const p = this.left
    if (!p || id !== p.id) return
    p.x = x
    p.y = y
    p.time = time
    this.moveStick(p)
  }
  tick(dt, pinching = false) {
    // A stationary right contact owns the view even inside the tap gate.
    if (this.pending || this.right) this.takeView()
    else if (!this.left) {
      this.manual = false
      this.delay = 0
    } else if (pinching || this.scoped || this.inspecting) {
      this.target = this.yaw
      this.delay = split.grace
    } else this.updateSolo(dt)
    if (this.speed) {
      this.face += wrap(this.heading - this.face) * (1 - Math.exp(-dt * 17))
    }
  }
}
