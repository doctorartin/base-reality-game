import * as T from 'three'
import {streetSurfaceTextures} from '../world.js'
import {stationModel} from './station-model.js'
import brick from './art/brick.webp'
import glass from './art/glass.webp'
import tile from './art/tile.webp'
import copper from './art/copper.webp'
import lights from './art/sky.gz'
const maps={}
export const stationMaps=()=>maps
let light
export async function prepareStation(){
 const loader=new T.TextureLoader()
 await Promise.all([
   new Response(new Blob([lights]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(a=>light=new Uint8Array(a)),
   ...Object.entries({brick,glass,tile,copper}).map(async ([name,url])=>{
     const m=await loader.loadAsync(url)
     m.wrapS=m.wrapT=T.RepeatWrapping;m.colorSpace=T.SRGBColorSpace
     m.anisotropy=name==='brick'?4:2
     maps[name]=m
   })
 ])
}
export function stationSkin(g){
  let j=0
  for(const [kind,b] of Object.entries(stationModel())){
    const m=new T.MeshBasicMaterial({map:maps[kind]||null,vertexColors:true,side:T.DoubleSide})
    if(kind==='glass')m.userData.windowPane=true
    const geo=new T.BufferGeometry()
    const colors=b.colors
    for(let i=0;i<colors.length;i+=3){
      const f=light[j++]/169
      const shade=kind==='glass'?.53+.52*f:kind==='lamp'?1:kind==='copper'?.47+.65*f:f
      colors[i]*=shade;colors[i+1]*=shade;colors[i+2]*=shade
    }
    geo.setIndex(b.indices)
    geo.setAttribute('position',new T.Float32BufferAttribute(b.positions,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    // Preserve normals on gameplay ray hits, even for already lit surfaces.
    geo.computeVertexNormals()
    const draw=new T.Mesh(geo,m)
    draw.name='Malmo Central · '+kind
    g.add(draw)
  }
  if(j!==light.length)throw Error('Station geometry needs a fresh light bake')
}
const clear=new T.Color(0xc0d7e8),cloud=new T.Color(0xc9d3dc)
const shade=new T.Color(0xb3d3ff),overcast=new T.Color(0xe9f1fb),gnd=new T.Color(0xccb8a1),gnd2=new T.Color(0xdfc9b9)
export function stationWeather(outside){
  const sun=outside.scene.children.find(o=>o.isDirectionalLight),ambient=outside.scene.children.find(o=>o.isHemisphereLight)
  const blend={value:1},district={value:0}

  const sky=outside.sky.material
  sky.onBeforeCompile=shader=>{
     shader.uniforms.stationLight=blend
     shader.uniforms.neighbourhood=district
     shader.fragmentShader='uniform float stationLight, neighbourhood;\n'+shader.fragmentShader.replace('#include <map_fragment>', `
     if(cameraPosition.y <= 3.5 || stationLight <= 0.){
        #include <map_fragment>
     }else{
        // Beyond walking height, move the painted skyline toward the bottom
        // of the frame. Blend its lower edge into a distant haze. The base
        // map is the live sky texture with its existing two painted rows.
        float h=(cameraPosition.y-3.5)*stationLight;
        float altitude=smoothstep(0.,9.,h);
        float dip=h/(466.+4.8*h);
        float v=vMapUv.y;
        float q=v+dip*(1.-smoothstep(.48,.98,v));
        vec3 base=texture2D(map,vec2(vMapUv.x,q)).rgb;
        vec3 haze=mix(vec3(.48,.56,.63),vec3(.657,.721,.797),smoothstep(.31,.50,v));
        float city=.9*(1.-smoothstep(.52,.548,q))*smoothstep(.481,.506,q);
        float weight=mix(city,1.,smoothstep(.47,.549,v));
        diffuseColor.rgb*=mix(haze,base,mix(1.,weight,altitude));
     }
     // The original painted blocks bridge the old 130 m clip. The
     // connected city supplies its own skyline. At street height fade
     // the strip into the same linear daylight colour as the distance
     // fog, leaving the central reference sky and the clouds unchanged.
     float strip=(1.-smoothstep(.533,.575,vMapUv.y))*neighbourhood;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5271,.6795,.807),strip);
     `)
  }
  const fog=outside.scene.fog
  // Overcast daylight reduces contrast on the asphalt. No new shader
  // or lighting pass. Restore all coefficients outside the test area.
  const surfaces=new Map()
  outside.block.traverse(o=>{
    if(!o.isMesh||!o.material.map)return
    const m=o.material
    if(m.map!==streetSurfaceTextures.roadMap&&m.map!==streetSurfaceTextures.pavement)return
    surfaces.set(m,{base:m.color.clone(),gain:m.map===streetSurfaceTextures.roadMap?1.52:.205})
  })
  let prev=-1
  return p=>{
   // Preview the overcast light only near the study. Outdoor V30 lighting
   // is restored smoothly when the player walks out of this corner.
   const distance=Math.hypot(p.x,p.z-8)
   district.value=outside.block.userData.connected?T.MathUtils.smoothstep(distance,58,162):0
   const k=1-T.MathUtils.smoothstep(distance,26,50)
   if(k===prev)return
   prev=blend.value=k
   if(fog?.isFogExp2){fog.density=.0078-k*.0031;fog.color.copy(clear).lerp(cloud,k)}
   for(const [m,{base,gain}] of surfaces)m.color.copy(base).multiplyScalar(1+gain*k)
   ambient.intensity=1.5+1.28*k
   ambient.color.copy(shade).lerp(overcast,k)
   ambient.groundColor.copy(gnd).lerp(gnd2,k)
   sun.intensity=3.17-1.94*k
  }
}
