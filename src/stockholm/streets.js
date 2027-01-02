import {bounds,oval,quad,from,loops} from './geometry.js'
import {onWalk,liftTop} from './skywalk.js'
import {S,tilt} from './places.js'
const {abs,min,max,hypot,sin,cos}=Math
export const limit=[-2191,-1695,2484,3005], low=-4.48, high=5.76
// Centre, bar length, street width and angle for the painted crossings.
export const zebras=[
  [-125.4,-29,9,9,0],[-45.4,-30,4,7,0],[-31,-1,4,10,-1.11],[10.78,24.57,5,7,0],
  [35.8,-73,5,25,1.7],[112.2,54.1,5,18,-.34],[271,110,5,24,-.34],[-387.1,62,7,15,1.5],
  [-31,-102,6,8,0],[-126.7,-103,5,9,0],[-126,139,7,7,0],[-213,-29,7,11,0],[-243,-26,5,10,0]
]
const c=cos(tilt),s=sin(tilt)
const west=-1323,east=2156,north=-1240,south=2294
export const perimeter=quad((east+west)*.5*c-(south+north)*.5*s,(east+west)*.5*s+(south+north)*.5*c,east-west,south-north,-tilt)
export function edgeDistance(x,z){
  const u=c*x+s*z,v=-s*x+c*z
  return min(u-west,east-u,v-north,south-v)
}
export const cut=[[-115,4],[-104,4],[-104,-1],[-98,-1],[-98,-14.8],[-76,-14.15],[-65,-13.7],[-59,-11.8],[-53.5,-8.2],[-47.5,-3.2],[-43.6,4.1],[-41.1,13.7],[-41.1,20],[-41.1,26.5],[-54,26.5],[-54,28.3],[-78,28.3],[-78,24.2],[-104,24.2],[-104,23.5],[-115,23.5]]
export const pit=[[-104,4],[-104,-1],[-101,-1],[-101,-22.3],[-62,-22.3],[-52,-19],[-42,-12],[-34,-3],[-31,9],[-31,19.5],[-41.1,19.5],[-41.1,20],[-54,20],[-54,26.5],[-41.1,26.5],[-41.1,33],[-103.8,33],[-103.8,23.5],[-104,23.5]]
export const fountain=oval(1.3,0,22.4,19.88,72,2.52)
export const bridgeAngle=-Math.atan2(6.3,18.7)
export const viaduct=(u,v)=>from(72.96,12.58,bridgeAngle,u,v)
export function viaductLocal(x,z){
  const u=x-72.96,v=z-12.58
  return [u*cos(bridgeAngle)-v*sin(bridgeAngle),u*sin(bridgeAngle)+v*cos(bridgeAngle)]
}
export function bridgeY(v){
  return high*max(0,min(1,(v+109)/64,(115-v)/64))
}
// Double approach to the Royal Palace from Norrbro. The public walk
// follows both stone ramps up to the north terrace.
export const palace=[47.45,677.95,Math.PI+.10215]
export const lejonbacken=(u,v)=>from(...palace,u,v)
export const palaceHeight=u=>4.64*max(0,min(1,(63-abs(u))/46))
export function palaceLocal(x,z){
  const u=x-palace[0],v=z-palace[1]
  return [u*cos(palace[2])-v*sin(palace[2]),u*sin(palace[2])+v*cos(palace[2])]
}
export const flights=[
  {x:-115,end:-104,z:4,Z:23.5,start:0,rise:low,count:28},
  {x:-54,end:-41.1,z:20,Z:26.5,start:low,rise:-low,count:28},
  {x:-27.81,end:-8,z:-2.34,Z:2.34,start:0,rise:high,count:36,over:true}
]
export function inside(r,x,z){
  let hit=false
  for(let i=0,j=r.length-1;i<r.length;j=i++){
    const [a,b]=r[j],[u,v]=r[i]
    if((b>z)!==(v>z)&&x<a+(u-a)*(z-b)/(v-b))hit=!hit
  }
  return hit
}
export function along(x,z,a,b){
  const u=b[0]-a[0],v=b[1]-a[1]
  const k=max(0,min(1,((x-a[0])*u+(z-a[1])*v)/(u*u+v*v||1)))
  return (x-a[0]-k*u)**2+(z-a[1]-k*v)**2
}
// Large connected rings (particularly the moat and canals) mustn't turn
// every step into a walk of the entire shoreline. Cache edges per scan band.
export function collider(ring){
  const cell=v=>Math.floor(v/23)
  if(ring.length<42)return (x,z,r,lens=false)=>{
    if(inside(ring,x,z))return true
    if(r>0)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const a=ring[j],b=ring[i]
      // The usual endpoint product can reject a close corner when the
      // opposite end is far away. Use true edge distances for the lens.
      if(!lens&&((a[1]-z)*(b[1]-z)>r*r||(a[0]-x)*(b[0]-x)>r*r))continue
      if(along(x,z,a,b)<r*r)return true
    }
    return false
  }
  const spans=new Map()
  loops(ring,(a,b)=>{
    for(let i=cell(min(a[1],b[1])-4);i<=cell(max(a[1],b[1])+4);i++){
      if(!spans.has(i))spans.set(i,[])
      spans.get(i).push([a,b])
    }
  })
  return (x,z,r,lens=false)=>{
    let hit=false
    for(const [a,b] of spans.get(cell(z))||[]){
      if((a[1]>z)!==(b[1]>z)&&x<a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]))hit=!hit
      if(r>0&&(lens||(a[0]-x)*(b[0]-x)<r*r)&&along(x,z,a,b)<r*r)return true
    }
    return hit
  }
}
function near(r,x,z,radius){
  for(let i=0;i<r.length;i++)if(along(x,z,r[i],r[(i+1)%r.length])<radius*radius)return true
  return false
}
function unpack(raw){
  let x=0,z=0
  const p=[]
  for(let i=0;i<raw.length;i+=2)p.push([x+=raw[i]*.25,z+=raw[i+1]*.25])
  return p
}
export function decode(data){
  const out={}
  for(const k of ['water','roads','gardens','gravel','ground'])out[k]=data[k].map(p=>p.map(unpack))
  out.buildings=data.buildings.map(([id,h,lo,color,...r])=>({id,h,lo,color,poly:r.map(unpack)}))
  out.lines=data.lines.map(([w,one,...p])=>[w/10,one,unpack(p)])
  for(const k of ['rails','streets'])out[k]=data[k].map(([n,...p])=>[n,unpack(p)])
  // The generalised centre lines pinch to 1.95 m between adjacent
  // tracks. Re-space the inner points before drawing rails or driving the
  // 2.52 m wide cars so opposite directions have room to pass.
  for(const [tram,path] of out.rails)if(tram){
    for(const p of path){
      if(path[0][0]===567 && p[0]>=256 && p[0]<338)
        p[1]=132-(338-p[0])*.36
      if(path[0][0]===1596){
        if(p[1]===1404.25)p[0]+=1.07
        if(p[1]===1548.5||p[1]===1563.5)p[0]+=1.35
        if(p[1]===1496.25)p[0]+=.85
        if(p[1]===1822.25)p[0]+=1.91
      }
    }
  }
  out.shops=data.shops.map(([x,z,n])=>[x*.25,z*.25,n])
  return out
}
function flight(u,v,f){
  return v>=f.z&&v<=f.Z&&u>=f.x&&u<=f.end?f.start+f.rise*(u-f.x)/(f.end-f.x):null
}
// Slussbron joins the two quays. Both banks use the same height datum in
// this district, so ease the steel deck into both without a vertical step.
// This is the one raised route designed for cars and bicycles as well.
export const gold=[-182,1414.38,.687],span=140
export const goldPoint=(u,v)=>from(...gold,u,v)
const cg=cos(gold[2]),sg=sin(gold[2])
export function gradeAt(u){
  if(u<=0||u>=span)return 0
  const p=u/span
  return 3.63*16*p*p*(1-p)*(1-p)*(1.163-.326*p)
}
export function roadY(x,z){
  if(x< -198||x> -58||z<1306||z>1434)return 0
  const dx=x-gold[0],dz=z-gold[1]
  return abs(dx*sg+dz*cg)<=22.5?gradeAt(dx*cg-dz*sg):0
}
export function level(x,z,y=0){
  if(y>28&&onWalk(x,z))return liftTop
  if(x> -198&&x< -58&&z>1306&&z<1434)return roadY(x,z)
  if(x>-20&&x<113&&z>658&&z<686){
    const [u,v]=palaceLocal(x,z)
    if(v>=0&&v<11.63)return palaceHeight(u)
  }
  if(x>=-116&&x<-30&&z>=-24&&z<34){
    for(let i=0;i<2;i++){
      const h=flight(x,z,flights[i])
      if(h!==null)return h
    }
    if(y<low*.5&&inside(pit,x,z))return low
    if(inside(cut,x,z))return low
  }
  if(x>23&&x<122&&z>-100&&z<132){
    const [u,v]=viaductLocal(x,z)
    const h=flight(u,v,flights[2])
    if(h!==null)return h
    if(abs(u)<=8 && (v<7||v>48||y>high/2))return bridgeY(v)
  }
  return 0
}
// A 2.5D grid for ground footprints, overhangs and arcade posts. Mesh,
// collision and camera all use the same local planes, including both ends
// of each staircase and the street running beneath Malmskillnadsgatan.
export function navigation(data,observe){
  const grid=new Map()
  const key=(x,z)=>x+z*512,cell=x=>Math.floor(x/16)
  function register(poly,lo,h){
    observe?.(poly,lo,h)
    const [x,z,X,Z]=bounds(poly[0]),obj={x,z,X,Z,poly,lo,h}
    for(let i=cell(x-2);i<=cell(X+2);i++)for(let j=cell(z-2);j<=cell(Z+2);j++){
      const k=key(i,j)
      if(!grid.has(k))grid.set(k,[])
      grid.get(k).push(obj)
    }
    return obj
  }
  const box=(x,z,w,d,a=0,lo=-.2,h=2)=>register([quad(x,z,w,d,a)],lo,h)
  for(const q of data.buildings){
    if([2626,4540,4257,3640,3534,4306,3887,4301,4252,1631,1632,1633,4345,3635,3636,3637,3638].includes(q.id))continue
    register(q.poly,q.lo-.08,q.h)
  }
  // The quays are solid edges and the bridge corridors are dry passages.
  for(const r of data.water)register(r,-4,.64)
  register([fountain],-.5,.72)
  register([oval(1.3,0,2.1,2.1,12)],0,37.5)
  function solid(x,z,top,bottom,r,omit=null,impact=null){
    const bin=grid.get(key(cell(x),cell(z)))
    if(!bin)return false
    for(const o of bin){
      if(o.broken||o.poly===omit||o.h<=bottom||o.lo>=top||x<o.x-r||z<o.z-r||x>o.X+r||z>o.Z+r)continue
      const rings=o.poly
      // Indoor routes sweep several positions through the same cell.
      // Reuse Malmö's scan bands for long shores and keep street queries
      // on their existing path. The whole shell is ignored only by rooms.
      if(omit&&rings[0].length>=42&&r<=2){
        if(!(o.hit??=collider(rings[0]))(x,z,r))continue
      }else if(!inside(rings[0],x,z)&&!near(rings[0],x,z,r))continue
      let yard=false
      for(let j=1;j<rings.length;j++)if(inside(rings[j],x,z)&&!near(rings[j],x,z,r)){yard=true;break}
      if(!yard&&!(o.debris&&impact?.(o.debris)))return true
    }
    return false
  }
  function clear(x,z,y=0,r=.29,impact=null){
    if(edgeDistance(x,z)<r||y>28&&!onWalk(x,z,r))return false
    const h=level(x,z,y)
    if(abs(h-y)>.32 || solid(x,z,h+1.79,h+.12,r,null,impact))return false
    if(x>=-116&&x<=-30&&z>=-24&&z<=34){
      if(y<low+.33 && h<low+.33 && !inside(pit,x,z)&&!inside(cut,x,z))return false
      if(h===0&&near(cut,x,z,r)&&!(x<=-114.9&&z>4+r&&z<23.5-r)&&!(x>=-41.2&&z>20+r&&z<26.5-r))return false
    }
    if(x>23&&x<122&&z>-100&&z<132){
      const [u,v]=viaductLocal(x,z)
      if(abs(abs(u)-8)<r && bridgeY(v)>.15 && (v<7||v>48||h>2) && !(u<0&&abs(v)<2.34-r))return false
    }
    return true
  }
  function protect(px,py,pz,cam,margin=.165){
    const x=px-S,z=pz-S,dx=cam.x-px,dy=cam.y-py,dz=cam.z-pz
    const n=Math.ceil(hypot(dx,dy,dz)/.21)
    const spread=margin>.165?hypot(dx,dz)/1.55:0
    for(let j=1;j<=n;j++){
      const t=j/n,u=x+dx*t,v=z+dz*t,y=py+dy*t
      let blocked=solid(u,v,y+.1,y-.16,.165+(margin-.165)*min(1,t*spread))
      if(u> -198&&u< -58&&v>1306&&v<1434&&y<roadY(u,v)+.14)blocked=true
      if(u>-116&&u<-30&&v>-24&&v<34){
        if(y>-.86 && py<-.92 && !inside(cut,u,v))blocked=true
        if(inside(cut,u,v)&&y<level(u,v,py)+.16)blocked=true
      }
      if(u>-20&&u<113&&v>658&&v<686 && y<5&&y<level(u,v,0)+.16)blocked=true
      if(u>23&&u<122&&v>-100&&v<132){
        const [q,s]=viaductLocal(u,v)
        if(abs(q)<8 && y<bridgeY(s)+.2 && (s<7 || s>48 || y>high-1))blocked=true
      }
      if(blocked){
        const f=max(0,(j-1)/n)
        cam.set(px+dx*f,py+dy*f,pz+dz*f)
        break
      }
    }
  }
  return {register,clear,box,protect,solid}
}
