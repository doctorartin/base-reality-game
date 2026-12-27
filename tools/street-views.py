"""Street studies with the game renderer. Run after building the preview.
The tripod is for comparison only. No NPC coordinates or gestures are set.
"""
import runpy
tools=runpy.run_path("tools/character-views.py")
run,snap,h=map(tools.get,['run','snap','h'])
probe="""import {stops as stops7} from './stockholm/places.js'
"""+tools["probe"]+"""
window.street7=(()=>{
 const {img}=studio7
 const find=i=>outside.people[i-1]
 const r=n=>Math.round(n*100)/100
 const dist=p=>Math.hypot(p.x-player.x,p.z-player.z)
 function roles(){
   return outside.people.filter(p=>p.g.visible&&dist(p)<34&&!p.guest)
    .map(p=>[p.outfit,r(p.x),r(p.z),p.mind?.mood,p.chat?'chat':p.resting?.stage||p.armed?.police&&'police'||p.routine?.index,p.far?'far':'near'])
 }
 function shot(x,z,yaw,distance,focus=1.04,cameraY=1.56,level=0,fov=38){
   const ghost=player.g.visible
   player.g.visible=false
   gaze.reset()
   try{return img(x,cameraY+level,z,focus+level,yaw,distance,996,648,fov)}
   finally{player.g.visible=ghost}
 }
 function see(id,yaw,range,at,y,fov){
   const p=id==='uniform'?outside.people.filter(p=>p.armed?.police&&p.g.visible)
         .sort((a,b)=>dist(a)-dist(b))[0]:id==='square'||id==='promenade'?
     outside.people.filter(p=>p.g.visible&&(id==='square'?p.southRoute:p.stockRoute)&&!p.far)
        .sort((a,b)=>dist(a)-dist(b))[0]:find(id)
   if(!p)throw Error('Missing actor '+id+' '+JSON.stringify(roles()))
   return shot(p.x,p.z,p.angle+yaw,range,at,y,p.level||0,fov)
 }
 function advance(n){G.dt(33,n);return roles()}
 function move(x,z,yaw=0){G.cam(x,z,yaw,.1);return advance(2)}
 function ordinary(northSide){
    const who=outside.people.filter(p=>(northSide?p.stockRoute:p.southRoute)&&p.g.visible).sort((a,b)=>dist(a)-dist(b))[0]
    if(!who)return []
    // Set observation point three metres ahead on the current route.
    const dest=who.track[who.dest],dx=dest.x-who.x,dz=dest.z-who.z
    const a=who.angle
    const k=3.48/Math.max(3,Math.hypot(dx,dz))
    G.cam(who.x+dx*k,who.z+dz*k,Math.atan2(dx,dz),.1)
    advance(9)
    return roles()
 }
 return {shot,see,advance,move,ordinary,roles,
  stock:async()=>await startStockholm(stops7[7],true),reset:()=>{reset();return true}}
})()
"""
def check(s):
 s.main('/')
 q=s.e
 def stage(name,call):
  h.log(name,str(q("street7."+call))[:500])
 def take(name,call):
  snap(q,name,'street7.'+call)
 stage('Malmö, bench','move(9.58,8.94,0)')
 stage('at 5.3s','advance(158)')
 take('pause','shot(9.5,4.52,.68,2.77,.91,1.51,0,33)')
 take('handset','shot(9.5,4.52,-.72,1.74,1.03,1.26,0,35)')
 stage('later','advance(352)')
 stage('Malmö, station steps','move(.85,7.23,.7)')
 stage('heading for entrance','advance(169)')
 take('steps','see(13,.45,3.8,1,1.34)')
 stage('Malmö, greeting','move(-23.6,13,0)')
 for i in range(40):
  roster=q('street7.advance(16)')
  if any(k[4]=='chat' and k[0]==8 for k in roster):break
 h.log("pair",roster)
 take('conversation','shot(-23.5,8.45,.12,3.92,.94,1.48)')
 stage('Malmö, checking crossing','move(-17.22,32.4,0)')
 for i in range(72):
  roster=q('street7.advance(19)')
  if any(k[0]==4 and 23<k[2]<27.24 for k in roster):break
 h.log('cross',roster)
 take('zebra','see(4,-.79,4.42,1.04,1.44)')
 stage('Malmö, stall','move(258,-7,-1.216)')
 # The shop table is placed from the native street transform.
 v=q('G.outside.scene.getObjectByName("Stortorget · vendor")?.position.toArray()')
 if v:
  x,_,z=v
  stage('vendor',f'move({x-2.85},{z+1.12},-1.216)')
  take('shop',f'shot({x},{z},-1.21,3.7,1.04,1.68)')
 stage('street','advance(22)')
 if q('G.outside.people.some(p=>p.southRoute&&p.g.visible)'):
  stage('walking','ordinary(false)')
  if q('G.outside.people.some(p=>p.southRoute&&p.g.visible&&!p.far)'):take('square',"see('square',.39,3.58,.992,1.42)")
 stage('police','move(-67,-6,0)')
 stage('patrol','advance(34)')
 patrol=[k for k in q('street7.roles()') if k[4]=='police']
 if patrol:
  _,x,z,*_=patrol[0]
  stage('uniform',f'move({x-.83},{z+2.94},-.22)')
  take('uniform',"see('uniform',.28,3.75,1,1.46)")
 stage('Stockholm','stock()')
 stage('STO Central','advance(43)')
 stage('STO sidewalk','ordinary(true)')
 take('stockholm',"see('promenade',.48,3.54,.99,1.49)")
 stage('Sergels torg','move(7878.55,8010.05,-1.515)')
 stage('Sergels','advance(47)')
 stage('STO street','ordinary(true)')
 take('sergels',"see('promenade',-.68,3.75,.97,1.41)")
 assert not s.bad,s.bad
if __name__=="__main__":run(check,probe)
