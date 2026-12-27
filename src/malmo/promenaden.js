// The southern edge of Gamla staden. The mid-century Danzig blocks
// follow the diagonal bank. The much longer, flatter Stralsund wings
// return around two real courtyards on Grönegatan and Stora Kvarngatan.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,mansion,pane} from './heritage.js'
import {lobby} from './housing.js'
import {roof} from './facades.js'
import {nameplate} from './addresses.js'
import {sconce} from './streetcraft.js'

const {min,max,round}=Math
const paint=0xece7db,iron=0x323838,stone=0xb9ac9f,roofIron=0x535055
const details={
  // wall colour, texture, aprons, street-facing bays, entrance numbers
  515373:[0xffefd7,A.plaster,0x829e9d,[2,3],['7A','7B']],
  695214:[0xffe6ab,A.lintel,0xede6d8,[2],['5A','5B']],
  847951:[0xfff8ea,A.plaster,0xc0c0b9,[2],['3']],
  42930:[0xffe5ad,A.lintel,0xf5ebd7,[1,4],[]],
  856662:[0xffe8ba,A.lintel,0x5b7972,[0,1,3,12,14,17],[]],
  900768:[0xbfb1a5,A.bond,paint,[0,2,3,4,5,6,9,11],[]],
  586387:[0xffefbf,A.lintel,0xdce1df,[5,6,8],[]],
  725381:[0xffe1ad,A.lintel,0x6a8279,[4,6,8],[]]
}

function balcony(b,f,u,y,w,c,n,near,deep){
  const v=deep?1.451:1.168
  const side=w*.5,bar=tint(c,.871)
  const l=u-side,r=u+side
  if(!near){
    f.panel(l,y-.1,w,1.076,c,v)
    for(const t of [l,r])b.wall(f.pt(t,.026),f.pt(t,v),y-.098,1.072,bar)
    return
  }
  f.lip(u,y-.116,w,.186,v,stone,.022,true)
  b.balcony?.(f,u,y-.116+.186/2,w,v,y+.99+.036)
  f.panel(l,y+.027,w,.845,c,v,A.cast,[0,0,w/2.5,.801])
  for(const a of [l,r]){
    b.wall(f.pt(a,.044),f.pt(a,v),y+.034,.841,bar,A.cast)
    f.line(a,y+.993,.044,a,y+.993,v,.036,iron,4)
  }
  f.line(l,y+.99,v,r,y+.99,v,.036,iron,4)
  for(const t of [l,u,r])f.panel(t-.033,y,.063,1.012,bar,v+.01)
  if(n%7===1){
    f.box(u+.412,y+1,.987,.172,.181,0xb05a39,v+.141)
    for(let i=0;i<5;i++){
      const p=u+.023+.191*i
      f.panel(p-.091,y+1.077,.187,.134+.037*(i%3),i%2?0x536e3c:0x68844b,v+.19)
      f.panel(p-.035,y+1.181,.069,.086,i%2?0xd9643f:0xdf9388,v+.225)
    }
  }
}

function apartments(b,q,near){
  const [col,tile,apron,faces,numbers]=details[q.id],wide=q.id===900768
  const H=q.h
  mansion(b,q,near,H,col,tile,q.floors,faces,stone,wide?4.12:3.446)
  roof(b,q,{cover:wide?roofIron:0xe9a57c,roofTile:wide?A.roof:A.pantile},near)
  const y0=.868,d=(H-y0-.172)/q.floors
  for(const i of faces){
    const f=front(b,q,i),w=f.w,n=max(2,round(w/(wide?3.965:3.313))),gap=w/n
    const frontDoor=i===2||q.id===42930&&i===4
    const stairCount=frontDoor&&numbers.length?numbers.length:max(1,round(n/7))
    const entry=Array.from({length:stairCount},(_,k)=>Math.floor(n*(k+.5)/stairCount))
    f.panel(0,-.076,w,.932,0x9b958c,.027,A.dressed,[0,0,w/2.98,.319])
    f.lip(w*.5,.828,w,.09,.092,stone)
    f.lip(w*.5,H-.279,w,.176,.19,wide?iron:stone)
    f.lip(w*.5,H-.076,w,.166,.302,roofIron,.013,true)
    for(let k=0;k<n;k++){
      const u=(k+.5)*gap,left=u-gap*.5,seed=q.id+i*5+k
      const stair=entry.indexOf(k)
      const black=wide&&stair!==-1
      const extension=stair===-1&&n>=4&&((k+1)%3===0||k===0&&n>6)
      const W=min(gap-.49,(stair===-1?(wide?2.36:2.08):1.338))
      if(black)f.panel(left+.331,.062,gap-.662,H-.439,0x554039,.054,A.cast,[0,0,1,H/4])
      for(let j=0;j<q.floors;j++){
        const s=seed+j,base=y0+j*d
        if(!j&&stair!==-1){
          const c=wide?0x605850:tint(col,.788)
          const aw=min(gap-.111,3.126)
          f.panel(u-aw*.5,0,aw,2.964,c,.037,A.dressed,[0,0,1,1.21])
          if(near){
            lobby(f,u,.029,min(gap-.57,2.189),2.921,{trim:stone},frontDoor?numbers[stair]:null,seed,true)
            sconce(b,f,u+min(1.283,gap*.429),2.17,.169,.147)
            f.lip(u,2.992,aw+.12,.102,.828,iron,.049,true)
          }else f.panel(u-1,.026,2,2.588,iron,.084)
          continue
        }
        const deck=j>=1&&extension
        const h=deck?2.258:stair===-1?1.598:1.256
        const y=base+(deck?.025:stair!==-1?-.61:.69)
        const L=u-W*.5
        if(near)f.panel(L-.069,y-.065,W+.138,h+.112,0x53453a,.083)
        f.panel(L,y,W,h,0xf7f4eb,.097,A.sash,pane(k,j))
        if(near){
          f.lip(u,y-.081,W+.219,.065,.187,stone,.048,true)
          const c=wide&&stair!==-1?0x847565:paint
          for(const d of [L-.011,L+W*.642,L+W-.042])f.panel(d,y,.046,h,c,.119)
          f.panel(L,y+h-.064,W,.066,c,.121)
          if(!j&&stair<0&&s%2===1){
            f.panel(u-.612,.241,1.227,.312,0x4c4946,.067)
            for(let d=-2;d<=2;d++)f.panel(u-.606,.373+d*.056,1.216,.025,0x97918a,.089)
          }
          if(!deck&&!black&&s%13===0&&j>=1)f.awning(u,y+h+.072,W+.27,.684,.493,0x6a8679)
        }
        if(deck)balcony(b,f,u,y-.02,min(gap-.071,wide?3.494:2.916),apron,s,near,wide)
      }
    }
    const label=q.plates?.[i]
    if(near&&label?.[0]&&w>4.1){
      nameplate(f,{name:label[0],block:label[3]==='Danzer'?'Danzig':label[3],u:label[1]?w-1.727:1.727,width:2.729},3.162)
    }
    if(!near)continue
    for(const u of [.276,w-.243]){
      b.post(...f.at(u,.094,.184),H-.16,.068,roofIron,6)
      for(let j=0;j<q.floors;j++)f.box(u,1.764+d*j,.181,.044,.177,iron,.184)
    }
  }
}

export const canalRows=Object.fromEntries(Object.keys(details).map(id=>[id,apartments]))
// OSM 680768438, the strip of public parking between street and trees.
// The transverse bay divisions are inferred between the mapped trunks.
// Vehicles remain the normal enterable, drivable game cars.
export function layby(b,q,near){
  const a=.566,p=(u,v)=>from(757.1,490,a,u,v)
  const [x,z]=p(100.46,2.565)
  b.flat(x,.017,z,199.782,5.117,a,0xd1cdc6,A.road,[0,0,40,1.21])
  if(!near)return
  const strips=[[.636,37.42],[42.254,52.679],[55.2,61.927],[61.927,69.976],
    [69.976,78.66],[78.66,86.84],[86.84,94.81],[94.81,103.1],
    [103.1,111.766],[111.766,120.13],[120.13,127.916],[127.916,136.101],
    [136.101,144.655],[144.655,153.113],[153.113,161.038],[161.038,169.145],
    [169.145,177.834],[177.834,185.774],[185.774,194.07]]
  for(const [left,right] of strips){
    const n=round((right-left-.716)/2.51)
    for(let j=0;j<=n;j++){
      const u=left+.392+(right-left-.784)*j/n
      b.strip(p(u,.089),p(u,5.06),.035,.092,0xc7c8be)
    }
  }
}
