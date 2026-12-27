// Fabricated place/3 street for the headless activity checks. Use the real
// site, importer, object colliders, coordinate transforms and street scene.
// Painting and the browser UI are deliberately outside this Node test.
import {attach} from '../../src/creator/scene.js'
import {siteFor} from '../../src/creator/site.js'
import {creatorRoutes} from '../../src/play/creator-routes.js'

export function area(scene,{size=120,lon=12.9667,lat=56.2,id='trial',name='Trial',lanes}={}){
  const site=siteFor({cities:{},pin:'test'},{kind:'area',lon,lat,size})
  const h=size*.5
  const pkg={name,format:'base-reality.place/3',detail:'approximate',credit:'Invented QA fixture',selection:site.selection,
    pin:site.pin,joins:[],meshes:[],objects:[{id:'bench',mesh:'br/bench@2',turn:0,x:Math.min(20,h-4),z:0}],
    street:{version:3,lanes:lanes||[[0,h,0,-h,7]],houses:[]}}
  const factory=document.createElement
  document.createElement=()=>{
    const el=factory(),ctx=el.getContext('2d')
    ctx.createImageData=(w,h)=>ctx.getImageData(0,0,w,h)
    ctx.measureText=s=>({width:s.length*10})
    el.getContext=()=>ctx
    return el
  }
  try{
    const asset=attach(site,pkg,scene,{id})
    asset.play??={routes:creatorRoutes({...asset,id})}
    return asset
  }finally{document.createElement=factory}
}
