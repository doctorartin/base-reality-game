// Hjälmarekajen, the inner lighthouse and the green steel of Klaffbron.
// Everything is laid out in the cadastral frame. The old canal at the
// station remains the only swim/dive simulation.
import {from,tint,length,loops} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,lathe,frustum,ellipse} from './detail.js'
import {pane,flag} from './heritage.js'
import {fixture} from './streetcraft.js'
const {abs,PI,cos,sin,round,atan2,hypot,min,max}=Math
const black=0x202929,warm=0xeee9d9,navy=0x223653,blue=0x265798,
      winch=0x4d5656,rust=0x8c4f30,brass=0xb59358,lamp=0xffefb5,green=0x528378
const sea=-4.21

function sag(b,a,c,fall,r,col,n=7){
  let P=a
  for(let j=1;j<=n;j++){
    const t=j/n
    const Q=[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t-4*t*(1-t)*fall,a[2]+(c[2]-a[2])*t]
    b.link(P,Q,r,col,4)
    P=Q
  }
}
function hull(b,q,deck,col,stripe){
  const at=([x,z],h,k)=>[q.x+k*(x-q.x),h,q.z+k*(z-q.z)]
  const levels=[[sea-.58,.921,black],[sea+.317,.989,0x444942],[deck-.583,.996,col],
    [deck-.534,1.012,0x292f33],[deck-.412,1.012,black],[deck-.364,1.002,black],
    [deck-.192,.999,stripe],[deck-.031,1.012,col],[deck,1,0x161b18]]
  loops(q.ring,(a,d)=>{
    const l=length(a,d)
    for(let i=1;i<levels.length;i++){
      const [y,s]=levels[i-1],[h,t,c]=levels[i]
      b.face(at(d,y,s),at(a,y,s),at(a,h,t),at(d,h,t),c,A.cast,[0,0,l/2.888,(h-y)/2.59],.825)
    }
  })
  b.surface([q.ring],deck,0x906f52,A.oak,2.4,6.1)
}
function stern(b,f,m,y,w,span,h,col,near){
  f.box(m,y+.532,span,1.066,w,col,0,A.cast)
  f.box(m,y+h-.056,span+.269,.143,w+.247,black,0,A.cast)
  f.box(m,y+h+.036,span+.221,.072,w+.193,warm,0,A.cast)
  f.box(m,y+h+.231,.598,.391,.478,tint(warm,.821),-.183)
  for(const s of [-1,1]){
    const pitch=span*.25
    for(let i=0;i<4;i++){
      const x=m-pitch*1.5+pitch*i
      f.panel(x-pitch*.5,y+1.063,pitch,h-1.11,0x748e96,w*.5*s,A.reflection)
      if(near){
        f.box(x-pitch*.5+.046,y+(1+h)*.5,.087,h-1,.108,warm,w*.5*s)
        f.box(x,y+.43,pitch-.22,.646,.187,0xdac6a1,(w*.5+.02)*s,A.dressed)
      }
    }
    const a=f.pt(m+span*.5*s,w*.5),c=f.pt(m+span*.5*s,-w*.5)
    b.wall(a,c,y+1,h-1.092,0x97a4ad,A.reflection)
    if(near)for(const d of [-1,0,1])f.box(m+span*.5*s,y+(h+1)*.5,.092,h-1,.092,warm,w*.232*d)
  }
}
function ropeRail(b,f,l,r,v,y,near,paint){
  const n=round((r-l)/1.842)
  for(const h of [.448,.935])f.line(l,y+h,v,r,y+h,v,.034,paint,5)
  if(near)for(let i=0;i<=n;i++){
    const u=l+(r-l)*i/n
    f.line(u,y,v,u,y+.953,v,.032,paint,4)
    if(i%3===0)f.line(u,y-.31,v,u+.117,y-.969,v+.14,.148,black,7)
  }
}
function mast(b,f,u,y,h,near){
  const [x,z]=f.pt(u)
  b.post(x,y,z,h,.136,0x926a39,8,.059)
  b.post(x,y+h+.053,z,.188,.107,brass,7)
  const l=u<15?1:-1
  f.line(u,y+h*.695,-2.576,u,y+h*.695,2.576,.048,0xc99957,7)
  f.line(u,y+2.331,0,u+l*5.725,y+2.553,0,.053,0x916937,7)
  if(!near)return
  b.post(x,y,z,.489,.194,black,7)
  for(const s of [-1,1]){
    f.line(u,y+h-.019,0,u,y+h*.695,s*2.554,.011,0x5c5952,4)
    for(const d of [-2.129,1.082])f.line(u,y+h*.842,0,u+d,y+.232,s*2.104,.015,0x423e37,4)
  }
}
function moored(b,q,near){
  const large=q.id===720229
  const f=elevation(b,q.ring[large?1:2],q.ring[large?5:7])
  const L=f.w,y=large?-.967:-1.021,w=large?5.39:4.203
  hull(b,q,y,large?navy:black,large?blue:warm)
  stern(b,f,large?6.122:6.443,y,w-.15,large?5.66:6.112,large?2.667:3.231,warm,near)
  const chimneyU=large?6.61:4.11
  f.box(chimneyU,y+3.082,.542,1.659,.74,large?blue:black,-.232)
  f.box(chimneyU,y+3.817,.611,.252,.808,black,-.232)
  if(large){
    // Retired river barge. Blue hatch cover, raised wheelhouse, masts
    // and a long windowed party deck beneath a translucent pitched awning.
    const a=12.19,c=L-9.16,u=(a+c)*.5
    f.box(u,y+.867,c-a,1.741,w,blue,0,A.cast,4.27)
    f.box(u,y+1.746,c-a+.117,.135,w+.132,navy)
    const pitch=(c-a)/10
    for(const s of [-1,1]){
      const v=w*.5*s
      for(let j=0;j<10;j++){
        const d=a+j*pitch
        f.panel(d+.118,y+.695,pitch-.226,.726,0xc5cbbb,v+.015*s,A.reflection)
        if(near)f.panel(d+.153,y+.752,pitch-.304,.565,0x535f64,v+.018*s,A.sash,pane(j))
        f.box(d+.023,y+2.467,.061,1.539,.081,warm,v)
      }
      f.face(f.at(a,y+3.22,v),f.at(c,y+3.22,v),f.at(c,y+3.857,0),f.at(a,y+3.857,0),0xc9d9e3,'glass')
      f.line(a,y+3.22,v,c,y+3.22,v,.044,warm)
      if(near){
        for(let i=0;i<=5;i++){
          const x=a+(c-a)*i/5
          f.line(x,y+3.22,v,x,y+3.857,0,.042,warm)
        }
        for(const x of [a+1.287,c-2.974]){
          const [U,V]=f.pt(x,v*.821)
          b.post(U,y+1.849,V,.51,.167,rust,7,.21)
          lathe(b,U,V,[[y+2.321,.14],[y+2.614,.304],[y+3.117,.067]],0x557136,-1,7)
        }
      }
    }
    f.line(a,y+3.857,0,c,y+3.857,0,.062,warm)
    f.box(22.948,y+.389,6.488,.638,.108,navy,w*.5+.046)
    f.sign(22.948,y+.124,5.963,.517,'BLÅ BÅTEN','#14304c','#fff7cd',w*.5+.112,'bold',42)
    mast(b,f,10.718,y,9.061,near)
    mast(b,f,L-7.628,y,11.541,near)
    sag(b,f.at(10.718,y+8.97),f.at(L-7.628,y+11.478),.619,.012,black)
    f.line(L-7.628,y+11.36,0,L-1.126,y+.12,0,.012,black)
    f.line(10.718,y+8.979,0,1.008,y+.714,0,.016,black)
  }else{
    f.box(17.494,y+1.293,15.646,2.546,w-.159,warm,0,A.cast)
    f.box(17.494,y+2.529,15.983,.19,w+.15,black,0,A.cast)
    for(const s of [-1,1]){
      const v=(w*.5-.061)*s
      f.panel(9.693,y+.708,15.605,1.542,0x313533,v)
      for(let i=0;i<9;i++){
        const u=9.987+i*1.699
        f.panel(u,y+.879,1.404,1.127,0x93acb6,v+.061*s,A.reflection)
        if(near)f.panel(u+.676,y+.883,.068,1.121,warm,v+.086*s)
      }
      if(near)ropeRail(b,f,10.25,24.78,v,y+2.646,near,warm)
    }
    f.sign(17.436,y+.041,3.349,.469,'TINTIN','#efede3','#101718',w*.5+.044,'bold',33)
    const [x,z]=f.pt(9.17)
    b.post(x,y+2.712,z,3.666,.044,warm,6)
    f.line(9.17,y+5.416,-1.416,9.17,y+5.416,1.413,.054,warm)
  }
  for(const s of [-1,1]){
    ropeRail(b,f,2.884,10.99,s*w*.519,y,near,warm)
    ropeRail(b,f,large?L-9.055:L-6.675,L-4.841,s*w*.485,y,near,large?blue:warm)
    if(near)for(let j=0;j<5;j++){
      const u=large?13.521+j*5.307:10.115+j*3.351,v=w*.589*s
      f.line(u,y-.972,v,u+.079,y-.255,v,.182,black,8)
      f.line(u,y-.34,v,u,y+.266,s*w*.5,.018,rust,4)
    }
  }
  if(!near)return
  for(const u of [3.796,L-5.31]){
    const start=f.at(u,y+.632,w*.394),z=start[2]+(u<10?-3.14:3.171),x=-156.4+(z+67.2)*.145
    sag(b,start,[x-.64,.137,z],.314,.034,0x756244)
    b.post(x-.613,.071,z,.114,.169,black,8,.089)
    b.post(x-.613,.179,z,.077,.136,winch,8)
  }
  const u=large?32.441:15.816,mid=f.pt(u)
  const x=-156.4+(mid[1]+67.2)*.145
  const end=(mid[0]-x+.426)*1.018
  for(let i=0;i<6;i++){
    const at=v=>f.at(u+v,y+.286,w*.516),to=v=>f.at(u+v,.187,end)
    const a=(i-3)*.214
    b.face(at(a),at(a+.211),to(a+.211),to(a),i%2?0xa78a67:0x9d8161,A.oak)
  }
  for(const s of [-1,1]){
    const x=u+s*.679
    f.line(x,y+.255,w*.509,x,y+1.29,w*.509,.039,0xbdb9b6)
    f.line(x,.143,end,x,1.174,end,.04,0xbdb9b6)
    f.line(x,y+1.29,w*.509,x,1.174,end,.037,0xbdb9b6)
  }
}

// Malmö Inre. Octagonal iron shaft, two red girdles, lantern glazing,
// gallery and a narrow ladder under the balustrade.
function lighthouse(b,q,near){
  const x=-189.295,z=-405.667,red=0xbe3e32,band=0x8c3328,grey=0x7d7a73,
    a=.084,stone=0xb3a99a,w=0xf5f2e8
  const p=(u,v)=>from(x,z,a,u,v)
  const d=(y,t=0)=>1.796-.0472*y+t
  const paint=[w,red,w,red,w]
  lathe(b,x,z,[[-.215,2.44],[.113,2.447],[.268,2.276],[.533,2.236],[.74,2.061],[.82,1.937]],stone,A.dressed,8,1,a+PI/8)
  const shaft=[.8,3.719,6.712,9.832,12.995,15.353]
  for(let i=0;i<5;i++){
    const u=shaft[i],v=shaft[i+1],col=paint[i]
    lathe(b,x,z,[[u,d(u)],[v,d(v)]],col,A.plaster,8,1,a+PI/8)
    if(near){
      for(const h of [u+.061,(u+v)/2]){
        lathe(b,x,z,[[h,d(h,.016)],[h+.032,d(h,.017)]],tint(col,.694),-1,8,1,a+PI/8)
      }
      for(let j=0;j<8;j++){
        const theta=PI/4*(j+.5)
        const at=h=>p(d(h,.007)*cos(theta),d(h,.007)*sin(theta))
        const [X,Z]=at(u),[U,V]=at(v)
        b.link([X,u,Z],[U,v,V],.025,tint(col,.746),4)
      }
    }
  }
  for(const s of [-1,1]){
    const f=elevation(b,p(-s,0),p(s,0))
    if(s===1){
      f.box(1,1.526,1.23,2.848,.373,w,1.61,A.dressed,2.326)
      f.panel(.516,.393,.968,2.294,0x354037,1.811,A.oak)
      f.panel(.689,1.762,.622,.74,0x202827,1.825,A.reflection)
      f.lip(1,2.761,1.218,.152,.398,winch,1.623,true)
      f.box(1,.231,1.573,.407,1.054,grey,1.793,A.dressed)
    }
    for(const h of [5.389,11.132]){
      const v=d(h)*.934
      f.box(1,h,.659,.905,.223,w,v)
      f.panel(.733,h-.359,.534,.752,0x35404b,v+.135)
      if(near){
        f.panel(.746,h-.012,.512,.051,w,v+.147)
        f.panel(.979,h-.377,.043,.762,w,v+.147)
        f.lip(1,h+.424,.683,.079,.261,band,v)
      }
    }
  }
  lathe(b,x,z,[[15.299,1.128],[15.573,1.504],[15.731,1.913],
    [15.852,1.916],[15.948,1.28]],black,-1,12)
  b.post(x,15.947,z,.447,1.158,black,12)
  b.post(x,16.393,z,1.536,1.128,0x597c83,12,1.128,false)
  for(let i=0;i<12;i++){
    const pos=(t,r,h)=>[x+cos(t*PI/6)*r,h,z+sin(t*PI/6)*r]
    b.link(pos(i,1.802,16.889),pos(i+1,1.802,16.889),.034,black,4)
    if(!near)continue
    for(const y of [16.191,16.519])b.link(pos(i,1.813,y),pos(i+1,1.813,y),.023,black,4)
    b.link(pos(i,1.802,15.823),pos(i,1.802,16.921),.037,black,5)
    b.link(pos(i,1.784,15.71),pos(i,1.006,14.336),.052,winch,4)
    b.face(pos(i,1.133,16.453),pos(i+1,1.133,16.453),pos(i+1,1.133,17.92),pos(i,1.133,17.92),i%4?0xbbd8e8:0xffe6af,A.reflection)
    b.link(pos(i,1.137,16.42),pos(i,1.137,17.936),.047,black,5)
  }
  lathe(b,x,z,[[17.879,1.155],[17.987,1.344],[18.166,1.31],[18.447,.977],[18.853,.164],[19.132,.126],[19.357,.042]],black,-1,12)
  b.post(x,19.238,z,.722,.041,brass,5,.026)
}
export const quayBuildings={720229:moored,77375:moored,559970:lighthouse}


// The dock wall stays in the exact shoreline frame. A small repeated
// vocabulary of rubbing strakes, ladders, mooring hardware and life rings
// helps a player judge the scale on either side of the water.
export function rescue(b,f,u,v,near){
  const [x,z]=f.pt(u,v)
  b.post(x,.014,z,1.936,.045,0x535f5d,7)
  b.post(x,1.906,z,.065,.069,warm,7)
  f.box(u,1.117,.586,.409,.116,0x9a3a22,v)
  f.box(u,1.719,.361,.233,.071,0xf4eee2,v)
  for(const s of [-1,1]){
    if(near){
      f.panel(u-.031,1.642,.066,.148,0xdc4229,v+s*.039)
      f.panel(u-.099,1.689,.199,.051,0xdc4229,v+s*.039)
    }
    const n=near?20:12
    for(let i=0;i<n;i++){
      const p=j=>f.at(u+cos(j*2*PI/n)*.343,1.12+sin(j*2*PI/n)*.343,v+.122*s)
      b.link(p(i),p(i+1),.072,(i+1)%(n/4)<n/10?warm:0xed5527,near?7:4)
    }
  }
  if(near){
    f.box(u,.447,.228,.259,.196,0xba4628,v)
    f.line(u-.387,1.043,v-.118,u-.232,.511,v-.081,.014,warm,4)
  }
}
export function ladders(b,f,u,v){
  for(const s of [-1,1]){
    const x=u+s*.274
    f.line(x,-4.333,v,x,.294,v,.034,0xe2be37,6)
    f.line(x,.294,v,x,.395,v-.142,.034,0xe2be37,6)
    f.line(x,.395,v-.142,x,.302,v-.507,.034,0xe2be37,6)
    f.line(x,.302,v-.507,x,.076,v-.564,.034,0xe2be37,6)
  }
  for(let i=0;i<13;i++)f.line(u-.279,-.19-.304*i,v,u+.279,-.19-.304*i,v,.028,winch,5)
}
export function cleat(b,f,u,v,near=true){
  const [x,z]=f.pt(u,v)
  f.box(u,.124,.694,.169,.418,black,v,A.cast)
  for(const s of [-1,1]){
    const [X,Z]=f.pt(u+s*.167,v)
    b.post(X,.196,Z,.28,.114,black,8,.117)
    if(near)b.post(X,.439,Z,.071,.149,0x484441,9)
  }
}
function dockside(b,q,near){
  const {a,c,section,posts,rings}=q
  const f=elevation(b,a,c),L=f.w
  const n=round(L/2.846)
  b.strip(f.pt(.194,-.381),f.pt(L-.268,-.381),.026,.659,0xbfb8ab,A.dressed,3.717)
  b.strip(f.pt(.161,-3.912),f.pt(L-.172,-3.912),.016,.26,0x847b71,A.cobble,2.117)
  b.strip(f.pt(.161,-4.33),f.pt(L-.165,-4.33),.016,.194,0xe4ddca,A.dressed,2.447)
  for(const i of posts)cleat(b,f,i,-.478,near)
  for(const u of rings)rescue(b,f,u,-1.512,near)
  if(!near)return
  for(let j=0;j<n;j++){
    const u=L*(j+.5)/n
    b.strip(f.pt(u,-.789),f.pt(u,-.075),.027,.023,0x696b65)
    if(j%2===0)f.box(u,-2.16,.228,4.099,.267,0x483e30,.087,A.oak,2.176)
  }
  for(const u of section?[18.436,105.577]:[20.324,81.788,149.239])ladders(b,f,u,.267)
  // Low stone kerb returns and dark strips along the historical berth.
  if(!section)for(const h of [-2.167,-1.037]){
    f.box(L*.5,h,L-.106,.127,.148,0x4c4940,.051,A.oak,3.67)
  }
}
export function hjalmare(data,nav,add,claim){
  const bank=[[-156.4,-67.2],[-179.6,-227.2],[-200.6,-368.2]]
  for(let section=0;section<2;section++){
    const a=bank[section],c=bank[section+1],f=elevation(null,a,c),[x,z]=f.pt(f.w*.5),
      posts=section?[4.395,36.131,57.468,81.646,127.112]:[7.431,47.214,57.441,93.536,118.231,144.1],
      rings=section?[31.471,96.261]:[1.944,65.681,134.31]
    claim({name:'Hjälmarekajen '+section,a,c,x,z,section,posts,rings,l:c[0]-5,r:a[0],t:c[1],d:a[1]},dockside,264,69)
    for(const i of posts)fixture(data,nav,null,...f.pt(i,-.478),f.angle,.73,.468,.553)
    for(const u of rings)fixture(data,nav,null,...f.pt(u,-1.512),f.angle,.814,.356,1.846)
    // The occupied area stays outside the primary cycle and foot lanes.
    const spacing=section?[8.5,23.2,54.1,74.6,108.7,121.2]:[13.4,28.6,52.4,78.6,96.2,113.1,131.4,152.6]
    for(const [j,l] of spacing.entries()){
      const a=f.angle
      add('bench',...f.pt(l,-2.8),a,1.936,.541,.922)
      if(j%2===0){
        add('bench',...f.pt(l+2.661,-2.8),a,1.936,.541,.922)
        add('waste_basket',...f.pt(l-1.719,-2.74),a,.423,.433,.927)
        add('lamp',...f.pt(l+4.378,-2.771),a,.185,.185,4.954)
      }
    }
  }
  add('bench',-194.752,-403.629,3.168,1.988,.516,.935)
  add('bench',-197.238,-403.544,3.168,1.988,.516,.935)
  add('waste_basket',-193.08,-403.151,3.172,.429,.421,.861)
  add('bicycle_parking',-200.445,-399.65,-.157,1.923,1.884,1.151)
  // Rescue post on the seaward side of the inner light.
  const a=[-198.879,-402.46],c=[-184.61,-407.93]
  const f=elevation(null,a,c)
  const [x,z]=f.pt(4.932,-.451)
  if(!nav.test(x,z,1.88,.04,.68)){
    fixture(data,nav,null,x,z,f.angle,.832,.342,1.788)
    claim({x,z,l:x-2,r:x+2,t:z-2,d:z+2,name:'Inre fyren · livboj'},
      (b,q,near)=>rescue(b,elevation(b,a,c),4.932,-.451,near),149,55)
  }
}

