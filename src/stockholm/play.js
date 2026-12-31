import {citySky} from './surfaces.js'
import {makeStockholm} from './model.js'
import {activity} from './life.js'
import {S} from './places.js'
import {level,limit} from './streets.js'

export const bounds=[S+limit[0],S+limit[2],S+limit[1],S+limit[3]]
export const ground=(x,z,last=0)=>level(x-S,z-S,last)
export async function districtPlay(outside,camera,vehicle,map){
  const city=await makeStockholm(outside.sky.material.map)
  const {scene,sky,people}=outside
  const firstSky=sky.material,stockSky=citySky(firstSky)
  const sun=scene.children.find(o=>o.isDirectionalLight)
  const ambient=scene.children.find(o=>o.isHemisphereLight)
  const start=sun.position.clone(),target=sun.target.position.clone()
  const shadow=sun.shadow
  const apron=city.objects
  const life=activity(city,outside,vehicle)
  outside.stockholm=city
  map.stock=city.map
  city.group.visible=false
  scene.add(city.group)
  let here=false,prev
  function select(on){
    if(here===on)return
    here=city.group.visible=on
    if(on){
      // stationWeather has already transitioned to neutral street light.
      prev={fog:scene.fog.clone(),sun:sun.color.clone(),power:sun.intensity,
        sky:ambient.color.clone(),ground:ambient.groundColor.clone(),hemi:ambient.intensity}
      scene.fog.color.setHex(0xb5cfe3);scene.fog.density=.00233
      ambient.color.setHex(0xbad9fc);ambient.groundColor.setHex(0xe8c3a2);ambient.intensity=1.9
      sun.color.setHex(0xffead0);sun.intensity=3.46
    }else{
      scene.fog.color.copy(prev.fog.color);scene.fog.density=prev.fog.density
      ambient.color.copy(prev.sky);ambient.groundColor.copy(prev.ground);ambient.intensity=prev.hemi
      sun.position.copy(start);sun.target.position.copy(target)
      sun.color.copy(prev.sun);sun.intensity=prev.power
    }
    sky.material=on?stockSky:firstSky
    sky.scale.setScalar(on?706/129:1)
    camera.near=on?.082:.045;camera.far=on?720:130;camera.updateProjectionMatrix()
    shadow.camera.far=on?240:210
    shadow.camera.updateProjectionMatrix()
    shadow.needsUpdate=true
  }
  function blocked(x,z){
    for(const m of city.fleet||[])if(Math.abs(m.x-S-x)<2.7&&Math.abs(m.z-S-z)<2.7){
      const dx=x+S-m.x,dz=z+S-m.z,s=Math.sin(m.angle),c=Math.cos(m.angle)
      if(Math.abs(dx*s+dz*c)<m.width*.5+1.35&&Math.abs(dx*c-dz*s)<m.length*.5+1.15)return true
    }
    for(const q of life.pool)if(Math.abs(q.level)<1.9&&(q.x-S-x)**2+(q.z-S-z)**2<1.78**2)return true
    return false
  }
  function update(p,dt){
    const x=p.x-S,z=p.z-S
    if((p.x-sun.target.position.x)**2+(p.z-sun.target.position.z)**2>35**2){
      sun.target.position.set(p.x,0,p.z)
      sun.position.set(p.x-51,76,p.z-65)
      shadow.needsUpdate=true
    }
    city.tick(x,z,dt,p,blocked)
    life.walk(x,z,dt)
  }
  function safe(x,z,y){
    return city.nav.clear(x-S,z-S,y)&&!(Math.abs(y)<1&&city.tram?.blocks(x-S,z-S,.33))
  }
  function terrain(x,z,y){
    return safe(x,z,y)&&Math.abs(ground(x,z,y)-y)<=.05
  }
  function free(x,z,y){
    return !apron.some(b=>!b.broken&&Math.abs((b.floor||0)-y)<.74&&Math.abs(x-b.x)<b.w*.5+.4&&Math.abs(z-b.z)<b.d*.5+.4)&&
      !people.some(p=>Math.abs((p.level||0)-y)<.82&&Math.hypot(p.x-x,p.z-z)<.88)
  }
  function landing(stop){
    // If a vehicle has been left at the pin, use the nearest open same-
    // level point. Never send the player through a floor or into the quay.
    for(let i=0;i<(stop.exact?1:6);i++)for(let j=0;j<(i?12:1);j++){
      const a=j*Math.PI/6,x=stop.spawn[0]+Math.cos(a)*i*.82,z=stop.spawn[1]+Math.sin(a)*i*.82
      if(!terrain(x,z,stop.y)||!free(x,z,stop.y))continue
      return {x,z,level:stop.y,angle:stop.yaw+Math.PI,pace:0,dive:0,swimming:false}
    }
    return null
  }
  function sight(a,b,endY){
    const d=Math.hypot(b.x-a.x,b.z-a.z)
    const n=Math.ceil(d/.33),startY=a.y??((a.level||0)+1.4)
    for(let i=1;i<n;i++){
      const t=i/n,h=startY+(endY-startY)*t
      if(city.nav.solid(a.x-S+(b.x-a.x)*t,a.z-S+(b.z-a.z)*t,h+.01,h-.01,.01))return false
    }
    return true
  }
  return {city,life,select,update,landing,terrain,free,safe,sight,apron}
}
