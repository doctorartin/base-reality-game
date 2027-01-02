// The market was once a distant view across Bergsgatan. Its street
// furniture now shares the walkable district's contact and streaming path.
import {Batch,from} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,casement,awningDoor} from './heritage.js'
import {row} from './rows.js'
import {elevation,frustum} from './detail.js'
import {frontage,blade} from './retail.js'
import {stopFurniture} from './hallplats.js'
import {tables,sconce,streetFixture} from './streetcraft.js'
import {square as plaza,labourId} from '../creator/public-art.js'
import {labour,pedestal} from './labour.js'
import {produceTable} from '../creator/street-details.js'

const {sin,cos,PI,round,max,min,hypot}=Math
const black=0x293230,white=0xf5ebd7,stone=0xb6aba1,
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


function awning(b,{x,z,a,seed},near){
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
}
function counter(b,{x,z,a,w,seed},near){
  const f=elevation(b,from(x,z,a,-w/2),from(x,z,a,w/2))
  produceTable(b,f,w,0,seed,near)
}
function market(data,nav){
  const [x,z,a]=plaza
  const w=(u,v)=>from(x,z,a,u,v)
  const place=(kind,x,z,a,w,d,h,more={},parts)=>
    streetFixture(data,nav,{kind,x,z,a,w,d,h,far:true,regional:true,...more},parts)
  place('monument',x,z,a-PI/2,...pedestal,6.15,
    {name:'Arbetets ära',landmark:labourId,paintItem:labour,detailKey:'labour',detailRange:39,pad:[7.1,5.03,.42]})
  // Draw paving as part of the regional ground. A rectangular decal here
  // used to extend over both the carriageway and the next authored block.
  const support=[]
  for(const side of [-1,1])for(const end of [-1,1])support.push([side*2.536,end*1.895,.085,.085,2.384])
  support.push([0,0,5.226,4.157,3.251,2.113])
  // Both counters, all four legs and the free space between them are
  // physical. A driver can take out the canopy or either row of crates.
  let id=0
  for(const [v,offset,n] of [[11.66,6.21,10],[-12.992,39.77,4],[-5.143,16.897,8]]){
    for(let i=0;i<n;i++){
      const u=offset+i*5.694+max(0,i-5)*.352
      const [e,t]=w(u,v),seed=id++
      place('awning',e,t,a,5.24,4.174,3.257,{seed,paintItem:awning},support)
      // Only resolve individual fruit near that pair of market stalls.
      // Both sides of each counter share the same streaming decision.
      const detailKey='produce.'+Math.floor(seed/2)
      for(const s of [-1,1]){
        place('produce',...w(u,v+s*1.411),a+(s<0?PI:0),4.92,.949,1.17,
          {seed:seed+(s>0?1:3),paintItem:counter,detailKey,detailRange:12,pad:[5.537,1.647,.297]})
      }
    }
  }
  const points=[[541.8,1886],[549.4,1888.3],[556.3,1890.4],[563.9,1893.1],[571.2,1895.2],
    [584.2,1898.3],[590.5,1900.1],[598.41,1903.1],[606,1905.1],[615.1,1908.328],[624,1910.421],
    [530.4,1926.1],[538.4,1929.71],[547.3,1932.7],[555.4,1935.4],[564,1938.4],[572,1941.1],
    [582,1944.07],[590,1947.1],[600.2,1950.36],[609.2,1953.2],[613.3,1947.8]]
  for(const [i,[u,v]] of points.entries())
    place('tree',u,v,0,.374,.374,8.912+(i%3)*.614,{variety:1})
  for(const u of [-6.273,13.933,35.077,50.019,72.216]){
    for(const v of [-19.549,18.164])place('lamp',...w(u,v),a,.185,.185,6.23)
  }
  const stop=place('bus_stop',534.662,1893.752,-1.977,4.393,1.036,2.733,
    {L:4.393,name:'Möllevångstorget',paintItem:stopFurniture},
    [[0,-.402,4.392,.12,2.49],[0,.016,2.577,.595,.901],[-2.168,.027,.101,.997,2.49],[2.168,.027,.101,.997,2.49]])
  stop.prepare=mats=>stopFurniture(new Batch(mats),stop)
}

function enclosure(data,nav,claim){
  const perimeter=[[510.33,1866.58],[516.25,1847.86],[488.7,1840.26],[490.05,1862.03]]
  function paintItem(b,p,near){
    const [a,c]=p.ends,f=elevation(b,a,c)
    f.box(.032,.595,.063,1.191,.062,green)
    if(p.end)f.box(f.w-.032,.595,.063,1.191,.062,green)
    for(const h of [.142,1.116])b.rail(a,c,h,.036,.068,green)
    if(!near)return
    const m=round(f.w/.142)
    for(let i=0;i<m;i++)f.panel(i*f.w/m,.152,.018,.961,green)
    for(let j=0;j<4;j++)b.wall(a,c,.345+.186*j,.015,green)
    if(p.sign)f.sign(f.w-.568,.637,1.09,.336,'Hundrastgård','#276044','#eee5d7',.055,'600',23)
  }
  // Each fence panel moves independently. Keep the actual two gates
  // empty, including while the neighbour is streaming in or out.
  for(let i=0;i<4;i++){
    const g=elevation(null,perimeter[i],perimeter[(i+1)%4])
    const gaps=i===2?[[0,13.82],[15.944,g.w]]:i===3?[[0,6.628],[8.698,g.w]]:[[0,g.w]]
    for(const [l,u] of gaps){
      const n=Math.max(1,round((u-l)/2.053)),w=(u-l)/n
      for(let j=0;j<n;j++){
        const t=l+j*w,[x,z]=g.pt(t+w/2),end=j===n-1
        const p={x,z,w,d:.093,h:1.191,a:g.angle,kind:'fence',end,ends:[g.pt(t),g.pt(t+w)],
          far:true,paintItem,sign:i===2&&l===0&&end}
        if(p.sign)p.prepare=mats=>paintItem(new Batch(mats),p,true)
        streetFixture(data,nav,p)
      }
    }
  }
  claim({name:'Hundrastgård',x:501.31,z:1853.598,l:488,r:517,t:1840,d:1867},b=>{
    b.surface([perimeter],.043,0x898c57,A.lawn,3.776)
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
  market(data,nav)
}
export const mollHouses={470438:canteen,217412:beer,752232:beer}

