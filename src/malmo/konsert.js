// Universitetsholmen. Use individual OSM building:part profiles for
// Niagara and Malmö Live. Distance changes the relief on the elevations,
// never tower heights, stepped roofline or the rhythms of the piers.
import {from,tint} from '../stockholm/geometry.js'
import {inside} from '../stockholm/streets.js'
import {A} from './materials.js'
import {elevation,ridge} from './detail.js'
import {front,casement,pane,clock,awningDoor} from './heritage.js'
import {frontage,storefront} from './retail.js'
import {sconce} from './streetcraft.js'

const {min,max,round}=Math
const black=0x242727,metal=0xa9a89f,white=0xf9f6ec,glass=0x88afbb,
  bronze=0x8c7661,aluminium=0x9b9793,dark=0x3c3936,clear='#00000000'
const gold=[0xb99469,0x806a56,0x9d8b7b,0x896e53,0x4c4946,0xb7af9b,0x726861]
const shades=[0xf8f2d5,0xf6d690,0xe8c99a,0xfffcf5,0xdacdbb,0xf7dfb3,0xe2d6c1,0xaca295]

// Neighbouring volumes have shared party walls. Cull those portions, rather
// than building thousands of panes permanently buried in another tower.
function profiles(b,q,vertical,near){
  for(const p of q.towers){
    const r=p.ring
    b.surface([r],p.height,0x75706e,A.roof,3.8)
    for(let i=0;i<r.length;i++){
      const f=elevation(b,r[i],r[(i+1)%r.length])
      const [x,z]=f.pt(f.w*.5,.221)
      let sill=0
      for(const other of q.towers)if(other!==p&&inside(other.ring,x,z))sill=max(sill,other.height)
      if(sill>=p.height)continue
      vertical(b,p,f,i,near,sill)
    }
  }
}

function door(f,u,w,h,near){
  f.box(u,h/2,w,h,.23,black,.286)
  for(const s of [-1,1]){
    const a=u+s*.243*w
    f.panel(a-.229*w,.113,w*.458,h-.231,0x879995,.413,A.reflection)
    if(!near)continue
    for(const y of [.824,1.435])f.panel(a-.229*w,y,w*.458,.047,white,.43)
    f.box(u+.129*s,1.313,.049,1.162,.109,metal,.493)
    f.box(u+.129*s,1.313,.066,.135,.113,black,.553)
    f.panel(a-.066,.994,.132,.368,0x929996,.464)
  }
}
function niagaraFace(b,p,f,i,near,sill){
  const n=p.key%100,H=p.height,N=p.levels-1,w=f.w
  const dy=(H-5.369)/N
  const g=5.236
  const start=max(0,round((sill-g)/dy)),base=g+start*dy
  const L=round(w/1.524)||1
  const entry=n===77&&i===12||n===86&&i===2
  const resto=n===86&&i===10
  // A continuous curtain behind the relief, including the small returns
  // round the curved outer corners. Each strip has a different reveal.
  const floor=sill>0?sill:-.115
  f.panel(0,floor,w,H-floor,0xb2c2ca,0,A.curtain,[0,0,L*.25,(p.levels-start)*.25])
  f.panel(0,H-.294,w,.294,black,.064)
  if(sill<.1){
    if(resto)frontage(f,.17,w-.34,g,'Restaurang Niagara',near,
      {seed:51,entry:.417,stock:'counter',step:3.817,bg:'#51433c',fg:'#ffffff'})
    else{
      for(let j=0;j<L;j++){
        const u=(j+.5)*w/L
        if(near){
          if(j%3===0)f.box(j*w/L+.105,2.573,.209,g,.25,black,.122)
          if(w>3&&j%5===1)f.panel(u-w/(2*L),.151,w/L,g-.402,0x827264,.061,A.oxidized)
        }
      }
      f.lip(w*.5,.113,w,.216,.139,aluminium)
      f.lip(w*.5,g-.23,w,.461,.097,dark)
    }
    if(entry){
      const U=w*(i===12?.663:.326)
      door(f,U,4.661,3.376,near)
      f.box(U,3.758,7.621,.655,2.471,white,1.14,-1,3,true)
      f.sign(U+.991,3.514,4.682,.518,'NIAGARA',clear,'#181b22',2.389,'bold',38)
      f.sign(U-2.488,3.5,1.634,.578,'Malmö','#27232a','#ffffff',2.388,'bold',26)
      if(near){
        f.box(U+3.475,1.698,.136,3.382,.126,metal,2.158)
        f.box(U-3.475,1.698,.136,3.382,.126,metal,2.158)
        f.sign(U-2.648,1.58,.432,.56,'1','#333e43','#f2fdff',.379,'bold',22)
      }
    }
  }
  if(w<.13)return
  for(let k=start;k<N;k++){
    const y=g+k*dy
    const W=w/L
    if(near&&y<22)f.lip(w*.5,y+.105,w,.211,.271,0x444441,.007,true)
    else f.panel(0,y,w,.193,black,.046)
    // The anodized metal blades have an actual return toward the glass.
    // Wide bronze facets alternate with turned-back cool-grey edges.
    for(let j=0;j<L;j++){
      const ck=(j*19+5*k+n)%gold.length,shade=gold[ck]
      const a=j*W,P=near&&y<24
      const d=W*(ck===4?.14:.267),depth=min(.278,W*.44)
      if(P){
        b.wall(f.pt(a+.025,.018),f.pt(a+d,depth),y+.203,dy-.249,
          shade,-1,undefined,.797)
        b.wall(f.pt(a+d,depth),f.pt(a+d+.063,.027),y+.208,dy-.276,
          aluminium,-1,undefined,.482)
      }else f.panel(a,y+.193,d,dy-.227,shade,.081)
    }
    if(near&&y<14&&w>2)f.panel(0,y+dy-.57,w,.531,0x645d54,.018,A.oxidized,[0,0,w/4.27,.152])
  }
}
function niagara(b,q,near){
  profiles(b,q,niagaraFace,near)
  const P=q.towers[0]
  const [x,z]=P.ring[10]
  const f=elevation(b,[x,z],P.ring[11])
  f.box(f.w*.45,P.height+1.191,f.w*.622,2.382,7.474,0x807b78,-8.332,A.oxidized)
  f.box(f.w*.45,P.height+2.432,f.w*.622+.194,.163,7.594,0x46484a,-8.332)
}

function hotelPiers(b,f,i,p,sill,near){
  const H=p.height,g=5.171,w=f.w,main=p.key===182754757
  const N=p.levels-1
  const dy=(H-g-.58)/N
  const n=max(1,round(w/2.431)),U=w/n
  const y0=max(0,round((sill-g)/dy))
  const y=max(sill,g+y0*dy),h=H-y
  f.panel(0,sill-.067,w,H-sill+.067,0x9fabad,.001,A.curtain,[0,0,n*.5,(p.levels-y0)*.25])
  for(let j=0;j<n;j++){
    const X=j*U
    const width=U*(j%5===1?.651:j%3===2?.475:.411)
    const col=shades[(j+i*3)%7]
    // Glazed ceramic pilasters form an almost continuous vertical line
    // on the three towers. Lower and upper panels have independent colours.
    f.panel(X,y,width,h,col,.214)
    if(!near)continue
    const low=min(h,21)
    f.panel(X,y,width*.245,low,tint(col,.88),.225)
    b.wall(f.pt(X,.207),f.pt(X,.021),y,low,tint(col,.69))
    b.wall(f.pt(X+width,.026),f.pt(X+width,.22),y,low,0xf2e5d1)
    if(j%3===0)f.panel(X+width+.107,y,.121,h-.261,0xfcebd1,.188)
    for(let k=0;k<min(10,N-y0);k++){
      const Y=y+k*dy
      if((j+3*k)%6===1)f.panel(X+.018,Y+.038,width-.039,dy-.061,
        shades[(i+3*j+k)%7],.236)
    }
  }
  for(let k=y0;k<N;k++){
    const Y=g+k*dy
    f.panel(0,Y,w,.598,0xab9d88,.034,A.oxidized,[0,0,w/3.2,.26])
    if(near&&Y<21)f.panel(0,Y+.621,w,.047,0xeddfb7,.046)
  }
  f.panel(0,H-.669,w,.696,0xf8f1df,.237)
  if(sill<.1){
    f.lip(w/2,g-.031,w,.221,.33,white,.009,true)
    if(near)for(let k=0;k<n;k+=2)f.box(.233+U*k,g*.5,.456,g,.48,white,.025,A.dressed,4.16)
    if(main&&i===0){
      door(f,w*.5,4.132,3.678,near)
      f.sign(w/2,4.001,8.634,.709,'CLARION  HOTEL',clear,'#fff8df',.332)
    }
  }
  if(main&&(i===0||i===2||i===3)){
    f.panel(0,H-4.348,w,3.635,0x8597aa,.255,A.curtain,[0,0,w/6.873,.25])
    f.sign(w*.5,H-3.875,w*.764,1.954,'MALMÖ LIVE',clear,'#fff6dc',.38,'bold',46)
  }
}
function concert(b,p,f,i,near,sill){
  const h=p.height,w=f.w,key=p.key%100
  if(h>24)return hotelPiers(b,f,i,p,sill,near)
  const front=key===53&&i===5,canal=(key===49||key===51)&&i===2
  const social=key===58&&i===5
  const open=front||canal||key===58
  const n=max(1,round(w/(front?2.894:2.527))),g=w/n
  const y=open?5.67:4.618
  f.panel(0,sill-.1,w,h-sill+.1,0xe4d8c3,.001,A.dressed,[.06,0,w/4.62,h/6.3])
  if(sill<.1){
    if(social)frontage(f,.112,w-.224,y,'E A T E R Y   S O C I A L',near,{stock:'counter'})
    else if(open||w>6.48){
      f.panel(0,.033,w,y-.033,0x8d9395,.054,A.curtain,[0,0,w/6.643,.253])
      f.lip(.5*w,y-.05,w,.269,.282,0x35312d,.047)
      for(let j=0;j<n;j++){
        if(near)f.box(j*g+.071,y*.5,.136,y,.114,black,.081)
        if(front||canal||j%3===1){
          const thick=front?.309:.243
          f.box(j*g+thick*.5,y*.5,thick,y,front?.674:.322,0xe4ddd2,front?.251:.108,A.dressed,3.881)
        }
      }
      if(front){
        const u=w*.536
        for(let j=0;j<3;j++)door(f,u+(j-1)*g,g-.276,3.589,near)
        f.box(u,4.695,14.627,.931,4.42,0x413c36,1.912,-1,3,true)
        f.sign(u,4.307,10.994,.786,'M A L M Ö    L I V E',clear,'#fcf9eb',4.156,'bold',41)
        if(near){
          f.sign(u,3.781,9.451,.377,'K O N S E R T H U S',clear,'#ffffff',.167,'bold',23)
          for(const j of [1,2,3,n-3,n-2]){
            const a=j*g+g/2
            f.box(a,2.237,1.667,2.681,.204,black,.235)
            f.sign(a,1.062,1.518,2.354,j%2?'♪':'♯',
              j%3===0?'#ab303a':j%2?'#2a4e7c':'#d28827','#fff5d8',.351,'bold',54)
          }
        }
      }
    }
  }
  const low=max(sill,y)
  const height=h-low
  if(height<.3)return
  f.panel(0,low,w,height,0x657785,.044,A.curtain,[0,0,n*.48,height/11.73])
  for(let j=0;j<n;j++){
    const l=g*j
    const seed=i*31+j*19+key
    const W=g*(open?(seed%5===0?.728:seed%3===0?.576:.338):.863)
    const c=shades[seed%6]
    if(near){
      b.wall(f.pt(l,.022),f.pt(l+.053,.287),low,height,tint(c,.67))
      b.wall(f.pt(l+W,.287),f.pt(l+W-.037,.019),low,height,tint(c,.841))
      f.panel(l,low,W,height,c,.278,A.dressed,[0,0,W/4.752,height/9.81])
      f.panel(l,low,W*.331,height,shades[(seed+3)%6],.295)
      if(seed%3===1)f.panel(l+W*.533,low+.107,.129,height-.147,0x95816d,.31)
      if(W<g*.73)f.panel(l+W+(g-W)/2,low,.057,height,black,.115)
    }else f.panel(l,low,W,height,c,.211)
  }
  f.lip(w*.5,h-.068,w,.152,.333,0xcbc2b6)
}
function live(b,q,near){
  profiles(b,q,concert,near)
  if(!near)return
  b.box(-361.68,22.276,181.297,17.635,2.551,25.182,metal,-.109,A.oxidized)
  b.box(-361.68,23.545,181.297,17.948,.224,25.483,0x777677,-.109)
}

export const liveBuildings={915174:niagara,472750:live}
