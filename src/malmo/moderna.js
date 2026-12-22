// John Smedberg's turbine hall and the later perforated volume on the
// north end of the same plot. The old gateway stays beside the new doors.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,pane} from './heritage.js'
import {lathe,sphere,ridge} from './detail.js'
import {fixture,chalk} from './streetcraft.js'
import {storefront} from './retail.js'

const {PI,sin,cos,sqrt,max,min,round}=Math
const black=0x302a29,copper=0x446454,shutter=0x963831
const stone=0xdec7a6,sill=0xb3a38b,light=0xeedbc0,tile=0xf5c1a8
const clear='#00000000',orange=0xff4b17,red=0xad2813
const width=15.936,depth=12.984,annexHeight=11.721,base=3.841

function punched(f,u,w,v,near,N,edge){
  const n=round(w/1.316),h=annexHeight
  const p=w/n,rows=3,pitch=(h-base)/rows
  const back=0x9a2c14
  // A staggered pattern in world metres, with folded sides and seams
  // spaced independently of the circular perforations.
  f.panel(u,base-.137,w,h-base+.144,back,v-.023)
  for(let i=0;i<n;i++){
    const a=i*p+u
    if(near){
      for(let j=0;j<rows;j++){
        const d=base+j*pitch
        const hue=(i+2*j)%5===0?0xf35322:orange
        f.panel(a+.009,d+.009,p-.018,pitch-.019,hue,v,A.screen,[a,d,a+p,d+pitch])
      }
      f.lip(a+.013,(base+h)*.5,.018,h-base,.034,0xe14619,v-.019)
    }else f.panel(a+.013,base,p-.026,h-base,orange,v,A.screen,[a,base,a+p,h])
  }
  f.lip(u+w*.5,h+.013,w+.033,.085,.077,0xe24925,v-.044,true)
  f.lip(u+w*.5,base-.046,w+.025,.124,.735,0xce3709,v-.707,true)
  f.lip(u+w/2,.095,w,.194,.535,0x89796a,.015)
  for(let k=0;k<N;k++){
    const L=w/N,x=u+(k+.5)*L
    const door=edge&&k===N-2
    storefront(f,x,L-.012,base-.101,null,near,{stock:'counter',seed:k*11+N,
      door,back:.056,frame:0xc9330b,display:false})
    if(near&&!door){
      // Low blue seating and pendant lights behind the glazing.
      f.panel(x-L*.5+.138,.271,L-.262,.279,0x294058,.106)
      f.panel(x-L*.5+.137,.536,L-.266,.094,0x465573,.108)
      f.box(x,3.073,.023,.803,.037,black,.112)
      f.box(x,2.638,.405,.177,.084,0xe3a566,.122)
      f.panel(x-.207,2.496,.416,.068,0xffedb5,.178)
      for(let j=-1;j<2;j+=2){
        const y=x+.653*j
        f.panel(y-.359,1.005,.718,.084,sill,.149)
        f.panel(y-.049,.57,.098,.441,black,.145)
      }
    }
    if(edge&&near){
      if(door){
        f.sign(x,2.624,1.926,.519,'Entré',clear,'#ffffff',.334,'bold',27)
        f.sign(x+.689,1.113,.321,.441,'INFO','#f46728','#1e1617',.324,'bold',19)
      }else if(k===1)f.sign(x,1.584,1.862,.383,'Kafé Sisko',clear,'#ffffff',.364,'italic bold',27)
    }
  }
  if(edge){
    f.sign(u+w-.407,1.655,.467,.241,'2 – 4','#342827','#ffffff',.355,'bold',17)
    f.sign(u+9.986,4.217,8.925,.84,'Moderna Museet',clear,'#4e190e',v+.038,'italic bold',44)
  }
}
function annex(b,q,near){
  const f=front(b,q,3),north=front(b,q,0),h=annexHeight
  punched(f,0,width,.741,near,6,true)
  punched(north,north.w-depth,depth,.535,near,5,false)
  // The old roof breaks where the new steel envelope meets it.
  f.box(width*.5,h-.256,width+.068,.503,depth+.719,0x963a20,-depth*.5+.345,A.cast,4.66,true)
  f.box(width-.062,(h+base)*.5,.161,h-base,depth+.699,0xc3360c,-depth*.5+.355,A.cast,5.45)
  f.box(width*.5,(h+base)*.5,width,h-base,.19,0xc44111,-depth)
  f.lip(width-.162,1.842,.314,3.711,.297,red,.042,true)
  // The OSM quadrilateral is slightly off square. Form a folded corner
  // instead of stretching the metal grid across both sides.
  const a=f.pt(.033,.748),d=north.pt(north.w-.02,.561)
  const c=f.pt(-.555,.747)
  for(const [x,z] of [[a,c],[c,d]]){
    b.wall(x,z,base-.121,h-base+.193,orange,A.screen,[0,base,.587,h])
    b.wall(x,z,base-.153,.147,0xcf3a12)
  }
  f.lip(.106,1.981,.162,3.933,.144,red,.089)
}
function gate(f,u,near){
  const w=4.208,l=w/2,h=5.768,foot=h-l
  f.arch(u,.013,w,h,l,black,.114,-1,18)
  f.voussoirs(u,foot,l,l,.411,stone,.366,19,A.dressed)
  for(const d of [-1,1]){
    const x=u+(l+.23)*d
    f.box(x,foot*.5,.414,foot,.41,stone,.203,A.dressed,1.25)
    f.lip(x,foot,.726,.236,.524,sill,.023,true)
    f.lip(x,foot+.203,.561,.157,.487,light,.023,true)
    f.lip(x,.646,.52,1.29,.438,sill,.021,true)
  }
  f.lip(u,h+.106,.424,.787,.526,light,.044,true)
  f.lip(u,foot,w,.188,.146,copper,.126,true)
  if(near){
    f.panel(u-l,.085,w,foot-.188,0x333632,.141,A.oak,[0,0,1.839,1.426])
    for(let i=-9;i<=9;i++){
      const d=i*w/19
      f.beam(u+d,.275,u+d,foot+sqrt(l*l-d*d),.043,0x5d6359,.184)
    }
    for(let j=1;j<10;j++){
      const a=j*PI/10
      f.beam(u,foot,u+l*cos(a),foot+l*sin(a),.068,0x656354,.211)
    }
    for(const y of [.278,1.984,3.332])f.lip(u,y,w,.058,.053,copper,.209)
    f.sign(u,foot+.024,1.196,.29,'1901','#25372c','#efdbad',.317,'bold',23)
    f.lip(u,foot/2,.123,foot,.144,copper,.181)
    for(const d of [-1,1])f.line(u+d*.119,1.011,.324,u+d*.119,1.493,.324,.033,stone)
  }
}
function bay(f,u,y,w,h,near,i,closed=false){
  const k=w*.323,head=y+h-k
  f.arch(u,y-.047,w+.219,h+.175,k+.103,black,.026,-1,11)
  f.arch(u,y,w,h,k,closed?0xb54b3e:0x8eaaa3,.048,closed?A.oak:A.curtain,11,closed?[0,0,1.07,h/3.6]:pane(i,1,4,4))
  f.lip(u,y-.162,w+.466,.262,.312,sill,.014,true)
  f.voussoirs(u,head,w*.5+.024,k+.063,.303,i%2?0xa35a42:0xad5940,.168,near?13:7)
  const frame=closed?shutter:copper
  f.lip(u,head,w+.042,.134,.095,frame,.062,true)
  for(const t of [-1,1])f.lip(u+t*(w*.5-.041),head*.5+y*.5,.115,head-y,.134,frame,.058)
  if(!near)return
  for(let j=-2;j<3;j++){
    const r=j/3
    f.beam(u+r*w/2,y,u+r*w/2,head+k*sqrt(1-r*r),j===0?.103:.048,frame,.124)
  }
  for(let j=1;j<6;j++){
    const h=y+j*(head-y)/6
    f.panel(u-w*.5,h,w,j%3===0?.12:.044,frame,.135)
  }
  if(!closed)for(const d of [-1,1]){
    const x=u+d*(w*.5+.207)
    f.lip(x,(y+head)*.5,.232,head-y,.097,0x8d3c31,.051,true)
    for(const r of [.251,.749])f.lip(x,y+(head-y)*r,.278,.074,.115,0x503b30,.069)
  }
}
function brickwork(f,x,w,h,near){
  f.panel(x,0,w,.89,0x948479,.046,A.dressed,[0,0,w/3.5,.347])
  f.lip(x+w*.5,.949,w,.154,.165,sill,.034,true)
  f.lip(x+w*.5,h-.207,w+.086,.376,.278,light,.041,true)
  f.lip(x+w*.5,h+.008,w+.216,.106,.373,copper,.053,true)
  f.lip(x+w*.5,h-.847,w,.104,.181,sill,.028,true)
  if(near){
    const n=round(w/.546)
    for(let i=0;i<n;i++)f.lip(x+(i+.5)*w/n,h-.537,.192,.301,.234,0x93492e,.023)
    for(let i=1;i<round(w/10);i++){
      const u=x+w*i/round(w/10)
      f.line(u,.398,.259,u,h-.008,.275,.047,copper)
    }
  }
}
function crown(b,f,u,near,globe){
  const [x,z]=f.pt(u,-.266),n=near?12:8
  const h=10.6
  lathe(b,x,z,[[6.923,.173],[7.954,.413],[8.081,.433],[8.122,.485],
    [8.36,.588],[8.455,.699],[8.56,.669],[8.694,.598],
    [h,.58],[h+.087,.674],[h+.181,.699],[h+.267,.631],[h+.427,.606],
    [h+.814,.32],[h+1.018,.16],[h+1.048,0]],stone,A.dressed,n)
  if(near){
    for(let i=0;i<8;i++){
      const t=2*PI*i/8,r=.539
      const u=x+r*cos(t),v=z+r*sin(t)
      b.box(u,9.662,v,.293,1.339,.107,0xb79c79,PI*.5-t,A.dressed)
      b.box(u,10.368,v,.324,.123,.14,light,PI*.5-t)
      b.box(u,8.941,v,.316,.145,.168,light,PI*.5-t)
    }
  }
  b.post(x,h+.939,z,.452,.087,copper,6,.06)
  if(!globe){
    sphere(b,x,h+1.201,z,.169,.217,.169,sill,5)
    return
  }
  sphere(b,x,h+1.823,z,.542,.563,.542,0xb5c4ba,n)
  b.post(x,h+2.328,z,.499,.039,copper,5,.013)
  if(near)for(const d of [0,1,2]){
    const pt=t=>{
      const a=.582*cos(t),b=.582*sin(t)
      return [x+(d===2?0:a),h+1.823+(d===1?0:b),z+(d===0?0:d===2?a:b)]
    }
    for(let i=0;i<16;i++)b.link(pt(i*PI/8),pt((i+1)*PI/8),.048,copper,5)
  }
}
export function turbine(b,q,near){
  b.extrude(q.ring,-.041,q.h+.041,tile,A.bond,3.54)
  b.surface(q.poly,q.h+.037,0x554f4b,A.roof,4.917)
  const f=front(b,q,3),south=front(b,q,2),east=front(b,q,1)
  const hall=21.197,g=(f.w-hall)/6
  ridge(b,...f.pt(.5*(f.w+width)-.313,-13.251),f.w-width-.764,
    25.741,f.angle,q.h,q.rise,0x6d695d,0xc18971,A.roof,2.117)
  annex(b,q,near)
  brickwork(f,width,f.w-width,q.h,near)
  brickwork(south,0,south.w,q.h,near)
  brickwork(east,0,east.w,q.h,near)
  gate(f,(width+hall)/2,near)
  for(let i=0;i<6;i++)bay(f,hall+g*(i+.48),1.481,3.111,6.693,near,i,i===4)
  for(let i=0;i<5;i++){
    const u=south.w*(i+.5)/5
    bay(south,u,1.415,3.069,6.922,near,6+i,i%2===1)
  }
  for(let i=0;i<9;i++){
    const u=east.w*(i+.5)/9
    bay(east,u,1.472,2.924,6.711,false,5+i,i===5)
  }
  for(let i=0;i<7;i++){
    const u=hall+g*i-.074
    f.lip(u,5.118,.511,8.767,.129,0x944733,.027,true)
    for(const y of [2.068,6.836,8.142])f.lip(u,y,.519,.136,.206,sill,.037,true)
  }
  f.lip(f.w-.468,5.117,.823,8.74,.256,0x9a4a34,.068)
  for(let i=0;i<6;i++){
    const u=.211+(south.w-.422)*i/5
    south.lip(u,5.118,.573,8.767,.129,0x904533,.023,true)
    for(const y of [2.068,6.836,8.142])south.lip(u,y,.617,.131,.184,sill,.044,true)
  }
  crown(b,f,f.w-.372,near,true)
  crown(b,f,hall-.082,near,false)
  crown(b,south,.513,near,false)
  // Freestanding exhibition graphics on the blind brick bay.
  const u=hall+4.49*g
  f.lip(u,4.41,2.774,5.499,.118,orange,.291,true)
  for(const [i,t] of ['Moderna','Museet','Malmö'].entries())
    f.sign(u,6.378-.441*i,2.114,.424,t,clear,'#261b15',.421,'bold',27)
  if(near)for(const [i,t] of ['Utställningar','Verkstan','Butik','Kafé Sisko'].entries())
    f.sign(u,3.73-.356*i,2.12,.295,t,clear,'#291c13',.422,'bold',21)
}
const art=[652.447,482.294],a0=-.041
const r=.266,half=4.773,up=1/sqrt(3),lat=sqrt(2/3)
// An interpretation of the three axes of Pulserande koordinatsystem.
// In the tilted basis all six ends clear the ground and the three lower
// bearings fall on the same horizontal plane. The stripes spin on GPU.
function axes(draw){
  for(let i=0;i<3;i++){
    const a=2*PI*i/3+a0
    const pt=(s,t=0,d=0)=>{
      const x=d*cos(t),v=s*lat-d*up*sin(t)
      const [e,z]=from(...art,a,x,v)
      return [e,3+s*up+d*lat*sin(t),z]
    }
    draw(pt,i,a)
  }
}
function sculpture(b,near){
  axes((pt,i,a)=>{
    const pieces=near?18:8
    for(let j=0;j<pieces;j++){
      const t=j*2*PI/pieces,u=(j+1)*2*PI/pieces
      b.face(pt(-half,t,r),pt(-half,u,r),pt(half,u,r),pt(half,t,r),
        0xffffff,A.rotating,[j/pieces,1.6*i,(j+1)/pieces,1.6*i+2*half])
      b.face(pt(half),pt(half,t,r),pt(half,u,r),null,0xdedacc)
      b.face(pt(-half),pt(-half,u,r),pt(-half,t,r),null,0x394659)
    }
    const [x,,z]=pt(-half)
    b.box(x,.082,z,.619,.153,.712,0x504f49,a,A.dressed)
    if(near){
      b.link(pt(-half+.031),pt(-half+.092),r+.011,0x384862,pieces)
      b.link(pt(half-.072),pt(half-.014),r+.011,0xf5ebca,pieces)
    }
  })
}
export function billgren(data,nav,claim,q,add){
  const f=front(null,q,3),a=f.angle
  // The mapped centre of the sculpture lies between its feet.
  axes((pt,i,radians)=>{
    const [x,,z]=pt(-3.149)
    fixture(data,nav,q,x,z,radians,.64,3.426,2.03)
  })
  const place={name:'Ola Billgrens plats',x:649,z:467,l:634,r:661,t:445,d:492,get covered(){return q.covered}}
  const café=[2.19,5.195,8.197]
  for(const u of café){
    fixture(data,nav,q,...f.pt(u,4.114),a,1.923,.867,.88)
    for(const d of [-1,1])add('bench',...f.pt(u,4.114+d*.947),d<0?a+PI:a,1.923,.441,.509,{picnic:true,paint:0xe4581c})
  }
  for(const u of [1.01,8.78,17.963,24.823])add('tree',...f.pt(u,7.921),a,1.367,1.367,5.74,{corten:true,variety:1,pad:[2.892,2.91,.197,1]})
  for(const u of [13.988,15.982])add('bicycle_parking',...f.pt(u,1.571),a,.991,1.773,1.181)
  const board=f.pt(10.24,2.74)
  fixture(data,nav,q,...board,a,.799,.444,1.162)
  claim(place,(b,_,near)=>{
    sculpture(b,near)
    for(const u of café){
      const [x,z]=f.pt(u,4.114)
      b.box(x,.782,z,1.92,.1,.869,orange,a,A.cast,2.9,true)
      for(const d of [-.744,.744]){
        const [e,s]=from(x,z,a,d)
        b.box(e,.416,s,.097,.823,.855,0xe7410f,a)
        if(near)b.box(e,.074,s,.152,.073,2.312,0xcc4214,a)
      }
    }
    if(near)chalk(b,...board,a+.355,'KAFÉ SISKO')
  },204,72)
}

