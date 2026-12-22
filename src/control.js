// Camera Lab V8 50213e3392d8764a95c81e7072434900daa241a3.
// Only B2 steering and Direct solo input. Malmö owns speed, collisions and position.
const clamp = (v, l, h) => Math.max(l, Math.min(v, h))
const ramp = (v, l, h) => clamp((v - l) / (h - l), 0, 1)
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export const topSpeed = 6.5
export const threshold = 5
const distanceFor = (speed) => (speed ? threshold + (30 * speed) / topSpeed : 0)
// The gate is radial, measured from touch-down, not cumulative travel.
export const split = Object.freeze({ drag: 9, adjust: 10, yaw: 0.022, pitch: 0.005, follow: 14 })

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
    this.rear = false
  }
  // Start with a virtual forward push at the current speed. Keep overtravel
  // so a held thumb can still find the original neutral point.
  startStick(p) {
    const reach = distanceFor(this.speed)
    const forward = this.speed === topSpeed ? Math.max(reach, this.forwardReach(p)) : reach
    p.stick = { x: p.x, y: p.y + forward, startX: p.x, startY: p.y, angle: 0 }
    this.right.classic = false
  }
  moveStick(p) {
    const stick = p.stick
    if (!this.right.classic && !stick.adjusted) {
      if (Math.hypot(p.x - stick.startX, p.y - stick.startY) < split.adjust) return
      stick.adjusted = true
      this.right.classic = true
    }
    const dx = p.x - stick.x,
      up = stick.y - p.y
    const moving = this.speed > 0
    const length = Math.hypot(dx, up)
    this.speed = topSpeed * ramp(length - threshold, 0, 30)
    if (this.right.classic && this.speed) {
      stick.angle = Math.atan2(dx, up)
      if (!moving) this.heading = this.yaw + stick.angle
    }
  }
  press(id, x, y, width, time = performance.now()) {
    const p = { id, x, y, time, originX: x, originY: y }
    if (x < width / 2) {
      if (this.left) return false
      this.left = p
      this.rear = false
      if (this.right) this.startStick(p)
      else this.anchor(p)
    } else {
      if (this.pending || this.right) return false
      this.pending = p
    }
    return true
  }
  release(id, time = performance.now()) {
    if (this.pending?.id === id) {
      this.pending = null
    } else if (this.left?.id === id) {
      if (this.rear) this.target = this.heading
      this.left = null
      this.speed = 0
      this.rear = false
      if (this.right) this.right.classic = false
    } else if (this.right?.id === id) {
      this.right = null
      this.target = this.yaw
      if (this.left) {
        this.left.time = time
        delete this.left.stick
        this.anchor(this.left, undefined, true)
      }
    }
  }
  move(id, x, y, time = performance.now(), packet) {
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
      r.classic = false
      this.rear = false
      if (this.left) this.startStick(this.left)
    }
    if (this.right?.id === id) {
      const r = this.right
      // Preserve fast sweeps while making small corrections at high zoom possible.
      const gain=this.precision==null?1:this.precision*Math.min(1,.14+.058*Math.hypot(x-r.x,y-r.y))
      this.yaw += (x - r.x) * split.yaw * this.sensitivity * gain
      this.pitch = clamp(this.pitch + (r.y - y) * split.pitch * gain, this.scoped?.074-Math.PI/2:-.55,this.scoped?.074+Math.PI/2:.31)
      this.target = this.yaw
      r.x = x
      r.y = y
      return
    }
    const p = this.left
    if (!p || id !== p.id) return
    p.x = x
    p.y = y
    p.time = time
    if (this.right) this.moveStick(p)
    else this.moveSolo(p, packet)
  }
  tick(dt) {
    if (!this.right) {
      this.updateSolo(dt)
      const delta = wrap(this.target - this.yaw)
      this.yaw += clamp(delta * (1 - Math.exp(-dt * 14)), -9 * dt, 9 * dt)
    } else if (this.right.classic && this.speed) {
      const delta = wrap(this.yaw + this.left.stick.angle - this.heading)
      this.heading += delta * (1 - Math.exp(-dt * split.follow))
    }
    if (this.speed) {
      this.face += wrap(this.heading - this.face) * (1 - Math.exp(-dt * 17))
    }
  }
}
