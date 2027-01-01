// Public cartography only. Quantize a small window of real vector data.
// A patch is an interior guide, never permission to build, ownership or
// evidence of a safe crossing. Terrain and traversal use separate checks.
import {terrainTypes,boxOf} from '../src/creator/geo-ring.js'
import {side} from '../src/creator/geo-patch.js'

const {abs,min,max,floor,round,hypot}=Math
const slots=side*side
const clamp=i=>max(0,min(side-1,i))
const ix=(x,y)=>clamp(floor(x))+clamp(floor(y))*side
const land={
  forest:'forest',wood:'forest',orchard:'field',farmland:'field',farm:'field',meadow:'field',
  vineyard:'field',farmyard:'field',beach:'beach',sand:'beach',grass:'land',park:'park',
  garden:'park',pitch:'sports',stadium:'sports',sports_centre:'sports',track:'sports',glacier:'mountain',
  bare_rock:'mountain',rock:'mountain',island:'island',islet:'island',square:'square',playground:'park'}
const terrain=v=>{
  const {geometry:g,tags:t}=v
  if(g==='water edge')return t.class==='river'?'river':'water'
  if(g==='waterway')return ['river','canal','stream'].includes(t.class)?'river':undefined
  if(g==='peak')return 'mountain'
  if(g==='park')return 'park'
  if(g==='street area')return t.class==='path'?'path':'square'
  return land[t.subclass]||land[t.class]
}
function inside(r,x,y){
  let hit=false
  for(let i=0,j=r.length-1;i<r.length;j=i++){
    const [u,v]=r[i],[a,b]=r[j]
    if((v>y)!==(b>y)&&x<u+(y-v)*(a-u)/(b-v))hit=!hit
  }
  return hit
}
const offsets=[0,-.04,.04,-.08,.08,-.12,.12,-.16,.16,-.20,.20,-.23,.23]
const position=(x,y,axis)=>((x-1)+(y-1)*(side-1))*2+axis
// Move interior junctions by <1/4 of a cell in each dimension. Even the
// worst pair of displacements leaves a positive oriented quad. Penalize
// cutting complete structures and reward nearby verges and natural edges.
function fit(scores,bounds,weight,feature,buffer=.014){
  const [l,b,r,t]=bounds
  const dx=r-l,dy=t-b
  if(dx>2||dy>2)return
  for(let x=max(1,Math.ceil(l-.66));x<=min(side-1,floor(r+.66));x++)
    for(let y=max(1,Math.ceil(b-.66));y<=min(side-1,floor(t+.66));y++){
      for(let d=0;d<2;d++){
        const s=scores[position(x,y,d)],a=d?b:l,c=d?t:r
        if(!feature&&c-a>.14)continue
        const reach=1-min(1,1.42*max(0,d?l-x:b-y,d?x-r:y-t))
        if(!reach)continue
        for(let i=0;i<offsets.length;i++){
          const p=(d?y:x)+offsets[i],hit=min(p-a,c-p)
          const harm=feature?max(0,min(1,(hit+buffer)*41)):0
          const gain=max(0,1-abs(hit+buffer)/.042)
          s[i]+=reach*weight*(harm-gain*(feature ? .17 : 1))
        }
      }
    }
}
const region=(l,b,r,t,f)=>{
  for(let j=clamp(floor(b));j<=clamp(floor(t));j++)
    for(let i=clamp(floor(l));i<=clamp(floor(r));i++)f(j*side+i,i,j)
}
const choose=(v,s,priority)=>{
  if(priority>v.rank){v.rank=priority;v.kind=s}
}
// Compress a real map patch into shared breakpoint displacements and
// counts. Raw tile paths, labels and all request metadata are discarded.
export function makeSurvey(frame,vectors){
  const local=([a,b])=>[a*frame.n/360-frame.x,b*1000-frame.y]
  const scores=Array.from({length:2*(side-1)**2},()=>offsets.map(x=>abs(x)*1.8))
  const cells=Array.from({length:slots},()=>({houses:0,corners:0,streets:0,rank:0,kind:'sparse'}))
  const clear=[],seen=new Set()
  let used=false
  for(const v of vectors){
    const type=v.geometry,house=type==='building outline',street=type==='street centreline'
    if((street||type==='street area')&&(
      v.tags.brunnel||v.tags.layer||v.tags.tunnel||v.tags.bridge||
      ['ferry','transit','rail','pier','bridge','aerialway'].includes(v.tags.class)))continue
    const kind=terrain(v)
    if(!house&&!street&&!kind)continue
    const line=v.lonLat.map(local)
    if(!line.length)continue
    const bounds=boxOf(line),[l,b,r,t]=bounds
    if(r<=0||t<=0||l>=side||b>=side)continue
    const cx=(l+r)/2,cy=(b+t)/2
    const addr=ix(cx,cy)
    used=true
    if(kind==='mountain'&&type==='peak'){choose(cells[addr],kind,10);continue}
    const field=['sports','park','square'].includes(kind)
    if(house||field){
      const identity=bounds.map(v=>round(v*100)).join()
      if(seen.has(identity))continue
      seen.add(identity)
      if(house&&cx>=0&&cy>=0&&cx<side&&cy<side){
        const lot=cells[addr]
        lot.houses++;lot.corners+=max(0,line.length-5)
        choose(lot,'street',2)
      }
      fit(scores,bounds,house?2.45:3.1,true)
      if(l>.005&&b>.005&&r<side-.005&&t<side-.005&&max(r-l,t-b)<1.76&&(field||max(r-l,t-b)>.1))
        clear.push({line,field,kind,area:(r-l)*(t-b)})
      if(house)continue
    }
    const wet=kind==='water'||kind==='river'
    const river=type==='waterway'
    if(!street&&!river){
      const holes=(v.innerLonLat||[]).map(r=>r.map(local))
      region(l,b,r,t,(k,i,j)=>{
        const x=i+.5,y=j+.5
        if(inside(line,x,y)){
          if(holes.some(h=>inside(h,x,y))){
            if(wet)choose(cells[k],'island',7)
          }else choose(cells[k],kind,wet?8:field?5:3)
        }
      })
    }
    for(let i=1;i<line.length;i++){
      const [x,y]=line[i-1],[u,w]=line[i]
      const distance=hypot(u-x,w-y)
      if(!distance||max(x,u)<0||min(x,u)>side||max(y,w)<0||min(y,w)>side)continue
      if(street||river||wet||!field)fit(scores,[min(x,u),min(y,w),max(x,u),max(y,w)],
        min(1,distance*3)*(wet?1.4:street ? .83 : .51),false,street ? .054 : .005)
      if(!(street||wet))continue
      const samples=min(128,Math.ceil(distance*8))
      for(let a=0;a<samples;a++){
        const f=(a+.5)/samples,px=x+f*(u-x),py=y+f*(w-y)
        if(px<0||py<0||px>=side||py>=side)continue
        const lot=cells[ix(px,py)]
        if(street){
          lot.streets+=111.32*distance/samples
          choose(lot,v.tags.class==='path'?'path':'street',2)
        }else choose(lot,river?'river':'shore',6)
      }
    }
  }
  if(!used)return null
  const moves=scores.map(s=>round(100*offsets[s.indexOf(min(...s))]))
  const node=(i,j)=>i*j===0||i===side||j===side?[i,j]:
    [i+moves[position(i,j,0)]/100,j+moves[position(i,j,1)]/100]
  const mesh=cells.map((_,k)=>{
    const x=k%side,y=floor(k/side)
    return [node(x,y),node(x+1,y),node(x+1,y+1),node(x,y+1)]
  })
  const limit=x=>min(65535,round(x))
  const record=({kind,houses,streets,corners},w,h)=>[terrainTypes.indexOf(kind),limit(houses),limit(streets),limit(corners),w,h]
  const rows=cells.map(c=>record(c,1,1))
  const claimed=new Set()
  // Keep the remaining small cut structures / playing fields whole by
  // grouping at most a compact 2 x 2. A huge feature stays subdivided.
  clear.sort((a,b)=>Number(b.field)-Number(a.field)||b.area-a.area)
  for(const {line,field,kind} of clear){
    let l=side,b=side,r=-1,t=-1
    for(const [x,y] of line){
      const i=clamp(floor(x)),j=clamp(floor(y))
      let a=i,c=j
      if(!inside(mesh[ix(i,j)],x,y))region(x-.24,y-.24,x+.24,y+.24,(k,u,v)=>{
        if(inside(mesh[k],x,y)){a=u;c=v}
      })
      l=min(l,a);b=min(b,c);r=max(r,a);t=max(t,c)
    }
    if(l===r&&b===t||r-l>1||t-b>1)continue
    const ids=[]
    region(l,b,r,t,k=>ids.push(k))
    if(ids.some(k=>claimed.has(k)||cells[k].rank>=6))continue
    const group={houses:0,corners:0,streets:0,kind:field?kind:'street'}
    for(const k of ids)for(const key of ['houses','corners','streets'])group[key]+=cells[k][key]
    if(group.houses*1.6+group.corners*.19+group.streets*.05+ids.length*57>530)continue
    for(const k of ids){rows[k]=null;claimed.add(k)}
    rows[ids[0]]=record(group,r-l+1,t-b+1)
  }
  return [moves,rows]
}
