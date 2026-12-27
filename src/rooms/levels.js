import {equipment,fits,localSection,partitions} from './level-plan.js'
import {levelArt} from './level-art.js'
export {floorPlan} from './level-plan.js'
const {abs,min,max,round,ceil,hypot}=Math
const smooth=x=>x*x*(3-2*x)
const cabDepth=(p,v)=>p.opposed?2.04-v:v
function carPoint(p,player){
  const [u,v]=p.local(player.x,player.z)
  return [u,cabDepth(p,v)]
}

// A single car. Both the hall and car gates close before travel and only
// open at a dock. Movement never assigns a rider's horizontal coordinates.
function elevator(b,p){
  const car={at:0,goal:0,y:b.base,open:1,riding:false,phase:'idle',exitPath:null}
  let elapsed=0,duration=0
  function go(k,ride){
    if(car.phase!=='idle'||k===car.at||k<0||k>p.topFloor)return
    car.phase='closing';car.riding=ride;car.goal=k
    duration=1.09+abs(k-car.at)*p.h/(abs(k-car.at)>4?13:3.5)
    elapsed=0
  }
  function update(dt,player,inBuilding){
    if(!inBuilding)car.exitPath=null
    if(car.phase==='idle')return
    const [u,v]=carPoint(p,player)
    const local=inBuilding&&abs(player.level-car.y)<.32
    const inside=local&&abs(u-p.cu)<p.shaft/2&&v> -p.shaft&&v<0
    if(!inside){car.riding=false;car.exitPath=null}
    if(car.phase==='closing'){
      // An empty car must never leave an occupant behind. Reopen if the
      // threshold or cab is occupied during an outstanding hall call.
      if(local&&abs(u-p.cu)<p.shaft/2&&abs(v)<.48||inside&&!car.riding){
        car.goal=car.at;car.riding=false;car.exitPath=null;car.phase='opening'
        return
      }
      car.open=max(0,car.open-dt/.46)
      if(!car.open)car.phase='moving'
    }else if(car.phase==='moving'){
      elapsed=min(duration,elapsed+dt)
      car.y=p.floor(car.at+(car.goal-car.at)*smooth(elapsed/duration))
      if(car.riding)player.level=car.y
      if(elapsed===duration){
        car.at=car.goal;car.phase='opening';car.riding=false
      }
    }else{
      car.open=min(1,car.open+dt/.46)
      if(car.open===1)car.phase='idle'
    }
  }
  function focus(player){
    if(car.phase!=='idle'||car.exitPath)return null
    const {u,v:depth,level:k}=p.locate(player.x,player.z,player.level),v=cabDepth(p,depth)
    if(k>p.topFloor||abs(u-p.cu)>p.shaft/2-.17||abs(player.level-p.floor(k))>.09)return null
    if(v>=0&&v<(p.opposed?.88:1.88)&&car.at!==k)return {label:'Call lift',run:()=>{
      const [x,z]=carPoint(p,player)
      if(abs(x-p.cu)<p.shaft/2-.17&&z>=0&&z<1.88&&abs(player.level-p.floor(k))<.09)go(k,false)
    }}
    if(v>-.52||v< -p.shaft+.15||car.at!==k)return null
    // A floor button is a request, never a saved destination coordinate.
    // Re-check the exact dock, rider and doors even for a deferred choice.
    const choose=stop=>{
      const roof=stop==='roof'&&!!p.hatch,n=roof?p.topFloor:stop
      const [x,z]=carPoint(p,player)
      if(!Number.isInteger(n)||n<0||n>p.topFloor||!roof&&n===k||car.at!==k||
        car.phase!=='idle'||car.exitPath||abs(x-p.cu)>=p.shaft/2-.17||z>-.52||
        z<=-p.shaft+.15||abs(player.level-car.y)>=.09)return false
      if(roof)car.exitPath=[p.cab,p.call,...p.route(p.topFloor)]
      if(n!==k)go(n,true)
      return true
    }
    const primary=p.hatch?'roof':k===p.topFloor?0:p.topFloor
    return {label:p.hatch?'Lift ↑ Roof':primary?'Lift ↑ Floor '+primary:'Lift ↓ Ground',
      run:()=>choose(primary),alternate:'Choose floor',
      picker:{current:k,top:p.topFloor,roof:!!p.hatch,choose}}
  }
  return Object.assign(car,{focus,update})
}

// Only the lid moves. Standing on the top landing or below the opening
// gives the same action, and a delayed close cannot trap somebody in it.
function roofHatch(p,a){
  const lid={open:0,goal:0,...p.world(a.u,-a.run+a.d/2),y:a.y}
  function accessible(player){
    const [u,v]=p.local(player.x,player.z),y=player.level
    const above=abs(y-a.y)<.31&&v<=-a.run-.32&&v>-a.run-1.96
    const below=y>=a.base-.1&&y<a.y-1.89&&v> -a.run&&v<1.53
    return abs(u-a.u)<(above?1.32:1.04)&&(above||below)
  }
  lid.focus=player=>{
    if(lid.goal!==lid.open||!accessible(player))return null
    const goal=1-lid.goal
    return {target:lid,label:goal?'Open hatch':'Close hatch',run:()=>{
      if(lid.open===lid.goal&&accessible(player))lid.goal=goal
    }}
  }
  lid.update=dt=>{
    const f=dt/.52
    lid.open=lid.goal?min(1,lid.open+f):max(0,lid.open-f)
  }
  return lid
}

export function streamLevels(b,p,group,panels){
  const {h,last,w,depth,run,shaft,cu,floor,hatch:a,topFloor}=p
  const hatch=a?roofHatch(p,a):null
  const car=p.lift?elevator(b,p):null
  const art=levelArt(b,p,group)
  const floors=new Map()
  const cutouts=[],section=k=>b.section?.(k)||b
  let revision=0,closed=false
  function cut(y,h){
    cutouts.push({...p.world(0,-depth/2),y,w:2*w,d:depth,h,angle:p.angle})
    if(car)cutouts.push({...p.cab,y,w:shaft,d:shaft,h,angle:p.angle})
  }
  if(a){
    const lift=a.y-b.top
    cutouts.push({...p.world(a.u,-a.run+a.cut/2),roof:true,y:b.top+lift/2,
      w:a.w,d:a.cut,h:lift+1.2,angle:p.angle})
  }
  // Some native towers already draw intermediate decks. Open the same
  // columns through those original meshes and through the new slabs.
  if(last)for(const y of b.plates||[])if(y>b.base&&y<b.top-.6)cut(y,.28)
  function mount(k){
    const s=section(k),loops=localSection(s,p)
    const walls=k===b.floors?[]:partitions(p,loops)
    const parts=walls.map(({u,v,width,vertical},i)=>panels.add({
      id:'partition.'+k+'.'+i,kind:'wall',...p.world(u,v),
      nx:vertical?p.nz:p.nx,nz:vertical?-p.nx:p.nz,bottom:floor(k),
      width,height:h-.14,depth:.132,exterior:false,material:'plaster'
    }))
    floors.set(k,{section:s,parts,view:art.floor(k,loops,walls)})
    revision++
  }
  function unload(k){
    const f=floors.get(k)
    for(const part of f.parts)panels.remove(part)
    panels.untrack?.(f.view.slabs)
    f.view.dispose();floors.delete(k)
    revision++
  }
  function loadExtra(k){
    if(closed||!Number.isInteger(k)||k<0||k>last)return
    if(!floors.has(k))mount(k)
    return floors.get(k)
  }
  function load(lo,hi){
    const extras=panels.viewLevels?.()
    for(const k of floors.keys())if((k<lo||k>hi)&&!extras?.includes(k))unload(k)
    for(let k=lo;k<=hi;k++)loadExtra(k)
    if(extras)for(const k of extras)loadExtra(k)
  }
  const index=y=>max(0,min(last,round((y-b.base)/h)))
  function update(dt,player,inBuilding){
    if(closed)return
    car?.update(dt,player,inBuilding)
    // An express ride is enclosed. Do not construct dozens of never-seen
    // floors while the closed cab passes them.
    const k=inBuilding?index(player.level):0
    if(!car?.riding||car.phase!=='moving'||k===car.goal)
      load(inBuilding?max(0,k-1):0,inBuilding?min(last,k+1):0)
    if(hatch){
      if(car?.exitPath&&car.at===topFloor)hatch.goal=1
      hatch.update(dt)
      floors.get(last)?.view.hatch?.(smooth(hatch.open))
    }
    if(car){
      art.cab(car.y,car.open,car.riding||floors.has(car.at)&&car.phase!=='moving')
      for(const [i,f] of floors)f.view.gates?.(i===car.at?car.open:0)
    }
  }
  function shaftWall(u,v,r,opening){
    v=cabDepth(p,v)
    const side=abs(u-cu),d=shaft/2
    return side<d+r+.07&&v>=-shaft-r-.07&&v<=r+.07&&(
      side>d-r-.07||v< -shaft+r+.07||v> -r-.14&&side+r>.31*shaft*opening)
  }
  function railing(u,v,r,k,eye){
    if(v>r+.05||v< -depth-r-.05||abs(u)>w+r+.05)return false
    if(abs(u)>w-r-.05||v< -depth+r+.05)return true
    if(abs(v)<r+.05&&(k===0&&u>0||k===last&&u<0))return eye==null||k===0||eye<floor(last)+1+r
    if(v<=-run-r-.043||abs(u)>=r+.042)return false
    if(eye==null)return true
    // A shoulder camera can look over a handrail. It cannot pass through
    // the two sloping runs where their heights differ at the same depth.
    const delta=.5*min(1,max(0,-v/run))
    for(const f of [-delta,delta]){
      const y=floor(Math.floor((eye+r-b.base)/h-f)+f)
      if(y>=b.base&&y<=floor(topFloor)&&eye<y+1+r)return true
    }
    return false
  }
  const atStair=(u,v)=>abs(u-a.u)<a.w/2&&v<0&&v>=-a.run
  const stairRise=v=>a.base-v*a.rise/a.run
  // A 14 cm horizontal sweep may cross a taller rise on a steep final
  // flight. Apply its tolerance only on the treads and at their two lips.
  const stairStep=a?max(.38,.141*a.rise/a.run):.38
  function roofY(x,z,u,v){
    if(abs(u-a.u)<a.w/2+.03&&v>=-a.run-.98&&v<=-a.run+a.cut)return a.y
    const roof=b.roofY?.(x,z)??b.top,s=a.steps
    if(s){
      const x=u-s.u,z=v-s.v,t=x*s.dx+z*s.dz
      if(t>=0&&t<s.n*s.pitch&&abs(x*s.dz-z*s.dx)<s.width/2)
        return max(roof,a.y-(1+Math.floor(t/s.pitch))*s.rise)
    }
    return roof
  }

  // The left flight rises away from the lobby. The right continues from
  // the intermediate landing back to the next lobby. Solve for the tread
  // nearest the *previous feet*, never the topmost floor in this column.
  function sample(x,z,y,r){
    const [u,v]=p.local(x,z),k=index(y)
    if(a&&y>=a.base-.38){
      if(atStair(u,v)){
        const rise=stairRise(v)
        if(abs(y-rise)<=stairStep){
          if(abs(u-a.u)+r+.038>=a.w/2||rise>a.y-1.92&&(!hatch.goal||hatch.open<.95))return null
          return rise
        }
      }
      if(abs(u-a.u)<a.w/2-r&&v>=0&&v<.15&&abs(y-a.base)<=stairStep)return a.base
      if(y>=b.top-.38||v<=-a.run&&v>-a.run-.15&&abs(y-a.y)<=stairStep){
        const d=abs(u-a.u)
        if(v> -a.run&&v< -a.run+a.d+r&&d<a.w/2+r+.038)return null
        const height=roofY(x,z,u,v)
        if(!fits(floors.get(last)?.section||section(last),x,z,r+.085)||
          b.plant?.some(q=>equipment(q,x,z,r)))return null
        return abs(y-height)<=(d<a.w/2-r&&abs(v+a.run)<.15?stairStep:.38)?height:null
      }
    }
    if(car){
      const inCar=abs(u-cu)<shaft/2&&abs(v-p.cv)<shaft/2
      const docked=car.at===k&&car.phase!=='moving'
      if(shaftWall(u,v,r,docked&&!car.riding?car.open:0))return null
      if(inCar)return (docked||car.riding)&&abs(y-car.y)<.32?car.y:null
    }
    if(last){
      if(railing(u,v,r,k))return null
      if(abs(u)<w&&v<0&&v> -depth){
        const f=(u<0?.5:-.5)*min(1,-v/run)
        const i=round((y-b.base)/h-f)
        if(i<0||i>topFloor||i===0&&u>0||i===topFloor&&u<0)return null
        const rise=floor(i+f)
        return abs(y-rise)<=.38?rise:null
      }
    }
    if(k>0&&!fits(floors.get(k)?.section||section(k),x,z,r))return null
    return abs(y-floor(k))<=.38?floor(k):null
  }
  function step(x,z,lastFeetY,r=.31,fromX,fromZ){
    if(closed||!Number.isFinite(x+z+lastFeetY))return null
    let y=lastFeetY
    if(fromX!=null&&fromZ!=null){
      const dx=x-fromX,dz=z-fromZ,n=ceil(hypot(dx,dz)/.14)
      if(n>128)return null
      for(let i=1;i<n;i++){
        y=sample(fromX+dx*i/n,fromZ+dz*i/n,y,r)
        if(y==null)return null
      }
    }
    return sample(x,z,y,r)
  }
  // The actor follows a smooth rise, while the existing planted-foot
  // solver samples the actual horizontal tops on either side of a riser.
  function shoeFloor(x,z,y){
    const [u,v]=p.local(x,z)
    if(a&&y>=a.base-.34){
      if(atStair(u,v)&&abs(y-stairRise(v))<.38)
        return a.base+a.rise*(min(a.n-1,Math.floor(-v*a.n/a.run))+.5)/a.n
      if(y>=b.top-.34)return roofY(x,z,u,v)
    }
    if(car&&abs(u-cu)<shaft/2&&abs(v-p.cv)<shaft/2&&abs(y-car.y)<.34)return car.y+.014
    if(last&&abs(u)<w&&v<0&&v> -depth){
      const offset=v<=-run?.5:(Math.floor(-v*p.n/run)+.5)/(2*p.n)
      const f=u<0?offset:-offset
      const top=floor(round((y-b.base)/h-f)+f)
      if(top>=b.base&&top<=floor(topFloor)&&abs(top-y)<=.34)return top
    }
    const k=index(y)
    return floor(k)+(k===b.floors?0:.011)
  }
  // Point/sphere query for the existing shoulder camera. Dynamic wall and
  // debris checks remain with the disposable panels that own those solids.
  function occludes(x,z,y,r=.12){
    if(y<b.base-r||y>b.top+(b.rise||0)+(a?1.42:0)+r)return false
    const [u,v]=p.local(x,z),k=index(y),zFloor=b.base+h*k
    if(a&&y>=a.base-r){
      const side=abs(u-a.u)
      if(side<a.w/2+r&&v>=-a.run-r&&v<0){
        if(abs(y-stairRise(v)+.065)<r+.146)return true
        if(v>=-a.run&&v<=-a.run+a.cut){
          if(side>a.w/2-r&&y>=b.top-.14-r&&y<=a.y+r+.08)return true
          if(v< -a.run+a.d&&hatch.open>.9){
            return u-a.u< -a.w/2+r+.04&&y<a.y+a.w+r
          }
          return abs(y-a.y)<r+.11
        }
      }
      if(y>=b.top-.15-r){
        if(!fits(floors.get(last)?.section||section(last),x,z,-r))return false
        if((abs(y-roofY(x,z,u,v))<.12+r||abs(y-b.top+.07)<r+.07)&&!panels.hole?.(last,x,z,r))return true
        if(y<b.top+1+r&&!fits(section(last),x,z,r+.08))return true
        return !!b.plant?.some(q=>y<b.top+(q.h??1.4)+r&&equipment(q,x,z,r))
      }
    }
    if(car){
      const opening=abs(y-car.y-1.11)<1.17?car.open:0
      if(shaftWall(u,v,r,opening))return true
      if(abs(u-cu)<shaft/2&&abs(v-p.cv)<shaft/2)return y<car.y+r||y>car.y+2.18-r
    }
    if(last){
      if(railing(u,v,r,Math.floor((y-b.base)/h),y))return true
      if(abs(u)<w&&v<=0&&v>=-depth){
        const f=(u<0?.5:-.5)*min(1,-v/run)
        const i=round((y-b.base)/h-f),surface=floor(i+f)
        return i>=0&&i<=topFloor&&surface>=b.base&&surface<=floor(topFloor)&&abs(y-surface+.08)<r+.185||
          !a&&y>b.top-.14-r
      }
    }
    const slab=abs(y-zFloor+.07)<r+.07||!a&&y>b.top-r-.14
    if(!slab)return false
    const slabIndex=y>b.top-r-.14?b.floors:k
    if(panels.hole?.(slabIndex,x,z,r))return false
    // An upper deck can rotate or narrow. The ceiling immediately below
    // it retains the lower story's footprint.
    if(b.section&&k&&y<=zFloor&&fits(floors.get(k-1)?.section||section(k-1),x,z,-r))return true
    return fits(floors.get(k)?.section||section(k),x,z,-r)
  }
  function dispose(){
    if(closed)return
    closed=true
    for(const k of floors.keys())unload(k)
    art.dispose()
  }
  load(0,0)
  if(car)floors.get(0).view.gates(1)
  return {floors,cutouts,step,shoeFloor,update,loadExtra,occludes,dispose,car,hatch,
    focus:player=>car?.exitPath?null:car?.focus(player)||hatch?.focus(player)||null,
    get revision(){return revision}}
}
