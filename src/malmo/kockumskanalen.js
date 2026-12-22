// The long white bridge house at Barometergatan 36–50. The building
// crosses both Lilla Kockumskanalen and a second through-street. Leave
// the water, retaining walls and the two public surfaces to hardscape.
import {front,pane} from './heritage.js'
import {A} from './materials.js'
import {lobby,loggia} from './housing.js'
import {elevation} from './detail.js'
import {leaves} from './lund.js'
import {fixture,blooms} from './streetcraft.js'
import {arcadeDeck} from './arcades.js'
import {nameplate} from './addresses.js'
const plaster=0xfffbf1,ash=0xb6b8b2,slate=0x46525b,edge=0xd4d8d5
const trims={trim:slate,awning:0xbf603f}
function french(f,x,y,w,h,near,slot,balcony){
  const u=x-w/2
  f.panel(u-.086,y-.083,w+.172,h+.167,slate,.045)
  f.panel(u,y,w,h,0xe9eff0,.051,A.curtain,pane(slot,Math.floor(y/3.25),4,4))
  if(!near)return
  f.panel(u+w*.593,y-.051,.05,h+.099,edge,.077)
  if(!balcony)f.lip(x,y-.054,w+.214,.081,.167,edge,.086)
  if(slot%3===0)f.panel(u,y+h-.506,w,.06,slate,.08)
}
export function bridgeHouse(b,q,near){
  const cap=3.921,W=q.h,step=(W-cap-.41)/4
  b.surface(q.poly,W,0x576166,A.roof,3.8)
  arcadeDeck(b,q,near,0xe1dfd7,A.plaster)
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),w=f.w,n=Math.max(1,Math.round(w/3.376)),g=w/n
    f.panel(0,cap,w,W-cap,plaster,0,A.plaster,[0,0,w/3,(W-cap)/3],.872)
    f.lip(w*.5,W-.076,w,.153,.104,slate)
    f.lip(w*.5,cap-.029,w,.243,.056,ash)
    const back=i===4,street=i===0
    if(street||back)f.panel(0,cap+.168,w,.084,0xd7d8d3,.018)
    if(w>2.65){
      if(!near){
        f.panel(.19,cap+.276,w-.38,W-cap-.8,0xf9fbfa,.033,A.room,[0,0,n/4,4/3])
      }else for(let j=0;j<n;j++){
        const x=g*(j+.5),end=!street&&!back
        const has=!end&&(back?j%3===0:j%6===5)
        for(let l=0;l<4;l++){
          const y=cap+step*l+.253
          const width=Math.min(2.598,g*(has?.81:.639))
          french(f,x,y+(has?.091:.468),width,has?2.287:1.858,near,j+3*l,has)
          if(has)loggia(b,f,x,y+.038,g+.302,back?1.455:1.062,j*7+l,trims)
        }
        if(!end&&j%6===0&&j){
          f.box(x-g*.5,W*.5+cap*.5,.109,W-cap,.14,ash,.123)
          for(let l=0;l<4;l++)f.panel(x-g*.5-.076,cap+step*l+.143,.152,.073,slate,.20)
        }
      }
    }
    const gaps=q.pass.cuts[i]||[]
    let a=0
    for(const [c,d] of [...gaps,[w,w]]){
      const size=c-a
      if(size>.07){
        f.panel(a,-.02,size,cap+.024,0xf1e8dc,.028,A.plaster,[0,0,size/2.9,1.31])
        f.panel(a,0,size,.326,ash,.046,A.dressed,[0,0,size/2.31,.172])
        if(size>2.43){
          const doors=(q.plates?.[i]?.[2]||[]).map(([m,no])=>[m*.001*w,no]).filter(([u])=>u>=a&&u<=c)
          const count=Math.floor(size/2.289),stride=size/count
          for(let r=0;r<count;r++){
            const x=a+(r+.5)*stride
            const num=doors.find(([u])=>Math.abs(u-x)<=stride*.5)?.[1]
            if(num&&near)lobby(f,x,.019,Math.min(stride-.32,2.351),3.12,trims,num,r)
            else french(f,x,.671,Math.min(stride-.612,1.85),2.226,near,i+r,false)
          }
        }
      }
      if(d>c+.34){
        for(const x of [c-.11,d+.11])f.lip(x,cap*.5,.223,cap,.144,edge)
        f.lip((c+d)*.5,cap+.121,d-c,.254,.178,plaster,.056,true)
        if(near){
          // A shallow reveal around the square lintels, with supports
          // meeting the masonry cheek rather than sitting in the channel.
          for(const [x,sgn] of [[c,1],[d,-1]])
            f.beam(x,cap-.71,x+sgn*.68,cap-.008,.128,slate,.061)
          if(street&&c<1.6)f.sign(c*.5,1.873,.38,.246,'36','#273536','#eee9dc',.086,'bold',19)
        }
      }
      a=d
    }
    if(street&&near)nameplate(f,{name:'Barometergatan',u:w-2.42,width:2.33},3.228)
    if(i===5&&near)nameplate(f,{name:'Kompassgatan',u:1.584,width:2.18},3.228)
  }
}

// Short waterfront gardens south of the houses, with a continuous
// paved margin along the east (mapped public path). The scale and
// planting rhythm are estimates from the Bo01 garden frontages.
const banks=[
  [[-1563.48,-682.1],[-1554.06,-645.2],-1],
  [[-1534.56,-649.63],[-1542.79,-684.13],1]
]
const {sin,cos,PI}=Math
function bed(b,f,t,v,n,m,k,near){
  const [x,z]=f.pt(t,v),a=f.angle
  b.box(x,.143,z,n,.33,m,0x765d46,a,A.oak,2)
  b.flat(x,.319,z,n-.103,m-.113,a,0x493c34)
  const count=near?Math.ceil(n/.476):2
  for(let i=0;i<count;i++){
    const [u,s]=f.pt(t+n*((i+.5)/count-.5),v+.152*sin(i*2.634+k))
    const h=(.93+sin(k*3.1+i)*.232)*(k%2?.913:1.336)
    b.panel(u,.214,s,1.548,h,a+i*.949,0xdbeca8,'leaf',leaves((k+i)%3))
    if(near)b.panel(u,.196,s,1.433,h*.845,a+i*.949+1.611,0xbdde88,'leaf',leaves((k+i)%3,true))
  }
}
function gardens(b,q,near){
  // Fall below the north deck. The pumped canal stands higher than the
  // open harbour. Close that difference under the existing bridge.
  const gate=elevation(b,[-1568.44,-709.03],[-1556.24,-711.835])
  gate.panel(0,-4.37,gate.w,3.257,0x445556,0,A.oxidized)
  gate.lip(gate.w*.5,-1.098,gate.w,.194,.567,0x6a6d68)
  if(near)for(let k=0;k<8;k++)gate.panel(k*gate.w/8,-4.366,.18,3.34,0x45473c,.26)
  for(const [a,d,side] of banks){
    const f=elevation(b,a,d),l=f.w,n=5,w=l/n,angle=f.angle
    const [x,z]=f.pt(l*.5,4.234)
    b.flat(x,-.018,z,l,8.468,angle,0xd7e3bb,A.lawn,[0,0,l/3.641,2.4])
    // Setts divide gardens without burying the arcade or central path.
    for(let i=0;i<=n;i++){
      const u=i*w
      b.flat(...f.at(u,-.006,4.257),.738,8.487,angle,0xbcae9e,A.cobble,[0,0,.24,2.76])
      if(!near)continue
      const length=3.423+i%3*.56,v=8.481-length*.5
      f.box(u,.51,.077,1.051,length,0x9e7851,v,A.oak,2)
      for(let j=0;j<4;j++)f.box(u,1.066,.118,.089,.118,0xddb777,v-length*.5+j*length/3)
    }
    for(let i=0;i<n;i++){
      const u=(i+.5)*w
      const [x,z]=f.pt(u,6.45),w1=w-.867
      b.flat(x,.005,z,w1,4,angle,0xa4947d,A.oak,[0,0,w1/2.453,2.2])
      if(i%2===0||side<0)bed(b,f,u,1.195,w-2.314,.892,2+i+(side<0?1:0),near)
      if(!near)continue
      for(let j=0;j<16;j++)f.panel(u-w1*.5,-.001,w1,.025,0x776451,4.45+j*.25)
      const [X,Z]=f.pt(u+1.11,4.77)
      blooms(b,X,Z,angle,1.593,.014,[0xb3577a,0xe29d5b,0xf5ebca][i%3],0x725441)
      f.lip(u-1,.497,1.092,.106,.566,0xc79964,5.25,true)
      for(const y of [.054,.219,.384])f.panel(u-1.412,y,.815,.125,0x756048,5.303)
      if(i===1||i===3){
        const t=u-.816
        f.box(t,1.015,.035,1.996,.04,edge,5.65)
        for(let j=0;j<9;j++){
          const v=j*2*PI/9,p=(j+1)*2*PI/9
          b.face(f.at(t,2.559,5.65),f.at(t+1.621*cos(v),2.185,5.65+1.621*sin(v)),
            f.at(t+1.621*cos(p),2.185,5.65+1.621*sin(p)),null,i===1?0xe8cda4:0x9d694a)
        }
      }
    }
  }
  // Mooring steps and planted timber edges follow the bends, leaving the
  // water clear down the middle. They sit below the banks and have no
  // traversal surface. No new land or crossing is created here.
  const docks=[
    [[-1550.11,-646.153],[-1560.77,-687.77],0],
    [[-1546.61,-681.61],[-1541.26,-655.31],1]
  ]
  for(const [a,d,side] of docks){
    const f=elevation(b,a,d),angle=f.angle,n=side?3:6
    for(let i=0;i<n;i++){
      const u=f.w*(i+.5)/n,w=f.w/n-.321
      const planted=side||i%3===2
      const scale=planted?.979:1.992
      const [x,z]=f.pt(u,scale*.37)
      b.box(x,-.779,z,w,.314,scale,planted?0x685948:0xb19673,angle,A.oak,2.013)
      for(const s of [-1,1]){
        const [U,V]=f.pt(u+s*(w*.5-.184),scale*.783)
        b.post(U,-1.372,V,1.457,.114,0x65554a,6)
      }
      if(!near)continue
      if(planted){
        for(let j=0;j<10;j++){
          const [X,Z]=f.pt(u+(j-4.5)*(w-.281)/10,.519)
          for(let k=0;k<2;k++)b.panel(X,-.821,Z,1.263,1.168+.336*sin(i+j),angle+j*.86+k*1.516,
            0xcae491,'leaf',leaves((i+j)%3))
        }
      }else{
        for(let j=0;j<3;j++)f.box(u,-.12-j*.21,w,.24,.31,0xb38a5f,.218+j*.243,A.oak)
        f.panel(u-w*.5,-.755,w,.085,0x665144,scale*.881)
      }
    }
  }
}
export function canalGardens(data,nav,claim,add){
  const q={x:-1554,z:-679,l:-1574,t:-713,r:-1524,d:-643,name:'Kanalträdgårdar'}
  for(const [a,d,side] of banks){
    const f=elevation(null,a,d),l=f.w,w=l/5
    for(let i=0;i<5;i++){
      const u=(i+.5)*w
      if(i%2===0||side<0)fixture(data,nav,q,...f.pt(u,1.195),f.angle,w-2.314,.892,1.025)
      fixture(data,nav,q,...f.pt(u+.14,5.18),f.angle,3.468,1.479,1.012)
      add('tree',...f.pt(u-2.19,3.611),0,.284,.284,4.741+(i%3)*1.13,{garden:true,variety:(i+2)%3})
      if(side>0&&i%2===1)add('bench',...f.pt(u,.68),f.angle+PI,1.986,.554,.891)
      if(i<4)fixture(data,nav,q,...f.pt(u+w*.5,6.616),f.angle,.073,3.675,1.122)
    }
  }
  claim(q,gardens,314,63)
}

