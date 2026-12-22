// Local-only admission for the exact first-party glTF writer. Verify every byte
// range, including component placement, before handing anything to a decoder.
import catalog from './quay-catalog.json' with {type:'json'}
import { quay } from '../src/quay.js'
import { Invalid, template } from '../src/quay-profile.js'
import { studioLimit, studioProfile, sha } from '../src/static-profile.js'
import { bounded, strictJSON } from './scene.js'

function check(ok,code='model') { if(!ok) throw new Invalid(code) }
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const view=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
const crcTable=Uint32Array.from({length:256},(_,v)=>{
  for(let i=0;i<8;i++) v=(v>>>1)^(v&1?0xedb88320:0)
  return v
})
export function twoFiles(bytes){
  const v=view(bytes), u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true)
  const end=bytes.length-22
  check(end>180 && u32(end)===0x06054b50 && !u32(end+4) && u16(end+8)===2 &&
    u16(end+10)===2 && !u16(end+20),'zip')
  let cd=u32(end+16), p=0
  check(cd+u32(end+12)===end,'zip')
  const files=[]
  for (const name of ['manifest.json','block.glb']){
    check(u32(cd)===0x02014b50 && u32(p)===0x04034b50 && u32(cd+42)===p &&
      u16(cd+4)===788 && u32(cd+38)===0x1800000 && !u32(cd+32) && !u16(cd+36),'zip')
    for(let i=4;i<30;i+=2)check(u16(p+i)===u16(cd+i+2),'zip')
    check(u16(p+4)===20 && u32(p+6)===0 && u32(p+10)===0x210000 &&
      u16(p+26)===name.length && !u16(p+28),'zip')
    for(const start of [p+30,cd+46])for(let j=0;j<name.length;j++)
      check(bytes[start+j]===name.charCodeAt(j),'zip')
    const size=u32(p+18), start=p+30+name.length
    check(size>0 && size===u32(p+22) && start+size<=u32(end+16) &&
      size<=(files.length?1400000:8192),'size')
    const data=bytes.subarray(start,start+size)
    let crc=-1
    for(const byte of data)crc=crcTable[(crc^byte)&255]^(crc>>>8)
    check((~crc>>>0)===u32(p+14),'zip')
    files.push(data)
    cd+=46+name.length
    p=start+size
  }
  check(cd===end && p===u32(end+16),'zip')
  return files
}

async function validateModel(bytes,d){
  const v=view(bytes), read=i=>v.getUint32(i,true)
  const header=read(12),start=28+header
  check(read(0)===0x46546c67 && read(4)===2 && read(8)===bytes.length &&
    header<=16384 && header%4===0 && read(16)===0x4e4f534a &&
    read(start-8)===bytes.length-start && read(start-4)===0x004e4942)
  const gl=strictJSON(bytes.subarray(20,20+header))
  const bin=bytes.subarray(start)
  // Rebuild the exact allowed header independently. No URI, animation, transforms,
  // extensions, extra nodes or unchecked buffer regions can enter this profile.
  const out={asset:{version:'2.0',generator:'Quay Studio 1'},scene:0,scenes:[{nodes:[0]}],
    nodes:[{mesh:0}],meshes:[{primitives:[]}],accessors:[],bufferViews:[],materials:[],images:[],textures:[]}
  let offset=0, triangles=0
  function region(length){
    while(offset%4)check(bin[offset++]===0)
    check(Number.isInteger(length)&&length>0&&offset+length<=bin.length)
    out.bufferViews.push({buffer:0,byteOffset:offset,byteLength:length})
    offset+=length
    return bin.subarray(offset-length,offset)
  }
  const ids=d.fixtures.map(([kind,x,z,yaw])=>
    [kind==='lamp'||kind==='bin'?d.metal:'verdigris',kind,x,z,yaw].join('/'))
  const surfaces=[['paving',['paving']],['trim',[d.metal+'/'+d.entranceZ,...ids]],['wall',['wall']]]
  if(d.plaque)surfaces.push(['plaque',['plaque/'+d.entranceZ]])
  for(const [name,keys] of surfaces){
    const pbr={metallicFactor:0,roughnessFactor:.92}
    if(name!=='trim'){
      const i=out.bufferViews.length
      const data=region(gl.bufferViews[i].byteLength)
      check(await sha(data)===catalog.textures[d[name]],'texture')
      pbr.baseColorTexture={index:out.images.length}
      out.textures.push({source:out.images.length})
      out.images.push({bufferView:i,mimeType:'image/png'})
    }
    out.materials.push({name,pbrMetallicRoughness:pbr})
    const parts=keys.map(k=>catalog.parts[k])
    const count=parts.reduce((n,p)=>n+p[0],0)
    triangles+=count/2
    check(triangles<=14000,'size')
    const attributes={},streams=[]
    for(const [attribute,type,stride] of [['POSITION','VEC3',12],['NORMAL','VEC3',12],
                                           ['TEXCOORD_0','VEC2',8],['COLOR_0','VEC4',4]]){
      const data=region(stride*count)
      streams.push([data,stride])
      const a={bufferView:out.bufferViews.length-1,componentType:stride===4?5121:5126,count,type}
      attributes[attribute]=out.accessors.length
      if(attribute==='POSITION'){
        const src=gl.accessors[out.accessors.length], xyz=view(data)
        for(const [field,reduce] of [['min',Math.min],['max',Math.max]]){
          const vals=src[field]
          check(Array.isArray(vals)&&vals.length===3)
          for(let j=0;j<3;j++){
            let extreme=xyz.getFloat32(4*j,true)
            for(let k=1;k<count;k++)extreme=reduce(extreme,xyz.getFloat32(k*12+4*j,true))
            check(Number.isFinite(vals[j])&&Math.abs(vals[j]-extreme)<.00001)
          }
          a[field]=vals
        }
      }
      if(stride===4)a.normalized=true
      out.accessors.push(a)
    }
    let first=0
    for(const [n,digest] of parts){
      const part=new Uint8Array(n*36)
      let j=0
      for(const [data,stride] of streams){
        part.set(data.subarray(first*stride,(first+n)*stride),j)
        j+=n*stride
      }
      check(await sha(part)===digest,'geometry')
      first+=n
    }
    const idx=view(region(count*3))
    const order=[0,1,2,0,2,3]
    for(let i=0;i<count*1.5;i++)check(idx.getUint16(i*2,true)===Math.floor(i/6)*4+order[i%6])
    const indices=out.accessors.length
    out.accessors.push({bufferView:out.bufferViews.length-1,componentType:5123,count:count*1.5,type:'SCALAR'})
    out.meshes[0].primitives.push({attributes,material:out.materials.length-1,indices,mode:4})
  }
  out.buffers=[{byteLength:offset}]
  check(offset===bin.length && equal(gl,out))
  return triangles
}

export async function inspectPackage(raw){
  try{
    const [meta,model]=twoFiles(raw), m=strictJSON(meta), design=m.design
    const {barriers}=studioProfile(design)
    const hash=await sha(model)
    const expected={schema:'base-reality/static-quay/1',blockId:quay.id,blockVersion:1,originXYZ:[0,0,0],
      units:'metres',axes:['SSE','up','WSW'],ringXZ:quay.corners,wgs84:quay.geometry,
      joins:quay.block.neighbors,sharedEdges:template.sharedBuiltEdgesLonLat,grade:-.005,
      spawnXZ:[-46,54],walkXZ:template.features[0].outlineXZ,collisionProfile:'V5/stone-seat-default/annex-6',
      fixtureBoxes:barriers,interactions:[],attribution:['Original studio meshes and textures',
        '© OpenStreetMap contributors · ODbL 1.0'],design,triangles:await validateModel(model,design),sha256:hash}
    check(equal(m,expected),'placement')
    let encoded=''
    for(let i=0;i<model.length;i+=16384)encoded+=String.fromCharCode(...model.subarray(i,i+16384))
    return {version:1,name:'',design,hash,model:btoa(encoded)}
  }catch(e){throw e instanceof Invalid?e:new Invalid('model')}
}

export async function readPackage(req){
  const size=req.headers.get('content-length')
  check(size===null || (Number.isSafeInteger(+size)&&+size>0&&+size<=studioLimit),'size')
  const raw=await bounded(req.body,studioLimit)
  check(size===null||raw.length===+size,'size')
  return inspectPackage(raw)
}

export async function verifyStored(artifact){
  studioProfile(artifact.design)
  check(typeof artifact.model==='string' && artifact.model.length<=1866668)
  const model=Uint8Array.from(atob(artifact.model),c=>c.charCodeAt(0))
  check(await sha(model)===artifact.hash)
  await validateModel(model,artifact.design)
}
