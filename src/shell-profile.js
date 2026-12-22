import {ornamentMembers,validateOrnament} from './static-ornament.js'
import {readScene,maxSize} from '../worker/scene.js'
import {requireMatch,StreetRepair} from './street-repair.js'

function fail(at,expected,value){
  const actual=value===undefined?'missing':JSON.stringify(value)?.slice(0,80)
  throw new StreetRepair(at+' · Expected '+expected+', received '+actual+'.')
}
function fields(obj,keys,at){
  if(!obj||typeof obj!=='object'||Array.isArray(obj))fail(at,'object',obj)
  for(const key of keys)if(!Object.hasOwn(obj,key))fail(at+'.'+key,'required field',undefined)
  for(const key of Object.keys(obj))if(!keys.includes(key))fail(at+'.'+key,'declared fields only',key)
}
function range(value,min,max,at){
  if(!Number.isFinite(value)||value<min||value>max)fail(at,min+' to '+max+' metres',value)
}
function oneOf(value,options,at){
  if(!options.includes(value))fail(at,options.join(' or '),value)
}

export function validateShell(unit,scene){
  const scope=unit.shellScope
  const at=unit.label+' · X/Z '+scope.footprintXZ[0].join(', ')+' m'
  fields(scene,['schema','blockId','neighborRevision','footprintXZ','baseY','wallHeight','wallMaterial','roof','features'],at)
  requireMatch('wayfinder/shell/1',scene.schema,at+'.schema')
  for(const key of ['blockId','neighborRevision','footprintXZ','baseY'])requireMatch(scope[key],scene[key],at+'.'+key)
  range(scene.wallHeight,2.4,12,at+'.wallHeight')
  oneOf(scene.wallMaterial,['brick','stone','render'],at+'.wallMaterial')
  fields(scene.roof,['type','material','rise'],at+'.roof')
  oneOf(scene.roof.type,['flat','gable'],at+'.roof.type')
  oneOf(scene.roof.material,['slate','metal','tile'],at+'.roof.material')
  if(scene.roof.type==='flat')requireMatch(0,scene.roof.rise,at+'.roof.rise')
  else range(scene.roof.rise,.25,4,at+'.roof.rise')
  if(!Array.isArray(scene.features)||scene.features.length>32)fail(at+'.features','up to 32 facade details',scene.features)
  let signs=0
  for(const [i,f] of scene.features.entries()){
    const p=at+'.features['+i+']'
    fields(f,['type','edge','offset','width','bottom','height',...(f?.type==='sign'?['text']:[])],p)
    oneOf(f.type,['window','door','sign'],p+'.type')
    oneOf(f.edge,[0,1,2,3],p+'.edge')
    const [a,b]=[scope.footprintXZ[f.edge],scope.footprintXZ[(f.edge+1)%4]]
    const length=Math.hypot(b[0]-a[0],b[1]-a[1])
    range(f.width,.1,length,p+'.width')
    range(f.offset,0,length-f.width,p+'.offset')
    range(f.height,.1,scene.wallHeight,p+'.height')
    range(f.bottom,0,scene.wallHeight-f.height,p+'.bottom')
    if(f.type==='sign'&&++signs>4)fail(p,'at most four sign textures per shell',signs)
    if(f.type==='door')requireMatch(0,f.bottom,p+'.bottom')
    if(f.type==='sign'&&!(typeof f.text==='string'&&/^[\p{L}\p{N} -]{1,36}$/u.test(f.text)&&f.text.trim()))fail(p+'.text','1–36 plain letters, numbers, spaces or hyphens',f.text)
    for(const prev of scene.features.slice(0,i)){
      if(prev.edge===f.edge&&prev.offset<f.offset+f.width&&f.offset<prev.offset+prev.width&&prev.bottom<f.bottom+f.height&&f.bottom<prev.bottom+prev.height)
        fail(p,'non-overlapping facade detail',f)
    }
  }
  return scene
}

function optionalFields(value,keys,path){
  if(!value || typeof value!=='object'||Array.isArray(value))fail(path,'object',value)
  for(const key of Object.keys(value))if(!keys.includes(key))fail(path+' · allowed fields',keys.join(', '),key)
}

function list(value,max,path){
  if(value===undefined)return []
  if(!Array.isArray(value)||value.length>max)fail(path,'up to '+max+' items',value)
  return value
}

function edgeLength(ring,index){
  const [x,z]=ring[index], [u,v]=ring[(index+1)%ring.length]
  return Math.hypot(u-x,v-z)
}

function validateDetails(unit,{museum,details}){
  const {wallHeight,footprintXZ,features}=museum
  optionalFields(details,['roof','openings','render','marks','fronts','paving'],'details')
  if(details.paving!==undefined)oneOf(details.paving,['setts'],'details.paving')
  if(details.render!==undefined){
    oneOf(details.render,['aged-ochre'],'details.render')
    requireMatch('render',museum.wallMaterial,'museum.wallMaterial')
  }
  if(details.roof!==undefined){
    const roof=details.roof
    optionalFields(roof,['finish','chimney','lights'],'details.roof')
    requireMatch('gable',museum.roof.type,'museum.roof.type')
    requireMatch('tile',museum.roof.material,'museum.roof.material')
    if(roof.finish!==undefined)oneOf(roof.finish,['moss-clay','fired-clay'],'details.roof.finish')
    if(roof.chimney!==undefined){
      range(roof.chimney,.16,.84,'details.roof.chimney')
      range(wallHeight+museum.roof.rise,0,15,'ridge with chimney')
    }
    let last=-1
    for(const position of list(roof.lights,4,'details.roof.lights')){
      range(position,.10,.90,'roof light')
      if(position-last<.14-1e-8)fail('roof light','spacing of at least 0.14',position)
      last=position
    }
  }
  const selected=new Set()
  for(const spec of list(details.openings,8,'details.openings')){
    fields(spec,['feature','finish'],'opening')
    const f=features[spec.feature]
    if(!Number.isInteger(spec.feature)||!f||f.type==='sign'||selected.has(spec.feature))
      fail('opening.feature','unique door or window index',spec.feature)
    selected.add(spec.feature)
    oneOf(spec.finish,f.type==='door'?['panelled']:['linen','amber'],'opening.finish')
    if(f.width<.4||f.height<.6||f.offset<.06||f.offset+f.width>edgeLength(footprintXZ,f.edge)-.06+1e-8)
      fail('opening.feature','at least 0.4 × 0.6 m with 0.06 m corner clearance',spec.feature)
  }
  const occupied=features.slice()
  for(const mark of list(details.marks,4,'details.marks')){
    const number=mark?.type==='number'
    const custom=!number&&mark?.artwork!==undefined
    fields(mark,['type','edge','offset','bottom',...(number?['text']:[]),...(custom?['artwork']:[])],'mark')
    if(custom){
      const art=mark.artwork
      fields(art,['rows','author','license'],'plaque.artwork')
      requireMatch('original',art.license,'plaque.artwork.license')
      if(typeof art.author!=='string'||!art.author.trim()||!/^[\p{L}\p{N} -]{1,36}$/u.test(art.author))
        fail('plaque.artwork.author','plain credit up to 36 characters',art.author)
      if(!Array.isArray(art.rows)||art.rows.length!==12||
        art.rows.some(row=>typeof row!=='string'||!/^[0-3]{8}$/.test(row)))
        fail('plaque.artwork.rows','12 rows of eight palette digits',art.rows)
    }
    oneOf(mark.type,['number','plaque'],'mark.type')
    if(number&&(typeof mark.text!=='string'||!/^\d{1,3}$/.test(mark.text)))fail('number','1–3 digits',mark.text)
    oneOf(mark.edge,[0,1,2,3],'mark.edge')
    const width=number?.18:.16,height=number?.13:.22
    range(mark.offset,0,edgeLength(footprintXZ,mark.edge)-width,'mark.offset')
    range(mark.bottom,0,wallHeight-height,'mark.bottom')
    if(occupied.some(f=>f.edge===mark.edge&&mark.offset<f.offset+f.width&&f.offset<mark.offset+width&&
      mark.bottom<f.bottom+f.height&&f.bottom<mark.bottom+height))fail('mark','clear wall space',mark)
    occupied.push({...mark,width,height})
  }
  const fronts=new Set()
  for(const spec of list(details.fronts,4,'details.fronts')){
    optionalFields(spec,['neighbor','edge','plinth','pipe'],'front')
    const ring=unit.neighbors[spec.neighbor]?.footprint
    const key=spec.neighbor+'/'+spec.edge
    if(!Number.isInteger(spec.neighbor)||!Number.isInteger(spec.edge)||!ring?.[spec.edge]||
      edgeLength(ring,spec.edge)<2||fronts.has(key))fail('front','unique approved edge at least 2 m long',key)
    fronts.add(key)
    if(spec.pipe!==undefined)range(spec.pipe,.02,.98,'front.pipe')
    if(spec.plinth!==undefined)oneOf(spec.plinth,['stone','brown'],'front.plinth')
  }
}

export function validateBlock(unit,scene){
  if(scene?.schema!=='wayfinder/block/1'){
    if(unit.wholeBlock)fail('Snapperupsgatan','wayfinder/block/1 with all three exteriors',scene?.schema)
    return validateShell(unit,scene)
  }
  fields(scene,['schema','museum','neighbors',...(Object.hasOwn(scene,'details')?['details']:[])],'block')
  validateShell(unit,scene.museum)
  if(unit.wholeBlock){
    const front=scene.museum.features.filter(f=>f.edge===2)
    if(!front.some(f=>f.type==='door')||front.filter(f=>f.type==='window').length!==2)
      fail('Ebbas hus · street edge 2','a door and two windows',front.map(f=>f.type))
  }
  const approved=unit.neighbors
  if(!approved||!Array.isArray(scene.neighbors)||scene.neighbors.length!==approved.length)
    fail('neighbors','complete approved block',scene.neighbors?.length)
  for(const [i,design] of scene.neighbors.entries()){
    const at='neighbors.'+i,scope=approved[i]
    fields(design,['id','height','material','roof','elevations'],at)
    requireMatch(scope.id,design.id,at+'.id')
    range(design.height,4,14,at+'.height')
    oneOf(design.material,['brick','red-render'],at+'.material')
    oneOf(design.roof,['slate','metal'],at+'.roof')
    if(!Array.isArray(design.elevations)||design.elevations.length!==scope.footprint.length)
      fail(at+'.elevations','one elevation per edge',design.elevations?.length)
    for(const [j,e] of design.elevations.entries()){
      const edge=at+'.elevations.'+j
      fields(e,['windows','floors','sill','door'],edge)
      range(e.windows,0,12,edge+'.windows')
      range(e.floors,1,4,edge+'.floors')
      if(!Number.isInteger(e.windows)||!Number.isInteger(e.floors))fail(edge,'integer counts',e)
      range(e.sill,.4,1.2,edge+'.sill')
      oneOf(e.door,['none','entry','garage'],edge+'.door')
    }
  }
  if(scene.details!==undefined)validateDetails(unit,scene)
  return scene
}

export async function readShellPackage(unit,bytes){
  if(!bytes.length||bytes.length>maxSize)fail(unit.label,'ZIP of 1–'+maxSize+' bytes',bytes.length)
  let scene
  try{
    const pair=ornamentMembers(bytes)
    if(pair){
      const {ornament,...block}=pair.scene
      validateBlock(unit,block)
      return {...block,ornament:await validateOrnament(ornament,pair.glb,block)}
    }
    scene=await readScene(new Request('https://local.invalid/',{method:'POST',headers:{'Content-Type':'application/zip'},body:bytes}))
  }catch(e){
    if(e instanceof StreetRepair)throw e
    fail(unit.label,'Build Kit ZIP with scene.json and optional ornament.glb',e.message)
  }
  return validateBlock(unit,scene)
}
