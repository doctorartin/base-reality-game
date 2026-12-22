// Malmö Stadsbibliotek · Kung Oscars väg 11
// A single surveyed shell with three completely different elevations.
// Slottet has an 11 m wall head. The curtain wall at Ljusets kalender
// is 18 m high. Each of the two published doors belongs to Cylindern.
import {from,tint,loops} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,ellipse,sphere,lathe,ridge,frustum} from './detail.js'
import {front,casement,flag,pane} from './heritage.js'
import {tables,sconce} from './streetcraft.js'

const {PI,sin,cos,min,max,round}=Math
const TAU=2*PI
const yellow=0xf5ebca,grey=0xa7a596,ash=0xc6bda8,cream=0xefe9d8,white=0xe0ded2,
  rose=0xceab88,stone=0xa69b8c,red=0xb95e42,cap=0x853929,brick=0xa65739,coal=0x202929,iron=0x33403e,
  brass=0xb79a54,glass=0x668488,silver=0x9ca5a3,metal=0x5c706e,
  warm=0xd3a66e,oxide=0x609381,green=0x496a5c,slate=0x485052

function crossGlass(b,f,near,H,floorY,inner){
  const n=round(f.w/1.49)
  if(!near)f.panel(0,floorY,f.w,H-floorY,glass,.011,A.curtain,[0,0,n/5.6,2.1])
  else{
    f.panel(0,floorY,f.w,H-floorY,0x90b9b8,.039,'glass')
    f.panel(0,floorY,f.w,H-floorY,inner?0x566162:0x38332d,-3.488,A.frame,[0,0,n/4,2])
    for(let i=0;i<n;i++)f.box((i+.5)*f.w/n,(H+floorY)*.5,.076,H-floorY,.128,iron,.052)
    for(let h=floorY+2.886;h<H;h+=3.214)f.box(f.w*.5,h,f.w+.031,.098,.147,metal,.063)
  }
  f.lip(f.w*.5,H-.035,f.w+.136,.246,.253,slate)
}

// All visual depth is behind the same exterior collision line. The
// lighting, shelving and gallery edges can be seen as the camera moves.
function calendar(b,q,near){
  const ring=[...q.ring.slice(0,4),...q.ring.slice(26)]
  const g=front(b,q,0),H=18
  b.surface([ring],H,0x626963,A.roof,3.8)
  b.surface([ring],.041,0xc0ad8e,A.oak,4.637)
  if(near){
    b.surface([ring],17.721,0x9a8b76,A.oak,3.417)
    for(let j=0;j<10;j++){
      const v=-1.901-j*3.22
      g.box(19.291,17.076,37.209,1.303,.453,0xaca68c,v)
      g.box(19.291,16.392,37.209,.067,.221,yellow,v-.144)
    }
    // Deep rear wall of stacks, then staggered galleries clear of both
    // corners. Leave the double height volume facing the water open.
    for(let j=0;j<4;j++){
      const floor=.134+j*3.937
      const end=(j%2?7.881:6.929)+j*1.41
      g.box(23.111,floor,31.238,.377,32.35-end,0xccc6af,-(end+32.35)*.5,A.dressed,4.25,true)
      g.box(23.351,floor+.111,30.765,.168,.364,warm,-end)
      g.box(8.207,floor+1.328,1.611,2.226,27.-end,0x584d41,-(end+27)*.5)
      const reach=28.416
      for(let k=0;k<8;k++){
        const u=9.102+k*(reach/8)
        g.panel(u,floor+.318,reach/8-.093,2.251,0xead7ba,-end-.461,40,[0,0,1.378,1])
        g.box(u,floor+1.412,.104,2.424,.629,0x897456,-end-.674,A.oak)
        g.panel(u+.738,floor+3.031,1.876,.138,0xffdb94,-end-.655)
      }
      if(j>0){
        for(let l=0;l<=19;l++)g.box(8.174+l*1.564,floor+.671,.058,1.031,.057,silver,-end-.044)
        g.box(23.086,floor+1.202,30.302,.112,.128,warm,-end)
      }
      const west=front(b,q,29)
      for(let l=0;l<5;l++){
        west.panel(4.427+l*4.04,floor+.279,3.845,2.168,0xe3ccaa,-6.894,40)
        west.box(6.359+l*4.044,floor+.152,4.078,.231,1.182,white,-6.862)
      }
      if(j===0)continue
      // Sloping stair string and open balustrade.
      const u=7.906+(3-j)*1.177
      g.line(u,floor+.173,-end,u-2.861,floor-3.758,-end+2.576,.163,cream)
      g.line(u,floor+1.281,-end,u-2.861,floor-2.691,-end+2.576,.054,warm)
    }
    g.box(19.35,8.52,36.443,16.877,.319,0x53463c,-30.593,A.oak)
  }
  for(const idx of [0,29]){
    const f=front(b,q,idx)
    const n=idx===0?18:16,L=f.w/n
    f.lip(f.w*.5,.34,f.w+.097,.702,.245,stone)
    f.lip(f.w*.5,H-.052,f.w+.437,.344,.443,white,.017,true)
    f.lip(f.w*.5,H+.147,f.w+.583,.104,.484,metal)
    if(!near){
      f.panel(0,.691,f.w,H-.844,glass,.016,A.curtain,[0,0,n/6.62,2.27])
      continue
    }
    f.panel(.005,.646,f.w-.01,17.282,0x80b3b0,.03,'glass')
    for(let j=0;j<=n;j++){
      const u=L*j
      const C=j%3===0?metal:iron
      f.box(u,9.198,j%3===0?.146:.054,17.47,.162,C,.076)
      if(j%3)continue
      f.box(u,9.062,.236,17.885,.724,white,-.529)
      f.line(u,.47,-.363,u,17.727,-.363,.062,silver,5)
      for(let i=1;i<6;i++)f.line(u,3*i-.28,-.864,u,3*i+.326,-.147,.036,silver,4)
    }
    for(let j=1;j<9;j++){
      const y=.813+j*1.919
      f.box(f.w*.5,y,f.w+.142,.074,.138,iron,.065)
      if(j%2===0)f.box(f.w*.5,y+.028,f.w,.083,.176,white,-.447)
    }
    for(let j=0;j<(idx===0?5:4);j++){
      const u=L*3.267+j*4.72
      f.box(u,1.101,3.814,.176,1.131,warm,-2.678)
      for(const s of [-1,1]){
        f.box(u+s*1.598,.56,.11,1.074,.832,white,-2.736)
        f.box(u+s*1.13,1.462,.404,.421,.403,yellow,-2.643)
      }
    }
  }
  for(const idx of [1,2,3,26,27,28]){
    const f=front(b,q,idx),W=f.w
    f.panel(0,-.045,W,18.066,0x985e45,.005,A.bond,[0,0,W/3.346,H/3.418])
    f.lip(W*.5,.296,W+.054,.645,.122,stone)
    f.lip(W*.5,H-.023,W+.215,.226,.337,metal)
    if(W<2.1)continue
    const n=Math.max(1,round(W/3.266))
    for(let j=0;j<4;j++){
      const Y=2.345+4.121*j
      f.panel(.843,Y,W-1.687,1.267,coal,.033)
      for(let k=0;k<n;k++){
        const w=(W-1.686)/n
        f.panel(.899+k*w,Y+.046,w-.115,1.126,glass,.051,A.reflection)
        if(near)f.box(.842+k*w,Y+.619,.093,1.251,.179,metal,.043)
      }
      if(near)f.lip(W*.5,Y-.053,W-1.291,.157,.142,cream)
    }
  }
  const cafe=front(b,q,3)
  for(const u of [8.683,11.213,13.743,16.273]){
    const door=u===13.743
    cafe.box(u,1.978,2.455,3.826,.164,iron,.114)
    cafe.panel(u-1.156,door?.21:.469,2.318,door?3.345:3.086,glass,.212,A.retail,pane(5,0,2,1))
    cafe.box(u,1.813,.094,3.563,.115,metal,.221)
    cafe.awning(u,3.751,2.458,1.491,.421,0x92382b)
  }
  cafe.sign(12.467,4.614,3.988,.791,'NOVELL','#8a362c','#fff0e3',.129,'bold',33)
}

function ringEntry(b,x,z,a,near){
  const u=3.553
  const f=elevation(b,from(x,z,a,-u,11.316),from(x,z,a,u,11.316))
  // Continuous vertical glass ribbon down to the entrance canopy.
  f.panel(-.2,.041,2*u+.4,12.663,iron,-.212)
  for(let j=0;j<4;j++)for(let i=0;i<4;i++){
    const L=u*.5
    f.panel(.052+i*L,.112+3.1*j,L-.084,3.018,0xa0adb1,j===0?.163:.084,A.reflection,[.01,0,.986,.998])
    if(near&&j>0)f.panel(.062+i*L,.122+3.1*j,L-.114,2.966,0xafbdc8,.123,'glass')
  }
  for(const s of [-1,1]){
    f.box(u+s*3.603,6.392,.271,12.734,.647,ash,.06,A.dressed)
    f.box(u+s*1.771,6.43,.091,12.621,.317,silver,.06)
  }
  f.box(u,6.392,.094,12.734,.392,silver,.064)
  f.box(u,12.584,7.597,.286,.677,leadColor,.077)
  for(let i=1;i<4;i++)f.box(u,3.1*i+.062,7.16,.116,.398,iron,.067)
  f.box(u,3.696,8.474,.261,2.904,iron,1.44,A.cast,4,true)
  f.box(u,3.507,8.123,.133,2.876,leadColor,1.386)
  f.sign(u,4.217,6.985,.655,'STADSBIBLIOTEKET','#273839','#e7e9dc',.309,'bold',32)
  if(!near)return
  for(const s of [-1,1]){
    for(const v of [-1,1]){
      const l=u+1.689*s+.729*v
      f.box(l,1.422,1.432,2.744,.308,coal,.19)
      f.panel(l-.643,.168,1.286,2.506,0x93aaad,.358,A.reflection)
      f.box(l-v*.558,1.237,.051,.591,.128,white,.466)
      f.panel(l-.635,1.217,1.276,.056,cream,.404)
    }
    f.line(u+s*3.525,5.816,.293,u+s*3.525,3.803,2.753,.033,silver)
    f.line(u+s*1.369,5.816,.293,u+s*1.369,3.803,2.753,.033,silver)
    f.box(u+s*1.693,3.416,2.341,.091,.421,yellow,1.453)
    f.box(u+s*3.018,.092,.424,.15,.393,stone,.432)
  }
}
const leadColor=0x5c635f
function cylinder(b,q,near){
  // The axis is skew to the east-west cartographic grid. Annular
  // masonry courses flank two full-height cuts in the atrium.
  const x=-300.713,z=939.204,R=11.341,H=12.867
  const south=.392,north=PI+.089,n=near?42:19
  lathe(b,x,z,[[H-.263,11.419],[H+.079,11.596],[H+.215,10.892],[H+.81,.105]],slate,A.roof,n)
  ellipse(b,x,H+.922,z,4.15,4.15,south,0x92acac,A.reflection,25)
  for(let side=0;side<2;side++){
    const t0=(side?norm(south)+TAU:north)-.304
    const a=side?north+.303:south+.303
    const N=near?23:9
    for(let i=0;i<N;i++){
      const l=a+(t0-a)*i/N,r=a+(t0-a)*(i+1)/N
      const f=elevation(b,from(x,z,l,0,R),from(x,z,r,0,R))
      f.panel(0,-.05,f.w,H+.081,white,.016,A.dressed,[.031,0,f.w/3.386,H/4.6])
      f.lip(f.w*.5,.408,f.w+.038,.834,.108,stone)
      f.lip(f.w*.5,H-.157,f.w+.073,.168,.218,ash)
      if(!near)continue
      f.panel(.017,.865,.019,H-1.11,grey,.031)
      for(let j=0;j<7;j++)f.panel(0,1.981+j*1.53,f.w,.019,grey,.033)
      const u=f.w*.5
      f.box(u,10.379,.819,.826,.127,cream,.071,A.dressed)
      f.panel(u-.316,10.068,.632,.637,coal,.145)
      f.panel(u-.252,10.124,.503,.529,glass,.149,A.reflection)
      if(i%2!==0&&i!==1)f.panel(u-.23,5.774,.46,.484,metal,.052,A.sash)
    }
  }
  ringEntry(b,x,z,south,near)
  ringEntry(b,x,z,north,near)
  function norm(a){return a>0?a:a+TAU}
  for(const [a,d,c,e] of [
    [[-317.982,935.531],[-310.664,933.893],[-308.586,945.056],[-315.69,946.83]],
    [[-291.722,932.43],[-285.89,930.992],[-283.581,942.091],[-290.631,944.062]]
  ]){
    const R=[a,d,c,e]
    b.surface([R],7.66,slate,A.roof)
    for(const [p,v] of [[d,a],[e,c]])crossGlass(b,elevation(b,p,v),near,7.624,.078,true)
  }
}

// Carved gables and the glazed roundel on the old museum wall.
function steps(f,u,y,w,near){
  const n=7,L=w/n
  for(let j=-3;j<=3;j++){
    const h=(4-Math.abs(j))*1.36
    f.box(u+j*L,y+h*.5,L+.005,h,.58,red,-.202,A.bond,3.442)
    f.box(u+j*L,y+h+.031,L+.156,.195,.854,ash,-.159,A.dressed)
    if(near&&Math.abs(j)<3){
      const U=u+j*L
      f.box(U-L*.44,y+h*.5,.188,h,.196,cap,.151,A.bond)
    }
  }
  const C=0xb6c1af
  for(let j=0;j<14;j++){
    const t=j*TAU/14,s=(j+1)*TAU/14
    f.beam(u+.841*cos(t),y+2.013+.842*sin(t),u+.841*cos(s),y+2.013+.842*sin(s),.264,rose,.124)
  }
  f.arch(u,y+1.299,1.433,1.433,.683,glass,.131,A.reflection,8)
  for(const s of [-1,1]){
    f.beam(u-.663,y+2.019,u+.663,y+2.019,.087,C,.183)
    f.beam(u+.617*s,y+1.586,u-.617*s,y+2.419,.071,C,.179)
  }
  f.beam(u,y+1.271,u,y+2.711,.079,C,.181)
}
function palace(b,q,near){
  const H=11,f=front(b,q,16),P=q.ring
  const ring=[...P.slice(10,20)]
  b.extrude(ring,-.08,H+.08,red,A.bond,3.477,leadColor)
  const center=f.pt(f.w*.5,-15.483)
  ridge(b,...center,f.w+.943,31.431,f.angle,H,6.151,slate,red,A.roof,6.418)
  ridge(b,...center,32.218,15.877,f.angle+PI*.5,H+.023,5.413,tint(slate,.942),red,A.roof,1.868)
  for(const i of [10,11,12,13,14,15,16,17,18]){
    const g=front(b,q,i),W=g.w
    if(i>10&&i<15)continue
    g.lip(W*.5,.497,W+.169,1.037,.186,ash)
    g.lip(W*.5,1.039,W+.214,.146,.271,rose)
    for(const y of [5.477,10.316,H-.109]){
      g.lip(W*.5,y,W+.336,.277,.311,cap)
      if(near)g.lip(W*.5,y+.117,W+.493,.121,.409,stone,.016,true)
    }
    const N=Math.max(1,round(W/3.384))
    const d=W/N
    for(let k=0;k<N;k++){
      const u=d*(k+.5)
      const wide=i===16&&Math.abs(u-W*.5)<4.817
      for(let j=0;j<2;j++){
        const w=min(d*.698,wide?2.151:1.524)
        const y=1.79+4.556*j,h=j?3.058:2.897,r=w*.424
        casement(g,u,y,w,h,near,rose,r,.062,k+j*2,1)
        if(near){
          g.box(u,y+h-r-.029,w,.091,.106,cream,.108)
          for(const s of [-1,1])g.box(u+w*.166*s,y+(h-r)*.5,.047,h-r,.091,cream,.102)
        }
      }
      if(near){
        g.box(u-d*.5,5.696,.28,9.231,.184,brick,.026,A.bond)
        for(let l=0;l<4;l++)g.box(u+d*(l-1.5)*.24,10.694,.185,.255,.237,cap,.084,A.bond)
      }
    }
    if(i===15||i===16||i===17)steps(g,i===15?W*.626:W*.5,H,11.912,near)
  }
  // Polygonal turret at the north-west corner, not a second tower
  // invented to make the elevation symmetrical.
  const x=-286.428,z=917.973,V=4.484
  lathe(b,x,z,[[.039,V+.076],[1.132,V+.04,ash,A.dressed],[1.232,V,stone,A.dressed],[14.366,V],[14.573,V+.113,cap],[14.814,V+.244,stone,A.dressed]],
    red,A.bond,12)
  lathe(b,x,z,[[14.779,V+.37],[15.224,V+.28],[15.497,V-.018],[20.042,.903],[20.346,.797],[20.601,.711],[24.674,.082]],green,A.copper,near?24:12)
  b.post(x,24.313,z,1.783,.046,coal,6,.026)
  sphere(b,x,24.777,z,.207,.241,.205,brass,4)
  for(let j=0;j<12;j++){
    const p=from(x,z,j*PI/6,0,V),r=from(x,z,(j+1)*PI/6,0,V)
    const t=elevation(b,p,r)
    for(let k=0;k<3;k++){
      t.lip(t.w*.5,1.21+4.282*k,t.w+.145,.141,.174,rose)
      casement(t,t.w*.5,2.017+4.239*k,1.114,k===2?2.183:2.473,near,cap,.513,.062,k+j,1)
    }
  }
}
export function library(b,q,near){
  calendar(b,q,near)
  cylinder(b,q,near)
  palace(b,q,near)
}
export function libraryTables(data,nav,claim,q){
  tables(data,nav,claim,q,'Novell · Kung Oscars väg',cafe=>{
    cafe(3,[9.449,12.711,15.944],[7.642,17.716],0xd4b992,null,0x6a4836,1.869)
  })
}
