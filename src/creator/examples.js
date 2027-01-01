// Files generated here exercise the real upload format and real validator.
// Preview examples are credited separately and never enter analytics.
import {format,occupancyVersion} from './contract.js'
export const sampleSelections={
  'pildammsvagen':{kind:'extension',city:'malmo',key:'17'},
  'garden-radio':{kind:'infill',city:'malmo',key:'-203_-5'},
  'turning-torso':{kind:'interior',city:'malmo',key:'mma.449376.-143221.-47525'},
  'husavik':{kind:'area',lon:-17.34057,lat:66.04418,size:60},
  'tantolunden':{kind:'extension',city:'stockholm',key:'41'}
}
export const examples={
  'pildammsvagen':'Pildammsvägen · Southbound',
  'garden-radio':'The garden radio',
  'turning-torso':'Turning Torso · Light studio',
  'husavik':'Húsavík · Harbour study',
  'tantolunden':'Tantolundsvägen · Lantern walk'
}
export const shapes=[
  {id:'radio',parts:[
    {shape:'box',center:[0,.425,0],size:[.72,.85,.58],color:'#324c4a'},
    {shape:'box',center:[0,.84,0],size:[.94,.085,.68],color:'#ab794d'},
    {shape:'box',center:[0,1.128,0],size:[.84,.5,.38],color:'#b85534'},
    {shape:'box',center:[-.132,1.128,.193],size:[.44,.37,.036],color:'#f4cc81'},
    {shape:'box',center:[.21,1.203,.193],size:[.23,.106,.039],color:'#233536'},
    {shape:'orb',center:[.21,1.038,.226],size:[.131,.131,.075],color:'#eadbb4'},
    {shape:'drum',center:[-.291,1.61,0],size:[.035,.49,.035],color:'#aeaca1'},
    ...Array.from({length:6},(_,i)=>({shape:'box',center:[-.31+i*.07,1.128,.217],size:[.035,.327,.035],color:'#5d4938'}))
  ]}
]
const act=(label,effect,result,leadsTo)=>({label,effect,result,motion:effect==='chime'?'drum':effect==='wave'?'inspect':'touch',...(leadsTo?{leadsTo}:{})})
export function template(site,title=site.label){
  const [l,t,r,b]=site.bounds,interior=site.kind==='interior',small=interior||site.kind==='infill'
  const objects=[]
  const add=(id,mesh,x,z,props={})=>objects.push({id,mesh,x:+x.toFixed(3),z:+z.toFixed(3),turn:0,...props})
  const radio=(id,x,z,next)=>add(id,'radio',x,z,{
    primary:act('Tune the radio','chime',next?'A reply from the amber lantern.':'A three-note call carries across the water.',next),
    alternate:act('Test the dial','light','The old dial lights up.')})
  if(interior){
    radio('receiver',1.68,.22,'beacon')
    add('beacon','lantern',-1.9,.45,{primary:act('Send a signal','signal','A beam heads out across the Sound.'),alternate:act('Dim the light','light','The studio goes quiet.')})
    add('shelf','display',3.24,-1.62,{turn:270,scale:.82,color:'#477e78'})
    add('wait','bench',-3.18,1.32,{turn:90,scale:.91})
    add('leaves','planter',3.21,1.99,{turn:270})
  }else if(small){
    radio('receiver',0,.49,'beacon')
    add('beacon','lantern',-2.11,-.81,{primary:act('Send a signal','signal','A warm pulse crosses the garden.')})
    add('herbs','planter',.03,-.96)
    add('seat','bench',2.52,.23,{turn:270})
  }else{
    const seam=site.kind==='extension',start=seam?-10:b-7.5,end=t+7
    // Keep an unobstructed walk, independent of the footprint size.
    radio('receiver',1.2,start,'beacon')
    add('beacon','lantern',-2.65,(end+start)/2,{primary:act('Light the lantern','light','The old wind gauge catches the light.','rotor'),alternate:act('Ring the brass','chime','Three notes drift down the street.')})
    add('rotor','windmill',1.7,end,{primary:act('Catch the wind','turn','The blades catch a gust.'),alternate:act('Signal home','signal','The signal sweeps the rooftops.')})
    add('host','keeper',-2.25,start-.12,{primary:act('Say hello','wave','The keeper waves back.'),alternate:act('Call the keeper','chime','The keeper rings twice.')})
    for(let i=0,z=start-3;z>end+3;z-=9.5,i++){
      for(const side of [-1,1]){
        const n=(side===1?'east-':'west-')+i
        const house=i%3===2&&side===1?'kiosk':'townhouse'
        add('shop-'+n,house,side*(r-4.1),z,{turn:side===1?270:90,color:['#b56548','#e4bf87','#62838b','#cf9a70'][(i+(side===1?2:0))%4]})
        add('light-'+n,i%2===0&&side===1?'spruce':'lamp',side*Math.min(4.85,r-8.5),z,{scale:.89})
      }
    }
    add('seat','bench',-4.35,end+.48,{turn:90})
    add('garden','planter',4.35,end+.49,{turn:270})
  }
  return {format,selection:site.selection,pin:site.pin,name:title.slice(0,48),detail:'approximate',
    credit:'Original study · Base Reality kit · Map data © OpenStreetMap contributors (ODbL 1.0)',
    joins:site.joins.map(j=>({...j})),meshes:shapes,objects}
}

// One continuous wing, two ordinary entrances and a third with a local
// authored room. Use the existing room mesh and action vocabulary.
export function wingTrace(){
  // Door movement uses the live controller. A mark sets a street start,
  // never skips a sill. Both keyboard and touch follow the same route.
  return [
    ['mark',0,6.6,0,.12],['expect','primary','Open door'],['primary'],['wait',18],
    ['expect','primary','Close door'],['forward',18],['expect','walkIn',true],
    ['expect','storey',0],['expect','openDoors',1],['shot'],
    ['reverse',32],['expect','walkIn',false],['mark',5,6.72,0,.12],
    ['expect','alternate','Strike door'],['alternate'],['wait',47],
    ['alternate'],['wait',47],['forward',18],['expect','walkIn',true],
    ['expect','openDoors',2],['expect','brokenPanels',1],['shot'],
    ['reverse',32],['expect','walkIn',false],['mark',-9.72,-2.5,-1.57079633,.12],
    ['primary'],['wait',24],['expect','inside',true],['exit'],['wait',12],
    ['expect','inside',false],['reset'],['wait',16],['expect','walkIn',false]
  ]
}

export function wing(recipe){
  recipe.credit='Fictional practice hall · approximate game layout only. No surveyed access or publication.'
  recipe.street={version:3,ground:'pavement',lanes:[],houses:[
    {id:'west-hall',ring:[[-8,-10],[8,-10],[8,5],[-8,5]],wall:'brick',roof:'flat',levels:3,
      height:10.2,style:'modern',terrace:'roof',doors:[[2,.5],[2,.1875],[3,.5]],
      occupancy:{version:occupancyVersion,roof:true,lift:true,damage:true,rooms:[
        {entrance:2,meshes:shapes,objects:[{id:'receiver',mesh:'radio',x:1.68,z:.22,turn:0,
          primary:act('Tune the radio','chime','The tuner finds a local frequency.')}]}]}}]}
  recipe.objects=[{id:'resident',mesh:'br/walker@1',x:-5,z:9,turn:0,to:[-11,9],outfit:7}]
  recipe.meshes=[]
}

// Small deterministic demo for both kit users and browser regression
// tests. Unrelated to the selected site and never published or placed
// in a starter. All actions run through the regular input bindings.
export function pavilion(recipe){
  const ring=(x,z,u,v)=>[[x,z],[u,z],[u,v],[x,v]]
  recipe.credit='Fictional practice pavilion and ramp · not surveyed or for publication'
  const floor=recipe.street={version:3,ground:'pavement',lanes:[],houses:[
    {id:'west',ring:ring(-13,-9,-7,-2),wall:'ochre',roof:'flat',levels:2,height:6.5,
     skin:'stone',terrace:'gravel',entry:[2,.5],
     fascia:{at:[2,.5],text:'PAVILION',width:2.68,size:.4,bottom:2.94,ink:'#f7e3ab',back:'#234442'}}]}
  floor.decks=[
    {id:'ramp',ring:ring(-7,-7,1,-2),level:6.5,grade:[.07,0],finish:'granite',from:'west'},
    {id:'east',ring:ring(1,-9,9,-2),level:7.06,finish:'lawn',holes:[ring(3,-7.5,5,-5.1)],from:'ramp'}]
  floor.roofDetails=[
    {id:'border',on:'west',kind:'bed',x:-10,z:-7,w:3,d:1.26,turn:0},
    {id:'crossing',on:'west',kind:'path',finish:'granite',x:-10,z:-3.75,w:5.82,d:1.62,turn:0},
    {id:'light',on:'east',kind:'skylight',x:7,z:-7,w:1.4,d:1.32,turn:0}]
  floor.panels=[{id:'arc',pattern:'diamond',material:'glass',grid:[6,3],width:.075,depth:.11,
    tint:'#2c9caa',frame:'#20484c',net:[
      [[-13,3.55,-1.89],[-10,3.55,-1.72],[-7,3.55,-1.89]],
      [[-13,4.7,-1.82],[-10,4.9,.25],[-7,4.7,-1.82]],
      [[-13,6.45,-1.89],[-10,6.45,-1.21],[-7,6.45,-1.89]]]}]
  recipe.objects=['bench@2','lamp@2','tree@2','sign@1','bollard@1','glass@1'].map((name,i)=>({
    id:name.split('@')[0],mesh:'br/'+name,x:+(-12+i*4.8).toFixed(2),z:6,turn:0}))
  recipe.objects.push({id:'guide',mesh:'br/directory@1',x:10,z:0,turn:0,door:['west',0]})
}
export function rehearsal(touch){
  const steps=[],check=(k,v)=>['expect',k,v]
  for(const [i,id] of ['bench','lamp','tree','sign','bollard','glass'].entries()){
    const mark=['mark',+(-12+i*4.8).toFixed(2),7.7,0,.135]
    steps.push(mark,check('id',id),['primary'],check('busy',true),['wait',76])
    if(!i)steps.push(check('seat',true),['shot'],['forward',7],['wait',13],check('seat',false),['reverse',15],
      ['wait',16],mark,['alternate'],['wait',42],check('broken',['bench']))
    if(i===2)steps.push(mark,['alternate'],check('busy',true),['wait',88])
    if(i===4)steps.push(check('seat',true),['forward',7],['wait',18],check('seat',false))
    if(i===3||i===5)steps.push(mark,['alternate'],['wait',86],i===3?check('tagged',['sign']):check('broken',['bench','glass']))
  }
  const span=touch?58:112
  steps.push(['mark',10,1.67,0,.15],check('primary','Show on map'),['primary'],['wait',5],check('direction','marker'),
    ['alternate'],['wait',6],check('direction','route'),['shot'],['primary'],['wait',4],check('direction',null),
    ['mark',0,1.8,0,.03],['forward',touch?63:112],['distance',12],
    ['mark',-10,-.1,0,.13],check('primary','Open door'),['primary'],['wait',27],check('inside',true),
    ['look',-.81],['forward',touch?11:14],['wait',3],check('primary','Ride lift'),
    ['primary'],['wait',102],check('support','west'),['look',-1.570796327],
    ['forward',span],['cross','west','ramp','east'],check('support','east'),
    ['look',0,.52],['forward',14],check('blocked','edge clearance'),check('support','east'),['shot'],
    ['reverse',touch?4:8],['look',-1.570796327],
    ['reverse',span],['cross','east','ramp','west'],['wait',7],check('support','west'),
    ['look',0,.47],['forward',touch?14:25],check('blocked','bed border'),['shot'],
    ['reverse',touch?9:18],check('alternate','Return to lobby'),['alternate'],['wait',26],
    check('inside',true),['exit'],['wait',8],check('inside',false),['reset'],['wait',37],check('broken',[]),check('tagged',[]))
  return steps
}

// A synthetic eligibility exercise, never part of a generated starter.
export function waterfront(recipe){
  const ring=(x,z,u,v)=>[[x,z],[u,z],[u,v],[x,v]]
  recipe.credit='Fictional practice quay · no surveyed geography. Do not publish.'
  recipe.street={version:3,ground:'cobble',lanes:[[-58,-5,58,-5,9],[-58,32,58,32,6]],
    houses:[{id:'arcade',ring:ring(-12,4,12,24),height:9.9,levels:3,entry:[1,.5],
      wall:'brick',roof:'flat',style:'masonry'}],
    patches:[{surface:'water',ring:ring(-60,-60,60,-20)}]}
  recipe.objects=[]
  recipe.meshes=[]
  recipe.play={version:1,autoActivities:false,
    shops:[{id:'supply',kind:'equipment',house:'arcade',entrance:0}],
    vehicles:[{id:'utility',kind:'van',x:10,z:32,turn:0},{id:'wet',kind:'jetski',x:-10,z:-21.65,turn:0}],
    props:[{id:'ball',kind:'football',x:-10,z:1,turn:0}],
    items:[{id:'tools',kind:'toolkit',x:-1,z:1}],
    activities:[{id:'courier',kind:'delivery',points:[[-47,-5],[0,-5],[47,-5]]}]}
}
