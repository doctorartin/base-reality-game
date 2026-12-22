// From one side of Neptunigatan to the other. The former terminus,
// Saint Nikolai chapel and Tenoren all have independent roof profiles.
import {quad,from} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,casement,clock,pane,awningDoor,flag} from './heritage.js'
import {elevation,lathe,ridge} from './detail.js'
import {sconce,fixture} from './streetcraft.js'
import {frontage} from './retail.js'
import {railing,row} from './rows.js'
const {round}=Math
const black=0x302a25,gray=0x928981,paint=0x415347,red=0xeacfaf,trim=0xa2694c,
  brass=0xcb9b57,cream=0xf5ebca,slate=0x8a8882,clear='#00000000'

function vastra(b,q,near){
  const south=front(b,q,2),north=front(b,q,0)
  const H=8.453
  b.extrude(q.ring,-.092,H+.092,red,A.bond,3.54,slate,false)
  b.surface(q.poly,H,slate,A.roof,3.39)
  for(const [i,n] of [[0,12],[1,4],[2,9],[3,0],[4,2],[5,4]]){
    const f=front(b,q,i),w=f.w,d=w/(n||1)
    f.panel(0,.01,w,.685,0xb6aaa0,.037,A.dressed,[.1,0,w/3.3,.24])
    f.lip(w*.5,4.612,w,.161,.171,0x936348)
    f.lip(w*.5,H-.279,w,.233,.274,0x965c42)
    f.lip(w*.5,H,w+.457,.227,.522,0x584234,.034,true)
    for(let j=0;j<n;j++){
      const u=(j+.5)*d
      const lobby=i===2&&j===4||i===0&&j===5||i===1&&j===2
      if(lobby){
        f.arch(u,.036,2.447,3.948,1.121,0x91aca2,.075,A.reflection)
        f.voussoirs(u,2.88,1.215,1.094,.254,trim,.172,14,A.lintel)
        awningDoor(f,u,2.271,.012,2.852,null,near,paint)
        if(near){
          sconce(b,f,u+1.452,2.877,.411,.182)
          sconce(b,f,u-1.452,2.877,.411,.182)
          f.sign(u,3.027,1.992,.319,'RESTAURANG  &  BAR','#21362f','#fcebd3',.261,'bold',23)
        }
      }else{
        casement(f,u,.772,d*.547,3.065,near,trim,.722,.043,j)
        if(near){
          f.panel(u-.041,.78,.082,2.787,paint,.089)
          f.panel(u-d*.245,2.872,d*.49,.064,paint,.096)
          if(i===2&&j!==3&&j!==5)f.awning(u,3.373,d*.977,1.384,.664,paint)
        }
      }
      casement(f,u,5.468,d*.496,1.908,near,trim,.155,.05,j)
      if(!near)continue
      f.box(j*d+.141,4.268,.294,7.925,.194,red,.042,A.bond,3.541)
      for(let k=0;k<4;k++)f.panel(d*(j+k*.241+.023),7.954,.257,.324,trim,.079)
      f.lip(u,5.343,d*.615,.142,.163,0xa08c75)
    }
  }
  const [x,z]=north.pt(north.w*.5,-6.98)
  ridge(b,x,z,north.w+.913,15.346,north.angle,H+.077,3.295,slate,0x964d35,A.roof,1.812)
  for(const [i,u] of [[0,north.w*.46],[2,south.w*.5]]){
    const f=i?south:north
    const [x,z]=f.pt(u,-2.564)
    f.box(u,H+.497,5.236,1.205,4.491,red,-1.848,A.bond)
    ridge(b,x,z,5.998,5.478,f.angle+Math.PI*.5,H+1.021,1.345,slate,0x954a35,A.roof)
    clock(f,u,H+.936,.876,.604,black,cream,black)
    f.box(u,4.556,7.819,.572,.224,black,.199)
    f.sign(u,4.304,7.616,.508,'V Ä S T R A   S T A T I O N','#282520','#ffefcf',.334,'bold',33)
    if(near)for(const s of [-1,1])f.box(u+s*4.662,4.787,.091,7.042,.118,black,.255)
  }
  for(const u of [3.958,10.367,north.w-7.192,north.w-3.677]){
    north.box(u,H+1.783,.937,4.689,.941,red,-5.066,A.bond)
    north.box(u,H+4.178,1.123,.182,1.146,0x6a4840,-5.066)
  }
}

function tenoren(b,q,near){
  const H=52.816,d=22.423,x0=front(b,q,0),A0=x0.angle
  const w=x0.w
  const [x,z]=x0.pt(w/2,-d*.514)
  const ring=quad(x,z,w,d,A0)
  const brick=0xe3aa94
  // Public storefronts turn the corner onto the square below the
  // much smaller tower slab. Two open roof terraces flank the top room.
  b.extrude(q.ring,-.104,4.884,brick,A.bond,3.331,gray,false)
  b.surface(q.poly,4.78,gray,A.roof,3.661)
  b.extrude(ring,4.702,H-4.702,brick,A.bond,3.761,gray,false)
  b.surface([ring],H,gray,A.roof,3.517)
  b.box(x,H+1.391,z,11.02,2.782,12.42,brick,A0,A.bond)
  b.box(x,H+2.787,z,11.211,.219,12.577,0x8f8b86,A0,A.roof)
  for(let i=0;i<4;i++){
    const f=front(b,q,i)
    if(i===0)frontage(f,.161,w-.392,4.291,'grönt o’ gott',near,{stock:'counter',entry:.422,bg:'#436047'})
    else{
      const n=round(f.w/4.849)
      for(let j=0;j<n;j++){
        const d=f.w/n,U=(j+.5)*d
        if(i===1&&j===n-3)awningDoor(f,U,d*.67,.061,3.176,'9',near,black)
        else casement(f,U,.391,d*.746,3.363,near,black,0,.088,j,2)
      }
    }
    const p=elevation(b,ring[(i+1)%4],ring[i]),C=p.w>20?7:6
    const pitch=(H-5.027)/17,g=p.w/C
    for(let k=0;k<17;k++){
      const enlarged=k===0||k>=15,Y=4.923+k*pitch
      const h=enlarged?2.416:1.817
      for(let j=0;j<C;j++){
        const u=(j+.5)*g,bay=i%2&&(j===0||j===C-1)
        const W=bay?2.59:1.89,L=u-W*.5,y=Y+pitch-h-.213
        p.panel(L-.074,y-.047,W+.138,h+.137,0x472e29,.032)
        p.panel(L,y,W,h,0xe5d6c6,.059,A.frame,pane(k+j,k*11+i),.79)
        if(near&&k<6){
          p.panel(L,y,.128,h,0x776659,.106)
          p.panel(L,y-.062,W,.117,0x65594f,.172)
        }
        if(bay){
          if(near&&k<6)railing(b,p,u,Y+.021,2.826,true,0x89857e,1.136)
          else{
            p.panel(u-1.365,Y+.043,2.731,.924,0x918479,1.015,A.oxidized)
            p.lip(u,Y+.039,2.914,.162,1.15,0xc0ad9c,.038,true)
          }
        }
      }
    }
    p.panel(0,H-.209,p.w,.224,gray,.023)
    p.panel(0,H,p.w,.791,0x98989b,.032,A.oxidized,[0,0,p.w/3.018,.143])
  }
}

function nikolai(b,q,near){
  const H=q.h
  b.extrude(q.ring,-.102,H+.102,red,A.bond,3.617,gray,false)
  b.surface(q.poly,H,slate,A.roof,3.651)
  const f=front(b,q,0),r=front(b,q,1)
  const [x,z]=f.pt(f.w*.5,-r.w*.5)
  ridge(b,x,z,r.w+.351,f.w+.437,r.angle,H+.032,1.647,0xbf8060,0xb16949,A.pantile)
  f.lip(f.w*.5,.319,f.w,.624,.154,gray)
  f.box(f.w*.795,3.699,f.w*.393,7.411,.745,red,.136,A.bond,3.495)
  f.panel(f.w*.646,4.737,f.w*.299,2.079,black,.516)
  f.lip(f.w*.795,7.411,f.w*.405,.178,.836,black,-.236)
  const [X,Z]=f.pt(f.w*.795,.885)
  lathe(b,X,Z,[[5.171,.513],[5.251,.472],[5.422,.358],[6.006,.287],[6.154,.167],[6.216,.025]],
    0xb18d50,-1,near?14:7)
  b.post(X,5.136,Z,1.405,.051,0x714e2f,6)
  f.box(f.w*.795,6.451,1.466,.103,.524,black,.685)
  f.box(f.w*.795,8.094,.107,1.516,.109,brass,.273)
  f.box(f.w*.795,8.239,.837,.101,.117,brass,.273)
  awningDoor(f,2.364,2.257,.025,2.825,'S:t Nicolai kapell',near,0xa17057)
  if(near){
    sconce(b,f,.737,2.614)
    f.sign(4.366,1.626,.853,.436,'Svenska kyrkan','#564332','#fce7cb',.245,'bold',22)
    for(let j=0;j<7;j++){
      const u=(j+.5)*r.w/7
      casement(r,u,2.692,.491,1.805,near,cream,0,.062,j)
    }
  }
}
function sjoman(b,q,near){
  const west=q.id===345078
  row(b,q,near,{sides:{0:{n:west?5:3},1:{n:west?15:13},2:{n:4},3:{n:west?15:13}},
    width:.528,base:3.766,trim:cream,wall:0xe6b8a6,cover:0xbab5b0,cornice:false,style:1,
    cap(b,f,H,i){
      if(west&&i===0)f.sign(f.w*.5,4.017,10.687,.862,'SVENSKA  KYRKAN   MALMÖ',clear,'#fff3d4',.359,'bold',42)
    }})
}

export const westernBuildings={262828:vastra,76704:tenoren,345078:sjoman,657268:sjoman,229630:nikolai}

function sailors(b,q,near){
  const a=-2.774,x=-242.788,z=114.44
  const p=elevation(b,[x,z],from(x,z,a,1))
  const steel=0x383434
  flag(b,-249.349,114.739,11.31,0x1767a0,-.644,2.733)
  if(!near)return
  // Stock and crown of the anchor are separate from the curved arms.
  // Rested low on two timber saddles in the church courtyard.
  for(const u of [-.559,.648])p.box(u,.114,1.253,.229,.198,0x70472e,0,A.oak)
  p.line(0,.381,-1.167,0,.736,1.273,.113,steel,7)
  p.line(-.981,.641,.827,.981,.641,.827,.067,steel,6)
  for(const s of [-1,1]){
    p.line(.892*s,.508,-.446,.441*s,.364,-1,.081,steel,6)
    p.line(.441*s,.364,-1,0,.342,-1.111,.099,steel,6)
    b.face(p.at(.651*s,.476,-.424),p.at(.946*s,.639,-.162),
      p.at(1.134*s,.502,-.765),null,steel)
    p.box(.998*s,.647,.144,.13,.141,steel,.824)
  }
  for(let i=0;i<13;i++){
    const t=i*Math.PI*2/13,k=(i+1)*Math.PI*2/13
    p.line(.138*Math.cos(t),.787,1.346+.138*Math.sin(t),
      .138*Math.cos(k),.787,1.346+.138*Math.sin(k),.039,steel,4)
  }
  b.flat(x,.012,z,3.876,3.958,a,0xd4c0ac,A.cobble,[0,0,1.835,1.883])
  for(const u of [-.748,.738])p.box(u,.016,.047,.046,3.971,gray)
}
export function mission(data,nav,add,claim){
  const q=data.houses.find(q=>q.id===229630)
  claim({name:'Sjömansgården',x:-240,z:113,l:-252,r:-222,t:105,d:119,
    get covered(){return q.covered}},sailors,185,63)
  fixture(data,nav,q,-242.788,114.44,-2.774,1.968,2.711,.758)
  fixture(data,nav,q,-249.349,114.739,0,.164,.164,2.761)
  for(const [x,z,a] of [[-237.352,112.233,-2.04],[-229.978,109.04,1.142]]){
    add('bench',x,z,a,1.911,.596,.97)
    add('planter',...from(x,z,a,1.892),a,.87,.85,.82)
  }
  for(const [x,z] of [[-231.913,103.116],[-244.104,107.162],[-225.264,104.339],[-252.091,111.22]]){
    add('tree',x,z,.573,.228,.228,5.33)
  }
  add('bicycle_parking',-221.975,111.87,-.387,1.817,1.498,1.216)
}
