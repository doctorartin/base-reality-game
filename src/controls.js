import { speedInput, wheelInput } from './drive-feel.js'
import { DirectDriver } from './direct.js'
import { topSpeed } from './control.js'

// Keep observation separate from game state. Only contacts that started with
// consent can generate later samples. Neither a PointerEvent nor a game object
// reaches the observer. Each thumb and the combined drive command have their
// own rate limit (100 ms for a consented replay, 200 ms for local checks). A held stick produces no new records.
function inputTrace(trace) {
  const contacts = new Map(), nextDrag = Object.create(null)
  let nextDrive = 0, lastTurn = 0, lastPower = 0, owner
  const coord = (value, size) => Math.min(1000, Math.max(0, Math.round(1000 * value / size) || 0))
  const percent = value => Math.min(100, Math.max(-100, Math.round(100 * value) || 0))
  const duration = (p, t) => Math.min(86400000, Math.max(0, Math.round(t - p.start) || 0))
  const count = () => Math.min(2, contacts.size)
  const ignore = () => {}
  function enabled() {
    try { if (trace.enabled() === true) return true } catch {}
    contacts.clear()
    lastTurn = lastPower = 0
    owner = null
    return false
  }
  function send(kind, fields) {
    try { trace(kind, fields)?.catch?.(ignore) } catch {}
  }
  function position(c, x, y, n = count()) {
    return {side:c.side, mode:c.mode, input:c.input, count:n, dual:+(n === 2),
      x:coord(x, globalThis.innerWidth), y:coord(y, globalThis.innerHeight)}
  }
  function press(p, side, input) {
    if (!enabled() || (input !== 'touch' && input !== 'mouse' && input !== 'pen')) return
    const c = {side, input, mode:p.drive ? 'drive' : 'walk', start:p.t}
    contacts.set(p, c)
    const fields = position(c, p.x, p.y)
    c.x = fields.x
    c.y = fields.y
    send('press', fields)
  }
  function drag(p, t) {
    const c = contacts.get(p)
    if (!c || !enabled() || t < nextDrag[c.side]) return
    const x = coord(p.x, globalThis.innerWidth), y = coord(p.y, globalThis.innerHeight)
    if (Math.abs(x - c.x) < 4 && Math.abs(y - c.y) < 4) return
    c.x = x
    c.y = y
    nextDrag[c.side] = t + (trace.replay ? 100 : 200)
    send('drag', position(c, p.x, p.y))
  }
  function end(p, cancelled, t, x = p.x, y = p.y) {
    const c = contacts.get(p)
    if (!c || !enabled()) return
    c.count = count()
    contacts.delete(p)
    if (!contacts.size) {
      lastTurn = lastPower = 0
      owner = null
    }
    const fields = position(c, cancelled ? p.x : x, cancelled ? p.y : y, c.count)
    fields.ms = duration(c, t)
    send(cancelled ? 'cancel' : 'release', fields)
    return c
  }
  function tap(c, p, t, repeat) {
    if (!c || !enabled()) return
    const fields = position(c, p.sx, p.sy, c.count)
    fields.ms = duration(c, t)
    fields.direct = +!!p.direct
    fields.repeat = repeat
    send('tap', fields)
  }
  function effect(p,skill) {
    if(!trace.replay||!contacts.has(p)||!enabled())return
    const feature=skill==='walk'?'move':skill==='walkPair'||skill==='drivePair'?'dual':skill
    if(feature==='move'||feature==='steer'||feature==='look'||feature==='dual')
      send('feature',{feature,stage:'success',reason:'none'})
  }
  function rejected(reason){
    if(!trace.replay||!enabled())return
    send('feature',{feature:'interact',stage:'attempt',reason:'none'})
    send('feature',{feature:'interact',stage:'failure',reason})
  }
  function pinch(p, other, t, final = false) {
    const c = contacts.get(p)
    if (!c || !contacts.has(other) || !enabled() || (!final && t < c.nextPinch)) return
    if (p.kind !== 'aim' && p.kind !== 'zoom') return
    // Sum the actual, clamped changes between samples, including the tail
    // before lift. Finger travel at a zoom limit is not a zoom change.
    const value = percent(p.effect), change = value - (c.value || 0)
    if (!change) return
    c.value = value
    c.nextPinch = t + 200
    const fields = position(c, (p.x + other.x) / 2, (p.y + other.y) / 2)
    fields.side = p.kind
    fields.change = Math.min(100, Math.max(-100, change))
    send('pinch', fields)
  }
  function resumeCamera(p) {
    // The second finger can become the camera contact after the first lifts.
    // Preserve its original down time and leave the aim role free for reuse.
    const c = contacts.get(p)
    if (c) c.side = 'right'
  }
  function sticks(left, right, x, y) {
    if (!contacts.size) return
    const p = right?.wheel ? right : left || right
    const c = contacts.get(p)
    if (!c || !p.drive || (left && !contacts.has(left)) || (right && !contacts.has(right))) return
    const turn = percent(x), power = percent(y)
    if (turn === lastTurn && power === lastPower && (owner === c.side || !turn && !power)) return
    const now = performance.now()
    if (now < nextDrive || !enabled()) return
    nextDrive = now + (trace.replay ? 100 : 200)
    lastTurn = turn
    lastPower = power
    owner = c.side
    const n = count()
    send('sticks', {side:owner, mode:'drive', input:c.input, count:n, dual:+(n === 2), turn, power})
  }
  function reset(pair, other) {
    if (!contacts.size) return
    const t = performance.now()
    if (pair) pinch(pair, other, t, true)
    for (const p of contacts.keys()) end(p, true, t)
  }
  return {press, drag, end, tap, pinch, resumeCamera, sticks, reset, effect, rejected}
}

// Pointer roles stay fixed. Two left contacts belong to Malmö's pinch,
// and a drag can never be promoted back into a click or tap.
export function controls(canvas, { driving, driveTask, look, begin, steer, cue, zoom, magnify, aim, offer, immediate, runningTap, movingAim, flick, act, exit, paused, trace }) {
  const observer = typeof trace === 'function' ? inputTrace(trace) : null
  const driver = new DirectDriver()
  let active = false, wheelSlop=9
  function stop() {
    active = false
    carefulUntil=0
    driver.stop()
    sampleLeft=sampleRight=false
  }
  let left, right, pinch, lens, pending, carefulUntil=0
  let sampleLeft=false, sampleRight=false
  const gap = () => Math.hypot(left.x - pinch.x, left.y - pinch.y)
  // A contact can earn one use, after a visible effect in the game. A
  // thumb held against a wall or a wheel turned at rest earns nothing.
  function applied(distance,rotation) {
    if(!cue||pinch)return
    // Sample the result of this frame, before the next gesture can start.
    // A held steering deflection can keep turning a moving car. A held
    // camera contact only counts while a fresh drag changes the view.
    if(right){
      right.practicing=!!(sampleRight&&!right.mouse&&!lens&&rotation>0&&
        (right.drive?right.wheel&&distance>0:right.panned))
      right.panned=false
    }
    if(sampleLeft&&left&&!left.up&&!left.roll&&left.travel>=12){
      left.effect+=distance
      if(!left.skill&&left.effect>=.16)observer?.effect(left,left.drive?'drive':'walk')
      if(left.effect>=.16)left.skill=left.drive?'drive':'walk'
    }
    if(sampleRight&&right&&!right.mouse&&!lens&&right.travel>=14){
      right.effect+=rotation
      if(!right.skill&&right.effect>=(right.drive?.012:.018))observer?.effect(right,right.drive?'steer':'look')
      if(right.effect>=(right.drive?.012:.018))right.skill=right.drive?'steer':'look'
    }
    if(left?.skill&&right?.skill&&sampleLeft&&sampleRight&&distance>0&&
        !left.pair&&!right.pair){
      left.pair=right.pair={name:left.drive?'drivePair':'walkPair'}
      observer?.effect(left,left.pair.name)
    }
    sampleLeft=sampleRight=false
  }
  function finishUse(p,interrupted) {
    if(!cue||p.mouse||!p.skill)return
    if(p.pair&&interrupted)p.pair.cancelled=true
    if(interrupted||paused())return
    cue.used(p.skill)
    if(p.pair&&!p.pair.cancelled){
      if(p.pair.released)cue.used(p.pair.name)
      p.pair.released=true
    }
  }
  function change(p,result) {
    if(!result)return
    const [skill,delta]=result
    if(delta&&(!p.kind||p.kind===skill)){
      p.kind=skill
      p.effect+=delta
      if(Math.abs(p.effect)>=.14)p.skill=skill
    }
  }
  function cancelTap() {
    if (pending) clearTimeout(pending.timer)
    pending = null
  }
  let buttonPress
  function clearButton(){
    if(buttonPress?.timer)clearTimeout(buttonPress.timer)
    buttonPress=null
  }
  function reset() {
    clearButton()
    observer?.reset(pinch || lens, pinch ? left : right)
    stop()
    aim(null)
    cancelTap()
    left = right = pinch = lens = null
  }
  // Keep the existing driving double tap. On foot bind both ends of a
  // press and the entire double-tap window to this entity and action pair.
  const leaving = {target:exit,alternate:{id:'exit'}}
  const current = point => driving?.() ? driveTask?.()||leaving : offer(point)
  const same = (a,b) => !!a && !!b && a.target === b.target &&
    a.primary?.id === b.primary?.id && a.alternate?.id === b.alternate?.id
  function tap(t, point, contact) {
    const choice = point.choice
    const double = pending && same(pending.choice,choice) && point.t-pending.t<=255
    observer?.tap(contact, point, t, double ? 2 : 1)
    if(!point.mouse&&choice!==leaving&&point.sx>=innerWidth/2)
      cue?.tap?.(point,double?2:1)
    if (choice!==leaving && (point.mouse || !choice.alternate || immediate?.())) {
      cancelTap()
      const op = point.secondary ? choice.alternate : choice.primary
      if (op) act(op,point)
      return
    }
    cancelTap()
    if (double) {
      if (choice===leaving) exit()
      else act(choice.alternate,point)
      return
    }
    pending = {
      choice, running:point.running, direct:point.direct, t, x:point.sx, y:point.sy,
      timer:setTimeout(() => {
        cancelTap()
        if (choice.primary && !paused() && same(current(point),choice)) act(choice.primary,point)
        else if(choice.primary)observer?.rejected('interrupted')
      },255)
    }
  }
  // Platforms dispatch contextmenu on either side of pointerup. Only
  // consume the matching secondary press on the game canvas, once.
  let context
  canvas.oncontextmenu = e => {
    if(e.pointerType==='touch'){e.preventDefault();return}
    const hit = context
    context = null
    if (!hit || e.button!==2 || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey ||
        Math.abs(e.clientX-hit.sx)>7 || Math.abs(e.clientY-hit.sy)>7 ||
        Math.abs(e.timeStamp-hit.t)>550 || hit.moved || hit.paired ||
        (!hit.committed && (paused() || !same(hit.choice,current(hit))))) return
    e.preventDefault()
  }
  canvas.onpointerleave = e => {
    if (e.pointerType==='mouse' && !right && !driving?.()) aim(null)
  }
  // A UI tap, a simultaneous stick or an interrupted second tap must
  // never mature into the first tap's deferred action.
  canvas.ownerDocument?.addEventListener('pointerdown',e=>{
    context=null
    if(e.target===canvas)return
    if(left)left.paired=true
    if(right)right.paired=true
    cancelTap()
  },true)
  function press(p) {
    if (!active) begin?.(driver)
    active = true
    // A surviving camera contact still owns the right role even after
    // crossing the centre line. Re-anchor it at its current position.
    driver.press(p.id, p.x, p.y, p === right ? 0 : innerWidth, p.t)
  }
  canvas.onpointerdown = (e) => {
    context = null
    const mouse = e.pointerType === 'mouse'
    const onLeft = e.clientX < innerWidth / 2 && !mouse
    if (mouse && !driving?.() && (e.button!==0 && e.button!==2 ||
        e.button===2 && (e.shiftKey || e.metaKey || e.ctrlKey || e.altKey))) return
    if (paused() || pinch || (lens && (!onLeft || left))) return
    const p = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: e.timeStamp }
    if(pending)clearTimeout(pending.timer)
    p.drive=!!driving?.()
    if(buttonPress)p.paired=true
    p.travel=p.effect=0
    p.mouse=mouse
    p.secondary=mouse && e.button===2 && !driving?.()
    const repeat=!mouse&&pending&&p.t-pending.t<=255&&Math.hypot(p.x-pending.x,p.y-pending.y)<24&&same(pending.choice,current(p))
    const stick=p.stick=!mouse&&cue?.onStick?.(p)
    if (!p.drive && !right && !lens && !repeat && !stick &&
        (!left || !onLeft && left.moved && (movingAim?.()||!mouse))) aim(p,true)
    p.choice=stick&&!immediate?.()?(onLeft||p.drive?null:offer()):current(p)
    if(p.drive&&mouse&&e.button===2&&p.choice!==leaving)p.secondary=true
    if(repeat)p.direct=pending.direct
    p.subject=p.choice?.target
    if (p.secondary) {
      if (!p.choice?.alternate || right || left) return cancelTap()
      context=p
    }
    if (onLeft) {
      if (left && driving?.()) {left.paired=true;cancelTap();return}
      if (left) {
        cancelTap()
        stop()
        left.paired=true
        pinch = p
        pinch.last = gap()
        if (right) right.drag = true
      } else {
        left = p
        if(p.drive&&right?.wheel)left.throttleOnly=true
      }
    } else if (!right) {
      right = p
    } else {
      right.paired=true
      cancelTap()
      if(!right.mouse && e.pointerType==='touch' && !driving?.() && magnify){
        // End only the camera drag. The stick and its speed must survive.
        driver.release(right.id, e.timeStamp)
        lens=p
        lens.last=Math.hypot(right.x-p.x,right.y-p.y)
        canvas.setPointerCapture(p.id)
        observer?.press(p, 'aim', e.pointerType)
      }
      return
    }
    if (!pinch && e.pointerType !== 'mouse') {
      press(p)
    }
    if (left && right) {
      // A new right tap can opt in alongside an established walk. Never
      // promote a paired stick release or simultaneous start. A right-hand
      // double tap can bail out while the left thumb holds the throttle.
      // While sighting, a fresh left contact is either a stationary
      // trigger tap or a movement stick. Never promote a drag to a shot.
      const trigger=p===left&&right.drag&&!lens&&immediate?.()
      left.paired = !trigger
      if(trigger){right.paired=true;cancelTap()}
      else if (p === right && e.pointerType === 'touch' && left.moved &&
          p.t - left.t >= 80 && p.subject && (driving?.() || driver.speed > 0 && (p.direct || runningTap?.(p.subject)))) {
        right.running = true
      } else {
        right.paired = true
        cancelTap()
      }
    }
    canvas.setPointerCapture(p.id)
    observer?.press(p, mouse ? 'mouse' : p === pinch ? 'zoom' : onLeft ? 'left' : 'right', e.pointerType)
  }
  canvas.onpointermove = (e) => {
    const p = [left, right, pinch, lens].find((a) => a?.id === e.pointerId)
    if (!p && !paused() && !driving?.() && e.pointerType==='mouse' && !e.buttons)
      aim({x:e.clientX,y:e.clientY,mouse:true})
    if (!p || p.up || paused()) return
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y
    if(p===left&&!pinch&&!lens&&!driving?.()&&flick){
      const samples=p.history??=[{x:p.sx,y:p.sy,t:p.t}]
      while(samples.length&&e.timeStamp-samples[0].t>138)samples.shift()
      const a=samples[0]
      if(a){
        const u=e.clientX-a.x,v=a.y-e.clientY
        if(Math.hypot(u,v)>Math.max(46,(e.timeStamp-a.t)*.67)&&flick(u,v,driver.left?.stick?.axis)){
          samples.length=0;cancelTap();p.paired=true;p.roll=true
        }
      }
      samples.push({x:e.clientX,y:e.clientY,t:e.timeStamp})
    }
    if(p===right&&!lens&&!pinch&&!driving?.()){
      const speed=Math.hypot(dx,dy)/Math.max(4,e.timeStamp-(p.lastMove??p.t))
      p.lastMove=e.timeStamp
      if(speed>0&&speed<.68&&(p.drag||Math.hypot(e.clientX-p.sx,e.clientY-p.sy)>9))
        carefulUntil=performance.now()+1450
    }
    p.x = e.clientX
    p.y = e.clientY
    // Remember maximum travel, including a drag that returns to its origin.
    p.travel=Math.max(p.travel,Math.hypot(p.x-p.sx,p.y-p.sy))
    if(p.travel>(p===left?5:7)){
      if (!p.moved && !driving?.()) aim(null)
      p.moved=true
      if(pending && !(p===left && pending.running))cancelTap()
      observer?.drag(p, e.timeStamp)
    }
    if(lens && p!==left){
      const now=Math.hypot(right.x-lens.x,right.y-lens.y)
      if(Math.abs(now-lens.last)>=(lens.magnifying?1:9)){
        change(lens,magnify((now-lens.last)/110))
        observer?.pinch(lens, right, e.timeStamp)
        lens.last=now
        lens.magnifying=true
      }
      return
    }
    if (pinch) {
      const now = gap()
      if(Math.abs(now-pinch.last)>=(pinch.zooming?1:9)){
        change(pinch,zoom((pinch.last-now)/Math.min(105,innerWidth*.22)))
        observer?.pinch(pinch, left, e.timeStamp)
        pinch.last=now
        pinch.zooming=true
      }
    } else if (p===right && !p.mouse && driving?.()) {
      // Only a deliberate lateral movement takes steering. Vertical look
      // stays available and the left stick never loses its speed anchor.
      if(Math.abs(p.x-p.sx)>wheelSlop){
        p.wheel=true
        // The right thumb owns steering only while held.
        if(left)left.throttleOnly=true
      }
      if(p.wheel||Math.abs(p.y-p.sy)>7){
        if(!p.drag)cancelTap()
        p.drag=true
        look(0,dy)
      }
    } else if (p.mouse) {
      if (!p.drag && Math.hypot(p.x - p.sx, p.y - p.sy) > 7) {
        p.drag = true
        cancelTap()
        look(p.x - p.sx, p.y - p.sy)
      } else if (p.drag) look(dx, dy)
    } else {
      const {yaw,pitch}=driver
      driver.move(p.id, p.x, p.y, e.timeStamp)
      if (p === right && driver.right) {
        if(driver.yaw!==yaw||driver.pitch!==pitch)p.panned=true
        if(!p.drag){
          p.drag = true
          cancelTap()
        }
      }
    }
  }
  function finish(e, interrupted) {
    const p = [left, right, pinch, lens].find((a) => a?.id === e.pointerId)
    if (!p || p.up) return // Normal capture loss follows pointerup.
    if (observer) {
      if (lens && p !== left) observer.pinch(lens, right, e.timeStamp, true)
      if (pinch && p !== right) observer.pinch(pinch, left, e.timeStamp, true)
    }
    const contact = observer?.end(p, interrupted, e.timeStamp, e.clientX, e.clientY)
    if (lens && p !== left) {
      // Either finger can stay down for the next spread or a fresh drag.
      // Neither is a tap. A cancelled gesture never hands off a live drag.
      if (interrupted) observer?.end(p === right ? lens : right, true, e.timeStamp)
      finishUse(lens,interrupted)
      right = interrupted ? null : p === right ? lens : right
      lens = null
      cancelTap()
      if (right) {
        observer?.resumeCamera(right)
        right.paired = true
        right.t = e.timeStamp
        right.sx=right.x;right.sy=right.y
        right.travel=right.effect=0
        right.panned=right.practicing=false
        right.afterPinch=true
        right.skill=right.pair=null
        press(right)
      }
      return
    }
    const walking = p === left
    if (interrupted) {
      cancelTap()
      if (walking && right) right.paired = true
    }
    if (!p.mouse) driver.release(p.id, e.timeStamp)
    if(pinch&&(walking||p===pinch)){
      if (interrupted) observer?.end(walking ? pinch : left, true, e.timeStamp)
      if(!pinch.up&&!left.up)finishUse(pinch,interrupted)
    }else finishUse(p,interrupted)
    const duration=e.timeStamp-p.t
    if(walking&&p.stick&&!p.choice&&!p.paired&&!p.moved&&!pinch&&!interrupted&&!paused()&&
        duration>=45&&duration<400&&Math.hypot(e.clientX-p.sx,e.clientY-p.sy)<=5)cue.activate?.()
    const eligible = !interrupted && !p.paired && !p.drag && !p.moved &&
      !pinch && !paused() && same(p.choice,current(p)) &&
      (p.mouse && p.choice!==leaving || duration < 220) &&
      Math.hypot(e.clientX-p.sx,e.clientY-p.sy)<=(p===left?5:7)
    // Only a stationary release over a previously offered command. A
    // long hold or a drag is not evidence that the player tried to tap.
    if(!eligible&&contact&&trace?.replay&&p.choice?.primary&&!p.paired&&!p.drag&&!p.moved&&
        !pinch&&!interrupted&&duration<220&&Math.hypot(e.clientX-p.sx,e.clientY-p.sy)<=(p===left?5:7))
      observer.rejected(paused()?'blocked':'changed')
    if (p === right) {
      if(p.wheel&&left?.throttleOnly){
        // Keep the original pedal Y. Ignore any sideways drift that happened
        // under split control, then accept the next deliberate lateral stroke.
        left.steerX=left.x
        left.throttleOnly=false
      }
      right = null
    }
    else if (pinch) {
      p.up = true
      if (interrupted || (pinch.up && left.up)) pinch = left = null
    } else left = null
    if (eligible) {
      p.committed=true
      tap(e.timeStamp,p,contact)
    }
    else if(pending && !(walking && pending.running))cancelTap()
  }
  canvas.onpointerup = (e) => finish(e, false)
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => finish(e, true)
  // Hold a button's offered action until release. A touch that becomes
  // a drag or a long press belongs to the underlying floating stick from
  // its original position. Keep capture on the button through pointerup.
  function actionButton(node,read,run){
    function takeStick(p){
      if(buttonPress!==p||p.cancel||p.acquired)return
      p.cancel=true
      if(!p.touch||p.sx<innerWidth/2||right||lens||pinch||paused()||p.drive!==!!driving?.())return
      p.acquired=p.paired=true
      if(left)left.paired=true
      cancelTap()
      right=p
      press(p)
      observer?.press(p,'right','touch')
    }
    node.onpointerdown=e=>{
      if(buttonPress){buttonPress.cancel=true;return}
      if(e.button!==0||node.hidden||paused()||right||lens||pinch)return
      cancelTap()
      node.setPointerCapture(e.pointerId)
      const p=buttonPress={node,id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,
        t:e.timeStamp,touch:e.pointerType==='touch',drive:!!driving?.(),travel:0,effect:0,value:read()}
      if(p.touch)p.timer=setTimeout(()=>takeStick(p),220)
    }
    node.onpointermove=e=>{
      const p=buttonPress
      if(!p||p.id!==e.pointerId||p.node!==node)return
      if(Math.hypot(e.clientX-p.sx,e.clientY-p.sy)>(p.touch?7:14)||p.touch&&e.timeStamp-p.t>=220)takeStick(p)
      if(p.acquired&&right===p)canvas.onpointermove(e)
    }
    function end(e,interrupted){
      const p=buttonPress
      if(!p||p.id!==e.pointerId||p.node!==node)return
      if(!interrupted&&!p.acquired)node.onpointermove(e)
      clearButton()
      if(p.acquired){
        if(right===p)finish(e,interrupted)
      }else if(!interrupted&&!p.cancel&&!paused()&&!pinch&&!lens&&!right&&p.drive===!!driving?.())run(p.value)
    }
    node.onpointerup=e=>end(e,false)
    node.onpointercancel=node.onlostpointercapture=e=>end(e,true)
    node.oncontextmenu=e=>{if(e.pointerType==='touch')e.preventDefault()}
    node.onclick=e=>{if(!e.detail&&!e.pointerType&&!paused())run(read())}
  }
  function motion(dt = 0, driving = false, car = null) {
    wheelSlop=car?.tune?.dead??9
    if(car)car.pedalHeld=false
    if (!active || pinch) return [0, 0]
    if (driving) {
      const p = driver.left
      const axis = v => Math.sign(v) * Math.min(1, Math.max(0, Math.abs(v)-5)/42)
      // The map also reads raw axes on foot. Only reshape vehicle input.
      const wheel=right?.wheel
      const dx=wheel?right.x-right.sx:p&&!left?.throttleOnly?p.x-(left?.steerX??p.originX):0
      const reach=Math.min(1,Math.max(0,Math.abs(dx)-9)/37)
      const turn=car?.tune?wheelInput(dx,car.tune):wheel||left?.drive?reach&&Math.sign(dx)*reach*(.36+.64*reach):axis(dx)
      const raw=p?axis(p.originY-p.y):0
      const power=car?.tune?speedInput(left,car):left?.drive?raw*(.48+.52*Math.abs(raw)):raw
      sampleLeft=!!power||!!(turn&&!right?.wheel)
      sampleRight=!!(right?.wheel&&turn)
      if (observer && (left?.drive || right?.drive)) observer.sticks(left, right, turn, power)
      return [turn,power]
    }
    driver.tick(Math.min(dt, 0.075),!!lens)
    sampleLeft=!!(driver.left&&driver.speed)
    sampleRight=!!driver.right
    steer?.(driver)
    if (!driver.left && !driver.right && !driver.pending &&
        Math.abs(Math.sin((driver.target - driver.yaw) / 2)) < 0.00001) active = false
    // V8's +Z is forward. Resolve into the camera frame so RC1 can still
    // combine keyboard input and use its room, street and overview speeds.
    const angle = driver.heading - driver.yaw
    const strength = driver.speed / topSpeed
    return [Math.sin(angle) * strength, Math.cos(angle) * strength]
  }
  return {
    motion, applied, actionButton,
    get pressingAction(){return !!buttonPress},
    button(menu,secondary){
      cancelTap()
      const now=current()
      if(paused()||pinch||lens||right||!same(now,menu))return false
      const key=secondary?'alternate':'primary',op=menu[key]
      if(!op||op.label!==now[key].label)return false
      act(op)
      return true
    },
    get gesture(){
      return {
        held:!!(left||right&&!right.mouse),
        first:!!(left?.skill&&!pinch),
        // Anchor on press even over a target. Tap resolution stays separate.
        // The finger remaining after a pinch must start a fresh camera drag.
        left:pinch?null:left,
        right:right&&!right.mouse&&!lens&&!pinch&&(!right.afterPinch||right.travel>7)?right:null,
        wheel:!!right?.wheel
      }
    },
    reset,
    get precise(){return performance.now()<carefulUntil},
    get looking(){return !!right?.drag&&!lens&&!pinch},
    get cameraHeld(){return !!right&&!right.mouse},
    get orbiting(){return !!(driver.manual&&driver.speed&&!pinch&&!lens)},
    get mapPinching() { return !!pinch },
    get pinching() {
      return !!(pinch||lens)
    },
  }
}

// A swipe ending on a HUD control, long press or second thumb must not
// navigate away. Keep native keyboard and assistive clicks available.
export function guardNavigation(node,input,subject=()=>true){
  let press
  node.onpointerdown=e=>{
    press={id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp,target:subject(),
      cancelled:!e.isPrimary||e.button!==0||input.gesture.held||input.pinching}
  }
  node.onpointermove=e=>{
    if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>9)press.cancelled=true
  }
  node.onpointercancel=()=>{press=null}
  node.onpointerleave=e=>{if(press&&e.buttons)press.cancelled=true}
  node.addEventListener('click',e=>{
    if(!e.detail)return
    node.onpointermove(e)
    if(!press||press.cancelled||e.timeStamp-press.t>600||subject()!==press.target||
      input.pinching||input.gesture.held){
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    press=null
  },true)
}
