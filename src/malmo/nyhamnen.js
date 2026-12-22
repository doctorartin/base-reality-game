// Neighbours north of the railway. OSM footprints and entrance points,
// not a new kit parcel or replacement of a contributed street.
import {from,tint,quad} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation} from './detail.js'
import {front,pane,flag} from './heritage.js'
import {frontage,storefront} from './retail.js'
import {tree} from './lund.js'
import {fixture} from './streetcraft.js'

const {PI,abs,min,max,sin,cos,round,floor}=Math
const black=0x1d2121,slate=0x454947,frame=0x776451,matte=0x90938d,light=0xfcf2db,
  red=0xd4a48a,brick=0xf2beb0,sand=0xcfb394,copper=0xb38458,gray=0x938e87,
  bronze=0x744c32,glass=0xa7bab8,clear='#00000000'

function crown(b,p,W,D,angle,index,high,near){
  // One-storey glazed gap above the masonry links five individually
  // offset wings. Bronze fins thin out towards each pitched crown.
  const [x,z]=p
  const y=18.609,H=high-y-1.621
  const points=quad(x,z,W,D,angle)
  const count=8-index
  b.box(x,y+H*.5,z,W,H,D,slate,angle)
  const eaves=points.map(([u,v],j)=>[u,high-(j===0||j===3?1.67:0),v])
  b.face(eaves[0],eaves[3],eaves[2],eaves[1],0x777d79,A.roof,[0,0,W/3.511,D/3.511])
  for(let i=0;i<4;i++){
    const L=(i+1)%4
    const f=elevation(b,points[L],points[i]),w=f.w
    const h=y+H,d=H/count
    const n=max(1,round(w/1.49)),a=w/n
    f.panel(0,y,w,H,0xc3bca9,.034,A.curtain,[0,0,n*.256,count*.235])
    b.face(f.at(0,h),f.at(w,h),eaves[i],eaves[L],slate)
    b.link(eaves[i],eaves[L],.094,frame,4)
    for(let k=0;k<count;k++){
      const left=k/count
      const color=left<.38?0xaa8058:0x625e55
      f.panel(0,y+k*d,w,.394,color,.054)
      if(!near)continue
      f.lip(w*.5,y+k*d+.164,w,.084,.144,0xb08e71)
      for(let j=0;j<n;j++){
        if(k>1&&j%3)continue
        const u=(j+.5)*a
        f.box(u,y+(k+.5)*d,.144+(k===0?.266:0),d,.202,copper,.116)
        if((j+index)%4===0)f.panel(u+.162,y+k*d+.346,.368,d-.361,0x896a55,.094)
      }
    }
    for(let j=0;j<n;j+=3)f.panel(a*j,y,.097,H,0xd7b482,.088)
    for(const u of [.173,w-.173])f.box(u,y+.5*H,.263,H,.238,0x7d695b,.106)
  }
}

function court(b,q,near){
  const plinth=15.943,mid=18.649
  b.extrude(q.ring,-.077,plinth+.077,0xbe866c,A.bond,3.346,slate)
  const main=front(b,q,2),W=main.w
  const [x,z]=main.pt(W*.5,-16.344)
  b.box(x,(mid+plinth)*.5,z,W-3.71,mid-plinth,27.982,0x33403e,main.angle)
  for(let i=0;i<4;i++){
    const f=front(b,q,i),w=f.w
    const n=round(w/2.604),s=w/n
    f.panel(0,.026,w,.547,0x8c8478,.12,A.dressed,[0,0,w/3.24,.234])
    f.panel(0,.583,w,15.141,0xcca698,.026,A.bond,[0,0,w/3.366,4.637])
    f.panel(1.861,plinth+.022,w-3.722,mid-plinth-.036,0x96a9b0,-1.546,A.curtain,[0,0,w*.122,.241])
    f.lip(w*.5,plinth-.219,w+.372,.387,.179,frame)
    for(let j=0;j<n;j++){
      const u=(j+.5)*s
      const thick=(j+1)%6===1||j===n-1
      const door=i===3&&u>18.48&&u<30.7
      if(door){
        if(u>21.01&&u<28.336)storefront(f,u,s-.032,5.451,null,near,{door:j===9||j===10,frame,stock:'office',back:.117})
        else f.panel(j*s,.142,s-.063,5.312,glass,.148,A.curtain,[0,0,.277,.341])
      }
      const a=s*(thick?.435:.578)
      for(let k=0;k<4;k++){
        if(door&&k<2)continue
        const y=k?5.088+(k-1)*3.54:.996
        const h=k?2.846:3.376
        const skew=(k===3&&j%2)?.195:0
        f.panel(u-.5*a-.096-skew,y-.059,a+.192+skew*2,h+.126,bronze,.058)
        f.panel(u-.5*a-skew,y,a+skew*2,h,glass,.081,A.curtain,pane(j,k,4,4))
        if(near){
          f.lip(u,y-.037,a+.252+skew*2,.124,.23,0xbd8660)
          f.lip(u,y+h+.126,a+.211+skew*2,.133,.216,0x875032,.052,true)
          if(k===0)f.panel(u-.054,y,.091,h,bronze,.103)
        }
      }
      if(near||j%3===0){
        const bottom=door?5.531:.144
        f.box(s*j,(bottom+plinth)*.5,thick?.617:.339,plinth-bottom,.424,red,.193,A.bond,3.571)
      }
    }
    if(i===3){
      // Entrance node at 340.37 E, −182.21 S on Bangårdsplatsen.
      f.lip(24.408,5.533,13.686,.288,1.323,bronze,.074,true)
      f.box(24.408,6.214,9.512,.868,.452,bronze,.347)
      f.sign(24.408,5.881,9.264,.667,'MALMÖ TINGSRÄTT','#5d4434','#fff4d8',.584,'bold',38)
      if(near)for(const u of [18.124,30.686]){
        f.box(u,2.77,.692,5.477,.931,red,.412,A.bond)
        f.box(u,1.627,.543,1.018,.083,bronze,.941)
        f.panel(u-.198,1.893,.393,.104,0xefce85,1.021)
        for(let k=0;k<6;k++)f.panel(u-.171,1.371+.069*k,.317-.033*(k%2),.019,light,1.023)
      }
    }
  }
  for(let i=0;i<5;i++){
    const w=W/5-.496
    const p=main.pt((i+.5)*W/5,i%2===0?-14.711:-17.967)
    crown(b,p,w,26.761,main.angle,i,q.h-3.687*i,near)
  }
}

function living(b,q,near){
  // Nineteen visible levels with a shared amenity setback at the eighth.
  const gold=0xc39a46,bone=0xf4e4c4,H=q.h
  const first=4.433,dy=(H-first-.314)/18
  b.extrude(q.ring,-.091,H+.091,slate,A.cast,4.899,0x878b84)
  for(let i=0;i<4;i++){
    const f=front(b,q,i),w=f.w,n=i%2?7:6,a=w/n
    if(i===0){
      frontage(f,.067,11.43,4.111,'Carlsgatan 7F',near,{stock:'office',bg:'#474344',entry:.739,step:3.711})
      frontage(f,11.651,w-11.808,4.111,'Luwasa',near,{stock:'counter',bg:'#284837',entry:.392})
    }else f.panel(0,.311,w,first-.362,0xa3b999,.031,A.curtain,[0,0,w/7.714,.318])
    f.lip(w*.5,first-.097,w,.251,.246,0xc6b79c)
    f.lip(w*.5,H-.152,w+.291,.263,.163,slate)
    for(let j=0;j<n;j++){
      const x=j*a,u=x+a*.5,edge=j===0||j===n-1
      const c=(i===1||i===2)&&(j+n)%4!==2?gold:0x9a9688
      f.panel(x,first,a,H-first-.163,c,.023,A.cast,[0,0,.78,9.419])
      for(let k=0;k<18;k++){
        const y=first+k*dy,W=a*(edge?.804:.661)
        const balcony=edge&&i!==3||j%4===2||k===6&&i===2
        f.panel(u-W*.5-.056,y+.257,W+.112,dy-.461,black,.058)
        f.panel(u-W*.5,y+.313,W,dy-.586,0xbcc0bc,.084,A.curtain,pane(j+k,k,4,4))
        if(balcony){
          const depth=i===3?.154:.716
          f.lip(u,y+.176,a+.05,.217,depth+.092,bone,.033,true)
          f.panel(x+.017,y+.244,a-.032,1.044,0x749096,depth+.057,A.reflection)
          if(near){
            f.lip(u,y+1.297,a,.048,.067,black,depth+.072)
            for(const l of [.206,.528,.846])f.panel(x+a*l,y+.239,.063,1.049,bone,depth+.087)
            f.panel(x+.048,y+1.34,a-.097,dy-1.318,0x90a7a5,depth+.079,'glass')
          }
        }
        if(near)f.panel(u+.283,y+.309,.097,dy-.575,0xaea887,.157)
      }
      if(near||edge)f.box(x+.039,(first+H)*.5,.165,H-first,.199,c,.165,A.cast,2.113)
    }
  }
  b.box(q.x,H+.77,q.z,13.487,1.597,10.585,matte,.266,A.roof)
  for(let j=-1;j<2;j++)b.box(q.x+j*3.747,H+1.919,q.z,2.762,.906,2.191,iron,.266,A.cast)
}
const iron=0x50514c

// Open sided decks, the curved ramp end, and the separated foot doors on
// Lokgatan. No garage interior or additional drivable fleet is generated.
export function carDecks(b,q,near,n,street,segments,isRamp){
  const H=q.h,dy=(H-.887)/n,concrete=0xbeb9ac
  const {ring:r}=q
  const f=front(b,q,street)
  const cars=[0x675152,0xb8bdc2,0x263344,0x67696b,0x85403c,0x343b3e,0x99918d]
  for(let j=0;j<=n;j++){
    const y=dy*j
    b.extrude(r,y-.187,.227,0x9b9686,A.cast,4.658,0x655f59)
    if(j&&near)b.surface([r],y-.198,0x777061)
  }
  for(let i=0;i<r.length;i++){
    const d=front(b,q,i),w=d.w
    const ramp=isRamp(i)
    const span=i===street?segments:max(1,round(w/7.442)),s=w/span
    if(!ramp)for(let k=0;k<span;k++){
      d.box(s*k,H*.499,.354,H,.457,0xada99d,-.189,A.cast,2.104)
      if(!near)continue
      d.box(s*k,H*.488,.144,H-.262,.169,slate,.113)
    }
    for(let j=0;j<=n;j++){
      const y=j*dy
      if(j!==n){
        const offset=min(6.08,w*.225)
        if(ramp||!near)d.panel(-offset*.16,y+.036,w+offset*.32,dy-.209,0x303233,near?-.936:-.61)
        else d.panel(-.086,y+.047,w+.172,dy-.234,0x2b2e31,-offset)
      }
      if(!j&&i===street)continue
      const h=ramp?1.128:.881
      const tone=j%2===0?0xa9a798:0x9c9b8e
      d.panel(-.037,y-.179,w+.074,h,concrete,.039,A.cast,[0,0,w/3.828,h/2.991])
      d.panel(0,y+h-.212,w,.069,tone,.054)
      d.panel(0,y-.191,w,.073,iron,.052)
      if(ramp){
        d.panel(0,y+.151,w,.096,slate,.064)
        if(j<n)d.box(0,y+1.452,.189,dy-.153,.204,matte,-.069)
      }else if(near){
        d.lip(w*.5,y+h-.153,w,.063,.071,light,.041)
        for(let l=0;l<span;l++){
          const a=s*l
          d.panel(a+s*.482,y-.126,.039,h-.144,matte,.083)
          d.panel(a+s*.029,y-.126,.033,h-.172,slate,.089)
          if(j===n||i===street||i===0)continue
          // Angled windscreens under a ceiling in shadow. Small silhouettes
          // are batched into this block and disappear with its close detail.
          for(let k=0;k<3;k++){
            const t=l*2+j*5+k*11+i*3
            if(t%5<2)continue
            const u=a+(k+.5)*s/3,v=-1.173-(t%3)*.451
            const col=cars[t%cars.length],h=1.412+.087*(t%3)
            d.box(u,y+.702,1.81,.594,3.396,tint(col,.73),v-1.383)
            b.face(d.at(u-.846,y+.951,v-.553),d.at(u+.846,y+.951,v-.553),
              d.at(u+.654,y+h,v-1.222),d.at(u-.654,y+h,v-1.222),0x212933)
            d.box(u,y+h,1.336,.109,1.454,col,v-1.801)
            for(const m of [-1,1])d.panel(u-.176+m*.657,y+.794,.348,.112,t%2?0xa33f31:0xb8ac8a,v+.356)
          }
          if((j+l)%2===0)d.panel(a+1.384,y+dy-.381,1.994,.087,0xffedd5,-.232)
        }
      }
    }
  }
  return {f,H,dy,n}
}

function garage(b,q,near){
  const {f,H,dy,n}=carDecks(b,q,near,5,14,5,i=>i>0&&i<7||i>9&&i<14)
  const blue='#20518d',text='#fffef6'
  // Motor entrance set back behind a height beam, with a separate
  // pedestrian passage to the north (OSM footway 412677122).
  f.panel(0,.01,f.w,dy-.229,0x292c2a,-1.147)
  f.box(2.54,H*.5,4.831,H,.417,0x445556,-.138)
  f.panel(.131,.221,4.736,H-.691,glass,.093,A.curtain,[0,0,1.12,1])
  f.sign(2.541,3.066,4.581,.582,'Malmö C',blue,text,.242,'bold',36)
  f.sign(f.w*.612,3.617,6.51,.611,'P   Malmö Central',blue,text,.198,'bold',40)
  f.sign(f.w*.834,3.226,3.41,.647,'APCOA','#f1f0ef','#1a3054',.191,'bold',31)
  f.sign(f.w*.366,H-3.947,2.416,2.416,'P',blue,text,.282,'bold',52)
  f.box(f.w*.366,H-2.741,2.631,2.621,.218,0xf1efef,.165)
  if(near){
    for(let k=0;k<=n;k++){
      f.panel(.106,k*dy+.613,4.778,.144,slate,.134)
      f.panel(2.485,k*dy-.023,.144,dy,slate,.137)
      if(k<n)f.beam(k%2===0?.146:4.71,k*dy+.084,k%2===0?4.71:.146,(k+1)*dy-.031,.139,0xa9a49a,.117)
    }
    for(const u of [2.26,4.118]){
      f.box(u,1.209,1.445,2.417,.201,slate,.153)
      f.panel(u-.639,.215,1.278,1.971,0x737973,.266,A.reflection)
      f.box(u+.443,1.152,.061,.606,.088,light,.305)
    }
    for(const l of [1,2,3,4]){
      const u=(l+.5)*f.w/5
      f.box(u,2.434,f.w/5-.481,.192,.197,light,.164)
      f.box(u-1.826,.672,.482,1.344,.57,slate,.032)
      f.panel(u-2.031,.862,.409,.421,0x576b74,.336)
      f.box(u,.863,3.317,.091,.102,light,.141)
      for(let j=-2;j<3;j++){
        f.panel(u+j*.921,2.344,.341,.185,0xba4535,.267)
        f.panel(u+j*.627,.818,.261,.089,0xb85135,.197)
      }
    }
  }
}


function bike(b,q,near){
  // The concrete beam and orange band belong to Bike & Ride. Farther
  // along the water the narrower skylight has no doors or signage.
  const entrance=q.id===915769
  const orange=0xf07324,beam=0xd9d3c4
  const H=entrance?3.691:2.564
  const f=front(b,q,0)
  b.surface(q.poly,.058,0x64625b,A.pavement)
  b.surface(q.poly,H,0x909795,A.oxidized)
  for(let i=0;i<4;i++){
    const face=front(b,q,i),w=face.w,n=max(2,round(w/1.211))
    const entry=entrance&&i===0
    face.box(w*.5,H-.193,w+.307,.392,.383,beam,0,A.cast)
    face.box(w*.5,.135,w+.107,.227,.162,gray,.011,A.dressed)
    for(let j=0;j<n;j++){
      const left=w*j/n
      face.panel(left,.214,w/n,H-.587,0x8db0b3,-.055,near?'glass':A.reflection)
      face.box(left,H*.466,.074,H-.379,.123,iron,-.031)
      if(near){
        face.panel(left+.026,.253,.023,H-.677,light,.041)
        face.panel(left+.088,1.083,w/n-.167,.048,0xcacccd,.037)
      }
    }
    if(entry||entrance&&i===2){
      face.box(w*.5,2.966,w-.14,.667,.311,orange,.047)
      face.sign(w*.5,2.669,4.132,.579,'Bike & Ride','#ed6c16','#fffef7',.209,'bold',34)
    }
    if(near){
      face.box(w*.5,H-.497,w,.106,.091,slate,.027)
      if(!entry)face.box(w*.5,1.263,w,.044,.168,iron,-.231)
    }
  }
  if(!near)return
  if(entrance){
    f.box(2.237,1.691,2.665,3.349,2.832,0x666d66,-2.588,A.cast,1.955,true)
    f.box(2.273,1.191,1.771,2.382,.208,0xa9a89f,-1.102)
    for(const d of [-1,1]){
      f.box(2.279+.782*d,1.291,.07,2.386,.094,slate,-.945)
      f.box(2.279+.346*d,1.289,.641,2.331,.132,glass,-.981,A.curtain)
      f.box(5.389+.776*d,1.261,.081,2.432,.141,iron,.086)
      f.box(5.389+.144*d,1.156,.057,1.104,.094,light,.148)
    }
    for(let j=0;j<15;j++){
      f.box(5.397,.062,2.015,.109,.106,iron,-1.446-.302*j)
    }
    f.sign(2.242,2.452,1.102,.241,'Hiss','#3d5253','#ffffff',-.612,'bold',24)
  }else{
    for(let j=0;j<10;j++){
      f.box(.661+j*1.553,1.094,.06,2.132,.074,matte,-1.814)
      f.box(.661+j*1.553,2.08,.06,.092,3.05,matte,-1.73)
    }
    f.box(f.w*.5,.238,f.w-.357,.376,2.935,0x293535,-1.771,A.oxidized)
  }
}
export const northStation={143677:court,336818:living,999079:garage,915769:bike,992314:bike}

export function bangarden(data,nav,add,claim){
  const q=data.houses.find(q=>q.id===143677)
  const f=front(null,q,3)
  // Keep the entry clear, both from Carlsgatan and the platform path.
  const seats=[],poles=[]
  for(const u of [4.67,12.668,30.571]){
    const [x,z]=f.pt(u,14.58)
    seats.push([x,z])
    fixture(data,nav,q,x,z,f.angle,4.189,2.931,.576)
    add('bench',...f.pt(u,12.467),f.angle+PI,1.973,.587,.904)
    add('bench',...f.pt(u,16.686),f.angle,1.973,.587,.904)
  }
  for(const u of [5.933,9.082,12.23]){
    const p=f.pt(u,5.396)
    fixture(data,nav,q,...p,0,.127,.121,10.15)
    poles.push(p)
  }
  for(const [x,z] of [[315.93,-161.497],[320.34,-204.849],[330.542,-167.87],[328.165,-207.415]]){
    add('lamp',x,z,0,.173,.172,5.787)
  }
  for(let i=0;i<5;i++)add('bicycle_parking',309.457+i*1.976,-167.54-i*.234,.127,1.816,1.337,1.107)
  const g={name:'Bangårdsplatsen',x:327,z:-189,l:311,r:338,t:-215,d:-162}
  claim(g,(b,item,near)=>{
    for(const [x,z] of seats){
      tree(b,{x,z,h:6.881+(z+214)*.064,i:Math.round(x+36),variety:2},near)
      b.box(x,.309,z,4.227,.593,2.993,sand,f.angle,A.dressed,1.961)
      b.box(x,.61,z,3.448,.071,2.267,0x584e42,f.angle)
      if(!near)continue
      for(const d of [-1,1]){
        const [u,v]=from(x,z,f.angle,0,d*1.345)
        b.box(u,.606,v,4.335,.09,.384,light,f.angle)
      }
    }
    for(const [x,z] of poles)flag(b,x,z,10.316,0x1767a0,-.669,2.704)
  },186,77)
}

