// Street-side waiting shelters. GTFS stop positions in the driving lane
// are deliberately excluded. No simulated timetables or fake departures.
import {from} from '../stockholm/geometry.js'
import {elevation} from './detail.js'
import {A} from './materials.js'
const green=0x235245,white=0xe6e1d3,lime=0x91b948,black=0x263336,steel=0x909696
const {round,min,max}=Math
function post(b,f,u,name,letter,depth,short,bus='BUSS'){
  f.box(u,1.601,.132,3.185,.146,black,depth)
  f.box(u,2.048,.324,1.224,.162,green,depth)
  f.box(u,2.889,.557,.783,.18,0xedc944,depth)
  for(const s of [-1,1]){
    const face=s===1?f:elevation(b,f.pt(f.w),f.pt(0))
    const x=s===1?u:f.w-u,v=s*depth+.098
    face.sign(x,2.742,.434,.412,letter||'Buss','#f5e382','#0f202a',v,'bold',27)
    face.sign(x,2.579,.459,.157,bus,'#15574d','#fffcf0',v,'bold',19)
  }
  if(short){
    f.box(u,1.594,.486,.623,.181,white,depth)
    f.sign(u,1.717,.47,.136,name,'#174439','#f3f5ef',depth+.094,'bold',22)
    for(let i=0;i<5;i++)f.panel(u-.19,1.329+.069*i,.351,.023,steel,depth+.111)
  }
}
function info(f,u,name){
  f.box(u,1.464,.898,1.282,.126,black,-.249)
  f.panel(u-.403,.896,.803,1.157,white,-.177)
  f.sign(u,1.866,.798,.188,name,'#194938','#fffaed',-.16,'bold',22)
  f.panel(u-.378,1.792,.749,.041,lime,-.15)
  f.panel(u-.367,1.222,.337,.499,0xaccabd,-.155)
  for(let j=0;j<4;j++)f.beam(u-.36,1.234+j*.083,u-.048,1.414+j*.077,.016,j%2?white:green,-.142)
  for(let i=0;i<10;i++)f.panel(u+.023,1.231+i*.051,i%3?.31:.261,.021,i%4?steel:green,-.149)
  f.panel(u-.362,1.135,.723,.037,0x428e38,-.144)
  for(let i=0;i<3;i++)f.panel(u-.358,.955+.059*i,.644,.023,steel,-.145)
}
export function stopFurniture(b,p){
  const {x,z,a,L,name,letter}=p
  const f=elevation(b,from(x,z,a,-L*.5),from(x,z,a,L*.5))
  if(L<1){post(b,f,L*.5,name,letter,0,true,p.bus);return}
  const n=max(2,round(L/1.563)),g=L/n,c=L*.5
  const roof=2.498
  for(let i=0;i<=n;i++){
    const u=i*g
    f.box(u,roof*.5,.087,roof,.121,green,-.404,A.cast)
    f.box(u,.122,.151,.22,.173,black,-.404)
    if(i===n)continue
    for(const y of [.137,1.094,1.965])
      f.box(u+g*.5,y,g-.033,y>1?.061:.084,.066,green,-.383)
    f.panel(u+.053,.199,g-.106,2.219,0xbecccb,-.413,'glass')
    for(let j=0;j<5;j++)f.panel(u+(j+.327)*g/5,1.238,.091,.026,white,-.385)
    f.box(u+g*.5,2.359,g-.17,.073,.106,0xffefd7,-.371)
  }
  for(const s of [-1,1]){
    const u=c+s*(c-.017)
    f.box(u,1.233,.081,2.484,.117,green,.541)
    b.wall(f.pt(u,-.361),f.pt(u,.548),.149,2.33,0xc0cdbe,'glass')
    f.box(u,1.094,.077,.081,.97,green,.044)
  }
  f.lip(c,roof,L+.214,.147,1.437,green,-.51,true)
  f.box(c,roof+.119,L+.294,.14,1.639,0x435f5a,.214)
  f.box(c,roof+.175,L+.362,.063,1.654,steel,.217)
  // The slatted bench shares the same seating interaction as a public park.
  const length=min(2.544,L-1.383)
  for(const v of [-.166,0,.166])f.box(c,.477,length,.063,.151,0xa58460,v,A.oak)
  for(const s of [-1,1]){
    const x=c+s*length*.417
    f.box(x,.251,.084,.469,.404,green)
    f.box(x,.68,.074,.467,.076,green,-.22)
    f.box(x,.643,.067,.068,.456,black)
  }
  f.box(c,.85,length,.175,.064,0x9b7a56,-.224,A.oak)
  const sw=min(L-1.412,3.09)
  f.box(c,2.548,sw,.335,.164,white,.862)
  f.sign(c,2.423,sw-.047,.273,name,'#faf7f1','#16362d',.959,'bold',26)
  info(f,.586,name)
  post(b,f,L-.264,name,letter,.277,false,p.bus)
}
