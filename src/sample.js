// One local trial per opt-in. Keep the result on screen until dismissed.
// Only active rendered frames count. Closing a dialog cannot add a long frame.
export class FrameSample {
  reset() {
    this.times = []
    this.elapsed = 0
    this.last = null
    this.result = ''
  }
  add(now) {
    if (this.result) return
    if (this.last !== null && now > this.last) {
      this.times.push(now - this.last)
      this.elapsed += now - this.last
    }
    this.last = now
    if (this.elapsed >= 20000) {
      const sorted = this.times.sort((a, b) => a - b)
      const pct = (q) => sorted[Math.ceil(q * sorted.length) - 1].toFixed(1)
      const fps = ((sorted.length * 1000) / this.elapsed).toFixed(1)
      this.result = `Local 20s · ${fps} FPS\np50 ${pct(0.5)} · p95 ${pct(0.95)} · p99 ${pct(0.99)} ms`
    }
  }
  label() {
    return this.result || `Local trial · ${Math.floor(this.elapsed / 1000)} / 20 s`
  }
}
