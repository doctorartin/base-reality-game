// Stortorget and the turn onto Kyrkogatan. The composition follows the
// individual street lines and the mapped fountain & monument centres.
import {from,tint,quad,oval} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,lathe,ridge,frustum,sphere,ellipse} from './detail.js'
import {front,casement,flag,clock,scrollGable,mansion,pane,awningDoor} from './heritage.js'
const {cos,sin,PI,min,max,floor,round,hypot}=Math
const white=0xffffff,slate=0x5d6164,black=0x252f30,dark=0x4c3b32,iron=0x42413a,
  brass=0xd7b66b,bronze=0x436258,stone=0xbcb19c,ivory=0xe1d6be,sand=0xd5b98d,
  oxidized=0x619c8e,basalt=0x716966,ochre=0xe7be86,brick=0xe7c0a3

function pilaster(b,f,x,y,v,h,r,tone){
  const [u,z]=f.pt(x,v)
  b.post(u,y,z,.152,r*1.63,tone,8,r*1.31,false)
  b.post(u,y+.152,z,h-.352,r,tone,9,r*.852,false)
  b.post(u,y+h-.2,z,.2,r*.952,tone,8,r*1.42)
  f.box(x,y+h+.036,r*3.47,.17,r*3.47,tone,v)
}
// Small sculptural finials on the sandstone pediments.
function figure(b,f,u,y,v,h,col,near){
  const [x,z]=f.pt(u,v)
  b.post(x,y,z,h*.125,h*.22,stone,7)
  b.post(x,y+h*.125,z,h*.634,h*.175,col,7,h*.138)
  if(near){
    sphere(b,x,y+h*.881,z,h*.091,h*.119,h*.096,tint(col,1.08),5)
    for(const s of [-1,1]){
      f.line(u+s*h*.142,y+h*.672,v,u+s*h*.196,y+h*.442,v+.08,h*.048,col,5)
      f.line(u+s*h*.196,y+h*.442,v+.08,u+s*h*.069,y+h*.532,v+.149,h*.041,col,5)
    }
  }else b.post(x,y+h*.754,z,h*.231,h*.087,col,5)
}
function townHall(b,q,near){
  const h=14.16
  mansion(b,q,near,h,white,A.bond,2,[9],sand)
  const f=front(b,q,9),u=f.w*.5,W=f.w
  const p=f.pt(u,-7.53)
  ridge(b,...p,W+.32,15.7,f.angle,h,7.77,0xc0cbbc,brick,A.copper)
  for(const [x,z,d] of [[175,249.85,17.1],[179.2,287.29,25.89]])
    ridge(b,x,z,d,14.2,f.angle+PI/2,h-.125,5.578,0xd3ddd8,white,A.copper,3.54)
  f.panel(0,0,W,1.51,0xc8bcac,.026,A.dressed,[0,0,W/3,.49])
  for(const k of [1.5,6.64,7.01,13.43,13.86,14.14])f.lip(u,k,W+.24,.2,k>12?.481:.26,k===13.43?sand:ivory,.036,true)
  const pitch=W/13
  for(let i=0;i<13;i++){
    const a=(i+.5)*pitch
    if(i===6)continue
    const end=i===0||i===12
    if(i!==11)casement(f,a,1.86,1.769,3.84,near,ivory,.839,.057,i)
    else{
      f.arch(a,.11,2.52,4.52,1.25,black,.046)
      awningDoor(f,a,1.89,.046,2.66,'RÅDHUSKÄLLAREN',near,0xa88d65)
      f.voussoirs(a,3.38,1.264,1.27,.28,sand,.176,13)
      f.awning(a,4.942,3.116,1.661,.922,0x651e23)
    }
    casement(f,a,7.816,1.962,4.342,near,sand,.964,.067,i,1)
    f.lip(a,7.298,2.531,.24,.31,ivory)
    for(const side of [-1,1]){
      const x=a+side*1.326
      f.panel(x-.119,7.264,.238,5.569,ivory,.123)
      if(!near)continue
      f.box(x,7.616,.343,.537,.215,sand,.19)
      f.box(x,12.76,.426,.25,.334,stone,.215)
      f.box(x,1.711,.425,.322,.32,stone,.157)
      if(i!==11)f.box(x,5.391,.304,.294,.311,ivory,.201)
    }
    if(!end&&i!==1&&i!==11){
      f.voussoirs(a,11.31,1.284,1.21,.119,ivory,.144,near?11:6)
      f.lip(a,12.88,2.888,.209,.267,sand)
    }
    if(near){
      for(const row of [2.77,4.199,5.847,6.21,8.483,11.29,12.68]){
        f.panel(a-1.986,row,.591,.128,ivory,.063)
        f.panel(a+1.395,row,.591,.128,ivory,.063)
      }
      for(const y of [2.426,3.959,8.661,10.966])if(i!==11||y>=7)f.panel(a-.891,y,1.785,.086,0x544238,.155)
      for(const y of [1.84,7.881])if(i!==11||y>=7)f.panel(a-.05,y,.097,3.74,0x493729,.154)
    }
  }
  // Three ornate Dutch gables bracket the long copper ridge.
  for(const side of [-1,1]){
    const a=u+side*(u-6.02)
    const p=f.pt(a,-4.249)
    ridge(b,...p,8.27,8.78,f.angle+PI/2,14.11,4.82,0xb5c6bf,white,A.copper)
    scrollGable(b,f,a,14.136,10.081,6.062,.17,white,A.bond,sand,near)
    for(let i=-1;i<=1;i++)casement(f,a+i*1.387,14.87,.76,1.754,near,ivory,.34,.292,i+2)
    for(const k of [-1,1]){
      const x=a+k*4.68
      figure(b,f,x,14.53,.39,1.872,stone,near)
      f.lip(x,14.427,1.342,.183,.761,ivory)
    }
    for(let i=0;i<2;i++){
      const xi=u+(8.51+4.619*i)*side
      const [x,z]=f.pt(xi,-2.083)
      b.box(x,15.921,z,1.59,2.94,1.942,white,f.angle,A.bond)
      f.arch(xi,15.22,1.012,1.84,.514,white,-1.067,A.frame,8,pane(i))
      ridge(b,x,z,2.511,2.071,f.angle+PI/2,17.365,1.424,white,ivory,A.copper)
      f.line(xi,18.447,-2.039,xi,19.874,-2.039,.061,iron)
    }
    const x=u+side*(u-.149)
    f.box(x,7.094,.634,14.169,.405,stone,.162,A.dressed,3.192)
    f.box(x,14.393,.991,.64,1.014,sand,.363)
    figure(b,f,x,14.72,.207,1.548,stone,near)
    if(near){
      for(let j=0;j<13;j++)f.box(x,2+.896*j,.979,.319,.422,ivory,.174)
    }
  }
  f.box(u,7.16,9.264,14.337,.422,white,.231,A.bond,3.25)
  for(const k of [1.31,6.41,7.317,12.874,13.336,13.886,14.307])f.lip(u,k,9.78,.234,.761,ivory,.014,true)
  f.arch(u,.29,3.197,5.192,1.554,0x382a1e,.492)
  f.arch(u,.39,2.844,4.965,1.38,0x855b36,.538,A.oak,15)
  f.voussoirs(u,3.979,1.628,1.548,.508,sand,.809,near?19:11)
  f.lip(u,.21,5.92,.427,1.83,basalt)
  for(let i=0;i<3;i++)f.lip(u,.063+i*.15,6.918-i*.306,.15,2.773-.404*i,stone)
  for(const s of [-1,1]){
    f.box(u+s*1.739,2.16,.378,3.561,.419,sand,.69)
    for(const d of [2.395,3.595]){
      pilaster(b,f,u+s*d,.439,.981,5.426,.313,ivory)
      pilaster(b,f,u+s*d,7.459,.745,5.046,.274,ivory)
    }
    f.lip(u+s*3.004,6.12,2.898,.41,1.635,sand)
    if(near){
      f.box(u+s*.144,1.691,.062,.64,.123,brass,.648)
      for(const y of [.806,1.776,2.759]){
        f.box(u+s*.727,y,1.02,.773,.076,dark,.571)
        f.box(u+s*.727,y,.836,.621,.077,0x805634,.592)
      }
      f.line(u+s*2.39,.86,2.647,u+s*2.39,1.271,1.467,.032,iron)
    }
  }
  f.sign(u,5.942,3.439,.432,'RÅDHUSET','#6d5350','#f2d394',.854)
  f.box(u,7.11,6.064,.313,1.316,stone,1.05)
  for(let i=-1;i<=1;i++)casement(f,u+i*1.436,7.869,1.025,4.264,near,sand,.541,.498,i+3)
  f.lip(u,8.291,6.17,.179,1.696,ivory)
  for(let i=-6;i<=6;i++){
    const x=u+i*.48
    f.box(x,7.78,i%3?.114:.321,1.032,i%3?.129:.246,sand,1.578)
  }
  scrollGable(b,f,u,14.337,11.651,9.529,.646,brick,A.bond,ivory,near)
  clock(f,u,16.756,1.287,.999,brass)
  for(const s of [-1,1]){
    figure(b,f,u+s*4.129,14.93,.89,2.643,sand,near)
    pilaster(b,f,u+s*2.683,15.064,.856,3.314,.221,sand)
  }
  for(const i of [-1,0,1]){
    const x=u+i*1.233
    f.arch(x,19.047,1.044,2.016,.516,0x4b4336,.732)
    figure(b,f,x,19.056,.876,1.796,0xd7a45e,near)
  }
  const [x,z]=f.pt(u,-5.854)
  lathe(b,x,z,[[18.667,2.19],[21.411,1.962],[22.229,1.968],[22.322,2.184],
    [23.582,1.464],[24.487,1.079],[24.834,.922],[25.028,.476],[26.351,.061]],white,A.copper,12)
  b.post(x,25.843,z,1.689,.043,brass,6)
  if(near){
    sphere(b,x,26.485,z,.202,.191,.202,brass)
    f.panel(u-.019,27.071,.868,.282,brass,-5.782)
    for(let i=0;i<80;i++)f.box((i+.5)*W/80,13.671,.14,.271,.286,sand,.151)
  }
}

function kramer(b,q,near){
  const h=17.36,C=0xf7f0dc,shadow=0xb6aba0
  mansion(b,q,near,h,C,A.plaster,4,[3,7,5,6],ivory)
  const f=front(b,q,7),u=f.w/2
  // The roof is broader on Hamngatan. Follow the actual diagonal on Norra
  // Vallgatan and stop the château turrets at their two polygonal corners.
  const roof=[[7.4,214.55],[49.399,199.435],[58.945,235.563],[15.42,236.877]]
  for(let i=0;i<4;i++){
    const v=roof[i],w=roof[(i+1)%4]
    const pt=([x,z],k,h)=>[x+k*(34-x),h,z+k*(220-z)]
    b.face(pt(w,0,h),pt(v,0,h),pt(v,.174,h+3.936),pt(w,.174,h+3.936),0x6a6865,A.roof,[0,0,9,.89])
  }
  b.surface([roof.map(([x,z])=>[.826*x+.174*34,.826*z+.174*220])],h+3.929,0x6a6561,A.roof)
  for(const [x,z,r] of [[16.83,235.876,3.588],[56.574,235.17,3.828]]){
    lathe(b,x,z,[[0,r],[4.36,r],[4.51,r+.26],[4.767,r],[8.572,r],[8.695,r+.139],[8.897,r],
      [12.93,r],[13.124,r+.197],[13.306,r],[17.174,r],[17.631,r+.349]],C,A.plaster,12)
    lathe(b,x,z,[[17.63,r+.422],[18.156,r],[22.87,1.968],[25.764,.568],[26.742,.155]],0x625e60,A.roof,16)
    b.post(x,26.498,z,2.434,.048,iron,6,.034)
    for(let i=-2;i<4;i++){
      const a=i*PI/6
      const w=elevation(b,from(x,z,a,-.862,r-.064),from(x,z,a,.862,r-.064))
      for(let j=0;j<4;j++){
        const width=j===0?1.466:1.021
        casement(w,.862,j===0?.533:1.102+4.19*j,width,j===0?3.446:2.678,
          near&&i>-1,ivory,j===0?.64:.29,.156,i+3,j?0:2)
      }
    }
    if(near){
      for(const s of [-1,0,1]){
        const a=s*PI/3
        const [u,v]=from(x,z,a,0,r-.204)
        b.box(u,19.194,v,1.369,1.791,.476,ivory,a)
        b.panel(u+.254*sin(a),18.495,v+.254*cos(a),.966,1.326,a,white,A.frame,pane(s+1))
        ridge(b,u,v,1.061,1.594,a+PI/2,20.051,.706,slate,ivory,A.roof)
      }
    }
  }
  for(const g of [f,front(b,q,3)]){
    const W=g.w,n=9
    for(const y of [4.364,4.812,8.802,12.982,16.934,17.392])
      g.lip(W*.5,y,W,.192,y>16?.529:.301,ivory,.027,true)
    for(let i=0;i<n;i++){
      const x=(i+.5)*W/n
      if(g===f&&i===4)awningDoor(g,x,2.694,.011,3.051,'Scandic',near,dark,'#b62325')
      else casement(g,x,.517,2.624,3.485,near,white,1.133,.06,i,2)
      for(let j=0;j<3;j++){
        const y=j*4.137+5.366
        casement(g,x,y,1.502,2.68,near,white,j===0?.402:0,.076,i,1)
        if(near){
          if(j<2){
            for(const s of [-1,1]){
              g.box(x+.943*s,y+1.357,.124,2.917,.199,C,.163)
              g.beam(x+1.057*s,y+2.903,x,y+3.424,.144,C,.246)
            }
          }
          if(!j&&i%3===1){
            g.lip(x,y,2.481,.183,.66,shadow)
            g.lip(x,y+.796,2.496,.148,.667,white)
            for(let k=-3;k<=3;k++)g.box(x+.335*k,y+.366,.124,.691,.118,ivory,.597)
          }
        }
      }
      if(g!==f&&i<2)continue
      const [a,z]=g.pt(x,-1.318)
      b.box(a,h+1.584,z,1.703,2.334,2.069,stone,g.angle)
      ridge(b,a,z,2.412,2.232,g.angle+PI/2,h+2.668,.9,slate,ivory,A.roof)
      g.panel(x-.593,h+.739,1.182,1.82,white,-.202,A.sash,pane(i))
    }
    if(near)for(let k=0;k<52;k++)g.box((k+.5)*W/52,17.171,.177,.316,.387,C,.207)
  }
  f.box(u,4.321,10.811,.928,.486,ivory,.334)
  f.sign(u,4.034,9.948,.617,'H O T E L   K R A M E R','#eadfc7','#332e28',.599,'bold',32)
  const ham=front(b,q,3)
  ham.sign(ham.w*.22,4.155,5.341,.54,'Espresso House','#213932','#f6eed5',.327)
  f.box(u,3.589,6.693,.218,2.819,black,1.506)
  for(const side of [-1,1]){
    for(let k=0;k<2;k++){
      const v=side*(4.175+k*5.671)
      f.awning(u+v,3.794,5.121,2.256,.873,0x746e5f)
    }
    if(near){
      f.line(u+side*2.901,.036,2.632,u+side*2.901,3.545,2.632,.063,black)
      f.line(u+side*2.901,2.037,2.632,u+side*2.901,3.481,1.191,.046,black)
    }
  }
  for(const side of [-1,0,1]){
    const [x,z]=f.pt(u+side*4.623,-.721)
    flag(b,x,z,side===0?26:24.518,side===0?0x1767a0:side>0?0xb62423:0xeee8df,.186,2.93)
  }
}

function residence(b,q,near){
  const h=9.619,wall=0xf2dfa8
  mansion(b,q,near,h,wall,A.plaster,2,[9],ivory)
  const f=front(b,q,9),u=f.w*.5,W=f.w
  const p=f.pt(u,-6.414)
  ridge(b,...p,W+.506,13.43,f.angle,h,5.752,0x515258,wall,A.roof,1.785)
  ridge(b,142.804,211.698,26.222,10.523,f.angle+PI/2,h,4.951,0x595860,wall,A.roof,2.231)
  f.panel(0,0,W,.908,0xc0ad9d,.041,A.dressed,[0,0,W/3,.297])
  for(const y of [.949,4.683,5.024,9.212,9.54])f.lip(u,y,W+.367,.214,.317,ivory,.054,true)
  for(let i=-5;i<=5;i++){
    const x=u+i*W/11
    if(i===0)awningDoor(f,u,2.015,.104,3.72,'',near)
    else casement(f,x,1.396,1.506,2.417,near,white,.268,.062,5+i,1)
    casement(f,x,5.597,1.511,2.675,near,white,.232,.053,5+i,1)
    if(near){
      f.box(x,8.593,.351,.386,.267,ivory,.204)
      if(i&&i%3===0)f.box(x,3.991,.339,.365,.236,ivory,.184)
    }
  }
  f.lip(u,5.107,6.402,.307,1.61,ivory)
  f.box(u,6.027,6.314,.066,.071,iron,1.561)
  for(let i=-14;i<=14;i++)f.panel(u+i*.216,5.214,.062,.859,iron,1.557)
  for(const s of [-1,1]){
    pilaster(b,f,u+2.168*s,.17,1.122,4.673,.268,ivory)
    for(let j=0;j<17;j++)f.box(u+(u-.46)*s,.298+j*.538,j%2?.588:.892,.518,.26,ivory,.13)
  }
  for(const i of [-1,0,1]){
    const x=u+i*W*.348
    scrollGable(b,f,x,h,i?7.323:8.832,i?4.738:5.657,.237,wall,A.plaster,ivory,near)
    for(const d of [-.692,.692])casement(f,x+d,10.235,.721,1.392,near,ivory,.151,.323,i+1)
    const p=f.pt(x,-4.795)
    ridge(b,...p,9.522,5.178,f.angle+PI/2,h,3.712,0x515258,wall,A.roof)
  }
  flag(b,...f.pt(u,-3.547),19.724,0x1767a0,.064,3.752)
}

function lion(b,q,near){
  const h=17.87
  mansion(b,q,near,h,0xf1c8b1,A.bond,4,[11],sand)
  const f=front(b,q,11),u=f.w*.5,W=f.w
  const p=f.pt(u,-7.707)
  ridge(b,...p,W+.25,16.016,f.angle,h,5.829,0x646469,0xc1ac99,A.roof,3.8)
  ridge(b,187.932,349.713,28.25,11.008,.031,h,4.762,0x666064,stone,A.roof,1.58)
  f.lip(6.31,.331,12.62,.628,.159,basalt)
  f.lip(17.91,.331,4.658,.628,.159,basalt)
  for(const y of [5.067,5.661,9.531,13.438,17.402,17.769])f.lip(u,y,W+.261,.208,.36,sand,.085,true)
  const ground=[2.095,5.817,10.177,14.095,18.424]
  for(let i=0;i<5;i++){
    const x=ground[i]
    if(i===3){
      f.arch(x,3.012,3.035,1.301,1.294,0x252326,.089)
      f.voussoirs(x,3.019,1.519,1.292,.252,sand,.247,13)
      for(const s of [-1,1])f.box(x+s*1.531,1.51,.241,3.021,.285,sand,.128)
      f.sign(x,2.873,2.81,.316,'LEJONETPASSAGEN','#443930','#ffd271',.23,'bold',27)
    }else{
      const l=i?3.212:2.732
      f.arch(x,.539,l,3.983,l*.441,0x3e3022,.068)
      f.arch(x,.752,l-.324,3.571,l*.393,white,.108,A.retail,10,pane(i,0,2,1))
      f.voussoirs(x,4.512-l*.441,l/2,l*.441,.264,sand,.264,13)
      f.lip(x,.514,l+.466,.176,.26,sand)
      for(const s of [-1,0,1])f.box(x+s*l*.43,2.113,.09,3.148,.111,iron,.172)
      f.panel(x-l*.44,3.34,l*.878,.136,iron,.218)
    }
  }
  f.box(14.313,4.657,11.27,.758,.218,dark,.413)
  f.sign(14.313,4.342,11.126,.648,'APOTEKET   LEJONET','#46362c','#ffda7c',.548,'bold',38)
  for(let i=0;i<6;i++){
    const x=(i+.5)*W/6
    for(let j=0;j<3;j++){
      const y=6.188+j*3.89
      casement(f,x,y,1.736,2.695,near,stone,j===0?.767:.23,.092,i,1)
      if(!near)continue
      f.panel(x-1.177,y-.361,2.359,.161,brass,.162)
      for(const s of [-1,1])f.box(x+s*1.229,y+1.33,.219,2.99,.291,sand,.143)
      if(j===0)f.voussoirs(x,y+1.976,1.215,1.079,.115,ivory,.307,11)
    }
  }
  for(const a of [u-5.181,u+5.181]){
    scrollGable(b,f,a,h,9.726,6.869,.3,0xeccaae,A.bond,sand,near)
    for(const i of [-1,0,1])casement(f,a+i*1.386,h+.841,.793,1.663,near,sand,.379,.401,1+i)
  }
  const [x,z]=f.pt(W-.769,-.694)
  lathe(b,x,z,[[5.116,.678],[5.335,1.464],[5.574,1.933],[17.676,1.933],[18.139,2.187]],
    0xe7be96,A.dressed,10)
  // The copper is confined to the roof. The lower oriel continues the
  // masonry courses around its curved face.
  for(const height of [5.679,9.532,13.426,17.521,17.821]){
    lathe(b,x,z,[[height-.146,1.933],[height-.054,2.103],[height+.108,2.103],[height+.174,1.933]],sand,-1,10)
  }
  for(let n=0;n<10;n++){
    const p=k=>[x+cos(k*PI/5)*1.964,z+sin(k*PI/5)*1.964]
    const paneFace=elevation(b,p(n+1),p(n))
    if(cos(paneFace.angle-f.angle)<.149)continue
    for(let i=0;i<3;i++){
      const y=6.294+i*3.89
      paneFace.panel(.113,y-.067,paneFace.w-.226,2.634,iron,.025)
      paneFace.panel(.184,y,paneFace.w-.368,2.481,white,.068,A.sash,pane(i+n,i))
      if(near){
        paneFace.lip(paneFace.w/2,y-.133,paneFace.w-.048,.167,.177,ivory)
        paneFace.lip(paneFace.w/2,y+2.64,paneFace.w-.08,.21,.157,stone)
        paneFace.panel(.565,y,.06,2.481,ivory,.086)
      }
    }
  }
  lathe(b,x,z,[[18.046,2.151],[18.139,2.187],
    [18.347,2.163],[20.224,1.483],[21.829,.78],[24.191,.527],[25.673,.034]],0xd7dace,A.copper,10)
  b.post(x,25.358,z,1.569,.044,brass)
  if(near){
    // Gilt lion above the entrance. Small silhouette, not a pasted sign.
    const lion=(u,y,v,a,r,c)=>{const [x,z]=f.pt(u,v);sphere(b,x,y,z,c,r,a,brass,5)}
    lion(8.129,3.607,.735,.33,.173,.155)
    lion(8.414,3.814,.694,.19,.243,.238)
    f.line(7.793,3.593,.76,7.601,3.925,.787,.042,brass)
    f.line(7.601,3.925,.787,7.781,4.048,.76,.038,brass)
    for(const x of [7.921,8.305])f.box(x,3.419,.093,.379,.112,brass,.82)
    f.lip(8.061,3.222,1.278,.134,.92,iron)
  }
}
function merchant(b,q,near){
  const f=front(b,q,14),h=10.556,W=f.w
  b.extrude(q.ring,-.08,h,brick,A.bond,3.097,dark)
  ridge(b,...f.pt(W*.5,-6.419),W+.298,13.448,f.angle,h-.165,5.291,white,brick,A.pantile,1.268)
  for(const w of [f,front(b,q,1)]){
    for(const y of [4.706,9.851,10.36])w.lip(w.w/2,y,w.w,.18,.218,0xb47c5d)
    const n=w===f?13:5
    for(let j=0;j<n;j++){
      const u=(j+.5)*w.w/n
      casement(w,u,5.743,1.59,2.844,near,0xa65e3b,.491,.076,j,1)
      casement(w,u,.828,2.07,2.631,near,0xb76343,.403,.063,j,2)
      if(!near)continue
      for(const y of [3.2,6.269,7.435])w.panel(u-.086,y,1.014,.06,iron,.171)
      w.panel(u-.154,5.86,.064,2.458,iron,.154)
    }
    if(w===f)for(const [i,t] of [[2,'Gott & Annat'],[5,'gents.'],[8,'Repamera'],[10,'Blomsterpigan']]){
      const x=(i+.49)*W/n
      w.sign(x,3.808,4.631,.523,t,'#433732','#f3e7d4',.162)
      w.awning(x,3.633,4.371,1.172,.464,i%2?0x284032:0x822320)
    }
  }
  const n=front(b,q,1)
  for(let k=0;k<8;k++){
    const w=14.144-1.736*k,y=h-.152+k*.952
    n.box(n.w*.5,y,w,.962,.39,brick,.183,A.bond,3)
    n.lip(n.w*.5,y+.51,w+.122,.12,.445,0xad7551)
    if(k%2===0)for(let i=-1;i<=1;i++)if(Math.abs(i*2.087)<w*.5-.656)
      n.arch(n.w*.5+2.087*i,y,1.1,1.453,.454,white,.444,A.frame,8,pane(1+i))
  }
}
function bakery(b,q,near){
  const h=15.943
  mansion(b,q,near,h,0xffe6c6,A.plaster,4,[2,3],ivory)
  const [x,z]=[q.x-.034,q.z+.321]
  frustum(b,x,z,10.32,10.03,.185,h,4.021,5.211,4.705,slate)
  for(const i of [2,3]){
    const f=front(b,q,i),u=f.w/2
    for(const y of [4.426,8.291,15.486,15.906])f.lip(u,y,f.w,.182,.264,ivory)
    for(const k of i===2?[-1,0,1]:[-.5,.5]){
      const s=u+k*2.221
      for(let j=0;j<3;j++)casement(f,s,5.107+j*3.625,1.376,2.447,near,ivory,j===0?.38:0,.076,j)
    }
    f.panel(0,.076,f.w,4.186,0x3d4746,.065)
    f.panel(.292,.576,f.w-.584,2.504,white,.125,A.retail)
    f.sign(u,3.27,f.w-.378,.62,'Konditori Katarina','#424a45','#fff3d4',.179)
    if(i===3)awningDoor(f,u,1.622,.118,2.748,'',near)
    else f.awning(u,3.163,f.w-.28,1.481,.664,0x343f3b)
  }
}
export const townHouses={
  'Rådhuset':townHall,
  'Hotel Kramer':kramer,
  'Länsresidenset Malmö':residence,
  'Teschska palatset':lion,
  'Jörgen Kocks hus':merchant,
  'Katarina':bakery
}

// Broad granite steps, bronze relief bands and a silhouette that stays
// legible from Hamngatan. All of these are static parts of the monument.
function monument(b,near){
  const x=83.04,z=305.27,c=0x456053,hi=0x5d746a,lo=0x293d39
  for(let i=0;i<4;i++){
    b.box(x,.076+i*.151,z,7.452-i*.72,.164,5.342-i*.56,0xc0b6a8,0,A.dressed,3.8)
    if(near){
      for(const s of [-1,1])b.box(x,.137+i*.15,z+s*(2.649-i*.279),7.461-i*.72,.046,.069,basalt)
    }
  }
  b.box(x,.757,z,5.081,.32,3.334,basalt,0,A.granite)
  b.box(x,1.103,z,4.522,.393,2.898,0xb6aca4,0,A.granite)
  b.box(x,1.343,z,4.662,.074,2.966,0x897f73)
  frustum(b,x,z,4.189,2.532,0,1.379,2.708,3.923,2.423,0xa69382,A.granite)
  b.box(x,4.139,z,4.274,.172,2.66,basalt)
  b.box(x,4.272,z,4.436,.16,2.783,0xc4b49f,0,A.granite)
  b.box(x,4.435,z,4.176,.182,2.459,c)
  if(near){
    for(let i=0;i<2;i++){
      const a=i*PI
      const f=elevation(b,from(x,z,a,-2,1.262),from(x,z,a,2,1.262))
      f.box(2,2.62,2.511,.856,.12,c,.041)
      f.sign(2,2.327,2.35,.59,'CARL X GUSTAF','#304138','#eac98f',.115)
      for(const s of [-1,1])for(let j=0;j<12;j++){
        const a=j*PI/16
        f.beam(2+s*1.433*cos(a*.641),2.664-.918*sin(a*.641),2+s*1.478*cos(a*.641+.085),2.708-.97*sin(a*.641+.085),.165,hi,.085)
      }
    }
  }
  const ell=(a,y,d,w,h,l,col=c,n=near?7:4)=>sphere(b,x+a,4.521+y,z+d,w,h,l,col,n)
  const link=(u,y,v,a,Y,d,r,col=c,n=near?8:5)=>b.link([x+u,4.521+y,z+v],[x+a,4.521+Y,z+d],r,col,n)
  // Horse faces east across the square.
  ell(-.193,1.972,0,1.508,.721,.598)
  ell(-1.258,2.115,.005,.727,.679,.604)
  ell(.816,2.128,0,.636,.693,.56)
  link(.851,2.198,0,1.283,3.24,0,.428)
  link(.595,2.218,0,1.111,3.343,0,.331,lo)
  ell(1.364,3.211,0,.597,.423,.361)
  link(1.577,3.235,0,2.063,2.624,0,.269,hi)
  ell(2.093,2.568,0,.248,.197,.193)
  for(const s of [-1,1]){
    b.post(x+1.414,7.996,z+.166*s,.31,.095,c,5,.008)
    const p=s*.332,step=s===1
    link(-1.393,2.077,p,-1.013,1.382,p,.22)
    ell(-1.005,1.394,p,.219,.249,.207)
    link(-1.05,1.438,p,-1.406-s*.381,.693,p,.142)
    link(-1.406-s*.381,.733,p,-1.309-s*.478,.138,p,.091)
    ell(-1.262-s*.478,.106,p,.176,.129,.124,lo)
    if(step){
      link(.771,2.024,p,1.429,1.113,p,.172)
      ell(1.456,1.133,p,.175,.184,.146)
      link(1.429,1.113,p,1.959,.488,p,.112)
      ell(2.006,.449,p,.17,.138,.136,lo)
    }else{
      link(.734,2.042,p,.762,1.093,p,.173)
      link(.762,1.093,p,.555,.102,p,.114)
      ell(.607,.106,p,.176,.129,.117,lo)
    }
    link(.215,3.253,.29*s,2.088,2.63,.213*s,.021,lo,4)
    if(near){
      link(1.407,3.271,.349*s,1.864,2.646,.254*s,.044,lo,4)
      ell(1.704,3.277,.278*s,.068,.074,.071,lo,4)
    }
  }
  link(-1.864,2.23,0,-2.131,1.349,.162,.148,lo)
  link(-2.131,1.404,.174,-2.396,.494,.31,.19,c)
  ell(-.406,2.673,0,.829,.223,.62,lo)
  ell(-.361,3.279,0,.428,.765,.437)
  ell(-.35,4.173,0,.243,.328,.239,hi)
  ell(-.456,4.367,0,.464,.064,.444,lo)
  ell(-.429,4.486,0,.221,.169,.221,c)
  for(const s of [-1,1]){
    link(-.427,2.962,.18*s,.146,2.375,.571*s,.184,lo)
    link(.146,2.375,.571*s,-.053,1.655,.66*s,.128,c)
    ell(.06,1.663,.66*s,.288,.114,.124,lo)
    link(-.372,3.707,.31*s,-.044,3.217,.46*s,.145,hi)
    link(-.048,3.217,.46*s,.382,3.326,.29*s,.114,c)
    if(near){
      for(let k=0;k<4;k++){
        link(-.62,3.812,k*.092*s,-1.355+k*.143,2.555,(.341+.09*k)*s,.117,c)
      }
    }
  }
}
function spring(b,near){
  const x=109.934,z=271.71,r=3.331
  lathe(b,x,z,[[0,r+.12],[.154,r+.12],[.212,r],[.299,r-.234],[.638,r-.18],
    [.721,r-.03],[.827,r-.041],[.857,r-.388],[.685,r-.399]],0x445850,A.oxidized,near?48:20)
  ellipse(b,x,.728,z,r-.373,r-.373,0,0xacc7ce,A.water)
  lathe(b,x,z,[[.68,1.02],[.984,.403],[1.221,.356],[1.397,.549],[1.469,.06]],bronze,-1,16)
  if(near){
    for(let i=0;i<30;i++){
      const a=i*2*PI/30
      const [u,v]=from(x,z,a,0,r-.133)
      b.box(u,.456,v,.388,.369,.126,i%2?0x4c6455:0x516556,a,A.oxidized)
      sphere(b,u+.074*sin(a),.502,v+.074*cos(a),.12,.166,.127,0x7d8470,4)
      if(i%2===0){
        const pt=t=>{
          const [u,v]=from(x,z,a,0,.114+t*1.95)
          return [u,1.422+3.161*t-3.871*t*t,v]
        }
        for(let k=0;k<9;k++)b.link(pt(k/9),pt((k+1)/9),.012,0xc9dede,3)
      }
    }
    for(let i=0;i<7;i++){
      const a=i*PI*.276
      b.link([x,1.31,z],[x+.142*cos(a),2.44+.831*sin(4*a),z+.142*sin(a)],.021,0xd4e7ed,4)
    }
  }
}
// Narrow white flagstaffs, paired lamps and the stone gullies on the
// eastern side of the square leave the public walking paths open.
export function plaza(b,q,near){
  spring(b,near)
  monument(b,near)
  for(const s of [-1,1]){
    for(const k of [10.33,16.33,22.33]){
      const x=144.34+.613*s,z=269.41+k*s
      if(k===16.33)flag(b,x,z,11.876,s===1?0x1767a0:0xb62423,.38)
      else b.post(x,0,z,11.395,.077,0xe3e0d1,7,.029)
      b.post(x,0,z,.416,.146,basalt,7,.118)
    }
  }
  if(!near)return
  for(let j=0;j<3;j++){
    const r=31.631+j*.346
    for(let i=0;i<90;i++){
      const pt=k=>from(83.04,305.27,k*PI/45,r)
      b.strip(pt(i),pt(i+1),.012,.186,j===1?0xc7b99d:0x867e73,A.granite)
    }
  }
}
export function townObjects(nav,add){
  nav.block(83.04,305.27,6.42,4.728,0,9.25)
  nav.insert([oval(109.934,271.71,3.47,3.47,24)],0,.91,'fixture')
  nav.block(150.63,269.497,7.09,2.951,-1.592,.6)
  for(const s of [-1,1]){
    for(const k of [10.33,16.33,22.33])nav.block(144.34+.613*s,269.41+s*k,.192,.192,0,11.876)
    for(const k of [-1,0,1]){
      const x=83.04+k*6.738,z=305.27+7.82*s
      add('bench',x,z,s<0?PI:0,1.79,.601,.846)
    }
    for(let k=-2;k<=2;k++){
      const a=s*1.573+k*.217
      const [u,v]=from(83.04,305.27,a,0,s===1?39.15:36.714)
      add('lamp',u,v,a,.258,.258,5.245,{old:true})
    }
  }
  for(const x of [25.68,49.368,101.281,113.154,123.358,135.17]){
    add('planter',x,241.762,0,1.183,1.168,.713)
  }
  for(const x of [33.096,37.201,42.106])add('bicycle_parking',x,243.394,0,1.671,1.144,1.236)
}
