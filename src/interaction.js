// The same action record powers the HUD and dispatch. IDs describe existing
// gameplay operations, never the device or the side of the control.
export const action = (id,label,karma=0) => ({id,label,karma})
export const choice = (target,primary,alternate=null,note='') => ({target,primary,alternate,note})

export function propChoice(focus,kind,canSlam) {
  const options = (first,second) => choice(focus,first,second)
  const tag = action('tag','Tag',-1)
  const clean = action('clean','Clean')
  const slam = canSlam ? action('slam','Slam',-1) : null
  switch (kind) {
    case 'glass': return options(action('polish','Polish'),action('smash','Break glass',-1))
    case 'bench': return options(action('sit','Sit'),action('break','Break bench',-1))
    case 'tree': return options(action('fruit','Pick fruit'),action('branch','Take branch',-1))
    case 'bollard': return options(action('sit','Sit'),slam)
    case 'pole': return options(action('spin','Swing'),slam)
    case 'sign': return options(action('spin','Swing'),tag)
    case 'chalk': return options(action('draw','Draw'),clean)
    default: return options(clean,tag)
  }
}
export function personChoice(person,weapon,asked,reward,guest,puff=false) {
  const friendly = person.angry ? (asked ? null : action('plead','Plead')) : action('hug','Hug',reward)
  const attack = action('attack',weapon || 'Punch',puff ? 0 : -1)
  return weapon || !friendly ? choice(person,attack,friendly,guest) : choice(person,friendly,attack,guest)
}

export function actionHints(el) {
  const root=el('actionHint')
  const rows=['primary','alternate'].map(id=>({
    row:el(id+'Hint'),name:el(id+'Name'),effect:el(id+'Karma')
  }))
  let prior
  return (menu,touch) => {
    const key=menu && [touch,menu.primary.label,menu.primary.karma,
      menu.alternate?.label,menu.alternate?.karma,menu.note].join('|')
    if (key===prior) return
    prior=key
    root.hidden=!menu
    if (!menu) return
    root.dataset.input=touch?'touch':'mouse'
    const note=el('targetNote')
    note.hidden=!menu.note
    note.textContent=menu.note
    for (const [i,{row,name,effect}] of rows.entries()) {
      const op=i?menu.alternate:menu.primary
      row.hidden=!op
      if (!op) continue
      name.textContent=op.label
      const value=op.karma>0?'+'+op.karma:op.karma<0?'−'+(-op.karma):''
      effect.hidden=!value
      effect.textContent=value?'☯︎ '+value:''
      effect.dataset.loss=String(op.karma<0)
      const input=touch?(i?'Double-tap':'Tap'):(i?'Right click':'Left click')
      row.setAttribute('aria-label',input+' · '+op.label+(value?' · Karma '+value:''))
    }
  }
}
