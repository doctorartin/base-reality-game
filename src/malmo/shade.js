// Static crowns are alpha cutouts. Shadow-casting every cutout into the
// mobile depth map would also cast cross-shaped shadows. Instead use
// dappled stamps aligned with Malmö's fixed sun, in the same east/south
// coordinates as the existing footprint bake. One batch for the whole city.
import * as T from 'three'
import {random} from '../stockholm/surfaces.js'
const {cos,sin,PI,floor,sqrt}=Math

function penumbra(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const c=canvas.getContext('2d')
  const rng=random(115308)
  function blot(x,y,r,opacity,inner){
    const fill=c.createRadialGradient(x,y,0,x,y,r)
    fill.addColorStop(0,'rgba(255,255,255,'+opacity+')')
    fill.addColorStop(inner,'rgba(255,255,255,'+(opacity*.76)+')')
    fill.addColorStop(1,'rgba(255,255,255,0)')
    c.fillStyle=fill
    c.fillRect(x-r,y-r,2*r,2*r)
  }
  blot(128,128,123,.96,.29)
  blot(384,128,122,.78,.55)
  for(const x of [128,384]){
    const y=384
    blot(x,y,105,.56,.45)
    // Split crown. Small leaf gaps survive close to the tree while the
    // mip chain blends naturally into the large, soft shape further out.
    for(let i=0;i<38;i++){
      const a=i*2.39996,r=88*sqrt(rng()),R=(12+13*rng())
      const u=x+cos(a)*r,v=y+sin(a)*r
      blot(u,v,R,.39,.39)
      for(let j=0;j<57;j++){
        const theta=rng()*2*PI,s=sqrt(rng())*R
        blot(u+cos(theta)*s,v+sin(theta)*s,rng()*4+1.4,.4+rng()*.52,.55)
      }
    }
  }
  const map=new T.CanvasTexture(canvas)
  map.flipY=false
  return map
}

const pads={
  lamp:[1.35,1.35,.39],bench:[3.15,1.57,.45],bicycle_parking:[3.25,2.88,.34],
  flagpole:[.91,.91,.34],bus_stop:[4.45,2.49,.34],planter:[1.85,1.81,.49],
  waste_basket:[1.16,1.16,.41],post_box:[.97,.91,.37],crossing:[.68,.64,.27]
}
export function localShadows(group,props,extra,atlas){
  const cell=32,grid=new Map()
  for(const p of props.concat(extra)){
    if(p.grade)continue
    const k=floor(p.x/cell)+floor(p.z/cell)*256
    if(!grid.has(k))grid.set(k,[])
    grid.get(k).push(p)
  }
  let capacity=256
  const geo=new T.BufferGeometry()
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-.25,
    uniforms:{tex:{value:penumbra()},land:{value:atlas}},
    vertexShader:`
      attribute float strength;
      varying vec2 parcel;
      varying vec2 coord;
      varying float density;
      void main(){
        coord=uv;
        parcel=(position.xz*.593+vec2(1120.,700.))/2048.;
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        density=strength*(1.-smoothstep(41.,75.,length(p.xyz)));
      }
    `,
    fragmentShader:`
      uniform sampler2D tex,land;
      varying vec2 parcel;
      varying vec2 coord;
      varying float density;
      void main(){
        gl_FragColor=vec4(.006,.016,.027,density*texture2D(tex,coord).a*smoothstep(.096,.424,texture2D(land,parcel).r));
        #include <colorspace_fragment>
      }
    `
  })
  const mesh=new T.Mesh(geo,mat)
  mesh.name='Malmö · trädskugga'
  mesh.frustumCulled=false
  mesh.renderOrder=-2
  group.add(mesh)
  let pos,uv,opacity
  function resize(){
    const idx=new Uint16Array(capacity*6)
    for(let i=0,j=0;i<capacity;i++,j+=4)idx.set([j,j+1,j+2,j,j+2,j+3],i*6)
    const attr=(name,n,prior)=>{
      const x=new Float32Array(capacity*4*n)
      if(prior)x.set(prior)
      geo.setAttribute(name,new T.BufferAttribute(x,n).setUsage(T.DynamicDrawUsage))
      return x
    }
    pos=attr('position',3,pos)
    uv=attr('uv',2,uv)
    opacity=attr('strength',1,opacity)
    geo.setIndex(new T.BufferAttribute(idx,1))
  }
  resize()
  let lastX=Infinity,lastZ=Infinity,count=0
  function put(x,z,a,w,d,t,tile=0){
    if(count===capacity){
      capacity*=2
      geo.dispose()
      resize()
    }
    const i=count*4,c=cos(a),s=sin(a)
    for(let j=0;j<4;j++){
      const k=i+j,l=+(j===1||j===2),q=+(j<2)
      const u=(l-.5)*w,v=(q-.5)*d
      pos[3*k]=x+c*u+s*v
      pos[3*k+1]=.034
      pos[3*k+2]=z-s*u+c*v
      uv[2*k]=.5*(tile%2+l)
      uv[2*k+1]=.5*(floor(tile/2)+q)
      opacity[k]=t
    }
    count++
  }
  return (x,z,force=false)=>{
    if(!force&&Math.abs(lastX-x)+Math.abs(lastZ-z)<12)return
    lastX=x;lastZ=z;count=0
    const l=floor(x/cell),r=floor(z/cell)
    for(let i=l-3;i<=l+3;i++)for(let j=r-3;j<=r+3;j++){
      const items=grid.get(i+j*256)
      if(!items)continue
      for(const p of items){
        if(p.broken||p.covered||p.house?.covered||(p.x-x)**2+(p.z-z)**2>94**2)continue
        if(p.kind==='tree'){
          const {x,z,h,i}=p
          put(x,z,0,1.76,1.72,.5)
          put(x,z,0,h*.66,h*.6,.151)
          put(x+h*.568,z+h*.249,i*.975,h*.991,h*.896,.353,2+i%2)
        }else put(p.x,p.z,p.a||0,...(p.pad||pads[p.kind]||[.81,.81,.28]))
      }
    }
    for(const a of Object.values(geo.attributes)){
      a.clearUpdateRanges()
      if(count)a.addUpdateRange(0,count*4*a.itemSize)
      a.needsUpdate=true
    }
    mesh.visible=count>0
    geo.setDrawRange(0,count*6)
  }
}
