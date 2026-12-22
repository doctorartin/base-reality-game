export const world={places:[]}
let prior,count=-1,lookup
export function shared(id){
  if(prior!==world.places||count!==world.places.length){
    prior=world.places;count=prior.length
    lookup=new Map(prior.filter(p=>p.status!=='removed').map(p=>[p.id,p]))
  }
  return lookup.get(id)
}
