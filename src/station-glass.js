import {
  BufferGeometry, DataTexture, DoubleSide, Float32BufferAttribute, LinearFilter,
  LinearMipmapLinearFilter, Mesh, MeshLambertMaterial, RepeatWrapping,
  ShapeUtils, SRGBColorSpace, Vector2
} from 'three'

// Illustrative slope, relative to the adjacent authored 8 m eave.
export const glassHallHeight=z=>10.9+(-55-z)*.025

// One original opaque reflected-glass tile. Full-depth and secondary
// framing are baked into the same map, including a thin gasket and highlight.
export function leanHall(x,y,z){
  // The head of the north curtain steps in over the unchanged sill.
  const k=Math.max(0,Math.min(1,(-x-53)/42))
  return [x+Math.max(0,Math.min(1,(-x-89)/6))*y*.17,y*(1+.165*k),z]
}
function framedGlass(){
  const size=128,data=new Uint8Array(size*size*4)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const mullion=x%32,rafter=y%64
    const frame=x<4||y<4||mullion===0||rafter<2
    const lip=x===4||y===4||mullion===1||rafter===2
    const sky=(y+1)/size
    const horizon=Math.exp(-((sky-.44)**2)/.0025)
    const reflect=6*Math.cos((x%32)/32*Math.PI)
    const cloud=4*Math.sin((x+2*y)*Math.PI*2/size)
    const shade=(Math.floor(x/32)%2)*3
    const rgb=frame?[54,71,76]:lip?[139,157,158]:
      [42+34*sky+cloud+shade+reflect-12*horizon,99+41*sky+cloud+shade+reflect-10*horizon,146+46*sky+cloud+shade+reflect-6*horizon]
    data.set([...rgb,255],4*(y*size+x))
  }
  const map=new DataTexture(data,size,size)
  map.colorSpace=SRGBColorSpace
  map.wrapS=map.wrapT=RepeatWrapping
  map.magFilter=LinearFilter
  map.minFilter=LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

export function attachGlassHall(owner,coverage){
  const positions=[],uv=[]
  const vertex=(x,y,z,u,v)=>{positions.push(...leanHall(x,y,z));uv.push(u,v)}
  for(const polygon of coverage.glassRoofs){
    const rings=polygon.map(ring=>ring.map(([x,z])=>new Vector2(x,z)))
    const points=rings.flat()
    for(const triangle of ShapeUtils.triangulateShape(rings[0],rings.slice(1))){
      for(const i of triangle.reverse()){
        const {x,y:z}=points[i]
        vertex(x,glassHallHeight(z),z,(x+97)/6,(z+73)/4)
      }
    }
  }
  for(const line of coverage.glassWalls){
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[a,b]=line[i]
      for(const [u,v,top] of [[x,z,false],[a,b,false],[x,z,true],[x,z,true],[a,b,false],[a,b,true]]){
        const y=top?glassHallHeight(v):0
        vertex(u,y,v,(v+73)/6,y/4)
      }
    }
  }
  // The sloped roof rises above its 8 m neighbors. Close the exposed
  // clerestory on the rail edge, including the offset at the shed junction.
  if(coverage.trainShed){
    const rim=[[-53,-73],[20,-72],[20,-55],[-57,-55]]
    for(let i=1;i<rim.length;i++){
      const a=rim[i-1],b=rim[i]
      for(const [point,top] of [[a,false],[b,false],[a,true],[a,true],[b,false],[b,true]]){
        const [x,z]=point,y=top?glassHallHeight(z):8
        vertex(x,y,z,(x+97)/6,y/4)
      }
    }
  }
  if(!positions.length)return
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geometry.computeVertexNormals()
  const mesh=new Mesh(geometry,new MeshLambertMaterial({map:framedGlass(),side:DoubleSide}))
  mesh.userData.windowPane=true
  mesh.name='Glashallen inferred glazed section'
  mesh.receiveShadow=true
  owner.add(mesh)
  return mesh
}
