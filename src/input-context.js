// The platform describes the browser. The last input describes an action.
// Neither viewport size nor the existence of a touch screen identifies a phone.
export const platforms = ['desktop', 'mobile', 'unknown']
export const inputs = ['keyboard', 'mouse', 'touch', 'pen', 'unknown']
export const activityKinds = ['visit', 'ready', 'presence', 'playing', 'input_used', 'first_move', 'map', 'help', 'expand']

export function detectPlatform(nav) {
  const hints = nav?.userAgentData
  const os = hints?.platform || nav?.platform || ''
  const agent = nav?.userAgent || ''
  if (hints?.mobile || /Android|iPhone|iPad|iPod|Mobile/i.test(os + ' ' + agent) ||
      (/Mac/i.test(os) && nav.maxTouchPoints > 1)) return 'mobile'
  if (/Windows|Mac|Linux|CrOS|Win32|Win64/i.test(os + ' ' + agent)) return 'desktop'
  return 'unknown'
}

export function inputContext(nav, coarse) {
  const platform = detectPlatform(nav)
  let input = 'unknown'
  const seen = new Set()
  return {
    platform,
    get input() { return input },
    get touch() {
      if (input === 'unknown') return platform === 'mobile' || (platform === 'unknown' && coarse)
      return input === 'touch' || input === 'pen'
    },
    observe(method) {
      if (method === 'unknown' || !inputs.includes(method)) return false
      input = method
      if (seen.has(method)) return false
      seen.add(method)
      return true
    },
  }
}

export function mapShortcut(e) {
  return e.code === 'KeyM' && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey &&
    !e.isComposing && !e.defaultPrevented && !e.target?.isContentEditable &&
    !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)
}

// Keep action selection and gesture recognition independent of the displayed copy.
export function actionLabel(text,touch) {
  return touch ? text : text.replace(/\bTap\b/g,'Click').replace(/\btap\b/g,'click')
}
