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

// A row means exactly one action. Free taps on the canvas still have their
// own single/double recognizer. Never fire a substituted row on release.
export function actionHints(el) {
  const root=el('actionHint'),demo=el('tapDemo'),count=el('demoCount')
  const rows=['primary','alternate'].map(id=>({row:el(id+'Hint'),name:el(id+'Name')}))
  const key='base-reality.tap-demo.1'
  let done=false,elapsed=0,displayed,prior,lesson,phase=0,press
  try{done=localStorage.getItem(key)==='yes'}catch{}
  function finish(){
    done=true
    try{localStorage.setItem(key,'yes')}catch{}
    stop()
  }
  function stop(){
    phase=elapsed=0
    lesson=null
    demo.hidden=true
    root.dataset.demo='no'
  }
  function teach(dt,menu){
    if(lesson!==menu.target){
      stop()
      lesson=menu.target
    }
    elapsed+=dt
    if(elapsed>=2.65)return finish()
    const n=elapsed<1.32?1:2
    if(phase!==n){
      phase=n
      demo.hidden=false
      root.dataset.demo='yes'
      demo.dataset.press=String(n)
      el('demoName').textContent=rows[n-1].name.textContent
    }
    const t=elapsed-(n===2?1.32:0)
    const numeral=t<.07?'':n===2&&t>=.25?'2':'1'
    if(count.textContent!==numeral)count.textContent=numeral
  }
  function render(menu,touch,dt=0){
    displayed=menu
    const id=menu&&[touch,menu.primary.id,menu.primary.label,menu.alternate?.label].join('|')
    if(id!==prior){
      prior=id
      root.hidden=!menu
      if(lesson)stop()
      if(!menu)return
      root.dataset.input=touch?'touch':'mouse'
      root.dataset.shop=menu.primary.id==='purchase'?'yes':'no'
      for(const [i,{row,name}] of rows.entries()){
        const op=i?menu.alternate:menu.primary
        row.hidden=!op
        if(!op)continue
        let label=op.id==='purchase'?op.label.replace(' · ','\n'):op.label.split(' · ')[0]
        if(label.startsWith('Fire '))label='Fire'
        if(label.length>18&&/^(Collect|Equip|Drop) /.test(label))label=label.split(' ')[0]
        name.textContent=label
        row.setAttribute('aria-label',label)
      }
    }
    if(!done&&touch&&menu?.primary.id==='hug'&&menu.alternate?.id==='attack'&&!press&&dt>0)
      teach(dt,menu)
  }
  render.connect=input=>{
    for(const [i,node] of [...rows.map(r=>r.row),demo].entries()){
      const index=()=>node===demo?phase-1:i
      function run(menu,n){
        if(!menu||root.hidden||node.hidden||!input.button(menu,n===1))return
        if(phase)finish()
      }
      node.onpointerdown=e=>{
        if(press){press.cancel=true;return}
        if(e.button!==0||node.hidden)return
        node.setPointerCapture(e.pointerId)
        press={node,id:e.pointerId,x:e.clientX,y:e.clientY,menu:displayed,n:index()}
      }
      node.onpointermove=e=>{
        if(press?.id===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>14)press.cancel=true
      }
      node.onpointerup=e=>{
        if(press?.id!==e.pointerId)return
        node.onpointermove(e)
        const p=press
        press=null
        if(!p.cancel&&p.node===node)run(p.menu,p.n)
      }
      node.onpointercancel=node.onlostpointercapture=e=>{if(press?.id===e.pointerId)press=null}
      node.onclick=e=>{if(!e.detail)run(displayed,index())}
    }
  }
  render.restore=()=>{
    stop()
    done=false
    try{localStorage.removeItem(key)}catch{}
  }
  return render
}
