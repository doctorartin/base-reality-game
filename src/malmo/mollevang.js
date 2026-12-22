// An edge street has two sides. The west side of Bergsgatan, Södra
// Skolgatan and the dog run are playable. Across the carriageway the
// market makes the real view east; it is scenery and has no spawn or pin.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,casement,awningDoor} from './heritage.js'
import {row} from './rows.js'
import {elevation,frustum} from './detail.js'
import {frontage,blade} from './retail.js'
import {stopFurniture} from './hallplats.js'
import {tree} from './lund.js'
import {tables,fixture,sconce} from './streetcraft.js'
import {studio} from './park-bronzes.js'

const {sin,cos,PI,round,max,min,hypot}=Math
const black=0x293230,white=0xf5ebd7,bronze=0x457568,copper=0x699888,stone=0xb6aba1,
  wood=0x965e3b,iron=0x535f5b,green=0x366250,red=0xb32c28,slate=0x343e42
const drinks='#264166'
function beer(b,q,near){
  const k=q.id===217412?1:6,pub=k===1
  const sides=pub?{1:{n:11}}:{6:{n:9},7:{n:4},8:{n:1},9:{n:5}}
  row(b,q,near,{sides,stone:pub?0xeed4b2:0xe9dcbd,wall:pub?0xedcfac:0xe8c491,
    tile:A.plaster,base:4.222,rise:(i,j)=>j===1?.261:0,cornice:true,style:1,
    bay:(b,f,w,near,i,h)=>{
      if(i!==k){
        if(i===8)awningDoor(f,w*.5,2.231,.043,2.781,null,near,wood)
        else frontage(f,.169,w-.338,h-.326,i===9?'Notelle Hus':null,near,{stock:'bakery',frame:slate})
        return
      }
      const l=w*(pub?.409:.576)
      if(pub){
        frontage(f,.131,l-.304,h-.401,'BISTRO SANTÉ',near,
          {stock:'counter',frame:0x49332b,step:3.26,entry:.374,bg:'#463930'})
        frontage(f,l+.37,w-l-.533,h-.322,'ÖLKAFÉET',near,
          {stock:'counter',frame:0x263230,step:3.312,entry:.439,bg:drinks,fg:'#eeeade'})
        const gap=(w-l-.285)/6
        if(near){
          for(let j=0;j<6;j++)if(j!==2)f.awning(l+.156+(j+.5)*gap,3.126,gap-.169,1.836,.452,0x346799,1)
          for(let j=0;j<4;j++)if(j!==1)f.awning(.08+(j+.5)*l/4,3.078,l/4-.222,1.54,.56,0x7d423a,1)
          blade(b,f,w-3.435,2.631,1.512,.745,'ÖL',drinks,'#f1e7c9',near)
          f.sign(l+.044,2.061,.357,.412,'43','#253d5b','#ebe9dc',.254,'600',23)
        }
      }else{
        const n=7,gap=w/n
        f.panel(.079,.026,w-.16,h-.105,0x544238,.051,A.oak,[0,0,w/4,1.67])
        for(let j=0;j<n;j++){
          const u=(j+.5)*gap
          if(j===4||j===1)awningDoor(f,u,2.445,.061,2.633,null,near,0x76513f)
          else casement(f,u,.443,3.284,2.62,near,0x8a624b,.572,.103,13+j,2)
          if(near&&j>2&&j!==4)f.awning(u,3.231,gap-.243,1.254,.463,0x433e31)
        }
        f.sign(gap*4.551,3.236,6.163,.817,'THE VEGAN BAR','#382c25','#eee5d9',.154,'bold',41)
        if(near){
          f.sign(gap*4.93,2.093,.361,.438,'45','#283c53','#f5ede1',.258,'600',23)
          blade(b,f,w-2.536,2.978,1.389,.668,'VEGAN','#2f4639','#f3efe3',near)
          for(const j of [1,3,5])sconce(b,f,(j+.064)*gap,2.683,.449)
        }
      }
    }
  })
}
function canteen(b,q,near){
  const H=q.h
  b.extrude(q.ring,.026,H-.026,0x8c5142,A.bond,3.652,slate)
  frustum(b,q.x,q.z,17.812,11.603,-.334,H,1.291,11.816,5.812,0x354448,A.roof)
  for(const i of [0,1,2,3]){
    const f=front(b,q,i),w=f.w
    f.lip(w*.5,H-.431,w,.322,.928,slate,.027,true)
    const n=round(w/3.41)
    for(let j=0;j<n;j++)f.panel(.214+j*w/n,.608,w/n-.43,2.396,0xbec5ba,.056,A.retail)
    f.sign(w*.5,2.839,4.228,.947,'Sibylla','#cb3226','#feefbf',.981,'bold',34)
    if(near){
      for(const u of [.316,w-.316])f.box(u,1.912,.284,3.824,.333,red,.765)
      f.lip(w*.5,1.036,w,.155,.557,stone,.034,true)
    }
  }
}

const plaza=[541.316,1907.844,-.33]
// Simplified verdigris silhouettes support a granite block and low skyline
// relief. The figure study is a fresh, low-poly interpretation made for
// the view at 45–100 m. No facial detail or photo mapping.
function labour(b,near){
  const [x,z,r]=plaza,a=r-PI/2
  const g=elevation(b,from(x,z,a,-4),from(x,z,a,4))
  g.box(4,.246,8.946,.443,3.74,0x938776,0,A.granite)
  g.box(4,.866,8.271,.876,3.278,0x93897e,0,A.granite,2.91)
  g.box(4,1.406,8.593,.246,3.467,stone,0,A.granite,2.533)
  const lifted=(u,y,v)=>g.at(u,y+(u-4)*.154,v)
  const stoneColor=0x877868
  const left=1.073,right=6.927,d=1.145
  const q=(u,v)=>lifted(u,4.619,v)
  const p=(u,v)=>lifted(u,3.201,v)
  for(const s of [-1,1]){
    b.face(p(left,d*s),p(right,d*s),q(right,d*s),q(left,d*s),stoneColor,A.granite,[0,0,2.92,.723])
  }
  for(const u of [left,right])b.face(p(u,d),p(u,-d),q(u,-d),q(u,d),stoneColor,A.granite)
  b.face(q(left,d),q(right,d),q(right,-d),q(left,-d),stone,A.granite)
  b.face(p(left,d),p(left,-d),p(right,-d),p(right,d),0x554539)
  for(let i=0;i<14;i++){
    const u=left+(i+.5)*(right-left)/14,top=4.574+(u-4)*.154
    const h=.236+((i*5)%9)*.053
    g.box(u,top+h/2,.371,h,.811,i%3?bronze:copper,.136)
    if(i===4||i===8)g.box(u,top+h+.225,.104,.578,.133,bronze,.09)
  }
  // Alternate a low, bent-knee pushing stance with a reaching stance.
  for(let i=0;i<6;i++){
    const s=i<3?1:-1,k=i%3,lean=k===0?-1:1
    const m=1.508+k*2.489,h=3.201+(m-4)*.154
    const [e,t]=g.pt(m,1.157*s)
    const {bone,oval}=studio(b,{x:e,z:t,a},false)
    const y=h-.198,hip=[lean*.21,1.983,.027*s],shoulder=[0,y-.311,.096*s]
    bone(hip,shoulder,.191,.262,bronze)
    oval(-.056*lean,y-.117,.14*s,.146,.177,.155,bronze)
    for(const l of [-1,1]){
      const knee=[l*.312,1.793,(s*.186+l*.086)]
      bone(hip,knee,.125,.095,bronze)
      bone(knee,[l*.499,1.529,.139*l],.099,.061,bronze)
      const elbow=[l*.357,y-.243,.26*s]
      bone(shoulder,elbow,.087,.068,bronze)
      bone(elbow,[l*.261,y+.325,.016],.073,.052,bronze)
    }
  }
}

// Light market silhouettes, always on the opposite side of the road.
function stand(b,x,z,a,seed,near){
  const tone=[red,green,0x645b47,green,red][seed%5],n=near?14:7
  const p=elevation(b,from(x,z,a,-2.62),from(x,z,a,2.62))
  for(let i=0;i<n;i++){
    const c=i%2?tone:white,u=p.w*i/n,v=p.w*(i+1)/n
    for(const s of [-1,1]){
      b.face(p.at(u,2.363,s*2.087),p.at(u,3.257,0),
        p.at(v,3.257,0),p.at(v,2.363,s*2.087),c)
      b.face(p.at(u,2.363,s*2.087),p.at(u,2.105,s*2.087),
        p.at(v,2.105,s*2.087),p.at(v,2.363,s*2.087),c)
    }
  }
  for(const u of [.084,p.w-.084]){
    b.face(p.at(u,3.248),p.at(u,2.106,-2.079),p.at(u,2.106,2.079),null,white)
    for(const v of [-1.895,1.895])p.box(u,1.183,.074,2.376,.073,iron,v)
  }
  p.box(2.62,.454,4.97,.871,1.469,0x524336,1.021,A.oak)
  p.box(2.62,.526,4.889,.984,1.309,0x625546,-1.34,A.oak)
  if(!near)return
  const colors=[0xc0922e,0x629446,0x9ab157,0xca5030,0x813722,0xd39844]
  for(let i=0;i<6;i++){
    const l=.53+i*.835
    p.box(l,.972,.798,.279,1.119,black,1.103)
    p.box(l,1.155,.763,.157,.983,colors[(i+seed)%6],1.103)
    p.panel(l-.145,.828,.344,.191,0xebd995,1.669)
  }
}
function market(b,q,near){
  const [x,z,a]=plaza
  const w=(u,v)=>from(x,z,a,u,v)
  const [X,Z]=w(35.23,.196)
  b.flat(X,.031,Z,99.12,45.12,a,0xb7af9c,A.cobble,[0,0,39.562,18])
  labour(b,near)
  // Two rows frame the view back to the monument. Leave space behind
  // the kiosk and open the ends on the long axis of the market.
  let id=0
  for(const [v,offset,n] of [[11.66,6.21,10],[-12.992,39.77,4],[-5.143,16.897,8]]){
    for(let i=0;i<n;i++){
      const u=offset+i*5.694+max(0,i-5)*.352
      stand(b,...w(u,v),a+(v>0?PI:0),id++,near)
    }
  }
  const points=[[541.8,1886],[549.4,1888.3],[556.3,1890.4],[563.9,1893.1],[571.2,1895.2],
    [584.2,1898.3],[590.5,1900.1],[598.41,1903.1],[606,1905.1],[615.1,1908.328],[624,1910.421],
    [530.4,1926.1],[538.4,1929.71],[547.3,1932.7],[555.4,1935.4],[564,1938.4],[572,1941.1],
    [582,1944.07],[590,1947.1],[600.2,1950.36],[609.2,1953.2],[613.3,1947.8]]
  for(const [i,[u,v]] of points.entries())tree(b,{x:u,z:v,h:8.912+(i%3)*.614,i:1153+i,variety:1},false)
  for(const u of [-6.273,13.933,35.077,50.019,72.216]){
    for(const v of [-19.549,18.164]){
      const [x,z]=w(u,v)
      b.post(x,0,z,5.92,.082,iron,6,.053)
      b.post(x,5.844,z,.494,.125,0xeddcbd,6,.309)
      b.post(x,6.306,z,.152,.429,black,6,.22)
    }
  }
  stopFurniture(b,{x:534.662,z:1893.752,L:4.393,a:-1.977,name:'Möllevångstorget'})
}

function enclosure(data,nav,claim){
  const perimeter=[[510.33,1866.58],[516.25,1847.86],[488.7,1840.26],[490.05,1862.03]]
  const rails=[]
  for(let i=0;i<4;i++){
    const a=perimeter[i],c=perimeter[(i+1)%4]
    const g=elevation(null,a,c)
    const gaps=i===2?[[0,13.82],[15.944,g.w]]:i===3?[[0,6.628],[8.698,g.w]]:[[0,g.w]]
    for(const [l,u] of gaps){
      const midpoint=g.pt((l+u)/2)
      fixture(data,nav,null,...midpoint,g.angle,u-l,.093,1.148)
      rails.push([g.pt(l),g.pt(u)])
    }
  }
  claim({name:'Hundrastgård',x:501.31,z:1853.598,l:488,r:517,t:1840,d:1867},(b,q,near)=>{
    b.surface([perimeter],.043,0x898c57,A.lawn,3.776)
    for(const [a,c] of rails){
      const f=elevation(b,a,c),n=round(f.w/2.053)
      for(let j=0;j<=n;j++)f.box(j*f.w/n,.595,.063,1.191,.062,green)
      for(const h of [.142,1.116])b.rail(a,c,h,.036,.068,green)
      if(!near)continue
      const m=round(f.w/.142)
      for(let i=0;i<m;i++)f.panel(i*f.w/m,.152,.018,.961,green)
      for(let j=0;j<4;j++)b.wall(a,c,.345+.186*j,.015,green)
    }
    const first=elevation(b,...rails[2])
    first.sign(first.w-.568,.637,1.09,.336,'Hundrastgård','#276044','#eee5d7',.055,'600',23)
  },176,43)
}

export function mollevang(data,nav,claim,add){
  const pub=data.houses.find(q=>q.id===217412),vegan=data.houses.find(q=>q.id===752232)
  tables(data,nav,claim,pub,'Ölkaféet',cafe=>{
    cafe(1,[2.372,5.221,9.457],[.923,13.137],0,null,0x785337,1.102)
    cafe(1,[16.812,19.713,21.948,28.391,31.552,34.354],[15.498,35.764],0,[24.16,'ÖL'],0x477aaa,1.133)
  })
  tables(data,nav,claim,vegan,'Södra Skolgatan 45',cafe=>
    cafe(6,[3.113,5.492,8.059,13.882,16.413],[1.098,18.381],0,[10.611,'VEGAN'],0x768153,1.133))
  add('bus_stop',507.806,1874.316,1.176,3.558,.966,2.733,
    {name:'Möllevångstorget',L:3.558,pad:[4.553,2.245,.34]})
  for(const [x,z] of [[492.89,1823.23],[505.47,1821.55],[513.53,1832.97],[496.85,1836.46],
    [502.139,1848.166],[492.96,1845.703],[504.838,1860.812],[496.722,1877.231]]){
    add('tree',x,z,.018,.321,.321,7.372+x%3)
  }
  for(let i=0;i<5;i++){
    add('bicycle_parking',487.193+i*.181,1821.193+i*2.224,1.527,1.713,1.577,1.263)
    add('bench',490.488+6.224*i,1812.419+i*1.72,-.311,1.983,.516,.952)
  }
  enclosure(data,nav,claim)
  claim({name:'Möllevångstorget',x:572.5,z:1918,l:524,r:625,t:1885,d:1958},market,409,62)
}
export const mollHouses={470438:canteen,217412:beer,752232:beer}

