import {captureBalconies} from '../rooms/balconies.js'
import * as T from 'three'
import {stallPoint} from './places.js'
import {Batch,from} from '../stockholm/geometry.js'
import {davidablock,towerFoot} from './davida.js'
import {mobilitet} from './anna.js'
import {stadshuset,palmlot} from './stadshuset.js'
import {tullhus} from './tullen.js'
import {canalRows as southernFlats,layby} from './promenaden.js'
import {school as osterport,schoolyard} from './fliten.js'
import {church,pauli} from './churches.js'
import {station,stationObjects,hotel,mall,kiosk,square,squareItems} from './triangeln.js'
import {southFronts,promenade,southItems} from './sodergatan.js'
import {blockFaces,walk,fittings} from './gustav.js'
import {littleHouses,courtyard,littleObjects} from './lilla.js'
import {townHouses,plaza,townObjects} from './stortorget.js'
import {friisHouses,summerStreet} from './friis.js'
import {canalRows,davidshall} from './davidshall.js'
import {forstadRows,southTables} from './forstad.js'
import {harbours} from './broar.js'
import {shipyard,yardFurniture} from './varvet.js'
import {campus,campusPavement} from './universitetet.js'
import {quayBuildings,hjalmare} from './kajen.js'
import {havshus,harbourCafes} from './havshus.js'
import {westEnd,piazza} from './expo.js'
import {bridgeHouse,canalGardens} from './kockumskanalen.js'
import {coast} from './sundet.js'
import {stockPanels} from './neptuni-stock.js'
import {postal,postSquare} from './posten.js'
import {livePlaza} from './passage.js'
import {westernBuildings,mission} from './neptuni.js'
import {mastHouses,mastSquare} from './masthusen.js'
import {highPasses,campusStreet} from './elevated.js'
import {stepsMap,lindhSquare} from './lindh.js'
import {bagers,courtyard as portPlaza} from './bagers.js'
import {additionalHall} from './glashallen.js'
import {terminus} from './banhall.js'
import {northStation,bangarden} from './nyhamnen.js'
import {terminalCorners} from './centralplan.js'
import {prepareGalleries,coveredStreet} from './galleria.js'
import {library,libraryTables} from './bibliotek.js'
import {mollevang,mollHouses} from './mollevang.js'
import {vesslan} from './vesslan.js'
import {school,johannesGrounds} from './johannes.js'
import {solHouses,kapellplan} from './kapell.js'
import {classrooms,schoolgrounds} from './dekanen.js'
import {widerbergHouses,southernSquare} from './widerberg.js'
import {pavilion,magistrat} from './magistrat.js'
import {publicRooms} from './rum.js'
import {localTables,torgBuildings} from './davidshallstorg.js'
import {neo,entrance} from './kamelen.js'
import {priory,prioryCourt} from './priorn.js'
import {service,youthGrounds} from './idrottsgarden.js'
import {ipHouses,ground as ipGround} from './idrottsplats.js'
import {gallery,fairground} from './konsthall.js'
import {operan,operaSquare} from './operan.js'
import {halfTimbers,hotelGate} from './ostergatan.js'
import {easternRows,readyEast} from './osterport.js'
import {riding,ridingSquare} from './ridhuset.js'
import {merchantHouses,innerCourt} from './gertrud.js'
import {turbine,billgren} from './moderna.js'
import {carolus,caroliSquare} from './carolus.js'
import {tinyMuseum} from './snapperup.js'
import {ellenbogen} from './ellenbogen.js'
import {markers} from './small-bronzes.js'
import {southStairs} from './sodertull.js'
import {parkArt} from './park-bronzes.js'
import {restaurant,parkFocalPoints} from './kung.js'
import {clubHouses,clubFurniture} from './kanot.js'
import {growingHouses} from './glashus.js'
import {gardens} from './tradgard.js'
import {millBuildings,millSupports} from './slottsmollan.js'
import {castleCourt} from './castle-court.js'
import {castleHouses} from './malmohus.js'
import {liveBuildings} from './konsert.js'
import {tower,basin} from './torso.js'

// A named landmark owns its actual footprint. Its coarse silhouette is
// independent of street detail. The collision grid never changes with LOD.
export function collectSights(data,nav){
  const anchors=[]
  data.landmarkProps=[]
  const add=(...args)=>data.landmarkProps.push(args)
  function claim(q,build,limit=800,radius=173){
    q.custom=true
    const extent=Math.hypot((q.r-q.l)*.5,(q.d-q.t)*.5)
    anchors.push({q,build,base:null,limit:limit+extent,near:radius+extent,high:null})
  }
  for(const q of data.houses){
    if(q.id===693872||q.id===288011){claim(q,davidablock,657,68);if(q.id===693872)towerFoot(data,nav,q);continue}
    if(q.id===635073){claim(q,stadshuset,566,73);palmlot(data,nav,add,q);continue}
    if(q.id===316116){claim(q,mobilitet,481,74);continue}
    if(tullhus[q.id]){claim(q,tullhus[q.id],511,68);continue}
    if(southernFlats[q.id]){
      claim(q,southernFlats[q.id],478,66)
      if(q.id===515373)claim({name:'Södra Promenaden',x:844,z:439,l:757,r:931,t:382,d:497},layby,219,57)
      continue
    }
    if(q.id===650844){claim(q,osterport,464,67);schoolyard(data,nav,claim,q,add);continue}
    if(q.id===266496){claim(q,pauli,822,0);continue}
    if(halfTimbers[q.id]){
      claim(q,halfTimbers[q.id],457,77)
      if(q.id===627036)hotelGate(data,nav,q)
      continue
    }
    if(easternRows[q.id]){claim(q,easternRows[q.id],499,73);readyEast(data,nav,claim,q);continue}
    if(q.id===953216){claim(q,riding,422,92);ridingSquare(data,nav,claim,q);continue}
    if(merchantHouses[q.id]){
      claim(q,merchantHouses[q.id],427,68)
      if(q.id===558622)innerCourt(data,nav,claim,q,add)
      continue
    }
    if(q.id===925995){claim(q,turbine,498,85);billgren(data,nav,claim,q,add);continue}
    if(carolus[q.id]){
      claim(q,carolus[q.id],562,79)
      if(q.id===557540)caroliSquare(data,nav,claim,q,add)
      continue
    }
    if(ellenbogen[q.id]){claim(q,ellenbogen[q.id],418,74);continue}
    if(torgBuildings[q.id]){
      claim(q,torgBuildings[q.id],381,67);localTables(data,nav,claim,q);continue
    }
    if(q.id===199703){claim(q,neo,539,76);entrance(data,nav,q);continue}
    if(q.id===715720){claim(q,service,341,59);continue}
    if(priory[q.id]){claim(q,priory[q.id],445,68);continue}
    if(mollHouses[q.id]){claim(q,mollHouses[q.id],389,66);continue}
    if(vesslan[q.id]){claim(q,vesslan[q.id],491,66);continue}
    if(q.id===462756){claim(q,school,685,76);continue}
    if(solHouses[q.id]){claim(q,solHouses[q.id],445,61);continue}
    if(classrooms[q.id]){claim(q,classrooms[q.id],418,59);continue}
    if(widerbergHouses[q.id]){claim(q,widerbergHouses[q.id],424,61);continue}
    if(q.id===514915){claim(q,pavilion,366,56);continue}
    if(ipHouses[q.id]){claim(q,ipHouses[q.id],492,69);continue}
    if(q.id===207278){claim(q,gallery,453,61);fairground(data,nav,claim,q,add);continue}
    if(q.id===445191){claim(q,operan,586,66);operaSquare(data,nav,claim,q,add);continue}
    if(mastHouses[q.id]){claim(q,mastHouses[q.id],468,71);continue}
    if(highPasses[q.id]){claim(q,highPasses[q.id],453,85);continue}
    if(q.id===150609){claim(q,bridgeHouse,497,78);continue}
    if(prepareGalleries(q,data,nav)){claim(q,coveredStreet,466,67);continue}
    if(q.id===743785){claim(q,library,578,84);libraryTables(data,nav,claim,q);continue}
    if(q.id===334652){claim(q,restaurant,463,58);continue}
    if(clubHouses[q.id]){claim(q,clubHouses[q.id],389,63);continue}
    if(growingHouses[q.id]){claim(q,growingHouses[q.id],345,74);continue}
    if(millBuildings[q.id]){
      claim(q,millBuildings[q.id],q.id===422855?741:325,71)
      if(q.id===422855)millSupports(nav,q)
      continue
    }
    if(castleHouses[q.id]){claim(q,castleHouses[q.id],627,72);continue}
    if(q.id===443868){claim(q,postal,675,89);continue}
    if(westernBuildings[q.id]){claim(q,westernBuildings[q.id],q.id===76704?859:419,79);continue}
    if(stepsMap[q.id]){claim(q,stepsMap[q.id],481,72);continue}
    if(bagers[q.id]){claim(q,bagers[q.id],491,86);continue}
    if(northStation[q.id]){claim(q,northStation[q.id],q.h>27?791:413,82);continue}
    if(terminalCorners[q.id]){claim(q,terminalCorners[q.id],q.id===144793?269:593,78);continue}
    if(liveBuildings[q.id]){claim(q,liveBuildings[q.id],1021,93);continue}
    if(havshus[q.id]){claim(q,havshus[q.id],429,76);continue}
    if(westEnd[q.id]){claim(q,westEnd[q.id],418,74);continue}
    if(forstadRows[q.id]){claim(q,forstadRows[q.id],562,96);continue}
    if(shipyard[q.id]){claim(q,shipyard[q.id],q.id===773308?1020:526,91);continue}
    if(campus[q.id]){claim(q,campus[q.id],679,98);continue}
    if(quayBuildings[q.id]){claim(q,quayBuildings[q.id],q.id===559970?817:413,84);continue}
    if(canalRows[q.id]){claim(q,canalRows[q.id],592,101);continue}
    if(friisHouses[q.id]){claim(q,friisHouses[q.id],548,91);continue}
    if(southFronts[q.id]){claim(q,southFronts[q.id],562,109);continue}
    if(blockFaces[q.id]){claim(q,blockFaces[q.id],573,118);continue}
    if(littleHouses[q.id]){claim(q,littleHouses[q.id],472,98);continue}
    if(Object.hasOwn(townHouses,q.name)){claim(q,townHouses[q.name],692,125);continue}
    if(q.id===1178){claim(q,mall,542,102);continue}
    switch(q.name){
      case 'Hotel Scandic Triangeln':claim(q,hotel,987,185);break
      case 'Ammo Falafel':claim(q,kiosk,292,101);break
      case 'Triangelns köpcentrum':claim(q,mall,642,141);break
      case 'Sankt Petri kyrka':
      case 'Caroli kyrka':
      case 'Sankt Johannes kyrka':
        claim(q,church,1016,182)
        break
      case 'Station Triangeln':
        claim(q,station,408,104);stationObjects(q,nav,add)
        break
      case 'Turning Torso':
        basin(nav,q,data.ground.torso)
        claim(q,tower,2120,275)
        break
    }
  }
  claim({name:'Triangeln',x:124,z:1327,l:114,r:134,t:1317,d:1337},square,315,144)
  squareItems(nav,add)
  claim({name:'Stortorget',x:100,z:280,l:80,r:143,t:238,d:335},plaza,382,87)
  townObjects(nav,add)
  claim({name:'Lilla torg',x:-9,z:414,l:-39,r:17,t:377,d:447},courtyard,229,68)
  littleObjects(nav,add)
  claim({name:'Gustav Adolfs torg',x:103,z:687,l:35,r:166,t:626,d:746},walk,285,73)
  fittings(nav,add)
  claim({name:'Södergatan',x:149,z:492,l:129,r:161,t:369,d:616},promenade,284,72)
  southItems(nav,add)
  clubFurniture(data,nav,add,claim)
  parkFocalPoints(data,nav,claim,add)
  parkArt(data,nav,claim)
  markers(data,nav,claim)
  southStairs(nav,claim,add)
  southernSquare(data,nav,claim,add)
  schoolgrounds(data,nav,claim,add)
  kapellplan(data,nav,claim,add)
  johannesGrounds(data,nav,claim,add)
  mollevang(data,nav,claim,add)
  publicRooms(data,nav,claim,add)
  prioryCourt(data,nav,claim,add)
  youthGrounds(data,nav,claim,add)
  ipGround(data,nav,claim,add)
  magistrat(data,nav,claim,add)
  gardens(data,nav,add,claim)
  castleCourt(data,nav,add,claim)
  bangarden(data,nav,add,claim)
  additionalHall(claim,nav)
  terminus(data,nav,claim)
  portPlaza(data,nav,add,claim)
  lindhSquare(data,nav,add,claim)
  mission(data,nav,add,claim)
  livePlaza(data,nav,add,claim)
  stockPanels(data,nav,claim)
  tinyMuseum(data,claim)
  postSquare(data,nav,add,claim)
  canalGardens(data,nav,claim,add)
  coast(data,nav,add,claim)
  piazza(data,nav,add,claim)
  harbourCafes(data,nav,add,claim)
  harbours(data,nav,claim)
  yardFurniture(data,nav,add,claim)
  hjalmare(data,nav,add,claim)
  mastSquare(data,nav,claim,add)
  campusStreet(data,nav,claim,add)
  campusPavement(data,nav,add,claim)
  summerStreet(data,nav,add,claim)
  davidshall(data,nav,add,claim)
  southTables(data,nav,add,claim)
  const [e,s,heading]=stallPoint
  nav.block(e,s,2.073,.848,heading,1.08)
  nav.block(...from(e,s,heading,0,-.856),.519,.522,heading,1.88)
  return anchors
}

// Build the visible level directly when a city or a shared start loads.
// Earlier designs built *every* landmark in Malmö before the first frame.
// Warm a single replacement per frame while moving and keep the last
// mesh until its replacement really exists. No temporary gaps on a turn.
export function install(group,data,mats,nav,access){
  const anchors=collectSights(data,nav),pending=[]
  function draw(q,build,near){
    const g=new T.Group(),b=new Batch(mats)
    if(near&&q.ring)captureBalconies(b,q,group,g)
    if(access)access.visit(b,q,build,near)
    else build(b,q,near)
    b.finish(g,q.name+(near?' · detail':' · profile'))
    g.visible=false
    group.add(g)
    return g
  }
  function discard(g){
    g.removeFromParent()
    g.children.forEach(o=>o.geometry.dispose())
  }
  let a=Infinity,d=Infinity
  function range(x,z){
    pending.length=0
    a=x;d=z
    for(const obj of anchors){
      const {q,base,high,limit,near}=obj
      const r=q.covered?Infinity:Math.hypot(q.x-x,q.z-z)
      if(high&&r>near+176){discard(high);obj.high=null}
      if(base&&r>limit+115){discard(base);obj.base=null}
      const visible=r<limit,close=r<near+(obj.high?15:0)
      if(obj.high)obj.high.visible=visible&&(close||!obj.base)
      if(obj.base)obj.base.visible=visible&&(!close||!obj.high)
      if(visible&&(close?!obj.high:!obj.base)){
        obj.distance=r
        obj.close=close
        pending.push(obj)
      }
    }
    pending.sort((a,b)=>b.distance-a.distance)
  }
  return (x,z,dt,full)=>{
    if(full||Math.abs(x-a)+Math.abs(z-d)>=2.7)range(x,z)
    while(pending.length){
      const obj=pending.pop()
      if(obj.q.covered)continue
      const {close}=obj,mesh=draw(obj.q,obj.build,close)
      obj[close?'high':'base']=mesh
      mesh.visible=true
      const old=close?obj.base:obj.high
      if(old)old.visible=false
      if(!full)break
    }
  }
}
