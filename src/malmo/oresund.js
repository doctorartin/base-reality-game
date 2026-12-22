// An angular reference on the open-water horizon only. Put the bridge
// well beyond the play area, at the coordinates in Danish chart correction
// 200/2000. Resolve the whole 490 m clear span about the surveyed midpoint.
// Heights and chainages are from Øresundsbron. Approach curvature is
// approximate. No ground, collision, nav points or start across the water.
import * as T from 'three'

const {cos,sin,atan2}=Math
export function horizon(group){
  const pos=[],colour=[]
  const a=atan2(148.42667,441),e=-10830.33,s=3734.41493
  const p=(u,v,h)=>[e+u*cos(a)-v*sin(a),h-4.21,s+u*sin(a)+v*cos(a)]
  const lead=new T.Color(0x596a76),mist=new T.Color(0x8c9ea9),web=new T.Color(0xb5c9d7)
  const line=(x,y,c=mist)=>{
    pos.push(...x,...y)
    colour.push(c.r,c.g,c.b,c.r,c.g,c.b)
  }
  for(const sign of [-1,1]){
    for(const v of [-13.48,13.48]){
      const u=245*sign
      line(p(u,v,-.7),p(u,v,203.5),lead)
      for(let j=0;j<4;j++)for(const r of [-1,1]){
        // In the widest playable FOV several adjacent stays project
        // inside a single pixel. Draw the envelope as a tonal line.
        line(p(u,v,118+27*j),p(u+r*(66+56*j),v,68),web)
      }
    }
    const length=sign<0?3014:3739,spans=sign<0?22:27
    let [x,,z]=p(sign*546,0,65)
    const deck=y=>[x,y-4.21,z]
    line(p(0,0,68),deck(64),lead)
    for(const l of [395,536])line(p(sign*l,0,65),p(sign*l,0,0))
    let foot=deck(64)
    for(let i=1;i<=spans;i++){
      const t=i/spans,theta=a+(sign===1?-.343:.116)*t
      x+=cos(theta)*sign*length/spans
      z+=sin(theta)*sign*length/spans
      const top=deck(64-53*t)
      line(foot,top)
      if(i%2===0)line(top,deck(0),web)
      foot=top
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colour,3))
  const m=new T.LineBasicMaterial({fog:false,vertexColors:true,transparent:true,opacity:.73,depthWrite:false})
  m.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
      // Preserve the full relative vectors, including camera parallax and
      // approximate curvature drop. Only compress the depth at projection.
      'vec4 mvPosition=modelViewMatrix*vec4(transformed,1.);'+
      'float range=length(mvPosition.xyz);'+
      'mvPosition.xyz-=mat3(viewMatrix)*vec3(0.,range*range/12742000.,0.);'+
      'gl_Position=projectionMatrix*vec4(normalize(mvPosition.xyz)*1510.,1.);')
  }
  const spans=new T.LineSegments(g,m)
  spans.name='Öresundsbron · horizon'
  spans.frustumCulled=false
  // Continue the sea to the optical horizon. A clipped patch of
  // open water only 2 km away would otherwise leave the bridge hanging
  // above a band of sky, particularly with the camera raised or zoomed.
  const ocean=new T.BufferGeometry(),sea=[],idx=[]
  for(let i=0;i<=30;i++){
    const t=-1.263+i*.0842
    for(const r of [1175,12300])sea.push(-1700-r*cos(t),-4.91,-413+r*sin(t))
    if(i>0){
      const k=i*2
      idx.push(k-2,k-1,k,k-1,k,k+1)
    }
  }
  ocean.setAttribute('position',new T.Float32BufferAttribute(sea,3))
  ocean.setIndex(idx)
  const water=new T.MeshBasicMaterial({color:0x84a8bd,fog:false,side:T.DoubleSide})
  water.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
      'vec4 mvPosition=modelViewMatrix*vec4(transformed,1.);'+
      'float range=length(mvPosition.xyz);'+
      'mvPosition.xyz-=mat3(viewMatrix)*vec3(0.,max(0.,range-3000.)*.001,0.);'+
      'gl_Position=projectionMatrix*vec4(normalize(mvPosition.xyz)*2090.,1.);')
  }
  const seaLine=new T.Mesh(ocean,water)
  seaLine.frustumCulled=false
  seaLine.name='Öresund · horizon'
  group.add(spans,seaLine)
  return (x,z)=>{
    spans.visible=seaLine.visible=x< -1130&&z<480
    if(!spans.visible)return
    m.opacity=.68*T.MathUtils.smoothstep(-x,1130,1620)
  }
}
