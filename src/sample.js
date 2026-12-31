// One local trial per opt-in. Keep the result on screen until dismissed.
// Only active rendered frames count. Closing a dialog cannot add a long frame.
export class FrameSample {
  reset() {
    this.times = []
    this.elapsed = 0
    this.last = null
    this.result = ''
    this.low = 101
    this.high = this.stalls = this.calls = this.faces = 0
    this.smallest = Infinity
    this.buffer = ''
  }
  add(now, canvas, scale, render) {
    if (this.result) return
    // No GPU readback. Only sample an explicitly opened local trial.
    // Keep the smallest observed buffer visible after adaptive scaling recovers.
    if (canvas && render) {
      const percent = Math.round(scale * 100)
      this.low = Math.min(this.low, percent)
      this.high = Math.max(this.high, percent)
      this.calls = Math.max(this.calls, render.calls)
      this.faces = Math.max(this.faces, render.triangles)
      const size = canvas.width * canvas.height
      if (size < this.smallest) {
        this.smallest = size
        this.buffer = canvas.width + '×' + canvas.height
      }
    }
    if (this.last !== null && now > this.last) {
      if (now - this.last >= 250) this.stalls++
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
  details() {
    if (!this.buffer) return ''
    const scale = this.low === this.high ? this.low : this.low + '–' + this.high
    return `\n≥250 ms · ${this.stalls}   Scale ${scale}%\nMin ${this.buffer} · ${this.calls} draws peak\n${Math.round(this.faces / 1000)}k triangles peak`
  }
  label() {
    return (this.result || `Local trial · ${Math.floor(this.elapsed / 1000)} / 20 s`) + this.details()
  }
}
