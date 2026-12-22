// Trim in front of the existing Centralstation shells. Local u follows each
// door row in the approved core. No new entrances or change to collisions.
import {es} from './places.js'
import {A} from './materials.js'
import {ladders} from './kajen.js'
import {sconce} from './streetcraft.js'
import {sphere} from './detail.js'
const {cos,sin,PI}=Math
const black=0x171b1b,brown=0x592f24,ochre=0xb06948,clay=0x8c4230,
  dark=0x33231f,dry=0xb3a99a,cream=0xe6d9c3,pale=0xfff0d7,
  wet=0x978c75,jade=0x2a553f,glass=0x899ca1,zinc=0xbdb9ad,steel=0x313939,
  gold=0xb9954f,letter='#fffaf1',clear='#00000000'

function historicDoor(b,f,u,side,near){
  f.arch(u,.069,2.964,4.995,.954,brown,.087)
  f.arch(u,.076,2.654,4.768,.792,black,.093)
  f.voussoirs(u,4.051,1.523,.986,.233,clay,.231,15)
  f.voussoirs(u,4.03,1.423,.949,.095,ochre,.176,11)
  f.lip(u,3.636,2.712,.177,.144,dark,.074,true)
  for(const s of [-1,1]){
    f.box(u+s*1.599,2.075,.258,4.065,.226,0xe8c5b2,.091,A.bond,3.06)
    f.box(u+s*1.46,2.075,.078,4.065,.19,ochre,.04)
    f.box(u+s*1.298,1.872,.128,3.565,.14,dark,.068)
  }
  if(!near)return
  f.arch(u,3.79,2.45,.875,.652,0x69787c,.112,A.reflection)
  for(const s of [-1,0,1])f.box(u+.556*s,4.127,.059,.937,.076,dark,.156)
  for(const s of [-1,1]){
    const x=u+s*.594
    f.panel(x-.55,.165,1.095,3.316,glass,.11,A.reflection,[.2,.03,.87,1])
    f.panel(x-.543,.173,1.087,.592,0x5b3931,.119,A.oak)
    f.panel(x-.496,.258,.983,.39,0x302427,.13,A.oak)
    for(const y of [.114,.737,2.807])f.box(x,y,1.154,.092,.073,dark,.14)
    f.box(u+s*.06,1.791,.087,3.443,.105,dark,.151)
    f.box(u+s*.163,1.328,.043,.697,.065,gold,.225)
    for(let i=0;i<6;i++)f.panel(x-.518+.171*i,1.458,.09,.024,pale,.134)
    f.box(u+s*1.602,3.832,.41,.122,.437,ochre,.128)
    f.box(u+s*1.602,.367,.454,.705,.38,dry,.184,A.dressed,2.69)
  }
  f.lip(u,.091,2.736,.153,.379,wet,.029,true)
  if(side){
    f.panel(u-.281,1.631,.574,.247,black,.247)
    f.panel(u-.224,1.716,.447,.072,zinc,.25)
  }
}
function gable(b,f,near){
  f.panel(0,.01,12,8.094,0xe8b29c,.034,A.bond,[0,.86,3.867,3.47])
  for(let i=0;i<24;i++){
    const v=j=>PI*(j/24-.5)
    const a=6+5.923*sin(v(i)),d=6+5.923*sin(v(i+1))
    const h=5.315*cos(v(i+.5))-1.079
    if(h>.046)f.panel(a,8.098,d-a,h,0xe8b29c,.039,A.bond,
      [a/3.103,.47,d/3.103,.47+h/3.102])
  }
  f.lip(6,5.234,12.068,.17,.18,clay,.061,true)
  f.lip(6,5.424,11.997,.113,.132,brown,.057)
  f.lip(6,.207,12,.397,.124,dry,.041)
  // Seven short recessed arches, then a group of five rising to the crown.
  for(const tier of [0,1]){
    const n=tier?5:7,w=tier?.762:.827,y=tier?7.694:5.667
    for(let i=0;i<n;i++){
      const s=i-(n-1)*.5,h=tier?2.54-.253*s*s:1.415
      const u=6+s*(tier?1.166:1.287)
      f.arch(u,y,w,h,.396,brown,.076)
      f.arch(u+.02,y+.049,w-.112,h-.188,.32,clay,.084)
      f.voussoirs(u,y+h-.396,w/2,.397,.133,0xaa6245,.173,9)
      f.box(u+w*.5+.042,y+h*.5-.224,.091,h-.399,.112,0xa65c44,.083)
      if(!near)continue
      f.box(u-w*.5-.058,y+h*.5-.224,.114,h-.394,.123,0x864531,.077)
      f.lip(u,y,w+.183,.11,.122,0xb06545,.038,true)
    }
  }
  f.voussoirs(6,6.927,5.868,5.174,.334,brown,.13,31)
  f.voussoirs(6,6.924,6.017,5.48,.186,steel,.232,31)
  f.sign(6,9.939,5.641,1.218,'CENTRALSTATION',clear,'#feeeda',.222,'@station',81)
  for(const u of [2.293,6,9.707])historicDoor(b,f,u,u!==6,near)
  if(near){
    for(const x of [1.029,4.135,7.865,10.971]){
      f.line(x,3.085,.06,x,3.123,.443,.037,black,6)
      f.line(x,3.109,.435,x,3.298,.435,.047,steel,6)
      sphere(b,...f.at(x,3.446,.435),.144,.162,.144,0xffefcf,7)
    }
  }
}
function valance(f,u,y,w,depth,near){
  const down=.635*depth
  f.awning(u,y,w,depth,down,0x297558)
  if(!near)return
  for(const s of [-1,1]){
    const x=u+s*w*.463
    f.line(x,y-down-.286,.091,x,y-down-.044,depth-.037,.023,steel,4)
    f.line(x,y-.07,.182,x,y-down-.065,depth-.035,.027,jade,4)
  }
  f.box(u,y,w+.093,.112,.206,0x254338,.106)
}
function west(b,face,near){
  const f=face(b,-21.2,.085,21.2,.085)
  for(const s of [-1,1]){
    for(let i=-2;i<=2;i++){
      const u=21.2+13.35*s+3.14*i
      valance(f,u,9.287,1.646,i===1&&s===1?.374:1.159,near)
      if(i*s<2)valance(f,u,17.41,1.611,s===-1?.782:1.014,near)
    }
    const l=face(b,24.6*s-2.95,.49,24.6*s+2.95,.49)
    for(const k of [-1,1])valance(l,2.95+k*1.16,9.335,1.634,1.146,near)
  }
  const g=face(b,-5.69,.872,5.69,.872)
  for(const x of [-3.13,3.13])valance(g,5.69+x,9.373,1.896,1.164,near)
  for(const x of [-3.15,0,3.15])valance(g,5.69+x,17.858,1.621,.932,near)
  for(const s of [-1,1]){
    const h=face(b,28.093*s,s<0?-12.4:0,28.093*s,s<0?0:-12.4)
    const u=s<0?10.117:6.389
    h.sign(u,14.428,2.26,.634,'BRIO',clear,letter,.315,'900',41)
    h.box(u,14.473,2.322,.066,.288,steel,.154)
    if(s<0){
      h.sign(2.961,14.419,3.031,.54,'HYPERGENE',clear,letter,.314,'800',36)
      h.box(2.961,14.474,3.102,.05,.28,steel,.154)
    }
    if(!near)continue
    for(const x of [.428,11.952]){
      h.box(x,6.363,.11,11.89,.148,steel,.121)
      for(let j=0;j<4;j++)h.box(x,.68+j*3.144,.172,.074,.217,0x5c4d43,.134)
    }
  }
}

function entrance(b,f,near){
  const u=11.04
  f.box(u,6.441,4.421,2.724,1.022,0xd3a59b,.473,A.bond,2.837)
  f.lip(u,7.815,4.644,.162,1.201,0x542c26,-.063,true)
  f.lip(u,7.967,4.584,.124,1.177,0x574e44,-.066)
  for(const s of [-1,1]){
    f.box(u+s*2.169,3.8,.524,7.618,1.166,0xf2c8a9,.482,A.bond,3.1)
    f.box(u+s*2.169,.351,.602,.682,1.19,wet,.486,A.dressed,3)
    f.box(u+s*2.169,7.637,.578,.161,1.214,0x734234,.51)
    f.box(u+s*2.169,7.751,.514,.116,1.13,0x725742,.529)
    for(const y of [2.361,3.773,6.83])f.box(u+s*2.169,y,.571,.091,1.23,clay,.479)
  }
  f.voussoirs(u,3.141,1.78,1.943,.431,0x884530,1.091,19,A.bond)
  f.voussoirs(u,3.145,1.978,2.194,.153,0x693929,1.127,19)
  f.sign(u,4.744,3.927,1.264,'CENTRAL STATION',clear,'#feeedd',1.154,'@station',99)
  f.lip(u,6.979,1.103,.14,.212,brown,.923,true)
  f.panel(u-.367,6.229,.731,.705,0xa69179,1.127,A.dressed)
  f.beam(u-.292,6.244,u,6.049,.147,0xa69179,1.122)
  f.beam(u,6.051,u+.292,6.244,.147,0xa69179,1.127)
  if(near){
    for(let i=-1;i<2;i++)f.box(u+i*.208,6.681,.147,.162,.13,0x74643c,1.148)
    f.box(u,6.396,.289,.144,.111,0x947852,1.146)
    f.lip(u,7.432,4.019,.133,.097,0xaa6347,.961,true)
    for(let i=-6;i<=6;i++)f.lip(u+i*.298,7.286,.202,.187,.134,clay,.954)
  }
  f.sign(23.48,4.119,3.754,.487,'CENTRALSTATION',clear,'#f8f6df',.219,'bold',32)
  f.box(23.48,4.383,3.961,.626,.238,0x5d332a,.081)
  f.lip(23.48,4.731,4.057,.128,.288,ochre)
  for(const x of [23.48,11.04]){
    for(const s of [-1,1]){
      const U=x+s*.665
      f.panel(U-.607,.406,1.214,2.325,0x637b84,.157,A.reflection)
      f.box(x+s*.067,1.335,.076,2.546,.095,steel,.188)
      f.box(x+s*.169,1.263,.043,.661,.084,gold,.267)
      if(!near)continue
      f.box(U,2.693,1.25,.094,.078,black,.19)
      f.box(U,1.269,1.245,.074,.069,black,.188)
      f.panel(U-.614,.386,1.229,.211,black,.19)
      for(let j=0;j<7;j++)f.panel(U-.469+j*.153,1.613,.069,.032,pale,.188)
    }
  }
  for(const x of [3.05,4.77,6.49,8.21,13.91,15.64,17.37,19.1,20.83]){
    f.arch(x,.749,1.374,3.542,.474,glass,.059,A.reflection)
    f.voussoirs(x,3.776,.672,.517,.113,clay,.142,7)
    for(const y of [1.315,3.474])f.box(x,y,1.374,.086,.093,steel,.113)
    if(near)for(const d of [-.571,0,.571])f.box(x+d,2.063,.052,2.663,.076,black,.105)
  }
}
function canalShops(b,f,near){
  f.panel(.093,.412,26.714,7.243,0xdcb197,.177,A.bond,[0,.02,8.4,2.312])
  f.lip(13.357,6.673,26.794,.145,.29,clay,.068,true)
  f.lip(13.357,6.943,26.794,.115,.214,brown,.069,true)
  f.sign(14.413,5.791,3.944,.574,'CENTRALSTATION',clear,'#faf6e9',.257,'bold',30)
  for(let i=0;i<7;i++){
    const u=1.96+3.87*i,w=i===4?3.443:2.442
    f.panel(u-w*.5,.442,w,4.841,glass,.198,A.reflection,[.189*i,.05,.956+.189*i,1])
    f.lip(u,5.383,w+.209,.145,.295,0x643a2f,.013,true)
    f.lip(u,.41,w+.266,.218,.372,dry,.018)
    f.voussoirs(u,5.043,w/2+.011,.264,.17,ochre,.291,9)
    for(const d of [-.487,0,.487])f.box(u+d*w,2.884,.091,4.854,.101,steel,.23)
    for(const h of [.561,2.482,4.17,5.204])f.box(u,h,w,.081,.099,black,.233)
    if(!near)continue
    for(const v of [-1,1]){
      const d=u+v*w*.246
      f.box(d,3.267,.046,3.761,.094,steel,.241)
      f.panel(d-w*.206,.651,w*.412,.693,0x334040,.264,A.oak)
    }
    if(i===4){
      f.sign(u,3.54,2.991,.375,'Skånetrafiken','#a51a25','#faf8ec',.322,'bold',30)
      f.box(u,1.711,.087,3.481,.144,black,.279)
      for(const d of [-1,1])f.box(u+d*.119,1.598,.054,.691,.068,zinc,.352)
    }else if(i>0&&i!==5&&i!==6){
      for(const d of [-1,1])f.line(u+d*1.028,3.177,.227,u+d*1.028,3.49,.761,.036,black)
    }
    if(i<6)sconce(b,f,u+1.972,3.189,.509)
  }
}
function tower(b,f,near,showDoor){
  const u=2.675
  f.panel(0,7.077,5.35,5.378,0xdfdaca,.037,A.dressed,[.1,0,1.93,1.85])
  // Surround the existing clock face, keeping its hands and minute ticks.
  for(const d of [-1,1]){
    const s=d*PI*.5
    for(let i=0;i<16;i++){
      const m=i*PI/16,a=s-PI*.5+m,h=a+PI/16
      const pt=(t,r,v)=>f.at(u+r*cos(t),10.05+r*sin(t),v)
      b.face(pt(a,1.36,.124),pt(a,1.45,.124),pt(h,1.45,.124),pt(h,1.36,.124),wet)
      b.face(pt(a,1.225,.097),pt(a,1.35,.097),pt(h,1.35,.097),pt(h,1.225,.097),steel)
    }
  }
  for(const y of [7.017,12.434,12.777,13.258,15.996,16.279]){
    f.lip(u,y,5.714,.111,.287,0xb6ab99,.011,true)
  }
  for(const k of [-1,0,1]){
    const x=u+1.46*k
    f.arch(x,13.388,1.138,2.278,.521,0x373a38,.134)
    f.voussoirs(x,15.184,.569,.531,.128,wet,.263,9)
    f.lip(x,13.473,1.206,.161,.247,cream,.037)
    for(const d of [-1,1])f.box(x+d*.586,14.373,.125,1.728,.197,cream,.11)
    if(near){
      f.arch(x,13.604,.753,1.892,.368,0x90a7ad,.148,A.reflection)
      f.box(x,14.314,.061,1.587,.085,steel,.19)
    }
  }
  if(near){
    for(let i=0;i<16;i++){
      f.box(.201+i*.332,12.322,.158,.147,.189,wet,.155)
      f.box(.201+i*.332,12.192,.112,.129,.125,wet,.086)
    }
    for(const s of [-1,1]){
      f.box(u+s*2.413,9.757,.124,5.333,.12,cream,.058)
      f.panel(u+s*2.382-.111,13.299,.22,2.575,wet,.123)
    }
  }
  if(!showDoor)return
  f.panel(.011,.379,5.316,6.392,0xe8e3d6,.052,A.dressed,[0,0,1.81,2.19])
  f.lip(u,.26,5.504,.516,.189,dry,.03,true)
  for(const x of [u-.82,u+.92]){
    f.arch(x,.511,1.27,3.886,.586,0x41494b,.213)
    f.voussoirs(x,3.887,.635,.582,.167,cream,.306,10)
    f.lip(x,.441,1.719,.199,.401,dry,.084)
    f.lip(x,2.79,1.272,.119,.23,black,.106)
    for(const s of [-1,1]){
      f.panel(x+s*.285-.267,.602,.534,2.151,glass,.227,A.reflection)
      f.box(x+s*.059,1.613,.056,2.186,.066,steel,.263)
      f.box(x+s*.143,1.514,.039,.41,.068,zinc,.337)
    }
    const a=f.at(x,5.639,.096)
    sphere(b,...a,.464,.538,.078,wet,6)
    if(near){
      sphere(b,...f.at(x,5.662,.123),.313,.417,.108,0x8e866e,6)
      f.beam(x-.162,5.787,x+.155,5.787,.077,gold,.313)
    }
  }
  f.sign(2.675,4.613,2.881,.395,'BISTRO ROYAL','#322e25','#e7c186',.227,'bold',32)
  sconce(b,f,.415,2.899,.489,.141)
  sconce(b,f,4.944,2.899,.489,.141)
}

function lantern(b,face,p,near){
  const faces=[
    [31.315,-72.825,31.315,-78.175],[31.315,-78.175,25.965,-78.175],
    [25.965,-78.175,25.965,-72.825],[25.965,-72.825,31.315,-72.825]
  ]
  for(const [i,v] of faces.entries())tower(b,face(b,...v),near,!i)
  const flagAt=(t,k)=>p(28.64+.219*sin(7*t)+2.21*t,20.331-k*1.099-.377*t+.122*cos(t*10),-75.5-.827*t)
  for(let i=0;i<8;i++){
    const a=i/8,h=(i+1)/8
    b.face(flagAt(a,1),flagAt(h,1),flagAt(h,0),flagAt(a,0),0xc7ddd8)
  }
  if(near){
    for(const s of [-1,1]){
      const f=face(b,28.64-.975*s,-75.5+.975*s,28.64+.975*s,-75.5+.975*s)
      for(const h of [17.851,18.447])f.line(0,h,0,1.95,h,0,.026,steel,4)
      for(let j=0;j<=4;j++)f.line(j*.486,17.716,0,j*.486,18.451,0,.029,steel,4)
    }
  }
}

function moorings(b,face,near){
  // Line the old dive walls with the district's stone coursing. The two
  // swim exits keep their original bollard intervals and collision shape.
  const sides=[
    face(b,71.539,59,71.539,-43),face(b,98.461,-43,98.461,59),
    face(b,-53.5,86.376,71,86.376),face(b,71,113.624,-53.5,113.624)
  ]
  for(const [i,f] of sides.entries()){
    const W=f.w
    f.panel(0,-4.43,W,4.374,0x736c64,.016,A.dressed,[0,0,W/4,1.3],.38)
    f.box(W*.5,-.17,W,.109,.149,0x847460,.032,A.dressed)
    f.box(W*.5,-3.84,W,.39,.189,0x414f46,.041,A.oxidized)
    if(!near)continue
    for(const x of [.145,W-.145])f.box(x,-2.243,.432,4.39,.833,0x6b6660,-.303,A.dressed,3.8)
    for(let x=3.951;x<W-1.11;x+=15.112){
      if(i<2&&x>26&&x<84)continue
      f.box(x,-2.251,.163,4.032,.121,0x514330,.124,A.oak,3.774)
      for(const y of [-.322,-2.205,-3.316])f.box(x,y,.173,.166,.178,0x383936,.117)
    }
  }
  if(near){
    for(const z of [36.9,48.3])ladders(b,sides[0],59-z,.165)
  }
}

export function coreBricks(claim,face,p){
  function insert(name,X,Z,range,near,draw,far=220){
    const [x,z]=es(X,Z)
    claim({name,x,z,l:x-range,t:z-range,r:x+range,d:z+range},(b,q,detail)=>draw(b,detail),far,near)
  }
  insert('Skeppsbron · kajer',23,35,88,21,(b,n)=>moorings(b,face,n),267)
  insert('Centralplan · markiser',0,0,28,39,(b,n)=>west(b,face,n),300)
  insert('Glashallen · båghall',-57,-49,7,45,(b,n)=>gable(b,face(b,-57.032,-55,-57.032,-43),n))
  insert('Centralplan · stadsvapnet',30.75,-14,13,35,(b,n)=>entrance(b,face(b,30.75,0,30.75,-34),n))
  insert('Centralplan · butikslänga',31,-59.5,15,37,(b,n)=>canalShops(b,face(b,31,-46,31+27/122,-73),n))
  insert('Centralplan · klockan',28.64,-75.5,4,58,(b,n)=>lantern(b,face,p,n),298)
}
