import {fieldPose} from '../central/field-motion.js'
import {observe,expressionPose,react} from '../human/state.js'
import {actor,pose} from '../people.js'
import {action,choice} from '../interaction.js'
import {from} from '../stockholm/geometry.js'
import {bearing,xz,stallPoint} from './places.js'
import {shelf,sales} from './stock.js'
import {cap,merchandise,sling,wardrobe} from './stall-art.js'

const {PI,sin,cos,min,abs,atan2,hypot}=Math
// Set back from the north walking line across Stortorget. An approaching
// player can carry straight on to Kyrkogatan without entering a dialog.
const [east,south,a]=stallPoint,angle=a+bearing
const world=(u,v)=>{
  const [x,z]=xz(...from(east,south,a,u,v))
  return {x,z}
}
const pos=world(0,0),behind=world(0,-.856)
const samples=[-1,-.75,-.5,-.25,0,.25,.5,.75,1].map(u=>world(u,.29))
const money=n=>'$'+n.toLocaleString('en-US')
function display(el,list,balance,update,release){
  const sheet=el('stall'),note=el('stallReceipt')
  const rows=sheet.querySelectorAll('button[data-sale]')
  function refresh(text='',warn=false){
    el('marketCash').textContent=money(balance.cash)
    note.textContent=text||'Items stay with you until you reset this run.'
    note.classList.toggle('low',warn)
    for(const row of rows){
      const id=row.dataset.sale,{name,price}=shelf[id]
      const done=list.has(id),wearing=list.on(id)
      const op=done?(id==='gold'?'Owned':wearing?'Remove':'Wear'):'Buy'
      const priceTag=done?(id==='gold'?'Purchased':wearing?'Wearing':'Owned'):money(price)
      row.dataset.state=done?'owned':(!warn||balance.cash>=price)?'ready':'short'
      row.querySelector('span').textContent=priceTag
      row.querySelector('em').textContent=op
      row.setAttribute('aria-label',op+' '+name+' · '+priceTag)
      row.disabled=id==='gold'&&done
    }
    update()
  }
  for(const row of rows)row.onclick=()=>{
    if(!sheet.open)return
    const id=row.dataset.sale,{name,price}=shelf[id]
    if(list.toggle(id))return refresh((list.on(id)?'Wearing ':'Removed ')+name+'.')
    switch(list.purchase(id)){
      case 'bought':
        return refresh((id==='gold'?'Equipped ':'Wearing ')+name+' · '+money(price)+' spent.')
      case 'funds':return refresh('Need '+money(price-balance.cash)+' more for the '+name+'.',true)
      case 'full':return refresh('Make room nearby to drop your small item.',true)
      case 'owned':return refresh('Already purchased.')
      default:return refresh('Finish your current action first.',true)
    }
  }
  sheet.addEventListener('close',release)
  sheet.onclick=e=>{
    if(e.target!==sheet)return
    const r=sheet.getBoundingClientRect()
    if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)sheet.close()
  }
  el('marketClose').onclick=()=>sheet.close()
  return {
    show(){release();refresh();sheet.showModal()},
    reset(){if(sheet.open)sheet.close();list.reset()},
    get open(){return sheet.open}
  }
}

export function market(scene,player,balance,props,el,release,update){
  const kit=wardrobe(player)
  const list=sales(balance,props.marketItem,kit.equip)
  const panel=display(el,list,balance,update,release)
  const menu=choice(pos,action('browse','Browse stall'),null,'Stortorget')
  let table,dealer,t=0
  function mount(){
    table=merchandise()
    scene.add(table)
    table.position.set(pos.x,0,pos.z)
    table.rotation.y=angle
    dealer=actor(scene,13,behind.x,behind.z,angle)
    const hat=cap()
    hat.position.set(0,.122,-.006)
    dealer.staff=true
    dealer.head.add(hat)
    sling(dealer)
    dealer.g.name='Stortorget · vendor'
  }
  function nearby(){
    return !player.swimming&&!player.rooftop&&Math.abs(player.level||0)<.49&&hypot(player.x-pos.x,player.z-pos.z)<4.275
  }
  function select(centre,aim,yaw){
    if(!table?.visible||!nearby())return
    const dx=pos.x-player.x,dz=pos.z-player.z
    if(!aim&&-dx*sin(yaw)-dz*cos(yaw)<.24*hypot(dx,dz))return
    let best=centre(behind,1.268,.607)
    for(const pt of samples)best=min(best,centre(pt,.755,.614))
    if(best<(aim?.119:.164))return best
  }
  function tick(dt,street,gaze){
    kit.follow(gaze)
    const d=hypot(player.x-pos.x,player.z-pos.z)
    if(!street||d>73){
      if(table)table.visible=dealer.g.visible=false
      return
    }
    if(!table)mount()
    table.visible=dealer.g.visible=true
    if(d>22&&t>.01)return
    t+=dt
    const dx=player.x-dealer.x,dz=player.z-dealer.z
    const turn=Math.atan2(dx*cos(angle)-dz*sin(angle),dz*cos(angle)+dx*sin(angle))
    const faced=d<6.12&&abs(turn)<1.76
    dealer.t=t
    dealer.angle=angle+(faced?turn*.138:.046*sin(t*.71))
    dealer.detail(d>9,d<13)
    if(faced&&!dealer.mind.near&&dealer.mind.clock-dealer.mind.lastVisit>5&&d<3.6)
      react(dealer,'greet',1.45,player.x,player.z)
    observe(dealer,player,d,dt,()=>faced)
    pose(dealer)
    fieldPose(dealer,dt,d<9)
    expressionPose(dealer,dt)
    const stock=faced?.06:Math.max(0,sin(.873*t))**2
    dealer.trunk.rotation.x+=.22*stock
    dealer.trunk.rotation.y+=.16*stock*sin(t*2.1)
    dealer.head.rotation.x+=stock*.24
    const arm=dealer.limbs[1]
    arm.arm.rotation.x-=.453+.39*stock
    arm.elbow.rotation.x-=.414+.216*sin(t*2.7)+.21*stock
    arm.elbow.rotation.z+=.073+.25*stock*sin(2*t)
  }
  return {
    select,menu,tick,get mesh(){return table},get open(){return panel.open},
    show(){if(nearby()&&!panel.open)panel.show()},
    reset(){panel.reset();if(dealer){dealer.mind.lastVisit=-20;dealer.mind.near=false}}
  }
}
