import {animated,pairOf} from './play-rules.js'
import * as T from 'three'
import {StreetRepair} from './street-repair.js'
export const artLimit=8388608
const actions=['request','light','inspect','turn','bounce','slide','chime','sway','switch']
const allowed=(o,fields)=>o&&typeof o==='object'&&Object.keys(o).sort().join(' ')===fields
function check(value,msg){if(!value)throw new StreetRepair('Artwork · '+msg)}
function bytes(s){
  check(typeof s==='string'&&s.length%4===0,'Invalid buffer')
  try{
    const b=atob(s),a=new Uint8Array(b.length)
    for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i)
    return a
  }catch{throw new StreetRepair('Artwork · Bad encoding')}
}
export function unpackArt(art,extent,interior=false,ring=null){
  check(allowed(art,'parts textures version')&&art.version===1&&art.textures&&Array.isArray(art.parts)&&art.parts.length&&art.parts.length<=64,'Expected 1–64 mesh parts')
  const textures=new Map(),root=new T.Group(),color=new T.Color()
  root.name='Original package artwork'
  function seam(x,z){
    if(!ring)return [x,z]
    let edge=null,dist=.26,inside=false
    for(let i=0;i<ring.length;i++){
      const [a,b]=ring[i],[u,v]=ring[(i+1)%ring.length]
      if((b>z)!==(v>z)&&x<a+(u-a)*(z-b)/(v-b))inside=!inside
      const dx=u-a,dz=v-b,f=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
      const X=a+f*dx,Z=b+f*dz,k=(X-x)**2+(Z-z)**2
      if(k<dist){dist=k;edge=[X,Z]}
    }
    check(inside||edge,'Keep artwork within the block boundary')
    return inside?[x,z]:edge
  }
  let texels=0,count=0
  for(const [key,payload] of Object.entries(art.textures)){
    check(textures.size<20&&/^[a-z][a-z0-9]{0,20}$/.test(key)&&key!=='solid'&&Array.isArray(payload)&&payload.length===2,'Texture name or count')
    const [n,src]=payload
    check([32,64,128,256,512].includes(n)&&(texels+=n*n)<=1572864,'Texture resolution')
    const rgb=bytes(src)
    check(rgb.length===3*n*n,'RGB data size')
    const data=new Uint8Array(n*n*4)
    for(let i=0,j=0;i<rgb.length;){data[j++]=rgb[i++];data[j++]=rgb[i++];data[j++]=rgb[i++];data[j++]=255}
    const map=new T.DataTexture(data,n,n)
    map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping
    map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true
    textures.set(key,map)
  }
  for(const entry of art.parts){
    check(Array.isArray(entry)&&entry.length===3,'Bad mesh entry')
    const [key,src,meta]=entry,solid=meta==='building',rule=solid?null:meta
    check(key==='solid'||textures.has(key),'Missing texture')
    if(rule!==null)check(allowed(rule,'double message name tap')&&typeof rule.tap==='string'&&typeof rule.double==='string'&&((actions.includes(rule.tap)&&actions.includes(rule.double))||animated(rule))&&rule.tap!==rule.double&&typeof rule.name==='string'&&rule.name.length>0&&rule.name.length<=32&&typeof rule.message==='string'&&rule.message.length<=90,'Bad interaction')
    const raw=bytes(src),n=raw.length/23
    check(n>0&&n%3===0&&(count+=n)<=300000,'Triangle budget or stride')
    const view=new DataView(raw.buffer),p=new Float32Array(n*3),uv=new Float32Array(n*2),rgb=new Float32Array(n*3)
    const [l,t,r,b]=extent
    for(let i=0,j=0;i<n;i++,j+=23){
      const px=view.getFloat32(j,true),pz=view.getFloat32(j+8,true),y=view.getFloat32(j+4,true)
      check(Number.isFinite(px)&&Number.isFinite(pz),'Invalid coordinates')
      const [x,z]=seam(px,pz)
      const u=view.getFloat32(j+12,true),v=view.getFloat32(j+16,true)
      check(x>=l&&x<=r&&z>=t&&z<=b&&y>=(interior?0:-.02)&&y<=(interior?3.5:55)&&Math.abs(u)<=512&&Math.abs(v)<=512,'Outside the authorized envelope')
      p[i*3]=interior?x-4:x;p[i*3+1]=y;p[i*3+2]=interior?3-z:z
      uv[i*2]=u;uv[i*2+1]=v;color.setRGB(raw[j+20]/255,raw[j+21]/255,raw[j+22]/255,T.SRGBColorSpace).toArray(rgb,i*3)
    }
    const g=new T.BufferGeometry()
    for(const [k,a,size] of [['position',p,3],['uv',uv,2],['color',rgb,3]])g.setAttribute(k,new T.BufferAttribute(a,size))
    g.computeVertexNormals();g.computeBoundingBox()
    const m=new T.Mesh(g,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,map:textures.get(key)||null}))
    if(['halt','walk','stoplamp','waitlamp','golamp'].includes(key))m.userData.signal=key
    if(key==='windowglass')m.userData.windowPane=true
    m.receiveShadow=true;m.name=rule?.name||'Package · '+key
    if(rule){
      const size=g.boundingBox.getSize(new T.Vector3())
      check(size.x<=6&&size.z<=6&&size.y<=6,'Separate interactive objects')
      if(pairOf(rule)){
        check(!interior||pairOf(rule)==='bench','Use an indoor action pair')
        check(g.boundingBox.min.y<=.42,'Place physical props on the ground')
      }
      g.boundingBox.getCenter(m.position);g.translate(-m.position.x,-m.position.y,-m.position.z)
      m.userData.rule=rule
    }
    if(solid){
      const size=g.boundingBox.getSize(new T.Vector3())
      check(!interior&&n>=36&&Math.min(size.x,size.y,size.z)>=1.99,'Expected a solid exterior building')
      m.userData.backdrop=true
    }
    if(!rule)m.userData.packageSurface=true
    root.add(m)
  }
  return root
}
export function clearArt(root){
  if(!root)return
  root.removeFromParent()
  for(const m of root.children){m.geometry.dispose();m.material.map?.dispose();m.material.dispose()}
}
