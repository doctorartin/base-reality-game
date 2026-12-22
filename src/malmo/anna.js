// Mobilitetshuset Anna. North retained its screen of glass. The other
// three elevations use a diagonal space frame carrying folded metal and
// glass, with an area of living wall. Only the two public painting walls
// carry murals. The four pieces are original to this scene.
import {tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front} from './heritage.js'
import {nameplate} from './addresses.js'
const {round,min,max,sin,cos,PI}=Math
const black=0x29302f,brass=0xb7aa86,steel=0x798486,green=0x254338,
  paper=0xe9ebe5,leaf=0xbada46,ink='#23382f',pale='#f1f5ea'

function indicator(f,u,y,w,near,blue=false){
  const size=blue?1.047:1.381
  const l=u-w/2
  f.lip(u,y,w,size,.217,green,.31,true)
  const tone=blue?'#264c93':ink
  const h=size*.824
  f.sign(l+size*.547,y-h/2,h,h,'P',tone,pale,.537,'bold',42)
  f.sign(u+.171,y-h*.42,w-size*2.445,h*.864,'ANNA',ink,pale,.539,'bold',48)
  const x=u+w/2-size*.69
  for(const k of [-1,1]){
    f.beam(x,y-.162,x+k*.348,y+.204,.092,leaf,.543)
    f.beam(x+k*.107,y+.213,x+k*.347,y+.213,.084,leaf,.541)
  }
  f.panel(x-.048,y-.379,.096,.771,leaf,.544)
  if(near){
    f.box(x,y+.393,.093,.092,.063,leaf,.537)
    for(const s of [-1,1])f.beam(x,y+.376,x+s*.158,y+.204,.057,leaf,.562)
  }
}
function garage(f,u,near,entry){
  f.panel(u-2.49,.018,4.981,3.54,0x444442,.177)
  f.panel(u-2.216,.025,4.431,3.263,0x1b2120,.193)
  f.lip(u,3.302,4.69,.184,.314,metal,.05,true)
  if(!near)return
  const red=0xc0352a
  for(let i=0;i<21;i++)f.panel(u-2.093+.203*i,.083,.045,2.978,0x606968,.213)
  for(const s of [-1,1]){
    const p=u+2.317*s
    f.box(p,.585,.163,1.161,.186,brass,.337)
    f.lip(p,.757,.234,.205,.168,black,.269)
    f.lip(p,1.117,.234,.124,.168,black,.269)
    f.panel(p-.114,1.439,.244,.648,black,.241)
    for(let i=0;i<2;i++){
      const glow=entry&&i===0?0x8fe466:!entry&&i===1?0xee412b:0x49332b
      f.panel(p-.074,1.539+i*.271,.157,.157,glow,.247)
    }
  }
  for(let i=0;i<12;i++)f.panel(u-2.049+i*.341,.913,.341,.118,i%2?red:paper,.256)
  f.sign(u,2.793,1.045,.358,entry?'INFART':'UTFART',ink,pale,.261,'bold',29)
}
const metal=0xc6ceca
function wall(b,f,i,near){
  const len=f.w
  f.panel(0,.069,len,3.529,0x70746d,.086,A.concrete,[0,0,len/3.2,1.33])
  const mural=(start,w,art)=>{
    f.panel(start,.167,w,3.201,0x41586c,.102)
    f.sign(start+w/2,.194,w-.025,3.16,'wall-'+art,'#324355',pale,.128,'@'+art,125)
    if(near)for(const d of [start,start+w]){
      f.box(d,1.837,.168,3.354,.203,steel,.155)
      for(let j=0;j<4;j++)f.panel(d-.024,.46+.749*j,.047,.058,0x384043,.268)
    }
  }
  if(i===7){
    const W=(len-.399)/3
    mural(.18,W,'sund');mural(.18+W,W,'anna');mural(.18+W*2,W,'wave')
  }else if(i===6){
    mural(.209,13.188,'malmo')
    mural(13.412,13.251,'sund')
    garage(f,31.658,near,true);garage(f,38.424,near,false)
    f.panel(41.759,.017,7.815,3.537,green,.123,A.cast)
    f.panel(42.15,.027,2.185,2.909,steel,.169)
    f.panel(42.316,.165,1.855,2.569,0x9ca49a,.195,A.reflection)
    indicator(f,35,3.659,7.041,near,true)
    if(near)f.sign(46.175,2.763,4.766,.317,'Mobilitetshuset Anna',ink,pale,.289,'bold',32)
  }else{
    const n=max(1,round(len/3.14)),g=len/n
    for(let j=0;j<n;j++){
      const u=g*(j+.5)
      f.panel(g*j+.117,.368,g-.239,2.788,0x374039,.127)
      if(!near)continue
      for(let k=0;k<15;k++)f.panel(u-g*.5+.189+k*(g-.311)/15,.384,.047,2.767,steel,.139)
      f.panel(u-g*.5+.078,1.659,g-.169,.066,metal,.143)
    }
  }
  f.lip(len/2,.11,len,.181,.22,0x635c51,.015,true)
}
function planted(b,f,u,w,h,near){
  f.panel(u,3.927,w,h-4.36,0x365433,.411)
  for(let k=1;k<11;k++){
    const l=u+w*(k-.5)/10
    const Y=4.061+sin(k*1.45)**2*.924
    f.panel(l-w/20,Y,w/10,h-Y-.572,0x677a3d,.416,A.lawn,[0,0,.51,5.05])
  }
  if(!near)return
  for(let j=0;j<11;j++)for(let k=0;k<5;k++){
    const r=k*11+j+1,Y=4.153+j*(h-5.574)/11
    const color=[0x49593a,0x637b3e,0x8b9b4b,0x3e613d,0x7d8b41][r%5]
    const S=sin(r*2.03)
    const U=u+w*(k+.5)/5+.281*S
    const D=.435+.372*(.5+.5*cos(r*.51))
    b.face(f.at(U-.696,Y,.423),f.at(U+.862,Y,.43),f.at(U+.426*S,Y+1.822,D),null,color)
    b.face(f.at(U-.696,Y+1.711,.423),f.at(U+.843,Y+1.621,.43),f.at(U+.522*S,Y,D),null,tint(color,.792))
  }
}

function diagonal(b,f,H,i,near){
  wall(b,f,i,near)
  const w=f.w,lo=3.821,d=(H-lo)/4,n=round(w/4.074),g=w/n
  f.panel(0,lo,w,H-lo,0x23252b,.032)
  for(let j=0;j<4;j++){
    const y=lo+j*d
    f.lip(w*.5,y,w,.193,.24,black,.062,true)
    for(let k=0;k<n;k++){
      const l=k*g,m=l+g/2,r=l+g
      const L=f.at(l,y,.193),R=f.at(r,y,.193),U=f.at(r,y+d,.193),T=f.at(l,y+d,.193)
      const D=f.at(m,y+d*.5,.39)
      const col=[0x50575a,0x727d7b,0x464e53,0x899490,0x696d6d][(k*2+j)%5]
      const clear=(j+k*3)%4<2
      const tx=clear?A.reflection:A.screen
      b.face(L,R,D,null,tint(col,.749),A.screen,[0,0,g,d*.5])
      b.face(R,U,D,null,clear?0xc2d6d8:tint(col,1.183),tx,[0,0,g*.51,d])
      b.face(U,T,D,null,col,A.screen,[0,0,g,d*.5])
      b.face(T,L,D,null,tint(col,.842),A.screen,[0,0,g*.5,d])
      if(near){
        f.beam(l,y,r,y+d,.081,steel,.408)
        f.beam(l,y+d,r,y,.081,steel,.417)
        f.panel(l-.045,y,.09,d,black,.23)
      }
    }
  }
  if(i===7){
    planted(b,f,w*.222,w*.122,H,near)
    planted(b,f,w*.709,w*.126,H,near)
    indicator(f,6.1,H-2.33,7.718,near)
  }
  if(i===6)indicator(f,w-6.344,H-2.21,7.55,near)
}

export function mobilitet(b,q,near){
  b.extrude(q.ring,-.08,q.h+.08,0x474846,A.concrete,4.3,0x464849)
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),w=f.w
    if(i===2){
      f.panel(0,0,w,.764,0x848786,.091,A.cast)
      const n=round(w/2.092),gap=w/n,H=(q.h-.665)/6
      for(let j=0;j<6;j++){
        const Y=.602+j*H
        for(let l=0;l<n;l++){
          const a=gap*l
          f.panel(a+.021,Y+.052,gap-.042,H-.097,0x829eaa,.129,'glass',[0,0,1.7,1])
          if(near){
            f.lip(a+gap*.5,Y+.142,gap-.025,.272,.139,0x3c474c)
            f.panel(a+.04,Y+.784,gap-.08,.067,paper,.173)
          }
        }
        f.panel(0,Y,w,.141,black,.217)
      }
      if(near)for(let l=0;l<n;l++)f.panel(l*gap,.59,.092,q.h-.619,0x364043,.225)
      indicator(f,6.549,q.h-1.812,8.35,near,true)
      indicator(f,w-6.519,q.h-1.805,8.35,near,true)
      if(near)nameplate(f,{name:'Drottninggatan',block:'Anna',u:w-1.731,width:2.41},3.236)
    }else if(i>=5)diagonal(b,f,q.h,i,near)
    f.box(w/2,q.h+.113,w,.409,.713,black,0,A.cast)
    if(near)for(const u of [.067,w-.067])f.box(u,q.h/2,.162,q.h,.536,steel)
  }
  b.box(q.x-.116,q.h+.926,q.z+2.176,8.231,1.852,5.639,steel,.433,A.cast)
}
