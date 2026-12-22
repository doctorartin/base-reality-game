// Shared allowlist. Only nonzero aggregate deltas leave the page.
export const build = 'malmo-rc1'
export const devices = ['mobile', 'desktop', 's23_test', 'emulation', 'qa']
export const milestones = [
  'preview_started',
  'scene_ready',
  'startup_failed_webgl',
  'startup_failed_scene',
  'first_movement',
  'junction_reached',
  'cross_out',
  'cross_back',
  'seam_reset',
  'first_hug',
  'first_punch',
  'chase_started',
  'chase_resolved',
  'chase_reset',
  'door_approached',
  'room_entered',
  'atlas_opened',
  'selection_accepted',
  'selection_rejected',
  'export_prepared',
  'export_triggered',
  'export_failed',
]
export const timings = ['first_movement', 'junction_reached', 'cross_out', 'cross_back']
export const counts = [
  'reject_overlap',
  'reject_size',
  'reject_small',
  'reject_geometry',
  ...['hug', 'punch'].flatMap((k) =>
    ['attempt', 'success', 'blocked_busy', 'blocked_no_target', 'blocked_unavailable', 'blocked_chase'].map(
      (s) => k + '_' + s,
    ),
  ),
]
export const metrics = [
  ...milestones,
  ...counts,
  ...timings.map((k) => k + '_seconds'),
  'perf_runs',
  'frames',
  'frames_25ms',
  'p50_ms',
  'p95_ms',
]
export function validateBatch(body) {
  if (
    !body ||
    Object.keys(body).sort().join() !== 'batch,build,device,values' ||
    body.build !== build ||
    !devices.includes(body.device) ||
    typeof body.batch !== 'string' ||
    !/^([a-f0-9]{24})-[0-9]{1,4}$/.test(body.batch) ||
    !body.values ||
    typeof body.values !== 'object' ||
    Array.isArray(body.values)
  )
    return false
  const pairs = Object.entries(body.values)
  return (
    pairs.length > 0 &&
    pairs.length <= metrics.length &&
    pairs.every(([k, v]) => {
      const max =
        milestones.includes(k) || k === 'perf_runs'
          ? 1
          : counts.includes(k)
            ? 32
            : k.startsWith('frames')
              ? 4096
              : k.endsWith('_ms')
                ? 5000
                : 3600
      return metrics.includes(k) && Number.isInteger(v) && v > 0 && v <= max
    })
  )
}
export class Visit {
  constructor(enabled = true) {
    this.enabled = enabled
    this.values = {}
    this.pending = {}
    this.clock = 0
    this.frames = []
    this.side = 1
    this.chasing = false
  }
  add(k, n = 1) {
    if (!this.enabled || !metrics.includes(k) || !n) return
    const v = this.values[k] || 0
    if (v && (!counts.includes(k) || v >= 32)) return
    this.values[k] = v + n
    this.pending[k] = (this.pending[k] || 0) + n
    if (timings.includes(k))
      this.add(k + '_seconds', Math.min(3600, Math.max(1, Math.round(this.clock / 1000))))
  }
  drain() {
    const values = this.pending
    this.pending = {}
    return values
  }
  off() {
    this.enabled = false
    this.pending = {}
    this.frames = []
  }
  frame(ms) {
    if (!this.enabled || ms <= 0 || !Number.isFinite(ms)) return
    this.clock += ms
    if (this.values.perf_runs || this.clock < 5000) return
    this.frames.push(Math.min(5000, ms))
    if (this.frames.length < 120 || (this.clock < 25000 && this.frames.length < 4096)) return
    const a = this.frames.sort((x, y) => x - y)
    this.add('perf_runs')
    this.add('frames', a.length)
    this.add('frames_25ms', a.filter((v) => v <= 25).length)
    for (const n of [50, 95])
      this.add('p' + n + '_ms', Math.max(1, Math.round(a[Math.ceil((a.length * n) / 100) - 1])))
    this.frames = []
  }
  restart() {
    if (!this.enabled) return
    if (this.inZone) this.add('seam_reset')
    if (this.chasing) this.add('chase_reset')
    this.chasing = false
    this.side = 1
    this.inZone = false
    this.port = 0
  }
  // Only a real segment through the shared interval arms a transition.
  step(x, z, u, v) {
    if (!this.enabled) return
    const a = x + 53.5,
      b = u + 53.5
    this.inZone = Math.abs(b) <= 6 && v >= -2.250215323300486 && v <= 36.9
    if (u === x && v === z) return
    this.add('first_movement')
    if (this.inZone) this.add('junction_reached')
    if ((a >= 0 && b < 0) || (a < 0 && b >= 0)) {
      const y = z - (a * (v - z)) / (b - a)
      this.port = y >= -2.250215323300486 && y <= 36.9 ? Math.sign(b) : 0
    }
    if (Math.abs(b) < 1.2) return
    const next = Math.sign(b)
    if (this.port === next && next !== this.side) {
      this.add('junction_reached')
      this.add(next < 0 ? 'cross_out' : 'cross_back')
    }
    this.side = next
    this.port = 0
  }
  action(hug, reason = '') {
    if (!this.enabled) return
    const k = hug ? 'hug' : 'punch'
    this.add(k + '_attempt')
    this.add(k + '_' + (reason ? 'blocked_' + reason : 'success'))
    if (!reason && !this.values.first_hug && !this.values.first_punch) this.add('first_' + k)
  }
  chase(active) {
    if (!this.enabled || active === this.chasing) return
    this.chasing = active
    this.add(active ? 'chase_started' : 'chase_resolved')
  }
  selection(error) {
    this.add(error ? 'selection_rejected' : 'selection_accepted')
    if (error)
      this.add(
        'reject_' +
          (error.includes('overlap') || error.includes('Overlap')
            ? 'overlap'
            : error.startsWith('Too large')
              ? 'size'
              : error.startsWith('Minimum')
                ? 'small'
                : 'geometry'),
      )
  }
}
export function report(data) {
  const v = (k) => data[k] || 0
  const rows = []
  const ratio = (name, n, d) => rows.push([name, v(n), v(d), d])
  ratio('Scene ready', 'scene_ready', 'preview_started')
  ratio('Moved', 'first_movement', 'scene_ready')
  ratio('Reached junction', 'junction_reached', 'first_movement')
  ratio('Crossed out', 'cross_out', 'junction_reached')
  ratio('Crossed back', 'cross_back', 'cross_out')
  ratio('Reset near seam', 'seam_reset', 'junction_reached')
  ratio('Door reached', 'door_approached', 'scene_ready')
  ratio('Room entered', 'room_entered', 'door_approached')
  ratio('Map opened', 'atlas_opened', 'scene_ready')
  ratio('Draft rejected', 'selection_rejected', 'atlas_opened')
  ratio('Draft accepted', 'selection_accepted', 'atlas_opened')
  ratio('ZIP prepared', 'export_prepared', 'selection_accepted')
  ratio('ZIP triggered', 'export_triggered', 'export_prepared')
  ratio('ZIP error', 'export_failed', 'selection_accepted')
  for (const k of ['hug', 'punch'])
    ratio(k === 'hug' ? 'Hugs started' : 'Punches started', k + '_success', k + '_attempt')
  ratio('Frames ≤25 ms', 'frames_25ms', 'frames')
  return rows
}
export function csv(groups) {
  const lines = ['build,device,metric,total,denominator,base,definition']
  for (const { build, device, values } of groups) {
    for (const k of metrics) {
      const base = k.endsWith('_seconds') ? k.slice(0, -8) : k.endsWith('_ms') ? 'perf_runs' : ''
      const unit = base
        ? 'sum per qualifying run'
        : counts.includes(k)
          ? 'attempts capped at 32 per reason'
          : k.startsWith('frames')
            ? 'sampled frames'
            : 'page runs'
      lines.push([build, device, k, values[k] || 0, base, base ? values[base] || 0 : '', unit].join(','))
    }
    for (const [name, n, d, base] of report(values))
      lines.push([build, device, name, n, base, d, 'funnel'].join(','))
  }
  return lines.join('\r\n') + '\r\n'
}
