import {dist,eligible,unobstructed,arcadeReach,reach} from './motion.js'
import {intersects} from './layout.js'

// One short, visible, straight approach. No route search, steering or retarget.
export function approachStep(order,player,people,walls,safe,visible,dt){
  const p=order.search||order.person,d=dist(player,p)
  if((order.left-=dt)<0||d>=arcadeReach+.08||
    (!order.search&&!eligible(p,people.some(q=>q.angry)))||
    !visible(p)||!unobstructed(player,p,walls))return 'Lost focus'
  // Use the ordinary contact check once in range. A final step towards
  // a fixed mark can be blocked even though the person is reachable.
  if(!order.search&&d<reach)return 'ready'
  const stop=order.search?.66:1.55
  if(d<=stop+.07)return 'ready'
  const goal=order.search?.stance||p
  const gap=goal===p?d:dist(player,goal)
  const length=Math.min(d-stop,gap,dt*3.45)
  order.dx=(goal.x-player.x)*length/gap
  order.dz=(goal.z-player.z)*length/gap
  const step=order.probe
  for(let i=1;i<=3;i++){
    step.x=player.x+order.dx*i/3
    step.z=player.z+order.dz*i/3
    if(!safe(step.x,step.z)||walls.some(b=>!b.broken&&intersects(b,step))||
      people.some(q=>q!==p&&q.g.visible&&q.action!=='fall'&&dist(q,step)<.61))return 'Path blocked'
  }
  return 'walking'
}
