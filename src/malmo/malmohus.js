// Malmöhus. The gate and stair tower, two artillery towers, the original
// residence and the later museum galleries meet on one surveyed plan.
// Draw each side on its own actual edge. The two courts and the three
// ground passages remain open at every detail level.
import {from,tint,loops,length} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,lathe,ridge,frustum,sphere} from './detail.js'
import {arcadeDeck} from './arcades.js'
import {front,casement,flag,pane} from './heritage.js'
import {sconce} from './streetcraft.js'

const {sin,cos,PI,max,min,round,abs,hypot}=Math
const black=0x202426,sill=0x947a62,floor=0x786959,coal=0x25231e,
  copper=0x71948a,rim=0x3e5b54,iron=0x353330,pale=0xe6d9bb,
  mortar=0xb69378,rose=0xb9705c,blood=0x82311f,wine=0x55221c,
  flax=0xceb997,light=0xf5ebca,stone=0xb99c7e,brick=0xd3a79b,
  darkBrick=0xb38678,old=0xd09c89,dress=0x786559,white=0xf3eee2,
  straw=0xad8252,slate=0x494941,brass=0xb09050
const cornice=8.034
const courtyard=(b,q,i)=>{
  const ring=q.poly[1]
  return elevation(b,ring[(i+1)%ring.length],ring[i])
}
function masonry(f,y,h,c=brick,v=.013){
  f.panel(0,y,f.w,h,c,v,A.bond,[0,(y+.7)/3.882,f.w/3.882,(y+h+.7)/3.882])
}
function substrate(b,q,near,c=brick,H=cornice){
  const y=q.pass?.height||-.083
  if(q.pass)arcadeDeck(b,q,near,c,A.bond)
  for(const r of q.poly)loops(r,(a,t)=>{
    b.wall(t,a,y,H-y,c,A.bond,[0,(y+.7)/3.882,length(a,t)/3.882,(H+.7)/3.882],.694)
  })
  b.surface(q.poly,H,slate,A.roof,3.8)
}
// A slotted embrasure with a deeply stepped reveal and splayed interior.
function slot(f,u,y,w,h,near,glass=false,v=.074){
  const x=u-w/2
  f.panel(x,y,w,h,0x211c1b,v)
  if(!near)return
  f.panel(x+.056,y+.043,w-.112,h-.086,glass?0x99a6a4:0x362a21,v+.013,glass?A.reflection:-1)
  f.lip(u,y-.042,w+.16,.088,.109,sill,v-.038)
  f.lip(u,y+h+.063,w+.16,.126,.14,0x75392e,v-.042,true)
  for(const d of [-1,1])f.box(u+d*w*.53,y+h*.5,.061,h+.069,.112,0xa8634f,v+.01)
}
function lights(f,u,y,w,h,i,near,inside=false){
  const o=inside?.148:.055
  f.panel(u-w*.5-.093,y-.083,w+.186,h+.185,wine,o)
  f.panel(u-w*.5,y,w,h,0xb5b7b0,o+.019,A.sash,pane(i+(inside?3:1),i%3))
  f.lip(u,y+h+.164,w+.429,.181,.235,blood,o-.04,true)
  if(!near)return
  f.lip(u,y-.084,w+.294,.122,.202,stone,o-.034,true)
  f.box(u,y+h*.5,.117,h+.137,.117,0xc0ad8e,o+.064)
  f.box(u,y+h*.624,w+.069,.094,.133,0xd3bfa4,o+.071)
  for(const d of [-1,1]){
    f.box(u+d*(.5*w+.047),y+h*.5,.137,h+.156,.124,0x914334,o+.109)
    f.panel(u+d*w*.255-.022,y,.041,h,0x423e33,o+.05)
    if(i%3!==0)f.panel(u+d*w*.242-.119,y+h-.164,.238,.084,0xd9bf9f,o+.06)
  }
  for(const t of [.237,.443,.818])f.panel(u-w*.485,y+t*h,w*.97,.047,0x493f3a,o+.062)
  for(const d of [-1,1])f.box(u+d*(w*.5+.117),y+h*.657,.18,.108,.089,blood,o+.126)
}
function blind(b,f,u,y,w,h,near,v=.288){
  const top=y+h,cut=top-.88*w,d=w*.5,edge=0x982e21
  function niche(x,Y,span,V,c){
    f.panel(x-span,Y,2*span,cut-Y,c,V)
    b.face(f.at(x-span,cut,V),f.at(x+span,cut,V),f.at(x,cut+span*1.76,V),null,c)
  }
  niche(u,y,d,v,0x542a24)
  niche(u,y+.105,d*.723,v+.021,0xb87553)
  for(const s of [-1,1]){
    f.beam(u+s*d,cut,u,top+.035,.098,edge,v+.13)
    if(near){
      f.box(u+s*(d+.044),.5*(y+cut),.085,cut-y,.108,0x934032,v+.095)
      f.beam(u+s*(d-.092),cut,u,top-.179,.053,0xda9a72,v+.027)
    }
  }
  f.lip(u,y-.044,w+.139,.084,.093,blood,v)
}
// Blind tracery is carved in the high cheek of the stepped gable. The
// shoulder courses rise above the sloping roof and return over its ends.
function stepped(b,f,H,n,dY,near,side=false){
  const g=f.w/n,rd=.282
  for(let i=0;i<n;i++){
    const u=g*(.5+i),k=min(i,n-1-i)
    const h=(k+1)*dY
    f.box(u,H+h*.5,g+.008,h,rd,i%3===0?brick:old,.045,A.bond,3.89)
    f.box(u,H+h+.057,g+.095,.123,.451,0x9a583f,.047)
    if(!side)blind(b,f,u,H-.759,g*.684,h+.557,near,.214)
    else if(k>0)blind(b,f,u,H+.062,g*.62,h-.501,near,.224)
  }
}
function guardArch(b,f,u,h,near){
  // The barrel soffit meets the mapped clear width at each side. Do not
  // put an opaque window or simulated door across this opening.
  const dx=1.592,spring=h-1.397
  for(let i=0;i<16;i++){
    const p=j=>f.at(u-dx*cos(PI*j/16),spring+1.404*sin(PI*j/16),.024)
    const a=p(i),c=p(i+1)
    b.face(a,c,[c[0],h+.03,c[2]],[a[0],h+.03,a[2]],0x693128)
  }
  f.voussoirs(u,spring,dx,1.416,.223,0xb1694b,.118,17)
  f.voussoirs(u,spring,dx+.212,1.642,.174,0x87432c,.188,17)
  f.voussoirs(u,spring,dx+.397,1.826,.191,0xb25e41,.14,17)
  for(const s of [-1,1]){
    const x=u+s*1.861
    f.box(x,spring*.5,.477,spring,.317,0xb78d76,.073,A.dressed,2.38)
    f.box(x,spring-.013,.661,.169,.441,0x92573e,.119)
    f.box(x,.169,.659,.329,.461,dress,.118,A.dressed)
    if(!near)continue
    for(let i=0;i<4;i++)f.panel(x-.204,.433+i*.455,.396,.193,i%2?stone:0xa78672,.264,A.dressed)
    f.line(u+s*2.452,2.329,.098,u+s*2.452,4.059,.098,.053,iron,5)
    for(const y of [2.403,3.234,3.782])f.box(u+s*2.452,y,.168,.17,.25,black,.063)
  }
}
function gate(b,q,near){
  const f=front(b,q,8),u=f.w/2,H=13.95
  const sideA=elevation(b,f.pt(0,-8.937),f.pt(0,0))
  const sideB=elevation(b,f.pt(f.w,0),f.pt(f.w,-8.937))
  const back=elevation(b,f.pt(f.w,-8.937),f.pt(0,-8.937))
  f.box(u,(cornice+H)*.5,f.w-.058,H-cornice,8.925,brick,-4.471,A.bond,3.887)
  for(const g of [sideA,sideB,back]){
    masonry(g,cornice,H-cornice,old,.036)
    for(const x of [1.223,g.w-1.223]){
      slot(g,x,H-2.389,.422,1.129,near,true,.076)
    }
    g.lip(g.w/2,H-.075,g.w+.263,.185,.207,blood,.017,true)
  }
  for(const g of [back,f]){
    masonry(g,q.pass.height,H-q.pass.height,brick,.047)
    stepped(b,g,H,7,1.324,near)
    for(const s of [-1,1]){
      const x=u+s*2.064
      blind(b,g,x,H-5.354,.756,4.288,near,.075)
      slot(g,x,H-4.726,.362,.863,near,false,.192)
      slot(g,x,H-2.537,.362,.742,near,true,.192)
      g.box(u+s*2.887,6.113,.104,1.834,.21,iron,.082)
    }
    for(const y of [4.689,7.216,7.433,12.681]){
      g.lip(u,y,g.w+.056,.102,.123,y===7.433?stone:blood,.038,true)
    }
    lights(g,u,9.255,1.267,2.201,1,near,true)
  }
  ridge(b,...f.pt(u,-4.469),9.065,f.w+.239,f.angle+PI/2,H,4.121,0xcc9281,blood,A.pantile)
  const [a,c]=q.pass.cuts[8][0],x=(a+c)*.5
  guardArch(b,f,x,q.pass.height,near)
  // The back wall is not parallel with the tower front. Project both
  // corners of the portal onto the narrow return in the court.
  const t=courtyard(b,q,13)
  guardArch(b,t,t.w*.52,q.pass.height,near)
  for(const s of [-1,1]){
    f.box(x+s*1.024,5.899,.205,1.957,.287,0x954e37,.159)
    slot(f,u+s*1.583,5.16,.393,.959,near,false)
    if(near)sconce(b,f,u+s*2.698,3.072,.624)
  }
  f.box(x,5.854,1.923,1.886,.151,wine,.13)
  f.box(x,5.938,1.658,1.681,.106,0xcba078,.233,A.dressed,2.8)
  f.lip(x,6.819,2.444,.153,.391,flax,.038,true)
  f.lip(x,4.941,2.349,.148,.35,blood,.039,true)
  for(const s of [-1,1]){
    const U=x+s*.378
    f.box(U,5.778,.525,.667,.091,s>0?0xc45532:0x405661,.332)
    f.beam(U-.203,5.538,U+.204,5.906,.103,brass,.413)
    for(let j=0;j<3;j++)f.box(U+(j-1)*.142,6.223,.116,.176,.144,brass,.388)
  }
  f.sign(x,6.332,1.194,.244,'1542','#67483a','#edd3a2',.322,'bold',27)
  if(near){
    for(let j=1;j<=6;j++){
      const v=-j*1.197
      f.voussoirs(x+.045*j,2.53,1.586,1.209,.09,blood,v,12)
      for(const s of [-1,1])f.box(x+s*1.59+.049*j,1.342,.091,2.61,.111,0x734234,v)
    }
    // Uneven remnants of the chalk bands within the red brick.
    for(const s of [-1,1]){
      const side=s<0?sideA:sideB
      for(const y of [4.51,4.89,5.162,5.489])side.panel(.12,y,side.w-.24,.123,stone,.084)
    }
  }
}

function palace(b,q,near){
  const f=front(b,q,10)
  const H=15.161,w=f.w,s=f.w/14
  f.box(27.475,(H+cornice)*.5,55.268,H-cornice,11.632,brick,-5.875,A.bond,3.913)
  // Narrow link between gate and residence, above the Wega doorway.
  f.box(60.19,10.06,9.326,4.114,6.332,darkBrick,-3.117,A.bond,4.001)
  ridge(b,...f.pt(60.22,-3.204),9.489,6.629,f.angle,12.077,2.053,0xaa7365,blood,A.pantile)
  ridge(b,...f.pt(27.459,-5.857),55.322,12.101,f.angle,H,5.542,0xb27561,0xaf5844,A.pantile)
  const west=elevation(b,f.pt(55.116,0),f.pt(55.116,-11.647))
  const east=elevation(b,f.pt(-.188,-11.647),f.pt(-.188,0))
  for(const g of [east,west]){
    masonry(g,8.086,H-8.086,brick,.087)
    stepped(b,g,H,9,1.365,near,true)
    for(const i of [1,3,5,7]){
      const u=g.w*i/9+.671
      lights(g,u,10.626,1.02,2.136,i,near,true)
      slot(g,u,14.007,.426,.807,near,true,.161)
    }
  }
  f.panel(0,.098,55.168,H-.084,brick,.038,A.bond,[0,.2,55.168/4.002,(H+.703)/4])
  f.panel(55.168,.082,w-55.168,12.014,darkBrick,.036,A.bond,[0,.2,(w-55.168)/4,3.2])
  f.panel(.167,.081,w-.172,1.598,0x927c6a,.057,A.dressed,[.1,0,w/3.15,.569])
  for(const y of [2.28,2.54,2.769,3.572,5.628,5.937,6.239,8.883]){
    const a=1.234+((y*756)%11),len=35+((y*11)%16)
    f.panel(a,y,len,.138,(a<5?mortar:stone),.061,A.dressed,[0,0,len/3.05,.05])
  }
  f.lip(27.588,H-.11,55.301,.182,.264,0x573125,.05,true)
  f.lip(27.588,H-.396,55.169,.119,.162,0x965840,.034,true)
  for(let i=0;i<14;i++){
    const u=s*(i+.504),Y=i===12||i===13?9.474:10.056
    lights(f,u,Y,1.677,i>=12?1.939:2.883,i,near,false)
    if(i<12){
      slot(f,u,13.835,.583,.545,near,true,.071)
      if(i%4!==2)lights(f,u+(i%3)*.286,6.216,1.123,1.561,i+3,near,false)
    }
    if(i%3!==2)slot(f,u-.515,2.041,.542,.843,near,i%2===1,.123)
    if(i%4===0||i===13){
      const U=u-1.6
      f.box(U,6.186,.104,11.891,.139,0x463b34,.097)
      f.line(U,12.052,.124,U+.243,12.567,.19,.075,black)
      f.box(U+.243,13.818,.138,2.576,.177,black,.158)
    }
    if(near){
      for(const x of [u-1.388,u+1.452]){
        f.box(x,9.603,.087,.625,.102,black,.118)
        f.box(x,9.64,.269,.079,.098,black,.117)
      }
      if(i<12&&!(i%2)){
        const k=u+.413
        f.box(k,H+1.218,1.089,1.885,1.01,darkBrick,-1.153,A.bond)
        f.panel(k-.347,H+.414,.695,.965,light,-.618,A.frame,pane(i+4))
        ridge(b,...f.pt(k,-1.106),1.217,1.337,f.angle+PI/2,H+1.477,.652,0x6a4940,clayTone,A.pantile)
      }
    }
  }
  for(const u of [4.496,16.245,32.8,46.26]){
    f.box(u,H+4.951,.794,3.724,1.208,old,-5.431,A.bond,2.813)
    f.box(u,H+6.758,1.044,.249,1.468,rose,-5.431)
    f.box(u,H+6.948,.987,.195,1.356,blood,-5.431)
  }
  for(const i of [5,9]){
    const g=courtyard(b,q,i),n=i===9?5:6
    masonry(g,.095,H-.133,0xd1a199,.035)
    g.lip(g.w*.5,H-.179,g.w,.199,.137,wine,.023,true)
    g.lip(g.w*.5,.436,g.w,.849,.143,dress,.014)
    for(let j=0;j<n;j++){
      const u=g.w*(j+.5)/n
      lights(g,u,10.357,1.658,2.431,j+3,near,true)
      lights(g,u,5.715,1.311,2.193,j,near,true)
      if(j%2)slot(g,u-.111,1.093,.568,.831,near,true)
      else casement(g,u,1.132,1.045,1.59,near,stone,.134,.152,j)
      slot(g,u,14.036,.574,.574,near,true)
    }
  }
  // Existing recesses 6–8 surround the square Renaissance stair tower.
  const tower=courtyard(b,q,7),L=tower.w
  const p=tower.pt(L*.5,-2.165)
  tower.box(L*.5,12.807,L-.052,9.607,4.365,old,-2.197,A.bond,3.619)
  for(const i of [6,7,8]){
    const g=courtyard(b,q,i)
    masonry(g,.028,17.598,0xd8ae9a)
    g.lip(g.w*.5,8.056,g.w+.179,.181,.137,mortar,.03,true)
    g.lip(g.w*.5,16.807,g.w+.327,.336,.208,0xa7553b,.046,true)
    g.lip(g.w*.5,17.569,g.w+.544,.23,.297,0x713421,.055,true)
    for(const y of [5.004,10.41,14.424])lights(g,g.w*.5,y,1.073,1.905,3*i,near,true)
  }
  frustum(b,...p,L+.624,5.281,tower.angle,17.681,2.619,1.486,1.181,copper,A.copper)
  frustum(b,...p,1.486,1.181,tower.angle,20.299,.807,.099,.099,rim,A.copper)
  b.post(p[0],20.822,p[1],1.382,.052,iron,6,.037)
  sphere(b,p[0],21.516,p[1],.189,.202,.189,brass)
  const u=L*.5
  tower.arch(u,.067,2.386,3.581,1.172,blood,.066)
  tower.arch(u,.134,2.067,3.223,1.024,0x51392b,.087,A.oak)
  tower.voussoirs(u,2.265,1.058,1.061,.281,flax,.242,13)
  for(const d of [-1,1]){
    tower.box(u+d*1.127,1.17,.302,2.279,.297,stone,.122)
    tower.box(u+d*.067,1.747,.067,3.098,.159,iron,.118)
    for(const y of [.612,1.78,2.341])tower.box(u+d*.52,y,.824,.089,.073,iron,.125)
  }
  tower.lip(u,.136,3.12,.213,.548,dress,.013)
  if(near)sconce(b,tower,u-1.794,2.085)
}
const clayTone=0x954939

function bastion(b,x,z,r,high,near){
  const N=near?40:24,H=high?11.157:9.848,peak=high?4.575:1.858
  const surface=high?0xbb745f:0xc57964
  lathe(b,x,z,[[-4.302,r-.196],[.428,r+.024,0x745d50,A.dressed],
    [1.328,r+.186,0x886354,A.dressed],[1.468,r,sill],[H-.691,r,surface,A.plaster],
    [H-.614,r+.197,0xaa6958],[H-.54,r+.293,blood],[H-.137,r+.293,0xc17b62],
    [H,r+.424,rim],[H+.317,r+.371,copper],[H+peak,.336,copper,A.copper],
    [H+peak+.108,0,rim]],rose,A.plaster,N,1,0,3.287)
  // Individual stone cheeks, square ports and tapering radial seams.
  const bays=high?7:9
  for(let i=0;i<bays;i++){
    const t=i*2*PI/bays+(high?.096:-.071)
    const xy=d=>from(x,z,t,d,r+.032)
    const f=elevation(b,xy(-1.5),xy(1.5))
    for(const y of [2.44,H-4.311]){
      const upper=y>4
      f.box(1.5,y,1.627,1.353,.215,0xa96d56,-.052,A.plaster,2.599)
      f.panel(.898,y-.546,1.207,1.143,dress,.102,A.dressed)
      f.arch(1.5,y-.472,.973,.959,.204,black,.131)
      if(!near)continue
      f.panel(1.173,y-.201,.654,.349,upper?0x40342c:0x493932,.155)
      for(const d of [-1,1])f.beam(1.5+d*.319,y-.203,1.5+d*.464,y-.442,.048,0x927763,.157)
      f.lip(1.5,y-.571,1.56,.127,.258,rose,-.044,true)
    }
    if(high&&i===5)f.box(1.5,H-.715,1.119,1.542,1.097,0x815341,-5.755,A.bond)
  }
  if(near)for(let i=0;i<N;i++){
    const a=i*PI*2/N
    b.link([x+.251*cos(a),H+peak+.066,z+.251*sin(a)],
      [x+(r+.355)*cos(a),H+.364,z+(r+.355)*sin(a)],.038,rim,4)
  }
  b.post(x,H+peak+.059,z,high?1.731:.321,.108,copper,8,.041)
}

function gallery(f,near,n,H=cornice,vertical=false){
  masonry(f,.097,H-.112,0xad806f)
  f.lip(f.w/2,.407,f.w,.732,.094,0x80695d,.022)
  f.lip(f.w/2,H-.083,f.w+.077,.127,.148,slate,.022,true)
  const space=f.w/n
  if(vertical){
    for(let i=0;i<n;i++){
      const u=(i+.5)*space,w=min(1.09,space*.613)
      f.panel(u-.5*w-.104,1.016,w+.208,5.219,wine,.056)
      f.panel(u-.5*w,1.098,w,4.981,0x7d9191,.082,A.reflection)
      if(!near)continue
      f.box(u,3.588,.06,5.075,.068,black,.115)
      for(let j=1;j<=6;j++)f.box(u,1.024+j*.733,w+.045,.069,.061,steel,.096)
      f.lip(u,1.024,w+.149,.134,.159,flax,.036,true)
    }
  }else{
    for(let i=0;i<n;i++){
      const u=(i+.5)*space
      for(const y of [1.476,4.854]){
        const w=min(2.016,space*.67)
        f.panel(u-.5*w-.06,y-.06,w+.12,1.857,wine,.056)
        f.panel(u-.5*w,y,w,1.729,0x99a49b,.073,A.reflection)
        if(near){
          f.lip(u,y-.073,w+.129,.083,.162,sill)
          for(const d of [-1,1])f.box(u+d*w*.189,y+.838,.038,1.75,.072,coal,.099)
          f.box(u,y+1.228,w,.048,.077,black,.107)
        }
      }
    }
  }
}
function museum(b,q,near){
  for(const [i,n] of [[13,16],[14,3],[16,12],[18,10],[21,9],[22,4],[23,2]]){
    gallery(front(b,q,i),near,n,cornice,i===18||i===23)
  }
  for(const [i,n] of [[2,6],[3,15],[4,10]]){
    gallery(courtyard(b,q,i),near,n,cornice,i===4)
  }
  const f=courtyard(b,q,1)
  const [X,Z]=f.pt(12.599)
  const u=(12.599+(-754.2-X)*cos(f.angle)-(454.92-Z)*sin(f.angle))
  masonry(f,.06,cornice-.074,darkBrick)
  const width=10.412
  f.lip(f.w*.5,7.912,f.w,.186,.147,slate)
  for(const x of [3.311,21.11]){
    f.panel(x-2.898,.787,5.796,5.088,brown,.065)
    f.panel(x-2.768,.946,5.538,4.747,glass,.085,A.reflection)
    for(let i=0;i<=6;i++){
      f.box(x-2.799+i*.933,3.371,.077,4.926,.106,iron,.131)
    }
    for(const y of [1.918,3.351,4.412])f.box(x,y,5.606,.072,.077,iron,.123)
    f.lip(x,.836,5.923,.156,.224,0x918270,.021)
    if(!near)continue
    for(const s of [-1,1]){
      const U=x+s*1.223
      f.panel(U-.736,1.298,1.483,2.073,s<0?0x4c6763:0x9b442f,.164)
      f.sign(U,2.872,1.382,.302,s<0?'SLOTTET':'MUSEUM','#211f1f','#fff9da',.174,'bold',19)
      f.panel(U-.5,1.619,1.031,.076,flax,.175)
    }
  }
  f.panel(u-width*.5,.123,width,6.657,0x884331,.086,A.bond,[0,.037,3.572,1.977])
  f.panel(u-4.512,.264,9.024,4.231,0x303636,.092)
  f.lip(u,3.723,10.663,.244,1.882,0x635c50,.041,true)
  f.lip(u,3.908,10.819,.129,1.919,copper,.039,true)
  f.sign(u,4.911,8.811,.687,'MALMÖ MUSEUM','#00000000','#fff5dc',.263,'bold',44)
  for(let i=-1;i<=1;i++){
    const x=u+i*2.886
    f.panel(x-1.325,.297,2.651,3.465,0x7f989a,.152,A.reflection)
    f.box(x,2.987,2.806,.108,.122,coal,.212)
    for(const d of [-1,1]){
      f.box(x+d*1.358,1.876,.096,3.263,.132,black,.182)
      f.box(x+d*.042,1.616,.057,2.714,.127,dress,.204)
      f.box(x+d*.154,1.334,.062,.884,.091,zinc,.282)
      if(near){
        f.box(x+d*.695,.509,1.288,.362,.084,0x554636,.191)
        for(let j=0;j<5;j++)f.panel(x+d*.672+j*.213-.463,1.516,.109,.051,pale,.203)
      }
    }
  }
  for(const s of [-1,1]){
    f.box(u+s*4.667,1.838,.267,3.658,.29,rim,1.528)
    f.box(u+s*4.667,.254,.583,.498,.617,stone,1.528,A.dressed)
  }
  f.lip(u,.087,9.135,.121,1.985,dress,.023)
  f.lip(u,.199,8.856,.104,1.522,stone,.022)
  // Modest height changes between the modern brick ranges, with roof
  // lanterns projecting over the deep southern exhibition galleries.
  const g=front(b,q,16)
  for(let i=0;i<4;i++){
    const u=(i+.5)*g.w/4
    g.box(u,8.435,7.412,.794,7.618,0x664a41,-10.193)
    frustum(b,...g.pt(u,-10.193),7.773,7.776,g.angle,8.789,1.434,2.087,2.147,copper,A.copper)
    if(near){
      for(const s of [-1,1]){
        g.panel(u-3.512,8.233,7.037,.532,0x899899,-10.193+s*3.823,A.reflection)
        for(let j=-4;j<=4;j++)g.box(u+j*.852,8.469,.067,.634,.074,steel,-10.193+s*3.857)
      }
    }
  }
}
const brown=0x5a3628,glass=0x819194,zinc=0xb6bbb2,steel=0x404141

function breastwork(f,near,length=3.061){
  const n=round(f.w/length)
  f.lip(f.w*.5,cornice-.062,f.w+.038,.189,.201,blood,.021,true)
  f.lip(f.w*.5,cornice-.384,f.w,.117,.156,0xa34b38)
  for(let j=0;j<n;j++){
    const u=(j+.5)*f.w/n
    slot(f,u,5.801,.489,1.028,near,false,.046)
    if(near)f.box(u,5.641,.702,.167,.122,0xb98d72,.072)
  }
}
function fort(b,q,near){
  substrate(b,q,near,brick)
  gate(b,q,near)
  palace(b,q,near)
  museum(b,q,near)
  bastion(b,-810.607,437.316,11.233,true,near)
  for(const k of [5,6,25,27])breastwork(front(b,q,k),near)
  const f=courtyard(b,q,0)
  for(const y of [1.034,4.472]){
    for(let j=0;j<4;j++)lights(f,f.w*(j+.5)/4,y,1.977,2.261,j,near,true)
  }
  f.lip(f.w*.5,3.804,f.w,.152,.168,black)
  f.sign(f.w*.5,3.667,3.615,.661,'WEGA','#302521','#eedbc4',.277,'bold',34)
  for(const s of [-1,1])sconce(b,f,f.w*.5+s*2.314,3.212)
  for(const [i,o] of [[0,.5],[1,1.9]]){
    const g=front(b,q,6)
    flag(b,...g.pt(g.w-o,-1.685),13.472,i?0xf9f6e8:0x1767a0,g.angle,2.456)
  }
}
function galleryPort(b,q,near){
  substrate(b,q,near,0xcb9584)
  for(const i of [0,1,3,4])breastwork(front(b,q,i),near)
  if(near)for(const i of [1,3]){
    const f=front(b,q,i)
    for(let j=1;j<5;j++)slot(f,j*f.w/5,1.903,.288,.951,near,false)
  }
}
export const castleHouses={
  270431:fort,
  449445:arsenal,
  364123:(b,q,n)=>bastion(b,-653.883,373.678,12.418,false,n),
  361798:galleryPort
}

// The former arsenal across Malmöhusvägen. Symmetrical military-classicist
// elevations, a granite water table, painted shutters and a copper roof.
function arsenal(b,q,near){
  const f=front(b,q,3),H=8.041,W=f.w,Z=16.09
  const red=0xb85e44,dark=0x9a4634,leaf=0x302d28
  b.surface(q.poly,H,dark,A.plaster)
  for(const k of [0,1,2,3]){
    const g=front(b,q,k),n=k%2?13:5
    g.panel(0,.01,g.w,H,red,.001,A.plaster,[.07,.05,g.w/4,H/4])
    g.panel(0,-.136,g.w,.753,0x897d6d,.045,A.granite,[0,0,g.w/2,.287])
    g.lip(g.w/2,H-.138,g.w+.199,.243,.254,0x7d392c,.023,true)
    g.lip(g.w/2,H-.345,g.w+.119,.088,.173,dark)
    g.lip(g.w/2,4.031,g.w,.118,.123,dark)
    for(let i=0;i<n;i++){
      const u=g.w*(i+.5)/n
      const entry=k%2&&(i===6||i===2||i===10)
      if(entry){
        const l=2.477
        g.arch(u,.123,l,3.289,.859,0x1d1b19,.092)
        if(near){
          g.voussoirs(u,2.553,l/2,.859,.179,dark,.164,14,A.plaster)
          g.arch(u,.201,l-.27,2.992,.739,k===3&&i===6?0x929896:0x282522,.114,
            k===3&&i===6?A.reflection:A.oak)
          for(const d of [-1,1]){
            g.box(u+d*1.325,1.462,.185,2.192,.174,dark,.04,A.plaster)
            if(k===3&&i===6){
              g.box(u+d*1.043,1.558,.081,2.646,.114,black,.142)
              g.box(u+d*.119,1.237,.041,.519,.063,brass,.222)
            }else{
              for(let j=0;j<4;j++)g.box(u+d*(.18+.239*j),1.344,.023,2.386,.025,black,.138)
            }
          }
          g.box(u,1.758,.079,2.939,.091,black,.116)
          g.box(u,2.494,l-.147,.144,.082,black,.136)
          g.lip(u,.143,l+.615,.207,.742,sill)
          g.lip(u,.081,l+.795,.119,1.035,stone)
        }
      }
      for(let j=entry?1:0;j<2;j++){
        const y=j?4.842:1.291,h=j?1.705:1.828,w=1.145
        g.panel(u-w/2-.078,y-.077,w+.156,h+.176,0x351e19,.06)
        g.panel(u-w/2,y,w,h,near?0xd4cdc1:0xd9d3ca,.079,A.sash,pane(i+j,j))
        for(const s of [-1,1]){
          const x=u+s*(w*.766+.071)
          g.panel(x-.293,y-.044,.586,h+.104,leaf,.08,A.oak)
          if(near){
            g.box(x,y+h/2,.597,h+.06,.096,leaf,.069,A.oak,1.482)
            g.box(u+s*w*.511,y+h*.51,.066,h+.107,.084,0x292624,.116)
            for(const l of [.15,.849]){
              g.box(x,y+h*l,.544,.051,.035,0x161b1b,.126)
            }
          }
        }
        if(near){
          g.lip(u,y-.074,w+.245,.109,.216,0x877363)
          g.box(u,y+h*.63,w+.041,.06,.073,iron,.104)
          g.box(u,y+h/2,.062,h,.053,iron,.108)
        }
      }
    }
    if(near){
      for(const u of [.231,g.w-.231])g.box(u,4.016,.364,7.598,.166,dark,.076,A.plaster)
      for(const u of [.624,g.w-.624])g.line(u,.17,.22,u,7.912,.22,.059,steel)
    }
  }
  ridge(b,...f.pt(W*.5,-Z*.5),W+.381,Z+.334,f.angle,H,4.142,0x97ac92,red,A.copper,7.432)
  for(const u of [9.754,18.137,31.026,39.403]){
    f.box(u,11.917,1.017,2.345,.751,dark,-7.568,A.bond,3.971)
    f.box(u,13.053,1.266,.193,1.036,copper,-7.566,A.copper)
  }
  f.sign(W/2,3.813,6.169,.423,'KOMMENDANTHUSET','#00000000','#29211a',.203,'bold',27)
  if(near)for(const d of [-1,1])sconce(b,f,W/2+d*1.756,2.732)
}

