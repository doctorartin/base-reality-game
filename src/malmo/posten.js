// Ferdinand Boberg's 1906 post office. Posthusplatsen faces west, as
// do the two copper crowns. The central bay and carved red stone surround
// project towards the square. No separate tower footprint at street level.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,lathe,ridge,sphere} from './detail.js'
import {front,casement,clock,pane,awningDoor} from './heritage.js'
import {sconce,tables,fixture} from './streetcraft.js'

const {cos,sin,PI,round}=Math
const dark=0x472f29,red=0xe6b8af,stone=0xbc7960,plinth=0x93746c,oxblood=0x723b31,
  sandstone=0xb3715b,green=0x284137,iron=0x393435,gilded=0xfac76b,
  slate=0x918884,copper=0x767266,patina=0x65736b,clear='#00000000'
const H=15.06

function crown(b,f,side,near){
  const u=side<0?4.37:f.w-4.37
  const [x,z]=f.pt(u,-4.166)
  // Eight-shouldered masonry drum. Its open copper lantern is crossed
  // by a second, more delicate lattice of gilded meridians.
  const a=f.angle+PI/8
  const L=4.354*Math.tan(PI/8)*2
  const ring=Array.from({length:8},(_,j)=>from(x,z,a+j*PI/4,0,4.354/cos(PI/8)))
  b.extrude(ring,14.964,5.896,red,A.bond,3.396,copper,false)
  for(let i=0;i<8;i++){
    const wall=elevation(b,ring[(i+7)%8],ring[i])
    wall.panel(0,20.134,L,.593,oxblood,.047)
    if(i===0||i===4||i===2||i===6){
      if(near)clock(wall,L*.5,18.598,1.076,.234,gilded,green,gilded)
      else casement(wall,L*.5,17.704,1.64,1.64,false,stone,0,.117,i)
    }else if(near){
      for(const s of [-1,1])casement(wall,L*(.5+s*.174),17.366,.712,1.984,true,stone,.301,.118,i)
    }
    if(near){
      wall.lip(L*.5,16.788,L,.144,.146,sandstone)
      wall.box(.102,18.448,.293,3.482,.293,stone,.094,A.lintel)
      wall.lip(L*.5,20.424,L+.231,.173,.319,patina)
    }
  }
  lathe(b,x,z,[[20.452,4.36],[20.722,4.891],[21.203,4.458],[21.91,4.384],
    [23.251,4.416],[24.163,4.177],[25.244,3.609],[26.229,2.528],[26.474,1.981],
    [26.528,1.986,gilded,-1],[26.628,1.778],[26.842,1.624]],copper,A.oxidized,near?24:12)
  const point=(r,y,t)=>[x+r*cos(t),y,z+r*sin(t)]
  const ribs=near?16:8
  for(let j=0;j<ribs;j++){
    const t=j/ribs*2*PI
    if(near)for(const [r,h,R,Y] of [[4.393,21.074,4.503,23.272],[4.503,23.272,4.217,24.24],
      [4.217,24.24,3.712,25.253],[3.712,25.253,2.195,26.501]]){
      b.link(point(r,h,t),point(R,Y,t),.07,0x514b44,4)
    }
    const crown=point(1.65,26.844,t),up=point(1.133,28.247,t+PI/8)
    b.link(crown,up,.077,patina,4)
    b.link(up,point(.024,29.295,t+.496),.062,j%2?gilded:patina,4)
    if(near)b.link(crown,point(1.133,28.247,t-PI/8),.044,gilded,4)
  }
  lathe(b,x,z,[[28.115,1.142],[28.24,1.147],[28.293,1.086,gilded,-1],
    [29.098,.386],[29.282,.114]],patina,A.oxidized,12)
  b.post(x,29.136,z,1.052,.07,gilded,7,.041)
  sphere(b,x,29.916,z,.315,.32,.315,gilded,5)
  b.post(x,30.207,z,1.139,.058,gilded,5,.021)
}

function lionGate(b,f,u,near){
  const h=5.571
  f.arch(u,.758,4.054,h,1.821,dark,.24,A.oak,14)
  f.arch(u,.916,3.688,5.272,1.789,0xd3c58b,.347,A.reflection,12)
  f.voussoirs(u,4.49,2.077,1.86,.332,sandstone,.39,15,A.dressed)
  f.voussoirs(u,4.49,2.426,2.182,.16,0xd69575,.434,17)
  f.sign(u,6.986,7.049,.596,'KUNGL.  POST',clear,'#edc16f',.612)
  for(const s of [-1,1]){
    const a=u+s*1.52
    f.box(a,2.926,.886,3.75,.189,stone,.325,A.dressed)
    f.box(u+s*2.347,2.536,.696,4.498,.391,stone,.279,A.dressed)
    f.box(u+s*2.375,4.533,.91,.279,.455,0xc58263,.315)
    f.box(u+s*.572,2.578,1.086,3.108,.238,0x9d6c4a,.379,A.oak,1.42)
    if(!near)continue
    for(const y of [1.459,1.992,2.524])f.box(u+s*.572,y,.829,.383,.082,0x63422c,.498,A.oak)
    f.panel(u+s*.576-.409,2.854,.818,1.094,0xb7af92,.557,A.reflection)
    f.box(u+s*.167,2.127,.064,.576,.117,gilded,.544)
    f.box(u+s*2.32,1.116,.977,1.014,.646,plinth,.354,A.dressed)
    f.sign(u+s*1.703,2.512,.566,.574,'KP','#282722','#f4e3bf',.473)
    sconce(b,f,u+s*2.26,4.225,1.113,.282)
  }
  for(let k=0;k<6;k++){
    const height=1.069-k*.18
    f.box(u,height*.5,4.359,height,.482,0xb3a99d,.587+.354*k,A.dressed,2.157)
  }
  if(!near)return
  for(let j=1;j<10;j++){
    const t=j*PI/10
    f.beam(u,4.32,u+1.86*cos(t),4.42+1.736*sin(t),.046,green,.433)
  }
  f.lip(u,4.359,3.994,.173,.17,iron,.34)
  for(const s of [-1,1]){
    f.line(u+s*2.011,1.92,.441,u+s*2.011,.922,2.622,.045,iron)
    for(const k of [.652,2.513])f.line(u+s*2.011,1.056-.458*k,k,u+s*2.011,2.123-.451*k,k,.029,iron)
  }
}

function bay(b,f,u,i,near){
  const upper=2.431
  casement(f,u,1.285,1.927,3.419,near,stone,.742,.037,i)
  casement(f,u,6.327,1.83,2.944,near,stone,.117,.037,i+2)
  casement(f,u,10.81,1.662,upper,near,stone,0,.039,i+1)
  if(!near)return
  for(const [y,h,w] of [[1.292,3.031,1.907],[6.316,2.9,1.807],[10.811,upper,1.607]]){
    f.panel(u-.043,y,.086,h,green,.117)
    f.panel(u-w*.5,y+h*.655,w,.07,green,.132)
    f.lip(u,y-.107,w+.646,.16,.244,sandstone)
  }
  f.panel(u-.344,14.243,.688,.218,0x672c20,.048)
}
function glazed(b,f,near){
  const u=f.w*.5,W=25.834
  f.panel(u-W/2,.081,W,14.792,0x93afba,.041,A.curtain,[0,0,7.239,1.785])
  for(let k=0;k<=14;k++)f.box(u+(k/14-.5)*W,7.473,.094,14.783,.188,iron,.12)
  for(let k=0;k<4;k++)f.lip(u,[.08,5.512,9.78,14.565][k],W,.277,.23,iron,.014)
  f.box(u,3.593,6.589,.184,2.094,iron,.948,A.oxidized)
  f.sign(u,3.833,6.161,.972,'DANSKE BANK','#122c46','#f7f5ea',.251)
  if(near)for(const s of [-1,1])awningDoor(f,u+1.213*s,2.308,.017,3.332,null,true,0x667474)
}
export function postal(b,q,near){
  b.extrude(q.ring,-.105,H+.105,red,A.bond,3.685,slate,false)
  b.surface(q.poly,H,slate,A.roof,3.49)
  const main=front(b,q,7)
  const across=front(b,q,3)
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),u=f.w/2
    f.panel(0,0,f.w,1.08,plinth,.038,A.dressed,[0,0,f.w/3.6,.587])
    f.lip(u,H-.073,f.w+.194,.224,.377,oxblood)
    f.lip(u,H+.068,f.w+.535,.117,.442,copper)
    if(near){
      for(const h of [1.126,5.47,14.1])f.lip(u,h,f.w+.041,.132,.132,sandstone)
      for(let j=0;j<f.w-.67;j+=.884)f.panel(j+.053,H-.48,.529,.387,oxblood,.111)
    }
    if(i===7){
      for(const s of [-1,1]){
        for(let l=0;l<2;l++)bay(b,f,u+s*(9.352+3.095*l),l,near)
        for(const y of [9.106,12.723]){
          for(let k=0;k<2;k++)casement(f,u+s*(1.281+2.406*k),y-.588,1.314,2.063,near,stone,.211,.271,k)
        }
        f.box(u+s*6.255,7.358,1.153,14.68,.383,sandstone,.192,A.dressed,3.548)
        if(near){
          for(let j=0;j<6;j++){
            const Y=2.16+j*1.77
            f.box(u+s*6.245,Y,1.417,.297,.61,stone,.32)
            f.beam(u+s*6.574,Y+.249,u+s*5.96,Y+1.494,.09,oxblood,.423)
            f.beam(u+s*5.96,Y+.249,u+s*6.574,Y+1.494,.09,oxblood,.423)
          }
          f.awning(u+s*10.807,5.437,6.3,1.63,.713,0xe6dcba,1)
        }
      }
      f.panel(u-5.828,.786,11.656,13.245,stone,.174,A.dressed,[0,0,3.011,4.1])
      f.lip(u,7.758,11.638,.234,.33,sandstone,.151)
      lionGate(b,f,u,near)
      continue
    }
    if(i===3)glazed(b,f,near)
    const n=Math.max(1,round(f.w/3.59))
    for(let j=0;j<n;j++){
      const xi=(j+.5)*f.w/n
      if(i===3&&Math.abs(u-xi)<14.333)continue
      bay(b,f,xi,j,near)
    }
    if(i===1||i===5)crown(b,f,i===1?-1:1,near)
    if(i===0||i===6)continue
    const [x,z]=f.pt(u,-5.401)
    const over=i===3?-.445:.361
    ridge(b,x,z,f.w+over,11.463,f.angle,H+.018,5.718,slate,red,A.roof,4.94)
    if(near)for(let k=1;k<n;k+=2){
      const U=f.w*k/n
      if((i===1&&k<n/2)||(i===5&&k>n/2))continue
      f.box(U,H+1.123,1.576,2.248,2.114,patina,-1.34,A.oxidized)
      f.panel(U-.521,H+.344,1.042,1.637,0xe5e5de,-.269,A.frame,pane(i,k))
      f.box(U,H+2.17,1.827,.174,2.285,copper,-1.277)
    }
  }
  const [x,z]=main.pt(main.w/2,-7.051)
  ridge(b,x,z,main.w+.406,14.901,main.angle,H+.047,6.153,slate,red,A.roof,5.047)
  for(const s of [-1,1])for(const k of [14.08,23.35]){
    across.box(across.w/2+s*k,H+3.696,1.289,7.392,1.493,red,-5.28,A.bond)
    across.box(across.w/2+s*k,H+7.13,1.64,.261,1.716,copper,-5.28)
  }
}
export function postSquare(data,nav,add,claim){
  const q=data.houses.find(q=>q.id===443868)
  const f=front(null,q,7),u=f.w/2
  fixture(data,nav,q,...f.pt(u,1.281),f.angle,4.326,2.586,1.077)
  tables(data,nav,claim,q,'Posthusplatsen',cafe=>{
    cafe(7,[u-11.861,u-9.101,u+9.101,u+11.861],[u-7.37,u+7.37],
      0xe9e0ca,[u+4.124,'LUNCH'],0x6a4838,2.257)
  })
}
