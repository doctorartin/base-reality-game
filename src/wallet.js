import * as T from 'three'

// Local playtest counters only. No account, saving or monetary value.
export function wallet(enabled) {
  let karma,cash,time,collected,pending,equipment,item
  const thanked=new Set()
  function reset(){
    karma=cash=time=0
    collected=false
    pending=equipment=item=null
    thanked.clear()
  }
  reset()
  return {
    reset,
    rewardAvailable(person){return !thanked.has(person)},
    social(hug,person){
      if(!hug){karma--;return}
      if(!thanked.has(person)){karma++;thanked.add(person)}
    },
    get summary(){return 'Karma '+karma+' · Cash '+cash},
    get picking(){return time>0},
    get collected(){return collected},
    reward(amount){cash+=amount},
    get cash(){return cash},
    // The table uses the same unsaved game balance and the same single
    // held-item slot as collecting a find. Never replace a carried item.
    spend(price,prop=null){
      if(!enabled||time||!Number.isSafeInteger(price)||price<=0||price>cash)return false
      if(prop){
        if(equipment||prop.state!=='stock'||!prop.market)return false
        prop.claimed=true;prop.state='taken';equipment=prop
      }
      cash-=price
      return true
    },
    get karma(){return karma},
    equipBranch(item){if(!equipment&&!time)equipment=item},
    get equipped(){return equipment?.id},
    get equipment(){return equipment},
    get item(){return item},
    get pending(){return pending},
    drop({x,z,level=0}){
      if(!equipment||time)return false
      Object.assign(equipment,{x,z,level,age:0,reveal:0,state:'ground'})
      equipment=null
      return true
    },
    start(kind='token',drop=null){
      if(!enabled||time)return false
      if(kind==='token'){if(collected||drop)return false}
      else if(!['claim','return'].includes(kind)||drop?.state!=='ground'||(!drop.owner&&!(kind==='claim'&&drop.find)))return false
      item=drop
      pending=kind
      time=drop?.62:.8
      return true
    },
    cancel(){time=0;pending=item=null},
    tick(dt){
      if(!time)return false
      time=Math.max(0,time-dt)
      if(time)return false
      const picked=item,kind=pending
      item=pending=null
      if(kind==='token'){cash++;collected=true;return true}
      if(picked.state!=='ground')return false
      picked.state=kind==='return'?'returned':'taken'
      if(kind==='return')karma++
      else{
        if(!picked.find&&!picked.claimed)karma--
        picked.claimed=true
        if(picked.supply){if(picked.id==='coins')cash+=15;return true}
        if(picked.id==='wallet')cash+=5
        else{
          if(equipment?.find){
            if(equipment.market)Object.assign(equipment,{x:picked.x,z:picked.z,level:picked.level||0,age:0,reveal:0})
            equipment.state=equipment.shrub?'spent':'ground'
          }
          equipment=picked
        }
      }
      return true
    },
    get progress(){return 1-time/(item?.62:.8)},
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
