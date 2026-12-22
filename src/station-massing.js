import * as T from 'three'
import {attachPortalSteel,attachShedFrame,finishRailRoof} from './station-finishes.js'
import {attachParkingGlass} from './station-parking-glass.js'
import {attachGlassHall} from './station-glass.js'
import coverage from './station-massing.json' with {type:'json'}

// The local map provides the plan only. Use the height of the existing 8 m
// shed walls as a conservative silhouette datum, with no inferred subdivision.
const eave=8
function surface(owner,name,points,uv,source,doubleSided=false){
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.computeVertexNormals()
  const material=new T.MeshLambertMaterial(source?.isTexture?{map:source}:{color:source})
  if(doubleSided)material.side=T.DoubleSide
  const mesh=new T.Mesh(geometry,material)
  mesh.name=name
  mesh.receiveShadow=true
  owner.add(mesh)
  return material
}
function roofPatch(polygon,points,uv,height){
  const rings=polygon.map(r=>r.map(([x,z])=>new T.Vector2(x,z)))
  const vertices=rings.flat()
  for(const face of T.ShapeUtils.triangulateShape(rings[0],rings.slice(1))){
    for(const index of face.reverse()){
      const {x,y:z}=vertices[index]
      points.push(x,height(x,z),z)
      uv.push(x/3,z/3)
    }
  }
}
function trainShed(owner,palette){
  const cover={points:[],uv:[]}, glazing={points:[],uv:[]}
  const {spanM,strips}=coverage.trainShed
  for(const {rings,axis,glazed} of strips){
    const target=glazed?glazing:cover
    // The section span is documented. Springing level, crown rise and the
    // narrow ridge band are illustrative, scaled to the nearby game sheds.
    const height=x=>eave+3.4*Math.max(0,1-((x-axis)/(spanM/2))**2)
    roofPatch(rings,target.points,target.uv,height)
  }
  finishRailRoof(surface(owner,'Rail hall vaulted roof',cover.points,cover.uv,0x60706d,true),false)
  finishRailRoof(surface(owner,'Rail hall ridge glazing',glazing.points,glazing.uv,0x8da9ae,true),true)
  attachPortalSteel(owner,coverage.trainShed)
  attachShedFrame(owner,coverage.trainShed)
  const apron=[],uv=[]
  for(const {rings} of strips)roofPatch(rings,apron,uv,()=>-.007)
  const ground=surface(owner,'Rail shed base',apron,uv,palette.pavement??0x86847c)
  ground.color.setHex(0x76736e)
  ground.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 vApron;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvApron=position.xz;')
    shader.fragmentShader='varying vec2 vApron;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
       // Retain the authored contact band under the existing skyline.
       if(vApron.x>=-16. && vApron.y>=-88. && vApron.y<=-80.)discard;
       float pitch=abs(mod(vApron.x+52.05,17.9)-8.95);
       diffuseColor.rgb*=.59+.41*smoothstep(2.1,2.3,pitch);`)
  }
}
function centralHall(owner){
  const dark={points:[],uv:[]}, ridge={points:[],uv:[]}
  // Jernhusen documents the 13 m crown. The springing line and the
  // transverse width are estimates inside the clipped station outline.
  const height=(x,z)=>8+5*Math.sqrt(Math.max(0,1-((z+49)/6)**2))
  // The archived cap is clipped at the three old transverse roofs. With
  // those gone the vault must span their cutouts too. Use its original
  // section stations and ridge width across the whole continuous vault.
  const stations=[...new Set(coverage.barrel.ends.flat().filter(([x])=>x===-57).map(([,z])=>z))].sort((a,b)=>a-b)
  for(let i=1;i<stations.length;i++){
    const z=stations[i-1],v=stations[i],h=height(0,z),k=height(0,v)
    const target=Math.abs((z+v)/2+49)<.7?ridge:dark
    roofPatch([[[-57,z],[-57,v],[20,v],[20,z]]],target.points,target.uv,height)
    for(const x of [-57,20]){
      for(const [py,pz] of [[8,z],[8,v],[h,z],[h,z],[8,v],[k,v]]){
        dark.points.push(x,py,pz)
        dark.uv.push(pz/3,py/3)
      }
    }
  }
  finishRailRoof(surface(owner,'Centralhallen dark barrel',dark.points,dark.uv,0x464b50,true),false)
  finishRailRoof(surface(owner,'Centralhallen pale ridge',ridge.points,ridge.uv,0xc8d4d3,true),true)
}
export function attachStationMassing(owner,palette,connected=false){
  const roof=[],roofUv=[],walls=[],wallUv=[]
  const wings=[]
  for(const polygon of coverage.roofs){
    if(polygon[0].every(([x])=>x<=-66)){
      // The old roof hides the error behind opaque glass. The two
      // reverse-wound projections made each of six glazing bars the
      // full width of the stair. Reorder the corners for the clear panes.
      const ring=polygon[0]
      wings.push(connected&&ring[0][0]>ring[2][0]?[...ring].reverse():ring)
    }
    else roofPatch(polygon,roof,roofUv,()=>polygon[0].some(([x])=>x===-57)?6.25:eave)
  }
  const link=coverage.glassWalls.filter(line=>line.every(([x])=>x>30))
  // Return a low masonry arcade in front of both long halls on the canal.
  const cap=[[20,-43],[32,-43],[32,-45],[31,-46],...link[0],[20.0065359,-73],[20,-72]]
  roofPatch([cap],roof,roofUv,()=>eave)
  for(let [line,bottom] of [...link.map(line=>[line,0]),...coverage.walls.map(line=>[line,0]), ...coverage.vergeWalls.map(line=>[line,.79])]){
    if(line[0][0]===-57&&line[1][0]===-57)line=[line[0],[-57,-43],line[1]]
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[u,v]=line[i]
      if(x<=-53&&u<=-53&&!(x===-57&&u===-57)&&!(z===-8&&v===-8))continue
      const shop=x< -28&&u< -28&&z>=-43&&v>=-43
      const top=shop?6.25:eave
      const distance=Math.hypot(u-x,v-z)
      for(const [a,b,y,s] of [[x,z,bottom,0],[u,v,bottom,distance],[x,z,top,0],
                                [x,z,top,0],[u,v,bottom,distance],[u,v,top,distance]]){
        walls.push(a,y,b)
        wallUv.push(s/3,y/3)
      }
    }
  }
  // Low shop roof meets the barrel at a slightly lower level.
  for(const [x,h] of [[-57,6.25],[-32.5886,6.25],[-57,8],[-57,8],[-32.5886,6.25],[-32.5886,8]]){
    walls.push(x,h,-43);wallUv.push(x/3,h/3)
  }
  surface(owner,'Station mapped roof extent',roof,roofUv,palette.slate)
  const brick=surface(owner,'Station mapped exterior walls',walls,wallUv,palette.brick)
  // Restrained plinth and cap courses baked into the masonry lighting.
  brick.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 stationFace;\nvarying float vWallHeight;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWallHeight=position.y;stationFace=position.xz;')
    shader.fragmentShader='varying vec2 stationFace;\nvarying float vWallHeight;\n'+shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.rgb*=mix(.63,1.,smoothstep(.42,.48,vWallHeight))*(1.-.28*smoothstep(7.67,7.72,vWallHeight));\n'+
      `if(stationFace.x>31.2 && stationFace.x<32.01 && stationFace.y< -108.){
        float pier=abs(mod(stationFace.y+73.,5.95)-2.975);
        float bay=1.-smoothstep(2.15,2.26,pier);
        float course=smoothstep(1.,1.12,vWallHeight)*(1.-smoothstep(6.63,6.7,vWallHeight));
        diffuseColor.rgb*=1.-.25*bay*course;
        if(vWallHeight>5.32 && vWallHeight<6.45 && pier<2.04){
          float frame=step(.075,mod(pier,.68))*step(.07,mod(vWallHeight-5.32,.565));
          diffuseColor.rgb=mix(vec3(.038,.046,.045),vec3(.097,.15,.18),frame);
        }
      }`)
  }
  trainShed(owner,palette)
  centralHall(owner)
  const parking=coverage.glassWalls.find(line=>line.length===2&&line.every(([x])=>x===-97))
  if(parking){
    const ring=coverage.glassRoofs[0][0]
    attachGlassHall(owner,{...coverage,glassWalls:[],glassRoofs:[[[...ring.filter(([x])=>x<=20),[20,-55]]]]})
    attachParkingGlass(owner,parking,wings)
  }else attachGlassHall(owner,coverage)
}
