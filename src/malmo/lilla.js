// Lilla Torg. The south side is set out by the measured party walls. In
// particular, the covered walk to Hedmanska gården is open through to the
// rear court. Neither a painted opening nor a door into a separate level.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,mansion,pane,awningDoor} from './heritage.js'
import {ridge,lathe,ellipse} from './detail.js'
import {table,blooms,sconce,chalk,kiosk} from './streetcraft.js'

const {cos,sin,PI}=Math
const black=0x291e1a,wood=0x482f22,white=0xeee1c7,red=0x892d23,green=0x355042
const rust=0xd7996c,iron=0x25332f,stone=0xb3a99a

function sash(f,u,y,w,h,t,v,near,frame=white){
  const x=u-w/2
  f.panel(x-.073,y-.08,w+.146,h+.18,black,v)
  f.panel(x,y,w,h,0xf6f1e4,v+.012,A.sash,pane(t,0))
  if(!near)return
  f.panel(x-.038,y-.036,w+.078,.057,frame,v+.031)
  f.panel(x-.038,y+h-.018,w+.078,.057,frame,v+.031)
  for(const a of [x,u,x+w])f.panel(a-.031,y-.014,.062,h+.039,frame,v+.029)
  for(const t of [.33,.67])f.panel(x,y+h*t,w,.033,frame,v+.036)
  f.lip(u,y-.065,w+.221,.073,.147,wood,v)
}
function pitch(b,f,depth,h,rise,count,c,near){
  ridge(b,...f.pt(f.w*.5,-depth*.496),f.w+.344,depth+.673,f.angle,h,rise,c,rust,A.pantile)
  f.box(f.w*.5,h-.092,f.w+.34,.186,.39,black,.225)
  for(let i=0;i<count;i++){
    const u=f.w*(i+.58)/(count+.23),d=-depth*.426
    f.box(u,h+rise-.411,1.013,2.846,.93,0xe39c72,d,A.bond,2.66)
    f.box(u,h+rise+.922,1.207,.235,1.065,0x765040,d)
    f.box(u,h+rise+1.153,.903,.265,.88,0x554841,d)
  }
  if(!near)return
  const n=Math.floor(f.w/6.11)
  for(let i=0;i<n;i++){
    const u=f.w*(i+.55)/(n+.1)
    // The head and cheeks of each dormer stand clear of the tiled slope.
    const d=-depth*.113,y=h+rise*.262
    f.box(u,y+.451,1.211,1.106,1.83,0x604439,d-.911)
    sash(f,u,y+.063,.86,.744,i,d+.01,true)
    ridge(b,...f.pt(u,d-.866),1.432,2.122,f.angle,y+1.01,.421,c,wood)
  }
  for(const u of [.25,f.w-.25]){
    f.line(u,.18,.213,u,h-.23,.297,.06,0x514b44,6)
    for(let i=1.1;i<h;i+=2.74)f.box(u,i,.166,.078,.286,black,.204)
  }
}
export function timber(b,f,w,n,h,mid,near,arch,doors=[],shade=wood){
  const step=w/n
  const rise=h-mid
  f.lip(w*.5,mid+rise*.5,w,rise,.17,0xb06648,.023,true)
  f.panel(0,mid,w,rise,0xf7baa1,.204,A.bond,[0,0,w/3.83,rise/3.83])
  for(const k of [.069,.289,.878,rise-.129])f.lip(w*.5,mid+k,w+.083,.157,.085,shade,.207,true)
  for(let j=0;j<=n;j++){
    const x=j*step
    f.box(x,mid+rise*.5,.165,rise-.065,.094,shade,.238)
    if(near){
      f.line(x,mid-.434,.059,x,mid+.165,.316,.102,black,4)
      f.box(x,mid-.047,.275,.228,.366,shade,.152)
      f.box(x,mid+.072,.24,.135,.086,black,.349)
    }
    const lintel=arch&&x>arch[0]-.05&&x<arch[1]+.05
    if(!lintel)f.box(x,mid*.5,.155,mid,.188,shade,.027)
    if(j===n)continue
    const u=x+step*.5
    for(const dir of [-1,1]){
      f.beam(u+dir*(step*.5-.026),mid+.243,u,mid+.887,.107,shade,.26)
      if(!near)continue
      f.beam(u+dir*(step*.5-.042),h-.178,u+dir*.616,h-.841,.096,shade,.259)
      f.panel(u+dir*.69-.048,mid+.895,.096,rise-1.026,shade,.24)
    }
    sash(f,u,mid+1.083,1.107,rise-1.583,j,.268,near)
    if(arch&&x<arch[1]+.041&&x+step>arch[0]-.049)continue
    f.panel(x,.02,step,.515,stone,.034,A.dressed,[0,0,step/3,.188])
    f.panel(x,mid-.218,step,.21,black,.075)
    if(doors.includes(j)){
      awningDoor(f,u,1.54,0,mid-.595,null,near,0x56372e)
      if(near)sconce(b,f,u+step*.432,2.137)
    }else{
      const H=mid-1.492
      sash(f,u,.868,1.297,H,j+2,.093,near)
      if(near)for(const d of [-1,1]){
        const v=u+.703*d
        f.box(v+.134*d,.859+.5*H,.306,H+.095,.074,green,.116)
        for(const a of [.225,.773])f.panel(v+.14*d-.135,.861+H*a,.274,.069,iron,.158)
      }
      for(const d of [-1,1]){
        f.beam(x+step*.5,.492,u+step*.46*d,.901,.126,shade,.115)
        if(near)f.beam(u+step*.297*d,mid-.427,u+step*.484*d,mid-1.147,.114,shade,.11)
      }
    }
  }
}

function faxe(b,q,near){
  const h=7.79
  mansion(b,q,near,h,0xf6c29e,A.bond,2,[0,1],wood)
  const f=front(b,q,0),e=front(b,q,1)
  pitch(b,f,13.3,h,5.61,3,0xd18d73,near)
  timber(b,f,f.w,11,h,3.88,near,null,[2,7],0x34221c)
  timber(b,e,e.w,5,h,3.88,near,null,[2],0x34221c)
  const w=e.w*.5
  e.face(e.at(-.077,h,.247),e.at(e.w+.077,h,.247),e.at(w,h+5.68,.247),null,0xf3b09a,A.bond,[0,0,4.14,1.748])
  for(const d of [-1,1]){
    e.beam(w+d*(w+.235),h-.081,w,h+5.677,.186,black,.293)
    for(const k of [1,2,3]){
      const x=w+d*k*1.545
      e.panel(x-.082,h,.164,5.47-k*1.181,wood,.278)
    }
    sash(e,w+d*1.51,h+.535,1.089,1.573,d+1,.31,near)
  }
  e.panel(w-.082,h,.164,5.61,wood,.275)
  e.lip(w,h+.112,e.w+.068,.196,.034,black,.251)
  e.lip(w,h+2.372,w*1.166,.152,.036,black,.253)
  sash(e,w,h+2.733,.939,1.181,1,.305,near)
  f.sign(f.w*.249,3.145,3.811,.423,'FAXE-GÅRDEN','#482f22','#f7e5b3',.213)
  f.sign(f.w*.682,3.145,2.272,.421,'LILLA TORG','#482f22','#f7e5b3',.213)
}
function mercer(b,q,near){
  const h=7.226
  const f=front(b,q,0)
  mansion(b,q,near,h,0xe1ad5f,A.plaster,2,[0],white)
  pitch(b,f,12.37,h,4.832,2,0xe5a082,near)
  const n=8
  f.panel(0,0,f.w,.57,0xbab4ac,.03,A.dressed,[0,0,6.1,.177])
  f.lip(f.w*.5,3.707,f.w,.153,.127,white)
  for(let i=0;i<n;i++){
    const u=(i+.5)*f.w/n
    sash(f,u,4.548,1.219,1.812,i,.07,near)
    if(i===2||i===6){
      awningDoor(f,u,1.507,.008,2.58,i===2?'DRUMBAR':'HÖKERIET',near,0x31483b,'#3b372d')
      if(near)sconce(b,f,u-1.02,2.209)
    }else{
      sash(f,u,.681,1.594,1.927,i+3,.074,near,0xe3d6b8)
      if(i<5)f.awning(u,3.113,2.27,1.11,.546,0x22423a)
      else if(near)blooms(b,...f.pt(u,.344),f.angle,1.464,0,0xa54a4c)
    }
  }
}
function design(f,u,y,r,near){
  function disc(rad,v,color){
    for(let i=0;i<18;i++){
      const pt=t=>f.at(u+rad*cos(t),y+rad*sin(t),v)
      f.face(f.at(u,y,v),pt(i*PI/9),pt((i+1)*PI/9),null,color)
    }
  }
  disc(r,.387,0x263e2b)
  disc(r-.042,.402,0x6d9940)
  if(near){
    for(const [i,t] of ['FORM','DESIGN','CENTER'].entries())f.sign(u,y+.053-i*.117,.432,.111,t,'#6d9940','#ffffff',.409,'bold',19)
  }
}
function hedman(b,q,near){
  const h=7.398,f=front(b,q,0),mid=3.782
  mansion(b,q,near,h,0xf5bd96,A.bond,2,[0],wood)
  pitch(b,f,10.497,h,4.608,3,0xbd856d,near)
  const [l,r]=q.pass.cuts[0][0],u=(l+r)*.5
  timber(b,f,f.w,11,h,mid,near,[l,r],[1,8],0x592c20)
  for(const [x,w] of [[(f.w*3/11+l)/2,l-f.w*3/11],[(r+f.w*6/11)/2,f.w*6/11-r]]){
    f.panel(x-w*.5,.014,w,mid,red,.084,A.plaster,[0,0,w/3,1])
    sash(f,x,.836,w*.552,1.704,1,.153,near)
  }
  for(const [x,d] of [[l,-1],[r,1]]){
    f.box(x+d*.143,1.661,.331,3.291,.383,red,.093)
    f.box(x+d*.143,.223,.401,.448,.464,stone,.102)
    f.box(x+d*.143,2.553,.432,.171,.437,red,.091)
    design(f,x+d*.696,2.531,.377,near)
    if(near)sconce(b,f,x+d*1.615,2.634)
  }
  f.voussoirs(u,2.501,(r-l)*.5+.044,.513,.259,red,.221,17)
  f.box(u,3.414,4.46,.563,.186,red,.187)
  f.lip(u,3.679,4.553,.069,.311,0x502e23)
  f.sign(u,3.242,4.173,.346,'HEDMANSKA GÅRDEN   N:o 9','#792c20','#fee8b4',.292,'bold',35)
  f.sign(3.441,3.067,2.765,.364,'TOFFELMAKAREN','#3a2a23','#ffe6ab',.207)
  f.sign(19.709,3.067,2.134,.364,'GUSTUS','#3e2d21','#f3d9a3',.208)
  if(near)for(const x of [6.991,13.964])blooms(b,...f.pt(x,.47),f.angle,1.34,.04)
}

export const littleHouses={977276:faxe,313273:mercer,592752:hedman}

// Restaurant terraces run along the walls. The little gaps in the setting-out
// are public aisles, with longer open lines across the middle of the square.
const terraceRows=[
  [-29.786,397.41,.379,5,0xf2e5ce,0x832e2a],
  [-11.256,390.024,.379,4,0xe9d2a4,0x774231],
  [-30.575,405.6,-1.23,4,0xe5d6b3,0x85352b],
  [-23.964,425.8,-1.231,3,0xe8c573,0x5e3b2b],
  [13.066,420.26,1.642,4,0xdfd2b9,0x63282a],
  [11.796,404.37,1.664,3,0xffefd9,0x615347]
]
const planters=[
  [-25.44,396.8,.384],[-12.078,392.241,.38],[-29.16,400.75,-1.203],
  [-24.65,416.25,-1.231],[-21.967,422.489,-1.232],[-16.72,436.44,-1.229],
  [10.175,419.001,1.62],[9.245,404.048,1.65],[-9.523,438.665,.079]
]
const boards=[[-14.982,397.008,.27,'DAGENS'],[-25.93,414.41,1.067,'MENY'],
  [8.994,417.3,-1.12,'LA GRAPPA'],[-5.31,445.434,2.78,'DRUMBAR']]
const phone=[7.09,393.18,.43]
const well=[-5.39,433.679]
function furnishings(place){
  for(const [e,s,a,n,color,cushion] of terraceRows){
    for(let i=0;i<n;i++)place('table',...from(e,s,a,i*3.743,0),a+(i%2?.09:0),2.264,1.024,.939,color,cushion)
    const length=(n-1)*3.743+2.663
    const u=(n-1)*3.743*.5
    place('rail',...from(e,s,a,u,1.496),a,length,.065,1.031)
    place('planter',...from(e,s,a,-1.683,-.219),a+PI*.5,1.796,.53,.715)
  }
  for(const [x,z,a] of planters)place('planter',x,z,a,1.626,.532,.756)
  for(const [x,z,a,name] of boards)place('menu',x,z,a,.678,.536,1.129,name)
  place('kiosk',...phone,1.178,1.183,2.948)
  place('fountain',...well,0,1.886,1.89,.622)
}
function pump(b,near){
  const [x,z]=well
  lathe(b,x,z,[[.017,1.145],[.136,1.08],[.217,.971],[.56,.964],[.634,1.017],
    [.692,1.01],[.706,.84],[.626,.797],[.488,.776]],0xc3bcb0,A.dressed,20)
  ellipse(b,x,.541,z,.81,.81,0,0x5d8288,A.reflection)
  lathe(b,x,z,[[.513,.184],[.638,.211],[.767,.126],[1.452,.102],[1.54,.135],[1.667,.055]],0x625844,-1,9)
  if(!near)return
  b.link([x,1.318,z],[x+.457,1.292,z],.05,0x6f775d,7)
  b.link([x+.456,1.302,z],[x+.486,1.204,z],.055,0x877858,7)
  b.link([x,1.447,z],[x-.446,1.864,z],.029,iron,6)
  b.link([x-.423,1.85,z],[x-.705,1.793,z],.044,iron,7)
  for(let i=0;i<5;i++){
    const p=t=>[x+.486+t*.094,1.207-t*t*.682,z]
    b.link(p(i*.2),p((i+1)*.2),.016,0xb6d5e0,4)
  }
  b.post(x+.546,.543,z,.011,.078,0xacc2c1,9)
}
export function courtyard(b,q,near){
  const paving=[[-23.2,446.6],[15.8,441.6],[12.1,402.1],[9.7,376.9],[-39.1,396.6]]
  b.surface([paving],.018,0xf9f3eb,A.cobble,2.55)
  furnishings((kind,x,z,a,w,d,h,shade,pad)=>{
    if(kind==='kiosk')kiosk(b,x,z,a,near)
    if(kind==='fountain')pump(b,near)
    if(kind==='table')table(b,x,z,a,shade,near,pad)
    if(kind==='planter'){
      if(near)blooms(b,x,z,a,w,.023,0xb35595,0x423e38)
      else b.box(x,.381,z,w,.73,d,green,a)
    }
    if(kind==='menu'&&near)chalk(b,x,z,a,shade)
    if(kind==='rail'){
      const L=from(x,z,a,-w/2),R=from(x,z,a,w/2)
      b.rail(L,R,.953,.064,.067,iron)
      b.rail(L,R,.113,.09,.062,iron)
      const n=Math.ceil(w/(near?.353:1.55))
      for(let j=0;j<=n;j++){
        const [u,v]=from(x,z,a,(j/n-.5)*w)
        b.box(u,.521,v,j%5?.033:.076,.926,.044,iron,a)
      }
    }
  })
}
export function littleObjects(nav,add){
  furnishings((kind,x,z,a,w,d,h)=>nav.block(x,z,w,d,a,h))
  for(const [x,z] of [[-19.221,442.059],[-32.812,398.113],[3.58,392.708],[13.247,428.462]])
    add('lamp',x,z,0,.2,.2,4.563,{old:true})
  add('bicycle_parking',-4.239,379.975,1.65,1.75,1.68,1.12)
  add('bench',-10.157,436.546,.476,1.89,.535,.97)
}

