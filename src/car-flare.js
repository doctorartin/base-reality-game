import * as T from 'three'

// Tileable, multiscale turbulence. Make one small lookup texture per scene,
// so even the denser plumes cost two filtered samples per fragment.
export function turbulence(){
  const n=128,field=new Float32Array(n*n)
  let seed=341
  const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const smooth=x=>x*x*(3-2*x)
  for(let size=8,weight=.5;size<=n;size*=2,weight*=.53){
    const grid=Float32Array.from({length:size*size},next)
    const at=(x,y)=>grid[(y%size)*size+x%size]
    for(let i=0;i<field.length;i++){
      const u=i%n*size/n,v=Math.floor(i/n)*size/n
      const x=Math.floor(u),y=Math.floor(v),t=smooth(u-x)
      const row=k=>at(x,k)*(1-t)+at(x+1,k)*t
      field[i]+=weight*T.MathUtils.lerp(row(y),row(y+1),smooth(v-y))
    }
  }
  const map=new T.DataTexture(Uint8Array.from(field,x=>Math.min(255,x*255)),n,n,T.RedFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

// No postprocessing pass. The hot centre clips to white in ordinary sRGB,
// while the ground splash, sparks and forward haze use additive blending.
const plumeVertex=`
  uniform float age;
  varying vec2 q;
  varying float seed;
  void main(){
    float i=float(gl_InstanceID);
    seed=i;
    q=2.*uv-1.;
    float a=i*2.4;
    float t=max(0.,age-.011*mod(i,6.));
    float spread=1.-exp(-7.*t);
    float r=spread*mod(i,4.)*.52;
    float lift=mod(i*2.3,1.)+.48;
    vec3 pos=vec3(r*cos(a)+t*t*.41,.94+spread*lift*.83+t*lift*1.98,r*sin(a));
    vec4 center=modelViewMatrix*vec4(pos,1.);
    float size=(.26+spread*1.22+t*.41)*(.79+.12*mod(i,3.));
    center.xy+=q*size*length(modelViewMatrix[0].xyz);
    gl_Position=projectionMatrix*center;
  }`
const plumeFragment=`
  uniform sampler2D noiseMap;
  uniform float age;
  varying vec2 q;
  varying float seed;
  void main(){
    vec2 p=q*vec2(.34,.32)+vec2(seed*.319,seed*.71-age*.23);
    float n=texture2D(noiseMap,p).r;
    float detail=texture2D(noiseMap,p*2.+n*.18+age*.11).r;
    float f=.62*n+.38*detail;
    float d=length(q);
    float cloud=1.-d+1.12*(f-.55);
    float opacity=smoothstep(.04,.31,cloud)*(1.-smoothstep(.76,1.,d));
    if(opacity<.01)discard;
    float heat=cloud*.6+detail*.78+.69-age*1.66-.05*mod(seed,4.);
    vec3 soot=mix(vec3(.085,.069,.075),vec3(.49,.46,.44),clamp(.65*f+.36*q.y+.11*age,0.,1.));
    vec3 c=mix(soot,vec3(.84,.105,.018),smoothstep(.07,.49,heat));
    c=mix(c,vec3(1.,.51,.028),smoothstep(.42,.81,heat));
    c=mix(c,vec3(1.,.98,.73),smoothstep(.78,1.3,heat));
    gl_FragColor=vec4(c,opacity*(1.-smoothstep(.59,1.52,age)));
  }`
const glintVertex=`
  uniform float age;
  varying vec2 q;
  varying float alpha;
  void main(){
    q=uv*2.-1.;
    float i=float(gl_InstanceID);
    float a=i*2.4;
    float t=max(0.,age-.012*mod(i,7.));
    vec4 center=modelViewMatrix*vec4(0.,1.32,0.,1.);
    if(i==0.){
      center.xy+=q*(3.6+age*5.);
      alpha=exp(-age*5.);
    }else{
      float r=(1.-exp(-3.8*t))*(2.5+.69*mod(i,6.));
      vec3 drift=vec3(cos(a)*r,r*(.2+.22*mod(i,5.))-5.*t*t,sin(a)*r);
      vec3 offset=mat3(modelViewMatrix)*drift;
      vec2 dir=normalize(offset.xy+vec2(.0001));
      center.xyz+=offset;
      center.xy+=vec2(dir.y,-dir.x)*q.x*.069+dir*q.y*(.04+.84*exp(-4.2*t));
      alpha=(1.-smoothstep(.31,1.03,t))*smoothstep(-1.3,-1.,drift.y);
    }
    gl_Position=projectionMatrix*center;
  }`
const glintFragment=`
  varying vec2 q;
  varying float alpha;
  void main(){
    float f=max(0.,1.-length(q));
    gl_FragColor=vec4(1.,.48+.38*f,.09+.49*f,alpha*f*f);
  }`
const groundFragment=`
  uniform float age;
  varying vec2 q;
  void main(){
    float d=length(q);
    float band=1.-smoothstep(.01,.08,abs(d-(1.-exp(-4.*age))));
    float pool=max(0.,1.-d);
    gl_FragColor=vec4(1.,.39,.06,(pool*pool+band*.36)*exp(-age*3.));
  }`

export function carFlare(scene){
  const group=new T.Group()
  group.name='Harbour flare'
  group.visible=false
  scene.add(group)
  const age={value:2},uniforms={age,noiseMap:{value:turbulence()}}
  function layer(count,vertexShader,fragmentShader,additive){
    const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
      transparent:true,depthWrite:false,blending:additive?T.AdditiveBlending:T.NormalBlending})
    const mesh=new T.InstancedMesh(new T.PlaneGeometry(),material,count)
    mesh.frustumCulled=false
    mesh.renderOrder=10+group.children.length
    group.add(mesh)
  }
  layer(1,`
    varying vec2 q;
    void main(){
      q=2.*uv-1.;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(q.x*7.,.09,-q.y*7.,1.);
    }`,groundFragment,true)
  layer(14,plumeVertex,plumeFragment,false)
  layer(44,glintVertex,glintFragment,true)
  return {
    start(car,size=1){
      group.scale.setScalar(size)
      group.position.set(car.x,car.level||0,car.z)
      age.value=0
    },
    update(dt,street){
      if(age.value>=1.52)return
      age.value+=dt
      group.visible=street&&age.value<1.52
    },
    reset(){age.value=2;group.visible=false}
  }
}
