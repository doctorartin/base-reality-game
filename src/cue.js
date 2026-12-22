import {hasSeenTip, rememberTip} from './tip-preference.js'
import { threshold } from './control.js'
import { controlsUsed, event, journey } from './community.js'

const dot = document.getElementById('touch-anchor')
const arrow = document.getElementById('touch-heading')

const tip = document.getElementById('moveTip')
const walkHint = document.getElementById('walkHint')
const touch = controlsUsed.touch
tip.hidden = !touch || hasSeenTip()
walkHint.hidden = touch
document.getElementById('mapKey').hidden = touch
let walked = false
// Only the manual locomotion branches call this, after collision resolution.
// Compare one step, never two arbitrary frames spanning a respawn or map jump.
export function walkedStep(x, z, player, dx, dz) {
  if (walked || !(dx || dz) || Math.hypot(player.x-x,player.z-z) <= .0001) return
  walked = true
  walkHint.hidden = true
  dismissTip()
  journey.move()
  event('first_move')
}
export function dismissTip() {
  if (tip.hidden) return
  tip.hidden = true
  rememberTip()
}
tip.onclick = dismissTip

// Both centers stay at touch-down. Only the rotation follows the input.
export function showAnchor({originX, originY}) {
  dot.style.transform = `translate(${originX}px, ${originY}px) translate(-50%, -50%)`
  dot.hidden = false
  arrow.hidden = true
}

export function drawArrow({originX, originY, x, y}) {
  const dx = x - originX
  const dy = y - originY
  const neutral = Math.hypot(dx, dy) <= threshold
  if (arrow.hidden !== neutral) arrow.hidden = neutral
  if (!neutral) dismissTip()
  if (!neutral) arrow.style.transform = `rotate(${Math.atan2(dx, -dy)}rad)`
}

export function clearAnchor() {
  dot.hidden = arrow.hidden = true
}
