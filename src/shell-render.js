import {localEntrance} from './entrances.js'
import {Color,MeshStandardMaterial,BufferGeometry,Float32BufferAttribute,Group,Mesh,MeshLambertMaterial,DoubleSide,Vector3,Vector2,ShapeUtils} from 'three'

import {snapperupsgatan} from './snapperupsgatan.js'
import {bakeFinishes,detailUV} from './exterior-finishes.js'
import {chimney,recessedWall} from './exterior-detail.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// All geographic bounds come from the game's unit. Call only after validating
// the declarative scene against that unit's footprint, revision and limits.
export function renderShell(design,unit,palette){
  const block=design.schema==='wayfinder/block/1'
  const shell=block?design.museum:design
  const details=design.details
  // Bundled pavement has its own two finishes. Skip the unused legacy bake.
  const streetArt=!!unit.bundled&&block
  const maps=details?bakeFinishes(streetArt?{...details,paving:undefined}:details):{}
  const scene=new Group(),materials=new Map()
  const owned=new Set(Object.values(maps))
  function face(name,points,source,uv,normal,layer=0){
    const matKey=name==='sign'?source:name
    if(!materials.has(matKey)){
      const material=source?.isMaterial?source.clone():new MeshLambertMaterial(source?.isTexture?
        {map:source}:{color:source})
      material.side=DoubleSide
      if(layer){
        material.polygonOffset=true
        material.polygonOffsetFactor=-layer
        material.polygonOffsetUnits=-layer
      }
      if(name==='sign'&&source?.isTexture)material.addEventListener('dispose',()=>source.dispose())
      if(owned.delete(source))material.addEventListener('dispose',()=>source.dispose())
      materials.set(matKey,material)
    }
    const vertices=points.map(p=>new Vector3(...p))
    const n=vertices[1].clone().sub(vertices[0]).cross(vertices[2].clone().sub(vertices[0]))
    const order=points.length===4?[0,1,2,0,2,3]:[0,1,2]
    if(n.dot(new Vector3(...normal))<0)order.reverse()
    const geometry=new BufferGeometry()
    geometry.setAttribute('position',new Float32BufferAttribute(points.flat(),3))
    geometry.setAttribute('uv',new Float32BufferAttribute(uv.flat(),2))
    geometry.setIndex(order)
    geometry.computeVertexNormals()
    const mesh=new Mesh(geometry,materials.get(matKey))
    mesh.name=name
    mesh.receiveShadow=true
    mesh.castShadow=!['walk','road'].includes(name)
    scene.add(mesh)
    return mesh
  }
  const {footprintXZ:ring,baseY,wallHeight,roof}=shell
  const eave=baseY+wallHeight,at=(p,h)=>[p[0],h,p[1]]
  const bounds=points=>{
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
    return [Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]
  }
  const contextBarriers=[]
  const street=streetArt?snapperupsgatan(unit,scene,face,owned,contextBarriers):null
  function groundFace(layer,points) {
    if(street)return street.ground(points)
    const road = layer === 'road', tile = road ? 7.2 : maps.setts ? 2.8 : 4.8
    face(layer,points.map(p=>at(p,baseY)),road ? palette.roadMap : maps.setts||palette.pavement,
      points.map(([x,z])=>[x/tile,-z/tile]),[0,1,0])
  }

  for(const [layer,points] of Object.entries(unit.ground))groundFace(layer,points)
  for(const part of unit.context){
    groundFace('road',part.road)
    for(const triangle of part.walk)groundFace('walk',triangle)
  }
  // A narrow flush stone edging uses the exact road/sidewalk endpoints.
  // Its width is a visual estimate and adds no step to the collision surface.
  function edgeStone(a,b){
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
    const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2]
    const sign=Math.sign((unit.center[0]-mid[0])*dz-(unit.center[1]-mid[1])*dx)
    const inset=p=>[p[0]+sign*dz/len*.14,p[1]-sign*dx/len*.14]
    const pts=[a,b,inset(b),inset(a)]
    const edging=face('granite edging',pts.map(p=>at(p,baseY+.006)),palette.stone,
      pts.map(([x,z])=>[x/3,-z/3]),[0,1,0])
    if(maps.setts){
      edging.material.vertexColors=true
      edging.geometry.setAttribute('color',new Float32BufferAttribute(
        [.29,.21,.15, .22,.15,.09, .92,.86,.83, .84,.79,.73],3))
    }
  }
  if(!street){
    edgeStone(unit.ground.walk[0],unit.ground.walk[1])
    for(const side of unit.context)edgeStone(side.road[2],side.road[3])
  }
  const walls=block?[]:unit.contextWalls
  if(block){
    for(const [i,building] of design.neighbors.entries()){
      const ring=unit.neighbors[i].footprint
      const contour=ring.map(([x,z])=>new Vector2(x,z))
      for(const indices of ShapeUtils.triangulateShape(contour,[])){
        const pts=indices.map(index=>ring[index])
        face('block roof '+building.roof,pts.map(p=>at(p,building.height)),palette[building.roof],
          pts.map(([x,z])=>[x/3,-z/3]),[0,1,0])
      }
      for(const [j,p] of ring.entries())walls.push({neighbor:i,edge:j,points:[p,ring[(j+1)%ring.length]],
        style:building.material,height:building.height,elevation:building.elevations[j],
        front:details?.fronts?.find(spec=>spec.neighbor===i&&spec.edge===j)})
    }
  }
  for(const wall of walls){
    const [[x,z],[u,v]]=wall.points,len=Math.hypot(u-x,v-z)
    const ax=(u-x)/len,az=(v-z)/len
    let reverseBays=false
    const along=t=>reverseBays?len-t:t
    function panel(name,start,end,bottom,top,source,layer=0){
      const point=(t,y)=>[x+ax*along(t),y,z+az*along(t)]
      face(name,[point(start,bottom),point(end,bottom),point(end,top),point(start,top)],
        source,[[0,0],[(end-start)/3,0],[(end-start)/3,(top-bottom)/3],[0,(top-bottom)/3]],[az,0,-ax],layer)
    }
    function trim(slot,start,end,bottom,top,layer){
      const point=(t,y)=>[x+ax*along(t),y,z+az*along(t)]
      face('trim '+layer,[point(start,bottom),point(end,bottom),point(end,top),point(start,top)],
        maps.atlas,detailUV(slot),[az,0,-ax],layer)
    }
    const n=Math.ceil(len/.3)
    for(let i=0;i<n;i++)contextBarriers.push({x:x+(i+.5)*(u-x)/n,z:z+(i+.5)*(v-z)/n,
      w:Math.abs(u-x)/n+.04,d:Math.abs(v-z)/n+.04,h:wall.height})
    if(street?.wall(wall))continue
    panel('neighbor '+wall.style,0,len,0,wall.height,wall.style==='brick'?palette.brick:0xa55344)
    if(wall.front?.plinth)trim(wall.front.plinth==='stone'?'plinth':'brown',0,len,0,.46,1)
    if(wall.front?.pipe!==undefined){
      const pos=wall.front.pipe*len
      trim('pipe',Math.max(0,pos-.062),Math.min(len,pos+.062),0,wall.height,4)
      const drains=scene.userData.downpipes??=[]
      drains.push({x:x+ax*pos,z:z+az*pos,nx:-az,nz:ax,h:wall.height})
    }
    if(wall.elevation){
      const e=wall.elevation,step=wall.height/e.floors
      // Reserve the end bay next to a selected downpipe. Measure the
      // garage/entry from that end so the pipe never crosses the doorway.
      const pipe=wall.front?.pipe
      reverseBays=pipe>=.9
      const margin=reverseBays||pipe<=.1?Math.min(pipe,1-pipe)*len+.14:0
      const span=len-margin
      const doorWidth=e.door==='garage'?Math.min(span*.8,3):Math.min(span*.55,1.05)
      for(let floor=0;floor<e.floors;floor++){
        const start=margin+(floor===0&&e.door!=='none'?doorWidth+.2:0)
        if(start>=len)continue
        const bay=(len-start)/Math.max(1,e.windows),half=Math.min(.75,bay*.32)
        for(let j=0;j<e.windows;j++){
          const mid=start+(j+.5)*bay,sill=floor*step+Math.min(e.sill,step*.35)
          const head=Math.min((floor+1)*step-.1,sill+1.5)
          panel('window reveal',mid-half,mid+half,sill,head,street?.reveal||palette.stone,wall.front?2:1)
          if(wall.front)trim('bay',mid-half*.9,mid+half*.9,sill+.05,head-.05,3)
          else panel('window pane',mid-half*.85,mid+half*.85,sill+.06,head-.06,palette.glass,2)
        }
      }
      if(e.door!=='none'){
        const center=along((wall.front?margin:0)+doorWidth*.5+.05)
        localEntrance(scene,'Snapperupsgatan',x+ax*center+az*.08,z+az*center-ax*.08,az,-ax,doorWidth,e.door==='garage'?2.55:2.1,.38)
        if(wall.front&&e.door==='garage'){
          const top=Math.min(2.55,step-.1)
          trim('sill',margin,margin+doorWidth+.15,0,top+.08,2)
          trim('garage',margin+.06,margin+doorWidth+.05,0,top,3)
        }else if(wall.front){
          trim('panelled',margin+.05,margin+doorWidth+.05,0,Math.min(2.1,step-.1),3)
        }else panel('block door '+e.door,.05,Math.min(len,doorWidth+.05),0,
          Math.min(e.door==='garage'?2.55:2.1,step-.1),e.door==='garage'?palette.metal:palette.door,1)
      }
    }else if(wall.streetFace){
      const bays=Math.max(1,Math.floor(len/2.9))
      for(let i=0;i<bays;i++)for(let sill=1;sill+1.45<wall.height;sill+=3){
        const mid=(i+.5)*len/bays
        panel('neighbor trim',mid-.65,mid+.65,sill-.08,sill+1.45,0xd3cbc0,1)
        panel('neighbor glass',mid-.54,mid+.54,sill,sill+1.35,palette.glass,2)
      }
    }
  }

  const [left,top,right,bottom]=bounds(ring)
  const cx=(left+right)/2,cz=(top+bottom)/2
  ring.forEach(([x,z],i)=>{
    const [a,b]=ring[(i+1)%4],length=Math.hypot(a-x,b-z)
    const dx=(a-x)/length,dz=(b-z)/length
    const side=Math.sign(dz*((a+x)/2-cx)-dx*((b+z)/2-cz))
    const nx=side*dz,nz=-side*dx
    const p=(offset,h)=>[x+offset*dx,baseY+h,z+offset*dz]
    function panel(name,start,y,w,h,layer,mat,repeat=0){
      const u=repeat?w/repeat:1,v=repeat?h/repeat:1
      // Keep text upright and legible when seen from outside either winding.
      const u0=side<0?0:u,u1=u-u0
      face(name,[p(start,y),p(start+w,y),p(start+w,y+h),p(start,y+h)],
        mat,[[u0,0],[u1,0],[u1,v],[u0,v]],[nx,0,nz],layer)
    }
    if(details){
      recessedWall({face,features:shell.features,details,edge:i,point:p,normal:[nx,0,nz],
        length,height:wallHeight,finish:palette[shell.wallMaterial],maps,reverse:side>0})
    }else panel('wall',0,0,length,wallHeight,0,palette[shell.wallMaterial],3)
    for(const f of shell.features.filter(f=>f.edge===i)){
      if(f.type==='door'){
        const m=f.offset+f.width/2
        localEntrance(scene,unit.label,x+dx*m+nx*.06,z+dz*m+nz*.06,nx,nz,f.width,f.height,.37,baseY+f.bottom+.02)
      }
      if(details?.openings?.some(spec=>shell.features[spec.feature]===f))continue
      const {type,offset,width,bottom,height}=f
      if(type==='sign'){
        panel('sign',offset,bottom,width,height,2,palette.sign(f.text))
        continue
      }
      panel(type+' frame',offset,bottom,width,height,1,palette.frame)
      const trim=Math.min(.09,width/8,height/8)
      panel(type,offset+trim,bottom+trim,width-2*trim,height-2*trim,2,
        type==='window'?palette.glass:palette.door)
      if(type==='window'){
        panel('mullion',offset+width/2-trim/4,bottom+trim,trim/2,height-2*trim,3,palette.frame)
      }
    }
  })
  const roofMaterial=palette[roof.material]
  function roofFace(points){
    if(maps.clay){
      // Four facets per tile column. Valleys dip into the envelope so
      // the roof lights, ridge and eave stay at their approved positions.
      const strip=(u,v)=>{
        const a=points[v?3:0],b=points[v?2:1]
        const p=a.map((n,i)=>n+(b[i]-n)*u)
        // Finish at a continuous ridge to support any ornament position.
        if(a[1]===eave)p[1]-=.013*(1-Math.cos(u*32*Math.PI))
        return p
      }
      for(let i=0;i<64;i++){
        const a=i/64,b=(i+1)/64
        face('roof',[strip(a,0),strip(b,0),strip(b,1),strip(a,1)],maps.clay,
          [[a,0],[b,0],[b,1],[a,1]],[0,1,0])
      }
      return
    }
    const uv=points.map(([x,,z])=>[(x-left)/3,(z-top)/3])
    face('roof',points,roofMaterial,uv,[0,1,0])
  }
  if(roof.type==='flat')roofFace(ring.map(p=>at(p,eave)))
  else{
    const ridge=[0,1].map(i=>[(ring[i][0]+ring[3-i][0])/2,eave+roof.rise,(ring[i][1]+ring[3-i][1])/2])
    roofFace([at(ring[0],eave),at(ring[1],eave),ridge[1],ridge[0]])
    roofFace([ridge[0],ridge[1],at(ring[2],eave),at(ring[3],eave)])
    // The street runs from corner 2 to 3, hence ridge[1] to ridge[0].
    if(details?.roof?.chimney!==undefined)chimney(face,[ridge[1],ridge[0]],details.roof.chimney,palette.brick,palette.slate)
    if(design.ornament){
      const {positions,color,ridge:fraction}=design.ornament
      const geometry=new BufferGeometry()
      geometry.setAttribute('position',new Float32BufferAttribute(positions,3))
      geometry.computeVertexNormals()
      const material=new MeshStandardMaterial({color:new Color().fromArray(color),side:DoubleSide,
        roughness:.8,metalness:.25})
      const mesh=new Mesh(geometry,material)
      mesh.name='Local ornament'
      const [end,start]=ridge
      mesh.position.fromArray(start.map((n,i)=>n+(end[i]-n)*fraction))
      mesh.rotation.y=-Math.atan2(end[2]-start[2],end[0]-start[0])
      mesh.receiveShadow=mesh.castShadow=true
      scene.add(mesh)
    }
    if(unit.atticLights){
      const plane=(along,up)=>{
        const mix=(a,b,t)=>a+(b-a)*t
        const start=at(ring[2],eave),end=at(ring[3],eave)
        return start.map((v,k)=>mix(mix(v,end[k],along),mix(ridge[1][k],ridge[0][k],along),up))
      }
      if(details?.roof?.finish){
        face('drip edge',[plane(0,0),plane(1,0),plane(1,.025),plane(0,.025)],
          maps.atlas,detailUV('gutter'),[0,1,0],2)
      }
      for(const middle of details?.roof?.lights??[.22,.5,.78]){
        const points=[plane(middle-.042,.42),plane(middle+.042,.42),
          plane(middle+.042,.56),plane(middle-.042,.56)]
        if(details?.roof)face('attic light',points,maps.atlas,detailUV('light'),[0,1,0],2)
        else face('attic light',points,palette.glass,[[0,0],[1,0],[1,1],[0,1]],[0,1,0],2)
      }
    }
    for(const i of [0,1]){
      const a=ring[i],b=ring[3-i],m=ridge[i]
      face('gable',[at(a,eave),at(b,eave),m],palette[shell.wallMaterial],
        [[0,0],[Math.hypot(a[0]-b[0],a[1]-b[1])/3,0],[Math.hypot(a[0]-b[0],a[1]-b[1])/6,roof.rise/3]],
        [m[0]-cx,0,m[2]-cz])
    }
  }
  // Junction collision uses axis-aligned boxes. Conservative narrow strips
  // keep the rotated footprint solid without blocking its whole bounding box.
  const count=Math.ceil((bottom-top)/.15),depth=(bottom-top)/count
  function limits(z) {
    const xs=[]
    ring.forEach(([x,a],i)=>{
      const [y,b]=ring[(i+1)%4]
      if(a!==b && z>=Math.min(a,b) && z<=Math.max(a,b))xs.push(x+(y-x)*(z-a)/(b-a))
    })
    return xs
  }
  const barriers=Array.from({length:count},(_,i)=>{
    const a=top+i*depth,b=i===count-1?bottom:top+(i+1)*depth
    const xs=[...limits(a),...limits(b),...ring.filter(p=>p[1]>=a&&p[1]<=b).map(p=>p[0])]
    const l=Math.min(...xs),r=Math.max(...xs)
    return {x:(l+r)/2,z:(a+b)/2,w:r-l,d:b-a,h:wallHeight+roof.rise}
  })
  if(block){
    // Share a draw call across the building faces that use the same material.
    for(const material of materials.values()){
      const faces=scene.children.filter(mesh=>mesh.material===material)
      if(faces.length<2)continue
      const combined=mergeGeometries(faces.map(mesh=>mesh.geometry))
      const [first,...rest]=faces
      for(const mesh of faces)mesh.geometry.dispose()
      first.geometry=combined
      scene.remove(...rest)
    }
  }
  for(const map of owned)map.dispose()
  return {scene,barriers:barriers.concat(contextBarriers)}
}
