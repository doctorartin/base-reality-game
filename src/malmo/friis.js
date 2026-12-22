// From Norra Skolgatan to Bergsgatan the broad pedestrian line gives way
// to the ordinary street and its parallel footways. Keep the two separate.
// Shops and party walls use the same polygon IDs as navigation.
import {from} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation} from './detail.js'
import {front,casement,awningDoor} from './heritage.js'
import {row,ridgeBays} from './rows.js'
import {sconce,tables,fixture,blooms} from './streetcraft.js'
import {frontage,storefront,blade} from './retail.js'
import {streetDoor} from './addresses.js'

const {PI,min}=Math
const black=0x20272a,wood=0x907453,crimson=0x964637,cream=0xeeddb7,
  ash=0xb6aaa0,porcelain=0xe3e0cf,night=0x32353a,ox=0x486658
const oak={trim:ash,rock:0x9e8e78}
const white='#fbf6ed',blackboard='#252e2f'
function iceCream(b,q,near){
  // Friisgatan 22–24. The short third face is the clipped corner of
  // Bergsgatan 27. ICE has outdoor tables on the Friisgatan side.
  row(b,q,near,{
    sides:{6:{n:9},5:{n:1},4:{n:10}},levels:6,base:3.802,H:20.435,
    tile:A.bond,wall:0xf8e4d7,trim:0xc2a191,stone:0xc4a394,
    cornice:false,style:1,width:.581,cover:0x494941,
    balcony:(k,j,n,i)=>j<5&&(i===6?k===1||k===6:i===4&&(k===2||k===7)),
    bay(b,f,w,near,i,h){
      const curb=0x56675a
      if(i===6){
        const split=w*.509
        frontage(f,.112,split-.193,h-.124,'Öppna Hjärtat',near,
          {stock:'fashion',frame:curb,stone:curb,bg:'#faf0e4',fg:'#724570',entry:.62})
        streetDoor(f,split+1.262,.042,1.462,2.591,oak,'24',false,8)
        f.lip(split+1.239,2.878,2.196,.109,.715,curb,.049,true)
        frontage(f,split+2.464,w-split-2.615,h-.119,'ICE',near,
          {stock:'counter',entry:.725,bg:'#27303b',fg:'#ecf5f7',awning:0x2d3034})
        if(near){
          f.sign(1.591,h-.785,2.18,.651,'SECOND HAND','#faf0e4','#4d6985',.393)
          for(const k of [.01,.239,.497])f.box(split*k*2+.188,1.688,.264,3.396,.498,curb,.109,A.dressed,1.66)
          blade(b,f,w-.899,2.857,.827,.667,'ICE',blackboard,white,true)
          sconce(b,f,split+1.24,3.16,.338,.123)
        }
      }else if(i===5)storefront(f,w/2,w-.174,3.538,null,near,{door:true})
      else{
        frontage(f,.118,9.748,3.51,'Donau bageriet',near,{stock:'bakery',frame:ox,bg:'#d7dbca',fg:'#6d4032'})
        for(let j=0;j<6;j++){
          const u=10+(w-10)*(j+.5)/6
          if(j===1)streetDoor(f,u,.02,1.776,2.754,oak,'27',false,9)
          else casement(f,u,.952,1.834,1.998,near,cream,.076,.073,1+j,1)
        }
      }
    },
    accent(b,f,k,j,n,i,u,gap,y,dy,near){
      if(near&&j>1)f.panel(u-gap*.344,y+dy*.901,gap*.688,.101,0xd79378,.074,A.lintel)
    }
  })
}
function casual(b,q,near){
  const bakery=q.id===711675
  row(b,q,near,{
    sides:{3:{n:bakery?14:7}},base:3.975,stone:porcelain,tile:bakery?A.bond:A.plaster,
    trim:bakery?0xdfd5c6:0xd9cbb6,wall:bakery?0xf9ead5:0xddc395,width:.558,
    cornice:!bakery,cover:night,relief:bakery?0:.137,
    balcony:(k,j,n,i)=>j<5&&(bakery?k===2||k===7||k===11:k===2||k===4),
    accent(b,f,k,j,n,i,u,gap,y,dy){
      if(bakery&&(k===2||k===7||k===11))f.panel(u-gap*.459,y,gap*.918,dy,porcelain,.027,A.plaster)
      if(!bakery&&k%3===0)f.panel(u-gap*.497,y,.212,dy,cream,.058,A.dressed)
    },
    bay(b,f,w,near,i,h){
      const gap=w/(bakery?14:7)
      for(let j=0;j<(bakery?14:7);j++){
        const u=(j+.5)*gap
        if(bakery&&j>=6&&j<=9)continue
        if(j===2||bakery&&j===5){
          streetDoor(f,u,.016,1.523,2.813,oak,bakery?(j===2?'18':'20A'):'',true,j+3)
          if(near)sconce(b,f,u,3.229,.351,.127)
        }else casement(f,u,.953,1.738,2.197,near,cream,bakery?.022:.311,.082,j+3)
      }
      if(!bakery)return
      const l=6*gap
      frontage(f,l+.084,4*gap-.171,h-.224,'CASUAL BAKERY',near,
        {stock:'bakery',entry:.378,stone:wood,step:3.156,frame:0x5b4639,bg:'#d6c6a9',fg:'#332421'})
      if(!near)return
      blade(b,f,l+.226,2.751,1.077,.62,'CASUAL','#e4dac7','#352c27',true)
      for(const j of [0,2,3]){
        const u=l+gap*(j+.5)
        f.line(u,3.055,.365,u,2.451,.365,.013,black,4)
        const [x,z]=f.pt(u,.365)
        b.post(x,2.355,z,.169,.217,0x346848,7,.051)
        b.post(x,2.278,z,.114,.066,0xffe6c6,6)
      }
    }
  })
}
function mazetti(b,q,near){
  // Friisgatan 13. Truncated corner, deep red upper storey and black
  // plinth. The line of dormers is separate from the hipped sheet roof.
  row(b,q,near,{
    sides:{0:{n:1},1:{n:9},7:{n:8}},levels:2,H:7.8,base:3.939,
    wall:0xf0dda8,stone:cream,trim:cream,cover:night,tile:A.plaster,apron:black,cornice:false,
    width:.548,rise:.096,style:1,
    bay(b,f,w,near,i){
      const n=i===1?9:i===7?8:1,gap=w/n
      for(let j=0;j<n;j++){
        const u=gap*(j+.5)
        if((i===1&&(j===2||j===5))||(i===7&&j===3)||i===0){
          streetDoor(f,u,.022,min(1.721,w*.547),2.884,{trim:crimson,rock:ash},i===1&&j===5?'13':'',false,j)
          if(near)sconce(b,f,u,3.14)
        }else{
          casement(f,u,.872,gap*.63,2.325,near,0x78483e,.197,.075,j+1,1)
          if(near)f.lip(u,.745,gap*.721,.127,.208,night)
        }
      }
      f.panel(0,4.118,w,3.384,crimson,.031,A.plaster,[0,0,w/4.5,1.09])
      f.panel(0,7.21,w,.301,0x522d27,.041)
    },
    cap(b,f,h,i,near){
      if(i!==0)ridgeBays(b,f,h,i===1?5:4,near,night,ash)
    }
  })
}
function hotel(b,q,near){
  // The More Hotel occupies the former factory off Norra Skolgatan.
  const west=front(b,q,6)
  row(b,q,near,{
    sides:{5:{n:1},6:{n:7},4:{n:14}},H:16.314,levels:4,
    base:4.513,wall:0xe9c389,stone:crimson,trim:0xac5543,
    width:.66,tile:A.lintel,rise:.353,style:1,relief:.122,
    bay(b,f,w,near,i){
      const n=i===4?14:i===5?1:7
      for(let j=0;j<n;j++){
        if(j===3&&i===6)continue
        casement(f,w*(j+.5)/n,.819,2.183,2.913,near,crimson,.442,.075,j+2,1)
      }
    }
  })
  const x=west.w*.5
  west.arch(x,.008,3.418,3.933,.722,night,.124)
  west.voussoirs(x,3.224,1.705,.698,.312,crimson,.187,18,A.lintel)
  awningDoor(west,x,2.687,.022,2.786,null,near,black)
  west.sign(x,4.469,6.54,.689,'the more hotel','#39302b',white,.282,'bold',41)
  for(const s of [-1,1]){
    const u=x+s*3.052
    west.line(u,4.359,.142,u,5.477,1.993,.038,black)
    const p=(a,y)=>west.at(u,y,a)
    b.face(p(.577,4.623),p(1.968,5.463),p(1.968,3.596),p(.577,2.77),night)
    if(near)sconce(b,west,x+s*1.65,2.499)
  }
}
function friisFourteen(b,q,near){
  row(b,q,near,{
    sides:{5:{n:11},6:{n:4},7:{n:10}},base:4.482,
    H:15.129,wall:0xffe4ca,stone:cream,trim:0xe3c7ac,
    tile:A.bond,relief:.12,rise:(k,j)=>j===1?.277:.116,
    bay(b,f,w,near,i){
      const options={stone:0xccc6b4,bg:'#242424',fg:white,stock:'counter',awning:0x303036}
      if(i===7){
        frontage(f,.11,6.732,4.021,'FRIIS 14',near,{...options,step:2.683})
        frontage(f,6.942,6.442,4.021,'KÖLD',near,{...options,step:2.43,bg:'#296b72'})
        if(near)blade(b,f,12.79,3.463,.77,.744,'KÖLD','#296b72',white,true)
        for(let j=0;j<6;j++){
          if(j===2)streetDoor(f,15.123+3.377*j,.025,1.71,3.151,oak,'14A',true,1)
          else casement(f,15.123+3.377*j,.876,2.012,2.722,near,cream,.487,.061,j+5)
        }
      }else if(i===6){
        const u=w*.665
        f.arch(u,.013,3.195,3.81,1.092,night,.089)
        f.voussoirs(u,2.751,1.576,1.094,.399,ash,.174,19,A.dressed)
        for(const z of [-1,1])f.box(u+z*1.751,1.451,.373,2.852,.274,ash,.212,A.dressed)
        awningDoor(f,u,2.611,.069,2.683,null,near,wood)
        f.sign(u,3.811,3.672,.37,'HERMANSHUS 1930','#d3c8b7','#454039',.302,'bold',32)
        for(let j=0;j<2;j++)casement(f,1.551+3.05*j,.741,2.025,2.972,near,cream,.345,.051,j)
      }else{
        frontage(f,.126,10.17,4.008,'Fardin Cykel service',near,{step:3.6,stock:'tech',bg:'#563c33'})
        for(let i=0;i<8;i++)casement(f,11.967+i*3.49,.913,2.136,2.784,near,cream,.276,.063,i+2)
      }
    }
  })
}
export const friisHouses={
  692976:iceCream,711675:casual,269786:casual,619982:mazetti,345243:hotel,367589:friisFourteen
}

// Keep an unobstructed central ribbon for walkers on the summer street.
// The tables face the shop fronts. Corten tubs and timber seating run
// along the street. None of the summer furniture crosses Bergsgatan.
export function summerStreet(data,nav,add,claim){
  const sections=[...data.houses].filter(q=>[692976,711675,367589,738195,174189,423478,487188,79521].includes(q.id))
  const tubs=[0xeb9561,0xd9909c,0xeca762,0xa85148]
  for(const q of sections)tables(data,nav,claim,q,'Friisgatan',terrace=>{
    const {id}=q
    if(id===692976)terrace(6,[18.18,20.78,23.39],[16.52,25.17],0,null,0x344c48,1.082)
    if(id===711675)terrace(3,[20.282,26.862,29.609],[18.602,31.261],0,[23.751,'KAFFE'],0x715741)
    if(id===367589)terrace(7,[1.912,4.846,9.189],[.319,12.493],0,[6.892,'FRIIS 14'])
    if(id===738195)terrace(3,[11.168,13.787,16.523,19.255],[9.48,20.942],0xe8e3cc,[7.216,'CAFÉ'])
    if(id===174189)terrace(8,[1.931,4.858,12.404,15.203],[.286,6.496,16.784],0xb3a99b,[9.608,'PIVO'],0xb26041,1.779)
    if(id===423478)terrace(6,[9.743,12.367,15.042],[8.143,16.639],0xf1d9b6,null,0xb6753a)
    if(id===487188)terrace(0,[6.499,9.229,12.006,18.469,21.296],[4.859,13.628,23.007],0xd4bea8,[15.882,'MAVINO'],0x8e372d)
    if(id===79521)terrace(6,[3.12,6,12.786,15.504],[1.417,7.739,17.114],0xe9dac3,[10.389,'CIAO'])
  })
  const route=[
    [326.2,1567.25,353.503,1554.6,[5,16,24]],
    [354.61,1554.49,378.432,1551.88,[6,13,22]],
    [380.31,1552.051,454.826,1562.147,[4,13,21,31,42,49,60,67]]
  ]
  const furnishing=[]
  for(const [x,z,u,v,chain] of route){
    const a=Math.atan2(z-v,u-x)
    for(const [j,k] of chain.entries()){
      const s=j%2===0?1:-1
      const [e,t]=from(x,z,a,k,s*3.79)
      const angle=a+(s===1?PI:0)
      add('bench',e,t,angle,1.94,.546,.966)
      add('tree',...from(x,z,a,k+3.1,-s*4.174),angle,.321,.329,5.491+j%3)
      if(j%2)add('bicycle_parking',...from(x,z,a,k+1.31,-s*4.684),a,1.61,1.583,1.197)
      const [m,n]=from(x,z,a,k+2.35,s*3.782)
      if(nav.test(m,n,1.677,.02,1.272))continue
      fixture(data,nav,null,m,n,a,2.172,.676,.801)
      furnishing.push([m,n,a,j])
    }
  }
  claim({name:'Friisgatan · blomster',l:323,r:456,t:1543,d:1573,x:389,z:1557},(b,_,near)=>{
    for(const [x,z,a,i] of furnishing){
      if(near)blooms(b,x,z,a,2.131,0,tubs[i%4],0x9b5638)
      else b.box(x,.359,z,2.13,.73,.695,0x846045,a)
    }
  },151,58)
  const F=edgeOf(sections.find(q=>q.id===692976),6)
  add('lamp',...F.pt(15.279,2.488),F.angle,.19,.19,4.537,{old:true})
  add('waste_basket',...F.pt(14.554,2.478),F.angle,.431,.461,.914)
  add('tree',...F.pt(2.545,2.013),F.angle,.348,.344,5.836)
  add('bicycle_parking',...F.pt(5.124,2.095),F.angle,1.528,1.535,1.064)
  add('lamp',...F.pt(16.121,13.235),F.angle+PI,.19,.19,5.04)
  add('tree',...F.pt(12.241,13.368),F.angle+PI,.346,.349,6.453)
  add('bicycle_parking',...F.pt(16.028,14.45),F.angle+PI,1.594,1.663,1.156)
  add('tree',...F.pt(-9.356,13.44),F.angle+PI,.368,.366,6.883)
}
const edgeOf=(q,k)=>elevation(null,q.ring[(k+1)%q.ring.length],q.ring[k])

