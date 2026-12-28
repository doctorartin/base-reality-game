// Real canvas handlers, synthetic pointer packets and a deterministic frame clock.
import assert from 'node:assert/strict'
import {controls} from '../src/controls.js'
import {tuneFor} from '../src/drive-feel.js'

let now = 0
Object.assign(globalThis, {innerWidth:400, innerHeight:800, performance:{now:()=>now}})
const observed = []
function rig(options = {}) {
  const events = [], order = [], listeners = {}
  const state = {enabled:true, paused:false, drive:false, direct:true,
    menu:{target:{name:'private character'}, primary:{id:'hug'}}, ...options}
  const trace = (kind, fields) => {
    observed.push({kind, fields})
    order.push(kind)
    events.push({kind, at:now, ...fields})
  }
  trace.enabled = () => state.enabled
  const canvas = {setPointerCapture(){}, ownerDocument:{addEventListener(key, fn){listeners[key] = fn}}}
  const car = {tune:tuneFor('sport')}
  let scale = 0
  function zoom(delta, skill = 'zoom') {
    const before = scale
    scale = Math.max(0, Math.min(1, scale + delta))
    return [skill, scale - before]
  }
  const input = controls(canvas, {
    paused:()=>state.paused, driving:()=>state.drive, offer:()=>state.menu,
    aim(p){if (p) p.direct = state.direct}, look(){}, zoom, magnify:d=>zoom(d, 'aim'),
    act(op){order.push(op.id)}, exit(){order.push('exit')},
    trace:Object.hasOwn(options, 'trace') ? options.trace : trace
  })
  function pointer(type, id, x, y, elapsed = 10, input = 'touch') {
    const e = {target:canvas, pointerId:id, clientX:x, clientY:y, timeStamp:now+=elapsed,
      pointerType:input, button:0, pressure:.567, text:'private text'}
    if (type === 'down') listeners.pointerdown(e)
    if (type === 'lost') canvas.onlostpointercapture(e)
    else canvas['onpointer'+type](e)
  }
  return {events, order, state, listeners, pointer, input, only:kind=>events.filter(e=>e.kind === kind),
    frame:()=>input.motion(1/120, state.drive, state.drive ? car : null)}
}

{
  const {pointer, order, only, state, listeners, input} = rig()
  state.menu.alternate = {id:'punch'}
  for (const id of [8764, 9217]) {
    pointer('down', id, 300, 240)
    pointer('move', id, 301, 241)
    pointer('up', id, 302, 242, 30)
    pointer('lost', id, 0, 0)
  }
  assert.deepEqual(order, ['press','release','tap','press','release','tap','punch'])
  assert.deepEqual(only('tap').map(e=>[e.repeat,e.direct,e.x,e.y,e.ms]), [[1,1,750,300,40],[2,1,750,300,40]])
  assert.equal(only('release')[0].x, 755)
  const before = order.length
  listeners.pointerdown({target:{value:'private text'}})
  assert(input.button(state.menu, false))
  assert.deepEqual(order.slice(before), ['hug'])
  state.paused = true
  pointer('down', 1, 120, 650)
  pointer('up', 1, 120, 650)
  state.paused = false
  pointer('move', 3, 10, 20, 10, 'mouse')
  assert.equal(order.length, before+1)
  state.direct = false
  delete state.menu.alternate
  for (const kind of ['mouse','pen']) {
    pointer('down', 3, 60, 200, 10, kind)
    pointer('up', 3, 60, 200, 10, kind)
  }
  assert.deepEqual(only('tap').slice(-2).map(e=>[e.input,e.side,e.direct]), [['mouse','mouse',0],['pen','left',0]])
  pointer('down', 1, 110, 340)
  state.menu = null
  pointer('up', 1, 110, 340)
  assert.deepEqual(order.slice(-2), ['press','release'])
}
console.log('PASS tap coordinates, recognition before action, repeat, changed target, pause, hover and UI exclusion')

{
  const {pointer, input, order, only} = rig()
  pointer('down', 1, 70, 650)
  pointer('move', 1, 70, 600)
  input.motion(.02, true) // The on-foot map shares the raw driving axes.
  pointer('down', 2, 310, 650)
  pointer('move', 2, -10, 840)
  pointer('move', 1, 420, -10, 200)
  pointer('lost', 2, 0, 0)
  pointer('cancel', 2, 0, 0)
  pointer('up', 1, 420, -10, 90000000)
  assert.deepEqual(order, ['press','drag','press','drag','drag','cancel','release'])
  assert.deepEqual(only('drag').map(e=>[e.side,e.x,e.y,e.count,e.dual]),
    [['left',175,750,1,0],['right',0,1000,2,1],['left',1000,0,2,1]])
  assert.equal(only('cancel')[0].y, 1000)
  assert.equal(only('release')[0].ms, 86400000)
  assert.equal(only('release')[0].dual, 0)
  pointer('down', 3, 300, 500)
  input.reset()
  pointer('up', 3, 300, 500)
  assert.deepEqual(order.slice(-2), ['press','cancel'])
}
console.log('PASS paired walking, centre crossover, map exclusion, bounds, capture loss and reset')

{
  const {pointer, frame, only, order} = rig({drive:true})
  pointer('down', 1, 80, 650)
  pointer('move', 1, 80, 590)
  frame()
  for (const id of [2,3]) {
    pointer('down', id, 280, 540, 90)
    pointer('up', id, 280, 540, 40)
  }
  assert.deepEqual(only('tap').map(e=>[e.repeat,e.side,e.dual,e.direct]), [[1,'right',1,0],[2,'right',1,0]])
  assert.deepEqual(order.slice(-3), ['release','tap','exit'])
}
{
  const {pointer, frame, events, only} = rig({drive:true})
  pointer('down', 1, 80, 650)
  frame()
  assert.equal(only('sticks').length, 0)
  pointer('move', 1, 124, 590)
  assert.deepEqual(frame(), [1,1])
  pointer('down', 2, 310, 600)
  pointer('move', 2, 266, 600)
  assert.deepEqual(frame(), [-1,1])
  assert.equal(only('sticks').length, 1)
  now += 180
  frame()
  pointer('up', 2, 266, 600, 200)
  assert.deepEqual(frame(), [0,1])
  pointer('move', 1, 124, 690, 200)
  assert.deepEqual(frame(), [0,-1])
  pointer('move', 1, 124, 650, 200)
  assert.deepEqual(frame(), [0,0])
  assert.deepEqual(only('sticks').map(e=>[e.side,e.turn,e.power,e.dual]),
    [['left',100,100,0],['right',-100,100,1],['left',0,100,0],['left',0,-100,0],['left',0,0,0]])
  const length = events.length
  for (let i=0; i<500; i++) {
    pointer('move', 1, 124, 650)
    frame()
  }
  assert.equal(events.length, length)
  pointer('down', 2, 310, 600)
  const start = now
  for (let i=0; i<100; i++) {
    pointer('move', 1, 80, 590+i, 5)
    pointer('move', 2, 260+i, 600, 5)
    frame()
  }
  for (const series of [only('sticks'), ...['left','right'].map(side=>only('drag').filter(e=>e.side === side))]) {
    for (let i=1; i<series.length; i++) assert(series[i].at-series[i-1].at >= 200)
    assert.equal(series.filter(e=>e.at>start).length, 5)
  }
  assert(events.every(e=>e.mode === 'drive'))
}
console.log('PASS drive commands, wheel handoff, reverse, neutral, stationary suppression and 5 Hz bounds')

for (const right of [false,true]) {
  const {pointer, only, order, input} = rig()
  const x = right ? 220 : 30
  pointer('down', 1, x, 360)
  pointer('down', 2, x+80, 360)
  pointer('move', 2, x+82, 360)
  assert.equal(only('pinch').length, 0)
  pointer('move', 2, x+(right ? 102 : 58), 360)
  pointer('move', 2, x+(right ? 135 : 36), 360)
  pointer('up', 1, x, 360)
  if (right) pointer('move', 2, 320, 420, 220)
  pointer('up', 2, x+80, 360)
  assert(!input.pinching)
  assert.deepEqual(only('pinch').map(e=>e.change), right ? [20,30] : [25,25])
  assert(only('pinch').every(e=>e.side === (right ? 'aim' : 'zoom') && e.count === 2))
  assert(order.lastIndexOf('pinch') < order.indexOf('release'))
  assert(!order.includes('tap'))
  if (right) {
    assert.equal(only('drag').at(-1).side, 'right')
    assert.equal(only('release').at(-1).ms, 270)
  }
  pointer('down', 3, x, 360)
  pointer('down', 4, x+80, 360)
  pointer('cancel', 4, x+80, 360)
  pointer('lost', 3, x, 360)
  assert.deepEqual(order.slice(-4), ['press','press','cancel','cancel'])
  pointer('down', 5, x, 360)
  pointer('down', 6, x+80, 360)
  pointer('move', 6, x+(right ? 58 : 102), 360)
  pointer('move', 6, x+(right ? 25 : 124), 360)
  input.reset()
  assert.deepEqual(only('pinch').slice(-2).map(e=>e.change), right ? [-20,-30] : [-25,-25])
  assert.deepEqual(order.slice(-3), ['pinch','cancel','cancel'])
}
console.log('PASS both pinch directions, jitter, applied changes before lift, remaining camera contact and paired cancellation')

{
  const {state, pointer, frame, order} = rig({drive:true, enabled:false})
  pointer('down', 1, 70, 500)
  state.enabled = true
  pointer('move', 1, 70, 435)
  assert.deepEqual(frame(), [0,1])
  pointer('up', 1, 70, 435)
  assert.deepEqual(order, [])
  pointer('down', 2, 70, 500)
  state.enabled = false
  pointer('move', 2, 70, 435)
  assert.deepEqual(frame(), [0,1])
  state.enabled = true
  pointer('up', 2, 70, 435)
  assert.deepEqual(order, ['press'])
}
{
  let checks = 0
  const trace = Object.assign(()=>{}, {enabled(){checks++; return true}})
  const {pointer, frame} = rig({drive:true, trace})
  pointer('down', 1, 90, 500)
  pointer('move', 1, 46, 435)
  frame()
  const before = checks
  for (let i=0; i<1000; i++) { now+=8; frame() }
  assert.equal(checks, before, 'a steady driving frame should never call the observer')
}
const fail = () => { throw Error('observer failed') }
for (const trace of [null, Object.assign(()=>{}, {enabled:fail}), Object.assign(fail, {enabled:()=>true}),
  Object.assign(async()=>fail(), {enabled:()=>true})]) {
  const {pointer, frame, state, order} = rig({trace})
  pointer('down', 1, 230, 320)
  pointer('up', 1, 230, 320)
  assert.deepEqual(order, ['hug'])
  state.drive = true
  pointer('down', 1, 100, 620)
  pointer('move', 1, 44, 560)
  assert.deepEqual(frame(), [-1,1])
  pointer('cancel', 1, 44, 560)
  assert.deepEqual(frame(), [0,0])
}
const allowed = {side:['left','right','zoom','aim','mouse'], mode:['walk','drive'], input:['touch','mouse','pen']}
const bounds = {x:[0,1000], y:[0,1000], count:[1,2], direct:[0,1], dual:[0,1], turn:[-100,100],
  power:[-100,100], change:[-100,100], repeat:[1,2], ms:[0,86400000]}
for (const {kind, fields} of observed) {
  assert(['press','drag','release','cancel','tap','sticks','pinch'].includes(kind))
  for (const [key, value] of Object.entries(fields)) {
    if (Object.hasOwn(allowed, key)) assert(allowed[key].includes(value))
    else {
      assert(Object.hasOwn(bounds, key), 'unexpected field '+key)
      const [min,max] = bounds[key]
      assert(Number.isInteger(value) && value>=min && value<=max)
    }
  }
}
console.log('PASS strict opt-in, observer failures, bounded scalar fields and no raw identifiers, targets or text')
