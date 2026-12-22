import {BoxGeometry,BufferGeometry,Float32BufferAttribute,Mesh,MeshLambertMaterial} from 'three'

// UVs are in three-metre modules. Filter subpixel lines in the shader, so
// a long train roof has no extra texture allocation or per-seam geometry.
export function finishRailRoof(material,glass){
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 vRailMetres;\n'+shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\nvRailMetres=position.xz;')
    shader.fragmentShader='varying vec2 vRailMetres;\n'+shader.fragmentShader.replace('#include <color_fragment>',
      `#include <color_fragment>
       vec2 grid=vRailMetres/vec2(${glass?'1.7,1.5':'.68,3.8'});
       vec2 aa=max(fwidth(grid),vec2(.001));
       vec2 dist=abs(fract(grid+.5)-.5);
       vec2 seam=(1.-smoothstep(vec2(.01),aa+vec2(.035),dist))*(1.-smoothstep(.15,.65,aa));
       diffuseColor.rgb*=1.-${glass?'.49':'.22'}*max(seam.x,seam.y);
       ${glass?'diffuseColor.rgb*=.94+.06*cos(vRailMetres.x*3.69);':''}`)
  }
  material.customProgramCacheKey=()=>glass?'station-ridge-frame-1':'station-metal-seams-1'
}

export function attachPortalSteel(owner,train){
  const points=[]
  function tri(...p){points.push(...p.flat())}
  const axes=new Set()
  for(const {axis,rings} of train.strips){
    for(let i=0;i<rings[0].length;i++){
      const [x,z]=rings[0][i],[u,v]=rings[0][(i+1)%rings[0].length]
      if(z!==-225||v!==-225||x===u)continue
      axes.add(axis)
      const h=a=>8+3.4*Math.max(0,1-((a-axis)/(train.spanM/2))**2)
      const a=Math.min(x,u),b=Math.max(x,u)
      // Outward face under the existing section, without a portal infill.
      tri([a,h(a),z],[b,h(b),z],[a,h(a)-.34,z])
      tri([b,h(b),z],[b,h(b)-.34,z],[a,h(a)-.34,z])
    }
  }
  // Each portal has a bearing close to each springing point. Set back from
  // the outline, leaving the centre of each track mouth completely open.
  for(const axis of axes)for(const side of [-1,1]){
    const x=axis+side*(train.spanM/2-.25)
    const column=new BoxGeometry(.23,8,.30).translate(x,4,-224.82)
    const expanded=column.toNonIndexed()
    points.push(...expanded.attributes.position.array)
    expanded.dispose();column.dispose()
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(points,3))
  geometry.computeVertexNormals()
  const mesh=new Mesh(geometry,new MeshLambertMaterial({color:0x4b5350}))
  mesh.name='Rail hall portal ribs and bearings'
  mesh.receiveShadow=true
  owner.add(mesh)
}

// Repeated timber knees and steel posts are schematic. The station apron
// beneath the roof is visual support only; it grants no track access.
export function attachShedFrame(owner,train){
  const parts=[]
  function member(x,y,z,w,h,d,tilt=0){
    const geometry=new BoxGeometry(w,h,d).rotateZ(tilt).translate(x,y,z)
    parts.push(...geometry.toNonIndexed().attributes.position.array)
    geometry.dispose()
  }
  const axes=[...new Set(train.strips.map(strip=>strip.axis))]
  for(const x of axes){
    for(let i=1;i<=11;i++){
      const z=-224.82+12.18*i
      for(const side of [-1,1]){
        const foot=x+side*(train.spanM/2-.25)
        if(foot>=19&&z<-180)continue
        if(z> -88&&foot> -16)continue
        member(foot,4,z,.22,8,.27)
        member(foot,.47,z,.41,.94,.45)
        member(foot-side*.87,7.71,z,.19,2.67,.23,side*.73)
      }
    }
  }
  member(-52.78,7.78,-149,.36,.44,151.5)
  member(-52.78,6.81,-149,.21,.19,151.5)
  for(let i=0;i<60;i++){
    const brace=new BoxGeometry(.14,.12,2.57).rotateX((i%2?1:-1)*.32).translate(-52.78,7.24,-223+i*2.49)
    parts.push(...brace.toNonIndexed().attributes.position.array)
    brace.dispose()
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(parts,3))
  geometry.computeVertexNormals()
  const mesh=new Mesh(geometry,new MeshLambertMaterial({color:0x625e54}))
  mesh.name='Rail hall exterior supports'
  mesh.receiveShadow=true
  owner.add(mesh)
}
