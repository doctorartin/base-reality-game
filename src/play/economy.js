// Same rules in memory and at the database boundary. The network has no
// "set balance", "set slot", supplied price, score or arbitrary credit command.
import {ACTIVITY,EQUIPMENT,GOODS} from './catalog.js'
import {shelf} from '../malmo/stock.js'
export const walletKeys=['cash','karma','small','big']
export const sameWallet=(a,b)=>walletKeys.every(k=>a?.[k]===b?.[k])
export const emptyWallet=()=>({cash:0,karma:0,big:null,small:null})
export const courseKey=r=>(r.place||r.city)+'/'+r.id+'@'+r.version
export const prize=(kind,score,previous=0)=>{
  const base=ACTIVITY[kind].reward
  const bonus=previous&&score>previous?base:0
  return {first:!previous,bonus,reward:(previous?base:3*base)+bonus}
}
export function command(prev,next,change){
  const {type,id,source,price}=change
  const c={type}
  const karma=next.karma-prev.karma
  if(type==='spend'){
    // The preexisting stall also sells clothing without equipping a tool.
    c.id=price===shelf.gold.price&&id==='pop'?'gold':id||
      (price===shelf.cap.price?'cap':price===shelf.suit.price?'suit':'')
  }else if(type==='social')c.delta=karma
  else if(type==='reward'&&source==='legacy-case')c.type='case'
  else if(type==='claim'){
    c.id=id
    if(karma===-1)c.taken=true
    if(['wallet','coins'].includes(id))c.source=source
  }else if(['drop','throw'].includes(type))c.id=id
  else if(!['return','token'].includes(type))return null
  return c
}
export function advance(before,ops,claimed=[],proofs={}){
  const next={...before},sources=new Set(claimed)
  const credit=(source,value)=>{
    if(sources.has(source))return
    sources.add(source)
    next.cash+=value
  }
  for(const c of ops){
    if(!c||typeof c!=='object'||Array.isArray(c))return null
    const id=typeof c.id==='string'?c.id:'',slot=Object.hasOwn(EQUIPMENT,id)&&EQUIPMENT[id].slot
    switch(c.type){
      case 'spend':{
        const good=Object.hasOwn(GOODS,id)?GOODS[id]:Object.hasOwn(shelf,id)?shelf[id]:null
        if(!good||next.cash<good.price)return null
        next.cash-=good.price
        if(slot)next[slot]=id
        if(id==='gold')next.small='pop'
        break
      }
      case 'return':next.karma++;break
      case 'social':
        if(c.delta!==-1&&c.delta!==1)return null
        next.karma+=c.delta
        break
      case 'drop':
      case 'throw':
        if(!slot||next[slot]!==id||c.type==='throw'&&!['brick','bottle'].includes(id))return null
        next[slot]=null
        break
      case 'enroll':
        if(!Object.hasOwn(proofs,c.ticket)||typeof c.ticket!=='string')return null
        credit('ticket:'+c.ticket,proofs[c.ticket]);break
      case 'case':credit('legacy-case',1000000);break
      case 'token':credit('token',1);break
      case 'claim':
        if(slot)next[slot]=id
        else if(id==='wallet'&&typeof c.source==='string'&&/^owner:(?:[1-9]\d{0,3}|street:\d{1,10})$/.test(c.source))credit(c.source,5)
        else if(id==='coins'&&typeof c.source==='string'&&/^shrub:-?\d{1,8}:-?\d{1,8}$/.test(c.source))credit(c.source,15)
        else if(!['armor','kit'].includes(id))return null
        if(c.taken===true)next.karma--
        break
      default:return null
    }
    if(!Number.isSafeInteger(next.cash)||!Number.isSafeInteger(next.karma)||next.cash<0||sources.size>3072)return null
  }
  return {wallet:next,collected:[...sources]}
}
