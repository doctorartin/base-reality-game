// Map and turn cues for the private drive. Shared ground-level OSM vertices
// give an in-game route, never a promise about real-world traffic or access.
// No route, progress along it or position is sent with the timing report.
import routes from './trips.json' with {type:'json'}
import {es,ll,xz} from './places.js'
import {driveOrigin} from './street-test.js'

const destinations={emporia:'Emporia',ovagen:'Övägen'}
const metres=d=>d>=1000?(d/1000).toFixed(1)+' km':Math.round(d/5)*5+' m'
const draw=(c,width)=>{
  c.lineCap=c.lineJoin='round'
  c.strokeStyle='#ffffffed';c.lineWidth=width+3;c.stroke()
  c.strokeStyle='#1859d6';c.lineWidth=width;c.stroke()
}
function dot(c,x,y,fill='#155be0'){
  c.beginPath();c.arc(x,y,6,0,Math.PI*2);c.fillStyle=fill;c.fill()
  c.strokeStyle='#fff';c.lineWidth=2.5;c.stroke()
}
export function tripGuide(key,player,arrived){
  if(!Object.hasOwn(destinations,key))return
  const destination=destinations[key]
  const line=[[driveOrigin.x,driveOrigin.z],...routes[key].points.map(([e,s])=>xz(e/100,s/100))]
  // Keep the guidance pin on the playable lane. The physics audit
  // intentionally drives through Emporia and beyond its far side.
  if(key==='emporia'){
    let left=52
    while(line.length>2){
      const [x,z]=line.pop(),[a,b]=line.at(-1),d=Math.hypot(x-a,z-b)
      if(left<d){line.push([x+(a-x)*left/d,z+(b-z)*left/d]);break}
      left-=d
    }
  }
  const geography=line.map(p=>ll(...es(...p)))
  const legs=[],turns=[]
  let total=0
  for(let i=1;i<line.length;i++){
    const [x,z]=line[i-1],[u,v]=line[i],len=Math.hypot(u-x,v-z)
    if(len<.01)continue
    const leg={x,z,u,v,len,dx:(u-x)/len,dz:(v-z)/len,at:total}
    const prev=legs.at(-1),cross=prev&&prev.dx*leg.dz-prev.dz*leg.dx
    if(Math.abs(cross)>.51)turns.push({at:total,right:cross>0})
    legs.push(leg)
    total+=len
  }
  const label=destination+' · '+metres(total)
  function hint(x,z,angle){
    let best=Infinity,at=0,dot=0
    for(const p of legs){
      const a=x-p.x,b=z-p.z,t=Math.min(p.len,Math.max(0,p.dx*a+p.dz*b))
      const q=(a-t*p.dx)**2+(b-t*p.dz)**2
      if(q<best){
        best=q;at=p.at+t
        dot=p.dx*Math.cos(angle)-p.dz*Math.sin(angle)
      }
    }
    if(arrived())return destination+' · Built area'
    if(best>25**2)return 'Off route · Open map'
    if(dot<-.5&&at<total-90)return 'Turn around when safe'
    const remain=total-at
    if(remain<105)return destination+' · Nearby'
    const turn=turns.find(t=>t.at>at+2)
    if(turn&&turn.at-at<210){
      const d=turn.at-at
      return (turn.right?'Right':'Left')+(d<13?' now':' in '+metres(d))
    }
    return destination+' · '+metres(remain)
  }
  function radar(c,k,x,z){
    c.save()
    c.beginPath()
    const margin=335/k
    for(const p of legs){
      if(Math.min(p.x,p.u)>x+margin||Math.max(p.x,p.u)<x-margin||
         Math.min(p.z,p.v)>z+margin||Math.max(p.z,p.v)<z-margin)continue
      c.moveTo(p.x,p.z);c.lineTo(p.u,p.v)
    }
    c.scale(1/k,1/k);draw(c,6)
    const [u,v]=line.at(-1)
    if(Math.hypot(x-u,z-v)<margin)dot(c,u*k,v*k,'#006b50')
    c.restore()
  }
  function overview(width,height){
    const points=[...line,[player.x,player.z]].map(q=>es(...q))
    const east=points.map(p=>p[0]),south=points.map(p=>p[1])
    const [l,t,r,b]=[Math.min(...east),Math.min(...south),Math.max(...east),Math.max(...south)]
    const scale=Math.max((r-l)/Math.max(width-108,215),(b-t)/Math.max(height-290,154),3)
    return {ll:ll((l+r)*.5,(t+b)*.5),scale:Math.min(33,scale)}
  }
  function chart(c,v){
    if(v.metres>35)return
    c.save();c.beginPath()
    for(const p of geography)c.lineTo(...v.project(p))
    draw(c,3.8)
    dot(c,...v.project(geography.at(-1)),'#006b50')
    dot(c,...v.project(ll(...es(player.x,player.z))))
    c.restore()
  }
  return {key,hint,chart,radar,label,destination,overview}
}
