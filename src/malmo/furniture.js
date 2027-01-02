import {flag} from './heritage.js'
import {tree,leaves,groves} from './lund.js'
import {basaltSeat} from './passage.js'
import {bankSeat} from './sundet.js'
import {stopFurniture} from './hallplats.js'
import {A} from './materials.js'
import {elevation,ellipse} from './detail.js'
import {crossingDetail} from './paving.js'
import {stoneSeat} from './sodertull.js'
import {inclined} from './stair-profile.js'
import {random} from '../stockholm/surfaces.js'
import {inside,along} from '../stockholm/streets.js'
import {bounds,from,quad,lineMap,tint} from '../stockholm/geometry.js'
import {bearing,outline,xz,walks,stops} from './places.js'

const {PI,abs,cos,sin,atan2,hypot,floor,max,min}=Math
const black=0x252f32,steel=0x858d8a,cream=0xeedebc,lime=0x8bc650,metal=0x344c47
const swatches=[0x476550,0x405e60,0x965138,0xb87f48,0xbca064]
const cyclePaint=[0x4d637a,0x82423b,0x283740,0xb7b9b2,0xbc8a44,0x3e7561,0x7d8c85]
export function bicycle(b,x,z,a,seed,base=0){
  const pt=(u,y,v=.01)=>{
    const [X,Z]=from(x,z,a,u,v)
    return [X,y+base,Z]
  }
  const tone=cyclePaint[seed%cyclePaint.length]
  for(const u of [-.54,.54]){
    const p=(j,r,y=.355)=>pt(u+cos(j*PI/6)*r,y+sin(j*PI/6)*r)
    for(let i=0;i<12;i++){
      b.face(p(i,.334),p(i+1,.334),p(i+1,.282),p(i,.282),black)
      if(i%2===0)b.face(p(i,.291),p(i+.18,.291),p(i,.01),null,steel)
    }
  }
  const sketch=elevation(b,from(x,z,a,-1,0),from(x,z,a,1,0))
  for(const [u,y,u1,y1,c=tone] of [
    [-.54,.355,-.03,.328],[-.54,.355,-.212,.786],[-.032,.328,-.227,.864],
    [-.207,.786,.32,.771],[-.03,.328,.32,.771],[.54,.355,.27,.937],
    [.192,.943,.392,.958,black],[-.327,.885,-.125,.885,black]
  ])sketch.beam(1+u,y+base,1+u1,y1+base,.038,c,0)
}

function cityLamp(b,x,z,a,old,h){
  const col=old?0x30413f:0x787e7d
  b.post(x,-.02,z,h,.085,col,6,.05)
  b.post(x,0,z,.46,.165,col,7,.124)
  if(old){
    b.post(x,h-.41,z,.13,.11,col,6,.19)
    b.post(x,h-.28,z,.48,.17,0xf5eddc,6,.299)
    b.post(x,h+.19,z,.155,.312,col,6,.156)
    b.post(x,h+.345,z,.11,.165,col,6,.024)
  }else{
    const [l,v]=from(x,z,a,0,.68)
    b.box(l,h-.01,v,.081,.082,1.48,col,a)
    const [u,w]=from(x,z,a,0,1.22)
    b.box(u,h-.01,w,.375,.145,.83,col,a)
    b.box(u,h-.104,w,.302,.044,.77,0xe7dcbf,a)
  }
}

export function bench(b,x,z,a,wood=0x366351){
  const w=elevation(b,from(x,z,a,-1,0),from(x,z,a,1,0))
  for(const u of [.22,1.78]){
    w.box(u,.239,.088,.467,.495,black)
    w.box(u,.694,.063,.527,.072,black,-.236)
    w.box(u,.594,.056,.073,.47,black)
  }
  for(const v of [-.174,0,.174])w.box(1,.486,2,.073,.157,wood,v,A.oak,1.9)
  for(const y of [.673,.86])w.box(1,y,2,.167,.08,wood,-.233,A.oak,1.9)
}
function basket(b,p){
  const {x,z,a}=p
  b.post(x,.016,z,.77,.203,metal,9,.238)
  b.post(x,.789,z,.071,.241,0x55625d,9,.243)
  b.post(x,.865,z,.025,.165,0x111515,9)
}
function signal(b,p){
  const {x,z,a}=p
  b.post(x,0,z,2.75,.043,0x9da7a9,6)
  b.box(x,2.48,z,.49,.612,.06,0x545e5d,a)
  const [u,v]=from(x,z,a,0,.04)
  b.sign(u,2.18,v,.49,.6,a,p.kind==='parking'?'Parking':'Cycle path')
}
// Practical bench and rail interaction checks use the same local box as the
// existing city. Only nearby ones join the legacy character collision list.
function seat(p,nav,depth=.522){
  const a=p.a+bearing,L=p.stool?.445:1.92
  // The axis-aligned bounds are useful for occupancy but project too far
  // towards an approaching player on an oblique bench. The seat lip and
  // approach depth come from the same oriented box as movement collision.
  const forward=p.kind==='timber'?.352:0
  const [x,z]=xz(...from(p.x,p.z,p.a,0,forward))
  return {x,z,w:abs(L*cos(a))+.48*abs(sin(a)),d:abs(L*sin(a))+.48*abs(cos(a)),
    seat:a,h:.91,district:true,districtProp:p,compact:!!p.stool,contactDepth:depth/2-forward+.29,canStand:nav.safe}
}
export function drawItem(b,p,near=true){
  if(p.paintItem)return p.paintItem(b,p,near)
  const {kind,x,z,a,i}=p
  switch(kind){
    case 'tree':return tree(b,p,near)
    case 'crossing':return crossingDetail(b,p)
    case 'mooring':return stoneSeat(b,p,near)
    case 'diabase':return basaltSeat(b,p,near)
    case 'timber':return bankSeat(b,p,near)
    case 'bench':
      if(p.picnic){
        const f=elevation(b,from(x,z,a,-.962),from(x,z,a,.962))
        for(const u of [.241,1.683])f.box(u,.239,.114,.48,.399,p.paint??0x59645f)
        for(const v of [-.109,.109])f.box(.962,.461,1.923,.093,.203,p.paint??0xb59168,v,p.paint?A.cast:A.oak,1.73,true)
        return
      }
      if(p.ledge){
        b.box(x,.246,z,2.073,.407,.687,0x927c77,a,A.granite,2.28)
        if(near){
          b.box(x,.404,z,2.073,.086,.695,0xc0ad9d,a,A.granite,1.9)
          b.box(x,.086,z,2.055,.052,.698,0x634f46,a)
        }
        return
      }
      if(p.stool){
        const f=elevation(b,from(x,z,a,-.235,0),from(x,z,a,.235,0))
        for(const u of [.062,.408]){
          f.box(u,.238,.055,.476,.289,metal,0)
          f.box(u,.712,.049,.454,.058,metal,-.21)
        }
        for(const v of [-.171,0,.171])f.box(.235,.476,.451,.065,.152,0x405e4e,v,A.oak)
        for(const h of [.711,.865])f.box(.235,h,.453,.127,.072,0x405e4e,-.217,A.oak)
        return
      }
      return bench(b,x,z,a,p.paint??swatches[i%swatches.length])
    case 'lamp':return cityLamp(b,x,z,a,p.old,p.h)
    case 'waste_basket':return basket(b,p)
    case 'parking':case 'cycleway':return signal(b,p)
    case 'bus_stop':return stopFurniture(b,p)
    case 'flagpole':
      if(x>539&&x<546&&z>1173&&z<1180){
        const emblem=x<540?'EU':x>544?'':'City'
        return flag(b,x,z,10.6,emblem==='EU'?0x133990:emblem?0xfffdf5:0x1767a0,-.565,3.126,emblem)
      }
      b.post(x,.004,z,8.2,.074,0xe9e9d8,6,.032)
      b.post(x,8.19,z,.13,.085,0xc8994c,7,.076)
      b.panel(x+.36,6.45,z+.16,.713,1.66,-.398,0x244d75)
      return
    case 'post_box':
      b.box(x,.83,z,.39,.61,.31,0xc79826,a)
      b.post(x,0,z,.55,.051,iron,5)
      return
    case 'planter':
      b.post(x,.01,z,.56,.375,0x777266,10,.558)
      for(let j=0;j<4;j++)b.panel(x,.466,z,1.22,.84,a+j*.81,0xd1df9a,'leaf',leaves(1))
      return
    case 'bicycle_parking':
      for(let j=0;j<3;j++){
        const [u,v]=from(x,z,a,j*.59-.59,0)
        if(near&&!(p.loaned&(1<<j)))bicycle(b,u,v,a+PI*.38,i+j)
        b.post(u,0,v,.72,.034,steel,4)
        b.box(u,.661,v,.054,.042,1.34,steel,a)
      }
  }
}
const iron=0x3f4544

export function populate(data,nav,roads,mats){
  const rng=random(2490531)
  const props=[],seats=[],bins=new Map(),route=[]
  for(const r of Object.values(walks))lineMap(r,(a,c)=>route.push([a,c]))
  for(const q of data.houses)if(q.pass)for(const [id,name,path] of q.pass.ways)
    lineMap(path,(a,c)=>route.push([a,c]))
  // Many pedestrian ways are unnamed and baked into the paving only.
  // Cache their bounding boxes to keep procedural street trees clear.
  const path=[]
  for(const name of ['gravel','foot','walk','cycle']){
    for(const [ring,...holes] of data.ground[name]||[]){
      const [l,t,r,d]=bounds(ring)
      path.push({l,t,r,d,ring,holes})
    }
  }
  const onPath=(x,z)=>path.some(p=>x>=p.l&&x<=p.r&&z>=p.t&&z<=p.d&&inside(p.ring,x,z)&&!p.holes.some(h=>inside(h,x,z)))
  const ids=new Set()
  let inferred=false
  const mainWalk=(x,z,r)=>route.some(([a,c])=>along(x,z,a,c)<r*r)
  const west=(x,z)=>x< -1025||z>1290
  function put(kind,x,z,a,w,d,h,more={}){
    // Clear the surveyed parapet and cobbled courts. Allow mapped trees
    // (notably the Vårdträd) and hand-sited seating through as usual.
    if(inferred&&kind==='tree'&&!more.woodland&&onPath(x,z))return false
    if(inferred&&x> -71&&x< -27&&z>1442&&z<1485)return false
    if(inferred&&kind==='tree'&&hypot(x+744.19,z-865.45)<17.9)return false
    if(inferred&&x> -835&&x< -523&&z>530&&z<678&&kind==='tree')return false
    if(inferred&&x> -803&&x< -662&&z>405-(x+690)*.197&&z<485-(x+690)*.277)return false
    if(inferred&&z> -408&&z< -201&&x< -1685+(z+401)*.202)return false
    if(inferred&&((x>106&&x<135&&z>845&&z<875)||(x>=-38&&x<=16&&z>379&&z<449)||(x>23&&x<167&&z>630&&z<744)))return false
    if(!more.grade&&inclined(x,z))return false
    const id=more.stool?'Armchair '+x+':'+z:roundTag(x,z,kind)
    if(ids.has(id)||!inside(outline,x,z)||nav.test(x,z,1.65,.04,more.ledge||more.picnic?d/2+.008:more.stool?.227:min(.8,hypot(w,d)*.58)))return false
    const [u,v]=xz(x,z)
    if(u>=-105&&u<105&&v>=-70&&v<87||x>378&&x<466&&z>345&&z<405)return false
    if(stops.some(s=>hypot(s.spawn[0]-u,s.spawn[1]-v)<1.9))return false
    if(kind==='bus_stop'){
      // Long shelters parallel to the street need a rectangle clearance
      // test. A 6 m circle would erase a legitimate stop on a busy walk.
      const n=max(1,Math.ceil(w/.46))
      for(let j=0;j<=n;j++){
        const [u,v]=from(x,z,a,w*(j/n-.5))
        if(mainWalk(u,v,d/2+.427)||nav.test(u,v,h,.026,d/2+.032))return false
      }
    }else if(mainWalk(x,z,max(.94,w*.5+.53)))return false
    if(hypot(x-109,z-255)<6)return false
    if(kind!=='crossing'&&kind!=='bus_stop'&&roads.busy(x,z,.065))return false
    ids.add(id)
    const p={kind,x,z,a,w,d,h,i:props.length,...more}
    props.push(p)
    const block=nav.block(x,z,w,d,a,h)
    if(p.grade){block.low=p.grade;block.high+=p.grade}
    block.prop=p
    if(kind==='mooring'||kind==='bench'||kind==='timber'||kind==='diabase'||kind==='bus_stop'&&more.L>=3.44)seats.push(seat(p,nav,d))
    return true
  }
  function roundTag(x,z,t){
    const step=t==='tree'?3.76:t==='lamp'?5:t==='bench'?1.5:1
    return [t,Math.round(x/step),Math.round(z/step)].join(':')
  }
  function aim(x,z){
    const r=roads.road(x,z)
    if(!r)return 0
    const a=r.angle
    return a+(sin(a)*(x-r.a[0])+cos(a)*(z-r.a[1])>0?PI:0)
  }
  for(const [x,z,a,L,name,letter] of data.shelters){
    put('bus_stop',x,z,a,L,L<1?.22:.966,2.733,{name,letter,L,pad:L<1?[.7,.73,.19]:[L+1,2.245,.34]})
  }
  for(const a of data.landmarkProps||[])put(...a)
  for(const v of data.crossings){
    for(const side of [-1,1]){
      const [x,z]=from(v.x,v.z,v.a,-1.98*side,side*(v.w*.5+.6))
      put('crossing',x,z,v.a,.184,.18,2.94,{lights:v.lights,side})
    }
  }
  for(const {kind,x,z,size,direction} of data.props){
    const a=aim(x,z)
    if(kind==='street_lamp'){
      const old=x>-385&&x<930&&z>120&&z<795
      put('lamp',x,z,a,.156,.156,old?4.08:6.14,{old})
    }
    if(kind==='tree'){
      const h=min(16,max(5.3,size||rng()*4.6+6.6))
      if(x> -1168&&x< -1103&&z> -343&&z< -281){
        const w=1.583
        put(kind,x,z,.217,w,w,5.575+(h-8)*.385,{corten:true,variety:x< -1140?1:0,pad:[2.945,2.935,.272,1]})
      }else put(kind,x,z,a,.37,.37,h)
    }
    if(kind==='bench'){
      // Bearing tags are clockwise from north. Closely spaced seats in
      // the two park clusters and on Gustav cannot be two-metre benches.
      const facing=direction==null?a:(180-direction)*PI/180
      const chair=yaw=>put(kind,x,z,yaw,.448,.441,.931,{stool:true,pad:[.748,.998,.37,1]})
      if(hypot(x+403.72,z-865.81)<2.21)chair(atan2(x+403.72,z-865.81))
      else if(hypot(x+580.33,z-629.73)<1.618)chair(direction==null?1.835:facing)
      else if(hypot(x-154.89,z-719.25)<.899)chair(.837)
      else put(kind,x,z,facing,1.95,.57,.97,{surveyed:direction!=null})
    }
    if(kind==='bicycle_parking')put(kind,x,z,a,1.65,1.68,1.15)
    if(kind==='planter')put(kind,x,z,a,.98,.98,.91)
    if(kind==='waste_basket')put(kind,x,z,a,.441,.441,.84)
    if(kind==='flagpole')put(kind,x,z,a,.22,.22,(x>539&&x<546&&z>1173&&z<1180)?10.6:8.2)
    if(kind==='post_box')put(kind,x,z,a,.38,.35,1.21)
  }
  // The squares already have their mapped trees and street lamps. Only
  // suppress the procedural row in those areas, keeping the seed stable.
  inferred=true
  // Geometry and street furniture follow the player out to the very last
  // block. Only the drawn distance changes. The test/occlusion grid persists.
  for(const {a:[x,z],angle:a,w,L,kind,name} of roads.segs){
    if(L<19||kind==='lane'||kind==='gravel'||kind==='foot'||kind==='cycle')continue
    const old=x>-385&&x<930&&z>120&&z<795
    const spacing=old?28:34
    for(let j=12;j<L-3;j+=spacing){
      const n=(j>23?1:-1)*(x>0?1:-1)
      const [u,v]=from(x,z,a,j,(w*.5+.875)*n)
      const yaw=a+(n>0?PI:0)
      put('lamp',u,v,yaw,.156,.156,old?4.08:6.14,{old})
      if(w>6.38&&rng()<.28){
        const [e,s]=from(x,z,a,j-6,(w*.5+.768)*n)
        put('parking',e,s,yaw+PI/2,.12,.12,2.67)
      }
      if(west(x,z)||w>=7.4||kind==='walk'){
        const [e,s]=from(x,z,a,j+4.25,(w*.5+1.16)*n)
        if(rng()<.73)put('tree',e,s,yaw,.363,.36,5.62+rng()*4.15)
        if(rng()<.26)put('bench',e+2.6*cos(a),s-2.6*sin(a),yaw,2,.56,.97)
        else if(rng()<.35)put('bicycle_parking',e+4.41*cos(a),s-4.41*sin(a),yaw,1.7,1.46,1.04)
      }
    }
  }
  // A sparse canopy for parks. Sample only mapped green rings, never roads.
  for(const [ring,...holes] of data.ground.lawn){
    const [l,t,r,d]=bounds(ring)
    for(let x=l;x<r;x+=14.62)for(let y=t;y<d;y+=17.3){
      const u=x+rng()*11,v=y+rng()*13
      if(rng()>.58||!inside(ring,u,v)||holes.some(h=>inside(h,u,v)))continue
      put('tree',u,v,0,.483,.48,8.2+rng()*6.25)
    }
  }
  groves(data,roads,props,put)
  // Append estimated woodland last. Inserting a grove never changes
  // the age, colour or pose chosen for a mapped street tree elsewhere.
  for(const [u,v,H,variety] of data.woods){
    const x=u*.1,z=v*.1,h=H*.1,w=min(.573,.044*h)
    if(nav.test(x,z,1.65,.04,2.38))continue
    put('tree',x,z,u*.31,w,w,h,{garden:true,woodland:true,variety})
  }
  // Where no heading was surveyed and the bank or another fitting
  // blocks the approach, face the free side of the same seat. A
  // half-turn leaves its footprint, collision and map anchor intact.
  for(const s of seats){
    const p=s.districtProp
    if(p.kind!=='bench'||p.surveyed)continue
    const u=sin(s.seat),v=cos(s.seat)
    const free=d=>nav.safe(s.x+u*d,s.z+v*d)
    if((!free(.724)||!free(1.195)||!free(1.678))&&free(-.724)&&free(-1.195)&&free(-1.678)){
      s.seat+=PI
      p.a+=PI
    }
  }
  for(const loc of data.builtSeats||[])seats.push(seat(loc,nav))
  // Append hand-placed fixtures last. Their colliders were registered
  // before procedural planting, but they must not reseed the entire city.
  for(const p of data.streetProps||[]){
    p.i=props.length
    props.push(p)
    if(p.prepare)p.prepare(mats)
  }
  return {props,seats}
}
