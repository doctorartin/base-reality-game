// One interaction per planted box or accessible hedge clump. Keep the
// physical anchor separate from the carried item, which can be dropped.
export function shrubs(player,items,scene){
  const originals=items.filter(item=>item.find)
  const spent=new Set()
  let plants=[]
  function spot(x,z,box,searchMask=box?.searchMask){
    const u=Math.round(x*100),v=Math.round(z*100)
    const source=originals[Math.abs(u+7*v)%originals.length]
    const key=u+':'+v
    const item={key,searchMask,bin:box?.kind==='bin',id:source.id,label:source.label,level:0,age:2,find:true,shrub:true,state:'ground'}
    const supply=box?.reward||['armor','kit','coins'][Math.abs((u*31)^(v*47))%7]
    if(supply)Object.assign(item,{supply:true,id:supply,label:{armor:'Body armor',kit:'First aid kit',coins:'Coin pouch'}[supply]})
    item.container=box
    const plant={x,z,box,item}
    if(box?.kind==='planter'){
      // Long pots can fill the frame even when the nearest lip is hidden.
      // Sample only the player's side. The same collision box still
      // bounds the walk-up, and each point must pass both visibility rays.
      plant.rim=[]
      for(const side of [-1,1])for(const fraction of [-.4,0,.4]){
        const y=box.h+.01
        plant.rim.push({x:x+side*(box.w/2+.06),z:z+fraction*box.d,y,item,sideX:side},
                       {x:x+fraction*box.w,z:z+side*(box.d/2+.06),y,item,sideZ:side})
      }
    }
    plants.push(plant)
  }
  // Keep the tap bound to one real source while walking. Exhausted clumps
  // still occupy their own angle so searching again cannot farm a neighbour.
  function nearby(visible,range=.74,previous=null,locked=null){
    let best=null,score=Infinity
    for(const p of plants){
      const {box:b,item}=p
      if(locked&&item!==locked)continue
      if(b){
        if(b.available&&!b.available(player))continue
        if(b.broken||b.districtProp?.covered||Math.abs(player.x-b.x)>range+b.w||Math.abs(player.z-b.z)>range+b.d)continue
        const dx=player.x-b.x,dz=player.z-b.z
        p.x=b.x+Math.max(-b.w/2-.06,Math.min(b.w/2+.06,dx))
        p.z=b.z+Math.max(-b.d/2-.06,Math.min(b.d/2+.06,dz))
      }
      let d=(player.x-p.x)**2+(player.z-p.z)**2
      if(d>range*range)continue
      let angle=visible(p)
      const limit=locked?.46:.31
      if(angle===null||angle>limit){
        if(!p.rim)continue
        let hit=null
        for(const q of p.rim){
          if(q.sideX&&(player.x-b.x)*q.sideX<b.w/2||
             q.sideZ&&(player.z-b.z)*q.sideZ<b.d/2)continue
          const gap=(player.x-q.x)**2+(player.z-q.z)**2
          if(gap>range*range)continue
          const a=visible(q)
          if(a===null||a>limit||hit&&a>=angle)continue
          hit=q;angle=a;d=gap
        }
        if(!hit)continue
        p.x=hit.x;p.z=hit.z
      }
      const value=angle+Math.sqrt(d)*.012-(previous===item?.009:0)
      if(value>=score)continue
      score=value
      best=p
    }
    if(!best||spent.has(best.item.key))return null
    const {item,x,z}=best
    item.x=x;item.z=z
    if(item.bin){
      const b=best.box,s=b.stance
      if(b.mask)item.searchMask=b.mask()
      // Only approach the front from the street side. No pulling a
      // nearby player around or through the bin from behind.
      item.stance=s&&(player.x-s.x)*(s.x-b.x)+(player.z-s.z)*(s.z-b.z)>.08?s:null
    }
    item.score=score
    return item
  }
  function focus(visible,previous,locked){
    return nearby(visible,5.4,previous,locked)
  }
  function equip(item){
    if(!item.shrub||spent.has(item.key))return
    spent.add(item.key)
    if(item.supply)return
    // Only completed searches create carryable instances. Share the
    // original geometry and texture, never an active outline.
    const source=originals.find(o=>o.id===item.id).mesh
    item.mesh=source.clone(false)
    item.mesh.material=source.material.clone()
    scene.add(item.mesh)
    items.push(item)
  }
  function reset(){
    for(let i=items.length-1;i>=0;i--){
      const item=items[i]
      if(!item.shrub)continue
      item.mesh.removeFromParent()
      item.mesh.material.dispose()
      items.splice(i,1)
    }
    spent.clear()
    for(const {item} of plants){
      item.state='ground';item.claimed=false;item.age=2;item.level=item.reveal=0
      delete item.mesh
    }
  }
  return {nearby,focus,equip,reset,
    planters(boxes=[]){
      plants=plants.filter(p=>p.box?.kind!=='planter')
      for(const b of boxes)if(b.kind==='planter')spot(b.x,b.z,b)
    },
    attach(bins){
      if(!originals.length||!bins.length)return
      const mounted=new Set(bins)
      for(const b of bins)spot(b.x,b.z,b)
      return ()=>{plants=plants.filter(p=>!mounted.has(p.box))}
    },
    park(points,bins=[]){
      for(const [x,z,mask] of points)spot(x,z,null,mask)
      for(const b of bins)spot(b.x,b.z,b)
    }
  }
}
