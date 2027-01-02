import * as T from 'three'
import {labour} from '../malmo/labour.js'
import {labourId} from './public-art.js'
import {A} from '../malmo/materials.js'
import {tree,leaves} from '../malmo/lund.js'
import {perennial} from '../malmo/herbarium.js'
import {Batch,from,quad,bounds} from '../stockholm/geometry.js'
import {random} from '../stockholm/surfaces.js'
import {streetMaterials,cityMaterials} from './street-surfaces.js'
import {frontageSteps,fountain} from './living.js'
import {drawItem} from '../malmo/furniture.js'
import {villa} from './villa.js'
import {quay,quayDepth} from './quay.js'
import {curbIntervals} from './streetscape.js'
import {clipped,regionalReference} from './reference.js'
import {cladding} from './cladding.js'
import {signage} from './directions.js'
import {roofSet,deckHeight,touches as onSlab} from './contract.js'
import {horizon} from './horizon.js'
import {groundCover} from './ground-cover.js'
import {locality} from './locality.js'
import {removable,resetStruck} from './displacement.js'
import {furniture,resetFurniture,livingTree} from './furniture.js'
import {installed,cityProps,houseBox,streetBox,waterBox,continuation,laneFinish} from './contract.js'
import {overlaps,local,mDist} from './site.js'
import {cityLimits} from '../playable.js'
import {inkSurface} from '../ink.js'
import {splitWood} from '../prop-play.js'
import {action,choice} from '../interaction.js'

const {PI,sin,cos,atan2,hypot,max,min,abs,floor}=Math
const ride='br/car@1',paint='br/panel@1'
const rad=a=>a*PI/180
// Clip the finish too, not just the centreline. A diagonal pavement must
// never paint over an adjoining claim or the protected end of a street.
import {clipContours} from './contours.js'
function trimmed(batch,ring,limits,y,color,tile,scale,outline,detail=0){
  if(outline){
    for(const shape of clipContours([ring],outline,false,true))batch.surface(shape,y,color,tile,scale,scale,undefined,detail)
    return
  }
  for(let i=0;i<4;i++){
    const sign=i<2?-1:1,k=i%2,edge=limits[i]
    const points=ring;ring=[]
    for(const [j,p] of points.entries()){
      const q=points[(j+1)%points.length],s=(p[k]-edge)*sign,t=(q[k]-edge)*sign
      if(s<=0)ring.push(p)
      if(s*t<0)ring.push(p.map((v,l)=>v+s*(q[l]-v)/(s-t)))
    }
  }
  if(ring.length>=3)batch.surface([ring],y,color,tile,scale,scale,undefined,detail)
}
function joinFinishes(b,site){
  for(const j of site.joins){
    const [u,z]=continuation(j),w=j.width*.5/abs(j.dz)
    const road=j.kind==='road',cycle=j.kind==='cycle'
    trimmed(b,[[j.x-w,0],[j.x+w,0],[u+w,z],[u-w,z]],site.bounds,
      road?.004:cycle?.009:.011,road?0xe4e1dd:cycle?0xb7735d:0xe9e6dc,road||cycle?A.road:A.pavement,road?3.3:2.38)
    if(road&&j.width>5)for(const s of [.35,3.8]){
      const line=(d,x)=>[j.x+j.dx*d+x,j.dz*d]
      b.surface([[line(s,-.047),line(s,.047),line(s+1.6,.047),line(s+1.6,-.047)]],.018,0xe6e2d7)
    }
  }
}
function lane(batch,[x,z,u,v,w],detail,limits,finish='road',outline,roads,northAmerican=false){
  const L=hypot(u-x,v-z),a=atan2(z-v,u-x)
  const f=(s,d)=>from(x,z,a,s,d)
  const end=(s,d)=>{
    const [p,q]=f(s,0),[X,Z]=f(s,d)
    if(abs(u-x)>.01&&(abs(p-limits[0])<.002||abs(p-limits[2])<.002))return [p,Z+(p-X)*(v-z)/(u-x)]
    if(abs(v-z)>.01&&(abs(q-limits[1])<.002||abs(q-limits[3])<.002))return [X+(q-Z)*(u-x)/(v-z),q]
    return [X,Z]
  }
  function strip(d,y,width,tile,scale,col,fine=1){
    if(!limits)return batch.strip(f(0,d),f(L,d),y,width,col,tile,scale)
    const small=d-width/2,big=d+width/2
    const parts=roads&&d&&finish==='road'?curbIntervals([x,z,u,v],d,width,roads):[[0,L]]
    for(const [lo,hi] of parts)
      trimmed(batch,[end(lo,small),end(hi,small),end(hi,big),end(lo,big)],limits,y,col,tile,scale,outline,fine)
  }
  const road=finish==='road'
  strip(0,.004,w,A[finish],road?3.3:finish==='brick'?2.4:2.38,road?0xe4e1dd:0xe9e6dc,0)
  for(const k of [-1,1]){
    const offset=k*w*.5
    if(!road){
      strip(offset,.009,.106,A.granite,1.56,0xb2b0aa)
      continue
    }
    // Local defaults only for generated verges. Painted patches and
    // authored lane materials still use their submitted finish.
    strip(offset+k*.94,.006,1.78,northAmerican?A.concrete:A.pavement,northAmerican?1.81:2.38,northAmerican?0xe7e1d5:0xe9e6dc,0)
    strip(offset-k*.133,.007,.25,A.road,2.5,0xb5b3ad)
    strip(offset,.013,.142,northAmerican?A.concrete:A.granite,1.56,northAmerican?0xd4ccbe:0xb2b0aa)
    strip(offset+k*1.88,.002,.17,A.gravel,1.46,0xd7c488)
    if(!detail)continue
    if(roads&&w>=5.6)strip(offset-k*.23,.012,.087,-1,3.3,0xeae7da)
    strip(k*w*.264,.006,.36,A.road,3.3,0xd6d5d3)
    const usable=roads?curbIntervals([x,z,u,v],offset-k*.24,.3,roads):[[0,L]]
    for(let s=2.93;s<L-.7;s+=16.4){
      if(!usable.some(([lo,hi])=>s>lo+.4&&s<hi-.4))continue
      const [X,Z]=f(s,offset-k*.24)
      if(limits&&(X<limits[0]+.4||X>limits[2]-.4||Z<limits[1]+.4||Z>limits[3]-.4))continue
      const drain=(X,Z,y,w,d,tint)=>{
        if(batch.flat)batch.flat(X,y,Z,w,d,a,tint)
        else trimmed(batch,quad(X,Z,w,d,a),limits,y,tint,-1,2,outline,2)
      }
      drain(X,Z,.014,.55,.283,0x353438)
      for(let i=0;i<6;i++){
        const [g,h]=f(s-.21+i*.084,offset-k*.24)
        drain(g,h,.015,.029,.263,0x716f69)
      }
    }
  }
}
function hedge(b,x,z,a,i,length=2.72,near=true){
  const rng=random(9747+i*33233),H=1.115+.123*rng(),c=i%3?0xa5c185:0xaec08a
  b.box(x,H*.472,z,length-.032,H*.926,.689,c,a,A.lawn,1.08)
  if(!near)return
  for(let j=0;j<12;j++){
    const offset=j/12-.45
    const [X,Z]=from(x,z,a,length*offset,(j%2?1:-1)*.327)
    b.panel(X,.021,Z,1.09+rng()*.3,H*(1.04+rng()*.17),a+.66*(rng()-.5),j%3?0xc0d186:0x87ad71,'leaf',leaves(0,j%3===1),.63)
    if(j%2===0){
      const [u,v]=from(x,z,a,length*offset)
      b.flat(u,H*(.949+rng()*.043),v,.97,1.027,a+.3*rng(),0xa9c987,'leaf',leaves(0))
    }
  }
  b.box(x,.066,z,length,.131,.786,0x918977,a,A.dressed,1.86)
  if(i%3===1)perennial(b,x+.48,.01+z,a,.65,.28,.31,3,false,.02,i)
}
function lamp(b,x,z,a){
  b.post(x,.006,z,.64,.124,0x525552,7,.098)
  b.post(x,.65,z,4.165,.081,0x777e80,7,.047)
  const [u,v]=from(x,z,a,0,.78)
  b.link([x,4.71,z],[u,4.9,v],.048,0x72777b,6)
  b.box(u,4.87,v,.3,.128,.669,0x55595b,a)
  b.box(u,4.792,v,.246,.054,.538,0xebe9d8,a)
}
function panel(b){
  for(const d of [-1,1]){
    b.box(d*1.052,1,0,.096,2,.139,0x464745)
    b.box(d*1.052,.19,0,.134,.36,.32,0xb2af9e,0,A.dressed)
    b.panel(0,.514,d*.092,1.984,1.316,d===1?0:PI,0xe1ddcf,A.concrete,[.012,.016,.326,.48],.94)
  }
  b.box(0,1.17,0,1.991,1.442,.168,0xbab7ad,0,A.concrete)
  b.box(0,1.933,0,2.23,.116,.305,0x34423e)
  b.box(0,.466,0,2.11,.085,.239,0x4f514e)
  // A small palette on the rail reads as a legal paint board.
  for(const k of [-1,1])for(let i=0;i<4;i++)b.box(-.827+i*.178,.466,k*.124,.158,.054,.016,
    [0xd67456,0xdaba70,0x5c9987,0x6882ae][i])
}
function crate(b){
  for(let j=0;j<5;j++){
    for(const k of [-1,1]){
      b.box(0,.114+j*.158,k*.379,.91,.148,.039,0xe5c9af,0,A.oak,1.8)
      b.box(k*.426,.114+j*.158,0,.04,.147,.737,0xf9d5b4,0,A.oak,1.8)
    }
    b.box(-.351+j*.176,.85,0,.16,.042,.758,0xd7bb9f,0,A.oak)
  }
  for(const k of [-1,1])for(const f of [-1,1]){
    b.box(f*.38,.45,k*.4,.058,.865,.02,0xac8964)
    b.box(f*.383,.134,k*.408,.083,.083,.019,0x57504a)
  }
  b.box(0,.53,.406,.326,.18,.018,0xe0d3ab)
  b.box(-.031,.549,.417,.225,.02,.006,0x646359)
  b.box(-.05,.509,.417,.185,.02,.006,0x646359)
}
function object(group,scene,o,world){
  const a=streetBox(o),[x,z]=world(o.x,o.z),yaw=rad(o.turn),board=o.mesh===paint
  const root=new T.Group(),mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const bin=new Batch({ink:mat,city:'Street'})
  // Geometry for these two small moving targets uses the first-party
  // solids only, independently highlightable from the static draw.
  const can=o.mesh==='br/bin@1',seat=o.mesh==='br/bench@1'
  if(board)panel(bin)
  else if(can||seat)drawItem(bin,{kind:can?'waste_basket':'bench',x:0,z:0,i:1,a:0},true)
  else crate(bin)
  bin.finish(root,o.id)
  root.name=o.id;root.position.set(o.x,0,o.z);root.rotation.y=yaw
  group.add(root)
  const target={a,root,mat,bones:{},x,z,y:board?1.2:.51,o,active:0,mark:0,light:false,native:true}
  const labels=installed[o.mesh]
  removable(a,{kind:o.mesh,root,owner:target,angle:group.rotation.y})
  target.menu=choice(target,action('make',labels[5],-1),board?action('change',labels[6]):null)
  if(board){
    const normal=new T.Vector3(sin(yaw),0,cos(yaw))
    target.ink=inkSurface(scene,{x,z,normal,signY:1.207,inkWidth:1.74,inkHeight:1.087,inkOffset:.098})
  }else if(can){
    // Share native search/loot and push. Keep the existing kick binding
    // when the search system is unavailable (for example a legacy player).
    target.bin={kind:'bin',x,z,w:a.w,d:a.d,h:a.h,
      get broken(){return !!target.broken},
      available:p=>group.visible&&!target.broken&&Math.abs(p.level||0)<.42,
      mask(){
        if(!this.searchMask){
          root.updateWorldMatrix(true,true)
          this.searchMask={geometry:root.children[0].geometry.clone().applyMatrix4(root.children[0].matrixWorld)}
        }
        return this.searchMask
      },
      knock(){if(target.broken)return false;target.break();return true}}
    target.break=()=>{
      if(target.broken)return
      let age=0
      a.broken=true
      target.broken={update(dt){
        age=min(.72,age+dt)
        root.rotation.x=-1.53*T.MathUtils.smoothstep(age,0,.48)
        root.position.y=.213*min(1,age*3)+.24*sin(PI*age/.72)
      },reset(){root.rotation.x=0;root.position.y=0}}
    }
  }else{
    target.break=()=>{
      if(target.broken)return
      const mesh=root.children[0],geom=mesh.geometry,planks=[{src:geom.attributes.position.array,indices:geom.index.array}]
      target.broken=splitWood(root,{x:0,z:0,w:labels[0],d:labels[1],benchMesh:mesh,planks})
      a.broken=true;target.mark=0
    }
  }
  return target
}

function surroundings(parent,mats,site,pkg,sun,surround){
  const h=site.selection.size*.5,S=174
  const modern=pkg.street.version>=2
  const source=pkg.street.context
  const outer=[-S,-S,S,S],data=regionalReference(site,undefined,S)||surround||(source&&{vectors:[
    ...source.roads.map(([x,z,u,v,width])=>({width,points:[[x,z],[u,v]]})),
    ...source.roofs.map((points,i)=>({geometry:'building outline',points,height:source.heights?.[i]}))
  ]})
  const protectedCities=Object.values(cityLimits).filter(p=>mDist(site.mark,p[0])<8500)
    .map(q=>q.map(p=>local(site.geo,p))).filter(q=>overlaps(q,quad(0,0,S*2,S*2),4))
  const backdrop=new T.Group()
  parent.add(backdrop);backdrop.name='Reference only · outside the claim'
  let signature
  return places=>{
    const cutoff=places.filter(q=>q.kind!=='interior'&&q.ring?.length&&q.mark&&mDist(site.mark,q.mark)<440)
      .map(q=>q.ring.map(p=>local(site.geo,p)))
    const id=JSON.stringify(cutoff)
    if(signature===id)return
    signature=id
    backdrop.traverse(m=>m.geometry?.dispose());backdrop.clear()
    const batch=new Batch(mats),rng=random(538839)
    const box=quad(0,0,h*2,h*2)
    const masks=[...cutoff,...protectedCities].map(ring=>({ring,box:bounds(ring)}))
    const protectedArea=ring=>{
      if(!masks.length)return false
      const [x,y,u,v]=bounds(ring)
      return masks.some(({ring:q,box:[l,t,r,b]})=>x<r+1.6&&u>l-1.6&&y<b+1.6&&v>t-1.6&&overlaps(ring,q,1.6))
    }
    const eligible=ring=>!overlaps(box,ring,.05)&&!protectedArea(ring)
    // There is no solid, picker primitive or catalog entry for a background
    // item. A newer neighboring claim wins even if only its corner intersects.
    const step=29,finish=pkg.street.ground||'lawn'
    const landscape=patch=>batch.surface([patch],-.026,finish==='lawn'?0xe0dcba:0xebe8e2,A[finish],finish==='lawn'?6.7:3.1)
    for(let x=-S;x<S;x+=step)for(let z=-S;z<S;z+=step){
      const ground=quad(x+step/2,z+step/2,step,step)
      if(!protectedArea(ground))landscape(ground)
      else{
        for(let u=x;u<x+step;u+=2.9)for(let v=z;v<z+step;v+=2.9){
          const patch=quad(u+1.45,v+1.45,2.9,2.9)
          if(!protectedArea(patch))landscape(patch)
        }
      }
    }
    const lanes=[]
    for(const row of data?.vectors||[])if(row.width>=2.8){
      for(let i=1;i<row.points.length;i++){
        const e=clipped(row.points[i-1],row.points[i],outer)
        if(!e)continue
        let [p,q]=e
        const cut=clipped(p,q,site.bounds)
        const parts=cut?[[p,cut[0]],[cut[1],q]]:[[p,q]]
        for(const [[x,z],[u,v]] of parts){
          const L=hypot(u-x,v-z),angle=atan2(z-v,u-x)
          if(L<.25)continue
          // A bundled extract may have a generic six-metre road. At a
          // continuous centreline let the street's measured width and finish
          // carry beyond the claim. Do not extend, move or connect a line.
          const joined=modern?pkg.street.lanes.findIndex(([a,b,c,d])=>{
            const len=hypot(c-a,d-b)
            return min(hypot(x-a,z-b),hypot(u-a,v-b),hypot(x-c,z-d),hypot(u-c,v-d))<.5&&
              abs((u-x)*(c-a)+(v-z)*(d-b))>.97*len*L
          }):-1
          const width=joined<0?row.width:pkg.street.lanes[joined][4]
          // Segment the lead-in so that a claim 80 m away does not hide
          // the continuation just across the play limit.
          const n=Math.ceil(L/18)
          for(let j=0;j<n;j++){
            const p=from(x,z,angle,L*j/n),q=from(x,z,angle,L*(j+1)/n)
            if(protectedArea(quad((p[0]+q[0])*.5,(p[1]+q[1])*.5,L/n,width+4,angle)))continue
            const part=[...p,...q,width];lanes.push(part)
            lane(batch,part,false,null,laneFinish(pkg,joined))
          }
        }
      }
    }
    // Carry the planted verges only along actual centreline continuations.
    // Leave regular gaps, check both building rings and the other streets.
    let gardens=0
    const housing=(data?.vectors||[]).filter(row=>row.geometry==='building outline'&&row.points.length>=3)
    for(const lane of lanes){
      if(gardens>=12)break
      const [x,z,u,v,w]=lane,L=hypot(u-x,v-z),mid=[(x+u)/2,(z+v)/2]
      if(L<8||!pkg.street.lanes.some(([a,b,c,d])=>{
        const s=((mid[0]-a)*(c-a)+(mid[1]-b)*(d-b))/((c-a)**2+(d-b)**2)
        return (s<0||s>1)&&hypot(a+s*(c-a)-mid[0],b+s*(d-b)-mid[1])<.9&&
          max(abs(mid[0]),abs(mid[1]))<h+77
      }))continue
      const angle=atan2(z-v,u-x)
      const clear=(shape)=>eligible(shape)&&!housing.some(q=>overlaps(shape,q.points,.2))&&
        !lanes.some(seg=>seg!==lane&&overlaps(shape,quad((seg[0]+seg[2])*.5,(seg[1]+seg[3])*.5,
          hypot(seg[0]-seg[2],seg[1]-seg[3]),seg[4]+3.46,atan2(seg[1]-seg[3],seg[2]-seg[0])),.1))
      for(const k of [-1,1]){
        const [X,Z]=from(x,z,angle,L*(k===1?.33:.66),k*(w/2+2.82))
        const length=min(6.83,L*.56)
        if(clear(quad(X,Z,length+.13,.94,angle)))hedge(batch,X,Z,angle,17+gardens+k,length,false)
        const [U,V]=from(x,z,angle,L*(k===1?.61:.34),k*(w/2+4.45))
        if((k===1||gardens%2===1)&&clear(quad(U,V,3.68,3.68))){
          tree(batch,{x:U,z:V,h:6.2+3.8*rng(),i:79+gardens+k,garden:true},false)
        }
      }
      if(gardens%2===0){
        const [U,V]=from(x,z,angle,L*.5,w*.5+1.61)
        if(clear(quad(U,V,1.45,1.45)))lamp(batch,U,V,angle+PI)
      }
      gardens++
    }
    let homes=0,j=0
    const rows=housing.slice().sort((a,b)=>hypot(...a.points[0])-hypot(...b.points[0]))
    // Optional survey heights win. Otherwise borrow the block's median
    // silhouette for larger footprints. This scenery remains approximate.
    const levels=pkg.street.houses.map(h=>h.levels||1).sort((a,b)=>a-b)
    const typical=min(5,levels[floor(levels.length*.5)]||1)
    for(const {points:ring,height} of rows){
      if(homes>=75||ring.length<3||ring.length>18||!eligible(ring))continue
      const [l,t,r,b]=bounds(ring)
      if(r-l<2||b-t<2||max(r-l,b-t)>43)continue
      const home={ring,wall:['lime','brick','ochre','lime'][homes%4],roof:homes%2?'clay':'slate'}
      if(modern){
        home.height=height
        home.levels=height?max(1,Math.round(height/3.25)):(r-l)*(b-t)>40?typical:1
        home.backdrop=true
        if(home.levels>4)home.roof='flat'
      }
      villa(batch,home,homes,lanes.length?lanes:pkg.street.lanes,max(abs(l+r),abs(t+b))<2*(h+37)?'frontage':false)
      homes++
      const x=l+rng()*(r-l),z=t-3.5-rng()*2.2
      const roadFree=lanes.every(([u,v,a,b,w])=>{
        const f=min(1,max(0,((x-u)*(a-u)+(z-v)*(b-v))/((u-a)**2+(v-b)**2)))
        return hypot(x-u-f*(a-u),z-v-f*(b-v))>w/2+2
      })
      if(roadFree&&eligible(quad(x,z,9,9))){
        tree(batch,{x,z,h:5.63+4.5*rng(),i:31+j++,garden:true},false)
        if(homes%2===1&&eligible(quad(x,z+2,4,2)))hedge(batch,x,z+2,.11,j+9,3.71,false)
      }
    }
    // Soft tree line for regions without survey coverage. No fabricated
    // street connections, property outlines, entrances or neighbor solids.
    if(!rows.length)for(let i=0;i<52;i++){
      const r=43+h+rng()*48,theta=i*2.4,x=r*cos(theta),z=r*sin(theta)
      if(eligible(quad(x,z,10,10)))tree(batch,{x,z,h:5+5.5*rng(),i,garden:true},false)
    }
    batch.finish(backdrop,'Non-playable context',true,true)
    for(const m of backdrop.children)if(m.material===mats.leaf)m.castShadow=true
    if(sun)sun.shadow.needsUpdate=true
    backdrop.position.y=-.004
  }
}
// This runs only for a camera that rises as far as a deck or canopy.
// Shorten the actual eye segment, never clamp ground movement to a roof
// projection. Reuse the same surface triangles and height functions.
function overheadProtection(def,mesh){
  if(!def.panels?.length&&!def.decks?.length)return
  const slabs=roofSet(def).surfaces.filter(s=>s.house==null)
  const low=Math.min(...slabs.map(s=>s.floor-.28),
    ...(def.panels||[]).filter(p=>!p.wall).map(p=>Math.min(...p.net.flat().map(q=>q[1]))))
  if(!Number.isFinite(low))return
  const origin=new T.Vector3(),v=new T.Vector3(),light=new T.Raycaster(),hits=[]
  return (p,cam,here)=>{
    origin.set(p.x,(p.level||0)+1.33,p.z)
    if(Math.max(origin.y,cam.y)<low-.15)return
    v.subVectors(cam,origin)
    const len=v.length()
    if(len<.1)return
    v.normalize()
    let stop=len
    if(mesh){
      hits.length=0
      mesh.updateWorldMatrix(true,false)
      light.set(origin,v);light.near=.04;light.far=len+.16
      const hit=light.intersectObject(mesh,false,hits)[0]
      if(hit)stop=Math.min(stop,Math.max(.04,hit.distance-.19))
    }
    if(slabs.length){
      for(let d=0;d<=stop+.11;d+=.105){
        const level=origin.y+d*v.y
        if(level<low-.1)continue
        const [x,z]=here(p.x+d*v.x,p.z+d*v.z)
        if(slabs.some(s=>{
          if(level<s.floor-.39||level>s.top+.1||!onSlab(s,x,z,.13))return false
          const delta=level-deckHeight(s,x,z)
          return delta<.1&&delta>-.39
        })){
          stop=Math.min(stop,Math.max(.04,d-.13));break
        }
      }
    }
    if(stop<len)cam.copy(origin).addScaledVector(v,stop)
  }
}
export function* renderStreet(site,pkg,group,scene,world,blocks,actors,sky,surround,preview){
  const modern=pkg.street.version>=2,remote=site.kind==='area'
  const mats=(modern?cityMaterials:streetMaterials)(site,pkg,sky,preview?.atlases),b=new Batch(mats)
  const {houses,lanes}=pkg.street
  if(preview?.atlases?.lighting)b.surfaceOrigin=site.game[0].map(v=>18000-v)
  const [l,t,r,d]=site.bounds
  const ground=pkg.street.ground||'lawn'
  const depth=quayDepth(site,pkg)
  const base=modern?groundCover():b
  const {streets}=locality(site)
  const northAmerican=streets==='US'||streets==='CA'
  let land=[[site.outline||quad((l+r)/2,(t+d)/2,r-l,d-t)]]
  if(depth)for(const p of pkg.street.patches)if(p.surface==='water'){
    land=p.holes?p.holes.map(r=>[r]):land.flatMap(poly=>clipContours(poly,p.ring,true))
  }
  for(const poly of land)base.surface(poly,remote?-.022:.002,ground==='lawn'?0xe0dcba:0xebe8e2,A[ground],ground==='lawn'?6.7:3.1)
  for(const [index,p] of (pkg.street.patches||[]).entries()){
    const wet=p.surface==='water',lawn=p.surface==='lawn'
    const level=wet&&depth?-depth:(remote?-.012:.0025)+index*.00005
    const floor=wet&&depth?b:base
    floor.surface([p.ring,...(p.holes||[])],level,wet?0x89b9bf:lawn?0xe0dcba:0xebe8e2,A[p.surface],lawn?6.7:3.1)
    if(wet){
      if(depth){
        if(p.holes)for(const ring of p.holes)quay(b,ring,depth,site)
        else quay(b,p.ring,depth,site)
      }
      blocks.push(waterBox(p,index))
    }
  }
  if(!remote)joinFinishes(base,site)
  const roads=pkg.street.version===3?lanes.filter((q,j)=>laneFinish(pkg,j)==='road'):null
  for(const [j,strip] of lanes.entries()){
    yield
    lane(base,strip,true,modern?[l,t,r,remote?d:-8]:null,laneFinish(pkg,j),site.outline,roads,northAmerican)
  }
  if(modern)base.finish(b)
  const buildings=modern?new Batch(mats):null
  const doors=modern?yield* frontageSteps(buildings,site,pkg,group,world):[]
  yield
  buildings?.finish(group,'District houses')
  // V1 villas occupy a span between paving and props in the older draw.
  const start=new Map([...b.bins].map(([key,v])=>[key,v.idx.length]))
  for(const [i,home] of houses.entries()){
    if(!modern) villa(b,home,i,lanes)
    blocks.push({...houseBox(home,i),houseIndex:i})
  }
  const end=new Map([...b.bins].map(([key,v])=>[key,v.idx.length]))
  yield
  const props=furniture(pkg,site,group,blocks,mats,world)
  yield
  const breakaway=[]
  let car=null,i=0
  for(const o of pkg.objects){
    if(!Object.hasOwn(installed,o.mesh)||Object.hasOwn(cityProps,o.mesh)||livingTree(o,pkg)||o.mesh==='br/walker@1')continue
    if(o.mesh===ride){car=o;continue}
    if(installed[o.mesh][5]){
      const prop=object(group,scene,o,world)
      if(prop.bin)prop.bin.available=p=>{
        if(!group.visible||prop.broken||Math.abs(p.level||0)>.42||hypot(p.x-prop.x,p.z-prop.z)>6.5)return false
        const [u,v]=local(site.game,[p.x,p.z])
        const n=Math.ceil(hypot(o.x-u,o.z-v)/.18)
        for(let j=1;j<n;j++)
          if(blocks.some(q=>q!==prop.a&&onSlab(q,u+(o.x-u)*j/n,v+(o.z-v)*j/n,.16)))return false
        return true
      }
      actors.push(prop);blocks.push(prop.a);continue
    }
    const yaw=rad(o.turn),a=streetBox(o)
    const offsets=new Map([...b.bins].map(([key,v])=>[key,v.p.length]))
    if(o.mesh===labourId)labour(b,{x:o.x,z:o.z,a:yaw},true)
    if(o.mesh==='br/fountain@1')fountain(b,o.x,o.z)
    if(o.mesh==='br/tree@1')tree(b,{x:o.x,z:o.z,h:5.46+(i%4)*.39,i:i+5,garden:true},true)
    if(o.mesh==='br/lamp@1')lamp(b,o.x,o.z,yaw)
    if(o.mesh==='br/hedge@1')hedge(b,o.x,o.z,yaw,i)
    // First-generation kits share the frontage batch. Remember only
    // their own ranges, including leaf cards on a different material.
    if(o.mesh!=='br/fountain@1'&&o.mesh!==labourId){
      const parts=[]
      for(const [key,buf] of b.bins){
        const start=offsets.get(key)||0,length=buf.p.length-start
        if(length)parts.push({key,offset:start/3,length})
      }
      if(parts.length){
        breakaway.push(...parts)
        removable(a,{parts,kind:o.mesh.slice(3,-2),angle:group.rotation.y})
      }
    }
    blocks.push(a);i++
  }
  const first=group.children.length,modes=[...b.bins].filter(([,v])=>v.idx.length)
  b.finish(group,'Frontages')
  for(const part of breakaway)part.attr=group.children[first+modes.findIndex(([key])=>key===part.key)].geometry.attributes.position
  for(const [i,[key]] of modes.entries())group.children[first+i].userData.shellSpan=[start.get(key)||0,end.get(key)||0]
  // One cached static sun pass, same vector and resolution as the city.
  // Standalone rooms and existing places never enter this branch.
  for(const part of group.children)if(part.material===mats.leaf)part.castShadow=true
  const sun=scene.children.find(o=>o.isDirectionalLight)
  function focusSun(){
    if(!sun||!remote||site.regional)return
    const [x,z]=world(0,0)
    sun.target.position.set(x,0,z)
    sun.position.set(x-50,70,z+60)
    sun.shadow.needsUpdate=true
  }
  // Preparing a neighbour must not move the active street's shadow camera.
  if(!preview)focusSun()
  const view=!site.regional&&(remote||site.outline)&&pkg.street.version===3?horizon(group,mats,site,pkg,sun,surround,preview):null
  yield
  const panels=yield* cladding(group,mats,sky,pkg.street.panels,view)
  yield
  const warmContext=preview?ms=>view.warm(ms,panels?.refresh):undefined
  const showContext=preview?visible=>{
    if(visible&&!preview)focusSun()
    view.show(visible)
  }:view?.show
  const context=view?places=>{view.context(places);panels?.refresh()}:remote&&!site.regional?surroundings(group,mats,site,pkg,sun,surround):null
  const shield=overheadProtection(pkg.street,panels?.mesh)
  const guide=props.some(q=>q.kind==='directory')?signage(pkg,site,props,doors,blocks,(x,z)=>local(site.game,[x,z]),world):null
  return {car,depth,focusSun,detail:panels?.detail,doors,mats,context,showContext,warmContext,props,shield,guide,report:view?.report,bearings:view?.bearings,reset(){
    resetStruck(blocks)
    resetFurniture(props)
    if(guide)guide.current=null
    for(const a of actors)if(a.native){
      a.ink?.reset();a.broken?.reset();a.broken=null;a.a.broken=false
      a.mark=0;a.active=0;a.mat.emissive.setHex(0)
    }
  },dispose(){
    this.reset()
    for(const a of actors)a.bin?.searchMask?.geometry.dispose()
    panels?.dispose();mats.dispose()
  }}
}
