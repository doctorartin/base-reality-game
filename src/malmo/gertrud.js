// S:t Gertrud. Both surfaces of the low entrance house have a gateway
// computed from the same stone path. The historical yard is a through
// route from Östergatan to the narrow lane along Norra Vallgatan.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {roof} from './facades.js'
import {mansion,front,pane,awningDoor} from './heritage.js'
import {sconce,table,fixture,blooms,chalk} from './streetcraft.js'
import {blade,storefront} from './retail.js'
import {timber} from './lilla.js'
import {nameplate} from './addresses.js'

const {PI,cos,sin,round,min}=Math
const black=0x29211b,lead=0x4b4945,milk=0xefe1c9,plinth=0x746e64,brown=0x593a29
const ochre=0xe6a24c,wheat=0xeec47e,brick=0xeac09f,red=0x7d2f29,light='#f9ebce',clear='#00000000'
const cover={cover:0xe8936b,roofTile:A.pantile}
function strip(f,x,w,h,near,paint=milk){
  f.lip(x+w*.5,h-.026,w+.077,.113,.335,lead,.036,true)
  f.lip(x+w*.5,h-.156,w+.015,.156,.286,paint,.043,true)
  f.lip(x+w*.5,h-.311,w+.009,.205,.157,paint,.025,true)
  if(near){
    for(const a of [x+.11,x+w-.11]){
      f.line(a,h-.103,.329,a,h-.441,.141,.06,lead)
      f.line(a,h-.425,.139,a,.247,.129,.054,lead)
      f.line(a,.244,.129,a,.167,.224,.056,lead)
    }
  }
}
function sash(f,u,y,w,h,near,k,c=black){
  f.panel(u-w*.5-.076,y-.045,w+.152,h+.085,c,.039)
  f.panel(u-w*.5+.039,y+.04,w-.078,h-.066,0xc0c6c1,.073,A.sash,pane(k,k+1))
  f.lip(u,y-.072,w+.244,.092,.202,plinth,.039,true)
  f.lip(u,y+h*.518,.065,h+.05,.066,c,.087,true)
  if(near){
    for(let d=-1;d<=1;d+=2){
      f.lip(u+d*w*.481,y+.5*h,.064,h,.082,c,.074)
      f.panel(u+d*w*.246-.012,y,.024,h,c,.119)
    }
    for(let i=1;i<4;i++)f.panel(u-w/2,y+i*h/4,w,i===2?.069:.035,c,.123)
  }
}
function wall(f,x,w,h,near,n,offset=0,paint=milk){
  strip(f,x,w,h,near,paint)
  const step=w/n
  for(let i=0;i<n;i++)sash(f,x+step*(i+.5),h-2.861,min(1.335,step*.612),1.87,near,i+offset,black)
}
function portal(b,q,f,i,near){
  const [[a,c]]=q.pass.cuts[i],u=(a+c)*.5
  const w=c-a,r=w*.5,h=q.pass.height
  const arch=t=>[u-r*cos(PI*t),h-1.153+1.116*sin(PI*t)]
  for(let j=0;j<20;j++){
    const [x,y]=arch(j/20),[X,Y]=arch((j+1)/20)
    b.face(f.at(x,y,.017),f.at(X,Y,.017),f.at(X,h+.012,.017),f.at(x,h+.012,.017),ochre,A.plaster)
    b.face(f.at(x,y,.046),f.at(x,y,-.352),f.at(X,Y,-.352),f.at(X,Y,.046),brown)
  }
  f.voussoirs(u,h-1.153,r-.033,1.116,.114,0xe3aa5e,.093,17)
  for(const [x,w] of [[.013,a-.087],[c+.083,f.w-c-.092]]){
    f.panel(x,0,w,.559,plinth,.023,A.dressed,[0,0,w/2,.173])
  }
  for(const j of [a-.052,c+.05]){
    f.lip(j,1.036,.127,2.073,.099,0xda9845,.014)
    f.lip(j,2.136,.281,.119,.191,milk,.025,true)
    f.lip(j,.397,.181,.789,.156,lead,.126)
  }
  if(i===6){
    f.sign(u,3.737,4.075,.566,'S:T GERTRUD',clear,'#2c2218',.137,'bold',33)
    f.sign(u,3.326,6.378,.304,'KONFERENS  •  RESTAURANG  •  HANTVERK',clear,'#3f2714',.127,'bold',23)
    f.sign(c+.721,2.512,.995,.483,'N:o 7 B',clear,'#251e12',.116,'bold',23)
    f.lip(a-.944,1.531,1.011,1.409,.132,lead,.061,true)
    f.sign(a-.945,1.889,.921,.264,'S:T GERTRUD','#2c352c','#fff0e2',.204,'bold',21)
    f.panel(a-1.408,.898,.923,.99,0xcec598,.199,A.plaster)
    f.sign(c+.677,1.611,.834,.235,'Bokbinderi','#493126','#ebe1cb',.135,'bold',22)
    if(near){
      for(const x of [a-.81,c+1.445])sconce(b,f,x,2.276)
      for(let j=0;j<5;j++)f.panel(a-1.317,1.711-.149*j,j%2?.664:.743,.058,lead,.207)
    }
  }else if(near)f.sign(u,3.489,3.038,.386,'Östergatan',clear,'#342119',.082,'bold',26)
  return [a,c]
}
function gertrud(b,q,near){
  const h=q.h
  mansion(b,q,near,h,ochre,A.plaster,2,[0,1,6],milk)
  roof(b,q,cover,near)
  const f=front(b,q,6),w=f.w,rear=front(b,q,0)
  wall(f,0,w,h,near,9)
  wall(rear,0,rear.w,h,near,6)
  const [a,c]=portal(b,q,f,6,near)
  const [ra,rc]=portal(b,q,rear,0,near)
  for(let j=0;j<6;j++){
    const m=rear.w*(j+.5)/6
    if(m>ra-1.084&&m<rc+1.084)continue
    if(j===0)awningDoor(rear,m,1.646,.023,2.483,'Bokbinderi',near)
    else sash(rear,m,.893,1.281,1.805,near,j)
  }
  sash(f,1.47,.998,1.37,1.753,near,2)
  sash(f,3.604,.998,1.312,1.758,near,3)
  sash(f,c+2.7,.998,1.333,1.796,near,4)
  // 7A, the pâtisserie. Keep the recessed central double door separate
  // from the two awning bays and from the actual arch at 7B.
  const gate=17.137
  for(const d of [-1,1]){
    const x=gate+d*3.377
    storefront(f,x,2.932,2.859,null,near,{stock:'bakery',seed:d+17,frame:brown,raised:.171})
    f.awning(x,3.192,3.163,1.079,.556,0xf1dfbe,1)
    f.sign(x,2.445,3.186,.232,d<0?'BAGERI  ·  KONDITORI  ·  CAFÉ':'PÂTISSERIE DAVID','#efe0bd','#432414',1.092,'bold',20)
  }
  storefront(f,gate,2.53,2.91,null,near,{door:true,back:.042,frame:brown,raised:.16})
  f.lip(gate,.11,2.851,.209,.427,0x897972,.017)
  f.lip(gate,.286,2.742,.167,.287,sillColour,.017)
  f.sign(gate,3.155,3.383,.423,'PATISSERIE',clear,'#2e1f19',.131,'bold',34)
  f.sign(gate+1.491,2.407,.318,.242,'7A','#28333b',light,.217,'bold',17)
  blade(b,f,gate+1.426,2.946,1.116,.664,'DAVID','#312722',light,near)
  if(near){
    f.line(gate-1.59,3.227,.133,gate-1.59,4.755,1.129,.032,black)
    const p=(a,y)=>f.at(gate-1.59+a*.779,4.611+y,1.077+.137*sin(a*7))
    for(const [j,color] of [0x243766,0xf1eddd,0xbe3530].entries())
      b.face(p(j/3,-.578),p((j+1)/3,-.578),p((j+1)/3,0),p(j/3,0),color)
    sash(f,w-1.348,.942,1.168,1.716,near,2)
  }
  const courtyard=front(b,q,1)
  timber(b,courtyard,courtyard.w,17,h,3.411,near,null,[2,6,11,15],brown)
  for(const j of [2,6,11,15]){
    const u=(j+.5)*courtyard.w/17
    const text=j===2?'Haqvin':j===11?'S:T GERTRUD':null
    if(text)blade(b,courtyard,u+.903,2.682,1.159,.491,text,'#293631',light,near)
  }
  if(near){
    // A continuous sill at the eave, two downspouts and a pair of flues.
    for(const u of [.112,courtyard.w-.18])courtyard.line(u,.166,.133,u,h,.321,.054,lead)
    for(const u of [4.191,21.828])f.box(u,10.049,.91,2.867,.916,0xb05f43,-5.093,A.bond,2.9)
  }
}
const sillColour=0x91857a
function neighbours(b,q,near){
  const west=q.id===136898,corner=q.id===206036
  const side=west||corner?2:4,h=q.h
  const shade=west?0xe8a250:corner?0xf0cd88:0xdda367
  mansion(b,q,near,h,shade,A.plaster,2,west?[1,2]:[side],wheat)
  roof(b,q,cover,near)
  const f=front(b,q,side),w=f.w,n=round(w/2.746)
  wall(f,0,w,h,near,n,1,0xf4ddae)
  f.panel(0,0,w,.527,lead,.036,A.dressed,[0,0,w/3.3,.257])
  for(let j=0;j<n;j++){
    const u=w*(j+.5)/n
    const door=west?(j===1||j===3):corner?(j===2||j===6):(j===1)
    if(door){
      const label=west?(j===1?'PUB KUNTZE':'S:T GERTRUD'):corner?null:'BYGGFABRIKEN'
      awningDoor(f,u,1.477,.016,2.371,label,near,corner?red:brown,'#32291e')
      if(label)blade(b,f,u+1.131,2.513,1.312,.541,label,'#302723',light,near)
      if(near){
        sconce(b,f,u-.98,2.497,.567,.125)
        const no=west?(j===1?'9B':'9A'):corner?'3':'5'
        f.sign(u+.99,2.042,.349,.23,no,'#15282e',light,.221,'bold',19)
      }
    }else if(!west&&!corner){
      storefront(f,u,2.051,2.938,null,near,{stock:'office',seed:100+j,raised:.146,frame:brown})
    }else sash(f,u,.717,1.272,1.978,near,j,corner?red:lead)
  }
  if(corner)nameplate(f,{u:w-1.742,width:2.813,name:'Östergatan',block:'S:t Gertrud'},3.177)
  if(west){
    const g=front(b,q,1)
    timber(b,g,g.w,21,h,3.349,near,null,[2,6,9,13,16,19],0x542a22)
    for(const [j,label] of [[6,'PUB KUNTZE'],[9,'San Greal']]){
      const u=g.w*(j+.5)/21
      g.sign(u,2.691,2.102,.433,label,'#3b261b',light,.396,'bold',26)
      if(near)blade(b,g,u+1.171,2.541,1.24,.553,label,'#593421',light,near)
    }
  }
  if(near)for(const u of [2.4,w-2.905]){
    f.box(u,h+q.rise-.382,.952,2.201,.756,brick,-4.413,A.bond,2)
    f.box(u,h+q.rise+.664,1.064,.163,.958,lead,-4.413)
  }
}
function warehouse(b,q,near){
  const bar=q.id===349939
  const shade=bar?0xeddbab:q.id===658099?0xe5bb9d:0xf7e5b9
  const H=q.h
  mansion(b,q,near,H,shade,bar?A.lintel:A.bond,q.floors,[0,2],plinth)
  roof(b,q,cover,near)
  for(const i of [0,2]){
    const f=front(b,q,i),w=f.w,n=2*round(w/5.706)+1,k=(n-1)/2,d=w/n
    const step=(H-.561)/q.floors
    strip(f,0,w,H,near,0xa05d40)
    f.panel(0,.026,w,.518,plinth,.033,A.dressed,[0,0,w/4,.247])
    for(let j=0;j<q.floors;j++){
      const y=j*step
      for(let m=0;m<n;m++){
        const u=(m+.5)*d
        if(m===k&&!j){
          awningDoor(f,u,2.002,.037,2.469,null,near,lead)
          if(bar){
            const name='The Sherlock Holmes Cocktail Bar'
            f.lip(u,2.874,6.109,.591,.338,0x29302a,-.011,true)
            f.sign(u,2.668,5.864,.415,name,'#29302a','#eab963',.344,'bold',25)
            if(!i)blade(b,f,u+1.126,2.829,1.238,.645,'BAR','#27342b','#ffdc78',near)
          }
          continue
        }
        const loft=m===k&&!bar
        if(loft||!bar&&(m*3+2*j)%5===0){
          const W=loft?1.796:1.04,B=loft?.085:.798,h=loft?step-.244:step-1.311
          f.arch(u,y+B,W+.207,h+.075,.298,black,.054,-1,7)
          f.arch(u,y+B+.037,W,h,.267,loft?brown:lead,.076,A.oak,8)
          if(near)for(const r of [.159,.734])f.lip(u,y+B+h*r,W,.083,.061,0x333333,.091)
          if(loft)f.lip(u,y+B,W+.219,.108,.274,sillColour,.038,true)
        }else sash(f,u,y+.841,bar?1.353:1.034,bar?1.928:1.559,near,m+j,brown)
      }
      if(!bar)f.lip(w*.5,y+step-.158,w,.119,.098,0x874c3b,.039,true)
    }
    if(!bar){
      const u=w*.5
      f.box(u,H+.307,.27,.39,1.871,brown,.776,A.oak,1.493,true)
      if(near){
        f.line(u,H-.77,.107,u,H+.34,1.573,.054,brown)
        f.line(u,H+.15,1.622,u,H-1.055,1.622,.017,black)
      }
    }
  }
}
export const merchantHouses={558622:gertrud,136898:neighbours,822654:neighbours,
  206036:neighbours,658099:warehouse,945120:warehouse,349939:warehouse}

export function innerCourt(data,nav,claim,q,add){
  const a=.069
  const left=[[522.73,99.014],[522.536,96.24],[522.22,93.195],[521.472,81.065],[521.268,78.212],[520.916,74.492]]
  const right=[[533.818,98.256],[533.647,95.311],[533.189,89.07],[532.711,84.052],
    [532.334,78.231],[531.85,72.842]]
  const seats=[[524.142,66.795],[527.19,66.601],[530.181,66.43]]
  const shrubs=[[522.86,102.433],[521.807,87.783],[521.828,84.39],[521.048,71.027],
    [533.118,92.061],[532.432,81.194],[531.545,68.319]]
  for(const [x,z] of [...left,...right]){
    fixture(data,nav,q,x,z,a,2.311,1.187,.945)
  }
  for(const [x,z] of shrubs)fixture(data,nav,q,x,z,a,.594,1.677,.69)
  const f=front(null,q,6)
  const board=f.pt(11.957,1.062)
  fixture(data,nav,q,...board,f.angle-.35,.734,.555,.97)
  add('bicycle_parking',...f.pt(2.07,.954),f.angle,1.75,1.199,1.211)
  // Two benches in the wider western part. Keep the centre line of
  // the public path and both tight corners at the north end clear.
  for(const [x,z] of seats.slice(0,2)){
    add('bench',x,z,a,1.93,.638,1.034)
  }
  add('tree',522.056,65.831,a,1.379,1.379,6.042,{corten:true,variety:1,pad:[2.646,3.015,.212,1]})
  add('tree',523.059,89.868,a,1.227,1.227,5.742,{corten:true,variety:1,pad:[2.646,3.015,.217,1]})
  claim({name:'Kuntzes gård',x:526,z:92,l:517,r:539,t:59,d:121,get covered(){return q.covered}},
  (b,_,near)=>{
    for(const [i,[x,z]] of [...left,...right].entries()){
      table(b,x,z,a,i%3===1?0xf0e3c9:0,near,0xf4e7d3)
    }
    if(near){
      for(const [i,[x,z]] of shrubs.entries())
        blooms(b,x,z,a+PI/2,1.748,.009,i%2?0xa03472:0xf5ebca,0x806344)
      chalk(b,...board,f.angle-.35,'BAGERI')
    }
  },154,42)
}

