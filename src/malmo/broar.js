// Exposed edges of the mapped decks, then the three moving / industrial
// harbour bridges. These are the closed, street-level configurations.
// Pivoting or lifting a bridge under a player would sever the walk.
import {from,tint,length} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,lathe} from './detail.js'

const {PI,abs,cos,sin,atan2,hypot,min,max,round,ceil}=Math
const black=0x304040,iron=0x43504f,green=0x679885,shade=0x3c725f,
  red=0xb53321,verm=0xc3432c,cream=0xe6e6db,metal=0xa9b8b8,oak=0x9b8064
// a->c always follows the centreline. The Scherzer truss stands between
// the cycle track and the motor lanes. The stays land alongside the kerb.
const bridges=[
  {name:'Malmöhusbron',a:[-778.919,384.599],c:[-766.508,420.879],d:3.021,build:castleBridge},
  {name:'Klaffbron',a:[-342.92,-418.16],c:[-311.53,-408.57],d:8.245,build:klaff},
  {name:'Universitetsbron',a:[-205.175,-377.623],c:[-126.97,-388.112],d:8.982,build:swing},
  {name:'Beijers bro',a:[-399.06,-257.005],c:[-363.335,-248.668],d:4.89,build:truss}
]

function rail(b,f,near,c,ped=false,v=0,wood=false){
  const n=ceil(f.w/(near?1.667:4.188)),h=ped?1.282:1.101,g=f.w/n
  f.lip(f.w*.5,h,f.w,.083,.176,wood?oak:c,v-.088,true)
  if(near){
    for(const y of [.242,.797]){
      f.panel(0,y,f.w,.054,c,v-.031)
      f.panel(0,y,f.w,.054,c,v+.031)
    }
    for(let i=0;i<n;i++){
      const left=i*g
      if(ped){
        for(let j=1;j<=6;j++)f.panel(left+g*j/7-.019,.174,.038,h-.175,c,v)
      }else{
        f.beam(left,.269,left+g,.837,.045,c,v)
        f.beam(left,.837,left+g,.269,.045,c,v)
      }
    }
  }
  for(let i=0;i<=n;i++)f.box(g*i,h*.5,.087,h+.047,.098,c,v)
}

function liftGate(b,f,u,v,near){
  f.box(u,.599,.486,1.169,.375,0x646e6d,v,A.cast)
  f.box(u,1.172,.51,.269,.386,iron,v)
  f.box(u,3.719,.123,5.123,.164,0xf0dc95,v)
  if(near){
    for(let j=0;j<7;j++)f.box(u,1.64+.667*j,.131,.28,.171,0xba3b25,v)
    f.box(u,.73,.507,.348,.389,0x2d3536,v)
    for(const s of [-1,1])f.line(u+s*.253,.71,v,u+s*.299,.71,v,.117,0xc74737,9)
  }
}
function klaff(b,f,d,near){
  const l=f.w
  const paint=0x699e8f
  for(const s of [-1,1]){
    const v=s*4.911
    // Main side girders and the outside walkway brackets.
    f.box(l*.5,-.756,l,1.052,.498,shade,v,A.cast)
    f.box(l*.5,-.212,l,.393,.28,green,d*s)
    rail(b,f,near,black,true,(d+.079)*s)
    f.box(l*.5,.154,l,.194,.489,paint,v)
    f.box(l*.5,1.451,l,.175,.44,paint,v)
    f.box(l*.5,1.558,l,.043,.481,0xa0bfaa,v)
    const n=12,g=l/n
    for(let i=0;i<=n;i++){
      const x=g*i
      f.box(x,.794,.22,1.338,.263,green,v)
      if(i<n){
        for(const depth of [-.099,.099])
          f.beam(x,i%2?.24:1.422,x+g,i%2?1.422:.24,.191,paint,v+depth)
        if(near){
          f.line(x,-1.03,v,x,-.158,s*(d-.19),.143,green,5)
          f.box(x,-.643,.119,1.216,.513,green,v)
          f.box(x,.38,.421,.466,.399,shade,v)
          for(const j of [0,1,2])f.box(x,.769+j*.204,.061,.061,.311,0x9dbdb5,v)
        }
      }
    }
    liftGate(b,f,s===1?l+1.516:-1.516,v,near)
    // Counterweight and exposed arcs at the rolling end.
    f.box(.617,.764,2.833,1.603,.899,shade,v,A.oxidized)
    f.box(.617,1.649,3.065,.169,.922,green,v)
    for(const j of [-1,1]){
      const z=v+j*.476
      f.line(.691,.822,z,.691,.822,z+.036*j,.679,paint,16)
      f.line(.691,.822,z,.691,.822,z+.051*j,.241,shade,12)
      if(!near)continue
      for(let k=0;k<8;k++){
        const a=k*PI/4
        f.box(.691+.497*cos(a),.822+.497*sin(a),.077,.077,.113,metal,z)
      }
    }
  }
  f.box(l*.5,-.453,l,.162,2*d-1.6,shade,0,-1,4,true)
  for(const u of [.035,l-.035]){
    f.box(u,.019,.119,.038,2*d-.059,iron)
    f.box(u,-1.532,1.304,2.751,2*d-.379,0x9c988d,0,A.cast)
  }
}
function swing(b,f,d,near){
  const l=f.w,pivot=32.598
  const [x,z]=f.pt(pivot)
  lathe(b,x,z,[[-4.763,5.542],[-3.211,5.497],[-2.348,5.112],[-1.533,4.319],[-.847,3.112],[-.476,2.271]],
    0x929287,A.cast,18)
  f.box(l*.5,-.53,l,.366,2*d-.66,metal,0,-1,4,true)
  for(const s of [-1,1]){
    const h=14.278,v=5.728*s
    f.box(l*.5,-.291,l,.467,.36,cream,d*s)
    rail(b,f,near,0xa1aaaa,true,(d+.031)*s,true)
    f.box(l*.5,.12,l,.214,.357,0xccc6b5,v,A.dressed)
    f.box(l*.5,-.476,l,1.016,.519,cream,v)
    const [e,t]=f.pt(pivot,v)
    lathe(b,e,t,[[0,.61],[.431,.642],[.546,.518],[9.347,.338],[h-.214,.249],[h,.264]],cream,-1,12)
    b.post(e,h,t,1.758,.246,0xffefbf,12,.173)
    for(const y of [h-.036,h+1.647])b.post(e,y,t,.136,.284,0x818994,10)
    // Slim steel rods fan out from both masts. All brackets remain at
    // the kerb, clear of the two mapped pedestrian / cycle lanes.
    for(const dir of [-1,1])for(let i=0;i<5;i++){
      const u=pivot+dir*(9.616+i*5.018),Y=10.14+i*.857
      f.line(pivot,Y,v,u,.385,v,.056,cream,6)
      f.box(u,.345,.458,.517,.349,cream,v)
      if(!near)continue
      f.line(u,.385,v,u+(pivot-u)*.067,.385+(Y-.385)*.067,v,.092,iron,6)
      f.line(pivot,Y,v,pivot+(u-pivot)*.035,Y+(.385-Y)*.035,v,.103,metal,6)
    }
    for(const u of [pivot-30.595,pivot+30.595]){
      f.box(u,-.511,.893,1.131,.644,black,v)
      f.box(u,.244,.946,.537,.559,cream,v)
    }
    liftGate(b,f,s>0?.56:l-1.839,v,near)
    for(const u of [2.28,12.722,52.364,63.121,74.721]){
      const [x,z]=f.pt(u,v)
      b.post(x,.096,z,6.17,.085,metal,7,.055)
      f.box(u,6.284,.284,.143,.883,cream,v-.357*s)
    }
    f.box(66.777,-2.262,1.951,4.348,1.217,0x8c928e,v,A.cast)
  }
}
function truss(b,f,d,near){
  const l=f.w,n=7,g=l/n
  f.box(l*.5,-.397,l,.47,2*d-.73,red,0,A.cast,3,true)
  for(const s of [-1,1]){
    const v=(d-.397)*s
    f.box(l*.5,-.115,l,.601,.541,red,v,A.cast)
    f.box(l*.5,5.78,l,.414,.359,verm,v)
    rail(b,f,near,red,true,v)
    for(let j=0;j<n;j++){
      const u=j*g
      f.box(u+g*.5,2.936,.143,5.688,.243,red,v)
      for(const depth of [-.19,.19]){
        for(const a of [-1,1])f.beam(u+g*.5,.086,u+g*.5*(1+a),5.759,.273,verm,v+depth)
      }
    }
    for(const x of [0,l])f.box(x,2.96,.417,5.981,.487,red,v)
  }
  for(let j=0;j<=n;j++){
    const u=j*g
    f.box(u,5.746,.258,.298,d*2-.685,red)
    if(j<n)f.line(u,5.697,-d+.413,u+g,5.697,d-.413,.056,red,5)
  }
  if(near){
    for(const s of [-1,1]){
      const w=f.w/10
      f.box(w*5,.026,.072,.054,d*1.719,iron)
      f.box(s===1?.159:l-.159,.018,.062,.032,d*1.808,iron)
    }
  }
}

export function harbours(data,nav,claim){
  const special=bridges.map(({name,a,c,d,build})=>{
    const f=elevation(null,a,c),L=f.w,u=L/2,beam=name==='Klaffbron',swingSpan=name==='Universitetsbron',castle=name==='Malmöhusbron'
    const [x,z]=f.pt(u)
    claim({name,x,z,l:x-u-d,r:x+u+d,t:z-u-d,d:z+u+d},
      (b,q,near)=>build(b,elevation(b,a,c),d,near),412,88)
    for(const s of [-1,1]){
      if(castle){
        nav.block(...f.pt(u,s*(d-.074)),L,.167,f.angle,1.119)
        continue
      }
      const v=s*(beam?4.911:5.728)
      if(swingSpan||beam){
        nav.block(...f.pt(u,v),L,.438,f.angle,beam?1.574:.34)
        const gate=swingSpan?(s>0?.56:L-1.839):s===1?L+1.516:-1.516
        nav.block(...f.pt(gate,v),.492,.384,f.angle,5.257)
      }
      if(beam)nav.block(...f.pt(.617,v),2.88,.89,f.angle,1.779)
      if(swingSpan)nav.block(...f.pt(32.598,v),1.236,1.236,f.angle,15.123)
      nav.block(...f.pt(u,s*(d+(beam?.079:swingSpan?.031:-.397))),L,beam||swingSpan?.085:.48,f.angle,
        swingSpan||beam?1.263:5.991)
    }
    return {f,L,d,x,z}
  })
  const groups=new Map()
  for(const line of data.parapets){
    for(let i=1;i<line.length;i++){
      const a=line[i-1],c=line[i],f=elevation(null,a,c)
      if(f.w<.15)continue
      const [x,z]=f.pt(f.w*.5)
      if(x>107&&x<135&&z>849&&z<876)continue // Davidshallsbron
      if(special.some(p=>hypot(x-p.x,z-p.z)<p.L*.5+p.d&&hypot(x-p.x,z-p.z)<53))continue
      const key=round(x/92)+round(z/92)*1024
      if(!groups.has(key))groups.set(key,{l:x,r:x,d:z,t:z,name:'Kanalräcke '+key,lines:[]})
      const q=groups.get(key)
      q.l=min(q.l,a[0],c[0]);q.t=min(q.t,a[1],c[1]);q.r=max(q.r,a[0],c[0]);q.d=max(q.d,a[1],c[1])
      q.lines.push([a,c])
      nav.block(x,z,f.w,.071,f.angle,1.127)
    }
  }
  for(const q of groups.values()){
    q.x=(q.l+q.r)*.5;q.z=(q.t+q.d)*.5
    claim(q,(b,q,near)=>{
      for(const [a,c] of q.lines){
        const f=elevation(b,a,c),[x,z]=f.pt(f.w*.5)
        if(eastSpan(b,f,x,z,near))continue
        const harbour=z<0||x<-738,light=z>735&&x>-420&&x<384
        const colour=light?0x777e70:harbour?0x566367:black
        rail(b,f,near,colour,harbour,0,light||harbour)
        f.lip(f.w*.5,.087,f.w,.192,.231,light?0xb7af9e:iron,-.114)
        if(near){
          // Deck edge and drainage channel, also for the narrower BO01
          // pedestrian spans that don't have a separate OSM area.
          f.box(f.w*.5,-.439,f.w,.801,.147,harbour?0x586365:0x958d81,0,A.cast)
        }
      }
    },257,64)
  }
}


// The stone bridge over the northern moat has the surveyed skew of way
// 1284932633. Fit its rail to the deck, not the offset service centreline.
function castleBridge(b,f,d,near){
  const n=5,L=f.w,s=L/n,wood=0x796450,cap=0x655a4d,stone=0xa79983
  const dr=d-.074
  f.box(L*.5,-.102,L,.238,2*d-.051,0x806956,0,A.oak,3.54)
  if(near){
    for(let i=0;i<159;i++){
      const u=(i+.5)*L/159
      f.box(u,.024,L/159-.014,.025,2*d-.213,0x967f63,0,A.oak,5.21)
    }
    for(const v of [-1,1])f.box(L*.5,.028,L,.034,.183,0xa29075,1.485*v,A.oak)
  }
  for(let i=0;i<=n;i++){
    const u=i*s
    f.box(u,-2.564,.975,3.954,2*d+.033,stone,0,A.dressed,2.351)
    f.box(u,-2.574,1.154,.327,2*d+.283,0x8c8173,0,A.dressed)
    f.box(u,-4.126,1.32,.633,2*d+.359,0x5c5b4c,0,A.dressed)
    if(i===n)continue
    for(const sign of [-1,1]){
      const v=d*sign
      const pt=(t,off)=>f.at(u+s*.5-3.432*cos(t*PI),-2.345+1.414*sin(t*PI),off)
      for(let j=0;j<13;j++){
        const a=j/13,m=(j+1)/13,U=pt(a,v),V=pt(m,v)
        b.face(U,V,[V[0],-.189,V[2]],[U[0],-.189,U[2]],stone,A.dressed,
          [a*3,0,m*3,Math.max(.351,-(U[1]+V[1])*.25)])
        if(sign===1)b.face(U,V,pt(m,-d),pt(a,-d),0x6f685c,A.dressed)
      }
      f.voussoirs(u+s*.5,-2.359,3.446,1.439,.306,0xc0ad92,v+.029*sign,17)
    }
  }
  for(const s of [-1,1]){
    const v=s*dr
    f.box(L*.5,.139,L,.172,.177,wood,v,A.oak)
    f.box(L*.5,1.109,L,.116,.173,cap,v,A.oak)
    const n=25,g=L/n
    for(let j=0;j<=n;j++){
      const x=j*g
      f.box(x,.591,.128,1.137,.128,wood,v,A.oak)
      f.box(x,1.171,.161,.078,.164,0x514f41,v)
      if(j===n||!near)continue
      f.beam(x,.208,x+g,1.051,.095,wood,v+.017)
      f.beam(x,1.063,x+g,.216,.095,wood,v-.021)
      f.box(x,.391,.143,.087,.142,black,v)
    }
  }
}

// The three eastern crossings occupy different spans. Build only on
// the exposed parapet line to keep the surveyed skewed footway openings.
// +v faces the canal. The road side needs its own lettering and balusters.
function eastSpan(b,f,x,z,near){
  const short=x>870&&x<930&&z>65&&z<110
  const north=x>929&&x<997&&z>276&&z<319
  const arch=x>718&&x<771&&z>512&&z<585
  if(!short&&!north&&!arch)return false
  const c=short?0xae362a:arch?0x536d66:0x5c716e
  const stone=0x9c988e,L=f.w,n=round(L/(short?1.822:2.08)),g=L/n
  f.lip(L*.5,.062,L,.194,.309,stone,-.142,true)
  f.box(L*.5,1.087,L,.087,.131,c,.014)
  f.box(L*.5,.243,L,.062,.105,c,.011)
  f.box(L*.5,-.443,L,.731,.474,stone,.078,A.concrete)
  if(arch){
    // Paulibron carries a cambered concrete fascia. The playable surface
    // stays at the common street datum, continuous with both approaches.
    const bottom=t=>-.846-1.771*((t-.5)*2)**2
    for(let i=0;i<20;i++){
      const lo=L*i/20,hi=lo+L/20,y=bottom(i/20),Y=bottom((i+1)/20)
      b.face(f.at(lo,y,.27),f.at(hi,Y,.27),f.at(hi,-.728,.27),f.at(lo,-.728,.27),
        0xb5ab9b,A.concrete,[0,0,.673,.367])
      f.beam(lo,y,hi,Y,.148,0x676961,.292)
    }
  }else{
    f.box(L*.5,-.791,L,.197,.482,0x80776a,.02,A.dressed)
    // Slender concrete bents, placed clear of the service openings.
    for(const s of [-1,1]){
      const u=L*(.5+.248*s)
      f.box(u,-2.712,1.234,3.988,1.253,stone,-.577,A.concrete)
      f.box(u,-1.035,2.184,.357,1.549,stone,-.727,A.concrete)
      f.box(u,-4.153,1.49,.62,1.626,0x544e41,-.526,A.granite)
    }
  }
  for(let i=0;i<=n;i++){
    const u=i*g
    f.box(u,.622,.073,.989,.094,c,.006)
    if(!near)continue
    f.box(u,.177,.169,.096,.219,tint(c,.86))
    if(i===n)continue
    for(let j=1;j<=10;j++){
      const left=u+j*g/11
      f.panel(left-.017,.267,.034,.782,c,.013)
      f.panel(left-.019,.263,.038,.783,c,-.031)
    }
  }
  if(near){
    for(const u of [.249,L-.249]){
      f.box(u,.626,.386,1.176,.391,stone,.011,A.dressed)
      f.box(u,1.21,.467,.124,.502,0xc0b09b,.012,A.dressed)
    }
    const w=elevation(b,f.pt(L),f.pt(0))
    const label=short?'Schougens bro':arch?'Paulibron':'Carolibron'
    const u=L*.5
    w.box(u,.743,1.272,.498,.063,iron,.043)
    w.panel(u-.59,.538,1.18,.398,0xb7a37b,.088)
    w.panel(u-.578,.556,1.156,.367,0x30332b,.097)
    w.sign(u,short?.723:.639,1.112,.172,label,'#30332b','#f4e3ba',.111,'serif',28)
    if(short)w.sign(u,.574,.347,.129,'1949','#30332b','#f1e4c9',.111,'serif',22)
  }
  return true
}
