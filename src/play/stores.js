import {action,choice} from '../interaction.js'
import {sound} from '../soundscape.js'
import {EQUIPMENT,GOODS,PROPS,SHOPS} from './catalog.js'
import {fits} from '../rooms/level-plan.js'
import {locality,shopTitle} from '../creator/locality.js'
import {fitCounter} from './counter-plan.js'
import {armorer} from './armorer.js'
import {storefront} from './shop-art.js'
import districts from './districts.json' with {type:'json'}

export const cityShops=Object.values(districts).flatMap(d=>d.shops)
const byHouse=new Map(cityShops.map(q=>[q.id,q]))
const {hypot,abs,cos,sin}=Math
const tag=(kind,price)=>GOODS[kind].label+' · $'+price

// One use of an eligible display = one checked transaction. Do not construct
// stock (or start charging) while a previous object lacks a free landing.
export function buy(id,{gear,balance,props,vitals,consume,notify}){
  if(!Object.hasOwn(GOODS,id)||gear.occupied||gear.firing||balance.picking||balance.loan)return false
  const {price,label,hp,armor,slot}=GOODS[id]
  if(vitals().hp<=0)return false
  if(hp&&vitals().hp>=100){notify('Health full',1300);return false}
  if(armor&&vitals().armor>=100){notify('Armor full',1300);return false}
  if(slot&&balance[slot]?.id===id){notify('Already carrying '+label,1500);return false}
  if(balance.cash<price){notify('Need $'+(price-balance.cash)+' more for '+label,2100);return false}
  const at=slot&&balance[slot]?gear.dropPoint():null
  if(slot&&!balance.canEquip(id,at)){notify('Make room to swap your gear',2000);return false}
  const stock=slot?props.make(id):null
  if(slot&&!stock)return false
  if(!balance.spend(price,stock,at,id)){
    if(stock)props.discard(stock)
    notify('Couldn’t complete the purchase',1800);return false
  }
  consume(hp||0,armor||0)
  return true
}

export function stores(ctx){
  const {outside,player:p,props,gear,homes,notify}=ctx
  const guard=armorer(ctx),art=storefront(outside.scene,p,guard),loaded=new Set(),fronts=[]
  const local=new Map(),placed=new Map(),cargo=new WeakSet()
  let current=null,focus=null,cooldown=0
  function place(o,key){
    const row={...o,id:o.kind,key}
    return Object.hasOwn(EQUIPMENT,o.kind)?props.place(row):gear.place(row)
  }
  function city(name){
    if(loaded.has(name))return
    loaded.add(name)
    for(const [i,row] of districts[name].world.entries())place(row,name+':street:'+i)
    for(const car of outside.fleet)if(car.kind==='forklift'&&!car.place&&car.home&&!cargo.has(car)){
      const {x,z,angle}=car.home
      if(!Number.isFinite(x+z+angle))continue
      cargo.add(car)
      place({kind:'crate',x:x+2.45*cos(angle),z:z-2.45*sin(angle),yaw:angle},'dock:'+x+':'+z)
    }
  }
  function attach(asset){
    if(!asset.play)return ()=>{}
    const remove=[]
    for(const row of [...asset.play.items,...asset.play.props]){
      const [x,z]=asset.world(row.x,row.z)
      const yaw=asset.angle+(row.turn||0)*Math.PI/180
      const key='street:'+asset.place.id+':'+row.id
      remove.push(place({x,z,kind:row.kind,yaw},key))
    }
    const names=asset.play.shops.map(row=>{
      const [x,z]=asset.world(row.x,row.z),[u,v]=asset.world(row.door.x,row.door.z)
      return {...row,x,z,title:asset.site?shopTitle(locality(asset.site),row.kind):'',place:asset.place.id,door:{x:u,z:v}}
    })
    local.set(asset,names)
    return ()=>{for(const drop of remove)drop();local.delete(asset)}
  }
  function room(a){
    const b=a.b
    if(b.shopChecked)return
    b.shopChecked=true
    const site=b.asset?local.get(b.asset)?.find(s=>s.house===b.houseIndex):byHouse.get(b.id)
    if(!site||!a.plan)return
    const slot=site.slot||site.door.slot
    const door=b.doors.find(d=>d.slot===slot)
    if(!door||b.authored?.length)return
    const plan=fitCounter(b,a.plan,site.kind)
    if(!plan)return
    b.counter=plan
    plan.door=door
    plan.title=site.title??SHOPS[site.kind].label
    plan.shopKey=site.place?site.place+":"+site.id:site.id
    for(const item of plan.items)item.menu=choice(item,action('purchase',tag(item.id,GOODS[item.id].price)))
  }
  function indoor(a){
    // Occasional utility or furnishing beside a lobby wall. Use only a
    // tested empty bay. Authored content keeps every original interaction.
    const {b,plan}=a
    if(placed.has(b.id)||b.counter||b.authored?.length||b.recess||b.asset)return
    if(placed.size>=24)return
    let seed=0
    for(const c of b.id)seed=(seed*31+c.charCodeAt(0))>>>0
    const kind=['chair','extinguisher','vending','bottle','chair','toolkit','table','crate'][seed%8]
    const dim=PROPS[kind],pad=dim?hypot(dim.w,dim.d)/2+.24:.5
    for(const step of [2.4,3.8,5.25,6.45])for(const side of [-1,1]){
      const at=plan.world((side>0?plan.right:-plan.w)+side*step,1.08)
      if(!a.within(at.x,at.z,b.base)||!fits(b.section?.(0)||b,at.x,at.z,pad)||
        a.live.step(at.x,at.z,b.base,pad)!==b.base||
        !b.clear(at.x,at.z,b.base,pad)||b.doors.some(o=>hypot(o.x-at.x,o.z-at.z)<3))continue
      let free=true
      for(const path of plan.paths.values())for(let j=1;j<path.length;j++){
        const [u,v]=path[j-1],[x,z]=path[j],n=Math.ceil(hypot(u-x,v-z)/.38)||1
        for(let i=0;i<=n;i++){
          const q=plan.world(u+(x-u)*i/n,v+(z-v)*i/n)
          if(hypot(q.x-at.x,q.z-at.z)<pad+.79)free=false
        }
      }
      if(!free)continue
      placed.set(b.id,place({kind,...at,level:b.base,yaw:plan.angle-side*Math.PI/2},'indoor:'+b.id))
      return
    }
    if(!placed.has(b.id))placed.set(b.id,null)
  }
  function tick(dt,hidden){
    cooldown=Math.max(0,cooldown-dt)
    fronts.length=0
    let visible=null
    if(!hidden)for(const a of homes.active.values()){
      room(a)
      const q=a.b.counter
      if(!q)continue
      if(a===homes.inside&&abs(p.level-a.b.base)<2)visible=q
      else if(!homes.inside&&hypot(q.door.x-p.x,q.door.z-p.z)<16){
        fronts.push(q)
        if(hypot(q.door.x-p.x,q.door.z-p.z)<4.35)visible=q
      }
    }
    if(homes.inside&&!hidden)indoor(homes.inside)
    current=homes.inside&&homes.inside.b.counter===visible?visible:null
    if(focus&&!current?.items.includes(focus))highlight(null)
    art.tick(dt,visible,fronts)
    guard.tick(current)
    if(focus&&guard.locked(current))highlight(null)
  }
  function highlight(item){
    if(focus===item)return
    if(focus)focus.lift=0
    if(item)item.lift=.064
    focus=item
  }
  function eligible(o){
    if(!current||guard.locked(current)||!current.items.includes(o)||gear.occupied||gear.firing||ctx.balance.loan||!homes.visible(o))return false
    const x=p.x-o.x,z=p.z-o.z
    return abs(p.level-o.level)<.47&&hypot(x,z)<2.57&&x*current.fx+z*current.fz>.29
  }
  function select(centre,aim,yaw){
    if(!current)return null
    let best=null,score=Infinity
    for(const o of current.items){
      if(!eligible(o))continue
      const dx=o.x-p.x,dz=o.z-p.z,d=hypot(dx,dz)
      if(!aim&&-dx*sin(yaw)-dz*cos(yaw)<.04)continue
      const delta=centre(o,o.level+1.01,.42)
      if(aim&&(delta===null||delta>.147))continue
      const angle=Math.min(.52,abs(delta??Infinity))
      const q=(aim?angle:angle*.42)+d*.08-(o===focus?.016:0)
      if(q<score){score=q;best=o}
    }
    return best
  }
  let shoulder=0
  // Look over the right shoulder within the browsing aisle. The stock
  // remains visible and the ordinary room camera still sweeps for walls.
  function frame(cam,yaw,dt,allowed){
    const q=current
    if(!q||!allowed||guard.locked(q)){shoulder=0;return}
    const x=p.x-q.anchor.x,z=p.z-q.anchor.z
    const front=x*q.fx+z*q.fz,side=abs(x*q.fz-z*q.fx)-q.span/2
    const c=cos(yaw),s=sin(yaw)
    const blend=v=>Math.max(0,Math.min(v,1))
    const weight=blend((q.fx*s+q.fz*c-.28)*2)*blend((3.1-front)*1.3)*blend((.95-side)*2)*blend(front*2)
    shoulder+=(weight-shoulder)*(1-Math.exp(-dt*11))
    if(shoulder<.001)return
    const k=shoulder,rear=1.22,offset=cam.aspect<.86?.53:.69
    const v=cam.position
    v.x+=k*(p.x+s*rear+c*offset-v.x)
    v.z+=k*(p.z+c*rear-s*offset-v.z)
    v.y+=k*(p.level+2.06-.7*(cam.rotation.x+.105)-v.y)
    cam.rotation.y+=k*Math.atan2(offset,rear+1.19)
    cam.rotation.x-=k*(.236+.66*(cam.rotation.x+.105))
  }
  function purchase(item){
    if(cooldown||!eligible(item))return false
    cooldown=.48
    if(!buy(item.id,ctx))return false
    sound.play('click')
    if(item.id==='armor')notify('Armor · '+ctx.vitals().armor,1500)
    else if(GOODS[item.id].slot)notify(GOODS[item.id].label+' equipped',1200)
    return true
  }
  function reset(){
    for(const release of placed.values())release?.()
    placed.clear();current=null;cooldown=0;highlight(null);art.enter(null);guard.reset()
  }
  function walkUp(kind){
    const row=districts.malmo.world.find(o=>o.kind===kind)
    if(!row)return
    // Approach along the frontage for movement rehearsals so the first
    // kick or push has room to travel. Keep the actual street objects fixed.
    const yaw=row.yaw+(kind==='cart'||kind==='football'?Math.PI/2:0)
    return {city:'malmo',x:row.x+Math.sin(yaw)*1.61,z:row.z+Math.cos(yaw)*1.61,door:row}
  }
  return {city,attach,guard,tick,select,highlight,purchase,frame,reset,walkUp,
    shops:()=>cityShops.concat(...local.values()),get current(){return current},get focus(){return focus}}
}
