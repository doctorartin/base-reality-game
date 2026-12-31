// Shared Stockholm and Malmö materials. Only the small, site-local light
// bake belongs to this place. No image URLs or contributor shaders.
import * as T from 'three'
import {atlas} from '../stockholm/surfaces.js'
import {secondAtlas,paint} from '../malmo/materials.js'
import {foliage} from '../malmo/lund.js'
import {quad} from '../stockholm/geometry.js'
import {streetBox} from './contract.js'

function contact(site,pkg,sizePx=768){
  const [l,t,r,b]=site.bounds,x=(l+r)/2,z=(t+b)/2
  const size=Math.max(r-l,b-t)+24,k=sizePx/size
  const paper=document.createElement('canvas')
  paper.width=paper.height=sizePx
  const c=paper.getContext('2d')
  c.fillStyle='#fff';c.fillRect(0,0,sizePx,sizePx)
  c.setTransform(k,0,0,k,sizePx/2-x*k,sizePx/2-z*k)
  function patch(ring,alpha,blur,dx=0,dz=0,holes=[]){
    c.beginPath()
    for(const [x,z] of ring)c.lineTo(x+dx,z+dz)
    c.closePath()
    for(const loop of holes){
      c.moveTo(loop[0][0]+dx,loop[0][1]+dz)
      for(const [x,z] of loop)c.lineTo(x+dx,z+dz)
      c.closePath()
    }
    c.fillStyle='rgba(0,0,0,'+alpha+')'
    c.shadowBlur=blur*k;c.shadowColor=c.fillStyle;c.fill('evenodd')
  }
  function shade(points,height,holes){
    patch(points,.55,1.08,0,0,holes)
    // Align the eave shadow to the game's west/south sun even outside
    // the Central shadow camera. The footprint itself never moves.
    for(let i=0;i<6;i++)patch(points,.055,.54,height*i*.121,-height*i*.146,holes)
  }
  for(const {ring,levels=1,height,holes} of pkg.street?.houses||[])shade(ring,height||3.7+(levels-1)*3,holes)
  for(const o of pkg.objects){
    if(o.mesh==='br/tree@1'||o.mesh==='br/tree@2'){
      for(const [dx,dz,r] of [[0,0,1.7],[3.5,-4,3.15]]){
        const x=o.x+dx,z=o.z+dz
        const g=c.createRadialGradient(x,z,.1,x,z,r)
        g.addColorStop(0,'rgba(0,0,0,.54)');g.addColorStop(.55,'rgba(0,0,0,.27)');g.addColorStop(1,'rgba(0,0,0,0)')
        c.fillStyle=g;c.shadowBlur=0;c.fillRect(x-r,z-r,r*2,r*2)
      }
    }else if(o.mesh==='br/hedge@1')shade(quad(o.x,o.z,2.7,.86,o.turn*Math.PI/180),1.31)
    else if(o.mesh==='br/lamp@1'||o.mesh==='br/lamp@2'||o.mesh==='br/panel@1'){
      const {x,z,w,d,h}=streetBox(o);shade(quad(x,z,w,d),h*.52)
    }
  }
  const light=new T.CanvasTexture(paper)
  light.flipY=false;light.generateMipmaps=false;light.minFilter=T.LinearFilter
  return {light,size,x,z}
}
// Combined previews share the metre frame. Bake contacts for both sides
// of each edge at the same scale. Only the pinned arrival owns this texture.
// Keep one 1.5k map at most rather than adding a texture on every mount.
function districtLighting(parts){
  const houses=[],objects=[]
  let l=Infinity,r=-Infinity,t=l,b=r
  for(const {site,pkg} of parts){
    const [[x,z],[u,v],[p,q]]=site.game
    if(Math.abs(x+1-u)+Math.abs(z-v)+Math.abs(x-p)+Math.abs(z+1-q)>.001)return
    const X=site.outline?.map(p=>p[0]),Z=site.outline?.map(p=>p[1])
    const [a,c,d,e]=X?[Math.min(...X),Math.min(...Z),Math.max(...X),Math.max(...Z)]:site.bounds
    l=Math.min(l,x+a);r=Math.max(r,x+d);t=Math.min(t,z+c);b=Math.max(b,z+e)
    const world=([u,v])=>[x+u,z+v]
    for(const h of pkg.street.houses)houses.push({...h,ring:h.ring.map(world),holes:h.holes?.map(loop=>loop.map(world))})
    for(const o of pkg.objects)if(o.mesh.startsWith('br/'))objects.push({...o,x:x+o.x,z:z+o.z})
  }
  if(Math.max(r-l,b-t)>1080)return
  return contact({bounds:[l,t,r,b]},{objects,street:{houses}},Math.min(1536,Math.max(768,Math.ceil(Math.max(r-l,b-t)*2))))
}
// Sign sheets belong to each street. The texture atlases remain engine-owned.
export function cityMaterials(site,pkg,sky,atlases){
  if(atlases?.parts&&!('lighting' in atlases))atlases.lighting=districtLighting(atlases.parts)
  const shared=atlases?.lighting
  const local=shared?{...shared,x:shared.x-site.game[0][0],z:shared.z-site.game[0][1]}:contact(site,pkg)
  // Only private parts in this same preview borrow the two seeded atlases.
  // The pinned arrival owns them. Signs stay local. The fallback bake is local too.
  const owner=atlases&&!atlases.leaf
  if(atlases)local.atlases=atlases
  const mats=paint(sky,null,local)
  mats.leaf=atlases?(atlases.leaf??=foliage()):foliage()
  mats.ink.userData.sharedAtlas=true
  mats.dispose=()=>{
    if(!shared||owner)local.light.dispose()
    mats.label.map.dispose();mats.label.dispose();mats.glass.dispose()
    if(owner){atlases.leaf.map.dispose();atlases.leaf.dispose();atlases.display.dispose()}
  }
  return mats
}

export function streetMaterials(site,pkg,sky){
  const {light,size}=contact(site,pkg)
  const ink=new T.MeshLambertMaterial({vertexColors:true,map:atlas(),side:T.DoubleSide})
  const detail=secondAtlas()
  // The backing atlas is owned by the engine and shared with the cities.
  ink.userData.sharedAtlas=true
  ink.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{houseSheet:{value:detail},streetAO:{value:light},streetScale:{value:size},
      streetOrigin:{value:new T.Vector2(...site.game[0])},streetSky:{value:sky||detail}})
    shader.vertexShader='attribute float tileId; varying float surfaceId; varying vec3 worldPos;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nsurfaceId=tileId; worldPos=(modelMatrix*vec4(position,1.)).xyz;')
    shader.fragmentShader='uniform sampler2D houseSheet,streetAO,streetSky; uniform float streetScale; uniform vec2 streetOrigin; varying float surfaceId; varying vec3 worldPos;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',[
      'float cell=floor(surfaceId+.5);',
      'vec2 q=worldPos.xz-streetOrigin;',
      'vec3 sheen=vec3(0.);',
      'vec2 dx=dFdx(vMapUv),dy=dFdy(vMapUv);',
      'if(cell>=0.){',
      '  bool second=cell>=17.;',
      '  float id=second?cell-17.:cell;',
      '  vec2 tile=vec2(mod(id,4.),3.-floor(id*.25));',
      '  float pad=second?.041666667:.03125;',
      '  float rate=.25-.5*pad;',
      '  vec2 uv=(tile+pad)*.25+fract(vMapUv)*rate;',
      '  vec3 pigment=second?textureGrad(houseSheet,uv,dx*rate,dy*rate).rgb:textureGrad(map,uv,dx*rate,dy*rate).rgb;',
      '  if(cell==2.||cell==3.){',
      '    vec2 broad=q*.083;',
      '    float wear=textureLod(map,(vec2(3.,0.)+.03125+fract(broad)*.9375)*.25,2.).r;',
      '    pigment*=.8+1.85*wear;',
      '  }',
      '  if(cell==20.||cell==29.||cell==30.||cell==31.){',
      '    vec3 eye=normalize(worldPos-cameraPosition),N=normalize(vNormal*mat3(viewMatrix));',
      '    vec3 ray=reflect(eye,N);',
      '    vec2 ref=vec2(atan(ray.z,-ray.x)/6.283185+.5,.5+asin(clamp(ray.y,-1.,1.))/3.14159);',
      '    vec3 reflection=textureLod(streetSky,ref,1.15).rgb;',
      '    float g=pow(1.-clamp(abs(dot(eye,N)),0.,1.),2.);',
      '    float horizon=smoothstep(-.23,.38,ray.y);',
      '    sheen=mix(vec3(.08,.12,.074),reflection,horizon)*(.14+.38*g)+pigment*.14;',
      '  }',
      '  diffuseColor.rgb*=pigment;',
      '}',
      'float fade=max(smoothstep(.04,2.4,worldPos.y),smoothstep(.41,.49,max(abs(q.x),abs(q.y))/streetScale));',
      'float ambient=mix(texture2D(streetAO,q/streetScale+.5).r,1.,fade);'
    ].join('\n')).replace('#include <opaque_fragment>','outgoingLight=(outgoingLight+sheen)*ambient;\n#include <opaque_fragment>')
  }
  const leaf=foliage()
  return {ink,leaf,city:'Residential street',dispose:()=>light.dispose()}
}
