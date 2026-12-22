// Davida 16. The old concert hall has been converted into offices.
// One shared podium, two different exterior schedules. No false hall
// entrance or route through the building.
import {A} from './materials.js'
import {front,pane} from './heritage.js'
import {fixture} from './streetcraft.js'
import {frontage,storefront} from './retail.js'
import {nameplate} from './addresses.js'
const {abs,min,max,round,PI,cos,sin}=Math
const plaster=0xfff9ea,chalk=0xfffef9,glazing=0x9daeae,cap=0xbcb8aa,
  granite=0xa9a399,steel=0xa7a7a4,iron=0x444342,black=0x232524,light=0xffedd2,
  navy='#24272a',paper='#f2efe9'
const lobby=14.744

function drum(b,f,u,near){
  // Clear revolving door segments, radial stiles, metal cap and two
  // short fixed flanking screens. The path along the front stays open.
  const [x,z]=f.pt(u,.127),R=1.332
  const p=(a,y,r=R)=>f.at(u+r*sin(a),y,.127+r*cos(a))
  f.panel(u-2.267,.034,4.534,3.519,0xe1b879,.138,38,[.125,0,.927,1])
  for(let i=0;i<16;i++){
    const a=PI*(i/16-.5),c=PI*((i+1)/16-.5)
    b.face(p(a,2.77),p(c,2.77),p(c,3.164),p(a,3.164),iron)
    b.face(p(a,3.164),p(c,3.164),[x,3.164,z],null,iron)
    if(i>4&&i<11||!near)continue
    b.face(p(a,.064),p(c,.064),p(c,2.754),p(a,2.754),glazing,'glass',[i/16,0,(i+1)/16,1])
    if(i===4||i===11)b.link(p(i===4?c:a,.054),p(i===4?c:a,2.79),.038,steel,4)
    for(const y of [.196,1.305,2.733])b.link(p(a,y),p(c,y),y===1.305?.018:.034,steel,4)
  }
  if(!near)return
  b.post(x,.007,z,2.775,.086,steel,8)
  for(const a of [-.429,1.142]){
    b.face(p(a,.077,.156),p(a,.077,1.243),p(a,2.754,1.243),p(a,2.754,.156),light,'glass')
    b.link(p(a,.052,1.246),p(a,2.779,1.246),.041,steel,5)
    for(const y of [.167,1.251,2.713])b.link(p(a,y,.093),p(a,y,1.246),.033,steel,5)
  }
  for(const s of [-1,1])f.box(u+s*2.016,1.724,.086,3.433,.126,iron,.194)
}
function vestibule(b,f,near){
  drum(b,f,lobby,near)
  const u=lobby,w=12.119
  f.box(u,3.409,w,.37,2.615,black,1.286,-1,3,true)
  f.lip(u,3.591,w+.081,.081,.367,steel,2.303,true)
  f.box(u,4.022,w-.317,.885,.11,iron,2.466,-1,3,true)
  f.sign(u,3.62,w-.419,.821,'QUALITY HOTEL THE MILL',navy,paper,2.542,'bold',47)
  if(near){
    for(let i=-6;i<=6;i++)
      f.box(u+i*.887,3.212,.238,.027,.221,light,2.136,-1,3,true)
    for(const side of [-1,1])f.box(u+side*2.214,1.884,.342,2.134,.197,black,.226)
    f.sign(u+2.214,2.534,.317,.231,'19',navy,paper,.344,'bold',23)
    f.sign(u-2.214,2.534,.317,.231,'Q',navy,paper,.344,'bold',24)
  }
}
function hotelGround(b,f,i,near){
  const w=f.w,white=0xe3dfd6
  f.panel(0,.01,w,4.833,iron,.026)
  if(i===1){
    const l=lobby-2.266,r=lobby+2.266
    const n=7,step=(w-r)/n
    for(let j=0;j<n;j++)
      storefront(f,r+step*(.5+j),step-.057,4.187,null,near,{stock:'office',seed:15+j,back:.051,frame:black})
    frontage(f,.041,l-.081,4.139,'The Social Bar & Bistro',near,{step:3.817,stock:'counter',seed:6,frame:iron,bg:navy,fg:paper,entry:-1})
    vestibule(b,f,near)
  }else if(i===2||i===3){
    frontage(f,.082,w-.164,4.139,i===2?'The Social':null,near,{step:3.228,stock:'counter',seed:4,frame:iron,bg:navy,fg:paper,entry:i===2?.52:-1})
  }else{
    f.panel(.193,.24,w-.387,3.994,glazing,.061,A.curtain,[0,0,w/11,.25])
    if(near){
      const n=round(w/1.716)
      for(let j=0;j<n;j++)f.box((j+.5)*w/n,2.18,.091,4.31,.102,black,.128)
    }
  }
  f.lip(w*.5,4.594,w,.378,.428,white,.024,near)
  if(i===0)nameplate(f,{u:2.213,width:3.224,name:'Gustav Möllers gata',block:'Kv. Davida'},3.06)
}
function tower(b,q,i,near){
  const f=front(b,q,i),w=f.w,h=q.h,dy=(h-5.86)/12
  const rows=12,n=max(2,round((w-.854)/3.45)),bay=(w-.854)/n
  if(i!==4)hotelGround(b,f,i,near)
  const first=i===4?3:0
  if(!near){
    f.panel(.368,5.04+first*dy,w-.736,h-6.108-first*dy,0xbec5ba,.056,A.curtain,[0,0,n*.252,(rows-first)*.252])
    for(let j=1;j<n;j++)
      f.panel(.238+bay*j,4.84+first*dy,.429,h-5-first*dy,plaster,.085)
  }else for(let j=0;j<n;j++){
    const u=.427+(j+.5)*bay,bw=bay*(j===0||j===n-1?.809:.856)
    const group=i===1&&(j===2||j===3||j===4||j===5)
    if(group)f.panel(u-bay*.5,4.778,bay,h-5.616,iron,.053)
    for(let k=first;k<rows;k++){
      const y=4.82+dy*k,win=dy*(group?.884:.697),v=group?.183:.044
      const x=u-bw/2
      f.panel(x,y+.251,bw,win,black,v)
      f.panel(x+.075,y+.331,bw-.146,win-.165,group?0x8e9694:glazing,v+.037,A.curtain,pane(j,k,4,4))
      f.panel(x+bw*(j%2?.661:.302),y+.251,.087,win,iron,v+.082)
      if(k<6||group)f.lip(u,y+.241,bw+.065,.111,.193,steel,v,true)
      if(k<3){
        f.box(x+.02,y+.261+.5*win,.087,win,.183,iron,v+.067)
        f.box(x+bw-.02,y+.261+.5*win,.087,win,.183,iron,v+.067)
      }
    }
  }
  f.lip(w*.5,h-.271,w,.427,.186,plaster,.034,near)
  f.lip(w*.5,h-.029,w,.083,.237,iron)
  if(i===1||i===4){
    const u=i===1?lobby:42
    f.box(u,h-.263,13.411,1.657,.23,iron,.424,-1,3,true)
    f.sign(u,h-.989,13.243,1.492,'QUALITY HOTEL',navy,paper,.561,'bold',43)
  }
}
function offices(b,q,i,near){
  if(i===2)return
  const f=front(b,q,i),w=f.w
  const at=i===3?w*.948:i===5?w*.307:-1
  const count=max(1,round(w/3.754)),bay=w/count
  for(let j=0;j<count;j++){
    const u=bay*(j+.5),bw=bay-.34,l=u-bw/2
    for(let k=0;k<4;k++){
      if(!k&&at>0&&abs(u-at)<=bay*.5)continue
      const y=k?4.264+(k-1)*3.764:.418,H=k?2.611:3.139
      f.panel(l,y,bw,H,0x939f9e,.065,A.curtain,pane(j,k,4,4))
      if(near){
        f.lip(u,y-.046,bw+.097,.133,.204,cap,.023,true)
        f.panel(l+bw*.68,y,.086,H,iron,.129)
        f.panel(l,y+.655*H,bw,.089,iron,.117)
        for(const x of [l,l+bw])f.box(x,y+H*.5,.087,H,.212,steel,.061)
      }
    }
  }
  if(at>0){
    const name=i===3?'21':'5',color=i===5?0x487357:iron
    storefront(f,at,3.354,3.291,null,near,{stock:'office',frame:iron,door:true,back:.104})
    f.box(at,3.478,4.35,.344,.609,color,.327,-1,3,true)
    f.sign(at+1.543,2.134,.491,.496,name,navy,paper,.511,'bold',36)
    if(i===5)f.sign(at,3.341,3.632,.293,'Arbetsförmedlingen','#35614a',paper,.645,'bold',28)
  }
  if(i===0)nameplate(f,{u:2.411,width:2.331,name:'Amiralsgatan',block:'Kv. Davida'},2.921)
  if(i===4)nameplate(f,{u:w-2.288,width:2.328,name:'Föreningsgatan',block:'Kv. Davida'},2.884)
  for(const y of [3.916,15.77])f.lip(w*.5,y,w,.358,.227,cap,.041,near)
}
export function davidablock(b,q,near){
  const hotel=q.id===693872
  b.extrude(q.ring,-.011,q.h,hotel?plaster:chalk,A.marble,4.538,iron)
  q.ring.forEach((v,i)=>(hotel?tower:offices)(b,q,i,near))
  if(hotel){
    b.box(533.611,45.421,1035.429,19.65,2.018,6.53,granite,.498,A.cast)
    b.box(533.611,46.533,1035.429,19.91,.191,6.82,iron,.498)
  }else{
    b.box(555.083,16.909,1072.624,22.64,1.818,15.374,cap,.498,A.cast)
    b.box(555.083,17.886,1072.624,22.981,.176,15.688,iron,.498)
  }
}
export function towerFoot(data,nav,q){
  const f=front(null,q,1)
  fixture(data,nav,q,...f.pt(lobby,.669),f.angle,2.553,1.354,3.248)
}
