import {attachPlazaEnd} from './station-plaza-end.js'
import {BoxGeometry,PlaneGeometry,DoubleSide,BufferGeometry,Color,Float32BufferAttribute,Mesh,MeshLambertMaterial} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const faceX=30.75
const archZ=-11.04,wideZ=-23.48
const originalBays=Array.from({length:6},(_,i)=>-4.08-3.48*i)
export const wingBays=[-3.05,-4.77,-6.49,-8.21,-13.91,-15.64,-17.37,-19.1,-20.83]
export const portalJambs=[-1,1].map(side=>({
  x:31.28,z:archZ+side*1.68,w:1.04,d:.50,h:3.14
}))
const name='Station bus-side brick portal and shop bays'

// Replace only decorations within the six original round-window envelopes before the tower.
// The actual brick wall, navigation proxies and other elevations stay intact.
function replaceWindows(block){
  const counts=originalBays.map(()=>0),edits=[]
  let sashMaterial
  for(const mesh of block.children){
    const geom=mesh.geometry,index=geom?.index,pos=geom?.attributes.position
    if(!index||!pos||mesh.userData.swapApron||mesh.userData.swapWest)continue
    let kept=null
    for(let i=0;i<index.count;i+=3){
      let bay=-1,panel=true
      for(let k=0;k<3;k++){
        const v=index.getX(i+k),x=pos.getX(v),y=pos.getY(v),z=pos.getZ(v)
        const b=Math.round((-4.08-z)/3.48)
        if(b<0||b>=originalBays.length||Math.abs(z-originalBays[b])>1.34||(k&&bay!==b)||x<faceX-.021||x>faceX+.216||y<.48||y>5.47){bay=-1;break}
        bay=b
        panel&&=Math.abs(x-faceX-.025)<.0001&&(Math.abs(y-.61)<.0001||Math.abs(y-5.34)<.0001)
      }
      if(bay<0){
        if(kept)kept.push(index.getX(i),index.getX(i+1),index.getX(i+2))
      }else{
        kept??=Array.from(index.array.subarray(0,i))
        if(panel){counts[bay]++;sashMaterial=mesh.material}
      }
    }
    if(kept)edits.push([geom,kept])
  }
  if(counts.some(n=>n!==2))return false
  for(const [geo,kept] of edits)geo.setIndex(kept)
  return sashMaterial
}
export function attachStationFrontage(block, exterior){
  attachPlazaEnd(exterior)
  const existing=exterior.getObjectByName(name)
  if(existing)return existing
  const material=replaceWindows(block)
  if(!material)return null
  const sashes=wingBays.map(z=>new PlaneGeometry(1.42,3.56).rotateY(Math.PI/2).translate(faceX+.026,2.46,z))
  const windows=new Mesh(mergeGeometries(sashes),material)
  windows.name='Station brick wing restored sashes'
  windows.receiveShadow=true
  exterior.add(windows)
  for(const g of sashes)g.dispose()
  const pieces=[]
  function part(geo,color){
    geo.deleteAttribute('uv')
    const rgb=new Color(color),count=geo.attributes.position.count
    const colors=new Float32Array(count*3)
    for(let i=0;i<count;i++)rgb.toArray(colors,i*3)
    geo.setAttribute('color',new Float32BufferAttribute(colors,3))
    pieces.push(geo)
  }
  function box(z,y,depth,width,height,thickness,color,tilt=0){
    part(new BoxGeometry(thickness,height,width).rotateZ(tilt).translate(faceX+depth,y,z),color)
  }
  // Arched fanlight and concentric reveals. +X faces the bus approach.
  function archBand(inner,outer,back,front,color,start=0,end=Math.PI){
    const vertices=[],indices=[]
    const n=Math.max(1,Math.ceil((end-start)*12))
    for(let j=0;j<=n;j++){
      const angle=start+(end-start)*j/n
      for(const [r,d] of [[inner,back],[inner,front],[outer,front],[outer,back]])
        vertices.push(faceX+d,3.14+r*Math.sin(angle),archZ+r*Math.cos(angle))
      if(j)for(let k=0;k<4;k++){
        const a=4*(j-1)+k,b=4*(j-1)+(k+1)%4
        indices.push(a,b,a+4,b,b+4,a+4)
      }
    }
    const geo=new BufferGeometry()
    geo.setAttribute('position',new Float32BufferAttribute(vertices,3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    part(geo,color)
  }
  const iron=0x2d3837,glass=0x415756
  box(archZ,1.59,.035,2.87,3.10,.04,glass)
  archBand(.001,1.44,.025,.062,glass)
  for(const s of [-1,1]){
    box(archZ+s*1.57,1.57,.33,.28,3.14,.65,0x754031)
    box(archZ+s*1.81,1.57,.53,.21,3.14,1.04,0x994f37)
    box(archZ+s*1.68,3.12,.54,.52,.15,1.08,0x9b5942)
    box(archZ+s*.72,1.58,.077,.055,3.1,.042,iron)
  }
  archBand(1.43,1.70,.052,.65,0x754031)
  archBand(1.70,1.91,.05,1.02,0x8c4832)
  for(let i=0;i<19;i++)archBand(1.70,1.91,.99,1.065,[0x995139,0xa25940,0x964b34][i%3],Math.PI*(i+.03)/19,Math.PI*(i+.97)/19)
  box(archZ,1.58,.079,.076,3.12,.05,iron)
  for(const side of [-1,1]){
    box(archZ+side*.16,1.25,.155,.045,.64,.085,0xd4b37d)
    box(archZ+side*.74,.22,.102,1.35,.28,.04,0x253435)
    box(archZ+side*.74,2.25,.11,1.35,.055,.065,0x242d2d)
  }
  for(let i=-2;i<=2;i++){
    const angle=i*Math.PI/6
    part(new BoxGeometry(.06,1.39,.047).rotateX(angle)
      .translate(faceX+.10,3.14+.695*Math.cos(angle),archZ+.695*Math.sin(angle)),iron)
  }
  box(archZ,3.12,.08,2.88,.13,.05,iron)
  for(const [i,z] of wingBays.entries()){
    box(z,.58,.11,1.56,.16,.23,0x8e7a65)
    box(z,4.37,.085,1.55,.17,.17,0xc0ac8b)
    for(const side of [-1,1])box(z+side*.75,2.23,.065,.082,3.16,.125,0x743725)
    if(i%2===0){
      box(z+.844,3.22,.14,.115,.46,.29,iron)
      box(z+.844,3.18,.30,.105,.27,.045,0xe6d5ac)
    }
  }
  for(const z of wingBays.slice(5,8)){
    box(z,3.51,.37,1.59,.09,.87,0x385747,-.34)
    box(z,3.33,.77,1.61,.16,.06,0x284637)
  }
  box(wideZ,2.03,.043,3.04,3.45,.064,glass)
  for(const offset of [-1.52,-.51,.51,1.52])box(wideZ+offset,2.03,.097,.08,3.48,.09,iron)
  for(const y of [.32,2.79,3.76])box(wideZ,y,.096,3.10,.10,.09,iron)
  box(wideZ,3.94,.13,3.32,.23,.27,0x783e2e)
  box(wideZ,.22,.15,3.26,.13,.31,0x91877a)
  const mesh=new Mesh(mergeGeometries(pieces),new MeshLambertMaterial({vertexColors:true,side:DoubleSide}))
  pieces.forEach(g=>g.dispose())
  mesh.name=name
  mesh.castShadow=mesh.receiveShadow=true
  exterior.add(mesh)
  return mesh
}
