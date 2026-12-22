// Davidshallstorg in its interim car-free arrangement. Keep the four
// old water features and the flower kiosk. The city's future design
// for Gläntan and the new southern fountain is not the current square.
import {tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,awningDoor} from './heritage.js'
import {row,ridgeBays} from './rows.js'
import {sconce,tables} from './streetcraft.js'
import {frontage,blade} from './retail.js'
import {roof} from './facades.js'

const {min,round}=Math
const black=0x323532,grey=0x575955,green=0x244637,cream=0xece3d0,umber=0x604836,
  red=0xad3928
const bars={
  272547:[1,'1',0xd1a681,[['HATTHYLLAN',black,'milliner']]],
  611387:[1,'3',0xe2cbae,[['Rau',0x303f3c,'counter'],['LU',red,'counter']]],
  881664:[1,'5',0xe0be88,[['G O O S E',black,'counter']]],
  153126:[1,'7',0xcf9d85,[['LA BONNE VIE',green,'counter'],['OSTERIA DI LÁ',0x80362c,'counter']]],
  414989:[3,'9',0xe5ccab,[['THE HEART',black,'fashion'],['FREJA',0x9e5948,'bakery']]],
  283536:[5,'2',0xe5c589,[['MRS BROWN',0x563526,'counter']]],
  453919:[3,'4',0xd5a08a,[['',umber,'fashion']]],
  714439:[3,'6',0xc2b7a3,[['',black,'fashion']]],
  188619:[8,'8A',0xeac898,[['',0x605349,'fashion'],['LIEBLING',green,'fashion']]],
  454206:[6,'10',0xd9b7a5,[['',0x545854,'fashion'],['FAB STUDIO',black,'office']]]
}
function rgb(c){return '#'+c.toString(16).padStart(6,'0')}
function coveredBay(b,f,start,w,h,near,label,shade,stock,side){
  frontage(f,start,w,h,label,near,{step:3.383,entry:side?.218:.741,stone:0xbca77c,stock,
    frame:shade,bg:rgb(shade),fg:'#ffffeb',labelHeight:.637})
  if(!near)return
  if(stock==='counter'||stock==='bakery'){
    const n=round(w/4.142)
    for(let i=0;i<n;i++)f.awning(start+(i+.5)*w/n,h-.767,w/n-.075,1.628,.604,shade,label==='FREJA'?1:0)
  }
  if(label&&label.length<10)blade(b,f,start+.57,h-.468,.921,.553,label,rgb(shade),'#faf4e5',true)
  else sconce(b,f,start+.205,h-.883,.43,.115)
}
function town(b,q,near){
  const [i,number,wall,shops]=bars[q.id],stone=tint(cream,q.id%3===0?.85:.964)
  const sides={[i]:{n:Math.max(3,round(front(null,q,i).w/3.245))}}
  if(q.id===272547||q.id===283536)sides[0]={}
  if(q.id===414989)sides[4]={}
  if(q.id===188619){sides[6]={};sides[5]={}}
  if(q.id===454206)sides[1]={}
  row(b,q,near,{sides,stone,wall,tile:A.plaster,base:min(q.h/q.floors*1.126,4.14),
    style:q.id%3===0?1:0,trim:q.id%3?cream:green,cover:q.id%2===0?0x595b5c:0x9d6947,
    roofTile:q.id%2===0?A.roof:A.pantile,width:.549,relief:.079,cornice:false,downspouts:false,
    balcony:(k,j,n,id)=>q.id%5===1&&id===i&&n>4&&(k===2||k===n-3)&&j>=2,
    cap(b,f,H,id,near){
      if(f.w>11&&near)ridgeBays(b,f,H,round(f.w/6.62),true,grey,cream)
      const n=round(f.w/3.938)
      for(let j=0;j<n;j++){
        const u=(j+.5)*f.w/n
        f.panel(u-.344,H-.954,.683,.126,stone,.126)
        if(near){
          f.lip(u,H-.994,.822,.067,.175,stone,.014,true)
          for(const d of [-.11,.11])f.panel(u+d-.043,H-.922,.087,.116,0x786948,.153)
        }
      }
      if(near)for(const u of [.173,f.w-.173])f.line(u,.18,.176,u,H-.16,.176,.062,grey,5)
    },
    bay(b,f,w,near,id,H){
      let units=shops,nr=number
      if(id!==i){
        nr=''
        if(q.id===188619&&id===6)units=[['LIEBLING',green,'fashion'],['Café Lajvet',0x835b40,'counter'],
          ['',black,'linen'],['MA JOLIE',black,'fashion']]
        else if(q.id===414989)units=[['NGON',green,'counter']]
        else if(q.id===283536)units=[['MRS BROWN',0x563526,'counter']]
        else units=[['',black,'fashion']]
      }
      const L=units.length>1?(w-3.601)/units.length:(w-3.595)*.5
      const entry=units.length>1?.548+L:1.689
      if(units.length===1){
        coveredBay(b,f,3.126,w-3.577,H-.178,near,...units[0],true)
      }else{
        for(let k=0;k<units.length;k++){
          const start=.418+L*k+(k>0?2.798:0)
          coveredBay(b,f,start,L-.048,H-.178,near,...units[k],k%2===0)
        }
      }
      const u=units.length>1?entry+1.238:entry
      f.panel(u-1.189,.028,2.378,H-.07,0xd1bda3,.057,A.dressed,[0,0,.711,1.142])
      awningDoor(f,u,1.791,.142,2.473,null,near,umber)
      f.lip(u,H-.712,2.458,.145,.673,black,.023,true)
      if(nr)f.sign(u,2.683,.587,.279,nr,'#eae6d9','#3a3433',.212,'bold',23)
    }
  })
}

function florist(b,q,near){
  b.extrude(q.ring,-.037,q.h+.037,green,A.cast,1.886,grey)
  roof(b,q,{cover:0x485453,roofTile:A.roof},near)
  for(const i of [0,1,2,3]){
    const f=front(b,q,i),w=f.w,n=5,l=w/n
    f.lip(.5*w,q.h-.074,w+.318,.326,.426,black,.024,true)
    f.panel(0,.026,w,.73,0x988577,.029,A.dressed,[0,0,w/3,.225])
    for(let k=0;k<n;k++){
      const u=l*(k+.5)
      if((i===2||i===3)&&k===1)awningDoor(f,u,1.445,.061,2.583,null,near,0x355346)
      else{
        f.panel(u-l*.5+.084,.751,l-.163,2.102,0xf2e5cb,.077,A.reflection)
        if(near){
          f.panel(u-.025,.76,.059,2.109,green,.096)
          f.lip(u,.771,l-.071,.141,.231,stone,.057)
        }
      }
      if(near&&i!==1)f.awning(u,2.956,l-.014,1.297,.433,green,1)
    }
    if(i===2||i===3)f.sign(w*.518,3.02,4.262,.366,'B L O M M O R','#21392d','#f3eace',.081,'600',23)
  }
}
const stone=0x9c9585
export const torgBuildings={910304:florist,...Object.fromEntries(Object.keys(bars).map(id=>[id,town]))}
const settings={
  611387:[1,[2.16,4.904,11.925,14.726,17.698],[.68,6.51,19.529],black,[9.781,'RAU']],
  881664:[1,[4.982,8.361,14.711,18.066],[3.281,20.175],cream,[11.781,'GOOSE']],
  153126:[1,[2.084,5.384,11.227,14.739,18.079],[.464,6.974,19.98],0xb49675,[9.936,'VIN']],
  414989:[3,[11.383,14.024,18.208],[10.021,19.861],black,[17.021,'FREJA']],
  283536:[5,[4.933,8.417,12.549],[3.27,14.193],cream,[10.554,'MENY']],
  188619:[6,[14.711,17.443,20.123],[13.016,21.714],0x865c41,[11.89,'CAFÉ']]
}
export function localTables(data,nav,claim,q){
  const a=settings[q.id]
  if(a)tables(data,nav,claim,q,'Davidshallstorg · café',place=>place(...a,0x5d493a,1.06))
}
