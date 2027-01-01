// Test-only steering through the game controller. Never move or replace a body.
G.crossRoad=(waypoints,power=1,cruise=16,limit=1200)=>{
 const m=G.hot.vehicle.occupied,dt=2/90
 if(!m||!G.savedPose()[2])throw Error('Test car left')
 let travel=0,maxStep=0,maxAltitude=0,stuck=0,n=0,previous=!!G.created.current?.regional
 const speeds=[],path=[],target=waypoints.at(-1),sign=Math.sign(power)
 let i=0
 for(;n<limit;n++){
   const [px,pz]=G.coord(m),[ax,az]=waypoints[i]
   const left=Math.hypot(ax-px,az-pz)
   if(i===waypoints.length-1&&left<1.6)break
   if(left<Math.max(4,Math.abs(m.speed)*.58)&&i<waypoints.length-1)i++
   const [x,z]=G.point(waypoints[i]),dx=x-m.x,dz=z-m.z
   const goal=Math.atan2(-sign*dz,sign*dx)
   const change=goal-m.angle
   const diff=Math.atan2(Math.sin(change),Math.cos(change))
   const steer=Math.max(-.55,Math.min(.55,-sign*diff*1.6))
   const gas=sign*m.speed>cruise?0:power
   const u=m.x,v=m.z
   G.hot.vehicle.update(dt,steer,gas)
   G.hot.malmo.field.update(...G.where())
   G.created.tick(dt,false)
   if(!(n%3))targets(dt*3)
   const d=Math.hypot(m.x-u,m.z-v)
   const inside=!!G.created.current?.regional
   if(inside!==previous){
     speeds.push([m.speed,...G.coord(m),inside])
     previous=inside
   }
   travel+=d;maxStep=Math.max(maxStep,d);maxAltitude=Math.max(maxAltitude,Math.abs(m.alt||0))
   if(n%45===0)path.push([...G.coord(m),m.speed,m.angle].map(a=>+a.toFixed(2)))
   if(d<.003){if(++stuck>30)break}else stuck=0
 }
 const pos=G.coord(m)
 return {n,total:travel,position:pos,remaining:Math.hypot(target[0]-pos[0],target[1]-pos[1]),maxStep,maxAltitude,speeds,path,body:G.savedPose()[2],seated:G.hot.vehicle.occupied===m,finalSpeed:m.speed}
}
