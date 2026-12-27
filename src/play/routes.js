import {xz} from '../malmo/places.js'
import {S} from '../stockholm/places.js'
import {creatorRoutes,makeCourse} from './creator-routes.js'

// Release manifest of measured outdoor polylines, in each city's surveyed
// coordinate system. Recheck all samples with tools/play/courses.mjs when
// street geometry changes. Runtime and Worker use the same fixed revision,
// independent of changing traffic or the order of local tile loads.
const malmo=[
  ['race','park','Kung Oscars väg',[
    [-231.4,873.2],[-330.8,892],[-391.8,904.6],[-494,931.9],[-563.2,955.1],[-617.2,971.2],[-659.2,981.1],[-685.5,985],
    [-702.1,986.3],[-728.6,986],[-755.9,982.7],[-788.1,973.8],[-813.2,963.9],[-836,952.3],[-856.6,937.9],[-877.5,918],
    [-891.2,902.1],[-905.6,878.2],[-913.4,861.3],[-921.8,833.2],[-926,798.9],[-928.9,744.7],[-935.2,699.4],
    [-941,676.6],[-952.1,657.8],[-968.2,644],[-1016.2,620.1],[-1049,605]]],
  ['race','forum','Föreningsgatan',[
    [584,1100.3],[552.8,1118.2],[528.1,1134.7],[507.2,1157.6],[493.9,1176.6],[470.2,1215.2],
    [458.9,1231.2],[442.8,1246.1],[420.1,1260.5],[382.4,1278],[364.2,1284.3],[297.2,1314.6],[257,1338]]],
  ['stunt','quay','Nordenskiöldsgatan',[[-263,-186],[-244.8,-62.4]]],
  ['stunt','post','Carlsgatan',[[708,-275.45],[580,-258.7]],true],
  ['delivery','press','Regementsgatan papers',[
    [-211.5,950.6],[-299.8,971.1],[-318.5,978.4],[-420.5,1000.4],[-476.1,1013.1],[-625,1046.1]]],
  ['delivery','market','Södra Förstadsgatan express',[
    [320.7,1590],[350.8,1655.1],[381.9,1726.1],[408.3,1788.4],[417.5,1897.6],[420.4,1960]]],
  ['parkour','harbour','Hjälmarekajen cable',[[-163.3,-68.6],[-173.8,-139.1],[-191.3,-248.2],[-207.4,-350]]],
  ['parkour','square','Stortorget swing',[[102,298],[75,283],[87,254],[118,250],[143,269],[143,300],[121,322]]],
  ['escape','fountain','Gustav Adolfs torg',[[102,716],[73,704],[81,674],[96.72,646.04],[121.66,627.46],[146,654],[142,685]]],
  ['escape','station','Triangeln sprint',[[85,1576],[101,1549],[105,1518],[109,1487],[117,1457],[125,1427],[133,1397]],true],
  ['hunt','mills','Kungsparken keepsakes',[[-385,627],[-400,654],[-430.92,642.55],[-441,613],[-425,586],[-394,590],[-363,590]]],
  ['hunt','live','Malmö Live lost notes',[[-280,92],[-258,114],[-277,139],[-269,169],[-244,188],[-269,207],[-300,211]]],
  ['contract','kite','Kite · Lilla torg',[[10,434],[-17,450],[-48,450],[-78,458],[-90,429]]],
  ['contract','moth','Moth · Turning Torso',[[-1386,-399],[-1398,-428],[-1429,-432],[-1460,-432],[-1464,-463]],true]
]
const stockholm=[
  ['race','avenue','Sibyllegatan',[
    [673,234.6],[759,159],[905.25,33.5],[929,10.75],[1026.75,-77.25],[1114.75,-152.75],[1219.25,-246.25],[1277,-295.5],[1341,-352]]],
  ['race','bridge','Stadsgårdsleden',[
    [-136,1461.3],[-100.75,1503],[-67.5,1539.25],[-43,1568.75],[-36,1577.75],[-26.5,1598.5],[-26.75,1629],
    [-24.75,1638.25],[91.5,1788],[127,1828.25],[169.75,1871],[219.3,1914.7]]],
  ['stunt','garden','Regeringsgatan',[[138,100.25],[95,213.6]]],
  ['stunt','island','Artillerigatan',[[1479.75,-306.75],[1362,-200]],true],
  ['delivery','fika','Sveavägen coffee',[
    [55,-651.75],[54.5,-745],[56.75,-846.5],[56.25,-933],[57.25,-961.25],[56.5,-1063.5],[58,-1320]]],
  ['delivery','evening','Kungsholmsgatan late mail',[
    [-1193.75,-481.5],[-1105,-405.75],[-999,-313.75],[-989,-303.5],[-896,-225.25],[-884.75,-208],[-870.25,-105.5]]],
  ['parkour','arc','Sergels torg cable',[[-124,-19],[-104,-30],[-75,-18],[-44,-18],[-40,13],[-15,32]]],
  ['parkour','park','Kungsträdgården swing',[[295,253],[287,283],[256,279],[248,249],[252,218],[256,187],[244,158]]],
  ['escape','plaza','Hötorget dash',[[-72,-273],[-103,-273],[-134,-273],[-134,-304],[-126,-334],[-95,-334],[-64,-330]]],
  ['escape','hall','Stadshuset sprint',[[-584,251],[-557,267],[-569,296],[-600,300],[-575,319],[-544,323],[-514,331]],true],
  ['hunt','crown','Lost crowns',[[43,619],[35,649],[4,645],[-27,649],[-58,649],[-89,653],[-120,653]]],
  ['hunt','station','Central station tickets',[[-381,69],[-396,98],[-426,88],[-410,115],[-432,137],[-451,162],[-482,162]]],
  ['contract','rook','Rook · Stureplan',[[550,-125],[531,-150],[553,-172],[583,-180],[610,-195]]],
  ['contract','lark','Lark · Kungsträdgården',[[242,342],[220,320],[232,288],[263,290],[290,307]],true]
]

const manifests={}
export function routes(city,area){
  if(city==='creator')return (area.play?.routes||creatorRoutes(area)).map(q=>({...q,place:area.id}))
  if(city!=='malmo'&&city!=='stockholm')return []
  const south=city==='malmo',project=south?xz:(x,z)=>[x+S,z+S]
  return manifests[city]??=(south?malmo:stockholm).map(([kind,key,name,line,hidden=false])=>
    makeCourse({kind,city,id:(south?'mma':'sto')+'.'+kind+'.'+key,name,hidden},line.map(p=>project(...p))))
}
