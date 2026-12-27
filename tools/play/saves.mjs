// Client lifecycle, real wallet and display purchase against isolated Worker
// storage. Only the stock meshes and the browser shell are stand-ins.
import assert from 'node:assert/strict'
import {setup} from '../creator/env.mjs'
import {wallet} from '../../src/wallet.js'
import {progression} from '../../src/play/progress.js'
import {buy} from '../../src/play/stores.js'
const {send}=setup()
globalThis.window=new EventTarget()
const tab=new Map()
globalThis.sessionStorage={setItem:(k,v)=>tab.set(k,v),getItem:k=>tab.get(k),removeItem:k=>tab.delete(k)}
const blank={cash:0,karma:0,big:null,small:null}
async function load(user,practice=false){
  const balance=wallet(true),notes=[],vitals={hp:40,armor:0}
  const props={make:id=>({id,market:true,find:true,state:'stock'}),discard:q=>q.state='spent'}
  let lost=false,space=true,offline=false
  const api=async(path,data)=>{
    if(offline)throw Error('Connection lost')
    const [status,value]=await send(path,user,data)
    if(status!==200)throw Object.assign(Error(JSON.stringify(value)),{status})
    if(lost&&path==='play/commit'){lost=false;throw Error('Receipt lost in transit')}
    return value
  }
  const notify=q=>notes.push(q)
  const progress=progression({api,balance,props,notify,update(){},practice,registered:()=>!!user})
  await progress.load()
  const ctx={balance,props,gear:{dropPoint:()=>space?{x:3,z:-2,level:0}:null},notify,vitals:()=>vitals,
    consume(hp,armor){vitals.hp=Math.min(100,vitals.hp+hp);vitals.armor=Math.min(100,vitals.armor+armor)}}
  const get=(prop,kind='claim')=>{
    assert.equal(balance.start(kind,prop),true)
    assert.equal(balance.start(kind,prop),false)
    assert.equal(balance.tick(1),true)
    assert.equal(balance.tick(1),false)
  }
  return {progress,balance,notes,api,vitals,buy:id=>buy(id,ctx),get,
    lose(){lost=true},offline(){offline=true},block(v){space=!v},
    async compare(){
      await progress.flush()
      const s=(await api('play/state')).state
      if(!s)return null
      assert.deepEqual(balance.save(),s.wallet)
      assert.ok(progress.saved)
      return s
    }}
}
const pouch=()=>({id:'coins',supply:true,shrub:true,find:true,key:'-4600:400',state:'ground'})
const lost=()=>({id:'wallet',ownerId:3,owner:{},state:'ground'})
const guest=await load(null)
guest.get(pouch())
assert.equal(guest.balance.cash,15)
assert.ok(guest.buy('bat'))
assert.equal(await guest.compare(),null)
assert.deepEqual((await load(null)).balance.save(),blank)
const first=await load('saga')
assert.equal(first.buy('armor'),false)
assert.match(first.notes.at(-1),/Need/)
first.get(pouch())
first.get(lost())
first.get(null,'token')
assert.equal(first.balance.karma,-1)
assert.ok(first.buy('food'))
assert.equal(first.vitals.hp,80)
assert.equal(first.buy('minigun'),false)
await first.api('profile',{handle:'Saga',color:'mint'})
await first.progress.enroll()
await first.compare()
assert.equal(first.balance.cash,16)
assert.equal(first.balance.reward(1000000,'legacy-case'),true)
assert.equal(first.balance.reward(1000000,'legacy-case'),false)
assert.equal(first.buy('armor'),true)
assert.equal(first.vitals.armor,50)
assert.equal(first.buy('paintball'),true)
assert.equal(first.buy('minigun'),true)
assert.equal(first.buy('minigun'),false)
first.block(true)
assert.equal(first.buy('grapple'),false)
first.block(false)
const previous=first.balance.big
assert.equal(first.buy('grapple'),true)
assert.equal(previous.state,'ground')
assert.deepEqual([previous.x,previous.z,previous.level],[3,-2,0])
first.balance.setLanding(()=>({x:1,z:2}))
first.get(previous)
first.balance.social(true,{})
const a=await first.compare()
assert.deepEqual(a.wallet,{cash:999186,karma:0,small:'paintball',big:'minigun'})
const second=await load('saga')
assert.deepEqual(second.balance.save(),a.wallet)
second.get(pouch())
second.get(lost())
second.get(null,'token')
assert.equal(second.balance.reward(1000000,'legacy-case'),false)
assert.equal(second.balance.cash,a.wallet.cash)
second.balance.reset()
second.progress.reset()
const b=await second.compare()
assert.equal(b.wallet.karma,-1)
assert.equal(b.wallet.big,'minigun')
second.lose()
assert.ok(second.buy('bow'))
await new Promise(resolve=>setImmediate(resolve))
assert.equal(tab.size,1)
const third=await load('saga')
assert.equal(third.balance.cash,b.wallet.cash-60)
assert.equal(third.balance.big.id,'bow')
await third.compare()
assert.equal(tab.size,0)
third.offline()
assert.ok(third.buy('coffee'))
await third.progress.flush().catch(()=>{})
const fourth=await load('saga')
assert.equal(fourth.balance.cash,b.wallet.cash-62)
const saved=await fourth.compare()
assert.equal(tab.size,0)
const test=await load('saga',true)
test.balance.reward(2000)
test.buy('puff')
assert.deepEqual((await load('saga')).balance.save(),saved.wallet)
console.log('PASS guest, enrollment, cash, karma, food, armor, no funds, slot exchange, no space, recoverable drop, dedup, respawn, lost receipt, unsent purchase and isolated practice.')
