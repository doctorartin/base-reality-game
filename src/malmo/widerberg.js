// South station square. The long two-deck garage behind the pavilions
// comes from the layer-1 footprint on the supplementary sheet. Escalators
// below the plaza aren't paths across the surface.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,pane,casement,awningDoor} from './heritage.js'
import {bicycle} from './furniture.js'
import {frontage,blade} from './retail.js'
import {roof} from './facades.js'
import {elevation} from './detail.js'
import {tables,fixture} from './streetcraft.js'

const {PI,min,max,round}=Math
const black=0x202827,grey=0x515e61,stone=0xb6b0a7,iron=0xabb4b3,white=0xe6e6e3,
  oak=0x885735,red=0xb83133,brick=0xf2e5df

function klerken(b,q,near){
  b.extrude(q.ring,-.08,q.h+.08,brick,A.bond,3.8,grey)
  roof(b,q,{cover:0x5c6765,roofTile:A.roof},near)
  // Nord façade. The teaching block steps back between the wings.
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),w=f.w
    if(w<4.2)continue
    const frontDoor=i===3,rear=i===9
    f.panel(0,0,w,.946,stone,.022,A.dressed,[0,0,w/3,.49])
    f.lip(w*.5,q.h-.136,w,.217,.384,grey,.021,true)
    f.panel(0,q.h-.437,w,.203,0xccbfa9,.061)
    const n=max(1,round(w/(frontDoor||rear?3.52:2.895))),gap=w/n
    for(let k=0;k<n;k++){
      const u=(k+.5)*gap,W=min(gap*.706,2.1)
      for(let j=0;j<6;j++){
        if(j===0&&[1,3,9].includes(i))continue
        if(j===5&&frontDoor&&Math.abs(u-w*.5)<6.31)continue
        const y=j?4.785+(j-1)*3.156:1.04
        const h=j?1.986:2.382
        const section=(k===0||k===n-1)&&w>25
        const width=section?W*.711:W,l=u-width*.5
        if(near){
          f.panel(l-.076,y-.062,width+.151,h+.131,0x453731,.051)
          f.lip(u,y-.04,width+.19,.094,.194,iron,.042)
        }
        f.panel(l,y,width,h,white,.064,A.frame,pane(k+2*j,j))
        if(near&&j<=2)f.panel(l,y+h*.782,width,.048,white,.119)
      }
    }
    if(!frontDoor&&!rear){
      if(i===1){
        frontage(f,.203,w-.406,3.858,'CORFITZ TAVERNA',near,
          {stock:'counter',frame:0x3a3933,bg:'#37342f',fg:'#f0e2bf',stone:0x9e8e7e,entry:.327})
        if(near)for(const z of [.628,w-1.602])f.box(z,1.82,.678,3.642,.439,stone,.199,A.dressed)
      }
      if(near&&w>9.2)for(const u of [.31,w-.31])f.line(u,.399,.152,u,q.h,.152,.073,iron,5)
      continue
    }
    const l=w*.5,lab=frontDoor?'Malmö universitet':'Universitetstandvården'
    for(const k of [-1,1]){
      const x=l+k*w*.375
      casement(f,x,.998,w*.197,2.523,near,stone,0,.07,21)
      for(const s of [-.284,.284])f.box(l+s*w,1.958,.468,3.93,.672,stone,.209,A.dressed)
    }
    f.box(l,1.982,w*.503,3.96,1.01,0x76706a,.27,A.dressed)
    f.panel(l-w*.217,.168,w*.434,3.402,0x2d3f41,.795,A.reflection)
    const entry=elevation(b,f.pt(0,.805),f.pt(w,.805))
    awningDoor(entry,l,3.32,0,2.82,frontDoor?'Smedjegatan 16':'Klerken',near,black,'#25272a')
    // The glazed canopy is cantilevered off the concrete portal.
    f.lip(l,3.7,w*.571,.221,3.345,grey,.019,true)
    f.panel(l-w*.271,3.733,w*.542,.057,white,3.39)
    if(near)for(const k of [-1,1]){
      const u=l+k*w*.187
      f.line(u,3.784,3.292,u,5.63,.133,.029,iron,6)
      f.line(u,.048,1.213,u,3.673,1.213,.097,grey,6)
    }
    f.box(l,4.257,7.127,.747,.264,black,.209)
    f.sign(l,3.916,7.026,.678,lab,'#171c1e','#fffdf7',.349,'bold',42)
    if(frontDoor){
      f.sign(l,17.777,12.79,1.233,'MALMÖ UNIVERSITET','#873f33','#fff8e6',.091,'bold',46)
    }
  }
}

// Close the open ends of the decks with a perforated screen. A low
// threshold, rack rails and two rows of bikes are visible behind the slats.
function park(b,q,near){
  const high=q.h,lower=3.012
  b.extrude(q.ring,.011,high-.108,0x353a39,A.cast,4.7,grey)
  b.surface(q.poly,high,0x767877,A.concrete,5.51)
  for(const i of q.id===751201?[0,2]:[0,1,3,4,6]){
    const f=front(b,q,i),w=f.w,portal=i===3
    const n=max(1,round(w/4.46)),gap=w/n
    f.lip(w*.5,high-.027,w,.193,.294,iron,.019,true)
    f.lip(w*.5,lower,w,.214,.319,iron,.024,true)
    f.panel(0,.082,w,.358,stone,.127,A.concrete,[0,0,w/4.6,.24])
    if(near){
      for(const y of [.642,lower+.587]){
        f.panel(.04,y,w-.08,.078,iron,.337)
        f.panel(.04,y+.599,w-.08,.055,iron,.332)
        for(let j=0;j<n;j++){
          const u=gap*(j+.5)
          f.panel(u-.347,y+1.678,.704,.074,white,.092)
          // Racks facing the square or a public street show actual wheels.
          if((i===4||i===0||i===2||portal)&&!(portal&&Math.abs(u-w*.5)<4.39&&y<1)){
            const [x,z]=f.pt(u,.21)
            bicycle(b,x,z,f.angle,13+i*3+j,y-.434)
          }
        }
      }
      const m=round(w/.397)
      for(let j=0;j<m;j++){
        const u=(j+.5)*w/m
        const base=portal&&Math.abs(u-w*.5)<4.2?lower:.409
        f.panel(u-.064,base,.124,high-base,0x94a09b,.365)
      }
    }
    for(let j=0;j<=n;j++){
      const u=j*gap
      if(near)f.box(u,high/2,.165,high,.347,grey,.231)
      else f.panel(u-.094,.014,.189,high,grey,.26)
    }
    if(!portal)continue
    const entry=elevation(b,f.pt(0,.419),f.pt(w,.419)),u=w*.5
    entry.panel(u-4.663,.015,9.326,3.271,black,.023)
    for(const k of [-1,0,1]){
      const x=u+2.931*k
      entry.panel(x-1.397,.062,2.794,2.851,0xb7c9c7,.045,A.reflection)
      entry.panel(x-.026,.073,.052,2.833,grey,.111)
      if(near){
        entry.panel(x-1.348,.646,2.7,.068,white,.117)
        for(const s of [-1,1])entry.box(x+s*.129,1.036,.068,.756,.112,iron,.146)
      }
    }
    entry.lip(u,3.123,9.86,.132,1.856,grey,.01,true)
    entry.box(u,3.778,8.08,.973,.278,grey,.166)
    entry.sign(u,3.309,6.144,.946,'Bike & Ride','#254f4a','#fffff7',.319,'bold',41)
    for(const s of [-1,1])entry.sign(u+3.548*s,3.338,.882,.874,'Cycle path',undefined,undefined,.323)
  }
}
function kiosks(b,q,near){
  const coffee=q.id===158731,H=q.h
  const dark=coffee?0x352f2b:0x263e43
  b.extrude(q.ring,-.012,H-.01,dark,A.cast,3.66,iron)
  const frontTitle=coffee?'COFFEE SQUARE':'BikeDrop'
  for(const i of [0,2,3]){
    const f=front(b,q,i),w=f.w
    if(i===3||i===(coffee?0:2)){
      const opt=coffee?
        {bg:'#322920',fg:'#f2e7db',frame:dark,stone:0x827464,stock:'counter',entry:.62,step:3.88}:
        {bg:'#184349',fg:'#fffaeb',frame:dark,stone:0x627371,stock:'office',entry:.215,step:3.16}
      frontage(f,.115,w-.23,H-.273,i===3?frontTitle:null,near,opt)
      if(near&&i===3){
        if(!coffee){
          for(let j=3;j<=6;j++){
            const [x,z]=f.pt((j+.5)*w/7,.285)
            bicycle(b,x,z,f.angle,16+j,.687+(j%2)*.581)
          }
        }else for(let j=0;j<3;j++)f.awning((j+.5)*w/6,3.261,w/6-.164,1.933,.426,0x937647,1)
        blade(b,f,w-.624,2.626,.972,.643,coffee?'KAFÉ':'CYKEL',opt.bg,opt.fg,near)
        const x=coffee?.445:.178
        f.sign(x*w,2.317,.341,.461,coffee?'6':'4','#f2efdb','#20282d',.598,'bold',26)
      }
    }else{
      const n=round(w/.188)
      if(near)for(let j=0;j<n;j++)f.panel(j*w/n,.245,.091,H-.466,0x65726e,.021)
      f.panel(.045,.127,w-.09,.116,stone,.031)
      const u=w*.5
      f.panel(u-.967,.022,1.934,2.51,0x202c2f,.074,A.cast)
      f.panel(u-.932,1.73,1.877,.732,0x8c999a,.091,A.reflection)
      f.panel(u-.034,.026,.067,2.531,iron,.097)
    }
    f.lip(w*.5,H-.021,w,.22,.599,0x979e99,.021,true)
  }
}


export function southernSquare(data,nav,claim,add){
  const q=data.houses.find(q=>q.id===158731)
  tables(data,nav,claim,q,'Bo Widerbergs plats',cafe=>
    cafe(3,[2.42,5.14,7.86,10.58],[.945,12.15],0xb29b62,[18.47,'KAFFE'],0x557868,1.95))
  const bld=data.houses.find(q=>q.id===693257)
  tables(data,nav,claim,bld,'Corfitz',cafe=>
    cafe(1,[2.41,5.08,11.02,13.69],[.744,14.994],0x725542,null,0x815e38,1.83))
  // The mapped fixtures sit to the side of the main stream of foot traffic.
  const things=[]
  const item=(x,z,a,w,d,h,draw)=>{
    fixture(data,nav,null,x,z,a,w,d,h)
    things.push((b,near)=>draw(b,x,z,a,near))
  }
  for(const [x,z,a] of [[191,1854.99,-.036],[211.642,1859.121,-.046]]){
    item(x,z,a,.441,.438,1.463,(b,x,z,a,near)=>{
      b.post(x,.011,z,1.315,.166,0x21736a,8,.154)
      b.box(x,1.366,z,.351,.193,.389,black,a)
      if(!near)return
      const f=elevation(b,from(x,z,a,-.5),from(x,z,a,.5))
      f.sign(.5,.931,.219,.201,'Cycle path',undefined,undefined,.179)
      f.line(.656,1.211,.034,.79,.641,.13,.021,black,4)
      f.line(.79,.641,.13,.656,.54,.07,.021,black,4)
      f.line(.656,.54,.07,.602,.743,.091,.028,iron,4)
    })
  }
  for(const [x,z,a] of [[143.8,1882.6,-1.47],[184,1899.7,-.85],[194.5,1897,2.273],[197,1906.2,1.953]]){
    const taxi=x===143.8
    item(x,z,a,.135,.137,2.8,(b,x,z,a,near)=>{
      b.post(x,.03,z,2.844,.058,iron,6)
      const f=elevation(b,from(x,z,a,-.5),from(x,z,a,.5))
      if(taxi){
        f.box(.5,2.498,.786,.442,.077,grey)
        f.sign(.5,2.295,.764,.406,'TAXI','#214881','#faf5db',.05,'bold',27)
        return
      }
      f.box(.5,2.49,.352,.711,.211,black)
      if(near){
        f.box(.5,1.21,.163,.423,.103,0x335778,.096)
        for(let j=0;j<2;j++){
          f.panel(.421,2.283+j*.295,.158,.146,j?0x793f3c:0x50c189,.119)
          f.lip(.5,2.457+j*.295,.221,.026,.153,black,.107,true)
        }
      }
    })
  }
  for(let i=0;i<5;i++){
    if(i<4)add('bicycle_parking',145.3-.076*i,1852.11+i*2.134,1.524,1.87,1.641,1.15)
    add('bicycle_parking',215.743-.197*i,1873.067+i*2.072,1.499,1.87,1.641,1.15)
    if(i<4)add('bicycle_parking',176.609+.038*i,1846.855-i*1.985,1.54,1.87,1.641,1.15)
  }
  for(const [u,v] of [[146.735,1865.962],[158.63,1868.38],[198.611,1867.693],[213.604,1868.497]]){
    add('tree',u,v,0,.346,.346,6.81+u%3)
  }
  claim({name:'Södra uppgången',x:177,z:1884,l:136,r:215,t:1852,d:1909},(b,q,near)=>{
    for(const f of things)f(b,near)
    for(let i=0;i<=6;i++){
      const u=1862.24+i*1.321
      b.strip([151.86,u],[217.71,u+2.626],.029,.123,0x736d63,A.granite)
    }
    for(let i=0;i<4;i++){
      const x=171.465+i*8.01
      b.strip([x,1831.611],[x-.656,1853.912],.041,.121,0x988467,A.dressed)
    }
  },229,53)
}

export const widerbergHouses={693257:klerken,898764:kiosks,158731:kiosks,751201:park,158974:park}

