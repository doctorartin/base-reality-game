// Four consecutive properties on Sundspromenaden. Their design differs on
// the sheltered, street and seaward sides. Only use the grid on each wall,
// so towers, rows and stores keep the survey's actual alignment.
import {loops,tint} from '../stockholm/geometry.js'
import {front,pane} from './heritage.js'
import {A} from './materials.js'
import {arcadeDeck} from './arcades.js'
import {lobby,loggia} from './housing.js'
import {frontage,blade} from './retail.js'
import {tables,fixture,blooms,sconce} from './streetcraft.js'
import {nameplate} from './addresses.js'

const {min,max,round}=Math
const plaster=0xfff9ee,concrete=0xf5f2e9,steel=0x949e9e,rail=0x636e72
const cobalt=0x336d9a,oxide=0xb3492b
const accents=[0xc4bba6,0xe68c47,0x457293,0xc55e47,0xedc261,0x668086,0xd38741]
const italia=315434,wingardh=851424,havshuset=984289,sundsblick=299287
const themes={
  [italia]:[5,3.682,plaster,cobalt,0xedd4a1],
  [sundsblick]:[7,3.407,0xf2f1e8,0x938271,0xe1ddce],
  [havshuset]:[0,3.262,0xedece4,steel,0xdee0d8],
  [wingardh]:[0,3.871,plaster,0x526265,0xebebe3]
}
function cutAt(q,i,l,r){
  return q.pass?.cuts[i]?.some(([a,c])=>l<c+.032&&r>a-.032)
}
function beginning(b,q,H,wall,near){
  // The head of the street continues under the apartments. Suppress
  // ground-level bays at the cut, including on the distance mesh.
  const h=q.pass?.height??-.248
  b.extrude(q.ring,h,H-h,wall,A.plaster,4.387,rail,false)
  if(q.pass)arcadeDeck(b,q,near,wall,A.plaster)
  b.surface(q.poly,H,0x596568,A.roof,3.76)
  for(const ring of q.poly)loops(ring,(x,z)=>b.rail(x,z,H+.053,.123,.216,rail))
}
function frame(f,l,y,w,h,style,seed,colour=rail,face=.087){
  f.panel(l-.078,y-.073,w+.151,h+.147,tint(colour,.61),face)
  f.panel(l-.041,y-.045,w+.081,h+.082,colour,face+.012)
  f.panel(l,y,w,h,0xf9f8ef,face+.021,A.curtain,pane(seed,style,4,4))
  const n=1+Math.floor(w/1.48)
  for(let j=1;j<n;j++)f.panel(l+w*j/n-.028,y-.027,.056,h+.066,colour,face+.04)
  if(seed%4===0)f.panel(l,y+h*.731,w,.061,colour,face+.062)
  if(h>1.91)f.panel(l,y+.398,w,.052,colour,face+.056)
  if(style<3)f.lip(l+w*.5,y-.089,w+.192,.086,.14,steel,face-.027,true)
}
function shops(b,f,i,q,height){
  const w=f.w,bar=q.id===italia
  let cut=0
  if(bar&&i===0){
    frontage(f,.247,w-.519,height-.227,'Bar Italia',true,{frame:0x9c4332,bg:'#9c4332',
      entry:.16,stock:'counter',awning:0xb74e31,striped:true,step:3.276,seed:1})
    cut=w
  }
  if(bar&&i===5){
    frontage(f,.347,10.971,height-.235,null,true,{frame:oxide,entry:-1,stock:'counter',step:3.584})
    blade(b,f,1.172,2.964,1.203,.629,'Bar Italia','#9c4332','#faf8ed',true)
    frontage(f,19.877,w-20.12,height-.22,'STOP & STARE',true,{frame:0x2a3739,bg:'#2a3739',
      entry:.353,stock:'fashion',step:3.582})
    cut=11.456
  }
  if(q.id===wingardh&&i===0){
    frontage(f,.251,11.413,height-.132,'LARSSON & LANGE',true,{frame:0x424746,
      entry:.33,bg:'#424746',stock:'office',seed:42})
    cut=11.88
  }
  if(q.id===wingardh&&i===7){
    const c=0x39402e
    frontage(f,.378,w-.795,height-.267,'ESPRESSO HOUSE',true,{frame:c,bg:'#38432c',stock:'counter',
      seed:4,entry:.65,awning:0x46523d,step:3.163})
    blade(b,f,2.181,2.781,2.075,.675,'ESPRESSO HOUSE','#38432c','#fff0e8',true)
    cut=w
  }
  return cut
}
function seafront(b,q,near){
  const id=q.id,erskine=id===italia,wing=id===wingardh,hav=id===havshuset,white=id===sundsblick
  const [sea,ground,wall,trim,awning]=themes[id],H=q.h
  const dh=(H-ground)/(q.floors-1),theme={trim,awning}
  beginning(b,q,H,wall,near)
  loops(q.ring,(a,d,i)=>{
    const f=front(b,q,i),w=f.w
    if(w<1.38)return
    const west=i===sea,corner=erskine&&i===0||wing&&i===7,side=west||corner
    const n=max(1,round(w/(west?erskine?3.29:3.815:3.063))),g=w/n
    if(!near){
      const cut=q.pass?.cuts[i]?q.pass.height:0
      f.panel(.079,cut+.411,w-.159,H-.957-cut,0xe7e6dd,.035,A.room,[0,0,n/4,(H-.916)/9.949])
      if(west||corner){
        for(let k=1;k<q.floors;k++)f.lip(w*.5,ground+(k-1)*dh,w,.171,erskine?.817:1.291,concrete)
        if(erskine)for(let k=0;k<4;k++)f.panel(w*.047+k*.252*w,1.126,1.062,H-1.837,accents[k+1],.859)
      }
      return
    }
    const cut=shops(b,f,i,q,ground)
    if(cut<w&&!q.pass?.cuts[i])f.panel(cut,.043,w-cut,.313,0xa9a397,.076,A.dressed,[0,0,(w-cut)/3.76,.25])
    const doors=q.plates?.[i]?.[2]||[]
    for(let j=0;j<n;j++){
      const u=g*(j+.5)
      const num=doors.find(([p])=>Math.floor(p*n/1000)===j)?.[1]
      if(!cutAt(q,i,j*g,(j+1)*g)&&u-g*.471>cut&&!(erskine&&west&&u>19.47)){
        if(num||!side&&j===n-3&&w>9.267){
          lobby(f,u,.028,min(2.526,g-.201),ground-.24,theme,num,3*i+j)
          if(west)sconce(b,f,u+1.236,2.477,.418,.135)
        }else frame(f,u-g*.325,.635,g*.65,ground-1.112,2,i+j,trim)
      }
      if(west&&j===round(n*.54)&&erskine)f.sign(u,3.018,.419,.27,'39','#e1e2d9','#232828',.364)
    }
    for(let k=1;k<q.floors;k++){
      const y=ground+dh*(k-1),last=k===q.floors-1
      f.lip(w*.5,y-.107,w,.153,white?.31:.183,concrete,.008,true)
      for(let j=0;j<n;j++){
        const key=2*i+6*k+3*j,u=g*(j+.5),c=erskine?accents[(j*2+k+3*i)%accents.length]:trim
        const has=side&&(erskine?(j+2*k)%4===1:wing?j%3===0:!hav||j%3!==2)
        const W=has?g*.832:g*(erskine?.587:.614),h=has?dh-.49:dh-.963
        const l=u-g*.5
        if(erskine){
          if(!side)f.panel(l,y,g,dh-.034,[0xe48e38,0xc25435,0xf1c466][(j+2*i)%3],.019)
          else if(j%3!==1)f.panel(u-W*.5-.144,y+.131,W+.282,h+.398,c,.059,A.cast,[0,0,1.411,1])
        }else if(wing&&west&&j%3===1){
          f.panel(l+.031,y+.083,g-.061,dh-.173,0xb2b1a1,.031,A.oak,[0,0,g/1.931,1])
        }
        frame(f,u-W*.5,y+(has?.091:.521),W,h,(j+2*k)%4,key,c)
        if(has){
          const reach=hav?1.652:wing?1.535:erskine?1.344:1.657
          if(!white)loggia(b,f,u,y+.049,g-.165,reach,key,theme,last)
          if(erskine){
            f.lip(u,y-.077,g-.166,.216,reach,cobalt,.035,true)
            f.panel(l+.113,y+.049,g-.22,.249,c,reach+.031)
          }
          if(wing){
            for(const s of [-1,1])f.box(u+s*(g-.346)*.5,y+dh*.45,.129,dh*.911,1.526,plaster,.826,A.concrete)
            f.lip(u,y+dh-.146,g-.041,.224,1.684,plaster,.021,true)
          }
          if(hav)f.box(l+.169,y+dh*.5,.135,dh,.184,steel,1.482)
        }
        if(!has&&erskine&&key%3===0){
          f.panel(u-.086,y+.233,.17,dh-.416,cobalt,.148)
          f.box(u,y+h+.338,W+.633,.141,.472,c,.294,A.cast)
        }
      }
      if(white&&west)for(let j=0;j<4;j++){
        const width=w*.25,u=width*(j+.5)
        loggia(b,f,u,y+.063,width-.286,1.674,k*3+j,theme,last)
        f.box(u-width*.5+.231,y+dh*.5,.16,dh,1.581,concrete,.837)
      }
      if(hav||white)for(const u of [.131,w-.152])f.box(u,y+dh*.5,.181,dh,.12,rail,.113)
    }
    if(erskine||white)f.lip(w*.5,H-.082,w+.472,.228,1.005,erskine?cobalt:plaster,.014,true)
    if(!side)return
    if(wing&&west){
      for(const u of [6.231,22.335,38.39]){
        f.box(u,H+1.281,9.241,2.541,4.913,0xc5c6bf,-4.619,A.concrete)
        f.panel(u-4.137,H+.049,8.274,2.277,0xe6e1d3,-2.14,A.curtain,[0,0,1,.742])
        f.box(u,H+2.581,9.675,.146,5.219,plaster,-4.49)
      }
    }
    if(q.plates?.[i]?.[0])nameplate(f,{name:q.plates[i][0],u:w-2.161,width:2.17},ground+.339)
  })
}

// The jagged elevations on the park side are projections in the footprint,
// not an overlay of flat window panels. Shallow bays and wide loggias change
// position in the successive concrete frames of the seaward elevation.
const gridBuildings=new Set([252503,844940])
function ankarspelet(b,q,near){
  const high=gridBuildings.has(q.id),H=q.h,dh=H/q.floors
  beginning(b,q,H,concrete,near)
  loops(q.ring,(a,d,i)=>{
    const f=front(b,q,i),w=f.w
    if(w<1.53)return
    const n=max(1,round(w/3.682)),g=w/n
    const sea=(Math.sin(f.angle)<-.78||Math.cos(f.angle)<-.81)
    const door=high?i===10||i===43||w>13:w>4
    if(!near){
      const cut=q.pass?.cuts[i]?q.pass.height:0
      f.panel(.131,cut+.296,w-.262,H-.756-cut,0xb5bfc4,.043,A.room,[0,0,n/4,max(.42,q.floors/3)])
      if(high&&sea)f.lip(w*.5,H-.302,w,.279,.72,plaster)
      return
    }
    const theme={awning:0x949c80,trim:steel}
    for(let k=0;k<q.floors;k++){
      const y=dh*k
      for(let j=0;j<n;j++){
        const key=q.id+3*i+j*13
        const l=j*g,u=l+g*.5
        if(!k&&cutAt(q,i,l,l+g))continue
        if(k===0&&door&&(j===0||j%3===2)){
          lobby(f,u,.076,min(g-.27,2.214),dh-.147,theme,null,key)
          continue
        }
        const recess=k!==0&&(high&&sea&&g>2.91?(k+key)%4!==2:g>2.6&&(k+key)%5===3)
        const W=g-(recess?.567:.898)
        if(W<.871)continue
        f.panel(l+.04,y+.042,g-.088,dh-.093,high?0xacbabc:0xd9d8cd,.02,A.cast,[0,0,.853,1.14])
        frame(f,u-W*.5,y+(recess?.146:.442),W,dh-(recess?.566:.986),(i+j)%4,key,0x596668)
        const d=recess?1.476:.234
        f.lip(u,y+.039,g,.19,d,plaster,.013,true)
        f.lip(u,y+dh-.121,g,.218,d,plaster,.013,true)
        for(const s of [-1,1]){
          const x=u+s*(g-.145)*.5
          f.box(x,y+dh*.5,.144,dh-.177,d,plaster,d*.5+.013,A.concrete)
        }
        if(recess){
          const glass=(key+k)%3!==0
          f.panel(l+.171,y+.146,g-.342,.927,glass?0xb7d2ce:0x9ca5a5,d-.049,glass?'glass':A.cast)
          f.panel(l+.141,y+1.101,g-.289,.047,rail,d)
          if(glass)f.panel(u-.025,y+.161,.05,.972,rail,d)
        }
      }
    }
  })
}
export const havshus={
  315434:seafront,851424:seafront,984289:seafront,299287:seafront,
  252503:ankarspelet,844940:ankarspelet,713882:ankarspelet,
  488875:ankarspelet,824951:ankarspelet,974868:ankarspelet
}

export function harbourCafes(data,nav,add,claim){
  const lot=id=>data.houses.find(q=>q.id===id)
  const bar=lot(italia)
  tables(data,nav,claim,bar,'Bar Italia',cafe=>{
    cafe(0,[3.499,6.11,9.672,13.251,16.199,21.587],[.911,11.39,23.539],
      0xe7d9bb,[19.627,'Bar Italia'],0xab3829,1.964)
    cafe(5,[2.174,4.827,7.743],[.488,9.282],0xf2e5cf,null,0x984737,2.411)
  })
  const south=lot(wingardh)
  tables(data,nav,claim,south,'Sundspromenaden · Espresso House',cafe=>{
    cafe(7,[1.854,5.303,8.243,14.578,19.259,21.934,25.351],[.317,9.811,16.203,27.875],
      0x38442f,[11.731,'ESPRESSO'],0xad9265,2.343)
  })
  for(const [id,i,N] of [[havshuset,0,4],[sundsblick,7,5],[wingardh,0,4]]){
    const q=lot(id),f=front(null,q,i)
    const L=q.id===wingardh?12.96:0
    const n=N+1
    const run=(f.w-L)/n
    const tubs=[]
    for(let j=0;j<n;j++){
      const u=L+.873+j*run
      if(j%2===0)add('bicycle_parking',...f.pt(u+.927,1.66),f.angle-.111,1.63,1.49,1.12)
      else add('bench',...f.pt(u+.921,.979),f.angle,1.96,.572,.908)
      const x=u+3.379
      tubs.push(x)
      fixture(data,nav,q,...f.pt(x,1.528),f.angle,1.125,.599,1.04)
    }
    const host={name:'Förgård · Sundspromenaden',x:q.x,z:q.z,l:q.l,r:q.r,t:q.t,d:q.d,get covered(){return q.covered}}
    claim(host,(b,_,near)=>{
      for(const u of tubs){
        const [x,z]=f.pt(u,1.528)
        if(near)blooms(b,x,z,f.angle,1.14,.017,jasmine(u),0x6a6b60)
        else b.box(x,.45,z,1.129,.83,.597,0x788059,f.angle)
      }
    },102,42)
  }
}
function jasmine(u){return u%5<2?0xa14877:0xdfdbb3}

