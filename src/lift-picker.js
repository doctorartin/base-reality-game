// Both the numbered cars and the original two-stop lifts use real stops.
// No world position is taken from the UI.
export function chooseFloor(dialog,{current,top=0,roof=true,groundName='Ground',upperName='Roof',choose}){
  if(dialog.open)return
  const label=stop=>stop==='roof'?upperName:stop?'Floor '+stop:groundName
  const stops=dialog.querySelector('.liftStops')
  const grid=dialog.querySelector('.liftGrid')
  const at=top&&current===0?'Ground floor':label(current)
  dialog.querySelector('p').textContent=top>1?at+' · Floors 1–'+top:at
  // A tap on the canvas opens the picker during pointerup. Its synthetic
  // click can land on any newly shown control. Require a fresh press for
  // pointer clicks, while preserving keyboard/assistive clicks (detail 0).
  let pressed,backdrop=false
  const intentional=e=>!e?.detail||pressed===e.target
  const button=stop=>{
    const b=document.createElement('button')
    b.type='button'
    b.textContent=typeof stop==='number'&&stop?String(stop):label(stop)
    b.setAttribute('aria-label',label(stop))
    b.disabled=stop===current
    if(b.disabled)b.setAttribute('aria-current','location')
    b.onclick=e=>{
      if(!dialog.open||b.disabled||!intentional(e))return
      dialog.close()
      choose(stop)
    }
    return b
  }
  stops.replaceChildren(...(roof?[button('roof')]:[]),button(0))
  grid.replaceChildren()
  grid.hidden=!top
  for(let n=1;n<=top;n++)grid.append(button(n))
  dialog.querySelector('.close').onclick=e=>{if(intentional(e))dialog.close()}
  const outside=e=>{
    if(e.target!==dialog)return false
    const {left,right,top,bottom}=dialog.getBoundingClientRect()
    return e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom
  }
  dialog.onpointerdown=e=>{pressed=e.target;backdrop=outside(e)}
  dialog.onpointercancel=()=>{pressed=null;backdrop=false}
  dialog.onclick=e=>{
    if(backdrop&&outside(e))dialog.close()
    pressed=null;backdrop=false
  }
  dialog.onclose=()=>{if(!dialog.open){stops.replaceChildren();grid.replaceChildren()}}
  dialog.showModal()
  grid.scrollTop=0
  if(top&&current&&current!=='roof'){
    const here=grid.children[current-1]
    grid.scrollTop=here.offsetTop-(grid.clientHeight-here.offsetHeight)/2
  }
}
