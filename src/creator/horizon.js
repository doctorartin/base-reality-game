// Non-owning visual continuation. There are no doors, actors, passage
// links or collision boxes in this layer. Only the exact site is playable.
import * as T from 'three'
import {A} from '../malmo/materials.js'
import {Batch,from} from '../stockholm/geometry.js'
import {tree} from '../malmo/lund.js'
import {cityLimits} from '../playable.js'
import {local,mDist,overlaps} from './site.js'
import {regionalReference} from './reference.js'
import {bounds2,rectLoop,apart,signed,clipContours} from './contours.js'
import {mergeSurvey,carveBackdrop} from './surround.js'
import {quay,quayDepth} from './quay.js'
import {streetLimits} from './contract.js'
const {abs,min,max,sin,cos,hypot,atan2,round,PI}=Math

function tonal(row,typical){
  const area=abs(signed(row.ring))
  const levels=area<67?1:area<410?min(3,typical):area<1600?max(2,typical):max(4,typical)
  return row.height||min(28,levels*3.23+(area<155?1.7:1.04))
}
function mass(b,p,poly,h,near){
  const glass=p.span>34||p.finish==='curtain',seed=[...p.id].reduce((v,c)=>v+c.charCodeAt(0),0)
  const tile=A[p.finish]??(glass?A.curtain:[A.office,A.brick,A.stucco,A.office][seed%4])
  const color=glass?0xc2c3c4:[0xe6d6c6,0xc0ad9a,0xd1c1ac,0xe6ddd2][seed%4]
  const top=glass?0x686968:0x856255
  for(const [k,ring] of poly.entries())for(const [i,[x,z]] of ring.entries()){
    const [u,v]=ring[(i+1)%ring.length],w=hypot(u-x,v-z)
    if(w<.025)continue
    const a=atan2(z-v,u-x),left=[x,z],right=[u,v]
    const levels=max(1,round(h/3.5))
    const topY=h+.06
    // Native building atlases in metre-scaled bays. No opaque, generic
    // storefront fills a civic tower, a distant courtyard or an open field.
    const windows=tile===A.curtain||tile===A.office
    const surface=windows?tile:!k&&h>4&&w>2.7&&tile!==A.cast?A.office:tile
    const bays=max(1,round(w/(glass?2.45:3.55)))
    const floor=near&&w>4&&h>5?min(3.12,h*.43):.06
    b.wall(right,left,floor-.1,topY-floor,color,surface,[0,0,bays/(glass?4:3),max(1,levels-(floor>1?1:0))/2],.73)
    if(floor>1){
      b.wall(right,left,-.07,floor,0x939390,A.reflection,[0,0,bays/3,.88],.6)
      b.rail(left,right,floor-.08,.21,.23,0x686965,A.cast)
      b.rail(left,right,.23,.47,.23,0x887f73,A.granite)
      if(!k)for(let j=1;j<bays;j+=max(1,Math.ceil(bays/7))){
        const [px,pz]=from(x,z,a,j*w/bays)
        b.box(px,floor*.49,pz,.19,floor,.24,color,a,A.stone)
      }
    }
    if(near&&w>1.3)b.rail(left,right,h-.085,.2,.17,0x62615c,A.cast)
    if(near&&glass&&h>8&&w>8&&!k){
      // Projecting reveals and belt courses on the nearest large spans.
      // Keep rhythm in metres. Leave remote massing to two textured faces.
      const tone=[0xc9ccd1,0xc0ad9a,0x949798,0xd4cdc0][seed%4]
      const floors=min(10,max(2,levels-1))
      for(let j=1;j<floors;j++)
        b.rail(left,right,floor+(h-floor)*j/floors,.18,.27,0x727379,A.cast)
      for(let j=0;j<bays;j+=max(1,Math.ceil(bays/12))){
        const [px,pz]=from(x,z,a,j*w/bays)
        b.box(px,(h+floor)/2,pz,.23,h-floor,.42,tone,a,A.granite)
      }
    }
  }
  b.surface(poly,h,top,A.roof,4)
}

// Preserve the distinction between the carriageway and the pavement at
// a cut. Reconstruct only rectangular road segments, never irregular land
// or a protected neighbour. Both the paint and the tiny curb are clipped.
function streetSides(b,p,masks){
  if(p.kind!=='street'||p.ring.length!==4||p.holes?.length||p.finish&&p.finish!=='road')return
  const [a,c,d,e]=p.ring,x=c[0]-a[0],z=c[1]-a[1],w=e[0]-a[0],v=e[1]-a[1]
  const L=hypot(x,z),W=hypot(w,v)
  if(L<3||W<3.6||W>17||abs(x*w+z*v)>.008*L*W||hypot(d[0]-c[0]-w,d[1]-c[1]-v)>.012)return
  for(const sign of [-1,1]){
    const at=(f,s)=>{
      const offset=(sign>0?1:0)+sign*s/W
      return [a[0]+x*f+w*offset,a[1]+z*f+v*offset]
    }
    function band(lo,hi,y,color,tile,scale){
      const shape=[at(0,lo),at(1,lo),at(1,hi),at(0,hi)]
      if(sign<0)shape.reverse()
      for(const poly of carveBackdrop({ring:shape,box:bounds2(shape)},masks))b.surface(poly,y,color,tile,scale)
    }
    band(.05,1.83,-.042,0xe9e6dc,A.pavement,2.38)
    band(-.275,-.057,-.027,0xb5b3ad,A.road,2.5)
    band(-.064,.073,-.025,0xb2b0aa,A.granite,1.56)
  }
}

const perShape=parts=>parts.reduce((s,r)=>s+r.reduce((n,p)=>n+p.length,0),0)
const count=b=>[...b.bins.values()].reduce((v,q)=>v+q.idx.length/3,0)
const append=(dest,b)=>{
  for(const [key,buf] of b.bins){
    const target=dest.buffer(key),base=target.p.length/3
    for(const n of buf.idx)target.idx.push(n+base)
    for(const field of ['p','c','tile','uv'])for(const x of buf[field])target[field].push(x)
  }
}

export function horizon(parent,mats,site,pkg,sun,surround,preview){
  const h=site.bounds[2],limit=streetLimits.area.context
  const connected=site.kind==='extension'
  const regional=regionalReference(connected?{...site,kind:'area'}:site,undefined,515)
  const {items,notes}=mergeSurvey(site,pkg,[regional,surround])
  const levels=pkg.street.houses.map(q=>q.levels||1).sort((a,b)=>a-b)
  const typical=min(6,levels[Math.floor(levels.length/2)]||2)
  const localHouses=new Map(pkg.street.houses.map(q=>[q.id,q]))
  const places=Object.values(cityLimits).filter(p=>mDist(site.mark,p[0])<9500)
    .map(q=>q.map(p=>local(site.geo,p))).filter(q=>!apart(bounds2(q),[-560,-560,560,560]))
  const backdrop=new T.Group()
  parent.add(backdrop);backdrop.name='Reference only · outside the claim'
  let signature,inventory=[],stats={}

  function* layers(adjacent){
    const cut=adjacent.filter(p=>p.kind!=='interior'&&p.ring?.length>=3&&(!p.mark||mDist(site.mark,p.mark)<960))
      .map(p=>p.ring.map(v=>local(site.geo,v))).filter(r=>!apart(bounds2(r),[-560,-560,560,560]))
    const targets=cut.concat(places).map(r=>({ring:r,box:bounds2(r)})).sort((a,b)=>a.box[0]-b.box[0]||a.box[1]-b.box[1]||JSON.stringify(a.ring).localeCompare(JSON.stringify(b.ring)))
    const key=JSON.stringify(targets)
    if(signature===key)return
    signature=key
    const masks=[{ring:site.outline||rectLoop(site.bounds),box:site.bounds},...targets]
    const b=new Batch(mats),distant=new Batch(mats)
    const base=pkg.street.ground||'lawn',urban=base!=='lawn'
    const tile=A[base],color=urban?0xebe8e2:0xe0dcba,scale=urban?3.1:6.7
    // The below-grade substrate closes cracks at claim edges. Clip all
    // visible paint, walls and vegetation, even across a partial overlap.
    const wet=p=>p.kind==='canal'||p.kind==='water'
    const lower=!connected&&!!(quayDepth(site,pkg)||preview?.atlases.parts?.some(q=>quayDepth(q.site,q.pkg))||
      urban&&items.some(wet))
    const ground=connected?rectLoop([-590,-590,590,0]):rectLoop([-590,-590,590,590])
    // Only the water is sunken. Preserve the land just beyond every
    // other street and the original grade of native junctions.
    const basins=[]
    if(lower){
      if(urban)for(const p of items.filter(wet))for(const [ring, ...holes] of carveBackdrop(p,masks))
        basins.push({ring,box:bounds2(ring),holes})
      const [x0,z0]=site.game[0]
      for(const q of preview?.atlases.parts||[{site,pkg}])if(quayDepth(q.site,q.pkg)){
        const [u,v]=q.site.game[0]
        for(const patch of q.pkg.street.patches)if(patch.surface==='water'){
          const ring=patch.ring.map(([x,z])=>[x+u-x0,z+v-z0])
          basins.push({ring,box:bounds2(ring)})
        }
      }
      b.surface([ground],-1.12,0x829eae,A.water,7)
    }
    const baseLand=connected?carveBackdrop({ring:ground},targets):lower?carveBackdrop({ring:ground},basins):[[ground]]
    if(lower)for(const basin of basins)for(const h of basin.holes||[])baseLand.push([h])
    for(const shape of baseLand)
      b.surface(shape,-.11,regional?.shore?0x829eae:color,regional?.shore?A.water:tile,regional?.shore?7:scale)
    if(regional?.shore)for(const ring of regional.shore){
      const parts=carveBackdrop({ring},lower?masks.concat(basins):masks)
      for(const poly of parts)b.surface(poly,-.082,color,tile,scale)
    }
    const logs=[],rendered=[]
    let triangles=count(b),frontage=0
    for(const p of items){
      yield
      const [x,z,u,v]=p.box,entry={id:p.id,kind:p.kind,source:p.source,
        bounds:p.box.map(n=>+n.toFixed(2)),distance:round(p.distance),span:round(p.span),reduced:!!p.reduced}
      logs.push(entry)
      if(triangles>=limit-4){entry.reason='context budget';continue}
      const fragments=carveBackdrop(p,masks)
      if(!fragments.length){entry.reason='masked by playable or protected ground';continue}
      const q=localHouses.get(p.id)
      const height=q?.height||tonal(p,typical)
      const near=p.distance<h+44&&frontage<7600
      const draw=(detail)=>{
        const patch=new Batch(mats)
        for(const poly of fragments){
          if(p.kind==='roof')mass(patch,{...p,finish:p.finish||q?.skin},poly,height,detail)
          else{
            const street=p.kind==='street',wet=p.kind==='water'||p.kind==='canal',square=p.kind==='square'
            const finish=street?A[p.finish||'road']:wet?A.water:square?A.stone:A.lawn
            const tint=wet?0x7192a6:street?(finish===A.road?0xe4e1dd:0xe9e6dc):square?0xe2e1d7:p.kind==='field'?0xd1c698:0xc8d299
            const sunken=lower&&wet&&urban
            if(sunken&&detail)for(const loop of poly)quay(patch,loop,.97,site,true)
            patch.surface(poly,sunken?-.97:wet?-.048:street?-.034:portalHeight(p),tint,finish,wet?5:street?(finish===A.road?3.3:finish===A.brick?2.4:2.38):6.7)
          }
        }
        if(detail)streetSides(patch,p,masks)
        return patch
      }
      let patch=draw(near),n=count(patch)
      if(near&&(n>2600||triangles+n>limit)){patch=draw(false);n=count(patch);entry.reduced=true}
      if(!n||triangles+n>limit){entry.reason='context budget';continue}
      if(near)frontage+=n
      triangles+=n
      append(p.distance<h+70?b:distant,patch)
      entry.parts=fragments.length;entry.triangles=n;entry.vertices=perShape(fragments)
      if(p.kind==='roof'){
        entry.height=+height.toFixed(2)
        entry.heightSource=q?.height?'in-claim continuation':p.height?'hint':'inferred'
      }
      entry.center=[(x+u)/2,(z+v)/2]
      rendered.push({entry,fragments})
    }
    // Only verified planted areas get trees. No circular forest around
    // an unknown location, open water, fields or an industrial forecourt.
    let trees=0
    for(const {entry,fragments} of rendered)if(entry.kind==='park'&&entry.distance<170){
      for(const [ring] of fragments){
        if(trees>=14||triangles>limit-500)break
        const [l,t,r,d]=bounds2(ring)
        if(min(r-l,d-t)<8)continue
        const x=(l+r)/2,z=(t+d)/2,foot=rectLoop([x-3,z-3,x+3,z+3])
        if(masks.some(q=>!apart(q.box,bounds2(foot))&&overlaps(q.ring,foot,.1)))continue
        if(clipContours([ring],foot)[0]?.[0].length!==4)continue
        const foliage=new Batch(mats)
        tree(foliage,{x,z,h:6.58,i:trees+7,garden:true},false)
        const n=count(foliage)
        if(n+triangles<=limit){append(b,foliage);trees++;triangles+=n}
      }
    }
    backdrop.traverse(m=>m.geometry?.dispose());backdrop.clear()
    yield
    b.finish(backdrop,'Nearby context',true,true)
    yield
    distant.finish(backdrop,'Distant context',false,false)
    inventory=logs.concat(notes)
    stats={triangles,limit,trees,rendered:rendered.length,exclusions:targets.length,draws:backdrop.children.length}
    if(sun?.shadow)sun.shadow.needsUpdate=true
  }
  const report=()=>({...stats,features:inventory})
  const bearings=(x,z,yaw,fov)=>inventory.filter(q=>{
    if(!q.bounds)return false
    const [l,t,r,b]=q.bounds,u=(l+r)/2-x,v=(b+t)/2-z
    const half=Math.asin(min(1,hypot(r-l,b-t)/max(.01,2*hypot(u,v))))
    return abs(atan2(sin(atan2(-u,-v)-yaw),cos(atan2(-u,-v)-yaw)))<=fov/2+half
  }).map(q=>({id:q.id,reason:q.reason||'in bearing, occlusion unverified'}))
  // Only an invisible incoming private backdrop may be prepared in slices.
  // Consume the same ordered draw and triangle budget before showing it.
  let pending
  function warm(ms=Infinity,complete){
    if(!pending)return true
    const until=performance.now()+ms
    do{
      if(pending.next().done){pending=null;complete?.();return true}
    }while(ms===Infinity||performance.now()<until)
    return false
  }
  function context(adjacent){pending=layers(adjacent);warm()}
  // A verified private area has a fixed footprint. Clip it only once.
  if(preview?.defer)pending=layers(preview.adjacent)
  else context(preview?.adjacent||[])
  return {context,warm,report,bearings,show:visible=>{backdrop.visible=visible}}
}
const portalHeight=p=>p.kind==='square'?-.054:-.062
