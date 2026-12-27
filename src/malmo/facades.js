import {hipFaces} from '../rooms/envelope.js'
import {panePrints} from '../creator/window-rows.js'
export {hipFaces}
import {A} from './materials.js'
import {seaside,seaFloor,officeFloor,serviceDoor} from './housing.js'
import {displayTile,displayCrop} from './showcase.js'
import {planSigns,nameplate,streetDoor} from './addresses.js'
import {arcadeDeck,arcadeFace} from './arcades.js'
import {elevation} from './detail.js'
import {length,loops,tint} from '../stockholm/geometry.js'
import {inside} from '../stockholm/streets.js'
import {random} from '../stockholm/surfaces.js'
const {cos,sin,PI,floor,ceil,round,min,max,hypot}=Math
const STONE=0,MASONRY=1,RENDER=2,LOW=3,WORKS=4,OFFICE=5,PORT=6,FUNKIS=7,
  BO01=8,PARKING=9,CIVIC=10,TIMBER=11,QUAY_FLATS=12,COURT=13,BO_HOUSE=14
const white=0xffffff,iron=0x323d40
const plaster=[0xe9d2a3,0xf2deb7,0xfbeace,0xedded2,0xdfb2a1,0xd5977a,0xe9c786,0xdfd7bf,0xe3dec7]
const rich=[0x963c2d,0xaa5435,0xb66040,0xb53e2b,0x8c4533,0xb1704f,0x923926]
const port=[0xf2e5cf,0xcdcac2,0xe5e6da,0xcbc7b9,0x788791,0x626968,0x8e7168]
const timber=[0x894435,0xb66444,0x886551,0xeac88b,0xe7d5ad]
const base=[0x89776a,0x625e55,0x998e7c,0x514b45,0x80766b,0x9b9e8e]
const windowTones=[0xe9e0ca,0x453c32,0xc0c4b8,0x606766,0xebebe3,0x4a4b41,0x823f35]
const shutters=[0x22584c,0x455448,0x194439,0x793f36,0x232e36,0x4e5e5c,0x8c362a]
const brand=['#154438','#251d19','#263441','#14252d','#71352c','#323634','#743831','#442634']
function traits(q){
  const rnd=random(q.id||1),pick=arr=>arr[floor(rnd()*arr.length)]
  const {style:k,rise}=q
  const soft=[STONE,RENDER,LOW,TIMBER].includes(k),modern=k===PORT||k===OFFICE
  const industrial=k===WORKS||k===PARKING
  const rawBrick=k===CIVIC||k===MASONRY||k===WORKS&&rnd()<.7
  const brick=rawBrick&&rnd()<.72
  const cladding=modern&&rnd()<.26
  const rock=pick(base),stucco=pick(plaster)
  const wall=rawBrick?brick?0xf9e4ca:pick(rich):k===LOW&&rnd()<.41?pick(timber):
    k===TIMBER?pick(plaster):soft?stucco:pick(port)
  const tile=rawBrick?brick?A.bond:A.lintel:cladding?A.cast:soft?A.plaster:A.concrete
  const trim=k===PORT?0x8b9697:rawBrick?pick([0xd6c6ab,0xcba376,0x8a4939,0xbb9669]):pick([0xede8d3,0xe4ddca,0xd3c7ac])
  const shell=pick(windowTones),awning=pick(shutters)
  const terracotta=rise>0&&(k===TIMBER||k===LOW||k===MASONRY||rnd()<.44)
  const cover=terracotta?0xf1dfc7:pick([0x606360,0x676460,0x3f4546,0x676560,0x526862])
  const roofTile=terracotta?A.pantile:A.roof
  const motif=q.id%5
  const columns=modern?(motif%4===0?1.619:2.842):industrial?3.9:k===LOW||k===TIMBER?2.54:2.87
  const stone=soft||rawBrick
  const balconies=(k===FUNKIS||k===RENDER&&q.floors>=4)&&q.id%5!==0
  const t={soft,modern,industrial,wall,tile,trim,rock,shell,awning,cover,roofTile,columns,stone,balconies,motif}
  if(k===BO01||k===QUAY_FLATS||k===BO_HOUSE)seaside(q,t,k===BO_HOUSE,k===BO01)
  if(k===COURT){
    t.tile=q.id%3===0?A.lintel:A.cast
    t.wall=[0xa7a594,0x899592,0xa69b8a,0x917563][q.id%4]
    t.columns=3.6
  }
  if(modern&&motif===1){
    t.tile=A.lintel
    t.wall=[0xd1bb94,0xaca89e,0x995f4d][q.id%3]
  }
  return t
}
const atlasSlice=(i,j,cols,rows,margin=.02)=>[
  ((i%cols)+margin)/cols,((j%rows)+margin)/rows,
  ((i%cols)+1-margin)/cols,((j%rows)+1-margin)/rows]

export function roof(b,q,t,detail){
  const {h:top,rise,poly,hip}=q
  if(!rise||!hip.length){
    b.surface(poly,top,t.cover,t.roofTile,5.2)
    if(detail&&q.floors>=3){
      // Low plant rooms and vents only on an occupied part of the footprint.
      for(let j=0;j<min(3,q.front.length);j++){
        const x=q.x+j*3.1,z=q.z-j*2.7
        if(!inside(q.ring,x,z)||poly.slice(1).some(r=>inside(r,x,z)))continue
        b.box(x,top+.51,z,2.4,1.02,1.85,0xa19d8b,0,A.cast)
        b.box(x,top+1.06,z,2.57,.14,2.03,0x656663)
      }
    }
    return
  }
  if(!q.faces)q.faces=hipFaces(poly,hip,top,rise)
  for(const [a,d,c] of q.faces){
    const l=hypot(a[0]-d[0],a[2]-d[2])
    b.face(c,d,a,null,t.cover,t.roofTile,[0,0,min(10,max(.2,l/4.5)),max(.57,rise/3.2)],.92)
  }
  for(const ring of hip)b.surface(ring,top+rise,t.cover,t.roofTile,4.5)
}

function balcony(b,w,x,y,width,port){
  const d=port?1.27:.95
  w.box(x,y-.07,width,.15,d,0xc0bcae,d*.5,A.concrete,2,true)
  b.balcony?.(w,x,y-.07+.15/2,width,d,y+.92+.054/2)
  const bar=port?0x5c6664:0x303d3b
  w.box(x,y+.92,width,.054,.084,bar,d)
  const count=port?4:9
  for(let i=0;i<=count;i++)w.panel(x-width*.5+width*i/count-.016,y,.036,.93,bar,d+.015)
  for(const s of [-1,1]){
    const u=x+width*.5*s
    w.box(u,y+.92,.045,.054,d,bar,d*.5)
    w.box(u,y+.42,.052,.87,.054,bar,d)
  }
  if(port)w.panel(x-width*.5,y+.042,width,.79,0x819797,d-.018,A.curtain,[0,0,.49,.21])
  else{
    w.panel(x-width*.5,y+.072,width,.043,bar,d)
    w.panel(x-width*.5,y+.78,width,.025,bar,d)
  }
}

function display(q,t,w,center,bottom,width,ht,name,cafe,index){
  const x=center-width*.5+.09,L=width-.18
  if(L<1.6)return
  const cap=bottom+ht-.8
  const wood=cafe?t.awning:pickShop(name)
  const h=cap-bottom-.24
  w.panel(x,bottom,L,ht,wood,.058)
  const door=min(1.13,L*.35),doorX=x+(index%2?L-door-.12:.12),front=index%2?x+.09:doorX+door+.12
  const shopWidth=L-door-.35,count=max(1,round(shopWidth/2.5))
  for(let i=0;i<count;i++){
    const u=front+i*(shopWidth/count)
    const seed=(q.id%4001)*3+index*17
    const tile=displayTile(name,cafe,seed+floor(i*.5))
    w.panel(u,bottom+.21,shopWidth/count-.072,h-.06,white,.087,tile,displayCrop(i,count,seed))
    w.panel(u-.032,bottom+.14,.046,h+.08,0xb1a78f,.102)
  }
  w.door(doorX+.5*door,bottom,door,h,.182)
  w.box(doorX+.5*door,bottom+h*.5+.05,door,.97*h,.114,0x332a20,.11)
  w.panel(doorX+.08,bottom+.26,door-.16,h-.29,0xbfb9b6,.181,displayTile(name,cafe,q.id+index+1),[.25,.04,.74,.96])
  w.box(doorX+door-.151,bottom+1,.036,.485,.052,0xe8c083,.23)
  if(name)w.sign(center,cap+.044,min(L-.16,max(2.16,name.length*.35+.5)),.53,
    name,'#222c2a','#fffae5',.19,'bold',20)
  if(cafe||q.id%3===1){
    const canopy=min(.98,L*.36)
    w.awning(center,cap-.083,L-.06,canopy,.4,t.awning,q.id%4===0)
  }
  if(L>3)w.lip(center,bottom+.115,L,.19,.175,wood)
}
function pickShop(name){
  return [0x243330,0x323131,0x51382b,0x3f494a,0x655643][(name?.length||0)%5]
}
// Only mapped retail frontages receive stock and an awning. A building
// name (police station, church, school, etc.) is not a shop. Nor should
// one café turn a complete perimeter block into a shop window.
function returns(q,t,f,left,d,h,seed){
  if(d<2.5)return
  const n=max(1,round(d/t.columns)),step=d/n
  const office=t.modern||t.industrial||q.style===FUNKIS
  const doorway=n>=4?seed%n:-1
  for(let i=0;i<n;i++){
    const u=left+(i+.5)*step
    if(i===doorway){
      streetDoor(f,u,.04,min(step*.62,1.54),min(2.84,h*.816),t,null,false,q.id+i)
    }else if(office){
      f.panel(u-step*.394,.663,step*.788,h-.986,0xafb6b5,.082,A.curtain,atlasSlice(i,0,4,4))
      f.lip(u,.658,step*.802,.087,.148,t.trim)
    }else window(f,u,.702,min(step*.546,1.64),min(h*.603,h-1.024),t.shell,t.trim,A.sash,
      atlasSlice(i+seed,0,4,3),false,true)
  }
}
function storefronts(b,q,t,w,edge,storeH){
  const labels=q.shops.filter(([j])=>j===edge).map(([j,u,...more])=>[j,100-u,...more]).sort((a,b)=>a[1]-b[1])
  if(!labels.length)return false
  let left=0
  for(let n=0;n<labels.length;n++){
    const [,pos,name,cafe]=labels[n]
    const right=n+1===labels.length?w.w:w.w*(labels[n+1][1]+pos)/200
    const l=max(left,pos*w.w*.01-7),r=min(right,max(l+3,pos*w.w*.01+7))
    returns(q,t,w,left,l-left,storeH,q.id+n)
    returns(q,t,w,r,right-r,storeH,q.id+n+1)
    display(q,t,w,(l+r)*.5,.04,r-l,storeH,name,cafe,n)
    left=right
  }
  return true
}

function window(w,u,y,l,h,shell,trim,tile,uv,arched,accent,rise){
  const left=u-l*.5
  w.panel(left-.095,y-.069,l+.19,h+.17,0x3b342e,.046)
  w.panel(left,y,l,h,white,.061,tile,uv,.83)
  // Inner and outer edges are at different depths. At grazing incidence
  // the jamb and projecting sill stay visible against a darker return.
  for(const side of [-1,1]){
    const x=u+side*(l*.5+.038)
    w.panel(x-.038,y,.076,h,shell,.078)
  }
  w.lip(u,y-.065,l+.31,.114,.166,trim,.04)
  if(arched){
    w.voussoirs(u,y+h-(rise??l*.42),l*.5+.02,rise?rise+.01*l:l*.43,.142,trim,.13,7)
  }else if(accent){
    w.lip(u,y+h+.09,l+.29,.115,.13,trim,.045,true)
    for(const side of [-1,1])w.panel(u+side*(l*.5+.12)-.057,y,.113,h+.095,trim,.067)
  }else w.panel(left-.04,y+h,l+.08,.06,shell,.075)
}

// Overrides share the ordinary Malmö joinery, balcony and contact atlas.
// The opaque substrate belongs to the calling wall. A solid row adds no
// geometry over it, including on an otherwise glazed elevation.
export function paintWindowRow(b,w,q,row,k){
  if(!row.panes.length)return
  const t=q.appearance,low=q.h*k/q.floors
  const tile=row.pattern==='glass'?A.curtain:A[row.pattern]
  const [cols,rows,margin,top,height,spring]=panePrints[tile]
  const v=(k+q.id)%rows+1-top
  for(const [j,p] of row.panes.entries()){
    const x=(j+q.id)%cols
    const uv=[(x+margin)/cols,(v-height)/rows,(x+1-margin)/cols,v/rows]
    const rise=spring&&(spring-top)*p.h/height
    window(w,p.u,low+p.sill,p.w,p.h,t.shell,t.trim,tile,uv,tile===A.arch,false,rise)
    if(p.balcony)balconyAtRow(b,w,p.u,low,min(w.w/row.panes.length-.2,p.w+.54),false)
  }
}

// Keep each untouched section of a repeated wall as one quad. A single
// override in a high-rise should add at most two cuts to its substrate.
export function wallBands(rows,start,end,paint){
  for(let k=start;k<end;){
    let next=k+1
    while(next<end&&!!rows[next]===!!rows[k])next++
    paint(k,next,!!rows[k])
    k=next
  }
}

function face(b,q,t,i,detail){
  const a=q.ring[i],c=q.ring[(i+1)%q.ring.length]
  const cut=q.pass?.cuts[i]
  if(cut)arcadeFace(b,q,i,detail,t.trim)
  const w=elevation(b,c,a),d=w.w,k=q.style,F=cut?max(1,q.floors-1):q.floors
  const front=q.front.includes(i),open=q.open.includes(i)
  const ground=cut?q.pass.height:q.base,H=q.h-ground
  if(d<.04||H<.14)return
  const cols=max(1,round(d/t.columns))
  const bays=d/cols
  const isShop=front&&ground<.3&&d>3.5&&q.shops.some(s=>s[0]===i)
  const rows=q.windows?.[i]
  const shopH=rows?H/F:min(H,isShop?min(4.44,H/max(1,F)*1.24):min(4.46,H/F*1.14))
  if(!detail||!front||d<2.8||F>24){
    const naked=!open||d<1.74||H<2.3||k===COURT
    const tile=naked?t.tile:t.modern?A.tower:t.industrial||k===FUNKIS?A.office:A.stucco
    const UV=naked?[0,0,d/3.4,H/3.4]:[0,0,cols/(tile===A.stucco?4:tile===A.tower?8:6),F/(tile===A.stucco?3:4)]
    if(rows){
      wallBands(rows,0,F,(k,next,custom)=>{
        const ht=(next-k)*shopH
        if(custom){
          w.panel(0,k*shopH,d,ht,t.wall,0,t.tile,[0,0,d/3.18,ht/3.18],.72)
          for(let j=k;j<next;j++)paintWindowRow(b,w,q,rows[j],j)
        }else w.panel(0,k*shopH,d,ht,t.wall,0,tile,[0,k*UV[3]/F,UV[2],next*UV[3]/F],.7)
      })
    }else w.panel(0,ground,d,H,t.wall,0,tile,UV,.7)
    const reveal=q.upper[i]
    if(naked&&reveal){
      const step=H/F
      const lo=Math.max(ground,reveal)
      const glazed=t.modern||t.industrial||k===FUNKIS
      const unit=glazed?6:4,rows=glazed?4:3
      if(q.h-lo>1.47)w.panel(0,lo,d,q.h-lo,t.wall,.011,glazed?A.office:A.stucco,
        [0,0,Math.max(1,cols)/unit,Math.max(1,Math.round((q.h-lo)/step))/rows],.81)
      w.lip(d/2,q.h-.126,d,.18,.184,t.trim,.015)
    }
    if(isShop)w.panel(.06,ground,d-.12,shopH-.12,white,.024,A.shop,[0,0,max(1,round(d/3.1))*.25,1])
    if(!naked&&d>4)w.panel(0,q.h-.28,d,.25,t.trim,.056)
    return
  }
  const top=min(q.h,ground+shopH),step=F<=1?0:(H-shopH)/(F-1)
  w.panel(0,ground,d,H,t.wall,0,t.tile,[0,0,d/3.18,H/3.18],.72)
  if(!t.modern&&!t.residential)w.panel(0,ground,d,.43,t.rock,.051,A.dressed,[0,0,d/4,.22])
  if(t.soft||k===MASONRY){
    const size=k===STONE?.42:.23
    w.panel(.008,ground,size,H,t.trim,.015,A.dressed,[0,0,.21,H/3.1],.72)
    w.panel(d-size,ground,size,H,t.trim,.016,A.dressed,[0,0,.21,H/3.1],.72)
  }
  const shop=!!isShop&&storefronts(b,q,t,w,i,shopH)
  if(F>1&&t.stone)w.lip(d/2,top-.12,d,.19,.166,t.trim,.03,true)
  const door=floor((q.id+i)%cols)
  const enamel=q.enamel?.[i]
  if(enamel?.sign&&H>3.64)nameplate(w,enamel.sign,min(q.h-.85,top+.036))
  const balconies=t.balconies&&d>8
  const narrow=k===WORKS||k===PARKING
  for(let row=0;row<F;row++){
    if(rows?.[row]){
      paintWindowRow(b,w,q,rows[row],row)
      continue
    }
    if(row===0&&shop)continue
    const low=row===0?ground:top+(row-1)*step,ht=row===0?shopH:step
    if(ht<1.32)continue
    if(t.modern){
      officeFloor(b,w,q,t,i,row,cols,low,ht,enamel,door)
      continue
    }
    if(t.residential){
      seaFloor(b,w,q,t,i,row,cols,low,ht,enamel,door)
      continue
    }
    if(k===COURT&&ht>2){
      if(row===0&&d>3.19)serviceDoor(w,(door+.5)*bays,low,bays,ht,t.wall,q.id)
      continue
    }
    if(narrow){
      const windows=max(1,round(d/2.35))
      const unit=d/windows,frame=.16
      const h=ht*.6
      const foot=low+ht-h-.15
      w.panel(.1,foot,d-.2,h,k===PARKING?0x232524:0xb5bfc4,.041,k===PARKING?-1:A.frame,
        [0,(row%3)/3,windows*.25,(row%3+1)/3],.78)
      if(k===PARKING)for(const y of [.12,.26,.41,.83])w.panel(.1,foot+h*y,d-.2,.056,t.trim,.146)
      w.lip(d/2,foot-.01,d,.093,.132,t.rock)
      for(let j=0;j<=windows;j++)w.box(.07+j*(d-.14)/windows,foot+h*.5,frame,h,.23,t.wall,.068,t.tile)
      if(!row&&d>6&&ground<.32){
        const u=(min(windows-1,door)+.5)*unit
        w.panel(u-.75,ground,1.5,2.82,iron,.21)
        w.panel(u-.65,ground+.12,1.3,2.59,white,.23,A.retail,[.02,.04,.48,.9])
        w.lip(u,2.85,2.18,.15,1.07,iron,.06,true)
      }
      continue
    }
    const bottom=row===0?.68:.71
    const width=min(2.03,bays*(k===FUNKIS?.63:.5))
    const height=min(ht-.54-bottom,ht*(k===LOW?.54:.64))
    const arched=(k===MASONRY||k===CIVIC||k===LOW)&&row===0&&cols<19
    if(t.soft&&row>0&&row<F-1&&k!==LOW&&k!==STONE)w.panel(0,low,d,.065,t.trim,.028)
    if(k===TIMBER){
      w.box(d*.5,low+ht-.15,d,.19,.16,0x48322a,.06)
      for(let j=0;j<=cols;j++)w.panel(j*bays-.05,low,.11,ht,0x45322b,.054)
    }
    for(let j=0;j<cols;j++){
      const u=(j+.5)*bays,balcony=balconies&&row>=1&&(j+i)%3===1
      let matched
      if(q.openings?.length&&row===0){
        const [x,z]=w.pt(u)
        matched=q.openings.find(p=>hypot(x-p.x,z-p.z)<.002)
        if((!matched||width<=1)&&q.openings.some(p=>hypot(x-p.x,z-p.z)<.83+width*.5))continue
      }
      if(ground<.32&&row===0&&(q.bound?matched:enamel?.doors.size?enamel.doors.has(j):j===door)&&width>1){
        const l=min(width*1.14,1.82),ht0=min(ht-.38,3)
        streetDoor(w,u,ground,l,ht0,t,enamel?.doors.get(j),arched,q.id+i+j)
        if(matched)matched.size=[l,ht0]
        continue
      }
      const tile=arched?A.arch:k===FUNKIS||q.id%4===3?A.frame:A.sash
      const accent=k===STONE||k===CIVIC||(!row&&t.soft)
      const h=height+(balcony?.45:0)
      window(w,u,low+bottom-(balcony?.45:0),width,h,t.shell,t.trim,tile,atlasSlice(j+q.id,row+q.id,4,3),arched,accent)
      if(balcony)balconyAtRow(b,w,u,low,min(bays-.2,width+.54),false)
      if((q.id+i+row*23+j*7)%23===2&&t.soft&&cols>2)w.awning(u,low+height+bottom,width+.18,.71,.46,t.awning)
    }
  }
  if(q.plaque===i&&!rows?.[0]&&ground<.3&&shopH>3.36){
    const W=min(d-.73,5.74,max(1.34,.192*q.name.length+.327))
    const col=enamel?.doors.size?enamel.doors.keys().next().value:door
    const u=max(W*.5+.231,min(d-W*.5-.231,(col+.5)*bays))
    const y=min(3.211,shopH-.311)
    w.lip(u,y,W+.069,.386,.134,0x293633,.258,true)
    w.sign(u,y-.165,W,.331,q.name,'#263934','#fbf7e9',.395,'bold',19)
  }
  w.lip(d*.5,q.h-.095,d,.23,.26,t.trim,.015,true)
  if(t.stone)w.panel(0,q.h-.42,d,.13,t.trim,.056)
  if(d>3.3){
    const p=w.pt(.18,.16)
    b.post(p[0],ground+.16,p[1],H-.26,.057,0x4f5653,6)
    if(k===STONE&&d>9){
      for(let u=.48;u<d-.35;u+=.67)w.box(u,q.h-.295,.184,.174,.144,t.trim,.105)
    }
  }
  if(q.rise>2&&d>8){
    const count=floor((d-2)/6.7)
    for(let j=0;j<count;j++){
      const u=(j+.5)*d/count
      w.box(u,q.h+1.06,1.34,1.65,1.87,t.wall,-1.92,t.tile)
      w.panel(u-.45,q.h+.5,.9,1.23,white,-.973,A.frame,atlasSlice(j+3,1,4,3))
      w.box(u,q.h+1.89,1.55,.18,2.03,t.cover,-1.89,t.roofTile)
    }
    if(d>14&&i%2===0){
      const u=d*.31
      w.box(u,q.h+q.rise*.72,.87,q.rise*.94,1.4,0xe4b28b,-3.15,A.bond,2)
      w.box(u,q.h+q.rise*1.2,.98,.18,1.5,0x56514c,-3.15)
    }
  }
}
const balconyAtRow=balcony

export function prepareHouses(data,mats){
  const preprint=[]
  for(const q of data.houses){
    q.appearance=traits(q)
    if(q.old||q.custom)continue
    q.plaque=-1
    if(q.name&&q.name.length>=3&&q.name.length<=33&&q.h>3.36&&
      !q.shops.some(s=>s[2]===q.name)&&!/^(Brf |Kvarteret )/i.test(q.name)){
      let best=0
      for(const i of q.front){
        const w=length(q.ring[i],q.ring[(i+1)%q.ring.length])
        if(w<6.57||q.pass?.cuts[i]||q.shops.some(s=>s[0]===i))continue
        const score=w+(q.plates?.[i]?.[2].length?64:0)
        if(score>best){best=score;q.plaque=i}
      }
    }
    if(q.plaque!==-1)mats.letter(q.name,'#263934','#fbf7e9',max(3,min(12,q.name.length*.564+.69)),'bold',19)
    for(const [,where,name] of q.shops)preprint.push(name)
  }
  planSigns(data,mats)
  const unique=[...new Set(preprint)]
  // Landmark signs reserve their own type size in the shared atlas.
  for(const name of unique.sort((a,b)=>b.length-a.length)){
    const bg=brand[name.charCodeAt(0)%brand.length]
    mats.letter(name,bg,'#fff8dd',max(3,min(9.2,name.length*.582+.54)),'bold',19)
  }
}

export function paintHouse(b,q,detail,roofHardware=true){
  if(q.old||q.covered||q.custom)return
  const t=q.appearance
  if(q.pass)arcadeDeck(b,q,detail,t.wall,t.tile)
  for(let i=0;i<q.ring.length;i++)face(b,q,t,i,detail)
  for(const hole of q.poly.slice(1)){
    loops(hole,(a,c)=>b.wall(c,a,q.base,q.h-q.base,t.wall,A.stucco,[0,0,length(a,c)/11,q.floors/3],.61))
  }
  roof(b,q,t,detail&&roofHardware)
}
