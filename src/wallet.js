import * as T from 'three'
import {EQUIPMENT} from './play/catalog.js'

export const slotOf=id=>typeof id==='string'&&Object.hasOwn(EQUIPMENT,id)?EQUIPMENT[id].slot:null
const validPoint=at=>!!at&&Number.isFinite(at.x)&&Number.isFinite(at.z)&&Number.isFinite(at.level??0)

function sourceOf(value){
  if(!value)return ''
  if(typeof value==='string')return value
  if(value.ownerId)return 'owner:'+value.ownerId
  if(value.shrub)return 'shrub:'+value.key
  if(value.source)return value.source
  if(value.market)return 'stock:'+value.id
  if(value.branch)return 'branch'
  if(value.find&&value.home)return ['find',value.id,value.home.x,value.home.z,value.home.level||0].join(':')
  if(value.home)return 'npc:'+[value.guest||value.outfit,...(Array.isArray(value.home)?value.home:[value.home.x,value.home.z])].join(':')
  return value.id||value.name||''
}

// A slot owns the same physical instance from pickup to drop. Only stable
// identities cross the profile boundary. A borrowed activity tool never does.
export function wallet(enabled) {
  let karma,cash,time,collected,pending,item,active,loan,dropSite
  let change=null,landing=null,guard=null
  const slots={small:null,big:null},thanked=new Set()
  const save=()=>({cash,karma,small:slots.small?.id??null,big:slots.big?.id??null})
  function changed(type,before=cash,price=0,value=null,first=true){
    change?.(save(),{type,price,cashDelta:cash-before,source:sourceOf(value),id:value?.id||'',first})
    return true
  }
  function reset(){
    const before=cash??0
    karma=cash=time=0
    collected=false
    slots.small=slots.big=active=loan=pending=item=dropSite=null
    thanked.clear()
    changed('reset',before)
  }
  reset()
  function restore(snapshot,make){
    if(!enabled||!snapshot||!Number.isSafeInteger(snapshot.cash)||snapshot.cash<0||
       !Number.isSafeInteger(snapshot.karma))return false
    const order=['small','big']
    if(order.some(k=>snapshot[k]!=null&&slotOf(snapshot[k])!==k))return false
    const same=order.every(k=>(slots[k]?.id??null)===(snapshot[k]??null)),next={}
    for(const k of order){
      const id=snapshot[k]
      next[k]=!id?null:slots[k]?.id===id?slots[k]:make(id)
      if(id&&next[k]?.id!==id)return false
    }
    for(const k of order){
      if(slots[k]&&slots[k]!==next[k])slots[k].state='spent'
      slots[k]=next[k]
      if(slots[k])Object.assign(slots[k],{state:'taken',claimed:true})
    }
    if(!same)active=slots.small?'small':slots.big?'big':null
    cash=snapshot.cash;karma=snapshot.karma
    return true
  }
  function canEquip(id,point){
    const key=slotOf(id)
    return !!(enabled&&!loan&&!time&&key&&(!slots[key]||validPoint(point)))
  }
  function ground(prop,{x,z,level=0}){
    Object.assign(prop,{x,z,level,age:0,reveal:0,state:'ground',walkBlocked:true})
  }
  function equip(prop,point){
    if(!prop||!canEquip(prop.id,point))return false
    const key=slotOf(prop.id),old=slots[key]
    if(old===prop)return false
    if(old)ground(old,point)
    prop.state='taken';prop.claimed=true
    slots[key]=prop;active=key
    return true
  }
  function commit(){
    const picked=item,kind=pending,before=cash,point=dropSite
    item=pending=dropSite=null
    if(kind==='token'){
      collected=true
      if(guard?.('token',kind)===false)return true
      cash++
      return changed(kind,before,0,'token')
    }
    if(picked.state!=='ground')return false
    const first=!picked.claimed
    if(kind==='return'){
      picked.state='returned'
      karma++
    }else{
      const found=picked.find||picked.claimed
      if(!picked.supply&&picked.id!=='wallet'){
        const site=landing&&slots[slotOf(picked.id)]?landing(picked):point
        if(!equip(picked,site))return false
      }else{
        const amount=picked.id==='coins'?15:picked.id==='wallet'?5:0
        if(amount&&guard?.(sourceOf(picked),kind)!==false)cash+=amount
        picked.state='taken';picked.claimed=true
      }
      if(!found)karma--
    }
    if(kind==='claim'&&picked.supply&&before===cash)return true
    return changed(kind,before,0,picked,first)
  }
  return {
    replaces(prop){return !!slots[slotOf(prop.id)]},
    walkOver(prop){
      if(!prop||prop.walkBlocked||loan||this.replaces(prop)||!this.start('claim',prop))return false
      // Resolve through the normal receipt and inventory path without a crouch.
      const held=active
      time=0
      const ok=commit()
      if(held)active=held
      return ok
    },
    reset,save,restore,canEquip,
    onChange(fn){change=fn},
    claimGuard(fn){guard=fn},
    setLanding(fn){landing=fn},
    dropPoint(){return landing?.()??null},
    borrow(prop){loan=prop},
    get loan(){return loan},
    get small(){return slots.small},
    get big(){return slots.big},
    get equipped(){return (loan||slots[active])?.id},
    get equipment(){return loan||slots[active]},
    get item(){return item},
    get pending(){return pending},
    get summary(){return 'Karma '+karma+' · Cash '+cash},
    get picking(){return time>0},
    get collected(){return collected},
    get cash(){return cash},
    get karma(){return karma},
    get progress(){return 1-time/(item?.62:.8)},
    cycle(){
      if(loan||time||!slots.small&&!slots.big)return false
      active=!active&&slots.small?'small':active!=='big'&&slots.big?'big':null
      return true
    },
    rewardAvailable(person){return !thanked.has(person)},
    social(hug,person){
      if(!hug)karma--
      else if(!thanked.has(person)){karma++;thanked.add(person)}
      else return false
      return changed('social',cash,0,person)
    },
    reward(amount,source){
      if(!Number.isSafeInteger(amount)||amount<=0||!Number.isSafeInteger(cash+amount))return false
      if(guard?.(sourceOf(source),'reward')===false)return false
      cash+=amount
      return changed('reward',cash-amount,0,source)
    },
    // Validate the full exchange before changing either the balance or world.
    spend(price,prop=null,point=null,sku=null){
      if(!enabled||time||!Number.isSafeInteger(price)||price<=0||price>cash)return false
      if(prop&&(prop.state!=='stock'||!prop.market||!equip(prop,point)))return false
      cash-=price
      return changed('spend',cash+price,price,prop||(sku?{id:sku,source:'counter:'+sku}:null))
    },
    equipBranch(prop){
      return !!(prop&&equip(prop,slots[slotOf(prop.id)]?landing?.():null)&&changed('claim',cash,0,prop))
    },
    drop(point){
      if(!active||loan||time||!validPoint(point))return false
      const prop=slots[active]
      ground(prop,point)
      slots[active]=active=null
      return changed('drop',cash,0,prop,false)
    },
    // A thrown item leaves the inventory now. Its mesh stays in flight until
    // the local simulation settles it or breaks it. A second tap cannot reuse it.
    throwItem(prop){
      if(!active||loan||time||prop!==slots[active]||!['brick','bottle'].includes(prop.id))return false
      prop.state='flight'
      slots[active]=active=null
      return changed('throw',cash,0,prop,false)
    },
    start(kind='token',drop=null){
      if(!enabled||time)return false
      if(kind==='token'){if(collected||drop)return false}
      else if(!['claim','return'].includes(kind)||drop?.state!=='ground'||
        (!drop.owner&&!(kind==='claim'&&drop.find)))return false
      if(kind==='claim'&&!drop.supply&&drop.id!=='wallet'){
        dropSite=slots[slotOf(drop.id)]?(landing?landing(drop):drop):null
        if(!canEquip(drop.id,dropSite))return false
      }
      item=drop
      pending=kind
      time=drop?.62:.8
      return true
    },
    cancel(){time=0;pending=item=dropSite=null},
    tick(dt){
      if(!time)return false
      time=Math.max(0,time-dt)
      if(time)return false
      return commit()
    }
  }
}

// One stylised token on existing pavement. Render only on the nearby street.
export function tokenPickup(scene, player, balance) {
  const token = new T.Mesh(new T.CylinderGeometry(.17,.17,.055,12).rotateX(Math.PI/2),
    new T.MeshLambertMaterial({color:0xffc151,emissive:0x663704}))
  scene.add(token)
  let x=2,z=10.64
  let y=.46,speed=0
  function range(){ return Math.hypot(x-player.x,z-player.z) }
  return {
    mesh:token,
    reset(){x=2;z=10.64;y=.46;speed=0},
    nudge(dx,dz){
      if(range()>.35 || balance.picking || balance.collected)return
      const nx=x+dx*.68,nz=z+dz*.68
      if(Math.hypot(nx-2,nz-10.64)<.48){x=nx;z=nz}
    },
    close(){ return !balance.collected && !balance.picking && range()<1.42 },
    update(dt,street){
      if(y>.045){
        speed-=9.8*dt
        y=Math.max(.045,y+speed*dt)
      }
      token.visible = street && !balance.collected
      if (!token.visible) return
      token.rotation.x = -Math.PI/2
      const t = balance.pending==='token' ? balance.progress : 0
      const bend = Math.sin(Math.PI*t)
      const lift = T.MathUtils.smoothstep(t,.32,.94)
      token.rotation.x+=lift*Math.PI/2
      token.scale.setScalar(1-lift*.83)
      token.position.set(x+(player.x-x)*lift,y+1.15*lift,z+(player.z-z)*lift)
      if (balance.pending!=='token') return
      player.g.rotation.y = Math.atan2(x-player.x,z-player.z)
      player.body.position.y -= .17*bend
      player.trunk.rotation.x += .74*bend
      for(const arm of player.limbs) {
        arm.arm.rotation.x -= .48*bend
        arm.knee.rotation.x += 1.03*bend
        arm.hip.rotation.x -= .5*bend
      }
    },
  }
}
