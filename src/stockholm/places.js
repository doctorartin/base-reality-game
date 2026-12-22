import {liftTop,landing} from './skywalk.js'

// Distinct scene coordinates keep the built-in city separate from community
// project slots. The public builder atlas still uses the original SE0 origin.
export const S=8000
export const tilt=25.8*Math.PI/180
export const inStockholm=(x,z)=>Math.abs(x-S)<2700&&Math.abs(z-S)<3200
export function lonLat(x,z){
  const u=x-S,v=z-S,c=Math.cos(tilt),s=Math.sin(tilt)
  return [18.07+(u*c+v*s-274)/56800,59.33-(-u*s+v*c-286)/111320]
}
export const stops=[
  ['SERGELS-TORG','Sergels torg',-121.45,10.05,-1.515,.058],
  ['PLATTAN','Plattan',-89,4,-1.92,-.105,-4.48],
  ['KULTURHUSET','Kulturhuset',-29,13,2.388,-.207],
  ['SOLTRAPPAN','Soltrappan',69.85,11,1.25,.148,5.76],
  ['HOTORGET','Hötorget',-54,-305,-1.68,-.125],
  ['DROTTNINGGATAN','Drottninggatan',-125.45,-41,-3.134,.015],
  ['KLARA','Klara kyrka',-220,101,.736,-.238],
  ['CENTRALSTATION','Stockholm Central',-405,50,1.515,-.09],
  ['KUNGSTRADGARDEN','Kungsträdgården',269,235,-.116,-.024],
  ['OPERAN','Kungliga Operan',45,447,-.935,-.155],
  ['RIKSDAGEN','Riksdagshuset',11,546,1.93,-.178],
  ['STADSHUSET','Stockholms stadshus',-604,277,1.78,-.196],
  ['SLOTTET','Kungliga slottet',12,606,-2.71,-.166],
  ['STORTORGET','Gamla stan · Stortorget',-61,905,1.341,-0.13],
  ['RIDDARHOLMEN','Riddarholmen',-401,727,2.467,-0.188],
  ['ODENPLAN','Odenplan',-344,-1430,1.571,-0.148],
  ['STADSBIBLIOTEKET','Stadsbiblioteket',37,-1334,1.506,-0.139],
  ['SVEAVAGEN','Sveavägen',42,-662,1.567,-0.125],
  ['STUREPLAN','Stureplan',565,-151,0.351,-0.051],
  ['NYBROPLAN','Nybroplan',587,281,-0.738,-0.113],
  ['HUMLEGARDEN','Humlegården',576,-350,-0.801,-0.041],
  ['KARLAPLAN','Karlaplan',1539,143,0.443,-0.047],
  ['NATIONALMUSEUM','Nationalmuseum',405,723,-2.035,-0.155],
  ['VASAMUSEET','Vasamuseet',1094,1021,-2.837,-0.149],
  ['KUNGSHOLMEN','Kungsholmen',-1016,10,0,-0.165],
  ['SLUSSEN','Slussen',-261,1443,-2.102,-0.151],
  ['KATARINA','Katarina kyrka',-89,1831,3.141,-0.232],
  ['MEDBORGARPLATSEN','Medborgarplatsen',-437,1984,2.092,-0.088],
  ['SLUSSBRON','Slussbron',-161,1439,-.702,-.035],
  ['KATARINAHISSEN','Katarinahissen',...landing,.04,.235,liftTop],
].map(([key,label,x,z,yaw,pitch,y=0])=>{
  const spawn=[x+S,z+S]
  return {id:'STO-'+key,city:'Stockholm',label,spawn,yaw,pitch,y,ll:lonLat(...spawn),stock:true}
})
export function nearestStop(x,z){
  const d=p=>(p.spawn[0]-x)**2+(p.spawn[1]-z)**2
  return stops.reduce((a,b)=>d(a)<d(b)?a:b)
}
export const stockholmStop=id=>stops.find(p=>p.id===id)
export const landingAt=(x,z)=>stops.find(p=>p.spawn[0]===x&&p.spawn[1]===z)
