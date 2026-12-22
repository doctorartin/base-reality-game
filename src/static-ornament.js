// Isolated, store-only two-member profile. Never hands contributor data to a
// general asset loader. Keep the legacy single-member ZIP path unchanged.
import {maxSize,strictJSON} from '../worker/scene.js'
import {sha} from './static-profile.js'
import {StreetRepair,requireMatch} from './street-repair.js'

const check=(ok,where)=>{
  if(!ok)throw new StreetRepair('Invalid '+where+'. Re-export with the current Build Kit.')
}
const maxGLB=9*1024

export function ornamentMembers(bytes){
  const end=bytes.length-22
  if(end<0)return null
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
  const word=i=>v.getUint16(i,true),long=i=>v.getUint32(i,true)
  if(long(end)!==0x06054b50||word(end+10)!==2)return null
  const entries=['scene.json','ornament.glb']
  const directory=end-entries.reduce((total,s)=>total+46+s.length,0)
  check(directory>82&&bytes.length<=maxSize&&long(end+4)===0&&word(end+8)===2&&
    long(end+12)===end-directory&&long(end+16)===directory&&!word(end+20),'ornament ZIP directory')
  let local=0,central=directory
  const parts=entries.map((name,index)=>{
    const data=local+30+name.length
    check(data<directory&&long(local)===0x04034b50&&long(central)===0x02014b50&&
      word(local+4)===20&&!long(local+6)&&word(local+26)===name.length&&!word(local+28)&&
      !long(central+32)&&!word(central+36)&&long(central+38)===(0o600<<16)&&
      long(central+42)===local,'stored ZIP member '+name)
    for(let i=4;i<30+name.length;i++){
      const value=bytes[local+i]
      check(value===bytes[central+i+(i<30?2:16)]&&(i<30||value===name.charCodeAt(i-30)),name+' header')
    }
    const size=long(local+22)
    check(size>0&&size<=(index?maxGLB:maxSize)&&long(local+18)===size&&data+size<=directory,name+' size')
    const payload=bytes.subarray(data,data+size)
    let crc=-1
    for(const b of payload){
      crc^=b
      for(let i=0;i<8;i++)crc=(crc>>>1)^(0xedb88320&-(crc&1))
    }
    check((~crc>>>0)===long(local+14),name+' CRC')
    local=data+size
    central+=46+name.length
    return payload
  })
  check(local===directory,'ZIP member boundaries')
  return {scene:strictJSON(parts[0]),glb:parts[1]}
}

// Exact GLB template, one contiguous VEC3 stream. Derive all sizes and
// extrema from bounded binary data before matching the untrusted metadata.
export function staticGeometry(bytes){
  check(bytes.length>=64&&bytes.length<=maxGLB,'GLB size')
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
  const u32=i=>view.getUint32(i,true)
  const jsonSize=u32(12),start=28+jsonSize,byteLength=bytes.length-start
  check(u32(0)===0x46546c67&&u32(4)===2&&u32(8)===bytes.length&&u32(16)===0x4e4f534a&&
    jsonSize%4===0&&jsonSize<=2048&&byteLength>=36&&byteLength<=180*36&&byteLength%36===0&&
    u32(start-8)===byteLength&&u32(start-4)===0x004e4942,'GLB chunks or triangle count')
  const doc=strictJSON(bytes.subarray(20,start-8))
  const color=doc?.materials?.[0]?.pbrMetallicRoughness?.baseColorFactor
  check(Array.isArray(color)&&color.length===4&&color[3]===1&&color.every(c=>Number.isFinite(c)&&c>=0&&c<=1),'opaque color')
  const positions=new Float32Array(byteLength/4)
  const min=[Infinity,Infinity,Infinity],max=min.map(()=>-Infinity)
  for(let i=0;i<positions.length;i++){
    const f=view.getFloat32(start+i*4,true),axis=i%3
    check(Number.isFinite(f),'position')
    positions[i]=f
    min[axis]=Math.min(min[axis],f)
    max[axis]=Math.max(max[axis],f)
  }
  check(min[1]===0&&max[1]>0&&[.36,.86,.15].every((limit,i)=>
    Math.max(Math.abs(min[i]),Math.abs(max[i]))<=Math.fround(limit)),'local roof bounds')
  for(let i=0;i<positions.length;i+=9){
    const [x,y,z,u,v,w,a,b,c]=positions.subarray(i,i+9)
    const dx=u-x,dy=v-y,dz=w-z,px=a-x,py=b-y,pz=c-z
    check(Math.hypot(dy*pz-dz*py,dz*px-dx*pz,dx*py-dy*px)>=1e-7,'triangle area')
  }
  requireMatch({
    asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],
    meshes:[{primitives:[{attributes:{POSITION:0},material:0}]}],
    materials:[{doubleSided:true,pbrMetallicRoughness:{baseColorFactor:color,roughnessFactor:.8,metallicFactor:.25}}],
    buffers:[{byteLength}],bufferViews:[{buffer:0,byteLength}],
    accessors:[{bufferView:0,componentType:5126,count:byteLength/12,type:'VEC3',min,max}]
  },doc,'ornament.glb')
  return {positions,color:color.slice(0,3)}
}

export async function validateOrnament(spec,bytes,block){
  const ridge=spec?.ridge,author=spec?.author
  check(block.schema==='wayfinder/block/1'&&block.museum.roof.type==='gable'&&
    block.museum.wallHeight+block.museum.roof.rise<=15&&Number.isFinite(ridge)&&ridge>=.16&&ridge<=.84&&
    (block.details?.roof?.chimney===undefined||Math.abs(ridge-block.details.roof.chimney)>=.25-1e-8),'ornament placement')
  check(typeof author==='string'&&author.trim()&&/^[\p{L}\p{N} -]{1,36}$/u.test(author),'ornament credit')
  requireMatch({file:'ornament.glb',sha256:await sha(bytes),author,license:'original',ridge},spec,'ornament')
  return {...spec,...staticGeometry(bytes)}
}
