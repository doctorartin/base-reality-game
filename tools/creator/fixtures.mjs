// Isolated preview only. Never copy into the game project's migration tree.
// The public examples have exactly the same schema and budgets as uploads.
import {readFileSync as file} from 'node:fs'
import {gunzipSync as unzip} from 'node:zlib'
import {siteFor,intersectsPlace} from '../../src/creator/site.js'
import {checkPackage} from '../../src/creator/contract.js'
import {template,examples,sampleSelections} from '../../src/creator/examples.js'
import {metadata} from '../../worker/creator.js'
export function previewPlaces(){
  const atlas=JSON.parse(unzip(file('src/creator/registry.gz'))),sites=[],examplesById={}
  // Read-only, labelled examples exist only in the isolated preview Worker.
  // Never run sample data through migrations or creator analytics.
  function add(id,site,pkg,rev=1){
    const checked=checkPackage(pkg,site,false)
    if(rev===1){
      if(sites.some(a=>intersectsPlace(a,site)))throw Error('Example overlaps another site')
      sites.push(site)
    }
    const place={...metadata(site,checked.package),id,rev,created:1797878400100+sites.length,own:false,by:'Base Reality · Example',sample:true}
    examplesById[id]={place,package:checked.package}
  }
  for(const id of ['garden-radio','posthuset','pildammsvagen','tantolunden','husavik']){
    const s=siteFor(atlas,sampleSelections[id]||{kind:'interior',city:'malmo',key:'MMA-REACH-NEPTUNIGATAN-1.entry.0'})
    const p=template(s,examples[id]||'Posthuset · The late collection')
    const get=key=>p.objects.find(v=>v.id===key)
    const prop=(key,mesh,x,z,turn=0,scale=1,tint)=>p.objects.push({id:key,mesh,x,z,turn,scale,...(tint?{color:tint}:{})})
    if(id==='posthuset'){
      p.meshes=[]
      Object.assign(get('receiver'),{mesh:'postbox',x:1.55,z:.12,
        primary:{label:'Post a letter',effect:'unfold',result:'Collected at last. The dispatch lamp flashes.',motion:'touch',leadsTo:'beacon'},
        alternate:{label:'Tap the brass',effect:'chime',result:'Two taps echo in the sorting room.',motion:'drum'}})
      Object.assign(get('beacon'),{x:-1.84,z:.25})
      prop('files','display',3.24,-.36,270,.82,'#a86444')
      prop('desk','plinth',-3.19,-1.23,90,.98)
    }
    if(id==='husavik'){
      p.name='Húsavík · First signal'
      add(id,s,p)
      p.name=examples[id]
      for(const o of p.objects){
        if(!o.id.startsWith('shop-'))continue
        const east=o.x>0
        o.x=east?11:-11
        o.scale=east?.86:.80
        o.mesh=east?'warehouse':'townhouse'
        o.color=['#2d6d81','#d0a259','#9e392f','#dde2d8','#61887f'][Number(o.id.at(-1))]
      }
      Object.assign(get('rotor'),{mesh:'telescope',primary:{label:'Scan the bay',effect:'turn',motion:'inspect',result:'The telescope turns towards the open water.'}})
      get('beacon').primary.result='A glint from the brass telescope.'
      for(const s of [-1,1]){
        for(let i=0;i<6;i++)prop('pine-'+(s<0?'a':'b')+i,'spruce',s*(18+(i%2)),22-i*9,0,[1.34,.98,1.12][i%3])
        prop('cabin-'+(s<0?'a':'b'),'warehouse',s*10,-26.2,0,.7,s<0?'#ab5840':'#daac73')
      }
      prop('pier','kiosk',-5,24,90,.68,'#547579')
      prop('gear','display',-3,26,90,1,'#697867')
      prop('anchor','postbox',4.4,23.9)
    }
    if(id==='pildammsvagen'||id==='tantolunden'){
      const north=id==='tantolunden'
      for(const o of p.objects){
        if(!o.id.startsWith('shop-'))continue
        o.x=Math.sign(o.x)*(north?12.5:10.1)
        if(north){
          o.color=['#d18a52','#d8b274','#b04b38'][Number(o.id.at(-1))]
          if(o.x<0){o.mesh='spruce';o.scale=1.6}
        }
      }
      for(const side of [-1,1]){
        const end=side<0?'west':'east'
        for(let i=0;i<5;i++){
          prop('trees-'+end+i,i%2||north?'spruce':'linden',side*18.6,-12.1-i*7.7,0,1.4-i*.115)
        }
        prop('end-'+end,'townhouse',side*9.5,-44,0,1.05,north?'#d7944f':'#a8694c')
        prop('plant-'+end,'planter',side*4.68,-17.05,90)
      }
      if(north){
        Object.assign(get('receiver'),{mesh:'postbox',primary:{label:'Leave a note',effect:'unfold',motion:'touch',result:'A lantern flickers down the path.',leadsTo:'beacon'},
          alternate:{label:'Sound the bell',effect:'chime',motion:'drum',result:'Three notes ring out.'}})
        p.meshes=[]
      }
    }
    add(id,s,p,id==='husavik'?2:1)
  }
  return Object.values(examplesById)
}
if(process.argv[1]?.endsWith('/fixtures.mjs'))console.log('Checked guest examples',previewPlaces().map(p=>p.place.id))

import {regionalReference} from '../../src/creator/reference.js'
import {streetPlan} from '../../src/creator/street-plan.js'
export function streetStudy(){
  const atlas=JSON.parse(unzip(file('src/creator/registry.gz')))
  const {roads,buildings}=JSON.parse(unzip(file('src/malmo.gz')))
  const site=siteFor(atlas,{kind:'area',lon:12.9229224,lat:55.5602497,size:60})
  const map=regionalReference(site,{nearby:()=>[...roads,...buildings]})
  const pkg=streetPlan(site,map,'Bunkeflo Kastanjeallén')
  const verified=checkPackage(pkg,site,false)
  return {place:{...metadata(site,verified.package),id:'kastanjeallen',rev:1,created:1797878400200,
    own:false,by:'Base Reality · Street study',sample:true,study:true},package:verified.package}
}
