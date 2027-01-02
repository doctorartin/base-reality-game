// Deterministic working example generated from the kit's own survey.
// For a small residential street only. Never guess an absent road or move
// a building to fit. Other site types retain their established examples.
import {checkPackage,checkBackdrop,format,streetAssets,streetBox,houseBox,conflict,approach,laneBox,maxExteriorHeight} from './contract.js'
import {local} from './site.js'
import {clipped,roundMetric as round} from './reference.js'
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const intersect=conflict
const deg=(a,b)=>round(Math.atan2(a,b)*180/Math.PI)
export function section(ring,h){
  let shape=ring.slice()
  if(dist(shape[0],shape.at(-1))<.01)shape.pop()
  // A villa split by a site edge remains on its surveyed line. The part
  // beyond the claim can be rendered as context, never as a solid.
  for(const axis of [0,1])for(const sign of [-1,1]){
    const p=shape;shape=[]
    for(let j=0;j<p.length;j++){
      const a=p[j],b=p[(j+1)%p.length],a0=a[axis]*sign<=h,b0=b[axis]*sign<=h
      if(a0)shape.push(a)
      if(a0!==b0){
        const s=(sign*h-a[axis])/(b[axis]-a[axis])
        shape.push(a.map((x,k)=>round(x+s*(b[k]-x))))
      }
    }
  }
  return shape.filter((q,i)=>dist(q,shape[(i+1)%shape.length])>.52)
}
export const footStreet=row=>!!row.inferredPaving||['footway','pedestrian','path','cycleway'].some(c=>row.tags?.class===c||row.tags?.subclass===c)
export const streetWidth=row=>row.tags?.subclass==='steps'||row.tags?.class==='steps'?0:
  row.width||(footStreet(row)?3:['residential','minor','living_street','unclassified','tertiary'].includes(row.tags?.class)?5:0)
// v3 only. Follow mapped arterial and service centerlines too. Do not
// infer at-grade vehicle access from a rail, motorway, steps or bridge.
export function planWidth(row){
  const c=row.tags?.class
  if(row.tags?.brunnel||['motorway','trunk','rail','transit','aerialway','ferry'].includes(c))return 0
  return streetWidth(row)||(c==='primary'?8:c==='secondary'?7:c==='service'?4:0)
}
// Never fetch a basemap at game time. A regular vector kit can carry a
// clipped subset of the surrounding survey. Only lines and rings, no actors,
// materials, scripts, requests, claims or collision. Installed extracts stay
// in the game and cost no added upload bytes.
export function backdropFor(site,map){
  if(site.kind!=='area'||map.lookup!=='openfreemap')return
  const h=site.bounds[2],R=h+65,outer=[-R,-R,R,R],roads=[],roofs=[]
  for(const row of map.vectors){
    const path=row.points||row.lonLat.map(q=>local(site.geo,q).map(round))
    if(row.geometry==='building outline'&&path.length>2&&path.length<=13){
      const ring=dist(path[0],path.at(-1))<.01?path.slice(0,-1):path
      const z=row.tags?.render_height
      try{checkBackdrop({roofs:[ring],roads:[]},h);roofs.push({ring,height:Number.isFinite(z)&&z>=2.4&&z<=maxExteriorHeight?z:null})}catch{} // only wholly exterior rings
    }else if(row.geometry==='street centreline'&&!row.tags?.brunnel&&streetWidth(row)){
      for(let j=1;j<path.length;j++){
        const line=clipped(path[j-1],path[j],outer)
        if(!line)continue
        const [p,q]=line,cut=clipped(p,q,site.bounds)
        for(const [a,b] of cut?[[p,cut[0]],[cut[1],q]]:[line]){
          if(dist(a,b)<2)continue
          const seg=[...a,...b,streetWidth(row)]
          try{checkBackdrop({roofs:[],roads:[seg]},h);roads.push(seg)}catch{}
        }
      }
    }
  }
  const nearest=q=>Math.min(...q.map(p=>Math.hypot(...p)))
  const end=r=>Math.min(Math.hypot(r[0],r[1]),Math.hypot(r[2],r[3]))
  const neighbours=roofs.sort((a,b)=>nearest(a.ring)-nearest(b.ring)).slice(0,28)
  const context={roofs:neighbours.map(h=>h.ring),roads:[]}
  if(neighbours.some(h=>h.height))context.heights=neighbours.map(h=>h.height)
  for(const r of roads.sort((a,b)=>end(a)-end(b))){
    if(context.roads.length>=16)break
    try{checkBackdrop({roofs:[],roads:[...context.roads,r]},h);context.roads.push(r)}catch{}
  }
  if(context.roads.length||context.roofs.length)return context
}
export function streetPlan(site,map,name,coverage={}){
  if(site.kind!=='area'||!map.vectors?.length||map.lookup==='unavailable')return
  const h=site.bounds[2],segments=[],footprints=[]
  let outlineCount=0
  for(const row of map.vectors){
    const path=row.points||row.lonLat.map(q=>local(site.geo,q).map(round))
    if(row.geometry==='street centreline'){
      if(row.tags?.brunnel||streetWidth(row)<4||streetWidth(row)>8.5)continue
      for(let i=1;i<path.length;i++){
        const edge=clipped(path[i-1],path[i],site.bounds)
        if(!edge||dist(...edge)<3)continue
        segments.push({line:[...edge.flat(),streetWidth(row)],length:dist(...edge),name:row.name||row.tags?.name})
      }
    }else if(row.geometry==='building outline'&&path.length>=3){
      if(!path.some(([x,z],i)=>Math.max(Math.abs(x),Math.abs(z))<=h||clipped(path[(i+path.length-1)%path.length],path[i],site.bounds)))continue
      outlineCount++
      if(path.length>13)continue
      const ring=section(path,h-.16)
      const height=row.tags?.render_height
      const levels=Number.isFinite(height)&&height>5?Math.min(5,Math.round(height/3.15)):1
      if(ring.length>=3&&ring.length<=12&&!(row.tags?.render_min_height>1))footprints.push({ring,levels})
    }
  }
  segments.sort((a,b)=>b.length-a.length)
  if(!segments.length||segments.length>8||segments[0].length<Math.max(22,h*1.08)||footprints.length>14)return
  const [a,b,u,v,w]=segments[0].line
  // Start at the southern or western end of the actual longest lane.
  // Permute the dominant axis rather than rotating the claim or map.
  const ns=Math.abs(v-b)>=Math.abs(u-a),lo=ns?Math.min(b,v):-Math.max(a,u),hi=ns?Math.max(b,v):-Math.min(a,u)
  const r=(hi-lo)*.5,mid=(hi+lo)*.5
  if(r<10)return
  const lanes=segments.map(q=>q.line)
  const pkg={format,selection:site.selection,pin:site.pin,name:name.slice(0,48),detail:'approximate',
    credit:'Original street study · Base Reality · © OpenStreetMap contributors (ODbL 1.0) · estimated finishes and vegetation',
    joins:[],street:{version:1,lanes,houses:[]},meshes:[],objects:[]}
  const {objects,street:{houses}}=pkg
  const k=ns?(u-a)/(v-b):(v-b)/(u-a),scale=Math.hypot(1,k)
  const origin=ns?a-b*k:b-a*k,angle=ns?deg(1,-k):deg(-k,1)
  const pos=(t,d)=>{
    const back=mid+t,offset=origin+k*(ns?back:-back)+d*scale
    return (ns?[offset,back]:[-back,offset]).map(round)
  }
  const [sx,sz]=approach(site,lanes[0])
  const blocks=[{x:sx,z:sz,w:1.54,d:1.54}]
  function put(id,asset,z,d,turn=angle,next){
    const [x,y]=pos(z,d),o={id,mesh:'br/'+asset+'@1',x,z:y,turn,...(next?{next}:{})}
    const box=streetBox(o)
    if(!streetAssets[o.mesh]||Math.max(Math.abs(x)+box.w*.5,Math.abs(y)+box.d*.5)>h-.18||blocks.some(a=>intersect(a,box,.12)))return false
    blocks.push(box);objects.push(o);return true
  }
  const width=w/2
  const side=Math.min(1.12,width-1.1),park=Math.max(r*.5,r-7.75)
  // Reserve mapped frontage first. Fit the installed interactions into
  // remaining public space rather than letting a prop erase a real house.
  const finish=[['brick','clay'],['lime','slate'],['ochre','zinc'],['lime','clay']]
  for(const {ring,levels} of footprints){
    const [wall,roof]=finish[houses.length%finish.length]
    const home={ring,wall,roof:levels>=4?'flat':roof,...(levels>1?{levels}:{})},box=houseBox(home,houses.length)
    if(box.w<2||box.d<2||Math.max(box.w,box.d)>34||blocks.some(a=>intersect(a,box,.1)))continue
    // Protect the measured lanes, even where a simplified polygon or
    // rotated envelope would otherwise eat the driveable strip.
    if(lanes.some(q=>conflict(box,laneBox(q),.25)))continue
    houses.push(home);blocks.push(box)
    if(houses.length===6)break
  }
  const fit=(id,asset,starts,sides,offset,next)=>{
    for(const z of starts)for(const d of offset)for(const sign of sides){
      if(put(id,asset,r*z,(width+d)*sign,asset==='panel'&&sign>0?angle-180:angle,next))return true
    }
    return false
  }
  if(![side,-side,0].some(d=>put('estate','car',park,d))||
     !fit('wall','panel',[.3,.14,.6,-.1,-.34],[1,-1],[2.18,1.54,.93],'parcel')||
     !fit('parcel','crate',[-.53,-.71,-.28,-.1,.2],[-1,1],[1.54,1.16,.78]))return
  const valid=()=>{try{checkPackage(pkg,site,false);return true}catch{return false}}
  // No automatic relocation, no relaxed checks. If this starter cannot fit
  // the original site, provide the ordinary generic scale example instead.
  if(!valid())return
  const insert=(...args)=>{
    const old=objects.length
    if(put(...args)&&!valid()){objects.length=old;blocks.pop()}
  }
  for(const [index,[z,offset]] of [[.65,-1],[-.09,1],[-.74,-1],[.79,1],[-.78,1],[-.04,-1]].entries())
    insert('tree-'+index,'tree',r*z,offset*(width+3.85))
  for(const [index,[z,offset]] of [[.52,1],[-.32,-1],[-.91,1]].entries())
    insert('light-'+index,'lamp',r*z,offset*(width+1.26),offset===1?angle-180:angle)
  for(const side of [-1,1])for(let i=0;i<Math.min(24,Math.floor(2*r/2.89));i++){
    const z=-r+2+i*2.89
    if(Math.abs(z)<2.1||Math.abs(Math.abs(z)-.61*r)<2.35)continue
    insert('hedge-'+(side===1?'e':'w')+i,'hedge',z,side*(width+2.72))
  }
  Object.assign(coverage,{sourceOutlines: outlineCount,modeledOutlines:houses.length,
    note:'Approximate study. Includes clipped outlines. Inspect any missing frontage against map.json. Complex rings, very small fragments and walls obstructing the estimated lane or arrival may be omitted. Do not shift them to fit.'})
  return pkg
}
