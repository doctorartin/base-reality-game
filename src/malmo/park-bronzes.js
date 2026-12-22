// Park markers are static, low-poly interpretations. Place the base
// at the OSM artwork node. Art and inscriptions use original geometry.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,sphere,ellipse,lathe} from './detail.js'
import {fixture,stream} from './streetcraft.js'

const {PI,cos,sin}=Math
const TAU=2*PI
const copper=0x456456,dark=0x324740,green=0x567566,oxide=0x679081,
  brass=0xa5936c,granite=0x857a74,light=0xcaad98,slate=0x595b58,stone=0xbeb9a6

// A small bronze casting vocabulary. Joints are continuous. Segment
// points follow each casting's own axis, with taper at both ends.
export function studio(b,{x,z,a},near,y=0,scale=1){
  const pt=(u,h,d=0)=>{
    const [e,s]=from(x,z,a,u*scale,d*scale)
    return [e,y+h*scale,s]
  }
  function oval(u,h,d,r,H,w,col=copper,K=near?5:3){
    sphere(b,...pt(u,h,d),r*scale,H*scale,w*scale,col,K)
  }
  const link=(v,w,r,col=copper,k=near?7:4)=>b.link(pt(...v),pt(...w),scale*r,col,k)
  function bone(v,w,r,s,c=copper){
    const l=Math.hypot(...v.map((q,i)=>q-w[i]))
    if(l<.0001)return
    const n=near?7:4
    const e=(w[0]-v[0])/l,f=(w[1]-v[1])/l,g=(w[2]-v[2])/l
    const m=Math.hypot(e,f)
    const U=m?[f/m,-e/m,0]:[1,0,0]
    const V=[-g*U[1],g*U[0],e*U[1]-f*U[0]]
    const end=(p,R,i)=>pt(...p.map((t,j)=>t+R*(cos(TAU*i/n)*U[j]+sin(TAU*i/n)*V[j])))
    for(let i=0;i<n;i++)b.face(end(v,r,i),end(v,r,i+1),end(w,s,i+1),end(w,s,i),tint(c,.86+.13*cos(TAU*i/n)))
  }
  function panel(v,w,t,d,c){
    b.face(pt(...v),pt(...w),pt(...t),d?pt(...d):null,c)
  }
  function sculptureHead(u,h,d,r=1){
    oval(u,h,d,.126*r,.173*r,.138*r,copper)
    if(!near)return
    oval(u,h+.062*r,d-.015*r,.137*r,.135*r,.142*r,dark)
    oval(u+.041*r,h-.013*r,d+.118*r,.042*r,.063*r,.047*r,green,4)
  }
  function arm(o,m,t,factor=1){
    bone(o,m,.069*factor,.053*factor)
    oval(...m,.056*factor,.055*factor,.054*factor,green,4)
    bone(m,t,.058*factor,.033*factor)
    oval(...t,.054*factor,.067*factor,.037*factor,green,4)
  }
  return {pt,oval,link,bone,panel,sculptureHead,arm}
}

function plinth(b,q,y,r,C){
  const {x,z,a}=q
  b.box(x,.104,z,r+.388,.22,r+.391,slate,a,A.dressed)
  b.box(x,.311,z,r+.144,.21,r+.143,granite,a,A.dressed)
  b.box(x,.203+y*.5,z,r,y-.394,r,C,a,A.dressed)
  b.box(x,y-.031,z,r+.152,.17,r+.154,granite,a,A.dressed)
  b.box(x,y+.094,z,r+.213,.112,r+.211,C,a)
}

function milles(b,q,near){
  // Raised to the existing ten metre column in 1961. Swept leading
  // edges, open space between feathers and a raised foreleg make the
  // silhouette read across Stora dammen, even on the distant mesh.
  const {x,z,a}=q
  const C=0xa69485
  ellipse(b,x,.012,z,3.37,3.37,a,0xb6aba0,A.cobble,near?30:14)
  lathe(b,x,z,[[-.032,2.526],[.142,2.526],[.152,2.291],[.271,2.291],[.281,2.043],[.397,2.043],[.41,1.311]],granite,A.dressed,near?34:14)
  b.box(x,.562,z,2.026,.344,2.026,slate,a,A.dressed)
  b.box(x,5.324,z,1.314,9.332,1.314,C,a,A.dressed,2.863)
  b.box(x,9.92,z,1.461,.163,1.461,granite,a,A.dressed)
  b.box(x,10.031,z,1.186,.117,1.186,dark,a)
  if(near){
    for(let j=0;j<4;j++){
      const v=a+j*PI/2,e=from(x,z,v,-.656,.659),s=from(x,z,v,.656,.659)
      const f=elevation(b,e,s)
      for(let i=1;i<9;i++)f.panel(.001,.804+i*.976,1.311,.018,slate,.003)
    }
  }
  const {oval,bone,link,arm,sculptureHead,panel}=studio(b,q,near,10.058,1.37)
  // Tail is a load-bearing, curved sweep into the pedestal.
  bone([-.237,.02,-.023],[-.858,.718,-.061],.195,.132,dark)
  bone([-.858,.706,-.071],[-.594,1.344,0],.139,.084,dark)
  oval(-.442,1.336,0,.457,.461,.361)
  bone([-.464,1.339,0],[.57,1.924,0],.408,.392)
  oval(.459,1.898,0,.432,.467,.436)
  bone([.562,1.992,0],[.466,2.769,.064],.336,.168)
  oval(.517,2.769,.055,.243,.218,.204)
  bone([.493,2.77,.061],[.934,2.507,.07],.183,.142)
  oval(.925,2.518,.065,.13,.142,.159,green)
  for(const s of [-1,1]){
    const v=s*.247
    bone([.391,2.861,v*.49],[.298,3.103,v*.699],.081,.018)
    const knee=[-.154-.11*s,.993+.116*s,v]
    bone([-.506,1.33,v],knee,.167,.089)
    bone(knee,[-.518,.574+.144*s,v],.092,.078)
    bone([-.518,.589+.144*s,v],[-.217,.229+.154*s,v*.732],.063,.044)
    oval(-.137,.182+.154*s,v*.728,.117,.088,.086,dark)
    const wrist=[1.167+.163*s,2.013+.217*s,v]
    bone([.58,1.821,v],wrist,.137,.071)
    bone(wrist,[1.011+.162*s,1.613+.22*s,v],.072,.053)
    oval(1.098+.162*s,1.614+.22*s,v,.122,.079,.081,dark)
    const base=[.043,1.912,v*.935],high=[-.422,2.992,1.197*s],wing=[-1.742,3.764,2.025*s]
    bone(base,high,.166,.133,green)
    bone(high,wing,.135,.031,green)
    const path=(t,u)=>[-.411-1.294*t-1.035*u,2.989+.739*t-u*(1.106-.879*t),s*(1.195+.875*t-.16*u)]
    panel(base,high,path(.037,1),[-.385,1.754,v*1.371],green)
    panel(high,wing,path(1,.795),path(.037,.99),green)
    const n=near?12:5
    for(let i=0;i<n;i++){
      const t=i/n,f=(i+1)/n
      panel(path(t,.072),path(f,.108),path(f,1.276),path(t,1.053),i%2?copper:green)
      if(near)link(path(t,.107),path(f,1.22),.021,oxide,4)
    }
  }
  // Companion figure rises with the horse, arms reaching above its head.
  bone([-.481,1.734,.166],[-.491,2.531,.079],.171,.224,green)
  oval(-.462,2.407,.049,.18,.231,.257,copper)
  bone([-.466,2.56,.068],[-.42,2.754,.049],.083,.076)
  sculptureHead(-.38,2.831,.045,1.041)
  for(const s of [-1,1]){
    const v=.312*s
    arm([-.446,2.523,v*.37],[-.139,2.889+.261*s,v],[.085+s*.337,3.261+s*.283,v*1.26])
    bone([-.51,1.914,v*.34],[-.219,1.447,v*1.226],.123,.086)
    bone([-.212,1.474,v*1.226],[-.549,1.153,v*1.56],.089,.061)
  }
}

function goose(t,u,h,d,s,neck,near){
  const {oval,bone,panel}=t
  for(const j of [-1,1]){
    bone([u+.071*j,h+.075,d+.083*j],[u+.034*j,h+.291,d+.087*j],.027,.023,dark)
    oval(u+.071*j+.054*s,h+.051,d+.087*j,.114,.035,.063,green,4)
  }
  oval(u,h+.366,d,.349,.197,.191)
  oval(u-.05*s,h+.417,d+.133,.235,.133,.066,green)
  const q=[u+.264*s,h+.43,d],r=[u+.196*s,h+.587+(neck-.65)*.71,d],v=[u+.332*s,h+neck,d]
  bone([u-.042*s,h+.327,d],q,.183,.098)
  bone(q,r,.091,.065,green)
  bone(r,v,.073,.06,green)
  oval(...v,.11,.092,.103,copper)
  bone([u+.417*s,h+neck-.01,d],[u+.567*s,h+neck-.046,d],.058,.026,brass)
  if(near){
    oval(u+.357*s,h+neck+.019,d+.089,.023,.023,.017,dark,3)
    panel([u+.053*s,h+.511,d],[u-.334*s,h+.336,d+.154],[u-.477*s,h+.583,d+.079],[u-.199*s,h+.543,d],oxide)
  }
}
function gass(b,q,near){
  const {x,z,a}=q
  b.flat(x,.031,z,4.7,2.81,a,0xb9a999,A.cobble,[0,0,1.25,.871])
  const t=studio(b,q,near,.043,.983)
  const {oval,bone,arm,sculptureHead}=t
  goose(t,-1.535,.023,.313,1,.846,near)
  goose(t,.702,.023,.227,-1,.621,near)
  goose(t,1.354,.023,-.327,-1,.961,near)
  // Slim standing silhouette in shorts on the cobbled terrace.
  for(const s of [-1,1]){
    bone([-.335+s*.139,.523,.065*s],[-.322+s*.166,.116,.147*s],.076,.042)
    bone([-.343+s*.103,.794,0],[-.335+s*.139,.467,.065*s],.107,.11,dark)
    oval(-.318+s*.158,.073,.143*s+.042,.089,.059,.149,dark)
  }
  oval(-.343,.779,.002,.212,.149,.143,dark)
  bone([-.338,.788,0],[-.349,1.239,-.026],.171,.215,copper)
  oval(-.341,1.228,-.013,.219,.089,.133,green)
  bone([-.339,1.22,0],[-.321,1.371,-.018],.079,.062)
  sculptureHead(-.316,1.463,.002)
  arm([-.533,1.22,-.019],[-.621,.976,.047],[-.572,.737,.088])
  arm([-.165,1.221,-.018],[-.087,.996,.128],[-.141,.759,.093])
}

function bust(b,q,near){
  plinth(b,q,1.411,.621,stone)
  const {oval,bone,sculptureHead,panel}=studio(b,q,near,1.566,1.26)
  bone([0,0,0],[0,.301,0],.184,.237)
  oval(0,.224,0,.331,.166,.197,green)
  oval(0,.286,0,.276,.171,.171)
  bone([0,.381,0],[0,.498,.017],.119,.1,dark)
  sculptureHead(0,.527,.042,1.111)
  if(near){
    for(const s of [-1,1])panel([s*.176,.382,.102],[s*.078,.409,.143],[0,.143,.206],null,dark)
    const [e,z]=from(q.x,q.z,q.a,0,.317)
    b.box(e,.938,z,.403,.261,.029,dark,q.a)
    b.sign(e+.023*sin(q.a),.946,z+.023*cos(q.a),.361,.065,q.a,q.label.includes('Gustaf')?q.label:'A. C. HOLM','#263932','#eedebe','bold',19)
  }
}
function sunflower(b,q,near){
  plinth(b,q,1.824,.88,light)
  const {x,z,a}=q
  const {oval,bone,arm,sculptureHead,pt,link}=studio(b,q,near,1.978,1.223)
  for(const s of [-1,1]){
    const v=s*.14
    bone([s*.112,.898,.047],[v,.51,.096+s*.09],.098,.072)
    bone([v,.51,.096+s*.09],[v,.094,-s*.079],.084,.051,green)
    oval(v,.068,-s*.079+.093,.069,.056,.139,green)
    arm([s*.191,1.356,-.104],[s*.522,1.457,-.097],[s*.803,1.612,-.134])
  }
  oval(0,.917,.024,.216,.213,.162)
  bone([0,.931,.035],[0,1.352,-.121],.136,.193)
  oval(0,1.332,-.119,.228,.088,.152,green)
  bone([0,1.333,-.127],[0,1.52,-.197],.091,.074)
  sculptureHead(0,1.581,-.178,1.02)
  if(!near)return
  const u=from(x,z,a,-.44,.456),v=from(x,z,a,.44,.456)
  const f=elevation(b,u,v)
  f.beam(.438,.471,.438,1.238,.057,copper,.039)
  for(const s of [-1,1]){
    f.beam(.438,.772,.44+s*.238,.936,.076,copper,.055)
    f.beam(.438,.616,.44+s*.211,.749,.041,green,.043)
  }
  for(let i=0;i<18;i++){
    const t=TAU*i/18
    f.beam(.438,1.257,.438+cos(t)*.294,1.257+sin(t)*.289,.062,brass,.036)
  }
  const C=f.at(.438,1.257,.101)
  sphere(b,...C,.121,.121,.081,green,5)
  for(let i=0;i<6;i++)link([.101,1.547,-.24],[.087*sin(i),1.291+i*.007,-.336-i*.01],.028,dark,5)
}

function annalisa(b,q,near){
  const {x,z,a}=q
  lathe(b,x,z,[[-.072,1.006],[.139,1.007],[.189,.967],[.173,.852],[.022,.817]],granite,A.dressed,near?32:17)
  ellipse(b,x,.109,z,.872,.872,0,0xacc7c7,A.water,near?29:19)
  const {oval,link,arm,bone,sculptureHead}=studio(b,q,near,.127)
  // Four bronze turtles underneath a hoop and a simplified cast figure.
  for(let i=0;i<4;i++){
    const t=TAU*i*.25+.685,u=.58*cos(t),v=.58*sin(t)
    oval(u,.106,v,.158,.121,.19,copper)
    oval(u*.814,.197,v*.811,.076,.073,.068,green)
    const X=from(x,z,a,u*.887,v*.887)
    if(near){
      stream(b,X[0],X[1],t+PI-a,.336,.111,.466,.555,.013,6)
      for(const s of [-1,1])oval(u+.161*s,.068,v,.068,.035,.086,green)
    }
  }
  oval(0,.143,0,.302,.232,.235,green)
  const n=near?27:13
  const loop=t=>[.732*cos(t),1.083+.739*sin(t),.163*sin(t)]
  for(let i=0;i<n;i++)link(loop(TAU*i/n),loop(TAU*(i+1)/n),.028,green,5)
  bone([0,.362,-.044],[-.103,.632,.058],.055,.061)
  bone([-.103,.631,.058],[.015,.891,0],.072,.09)
  bone([-.396,.62,-.146],[-.219,.706,.031],.059,.063)
  bone([-.219,.706,.031],[.024,.847,.073],.068,.088)
  bone([0,.793,0],[.124,1.086,0],.232,.101,dark)
  bone([.124,1.083,0],[.194,1.257,.015],.103,.129)
  arm([.106,1.234,.049],[-.132,1.37,.108],[-.362,1.504,.138],.724)
  arm([.237,1.249,.048],[.405,1.267,.046],[.644,1.374,.064],.731)
  sculptureHead(.262,1.403,.03,.87)
}
function stones(b,q,near){
  const {x,z,a}=q
  for(const s of [-1,1]){
    const [u,v]=from(x,z,a,s*1.377,.146*s)
    const h=s>0?4.274:4.632
    const yaw=a+.197*s
    b.box(u,h*.5-.014,v,1.34,h,1.009,s>0?0x988872:0x9e927f,yaw,A.dressed,2.1)
    if(!near)continue
    for(const j of [0,1]){
      const f=elevation(b,from(u,v,yaw+j*PI,-.67,.51),from(u,v,yaw+j*PI,.67,.51))
      for(let k=0;k<23;k++){
        const d=.083*(1.22+cos(k*.717+j*3))
        f.lip(.67+.06*cos(k),.228+k*.174,1.136-d,.069,d*.26,k%2?granite:slate,.015,true)
      }
    }
  }
}

function other(b,q,near){
  const {x,z,a}=q
  const {oval,arm,bone,link}=studio(b,q,near)
  if(q.label==='Marmorlyran'){
    const marble=0xe6e1d5
    b.box(x,.143,z,1.891,.298,.813,granite,a,A.dressed)
    for(const s of [-1,1]){
      const sections=[[0,.38,0],[.317*s,.663,0],[.694*s,1.103,.018],[.536*s,1.878,-.033],[.754*s,2.376,.043]]
      for(let j=1;j<5;j++)bone(sections[j-1],sections[j],.222,.182,marble)
      oval(.749*s,2.369,.042,.183,.199,.184,marble,4)
    }
    for(let i=-1;i<=1;i++)link([i*.155,.713,.029],[i*.168,1.992,.029],.018,granite)
    link([-.58,1.991,.029],[.58,1.992,.029],.066,marble)
  }else if(q.label==='Den talande staden'){
    b.box(x,.189,z,1.636,.397,1.103,granite,a,A.dressed)
    for(const s of [-1,1]){
      const [u,v]=from(x,z,a,.428*s,.093)
      b.box(u,1.26,v,.891,1.831,.202,copper,a-s*.215)
      const f=elevation(b,from(u,v,a-s*.215,-.447,.116),from(u,v,a-s*.215,.447,.116))
      if(near)for(let k=0;k<9;k++)f.box(.414+.088*cos(k),.717+.13*k,.547,.042,.023,green,.037)
    }
    oval(0,2.193,0,.223,.223,.223,oxide)
  }else{
    b.box(x,.204,z,2.346,.416,1.224,stone,a,A.dressed)
    oval(-.264,.639,.044,.436,.243,.283)
    oval(-.527,.746,.028,.287,.308,.267,green)
    oval(-.744,1.021,.067,.136,.185,.134)
    for(const s of [-1,1]){
      const M=[.422,.774+s*.217,s*.197]
      bone([-.117,.671,.12*s],M,.162,.11)
      bone(M,[.962,.489,.144*s],.105,.068,green)
      arm([-.578,.844,s*.15],[-.856,.626,.242*s],[-.673,.496,s*.357])
    }
  }
}
export function parkArt(data,nav,claim){
  const rows=[
    ['Människan och Pegasus',-744.19,865.45,.242,2.812,2.826,14.352,milles],
    ['Pojke med gäss',-732.97,727.1,.07,3.985,1.171,1.72,gass],
    ['Solrosen',-346.01,632.26,-1.687,1.197,1.214,4.173,sunflower],
    ['Gustaf Rydberg',-570.61,628.37,2.124,.893,.87,2.368,bust],
    ['Konsul Anders Caspar Holm',-499.74,712.57,-1.477,.914,.934,2.363,bust],
    ['Anna-Lisa',-403.72,865.81,.573,1.996,1.931,1.969,annalisa],
    ['Sunes stenar',-297.1,906.3,-.137,4.083,1.572,4.621,stones],
    ['Marmorlyran',-378.28,923.19,-1.083,1.879,.811,2.517,other],
    ['Den talande staden',-358.55,730.32,.154,1.758,1.016,2.338,other],
    ['Liggende pige',-510.34,831.5,.141,2.338,1.252,1.149,other]
  ]
  for(const [name,x,z,a,w,d,h,build] of rows){
    if(build===stones){
      for(const s of [-1,1])fixture(data,nav,null,...from(x,z,a,s*1.377,.146*s),a+.197*s,1.34,1.009,h)
    }else fixture(data,nav,null,x,z,a,w,d,h)
    claim({name,label:name,x,z,a,l:x-w,t:z-d,r:x+w,d:z+d},build,build===milles?356:107,build===milles?55:33)
  }
}
