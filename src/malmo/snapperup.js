// Joinery on the supplied three-house model. Do not replace its shell,
// roof, interior art, entrance triggers or drain interactions. The uploaded
// Kit never obtains these attached features. All points below are measured
// from wall directions in the bundled revision's original coordinate frame.
import parcel from '../shell-scope.json' with {type:'json'}
import {es} from './places.js'
import {A} from './materials.js'
import {pane} from './heritage.js'
import {elevation} from './detail.js'

const lime=0xe3dbc9,oak=0x613326,brass=0xb99458,lead=0x524f4d,metal=0xa7a698
const night=[0x99978f,0xb7bdc1,0xa7a5a4,0xb2b1ad,0x899093,0x999c9b]
function glazing(f,left,bottom,w,h,n,paint,seed=1,sash=false){
  const step=w/n
  for(let i=0;i<n;i++){
    const u=left+step*(i+.5),k=i+seed
    f.panel(u-step*.5,bottom,step,h,night[k%night.length],.036,A.curtain,pane(k,k%4,4,4))
    if(i>0)f.box(u-step*.5,bottom+h*.5,.047,h,.047,paint,.051)
  }
  for(const s of [-1,1])f.box(left+(s===-1?0:w),bottom+h*.5,.059,h+.145,.098,paint,.062)
  for(const y of [bottom,bottom+h])f.lip(left+w/2,y,w+.156,.077,.109,paint,.026,true)
  if(sash)f.panel(left,bottom+h*.635,w,.042,paint,.089)
}
function yellow(b){
  const ring=parcel.scope.footprintXZ.map(p=>es(...p))
  const f=elevation(b,ring[2],ring[3]),w=f.w
  const pine=0x254437,grey=0x847970
  // Shallow granite footstone, weather rail, bell and handle. The
  // green panels, curio windows and printed number remain visible.
  f.lip(.511,.043,.953,.096,.275,grey,-.022,true)
  f.lip(.509,.123,.768,.071,.153,0xb5a798,-.021,true)
  // Centre on the inset joinery's 128 × 256 painted brass plate.
  f.box(.771,.965,.042,.176,.039,0x83673b,-.064)
  f.box(.739,1.003,.108,.032,.066,brass,-.027)
  f.panel(.763,.918,.016,.034,0x171910,-.042)
  for(const y of [.288,1.003,1.834])f.box(.192,y,.031,.072,.036,0x313336,-.051)
  for(const [a,d,y] of [[1.17,.78,.72],[2.31,.81,.71]]){
    f.lip(a+d*.5,y-.027,d+.087,.061,.118,pine,-.014,true)
    f.lip(a+d*.5,2.035,d+.069,.042,.077,pine,-.008)
    f.panel(a+d*.5-.014,y+.062,.029,1.193,0x233d30,-.055)
    f.box(a+d*.5,y+.049,d-.089,.025,.027,0x535147,-.046)
  }
  f.panel(0,.015,.069,.094,grey,.021)
  f.panel(.972,.012,w-.972,.081,grey,.022,A.dressed,[0,0,1.044,.05])
  f.line(.031,2.469,.062,w-.031,2.469,.062,.047,lead,7)
  for(let i=0;i<5;i++){
    const x=(i+.5)*w/5
    f.line(x,2.374,0,x,2.454,.092,.014,metal,4)
  }
  const ridge=[0,1].map(i=>ring[i].map((p,j)=>(p+ring[3-i][j])/2))
  function tile(u,v,y=0){
    const chord=(p,q,j)=>p[j]+(q[j]-p[j])*u
    const at=i=>chord(ring[2],ring[3],i)*(1-v)+v*chord(ridge[1],ridge[0],i)
    return [at(0),2.49+2.34*v+y,at(1)]
  }
  for(let j=0;j<12;j++)b.link(tile(j/12,1),tile((j+1)/12,1),.072,j%2?0x754d3b:0x825c48,6)
  for(const u of [.238,.495,.751]){
    for(const s of [-.047,.047])b.link(tile(u+s,.402,.043),tile(u+s,.57,.043),.019,lead,4)
    for(const v of [.41,.57])b.link(tile(u-.047,v,.041),tile(u+.047,v,.041),.021,metal,4)
  }
}
function portal(b){
  const p=parcel.neighbors[1].footprint
  const f=elevation(b,es(...p[5]),es(...p[6])),m=f.w/768,h=10.5/1024
  for(const [top,height,left,seed] of [[176,226,[64,290,522],0],[624,178,[64,522],1]]){
    for(const a of left)glazing(f,a*m,(1024-top-height)*h,122*m,height*h,2,lime,a+seed,true)
  }
  // The arched oak doors and the pediment above the impost.
  const u=349*m,y=228*h
  for(const s of [-1,1]){
    f.box(u+s*90*m,(y+.251)*.5,19*m,y-.251,.131,lime,.084)
    f.lip(u+s*93*m,y,38*m,.089,.224,lime)
    f.beam(u,390*h,u+s*121*m,341*h,.074,lime,.14)
    for(const z of [.582,1.487]){
      f.box(u+s*34*m,z+.342,.488,.747,.063,oak,.037,A.oak)
      f.panel(u+s*34*m-.164,z+.067,.328,.519,0x884a36,.076,A.oak)
    }
  }
  f.voussoirs(u,y,83*m,84*h,.153,lime,.134,16)
  f.lip(u,.074,2.196,.139,.31,0xb4a694,.018,true)
  f.lip(u,.211,1.894,.13,.224,0x9f9083,.017,true)
  f.box(u-.106,1.299,.047,.212,.026,brass,.097)
  f.box(u-.151,1.316,.185,.032,.066,brass,.137)
  for(const top of [3,22,58])f.lip(f.w*.5,10.5-(top+6)*h,f.w,.105,.23,lime)
}
function ribbon(b){
  const p=parcel.neighbors[0].footprint
  const f=elevation(b,es(...p[3]),es(...p[4])),m=f.w/2048,h=8.7/512
  for(const y of [49,211])for(let i=0;i<4;i++)
    glazing(f,(40+i*505)*m,(512-y-94)*h,448*m,94*h,8,0x433833,i*11+y%4)
  for(let i=0;i<5;i++){
    const a=322+i*341
    glazing(f,a*m,61*h,217*m,81*h,4,0x433835,i+31)
    if(i%2===0){
      const u=(a+271.5)*m
      f.panel(u-31*m,.926,62*m,1.489,night[1],.047,A.curtain,pane(i+2,1,4,4))
      f.panel(u-31*m,.915,62*m,.053,lead,.061)
      f.box(u+.341,1.128,.041,.358,.094,metal,.1)
      f.lip(u,.046,1.204,.08,.173,lead)
    }
  }
  for(let i=0;i<22;i++)f.box((58+i*10)*m,1.346,8.7*m,2.653,.075,i%2?0x794634:0x89533c,.054,A.oak)
  for(const u of [68,255])for(const y of [.326,2.156])f.lip(u*m,y,.417,.047,.058,lead,.102)
  for(const u of [152,171])f.box(u*m,1.145,.052,.428,.121,0x635444,.125)
}
export function tinyMuseum(data,claim){
  const [x,z]=es(...parcel.spawnXZ)
  const base=data.ebbaTrim={name:'Snapperupsgatan · original',x,z,l:x-22,r:x+22,t:z-12,d:z+15,covered:true}
  claim(base,(b,q,near)=>{if(near){yellow(b);portal(b);ribbon(b)}},148,52)
}
