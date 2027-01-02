// Street-scale fittings for Malmö. All dimensions in metres. Shared batches
// keep even the cutlery and glazing in the same pass as the surrounding lot.
import {from,tint,quad} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,frustum} from './detail.js'
const {cos,sin,PI}=Math
const black=0x29302e,iron=0x353933,brass=0xc6a25f,enamel=0x396551,wood=0x8e6344

export function sconce(b,f,u,y,reach=.47,r=.162){
  f.box(u,y,.135,.44,.092,iron,.149)
  f.line(u,y+.12,.11,u,y+.12,reach,.03,iron)
  f.line(u,y-.154,.134,u,y+.092,reach,.022,iron,4)
  const [x,z]=f.pt(u,reach)
  b.post(x,y+.131,z,.123,r*.27,black,5,r*.68)
  b.post(x,y+.25,z,.345,r*.71,0xffedc4,6,r)
  for(let i=0;i<6;i+=2){
    const a=PI*i/3
    b.link([x+r*cos(a)*.734,y+.249,z+r*sin(a)*.734],[x+r*cos(a),y+.61,z+r*sin(a)],.016,black,4)
  }
  b.post(x,y+.592,z,.188,r*1.35,iron,6,.037)
  b.post(x,y+.778,z,.076,.044,brass,5,.008)
}

export function chalk(b,x,z,a,menu='DAGENS',tint=wood){
  for(const s of [-1,1]){
    const f=elevation(b,from(x,z,a,-.352*s,s*.205),from(x,z,a,.352*s,s*.205))
    f.box(.352,.673,.711,.953,.064,tint)
    f.panel(.046,.245,.612,.855,0x263936,.033)
    f.sign(.352,.956,.589,.117,menu,'#263936','#fff6cf',.04)
    for(let i=0;i<7;i++)f.panel(.117,.861-i*.078,.425-(i%3)*.07,.0095,i===4?0xf9d684:0xa2ada4,.044)
    for(const k of [.046,.659])f.line(k,0,.108,k,1.173,-.082,.031,tint,4)
  }
  b.rail(from(x,z,a,-.397),from(x,z,a,.397),1.127,.075,.335,tint)
}

// Flowering planters place a low, porous edge around café terraces.
// The three planes per tuft are differently angled to keep the volume
// legible in profile without alpha sorting or a separate foliage draw.
export function blooms(b,x,z,a,w=1.34,y=0,flowers=0xa8588e,c=0x44494a){
  b.box(x,y+.255,z,w,.501,.564,c,a)
  b.box(x,y+.497,z,w+.057,.088,.598,tint(c,1.34),a)
  b.flat(x,y+.544,z,w-.083,.46,a,0x43332a)
  const n=Math.max(4,Math.round(w/.14))
  for(let i=0;i<n;i++){
    const [u,v]=from(x,z,a,(i-n*.5+.5)*w/n,.118*cos(i*2.7))
    const h=y+.785+.095*sin(i*1.52)
    for(let j=0;j<3;j++){
      const t=i*.664+j*1.92
      const X=u+.177*cos(t),Z=v+.177*sin(t)
      const dx=.131*sin(t),dz=-.131*cos(t)
      const m=h-.215+.089*cos(t*1.4)
      b.face([u,y+.523,v],[X+dx,m,Z+dz],[u+.09*cos(t),h,v+.09*sin(t)],[X-dx,m,Z-dz],
        [0x537030,0x75904e,0x3e613a][(i+j)%3])
    }
    const tone=tint(i%4?flowers:0xf9d4e5,.82+.175*(i%3))
    b.post(u,h-.065,v,.094,.084,tone,5,.045)
  }
}

function umbrella(b,x,z,y,r,c,near,folded){
  if(folded){
    b.post(x,y,z,2.834,.044,iron,7)
    for(let i=0;i<16;i++){
      const point=k=>[x+cos(k*PI/8)*(k%2?.168:.257),y+1.273,z+sin(k*PI/8)*(k%2?.168:.257)]
      b.face(point(i),[x,y+2.817,z],point(i+1),null,tint(c,i%2?.87:1.047))
    }
    b.post(x,y+1.664,z,.079,.191,iron,9,.185)
    return
  }
  b.post(x,y,z,2.77,.043,iron,6)
  const corners=quad(x,z,r*1.61,r*1.54,.035)
  const make=(i,y0,k=1)=>{
    const [u,v]=corners[i%4]
    return [x+k*(u-x),y0+y,z+k*(v-z)]
  }
  for(let j=0;j<4;j++){
    const paint=tint(c,[1,.91,.975,.948][j])
    const P=make(j,2.195),B=make(j+1,2.195),W=make(j,2.563,.295),X=make(j+1,2.563,.295)
    b.face(P,W,X,B,paint,A.plaster)
    b.face(W,[x,y+2.803,z],X,null,tint(paint,.965))
    b.face(P,B,make(j+1,2.039),make(j,2.039),tint(paint,.917))
    if(near){
      b.link([x,y+2.39,z],make(j,2.18,.97),.019,iron,4)
      b.link([x,y+2.755,z],make(j,2.163),.013,iron,4)
    }
  }
  b.post(x,y+2.794,z,.097,.043,black,5)
}

export function table(b,x,z,a,shade,near,cushion=0x923c39,y=.018,side=null,folded=false){
  if(!side)tabletop(b,x,z,a,shade,near,y,folded)
  if(side===0)return
  for(const s of side?[side]:[-1,1])chair(b,x,z,a,cushion,near,y,s)
}
function tabletop(b,x,z,a,shade,near,y,folded){
  if(shade)umbrella(b,x,z,y,1.99,shade,near,folded)
  b.post(x,y,z,.734,.082,iron,6)
  b.post(x,y+.723,z,.068,.547,wood,12)
  if(near){
    b.post(x,y+.005,z,.068,.311,iron,8,.192)
    b.post(x+.241,y+.791,z+.08,.131,.071,0xf6f1dc,6,.093)
    b.post(x-.29,y+.791,z-.042,.177,.054,0x65907a,5,.042)
    b.flat(x+.132,y+.793,z-.275,.153,.252,a,0xebdbc8)
  }
}
function chair(b,x,z,a,cushion,near,y,s){
    const place=(u,v)=>from(x,z,a,s*u,v)
    const [u,v]=place(.846,0)
    b.box(u,y+.442,v,.513,.088,.504,cushion,a)
    const [m,n]=place(1.11,0)
    b.box(m,y+.727,n,.061,.266,.491,wood,a)
    if(!near)return
    for(const k of [-.22,.22]){
      const [U,V]=place(1.065,k),[l,r]=place(.661,k)
      b.link([U,y,V],[U,y+.906,V],.025,black,4)
      b.link([l,y,r],[l,y+.42,r],.024,black,4)
    }
    b.box(m,y+.846,n,.064,.043,.517,iron,a)
}

// The telephone kiosk at the north-east of Lilla Torg. The painted skirt,
// flared cap, vent and open metal lattice are separate pieces.
export function kiosk(b,x,z,a,near){
  b.box(x,.076,z,1.227,.153,1.227,black,a)
  b.box(x,.544,z,1.087,.842,1.087,0x852d29,a)
  b.box(x,1.513,z,.963,1.133,.963,0xb6cfbe,a,A.reflection,1.13)
  for(let i=0;i<4;i++){
    const t=a+PI*i*.5
    const f=elevation(b,from(x,z,t,-.573,.573),from(x,z,t,.573,.573))
    f.box(0,1.163,.098,2.15,.095,enamel)
    f.box(.573,.927,1.151,.081,.088,enamel)
    f.box(.573,2.107,1.21,.35,.098,enamel)
    f.sign(.573,1.984,1.048,.233,'RIKSTELEFON','#234238','#fdf1bf',.054,'bold',32)
    if(!near)continue
    for(let j=1;j<=3;j++)f.panel(.279*j,.941,.024,.991,brass,-.026)
    for(const h of [1.341,1.76])f.panel(0,h,1.16,.031,brass,-.025)
    f.panel(.116,.193,.918,.638,0x352a25,.016)
    for(let j=0;j<5;j++){
      const u=.125+j*.18
      for(let k=0;k<3;k++){
        const v=.209+k*.204
        f.beam(u,v,u+.183,v+.203,.023,enamel,.029)
        f.beam(u,v+.203,u+.183,v,.023,enamel,.029)
      }
    }
    if(i===2)f.box(.979,1.072,.043,.36,.076,brass,.05)
  }
  b.box(x,2.287,z,1.386,.111,1.386,0x6e8d70,a)
  frustum(b,x,z,1.402,1.402,a,2.321,.318,.59,.59,enamel,A.oxidized)
  b.post(x,2.637,z,.153,.201,black,8)
  b.post(x,2.782,z,.172,.31,enamel,8,.047)
  b.post(x,2.953,z,.132,.029,brass,6)
}

// Short parabolic jets. Two crossed foils are enough to keep the stream
// visible edge-on. The lower lip meets the receiving water surface.
export function stream(b,x,z,angle,y,land,height,length,thickness=.021,steps=6){
  const u=cos(angle),v=sin(angle)
  const start=Math.sqrt(2*9.81*height)
  const time=(start+Math.sqrt(2*9.81*(y+height-land)))/9.81
  const p=(j,s,t)=>{
    const f=j/steps,l=f*length
    const a=thickness*s
    return [x+u*l-v*a*t,y+(start-4.905*f*time)*f*time+a*(1-t),z+v*l+u*a*t]
  }
  for(let i=0;i<steps;i++){
    for(let k=0;k<2;k++)b.face(p(i,-1,k),p(i,1,k),p(i+1,1,k),p(i+1,-1,k),
      0xb4dae6,A.jet,[0,i/steps,1,(i+1)/steps])
  }
}

export function crowdRail(b,x,z,a,width,c=iron,y=.015,h=.981,near=true){
  const l=from(x,z,a,-width*.5),r=from(x,z,a,width*.5)
  b.rail(l,r,y+h,.059,.068,c)
  b.rail(l,r,y+.143,.072,.062,c)
  const n=Math.max(2,Math.ceil(width/(near?.255:1.55)))
  for(let i=0;i<=n;i++){
    const [u,v]=from(x,z,a,(i/n-.5)*width)
    const w=i%5&&i<n?.036:.07
    b.box(u,y+h*.5,v,w,h,.058,c,a)
  }
}


// Reuse geometry, collision and soft ground shadows at each of the
// permanent terraces. The owning lot also controls Kit substitution.
const tubs=[0xeb9561,0xd9909c,0xeca762,0xa85148]
export function fixture(data,nav,q,x,z,a,w,d,h){
  nav.block(x,z,w,d,a,h).house=q
  const pads=data.detailPads??=[]
  pads.push({x,z,a,pad:[w*1.52,d*1.89,.291,1],house:q})
}
// Surveyed objects share both streamed levels and the district's
// breakaway system. The template owns every physical part of its mesh.
export function streetFixture(data,nav,p,parts=[[0,0,p.w,p.d,p.h]]){
  ;(data.streetProps??=[]).push(p)
  for(const [u,v,w,d,h,base=0] of parts){
    const block=nav.block(...from(p.x,p.z,p.a,u,v),w,d,p.a,h)
    block.low=base
    block.prop=p
    if(p.owner)block.house=p.owner
  }
  return p
}
export function tables(data,nav,claim,q,name,arrange){
  const add=(kind,x,z,a,w,d,h,paintItem,more={})=>
    streetFixture(data,nav,{kind,x,z,a,w,d,h,owner:q,far:true,paintItem,...more})
  function terrace(k,locations,flower,shade,menu,cushion=0x5d805f,v=1.231){
    const f=elevation(null,q.ring[(k+1)%q.ring.length],q.ring[k])
    const yaw=f.angle
    for(const [j,l] of locations.entries()){
      const [x,z]=f.pt(l,v),canopy=j%2?shade:0
      add('table',x,z,yaw,1.014,1.014,.84,(b,p,near)=>
        table(b,x,z,yaw,canopy,near,cushion,.018,0,p.folded),{canopy})
      for(const side of [-1,1]){
        add('chair',...from(x,z,yaw,.846*side),yaw,.561,.5,.92,(b,p,near)=>
          table(b,x,z,yaw,0,near,cushion,.018,side))
      }
    }
    for(const [j,l] of flower.entries()){
      const [x,z]=f.pt(l,v+.391)
      add('flowerbox',x,z,yaw,.63,1.53,.825,(b,p,near)=>{
        if(near)blooms(b,x,z,yaw+PI*.5,1.465,.004,tubs[(j+q.id)%4],0x885540)
        else b.box(x,.365,z,.671,.73,1.453,0x797047,yaw)
      })
    }
    if(menu){
      const [l,text]=menu,[x,z]=f.pt(l,v*1.315)
      add('chalkboard',x,z,yaw+.33,.769,.48,1.17,(b,p,near)=>{
        if(near)chalk(b,x,z,p.a,text)
        else b.box(x,.651,z,.704,.927,.136,wood,p.a)
      },{prepare:mats=>mats.letter?.(text,'#263936','#fff6cf',.589/.117)})
    }
  }
  arrange(terrace)
}
