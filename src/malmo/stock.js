// Price list local to the stall on the walk to Ebbas hus. No persistence,
// currency conversion, URL state or new rewards.
export const shelf=Object.freeze({
  cap:{name:'Gucci cap',price:100},
  gold:{name:'Golden handgun',price:2000},
  suit:{name:'Adidas-style tracksuit',price:50}
})
export function sales(balance,item,wear){
  const owned=new Set(),worn=new Set()
  function purchase(id){
    if(!Object.hasOwn(shelf,id))return 'unavailable'
    if(owned.has(id))return 'owned'
    const {price}=shelf[id]
    if(balance.cash<price)return 'funds'
    const spot=id==='gold'&&balance.small?balance.dropPoint():null
    if(id==='gold'&&!balance.canEquip('pop',spot))return 'full'
    const prop=id==='gold'?item():null
    if(!balance.spend(price,prop,spot,id))return 'busy'
    owned.add(id)
    if(!prop){worn.add(id);wear(id,true)}
    return 'bought'
  }
  function toggle(id){
    if(id==='gold'||!owned.has(id))return false
    const value=!worn.has(id)
    if(value)worn.add(id)
    else worn.delete(id)
    wear(id,value)
    return true
  }
  function reset(){
    for(const id of worn)wear(id,false)
    owned.clear();worn.clear()
  }
  return {purchase,toggle,reset,has:id=>owned.has(id),on:id=>worn.has(id)}
}
