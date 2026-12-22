// Thottska and Diedenska stand on the old side of Östergatan. Their
// individual roof planes and half-timber façades stop at the party wall.
// The scarred, jetty-fronted timbers give way to a sheet-glass hotel.
import {tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,mansion,pane,flag} from './heritage.js'
import {timber} from './lilla.js'
import {roof} from './facades.js'
import {nameplate} from './addresses.js'
import {fixture} from './streetcraft.js'
import {frontage,storefront} from './retail.js'
import {ridge,ellipse} from './detail.js'

const {PI,max,cos,sin,round}=Math
const black=0x291e1a,wood=0x432d24
const slate=0x4c4946,indigo=0x385569,clear='#00000000'

function early(b,q,near){
  const first=q.id===698092
  const posts=first?8:5
  const f=front(b,q,0),w=f.w,h=q.h,step=w/posts
  mansion(b,q,near,h,0xf5c1a8,A.bond,2,first?[0]:[0,1],wood)
  if(first){
    // Gabled front over the narrow wing facing the hotel.
    ridge(b,...f.pt(w*.5,-4.213),w+.122,8.885,f.angle,h,q.rise,0xd18d67,0xad7554)
    f.box(1.812,h+.53,3.8,1.077,4.939,0x6a483d,-10.39,A.roof,3.77)
  }else{
    roof(b,q,{cover:0xefad88,roofTile:A.pantile},near)
    const g=front(b,q,1)
    timber(b,g,g.w,13,h,3.176,near,null,[2,7],black)
    if(near)for(const u of [.205,g.w-.185])g.line(u,.2,.239,u,h,.328,.063,slate)
  }
  timber(b,f,w,posts,h,3.216,near,null,first?[1,6]:[3],black)
  f.lip(w*.5,h-.066,w+.071,.137,.382,wood,.052,true)
  const door=first?1.5:3.5
  if(near){
    nameplate(f,{u:first?w-1.153:1.168,width:1.793,name:'Östergatan',block:'Carolus'},3.609)
    f.sign(door*step,2.731,.405,.261,first?'8':'6','#0c1920','#f4e3bf',.253)
    for(const u of [.142,w-.159])f.line(u,.266,.198,u,h,.381,.057,slate)
    for(let i=0;i<posts;i++){
      if(first?(i===1||i===6):i===3)continue
      for(let j=0;j<5;j++){
        const a=i*step+(.5+j)*step/5
        const rise=.238+.090*cos(i*27+j*7.9)
        f.box(a,rise*.522,step*.192,rise,.123,tint(0xa3917c,.82+.237*sin(i*8+j*63)),.063,A.dressed,.547)
      }
    }
    if(!first){
      const l=5.887
      // Small blue enamel wall sign by the door.
      f.lip(l,2.727,1.876,.437,.12,black,.093,true)
      f.sign(l,2.588,1.781,.277,'Skånes Generalkonsulat','#1e3848','#efc865',.222,'bold',25)
    }
  }
  const m=first?2:1
  for(let i=0;i<m;i++){
    const u=w*(i+.58)/(m+.16)
    f.box(u,h+q.rise-.31,.759,2.29,.806,0xe29d88,-4.114,A.bond,3.22)
    f.box(u,h+q.rise+.8,.963,.208,.967,slate,-4.114)
  }
}
function grand(b,f,u,w,x){
  const depth=2.481
  const [a,z]=f.pt(u,depth)
  ellipse(b,a,4.473,z,w*.5,2.776,f.angle,0x677e89,A.cast,28)
  for(let k=0;k<16;k++){
    const pt=(j,y)=>f.at(u+w*.5*cos(j*PI/16),y,depth+2.776*sin(j*PI/16))
    b.face(pt(k+1,4.086),pt(k,4.086),pt(k,4.475),pt(k+1,4.475),0xb2b9ba,A.cast)
    b.face(pt(k+1,4.065),pt(k,4.065),[a,4.082,z],null,0x545e62)
    b.link([a,4.028,z],pt(k,4.042),.044,0xb7bcb8,4)
  }
  for(const s of [-1,1]){
    const d=w*.383*s
    f.line(u+d,.01,2.298,u+d,4.098,2.298,.123,0xbdb9b2,8)
    f.line(u+d,3.022,2.298,u+d,4.104,3.83,.061,0x788789)
  }
  f.lip(x,4.347,4.736,.861,.193,0x314351,5.167,true)
  f.sign(x,4.027,3.276,.612,'Radisson','#314351','#f4f4f4',5.37,'italic bold',37)
  f.sign(x+1.972,3.953,.964,.797,'BLU','#0079ad','#ffffff',5.373,'bold',34)
}
function hotel(b,q,near){
  b.extrude(q.ring,-.08,q.h+.08,0x566879,A.cast,4.6)
  b.surface(q.poly,q.h+.04,0x494c50,A.roof,5.1)
  for(const i of [0,1,2,3,4,5,6,7,9,10,11,12,13,14,15,16,17]){
    const f=front(b,q,i),w=f.w
    if(w<1.375)continue
    const n=max(1,round(w/1.94)),step=w/n
    const street=i<4,base=4.47,h=(q.h-base-.461)/6
    f.panel(0,0,w,q.h,0x253947,.023,A.cast,[0,0,w/4.55,q.h/5.33])
    for(let j=0;j<6;j++){
      const y=base+h*j
      for(let k=0;k<n;k++){
        const x=k*step
        const tone=(j*31+k*11+i)%19===0?0xbcc4c4:k%3===0?0x889ba5:0x7b93a4
        f.panel(x+.014,y+.056,step-.028,h-.114,tone,.052,A.curtain,pane(k,j+1,4,4))
        if(near&&street){
          f.lip(x+step*.5,y+.582,step,.065,.044,indigo,.053)
          f.panel(x,y+.051,.031,h-.083,0x2d4556,.074)
        }
      }
      f.lip(w*.5,y,w,.116,.122,indigo,.026,true)
    }
    f.lip(w*.5,q.h-.17,w,.307,.136,0x849498,.041,true)
    if(i===2){
      const caroli=w*.904,gate=w*.416
      // At the east end red brick over the historic restaurant.
      frontage(f,.069,10.392,4.272,"Thott's",near,{stock:'counter',entry:.475,bg:'#241f1b',fg:'#f0d7b4'})
      for(let j=0;j<6;j++){
        storefront(f,11.948+j*2.347,2.319,4.327,null,near,{door:j===2,stock:'office',seed:25+j,frame:indigo})
      }
      grand(b,f,gate,7.773,gate-.275)
      f.box(gate-5.22,7.231,1.639,4.744,.427,0x126797,.212,A.cast)
      for(let j=0;j<3;j++)f.sign(gate-5.22,7.96-j*1.392,1.477,1.462,'BLU'[j],clear,'#f3f5f4',.442,'bold',29)
      frontage(f,24.806,6.744,4.181,null,near,{entry:-1,stock:'office'})
      frontage(f,31.814,w-31.966,4.221,null,near,{entry:.535,stock:'press'})
      f.lip(caroli,4.468,7.429,.543,.804,0xb8b8b2,.091,true)
      f.sign(caroli,4.229,6.12,.465,'KV CAROLI',clear,'#1c2021',.904,'bold',40)
      f.lip(caroli,3.553,8.045,.187,1.015,indigo,.071,true)
      f.lip(caroli,5.034,.641,.582,.167,0x142932,.116)
      f.sign(caroli,4.839,.567,.414,'12','#102633','#f2ebdd',.293)
      for(const u of [6.8,14,23.1,30.2])flag(b,...f.pt(u,-.76),q.h+3.717,0x1767a0,f.angle+.07,1.583)
    }else if(w>2.65){
      frontage(f,.12,w-.24,4.247,null,near,{entry:-1,stock:'office',frame:indigo})
    }
  }
}
export function hotelGate(data,nav,q){
  const f=front(null,q,2),u=f.w*.416
  for(const s of [-1,1]){
    const [x,z]=f.pt(u+7.773*.383*s,2.298)
    fixture(data,nav,q,x,z,f.angle,.232,.232,4.051)
  }
}
export const halfTimbers={698092:early,46169:early,627036:hotel}
