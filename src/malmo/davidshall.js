// Södertull and Davidshallsbron. Local coordinates in metres, measured
// from the mapped stone abutments. Neither the street nor the water moves.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,lathe,ellipse} from './detail.js'
import {front,mansion,pane} from './heritage.js'
import {frontage,storefront,blade} from './retail.js'
import {tables} from './streetcraft.js'

const {max,min,round,PI,cos,sin}=Math
const marble=0xe3dccb,coal=0x242727,lead=0x484844,brass=0xc59655,pine=0x235449
const banks=[[[114,872.4],[109.5,852.1]],[[127.8,847.8],[132.2,867.5]]]
// The City of Malmö's two lists for the Way to Go memorial, 2014/2018.
// Original small silhouettes and a legible plaque for every pair. The
// order along the plinth is indicative, not a reconstruction of the casts.
const artists=[
  'Harry Arnold','Hector El Neco','Sixten Ehrling','Göran frau Hyllie','Olga Hellquist',
  'Jullan Kindahl','Carl Gustaf Kruuse','Edvard Persson','Nils Poppe','Trolle Rhodin',
  'Leif Uvemark','Östen Warnerbring','Bo Widerberg','Oscar Winge','Naima Wifstrand',
  'Eva Remaeus','Gudrun Brost','Git Gay','Maj Lindström',
  'Anita Ekberg','Lasse Holmqvist','Jacques Werup','Ebba Lindqvist','Gaby Stenberg',
  'Emy Storm','Ing-Britt Stiber','Olav Gerthel','Kal P Dal','Kristina Kamnert'
]
function boot(b,f,u,v,L,i,side){
  const high=[1,4,5,14,17,19,23,24,28].includes(i),tall=i%8===0||i===6||i===27
  const patina=[0x887150,0x927951,0x987346,0x906b3b,0x8e7947,0x71694b][i%6]
  const [x,z]=f.pt(u,v),angle=f.angle+side*.083+sin(i*4.9)*.294
  const p=(a,h,r)=>{
    const [X,Z]=from(x,z,angle,a,r*L)
    return [X,.596+h,Z]
  }
  const last=high?.091:.018,W=high?.047:.059
  const cut=(s,d,y,H)=>[
    p(-d,y,s),p(d,y,s),p(.994*d,H*.59+y*.41,s),
    p(.558*d,H,s),p(-.558*d,H,s),p(-.994*d,H*.59+y*.41,s)
  ]
  const sections=[cut(-.52,.535*W,last,last+.083),cut(-.34,.864*W,last,last+.111),
    cut(-.124,.886*W,last*.73,high?.099:.131),cut(.187,W,.011,.078),cut(.397,W*.88,.007,.063),cut(.516,W*.39,.011,.044)]
  for(let k=1;k<sections.length;k++)for(let j=0;j<6;j++){
    const a=sections[k-1],d=sections[k],J=(j+1)%6
    b.face(a[j],d[j],d[J],a[J],tint(patina,[.54,.66,.97,1.4,1.13,.77][j]))
  }
  for(const s of [sections[0],sections.at(-1)])b.face(s[0],s[1],s[3],s[4],patina)
  if(high){
    const [a,y,d]=p(0,0,-.406)
    b.post(a,y,d,.111,.011,lead,5,.026)
  }else if(!tall){
    for(let k=0;k<3;k++){
      const s=-.084+k*.067,y=.13-k*.011
      b.link(p(-.024,y,s),p(.024,y,s),.003,brass,3)
    }
  }
  const [a,y,d]=p(0,last,-.328),h=tall?.236:.097
  if(tall)b.post(a,y+.069,d,h-.066,.047,patina,7,.058)
  b.post(a,y+h,d,.01,.038,0x4c3a21,7,.036,true)
  b.post(a,y+.002-last,d,.009,.089,0x635948,7,.099,true)
}
function lamp(b,f,u,near){
  const [x,z]=f.pt(u,.21)
  b.post(x,.056,z,4.14,.083,pine,8,.057)
  if(!near)return
  lathe(b,x,z,[[.022,.181],[.154,.18],[.294,.126],[.795,.109],[.867,.134],[.94,.075]],pine,-1,10)
  lathe(b,x,z,[[3.85,.087],[3.954,.196],[3.991,.201],[4.087,.268]],pine,-1,8)
  lathe(b,x,z,[[4.083,.268],[4.626,.288],[4.663,.245]],0xffedc4,-1,8)
  lathe(b,x,z,[[4.624,.32],[4.707,.31],[4.91,.083],[5.065,.017]],pine,-1,8)
  for(const t of [0,PI/2,PI,3*PI/2])b.post(x+.265*sin(t),4.057,z+.265*cos(t),.599,.026,pine,4)
}
function shoes(b,q,near){
  for(let k=0;k<2;k++){
    const f=elevation(b,...banks[k]),{w}=f,n=k?14:15
    const l=w-.6,step=l/n
    // Green cast-iron parapet, grey granite cap and the red stone runner.
    f.box(w/2,.281,w,.548,.68,0xaaa79c,.254,A.granite,1.54)
    f.box(w/2,.57,w+.04,.052,.756,0xd4cdc0,.254,A.dressed,1.13)
    b.strip(f.pt(.058,1.35),f.pt(w-.058,1.35),.026,1.372,0xc17a67,A.dressed,1.86)
    for(const y of [.728,1.083,1.241])f.box(w/2,y,w,.044,.052,pine,-.034)
    for(let j=0;j<=n;j++){
      const u=.3+j*step
      f.box(u,.95,.053,.794,.072,pine,-.032)
      if(!near)continue
      f.box(u,1.252,.082,.062,.089,0x547b64,-.032)
      if(j===n)continue
      for(let h=1;h<=6;h++)f.line(u+step*h/7,.647,-.032,u+step*h/7,1.238,-.032,.012,pine,4)
      const idx=(k?15:0)+j,name=artists[idx],c=u+step/2
      for(const side of [-1,1])boot(b,f,c+side*.097,.294,.284+.025*sin(idx),idx,side)
      f.panel(u-.008,.029,.016,.563,0x787263,.636)
      f.panel(c-.264,.275,.528,.201,0x463d2d,.62)
      f.sign(c,.333,.496,.115,name,'#9b7952','#241c13',.64,'bold',19)
      f.panel(c-.089,.416,.178,.009,0xc5a664,.642)
      f.panel(c-.16,.297,.32,.01,0x493327,.642)
      b.strip(f.pt(c,.656),f.pt(c,2.053),.027,.013,0x855b54)
    }
    for(const u of [.128,w-.128])lamp(b,f,u,near)
    for(const v of [.662,2.039])b.strip(f.pt(.058,v),f.pt(w-.058,v),.028,.051,0x714939)
    const a=f.pt(.024,-.152),c=f.pt(w-.024,-.152)
    b.rail(a,c,-.233,.488,.271,0x9e9a94,A.dressed)
    for(let j=1;j<=2;j++){
      const u=w*j/3
      f.box(u,-2.682,.824,3.456,1.546,0x776c62,.418,A.dressed,2.088)
      f.box(u,-2.234,.986,.279,1.641,0x908679,.412,A.dressed)
      f.box(u,-3.958,1.045,.653,1.689,0x4a5144,.418,A.oxidized)
    }
    for(let j=0;j<3;j++){
      const edge=w*j/3,d=w/3
      for(let m=0;m<8;m++){
        const Z=t=>f.at(edge+t*d,-2.25+1.79*sin(t*PI),-.261),a=m/8,r=(m+1)/8
        b.face(Z(a),Z(r),f.at(edge+r*d,-.402,-.261),f.at(edge+a*d,-.402,-.261),0x7d7770,A.dressed)
        if(near)b.link(Z(a),Z(r),.098,0xaba690,5)
      }
    }
  }
}

// Horizontal glazing and mustard ceramic spandrels distinguish this
// early-sixties ensemble from the long rows of shops further south.
function ribbon(b,f,y,h,n,near,accent=0xd7bd68){
  const pitch=f.w/n
  f.panel(0,y+.024,f.w,h-.016,0xe3e1cf,.023,A.dressed,[0,0,f.w/3,.875])
  f.panel(.071,y+.128,f.w-.142,h*.317,accent,.064,A.plaster,[0,0,f.w*.30,.27])
  f.lip(f.w*.5,y+h*.371,f.w,.083,.086,marble,.026)
  if(near){
    f.panel(0,y+h-.239,f.w,.152,0x53504a,.057)
    f.panel(.059,y+h*.398,f.w-.118,h*.518,lead,.057)
  }
  for(let j=0;j<n;j++){
    const u=pitch*j
    f.panel(u+.097,y+h*.404,pitch-.194,h*.513,0xc1d4d7,.076,A.sash,pane(j+round(y)))
    if(!near)continue
    f.panel(u+.013,y+.121,.048,.3*h,0x998865,.077)
    f.panel(u+.024,y+.112,pitch-.052,.055,0x9a8d64,.076)
    f.panel(u+.015,y+h*.388,.064,.544*h,0xd7d3be,.119)
    f.panel(u+pitch*.657,y+h*.406,.046,h*.512,lead,.078)
  }
}
function showroom(f,u,w,h,near,seed){
  const frame=0xefe9e2,p=f.at,a=u-w*.5
  f.panel(a,0,w,h,0xedece7,.042,A.plaster,[0,0,1.4,1.2])
  f.panel(a,.086,w,h*.765,0xbfbeba,.059)
  f.panel(a,.161,w,1.063,0xa19d91,.071,A.concrete)
  if(near){
    const c=seed?0xf9f6ec:0xbcbfbc,t=.886
    const base=0x303030
    f.panel(a+.036,h-.352,w-.072,.08,0xfffcf4,.121)
    for(const d of [-1,1])f.line(a+w*.5+d*.94,.123,.209,a+w*.5+d*.94,h-.209,.209,.017,frame,5)
    const pair=(x1,y1,x2,y2,x3,y3,x4,y4,col,v=.143)=>f.face(p(u+x1,y1,v),p(u+x2,y2,v),p(u+x3,y3,v),p(u+x4,y4,v),col)
    pair(-2.11,.398,-1.98,.839,1.884,.96,2.142,.398,base)
    pair(-2.156,.583,-2.066,.942,2.02,.939,2.186,.547,c,.148)
    pair(-2.153,.831,-1.868,1.058,2.04,1.165,2.173,.873,c,.154)
    pair(-1.502,.981,-.566,1.675,.836,1.674,1.741,1.047,c,.153)
    pair(-1.327,1.096,-.548,1.574,.036,1.566,.076,1.124,0x282e32,.157)
    pair(.163,1.134,.136,1.563,.836,1.562,1.484,1.164,0x41494b,.157)
    for(const d of [-1,1]){
      const x=u+d*1.358
      f.arch(x,.278,.651,.68,.318,0x242729,.172)
      f.panel(x-.241,.332,.482,.389,0x343a3e,.198)
      for(let j=0;j<7;j++){
        const a=j*PI*2/7
        f.beam(x,.626,x+.19*cos(a),.626+.19*sin(a),.029,0xd9d8d2,.222)
      }
    }
    f.panel(u-2,.94,.33,.041,0xfffaeb,.222)
    f.panel(u+1.692,1.084,.352,.039,0xb13327,.222)
  }
  f.panel(a,.044,w,h-.142,0x829598,.283,'glass')
  f.panel(a-.031,0,.068,h,lead,.293)
  f.panel(a,0,w,.134,lead,.306)
}
function tallGround(b,f,w,i,near){
  if(i===2){
    frontage(f,.116,w-.232,3.985,'DIRTY TACO',near,{stock:'counter',frame:coal,entry:.667,bg:'#211e23'})
    if(near){
      f.awning(w*.5,3.553,w-.48,1.53,.511,coal)
      f.sign(w*.5,2.797,2.438,.341,'DIRTY TACO','#211e23','#fefaf5',1.551,'bold',27)
      blade(b,f,1.284,3.8,1.076,.495,'TACO','#202328','#efa98c',near)
    }
  }else if(i===3)storefront(f,w*.5,w-.096,3.963,'UMAMI',near,{door:true,frame:coal,fg:'#eeeae1'})
  else if(i===4){
    storefront(f,1.448,2.762,3.949,null,near,{door:true,frame:lead})
    frontage(f,5.395,w-5.478,3.987,'UMAMI',near,{stock:'counter',entry:.62,bg:'#201e1c',frame:coal})
    if(near){
      f.awning(w-4.684,3.597,8.35,1.321,.568,0x353330)
      for(let j=0;j<4;j++)f.panel(5.522+4.663*j,.402,.431,2.37,0xc36338,.293)
      blade(b,f,w-.311,4.542,1.072,.458,'UMAMI','#181918','#e8c776',near)
    }
  }
}
function crown(b,f,w,H,near){
  f.lip(w*.5,H-.086,w,.292,.249,marble,.017,true)
  if(near){
    f.panel(0,H-.379,w,.149,0x403f3d,.093)
    f.lip(w*.5,H+.087,w,.116,.267,lead)
    for(const u of [.057,w-.057])f.box(u,H*.5,.135,H,.146,marble,.092,A.dressed)
  }
}
function offices(b,q,near){
  const west=q.id===30139,H=q.h
  mansion(b,q,near,H,marble,A.dressed,10,[0,1,2,3,4],marble)
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),{w}=f,visible=(!west&&i===1)||west&&i!==2
    if(!visible){
      if(west)frontage(f,.1,w-.2,3.989,'SÖDERTULL',near,{stock:'office',bg:'#3f524f'})
      else tallGround(b,f,w,i,near)
    }
    const base=visible?7.518:4,n=max(2,round(w/1.94)),count=visible?8:9,h=(H-base-.125)/count
    for(let j=0;j<count;j++)ribbon(b,f,j*h+base,h,n,near,0xd3b75b)
    crown(b,f,w,H,near)
  }
  const f=front(b,q,2),w=f.w
  f.box(w*.5,H+.56,6.52,1.22,5.176,lead,-7.51,A.cast)
  f.lip(w*.5,4.087,w,.17,.528,lead)
}
function shopping(b,q,near){
  const west=q.id===750633,H=q.h,clad=0xcfb465
  const streets=west?[3,4,5,9]:[2]
  mansion(b,q,near,H,marble,A.dressed,2,streets)
  for(const i of streets){
    const f=front(b,q,i),{w}=f
    if(i===3){
      for(let k=0;k<2;k++)showroom(f,2.725+5.123*k,5.123,3.878,near,k)
      f.sign(2.824,3.162,2.635,.664,'Polestar','#f8f6f1','#181817',.365,'bold',42)
      frontage(f,10.44,9.992,3.88,'NALINA',near,{stock:'fashion',frame:0xd9cbb3})
      frontage(f,22.932,w-23.048,3.88,'MIVA FINE ART',near,{stock:'linen',bg:'#eae6d8',fg:'#151917',frame:0xb1a894})
    }else if(i===4||i===5){
      storefront(f,w/2,w-.14,3.88,i===4?'Polestar':'',near,{frame:0xe9e9e6,door:i===4,stock:'office',bg:'#f8f6f1',fg:'#181817'})
    }else if(i===9){
      frontage(f,0,w*.5,3.88,'BIG APPLE',near,{stock:'counter',frame:0x49332b})
      frontage(f,w*.5,w*.5,3.88,'OSTERIA AMORE',near,{stock:'counter',frame:lead})
      if(near)f.awning(.75*w,3.416,w*.48,1.452,.584,0x854039,1)
    }else{
      for(const [j,label] of ['Vibliotek','TRASTIENDA','TUGG'].entries()){
        frontage(f,w*j/3,w/3,3.88,label,near,{stock:'counter',entry:.25,frame:lead})
        if(near)f.awning(w*(j+.5)/3,3.481,w*.324,1.62,.592,coal)
      }
    }
    ribbon(b,f,3.89,H-4.03,max(2,round(w/2.132)),near,clad)
    crown(b,f,w,H,near)
  }
}
function royal(b,q,near){
  const H=q.h
  mansion(b,q,near,H,0xe0d5c0,A.dressed,3,[3],marble)
  const f=front(b,q,3),{w}=f
  const red=0x8e2220
  ribbon(b,f,4.021,3.305,10,near);ribbon(b,f,7.326,H-7.441,10,near)
  crown(b,f,w,H,near)
  for(const [i,title] of ['Skewed','Larsson & Lange'].entries())
    frontage(f,.038+7.299*i,7.252,3.97,title,near,{stock:i?'office':'fashion',bg:i?'#c5b799':'#222323',
      fg:i?'#181c1c':'#f9f1d8',frame:i?0x8b7f62:coal})
  const a=14.686,W=w-a-.072,v=2.089
  for(let i=0;i<4;i++)storefront(f,a+W*(i+.5)/4,W/4-.086,3.65,null,near,{frame:coal,door:i!==0,stock:'press'})
  f.box(a+W/2,3.867,W,.52,2.25,coal,.91,A.cast,4,true)
  f.panel(a,3.552,W,.634,red,2.061)
  f.sign(a+W/2,3.631,6.361,.474,'F I L M S T A D E N','#922520','#fff4d9',2.073,'bold',36)
  f.box(a+W*.5,4.795,5.554,1.184,.141,coal,1.734)
  f.sign(a+W*.5,4.208,5.39,1.131,'R O Y A L','#2c201e','#ff5242',1.824,'bold',67)
  blade(b,f,a+.283,5.726,1.759,1.026,'ROYAL','#261d1e','#ff5142',near)
  if(!near)return
  f.sign(a-1.773,3.843,3.832,.894,'Södertull','#263434','#6cfdba',.529,'italic bold',41)
  for(let j=0;j<2;j++)for(let k=0;k<29;k++){
    const x=a+(k+.5)*W/29
    b.flat(...f.at(x,3.582,v-.598*j-.318),.098,.097,f.angle,0xffe6b2)
  }
  for(let j=0;j<3;j++){
    const x=a+(j+.459)*.816
    f.panel(x-.354,1.021,.705,1.496,coal,.36)
    f.panel(x-.312,1.071,.624,1.397,[0x913a2b,0x457085,0xc08549][j],.386,A.retail,pane(j))
    f.panel(x-.228,1.231,.456,.023,marble,.391)
  }
}

export const canalRows={30139:offices,477284:offices,750633:shopping,504853:shopping,77915:royal}
export function davidshall(data,nav,add,claim){
  // The northern quay is a pedestrian terrace. South of the bridge
  // keep both marked crossings of Regementsgatan completely open.
  for(const q of data.houses)if([750633,477284,504853,299078,983794].includes(q.id)){
    tables(data,nav,claim,q,'Södertull',cafe=>{
      if(q.id===750633)cafe(9,[18.29,21.13,27.7,30.85],[16.693,32.75],0xefe9da,[23.43,'OSTERIA'],0x965340,1.62)
      if(q.id===477284){
        cafe(4,[8.6,11.31,13.85,20.44,23.01],[6.818,15.59],0,[18.91,'UMAMI'],0xb67342,1.382)
        cafe(2,[1.812,4.461,7.011,13.439,15.973],[.248,8.739],0x242b2a,[11.846,'TACOS'],0x34678f,1.698)
      }
      if(q.id===504853)cafe(2,[2.873,5.531,10.278,13.075,20.096,22.857,30.238,33.131],[.49,8.5,15,24.537,34.81],0xe8dfce,null,0x99584a,2.101)
      if(q.id===299078)cafe(0,[15.874,18.483,24.56],[14.271,26.017],0,[23.169,'SOLDE'],0x745244,1.108)
      if(q.id===983794)cafe(2,[11.84,14.474,21.263,23.851],[10.113,25.476],0xe9e0ca,[19.53,'YEMEN'],0x733937,1.289)
    })
  }
  for(const [x,z] of [[134.6,837],[149.34,833.56],[162.27,830.746],[171.98,828.71],[91.6,844.72]]){
    add('tree',x,z,.21,.38,.38,6.8+1.452*sin(x))
    add('bench',x+2.434,z-.435,.217,1.992,.59,.925)
  }
  for(const [x,z] of [[103,844.13],[142.13,835.84],[156.56,831.97],[132.79,874.89],[120.96,893.71]]){
    add('bicycle_parking',x,z,.203,1.63,1.667,1.15)
    add('waste_basket',x-1.446,z+.396,.189,.419,.43,.84)
  }
  claim({name:'Davidshallsbron',x:121,z:860,l:109,r:133,t:847,d:873},shoes,320,47)
  for(const pair of banks){
    const f=elevation(null,...pair)
    nav.block(...f.pt(f.w*.5,.257),f.w,.734,f.angle,1.278)
  }
}

