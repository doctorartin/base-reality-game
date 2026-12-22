// Malmö Opera, Fersens väg. The public forecourt faces north. The
// restaurant with its roof terrace sits to the west of the glazed foyer.
// Sight through the glass only, with the old exterior collision line intact.
import {from} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,lathe,ellipse} from './detail.js'
import {front,flag,pane} from './heritage.js'
import {crowdRail,fixture,tables,stream} from './streetcraft.js'
import {studio} from './park-bronzes.js'

const {PI,cos,sin,max,min,round}=Math
const black=0x232423,frame=0x394543,steel=0x858d87,tin=0xafafa4,brass=0xc5a672,
  white=0xe6e1d3,pale=0xd6cdb9,stone=0xb1aba1,grey=0x85817d,roof=0x636564,
  yellow=0xf5d697,oak=0x69472c,dark=0x36312c,glow=0xffe6a3,
  glass=0x718990,bronze=0x4a6154,dull=0x394b44

// A set of chandeliers and the curved balcony behind the bay mullions.
// Keep the stair, landing and visible ceiling at their own actual depths.
function foyer(b,f){
  const u=f.w*.5,W=f.w-2.6,H=12.305
  f.panel(1.151,.06,W+.301,H,0x684d3c,-13.603,A.oak,[0,0,9,3])
  for(const s of [-1,1])f.box(u+s*W*.5,6.392,.211,12.784,13.814,0x716757,-6.76)
  f.box(u,.034,W,.064,14,grey,-6.916,A.cast)
  f.box(u,H,W,.282,13.7,0xc0ad8e,-6.807,A.plaster,4,true)
  const l=4.662
  for(let i=0;i<34;i++){
    const x=(i+.5)/34-.5,d=5.646*(1-2.65*x*x),v=-12.363+d
    f.box(u+x*W,l-.249,W/34+.007,.44,d+1.37,pale,-13.698+(d+1.37)/2)
    f.box(u+x*W,l+.533,W/34+.04,.063,.061,brass,v+.037)
    f.box(u+x*W,l+.283,.032,.562,.046,dark,v)
  }
  for(const s of [-1,1])for(let i=0;i<23;i++){
    const v=-1.98-i*.306
    f.box(u+s*5.846,.157+i*.198,3.575,.208,.332,pale,v)
    if(i%2===0)for(const k of [-1,1]){
      f.box(u+s*5.846+k*1.72,.657+i*.198,.041,1.126,.041,brass,v)
      if(i<22)f.line(u+s*5.846+k*1.72,1.221+i*.198,v,u+s*5.846+k*1.72,1.62+i*.198,v-.61,.063,brass,4)
    }
  }
  for(let j=1;j<=7;j++){
    const x=u+(j-4)*5.479
    const v=j===4?-2.598:-3.336
    const [e,s]=f.pt(x,v)
    b.post(e,9.221,s,H-9.221,.033,brass,5)
    b.post(e,8.969,s,.266,1.207,brass,12,1.306,true)
    for(let i=0;i<10;i++){
      const a=i*PI/5,h=1.396-.491*(i%2)
      b.post(e+cos(a)*1.088,9.106-h,s+sin(a)*1.088,h,.088,i%2?0xf9cb73:glow,4)
    }
    for(const y of [2.28,7.86])f.box(x,y,3.503,.065,.247,glow,-13.31)
    f.box(x,6.247,.482,12.494,.546,0xc9bdaa,-5.684)
  }
  for(const y of [1.894,5.742,10.223])for(let j=0;j<20;j++){
    f.box(3.018+j*2.18,y,.081,.235,.127,0xffdda1,-12.24)
  }
  const [x,z]=f.pt(u,-2.298)
  b.post(x,.09,z,1.16,.437,stone,8,.35,true)
  const muse=studio(b,{x,z,a:f.angle},true,1.19,1.438)
  muse.bone([0,0,0],[0,.913,0],.245,.19,brass)
  muse.bone([0,.882,0],[-.044,1.426,0],.141,.249,brass)
  muse.oval(-.024,1.659,0,.148,.182,.145,brass)
  for(const s of [-1,1])muse.bone([s*.128,1.37,0],[s*.549,1.876,.088],.091,.055,brass)
}

function mainFront(b,f,near){
  const u=f.w*.5,W=f.w-3.13,H=12.551,k=1.565,n=22
  f.box(u,H-.183,f.w+.604,.393,.933,white,-.066)
  if(near){
    foyer(b,f)
    f.panel(k,.164,W,H-.532,0x9eaead,.046,'glass')
  }else{
    f.panel(k,.164,W,H-.532,0x99977c,.027,A.curtain,[0,0,3.922,1.754])
  }
  for(let j=0;j<2;j++){
    f.box(j?f.w-.818:.818,H/2,1.639,H,1.036,white,-.18,A.dressed,4.62)
    f.box(j?f.w-1.6:1.6,6.143,.127,12.275,.216,frame,.087)
  }
  f.panel(0,.01,f.w,.342,grey,.146)
  for(let j=0;j<=n;j++){
    const x=k+j*W/n
    f.box(x,(H-.302)*.5,j%2?.068:.136,H-.326,.211,j%2?frame:oak,.102)
    if(j%2===0&&near)f.box(x,7.902,.064,8.433,.072,0xb18a54,.243)
    if(j<n&&(j<5||j>=n-5))f.panel(x+.08,.322,W/n-.16,2.978,0x555443,.065,A.reflection)
  }
  for(const h of [2.618,3.488,6.042,8.957,11.882]){
    f.box(u,h,W,.107,.194,frame,.126)
    if(near)f.panel(k,h+.064,W,.037,brass,.226)
  }
  // With the entrance line on the original building, four pairs
  // of teak doors sit below the main freestanding light strip.
  const span=4*W/n
  for(let i=0;i<8;i++){
    const x=u+(i-3.5)*W/n,w=W/n
    f.panel(x-w*.5,.02,w,2.757,0x835837,.191,A.oak)
    f.panel(x-w*.5+.139,.236,w-.278,2.394,0x494a42,.201,A.reflection,pane(i))
    if(near)for(const s of [-1,1]){
      const p=x+s*.078
      f.box(p,1.361,.038,2.614,.047,oak,.252)
      f.line(p,.742,.283,p,1.43,.283,.021,brass,5)
      f.box(x+s*w*.25,1.092,w*.5-.064,.071,.032,0x8a6547,.251)
    }
  }
  const width=span*2+2.227
  f.lip(u,3.399,width,.37,2.634,white,.194,true)
  f.lip(u,3.514,width+.116,.083,2.831,steel,.078)
  f.box(u,3.984,13.282,1.221,.355,black,2.629)
  f.sign(u,3.423,12.34,1.072,'MALMÖ  OPERA','#1a1b1b','#fff5d8',2.815,'bold',41)
  if(near){
    for(let i=0;i<8;i++)f.box(u+(i-3.5)*W/n,3.204,.933,.035,.311,glow,1.826)
    for(const s of [-1,1]){
      f.box(u+s*10.47,1.647,1.88,2.718,.117,black,.499)
      const x=u+s*10.47
      f.panel(x-.861,.349,1.722,2.593,0x743538,.562)
      f.sign(x,2.587,1.695,.233,s>0?'OPERA':'MUSIKAL','#782534','#fff8ee',.566)
      for(let j=0;j<13;j++){
        const d=cos(.157*j)*.519
        f.beam(x-d,.531+j*.149,x+d,1.041+j*.102,.032,j%2?glow:white,.568)
      }
    }
  }
}

function annex(b,f,i,h,near){
  const u=f.w*.5,W=f.w,n=max(1,round(W/2.1)),bay=W/n
  // South workshop and administration wings have a much lower profile
  // than the fly tower. Recess each set of lights beneath a separate cap.
  f.lip(u,h-.028,W+.081,.193,.162,roof)
  f.panel(0,.01,W,.525,grey,.021,A.cast,[0,0,W/2,.27])
  if(i===6){
    f.panel(1.504,.211,W-3.008,4.918,oak,.049,A.oak,[0,0,6,1.3])
    f.lip(u,3.126,W-3.963,.218,1.87,white,.091,true)
    f.sign(u,3.46,6.875,1.124,'I N T I M A N','#463827','#fdf8e3',.081,'bold',32)
    for(let j=0;j<7;j++){
      const x=u+(j-3)*1.61
      f.panel(x-.797,.096,1.484,2.85,0xb09b7e,.122,A.retail,pane(5-j))
      f.box(x-.805,1.469,.086,2.952,.107,oak,.184)
      if(!near)continue
      f.box(x,2.42,1.49,.051,.035,oak,.151)
      if(j>=2&&j<=4)f.box(x,1.155,.036,.741,.111,brass,.162)
    }
    return
  }
  if(i===13||i===12){
    const c=i===13?5.656:2.182
    f.panel(.154,.445,W-.304,5.741,0x8c867a,.034,A.curtain,[0,0,n/4,1.21])
    f.box(u,3.117,W,.201,.451,frame,.127)
    for(let j=0;j<=n;j++){
      f.box(j*bay,3.531,.142,6.307,.275,oak,.093)
    }
    crowdRail(b,...f.pt(u,.28),f.angle,W,frame,h,.943,near)
    if(i===13){
      f.box(c,1.617,2.375,3.165,.181,oak,.185)
      f.panel(c-.957,.123,1.914,2.765,0x5d5e59,.282,A.reflection)
      f.sign(11.288,3.19,7.036,.76,'MALMÖ OPERA GRILL','#202622','#fff4da',.373,'normal',26)
      if(near){
        f.box(c,1.458,.098,2.912,.053,oak,.321)
        for(let j=0;j<5;j++)f.awning(2.328+j*4.74,5.889,4.479,1.466,.789,0x963c32)
      }
    }
    return
  }
  if(W<=2.4)return
  const side=i===15||i===11
  const levels=side?3:2
  for(let k=0;k<levels;k++){
    const y=.941+3.474*k
    if(i===16&&k<2&&near){
      f.box(u,y-.213,W,.088,.137,white,.075)
      for(let j=0;j<3;j++){
        const x=(j*14+9.416)*bay
        f.box(x,3.813,.094,7.636,.124,steel,.134)
      }
    }
    if(!near&&W>8){
      f.panel(.596,y,W-1.192,1.808,glass,.062,A.frame,[0,0,n*.256,.343])
      continue
    }
    for(let j=0;j<n;j++){
      const x=(j+.5)*bay
      const w=min(bay*.82,1.817)
      if((j+3)%14>=12||i===15&&j>=12&&j<=14&&k<2)continue
      const exit=j===3&&k===0&&(i===16||i===15||i===11)
      const y0=exit?.067:y,h=exit?2.798:1.824
      f.panel(x-w*.5-.058,y0-.054,w+.116,h+.113,oak,.039)
      f.panel(x-w*.5,y0,w,h,glass,.058,A.frame,pane(k*7+j))
      if(near){
        f.box(x,y0+.551*h,.052,h,.08,oak,.081)
        f.lip(x,y0-.062,w+.185,.078,.115,steel,.046)
      }
    }
  }
  if(i===15){
    // Service shutters at the workshop wing.
    const x=13.451*bay
    f.panel(x-2.655,0,5.318,5.322,frame,.09)
    f.lip(x,5.64,6.483,.267,1.538,tin,.061,true)
    if(near)for(let y=.44;y<5.281;y+=.449)f.box(x,y,5.264,.052,.09,grey,.125)
  }
}

export function operan(b,q,near){
  const a=front(b,q,14),w=a.w,u=w*.5,h=7.613
  b.surface([q.ring],h,roof,A.roof,3.684)
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i)
    if(i===14){mainFront(b,a,near);continue}
    const H=i===11||i===15?12.55:h
    if(i===15){
      f.panel(0,0,19.042,H,white,0,A.dressed,[0,0,5.274,3.812])
      f.panel(19.042,0,f.w-19.042,H,yellow,.004,A.lintel,[0,0,(f.w-19.042)/3.741,3.651])
    }else{
      const pale=i===12||i===13
      f.panel(0,0,f.w,H,pale?white:yellow,0,pale?A.dressed:A.lintel,[0,0,f.w/3.775,H/3.775])
    }
    annex(b,f,i,H,near)
  }
  a.box(u,12.453,w,.224,49.57,tin,-24.785,A.roof)
  a.box(u,10.03,w,4.837,.681,yellow,-49.273,A.lintel)
  a.box(3.43,10.045,.706,4.85,29.3,white,-64.019,A.cast)
  a.box(1.815,12.421,3.65,.262,29.3,grey,-64.019,A.roof)
  a.box(u+.626,14.499,39.347,4.177,19.363,pale,-29.387,A.cast,4.17)
  a.box(u+.626,16.677,39.644,.211,19.735,steel,-29.387,A.roof)
  const c=u+1.5
  a.box(c,20.233,28.733,25.41,23.982,0xc0bdb0,-50.921,A.cast,3.12)
  a.box(c,32.922,29.257,.407,24.369,frame,-50.921,A.roof)
  a.box(c+2.748,34.07,8.989,2.116,9.532,grey,-50.123,A.roof)
  for(let j=0;j<4;j++){
    const deep=j%2!==0
    const W=deep?23.982:28.733
    const [x,z]=from(...a.pt(c,-50.921),a.angle+j*PI/2,0,(deep?28.733:23.982)*.5)
    const f=elevation(b,from(x,z,a.angle+j*PI/2,-W*.5),from(x,z,a.angle+j*PI/2,W*.5))
    f.panel(.01,29.177,W-.02,1.65,0x676863,.039,A.frame,[0,0,3.411,.3])
    const n=near?round(W/.815):6
    for(let i=0;i<=n;i++)f.panel(W*i/n,12.601,.091,20.11,0x989d90,.061)
    for(let i=0;i<=3;i++)f.box(W*.5,12.737+i*5.33,W,.088,.128,0x858980,.073)
  }
}

const TRAGOS=[-151.24,1364.724]
function fountain(b,{x,z,a},near){
  // Interpret the six-metre sculpture by its silhouette. The ring
  // is unlit in daylight. Lowest jets land just inside the plinth.
  const sides=near?28:12
  lathe(b,x,z,[[0,5.168],[.393,5.168],[.49,5.253],[.61,5.253],[.61,4.885],[.161,4.885]],stone,A.cast,sides,.802,a)
  ellipse(b,x,.406,z,4.907,3.93,a,0x6d8d85,A.water,sides)
  lathe(b,x,z,[[.349,2.044],[.59,2.044],[.67,1.46],[.825,1.195]],dull,A.oxidized,sides)
  for(let i=0;i<4;i++){
    const r=PI*.5*i+.381
    const art=studio(b,{x,z,a:r},near,.681,1.26)
    const {arm,oval,sculptureHead,bone}=art
    const t=i%2?1:-1
    oval(.116,.798,.529,.36,.778,.246,dull)
    if(near){
      // Softly tapered profiles break up the long rhythm of the arms.
      oval(.221*t,2.16,.696,.281,.237,.217,bronze)
      oval(.263*t,2.697,.635,.289,.207,.19,bronze)
      oval(.242*t,2.936,.626,.125,.17,.135,bronze)
      for(const j of [-1,1]){
        oval(.543*j,1.459,.938,.13,.162,.13,bronze,4)
        oval(.521*j,1.062,.855,.137,.327,.138,dull,4)
      }
    }
    bone([.05*t,.879,.446],[.151*t,2.097,.684],.267,.186)
    bone([.151*t,2.096,.684],[.34*t,2.82,.617],.177,.289)
    sculptureHead(.352*t,3.122,.657,1.218)
    arm([.166*t,2.78,.626],[-.103*t,3.348,.761],[-.309*t,3.94,.828],1.377)
    arm([.513*t,2.762,.594],[.85*t,3.253,.51],[.744*t,3.937,.621],1.377)
    for(const j of [-1,1]){
      const knee=[.543*j,1.459,.938]
      bone([.151*t+.132*j,2.119,.723],knee,.167,.122)
      bone(knee,[.416*j,.068,.846],.117,.067)
    }
  }
  lathe(b,x,z,[[5.599,1.103],[5.665,1.24],[5.771,1.355],[5.887,1.375],
    [5.965,1.366,0xb48951],[5.968,1.137],[5.706,1.137],[5.606,1.104]],bronze,-1,sides)
  if(near)for(let j=0;j<10;j++){
    const s=j*.2*PI
    stream(b,x+cos(s)*1.061,z+sin(s)*1.061,s,1.513,.406,.147,1.381,.018)
    stream(b,x+cos(s)*3.735,z+sin(s)*3.111,s+PI,.416,.489,.933,2.034,.018)
  }
}

export function operaSquare(data,nav,claim,q,add){
  const [x,z]=TRAGOS,f=front(null,q,14),a=f.angle
  for(let i=0;i<3;i++){
    const [e,s]=from(x,z,a,0,i===0?0:i===1?2.81:-2.81)
    fixture(data,nav,q,e,s,a,i===0?10.236:7.625,i===0?4.186:2.273,.594)
  }
  nav.block(x,z,2.371,2.391,a,5.984)
  claim({name:'Tragos',x,z,l:x-5.3,r:x+5.3,t:z-4.45,d:z+4.45,a},fountain,237,50)
  tables(data,nav,claim,q,'Malmö Opera Grill',cafe=>{
    cafe(13,[3.36,8.371,12.447,16.339,20.354],[1.35,22.622],0xefe9d2,[6.46,'GRILL'],0x733231,2.91)
  })
  // Plant away from the mapped through-paths. The façade remains
  // visible along the axis of Fersens väg.
  for(const [x,z,h] of [[-178.428,1359.377,9.82],[-139.92,1376.811,9.273],
    [-251.49,1409.85,8.444],[-239.086,1408.21,8.818],[-245.681,1398.468,9.941],
    [-231.86,1394.26,9.88],[-220.339,1393.847,11.971],[-205.49,1405.99,13.711],
    [-212.667,1386.422,8.118]])add('tree',x,z,.427,.43,.43,h)
  for(const u of [6.562,35.369])add('bicycle_parking',...f.pt(u,2.339),a,1.82,1.68,1.153)
  for(const [x,z] of [[-175.119,1358.291],[-166.465,1354.175],[-141.872,1351.376],[-255.654,1398.661]])add('lamp',x,z,.238,.166,.166,5.77)
  const flags=[2.783,5.188,7.593].map(u=>f.pt(u,9.347))
  for(const p of flags)nav.block(...p,.136,.136,a,8.335)
  claim({name:'Fersens väg · Operan',x:-140,z:1377,l:-148,r:-137,t:1373,d:1383},(b,q,near)=>{
    for(let i=0;i<flags.length;i++)flag(b,...flags[i],8.335,[0x862326,0x912522,0xa12722][i],.841,1.688)
  },188,27)
}
