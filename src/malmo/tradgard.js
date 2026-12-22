import {from,loops,bounds,tint,length} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,lathe,sphere} from './detail.js'
import {perennial} from './herbarium.js'
import {palm} from './expo.js'
import {leaves} from './lund.js'
import {fixture,table,chalk} from './streetcraft.js'

const {PI,abs,cos,sin,ceil,max,min,floor}=Math
const black=0x253d33,wood=0x75563a,cream=0xe6ddc9,
  clay=0x9b5742,green=0x3e5a36,plum=0xc4728b,soil=0x67513a,
  oak=0xaa9163,ash=0x706f5e,brass=0xb48e4d
const plots={
  1084451627:[0,2,1,1],
  1084451640:[3,3,3,1],
  1084451641:[1,2,3,2],
  1084451647:[1,1,2,3],
  1084451660:[3,2,2,3],
  1084451661:[2,0,1,3],
  1084451662:[2,1,2,1],
  1084451665:[0,0,2,3],
  1084451666:[2,2,2,3]
}
function bed(b,q,near){
  const {id,rows,poly,hedge}=q
  const cultivar=plots[id]||(id>1476332000?[1,0,0,2]:[0,2,1,3])
  const rich=!!plots[id]
  if(!rich){
    b.surface(poly,.006,0x765838,A.gravel,1.475)
    if(near){
      loops(poly[0],(a,d,i)=>{
        if(length(a,d)<.254)return
        b.rail(a,d,.064,.125,.089,hedge?green:wood,hedge?A.lawn:A.oak)
      })
    }
  }
  for(const [j,row] of rows.entries()){
    if(!near&&j%2)continue
    const f=elevation(b,row[0],row.at(-1)),L=f.w,i=cultivar[(id+j)%4]
    const metallic=rich&&id!==1084451661&&id!==1084451660
    const d=min(L*.79,1.166+.323*sin(.383*id+j*1.939))
    const y=metallic?.143:.035,h=rich?.614+.291*cos(id+j*5.31):.625+.25*(j%3)
    const [x,z]=f.pt(L/2)
    if(rich&&near){
      b.flat(x,.018,z,L,d,f.angle,soil,A.gravel,[.021,.18,L/2,.854])
      if(metallic){
        for(const v of [-1,1])f.box(L*.5,.094,L,.184,.068,0x795235,d*v/2,A.cast)
      }
    }
    const n=max(1,Math.floor(L/4.91))
    for(let k=0;k<n;k++){
      const W=L/n
      const t=cos(k*9.471+j*5.87+id)
      const [e,s]=f.pt(W*(.5+k),.141*t)
      perennial(b,e,s,f.angle+t*.052,W,min(1.379,d+.389),h*(1.217+.221*t),i,near,y,j*32+k)
      if(!near||k%2&&n>1)continue
      const [u,v]=f.pt(W*(k+.41),-.23)
      perennial(b,u,v,f.angle-.171,W*.664,min(1.179,d+.366),h*.735,cultivar[(k+j+2)%4],false,y,k+2)
    }
  }
}

function palmGarden(b,q,near){
  const f=elevation(b,[-671.921,555.387],[-660.71,551.985])
  for(const [u,v,h,r] of [[5,3.737,2.944,1.68],[8,7.452,2.495,1.903],[5.173,11.774,3.715,2.253],[10.078,14.355,1.903,1.368]]){
    palm(b,f,u,v,h,r,roundSeed(u,v),near)
  }
  if(near){
    for(let j=0;j<4;j++){
      const u=1.054+j*.197
      for(let k=0;k<11;k++){
        const h=2.633+.59*cos(k*.651),v=k*1.215+1.273
        f.line(u,.05,v,u+.24*cos(j+5*k),h,v+.43*sin(j+k),.028,0x9a8d52,4)
        b.panel(...panelAt(f.pt(u,v),h*.31),1.455,.683*h,f.angle+.861*j,0xd5e584,'leaf',leaves(1,k%2))
      }
    }
  }
}
function panelAt([x,z],y){return [x,y,z]}
const roundSeed=(x,z)=>Math.round(x*37+z*48)

function walkArch(b,x,z,a,near){
  const f=elevation(b,from(x,z,a,-1.34),from(x,z,a,1.34))
  for(const i of [0,2.68]){
    for(const v of [-.446,.446])f.box(i,1.21,.098,2.372,.094,wood,v,A.oak)
    f.box(i,2.428,.155,.137,1.227,wood,0,A.oak)
    for(const y of [.624,1.111,1.575,2.026])f.box(i,y,.069,.073,.903,wood,0,A.oak)
    if(near){
      const [e,s]=f.pt(i)
      for(let j=0;j<5;j++)b.panel(e,.113,s,1.633,2.817,a+j*1.111,0xb6cf89,'leaf',leaves(j%2,j%2))
      perennial(b,e,s,a,.943,.772,.898,0,true,.121)
    }
  }
  for(const x of [-.636,-.321,0,.321,.636])f.box(1.34,2.427,3.176,.176,.097,wood,x,A.oak)
  for(const v of [-.431,.431])f.line(0,2.119,v,2.68,2.119,v,.015,0x7d695b)
  for(let j=0;j<5;j++){
    const u=j*.578+.168
    const [e,s]=f.pt(u)
    b.panel(e,1.948,s,1.629,1.167,a+j*.106,0xc0c996,'leaf',leaves(j%2,j%2))
    if(near)perennial(b,e,s,a,.83,.473,.471,0,false,2.212,j)
  }
}

const dining=[
  // Seat pairs and cream parasols inside OSM 1084647001. The routes to
  // Trädgårdsbron, the growing house and the counter all stay open.
  [-629.294,573.838,.249,1],[-625.017,573.197,.242,0],[-622.671,577.155,.298,1],
  [-627.71,578.552,.316,0],[-626.413,582.393,.249,1],[-621.982,583.43,.309,0],
  [-625.487,587.134,.31,0],[-621.229,587.652,.27,1],[-615.937,579.457,.271,0],
  [-612.421,580.52,.083,1],[-607.853,579.796,-.161,0],
  [-601.94,581.488,.112,1],[-598.756,582.576,-.258,0],
  [-594.039,582.352,.089,1],[-602.173,584.146,.092,0]
]
const pots=[
  [-616.972,575.027],[-606.471,574.323],[-631.051,577.389],[-622.97,590.019],
  [-602.122,579.393],[-597.23,579.767],[-593.177,580.083],[-633.637,570.332]
]
const yard=[[-633.7,570.6],[-627.7,594.3],[-617.9,591.1],[-612.6,588.3],[-612.6,583.6],
  [-603.6,583.5],[-603.6,588.2],[-591.1,588],[-591.8,572.3],[-623.1,572.9],[-624.2,568.4]]
function gardenTables(b,q,near){
  b.surface([yard],.011,0xe7d8c0,A.gravel,3.73)
  for(const [j,[x,z,a,u]] of dining.entries()){
    table(b,x,z,a,u?cream:0,near,j%2?0x9c5f49:green,.024)
  }
  // The mapped hedge conceals an equipment bay at the rear of the cafe.
  const back=elevation(b,[-612.612,583.613],[-603.567,583.491])
  for(const v of [0,4.611]){
    back.box(4.506,.536,8.925,1.072,.433,0x647342,v,A.lawn)
    perennial(b,...back.pt(4.506,v),back.angle,8.735,.778,.897,0,near,.617)
  }
  if(!near)return
  for(let i=0;i<6;i++){
    const v=i*1.183
    const x0=-630.964+v*.204,z0=577.494+v*.959
    perennial(b,x0,z0,1.814,2.284,1.118,1.314,0,true,.034,i)
    perennial(b,x0+.073,z0,1.941,1.54,.844,1.972,0,true,.013,i+1)
  }
  for(const [j,[e,s]] of pots.entries()){
    lathe(b,e,s,[[.036,.203],[.475,.301],[.478,.344],[.603,.337],[.603,.291],[.575,.264]],clay,A.plaster,8)
    perennial(b,e,s,.423*j,.917,.635,.804,j%3,true,.522)
  }
  chalk(b,-615.376,575.273,.307,'DAGENS')
}

const arches=[[-781.237,596.394,-1.263],[-745.726,596.204,-1.263],[-641.013,565.486,-1.263]]
export function gardens(data,nav,add,claim){
  const block=(...args)=>fixture(data,nav,null,...args)
  for(const garden of data.beds){
    const [l,t,r,d]=bounds(garden.poly[0])
    const q={...garden,l,t,r,d,x:(l+r)*.5,z:(d+t)*.5,
      name:garden.name||'Rabatt '+garden.id}
    claim(q,bed,86,39)
  }
  for(const [i,[x,z,a]] of arches.entries()){
    for(const s of [-1,1])block(...from(x,z,a,1.34*s),a,.176,1.081,2.596)
    claim({name:'Spaljé '+i,x,z,l:x-2,t:z-2,r:x+2,d:z+2},(b,_,near)=>walkArch(b,x,z,a,near),177,63)
  }
  claim({name:'Bambu och palmer',x:-663,z:562,l:-672,r:-656,t:552,d:572},palmGarden,187,49)
  claim({name:'Kaféets trädgård',x:-611,z:578,l:-634,r:-590,t:567,d:594},gardenTables,177,57)
  for(const [x,z,a] of dining)block(x,z,a,2.189,.973,1.091)
  for(const [e,s] of pots)block(e,s,0,.512,.51,.725)
  block(-615.376,575.273,.307,.616,.529,1.221)
  for(const v of [583.613,588.225])block(-608.089,v,.014,8.887,.41,1.173)
  for(const [x,z,a] of [[-716.361,588.963,.317],[-742.122,592.115,.281],[-620.087,566.722,-1.282]]){
    add('bench',x,z,a,1.945,.532,.943)
  }
}
