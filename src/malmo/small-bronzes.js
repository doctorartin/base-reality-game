// Four pedestrian-scale markers on Södra Förstadsgatan, at the library
// and in Pilstorpsparken. Locations are mapped; the casts and engravings
// use new, simplified forms.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation} from './detail.js'
import {fixture} from './streetcraft.js'
import {studio} from './park-bronzes.js'

const {sin,cos,PI}=Math,tau=PI*2
const bronze=0x543d2f,oxide=0x394136,black=0x302a27,gold=0x9b7752,
  stone=0x958578,grey=0x8e8f8b,steel=0x6a6863,rock=0x545353,eye=0x211c1a

function finger(b,q,near){
  const {x,z,a}=q
  const p=(u,y,v)=>{const [e,s]=from(x,z,a,u,v);return [e,y,s]}
  const ring=(y,w,d,k)=>[p(-w,y,-d),p(w+k,y,-d),p(w+k,y,d),p(-w,y,d)]
  const cuts=[[0,.536,.403,.043],[.391,.536,.403,.043],[.432,.522,.39,0]]
  for(let j=0;j<20;j++){
    const y=.433+j*.319,w=.522-.0141*j,d=.387-.0091*j
    cuts.push([y+.218,w,d,0],[y+.253,w,d,-.123],[y+.279,w,d,-.123],[y+.317,w,d,0])
  }
  cuts.push([6.915,.227,.211,0],[7.014,.06,.174,-.013])
  let last=ring(...cuts[0])
  for(const [j,row] of cuts.entries()){
    if(!j||!near&&j%16!==0&&j!==cuts.length-1)continue
    const next=ring(...row)
    for(let k=0;k<4;k++){
      const n=(k+1)%4,v=last[k][1]
      b.face(last[n],last[k],next[k],next[n],tint(0xbea995,.942+.052*cos(j*37)),
        A.granite,[0,v/1.53,.673,row[0]/1.53],k===1?.71:.92)
    }
    last=next
  }
  b.face(...last.slice().reverse(),stone)
  if(!near)return
  // Sun-shaped relief on the lower face.
  for(const side of [-1,1]){
    const f=elevation(b,from(x,z,a,-.46*side),from(x,z,a,.46*side))
    const pt=(r,j,v)=>f.at(.411+r*cos(tau*j/24),1.146+r*sin(tau*j/24),v)
    for(let j=0;j<24;j++){
      b.face(pt(0,j,.402),pt(.136,j,.39),pt(.136,j+1,.39),null,0xd3be9c)
      b.link(pt(.147,j,.389),pt(.147,j+1,.389),.009,rock,4)
      if(j%2)continue
      b.face(pt(.172,j-.86,.382),pt(j%4?.256:.309,j,.384),pt(.172,j+.86,.382),null,0x645344)
    }
  }
}

function hare(b,q,near){
  const {pt,bone,oval,panel}=studio(b,q,near,.008)
  oval(0,.29,-.048,.204,.279,.191,bronze)
  oval(0,.498,.009,.157,.249,.15,bronze)
  oval(0,.731,.108,.132,.179,.159,bronze)
  bone([0,.742,.143],[0,.673,.326],.124,.043,bronze)
  oval(0,.683,.323,.044,.023,.032,black)
  oval(0,.127,-.256,.079,.084,.085,bronze)
  for(const s of [-1,1]){
    oval(s*.143,.194,-.042,.115,.185,.167,bronze)
    bone([s*.102,.506,.053],[s*.078,.086,.238],.064,.037,bronze)
    oval(s*.153,.056,.127,.067,.053,.131,bronze)
    oval(s*.081,.05,.269,.047,.048,.095,gold)
    bone([s*.061,.828,.056],[s*.092,.997,-.033],.044,.067,bronze)
    bone([s*.092,.997,-.033],[s*.148,1.284,-.159],.067,.011,bronze)
    if(near){
      oval(s*.116,.763,.189,.014,.026,.023,eye)
      panel([s*.105,1.012,.034],[s*.059,.889,.078],
        [s*.066,.982,.021],[s*.138,1.226,-.093],black)
      bone([s*.123,.752,.145],[s*.118,.813,.229],.016,.005,0x805733)
    }
  }
  const [x,,z]=pt(0,0,.808)
  for(let i=0;i<4;i++){
    const [u,v]=from(x,z,q.a,0,.141*i)
    b.box(u,.051*(i+1),v,.529,.102*(i+1),.141,i%2?oxide:0x545346,q.a)
  }
}

function boar(b,q,near){
  const {x,z,a}=q
  b.box(x,.349,z,1.602,.738,.86,0x927168,a,A.granite,1.83)
  b.box(x,.769,z,1.544,.103,.771,0x383a36,a,A.dressed,1.48)
  const {bone,oval,panel}=studio(b,q,near,.827)
  const hide=0x433d37
  bone([.508,.437,0],[-.045,.65,0],.246,.367,hide)
  oval(.338,.387,0,.323,.32,.282,hide)
  oval(-.043,.555,0,.362,.396,.303,hide)
  bone([-.118,.687,0],[-.596,.449,0],.288,.199,hide)
  bone([-.545,.489,0],[-.832,.33,0],.188,.088,hide)
  oval(-.839,.325,0,.058,.094,.092,0x5c4e3e)
  for(const s of [-1,1]){
    oval(.339,.26,s*.179,.23,.238,.149,hide)
    bone([.427,.197,s*.191],[.201,.066,s*.216],.126,.057,hide)
    oval(.188,.039,s*.201,.085,.043,.061,black)
    bone([-.199,.666,s*.191],[-.106,.324,s*.239],.153,.086,hide)
    bone([-.106,.325,s*.235],[-.273,.093,s*.235],.085,.06,hide)
    bone([-.273,.083,s*.235],[-.39,.043,s*.236],.064,.04,black)
    const p=[-.447,.666,.119*s],u=[-.733,.793,.226*s],
      t=[-.311,.761,.168*s],m=[-.46,.618,.229*s]
    panel(p,u,t,null,hide)
    panel(m,u,t,null,oxide)
    panel(m,p,u,null,black)
    if(!near)continue
    bone([-.757,.332,.123*s],[-.792,.427,.155*s],.023,.008,gold)
    oval(-.556,.561,.182*s,.028,.022,.017,eye)
    bone([-.498,.651,.204*s],[-.601,.566,.197*s],.034,.009,steel)
    oval(-.884,.342,.05*s,.016,.028,.014,eye)
  }
  if(near)for(let j=0;j<20;j++){
    const u=j/20,y=1-.168*u-.119*u*u,x=-.32+.633*u
    panel([x,y-.122,0],[x-.048,y+.047*sin(21*j),.052*cos(j*73)],[x+.168,y-.082,0],null,j%2?hide:black)
  }
}

function film(b,q,near){
  const {x,z,a}=q
  const f=elevation(b,from(x,z,a,-.817),from(x,z,a,.817))
  const slab=0x353943
  f.box(.817,.067,1.739,.221,.571,steel,0,A.granite,2.1)
  f.box(.817,.663,1.589,1.103,.337,slab,0,A.granite,1.72)
  const point=(j,k)=>f.at(.023+1.588*j,1.214+.151*sin(j*PI),k*.1685)
  for(let j=0;j<12;j++){
    const u=j/12,v=(j+1)/12
    b.face(point(u,1),point(v,1),point(v,-1),point(u,-1),rock)
    for(const s of [1,-1])b.face(f.at(.817,1.214,.1685*s),point(u,s),point(v,s),null,slab)
  }
  if(!near)return
  f.sign(.817,1.041,1.181,.158,'FILMEN   100 ÅR','#00000000','#ded8bd',.175,'',30)
  f.sign(.817,.831,1.298,.062,'SVERIGES FÖRSTA FILMVISNING','#00000000','#cec9ac',.175,'',24)
  f.sign(.817,.717,.834,.061,'MALMÖ   28 JUNI 1896','#00000000','#cbbda3',.175,'',24)
  for(let j=0;j<16;j++)for(const y of [.343,.543])f.box(.163+j*.0869,y,.043,.047,.009,0xab9e83,.169)
}

export function markers(data,nav,claim){
  for(const [name,build,x,z,a,w,d,h] of [
    ['Solens finger',finger,135.09,1148.14,.033,1.084,.841,7],
    ['Hartrappan',hare,150,1272.38,-1.384,.531,.636,1.13],
    ['Vildsvinet',boar,-288.94,928.43,-.231,1.602,.86,1.81],
    ['Filmen 100 år',film,-279.52,1260.31,1.377,1.698,.484,1.21]
  ]){
    fixture(data,nav,null,x,z,a,w,d,h)
    if(build===hare)fixture(data,nav,null,...from(x,z,a,0,1.016),a,.53,.56,.409)
    claim({name,x,z,a,l:x-2,r:x+2,t:z-2,d:z+2},build,build===finger?221:91,41)
  }
}
