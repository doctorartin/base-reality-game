import {Vector3} from 'three'

const seconds=.36
const signed=n=>n>0?'+':'−'
const format=(id,n)=>id==='cash'&&n>=1000000?Math.floor(n/1000000)+'M'+(n%1000000?'+':''):
  id==='karma'&&n>0?'+'+n:String(n)
const amount=(id,n)=>(id==='cash'?'$':'')+Math.abs(n).toLocaleString('en-US')

// Each event stores an absolute landing value. A second hit uses the last
// authoritative sample, even if the previous icon has not reached the HUD.
export function statFeedback(el,player,camera,observe) {
  const projected=new Vector3()
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const live=el('statUpdates')
  const rows=['hp','cash','karma'].map((id,i)=>{
    const meter=el(id)
    return {id,label:['Health','Cash','Karma'][i],meter,glyph:meter.previousElementSibling,flashes:[]}
  })
  const flights=[]
  function display(row,value){
    const {id,meter}=row
    meter.textContent=format(id,value)
    if(id==='cash')meter.title=amount(id,value)
    if(id==='karma')meter.className=value<0?'minus':value>0?'plus':''
  }
  function reset(hp,balance){
    for(const f of flights)f.icon.remove()
    flights.length=0
    for(const row of rows){
      for(const f of row.flashes)f.node.remove()
      row.flashes.length=0
      row.target=row.id==='hp'?hp:balance[row.id]
      display(row,row.target)
    }
    live.textContent=''
  }
  function land({row,value,delta}){
    display(row,value)
    const node=document.createElement('small')
    node.className='stat-delta'+(delta>0?' gain':'')
    node.setAttribute('aria-hidden','true')
    node.textContent=signed(delta)+amount(row.id,delta)
    // Keep rapid debits and credits legible even when the displayed balance
    // is abbreviated. The newest change always sits closest to its counter.
    const queue=row.flashes
    if(queue.length>=3)queue.shift().node.remove()
    for(let i=0;i<queue.length;i++)queue[i].node.style.transform='translateY('+((queue.length-i)*22)+'px)'
    queue.push({node,age:0})
    row.meter.parentElement.append(node)
    return row.label+' '+node.textContent+', total '+(row.id==='cash'?amount(row.id,value):value)
  }
  function spaceDeltas(){
    // An abbreviated balance can have a much wider, exact cash delta.
    // Keep each column by its meter, making room only when badges collide.
    let edge=0
    for(const row of rows){
      if(!row.flashes.length)continue
      const x=row.meter.parentElement.getBoundingClientRect().left
      const left=Math.max(x-3,edge)
      for(const {node} of row.flashes){
        node.style.left=(left-x)+'px'
        edge=Math.max(edge,left+node.offsetWidth+3)
      }
    }
  }
  function position(f){
    const u=f.t/seconds,k=u*u*(3-2*u)
    const arc=k===1?0:Math.sin(Math.PI*k)
    const x=f.x+(f.destX-f.x)*k+arc*(f.row.id==='hp'?-16:f.row.id==='karma'?16:0)
    const y=f.y+(f.destY-f.y)*k-24*arc
    f.icon.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)'
  }
  function destination(f){
    const r=f.row.glyph.getBoundingClientRect()
    f.destX=r.left+r.width/2
    f.destY=r.top+r.height/2
    f.icon.style.fontSize=getComputedStyle(f.row.glyph).fontSize
  }
  function launch(f){
    const icon=document.createElement('em')
    icon.className='stat-flight'+(f.delta>0?' gain':'')
    icon.dataset.stat=f.row.id
    icon.textContent=f.row.glyph.textContent
    icon.setAttribute('aria-hidden','true')
    projected.set(player.x,(player.level||0)+1.2,player.z).project(camera)
    const visible=Math.abs(projected.x)<=1&&Math.abs(projected.y)<=1&&Math.abs(projected.z)<=1
    f.x=innerWidth*(visible?(1+projected.x)*.5:.5)
    f.y=innerHeight*(visible?(1-projected.y)*.5:.62)
    f.t=0
    f.icon=icon
    destination(f)
    position(f)
    document.body.append(icon)
    flights.push(f)
  }
  function announce(messages){
    if(!messages.length)return
    spaceDeltas()
    live.textContent=messages.join('. ')
    for(const f of flights)destination(f)
  }
  function sync(hp,balance){
    if(reduced.matches&&flights.length)tick(0)
    const announcements=[]
    for(const row of rows){
      const value=row.id==='hp'?hp:balance[row.id]
      if(!Number.isFinite(value)||value===row.target)continue
      const delta=value-row.target
      row.target=value
      if(!Number.isFinite(delta)){display(row,value);continue}
      observe?.(row.id==='hp'?'health':row.id,delta,value)
      const event={row,value,delta}
      if(reduced.matches)announcements.push(land(event))
      else launch(event)
    }
    announce(announcements)
  }
  function tick(dt){
    for(const row of rows){
      const queue=row.flashes
      for(const flash of queue){
        flash.age+=dt
        if(flash.age>.68&&!reduced.matches)flash.node.style.opacity=Math.max(0,(.94-flash.age)/.26)
      }
      while(queue[0]?.age>=.94)queue.shift().node.remove()
    }
    if(!flights.length)return
    for(const f of flights){
      f.t=Math.min(seconds,f.t+dt)
      position(f)
    }
    const announcements=[]
    while(flights.length&&(flights[0].t>=seconds||reduced.matches)){
      const flight=flights.shift()
      flight.icon.remove()
      announcements.push(land(flight))
    }
    announce(announcements)
  }
  window.addEventListener('resize',()=>{spaceDeltas();for(const f of flights)destination(f)})
  return {sync,reset,tick}
}
