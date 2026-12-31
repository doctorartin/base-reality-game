import {routes} from './routes.js'
import {beginRun,record,sample,cue,driving,gateRadius,separation,verifyRun} from './rules.js'
import {heading,laneAt,raceDriver,contestants} from './contestants.js'
import {courseScene} from './course-scene.js'
import {courseHUD} from './course-hud.js'
import {kick} from '../vehicle-air.js'

const {sin,cos,atan2,round}=Math
const closeEnough=(p,q,d)=>Math.abs(p.x-q.x)<d&&Math.abs(p.z-q.z)<d&&separation(p,q)<d

// Every arrival, direct invitation, nearby discovery and retry enters here.
// No package can supply callbacks or a score. A receipt uses the same local
// frame and exact points that the publication checker and Worker validated.
export function challenges(api){
  const {activity,outside,player,vehicle,pavements,notify,free,clear,stage,eligible,sound}=api
  const scene=api.scene||courseScene(outside.scene)
  const actors=api.actors||contestants(api)
  const games=[...routes('malmo'),...routes('stockholm')],places=new Map()
  const cards=(api.cards||courseHUD)({start:()=>start(false),retry:()=>start(true),close,share})
  let route,roundState,car,rival,receipt,mute,hook,stamp=0,age=0,indicator=0
  let nextNote=0,waiting=0,approached=false,retryQueued=false
  const waitingForMove=new Set()
  const assetOf=row=>row?.place&&places.get(row.place)
  const invite=row=>activity.invite?.id===row.id&&activity.invite.version===row.version?activity.invite:null
  const running=()=>!!roundState&&!roundState.result&&!roundState.fail
  function mount(asset){
    const id=asset.place.id
    if(places.has(id))return
    const list=routes('creator',{id,play:asset.play,site:asset.site,pkg:asset.pkg})
    places.set(id,asset)
    if(asset.place.draft)waitingForMove.add(asset)
    for(const local of list){
      if(games.some(q=>q.id===local.id))continue
      const points=local.points.map(p=>{
        const [x,z]=asset.world(p.x,p.z)
        return {...p,x,z}
      })
      games.push({...local,local,points,x:points[0].x,z:points[0].z,draft:!!asset.place.draft})
    }
  }
  function unload(asset,retainCar=false){
    if(assetOf(route)===asset)close()
    if(!retainCar&&car?.place===asset)retire()
    for(let i=games.length-1;i>=0;i--)if(games[i].place===asset.place.id)games.splice(i,1)
    places.delete(asset.place.id)
    waitingForMove.delete(asset)
  }
  function retire(){
    if(car)vehicle.remove(car)
    car=null
  }
  function release(){
    if(rival)vehicle.remove(rival.car)
    if(hook&&outside.gameHook===hook)outside.gameHook=null
    if(route?.kind==='parkour')outside.loanHook=false
    rival=hook=null
    actors.stop()
    scene.clear()
    nextNote=0;retryQueued=false
  }
  function close(){
    if(route)mute=route
    release()
    route=roundState=receipt=null
    cards.hide()
    age=0
  }
  function reset(){
    close()
    actors.reset()
    retire()
    mute=null
  }
  function select(selection){
    const row=games.find(q=>q.id===(selection?.id||selection))
    if(!row)return false
    if(route!==row||roundState)close()
    route=row
    cards.prompt(row,activity.best(row),invite(row))
    scene.nearby(row,player)
    return true
  }
  function share(){
    if(!route||!receipt?.verified||!receipt.link)return
    Promise.resolve(activity.share(route)).catch(()=>notify('Sharing unavailable. Try again.'))
  }
  function drive(row){
    const race=row.kind==='race',angle=heading(row,row.points[1])
    const place=assetOf(row),stock=!place&&row.city==='stockholm'
    const barriers=stock?[pavements,outside.stockholm.objects]:[pavements]
    const add=(kind,shift,name)=>vehicle.install(kind,
      {...laneAt(row,angle,shift),stock,place,id:'trial-'+name},barriers)
    if(race){
      const other=add('ev',-1.42,'rival')
      if(!other)return false
      rival=raceDriver(row,vehicle,other)
    }
    car=add(row.kind==='delivery'?'estate':'sport',race?1.42:0,'loan')
    if(car&&vehicle.seat(car))return true
    retire()
    return false
  }
  function start(retry){
    if(!route||running()||retry!==!!roundState)return
    const row=route
    // A completed social action has a short follow-through. A quick Retry
    // is remembered, but never transports its still-paired character.
    if(retry&&api.reactions.partner&&api.alive()){retryQueued=true;return}
    if((!retry&&!closeTo(row,12))||!eligible(row,assetOf(row)))return notify('Return to the activity start.')
    if(!free(retry?car:null,retry))return notify('Finish the current action to start.')
    if(!clear(row.x,row.z,car,rival?.car))return notify('Start blocked. Clear the marked spot or retry.')
    release()
    actors.reset()
    retire()
    stage(row,retry)
    roundState=beginRun(row.local||row)
    roundState.world=row
    receipt=null
    stamp=waiting=indicator=0
    approached=false
    if(driving(row.kind)&&!drive(row))return abort('Grid blocked. Wait for a clear lane.')
    if(row.kind==='contract'&&!actors.target(row))return abort('The marked character needs a clear spot.')
    if(row.kind==='parkour')outside.loanHook=true
    const origin=car||player
    roundState.origin={x:origin.x,z:origin.z}
    if(!capture(0))return abort(roundState.fail)
    if(row.kind==='escape'&&!wave())return abort('Patrol start blocked. Try again.')
    activity.start(row,retry)
    sound('click')
    display(0,Math.atan2(row.x-row.points[1].x,row.z-row.points[1].z))
  }
  const closeTo=(q,d)=>closeEnough(player,q,d)
  function wave(){
    if(!actors.pursuers(route,roundState.index))return false
    nextNote=cue.pursuit
    return true
  }
  function abort(reason){
    roundState.fail=reason
    release()
    cards.finish(roundState,null,invite(route))
  }
  async function complete(run){
    const row=route
    release()
    sound('bell')
    cards.finish(run,null,invite(row))
    if(!verifyRun(run.route,run.events))return abort('Run could not be verified.')
    let data
    try{data=await activity.done(row,run.events)}catch{}
    // A delayed response must not replace a new best panel or a retry.
    if(run!==roundState||route!==row)return
    receipt=data||{verified:false}
    cards.finish(run,receipt,invite(row))
  }
  function capture(note){
    const p=car||player,asset=assetOf(route)
    const [x,z]=asset?asset.here(p.x,p.z):[p.x,p.z]
    return record(roundState,sample(stamp,{x,z},note,roundState.launch?car.alt:0))
  }
  function tag(p){
    if(running()&&route.kind==='contract'&&p===actors.subject&&route.points[roundState.index].action==='tag')
      nextNote=cue.tag
  }
  function engage(goal,d){
    const run=roundState
    if(!run.cast&&d>=2&&d<=16.5){
      if(hook?.target!==goal){
        const token=hook={x:goal.x,z:goal.z,level:0,target:goal,
          launch(){if(hook===token&&running())nextNote=cue.cast},
          land(){if(hook===token&&running())nextNote=cue.land}}
        outside.gameHook=hook
      }
    }else if(!run.cast&&outside.gameHook===hook)outside.gameHook=hook=null
  }
  function display(dt,yaw){
    const run=roundState,goal=route.points[run.index]
    const p=car||player,d=separation(goal,p)
    if(goal.action==='hook')engage(goal,d)
    const other=route.kind==='contract'?actors.subject:rival?.car
    scene.live(run,goal,car,other,d,dt)
    if((indicator-=dt)>0&&dt)return
    indicator=.095
    const x=goal.x-p.x,z=goal.z-p.z
    const angle=atan2(x*cos(yaw)-z*sin(yaw),-x*sin(yaw)-z*cos(yaw))
    cards.progress(run,angle,d,rival?.lead(run,p))
  }
  function frame(dt,yaw){
    const run=roundState,p=car||player
    if(!api.alive())return abort('Knocked out')
    if(!api.outdoor())return abort('Left the street')
    if(car?vehicle.occupied!==car||!vehicle.driving||car.totaled||car.inverted:vehicle.active)
      return abort(car?'Left the challenge car':'Stay on foot for this activity')
    stamp+=dt*1000
    run.elapsed=round(stamp)
    rival?.move(dt)
    if(!approached&&invite(route)&&api.voluntary()){
      const travelled=separation(run.origin,p)
      if(travelled>=2){activity.arrive(route,travelled);approached=true}
    }
    const index=run.index,goal=route.points[index],d=separation(p,goal)
    const jump=goal.action==='ramp',air=goal.action==='runout'
    if(jump&&d<3.6){
      const along=(p.x-goal.x)*(goal.x-route.x)+(p.z-goal.z)*(goal.z-route.z)
      if(along>=0){
        if(p.speed<9||p.airTime||!kick(p,7.4))return abort('Build up more speed before the jump.')
        p.spin=0;p.nose=.135
        nextNote=cue.ramp
      }
    }
    if(air&&!p.airTime)nextNote=cue.ground
    const hit=goal.action==='token'||goal.action==='gate'
    const soon=goal.action==='drop'&&d<=5.4||air
    const due=run.elapsed-run.previous.t
    if(due>0&&(nextNote||hit&&d<gateRadius(route,goal)||due>=(soon?120:405)||
        run.elapsed>=route.limit*1000||route.rival&&run.elapsed>=route.rival)){
      if(!capture(nextNote))return abort(run.fail)
      nextNote=0
      if(run.result)return complete(run)
      if(jump&&run.launch)p.up=run.launch.lift
      if(run.index!==index){
        if(hook&&outside.gameHook===hook)outside.gameHook=hook=null
        indicator=0
        if(route.kind==='escape'&&!wave())return abort('Patrol blocked. Try again.')
        if(goal.action!=='ramp')sound(goal.action==='drop'||goal.action==='token'?'bell':'click')
      }
    }
    if(rival?.finished)return abort('Rival finished first')
    display(dt,yaw)
  }
  function tick(dt,yaw){
    actors.age(dt)
    if(running())return frame(dt,yaw)
    if(roundState){
      if(retryQueued&&!api.reactions.partner){retryQueued=false;start(true);return}
      waiting+=dt
      if(waiting>45&&api.voluntary())close()
      return
    }
    if((age-=dt)>0)return
    age=.25
    if(car&&vehicle.occupied!==car&&(!closeTo(car,20)||car.totaled))retire()
    if(mute&&!closeTo(mute,6.6))mute=null
    if(route){
      if(!api.outdoor()||!eligible(route,assetOf(route))||!closeTo(route,12)||vehicle.active)close()
      else return scene.nearby(route,player)
    }
    if(!api.outdoor()||!api.alive())return scene.nearby(null)
    let nearest=null,d=58
    for(const q of games)if(closeTo(q,q.hidden?Math.min(d,14):d)&&eligible(q,assetOf(q))){
      const asset=assetOf(q)
      // Preserve the unobstructed arrival and private inspection views.
      // A deliberate map selection can still open the activity immediately.
      if(waitingForMove.has(asset)){
        if(Math.hypot(player.x-asset.startX,player.z-asset.startZ)<2)continue
        waitingForMove.delete(asset)
      }
      nearest=q;d=separation(q,player)
    }
    scene.nearby(nearest,player)
    if(nearest!==mute&&!vehicle.active&&d<=5.4&&free(null,false))select(nearest)
  }
  function inspect(row){
    if(roundState||!games.includes(row)||!eligible(row,assetOf(row))||
      !api.outdoor()||!closeTo(row,12)||!free(null,false))return false
    return select(row)
  }
  return {mount,unload,reset,select,inspect,tag,tick,get routes(){return games},get active(){return running()},
    get goal(){return running()?route.points[roundState.index]:null},
    get startPoint(){return roundState?null:route}}
}
