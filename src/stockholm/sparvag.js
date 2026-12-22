import * as T from 'three'
import {M} from './surfaces.js'
import {Batch,length} from './geometry.js'
const {sign,min,max,cos,sin,abs,hypot,sqrt,PI,atan2}=Math
const paint=0x1c548b, stripe=0xe6e7ea, windowInk=0x1c282f, metal=0x636c6e,under=0x252a2e

// Three 10 m modules. A carriage is the chord between moving points
// along the track, so the two ends of each concertina share a pivot.
function section(mats,position,destination){
  const g=new T.Group(),b=new Batch(mats),cab=sign(position)
  const part=(...a)=>b.box(...a)
  const cx=-cab*.33,len=cab?9.03:9.55
  part(0,.29,0,9.12,.47,1.98,under)
  part(cx,.74,0,len,.81,2.52,paint)
  part(cx,1.859,0,len,1.54,2.5,windowInk)
  part(cx,2.879,0,len,.537,2.5,paint)
  part(cx,3.187,0,len-.12,.099,2.31,metal)
  part(0,3.35,0,6.37,.346,1.91,0x535f64)
  for(const s of [-1,1]){
    const a=s<0?PI:0
    part(cx,.971,s*1.262,len,.169,.028,stripe)
    part(cx,2.68,s*1.26,len,.09,.031,stripe)
    part(cx,.438,s*1.262,len,.066,.029,0x12334d)
    for(const j of [-3.6,-2.16,-.72,.72,2.16,3.6]){
      if(cab&&j*cab>3||j*position<0&&abs(j)<2)continue
      const x=j+cx
      if((!cab&&abs(j)===2.16)||(cab&&j*cab===2.16)){
        part(x,1.507,s*1.265,1.386,2.265,.032,under)
        for(const h of [-1,1]){
          b.panel(x+h*.325,.84,s*1.285,.555,1.679,a,0x436271)
          part(x+h*.325,.603,s*1.289,.577,.33,.041,paint)
          b.panel(x+h*.33,1.45,s*1.296,.166,.134,a,0xe8c95b)
        }
        part(x,.362,s*1.27,1.282,.065,.044,0xf5c445)
      }else{
        b.panel(x,1.166,s*1.261,1.34,1.351,a,0xb6cbd3,M.room,[.25,0,.498,.497],.62)
        b.panel(x,2.342,s*1.273,1.33,.102,a,0x556b74)
      }
    }
    b.sign(cx-3.54*(cab||1),.533,s*1.295,.574,.337,a,'SL','#1c548b','#fff','bold',32)
    if(!cab){
      b.link([-1.81,3.45,s*.467],[.23,4.522,s*.47],.068,under)
      b.link([.23,4.522,s*.47],[-1.28,5.483,s*.47],.05,under)
      b.link([-1.42,5.507,s*.95],[-1.42,5.532,-s*.95],.031,under)
    }
  }
  if(cab){
    const ang=cab*PI*.5
    part(4.326*cab,.726,0,1.265,.833,2.295,paint)
    part(4.26*cab,1.996,0,.53,1.736,2.346,windowInk)
    part(4.26*cab,2.97,0,.62,.307,2.33,paint)
    b.face(...[-1,1].map(s=>[4.93*cab,1.12,-s*cab*1.103]),
      ...[1,-1].map(s=>[4.435*cab,2.953,-s*cab*1.126]),0x8ea7b0,M.room,[0,0,.24,.498],.48)
    for(const s of [-1,1]){
      b.face([4.1*cab,1.105,s*1.235],[4.936*cab,1.105,s*1.101],
        [4.435*cab,2.955,s*1.124],[4.1*cab,2.975,s*1.235],windowInk)
      part(4.981*cab,.771,s*.835,.061,.215,.409,cab>0?0xfff9cd:0xb3292e)
    }
    part(4.989*cab,.979,0,.023,.137,2.18,stripe)
    part(4.995*cab,.322,0,.03,.146,2.24,metal)
    b.sign(4.669*cab,2.501,0,2.132,.344,ang,destination,'#101a1f','#ffb751','bold',42)
    b.sign(5.007*cab,.525,0,.595,.337,ang,'SL','#1c548b')
  }
  if(position!==1)for(let i=0;i<5;i++)
    part(4.805+i*.098,1.749,0,.125,2.692,2.416-i%2*.156,i%2?0x273337:0x465357)
  b.finish(g,'Linje 7',false)
  return g
}
export function track(p){
  const ds=[0]
  for(let i=1;i<p.length;i++)ds.push(ds[i-1]+length(p[i],p[i-1]))
  function point(d){
    let i=1
    while(i<ds.length-1&&ds[i]<d)i++
    const a=p[i-1],b=p[i],f=max(0,min(1,(d-ds[i-1])/(ds[i]-ds[i-1]||1)))
    return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]
  }
  function at(x){
    for(let i=1;i<p.length;i++){
      const a=p[i-1][0],b=p[i][0]
      if((a-x)*(b-x)<=0&&a!==b)return ds[i-1]+(x-a)/(b-a)*(ds[i]-ds[i-1])
    }
    return 0
  }
  return {point,at,end:ds.at(-1)}
}
// The OpenFreeMap tile edges overlap. Splice those overlaps once here;
// the same marked track used for the road mesh locates every carriage.
// The West terminal reverses on its siding and uses the mapped crossover.
// The last track pair at the east leaves the play area before turning back.
export function itinerary(data){
  const paths=data.rails.filter(([n])=>n===1).map(([,p])=>p)
  const part=(x,z)=>paths.find(p=>p[0][0]===x&&p[0][1]===z)
  const east=part(-238.75,-27.5),west=part(567,230.5)
  if(!east||!west)throw new Error('Missing Line 7 track')
  const siding=[[-353.75,-31.5],[-282.5,-31.5]]
  const out=track([...siding,[-264,-27.25],...east,...part(864,558.75).slice(1),
    ...part(1388.25,881),...part(1286.75,1437.5).filter(p=>p[1]>1611)])
  const back=track([...part(1596,1929.25),...part(1401.25,824.5).slice(0,-1),
    ...part(910.5,552.25).filter(p=>p[0]>570),...west,...siding.slice().reverse()])
  out.stops=[-183,281,591,740,1141,1380].map(x=>out.at(x))
  back.stops=[1391,1140,744,593,281,-203].map(x=>back.at(x))
  return {out,back}
}
export function lineSeven(group,mats,data){
  const {out,back}=itinerary(data)
  const bodies=['7  Waldemarsudde','7  T-Centralen'].map(text=>[1,0,-1].map(i=>section(mats,i,text)))
  function choose(t,line,distance){
    t.line=line;t.distance=distance
    t.stop=line.stops.filter(d=>d<distance).length
    t.car=t.body[Number(line===back)]
    t.root.clear()
    t.root.add(...t.car)
    t.speed=0
  }
  function unit(line,at){
    const t={root:new T.Group(),body:bodies.map(set=>set.map(g=>g.clone())),wait:0}
    group.add(t.root)
    choose(t,line,line.at(at));t.speed=5.8
    return t
  }
  const fleet=[unit(out,-49),unit(back,298),unit(out,1240),unit(back,1322),unit(back,795)]
  function touches(t,x,z,r=0){
    if(abs(t.x-x)>17+r||abs(t.z-z)>17+r)return false
    for(const c of t.car){
      const u=x-c.position.x,v=z-c.position.z,a=c.rotation.y
      if(abs(u*cos(a)-v*sin(a))<5.09+r&&abs(u*sin(a)+v*cos(a))<1.28+r)return true
    }
    return false
  }
  function shape(t){
    for(let j=0;j<3;j++){
      const [a,b]=t.line.point(t.distance+15-10*j),[u,v]=t.line.point(t.distance+5-10*j)
      const g=t.car[j]
      g.position.set((a+u)*.5,.034,(b+v)*.5)
      g.rotation.y=atan2(v-b,a-u)
    }
    const p=t.car[1].position
    t.x=p.x;t.z=p.z
  }
  function tick(x,z,dt,player,fixed){
    for(const t of fleet){
      const range=(x-t.x)**2+(z-t.z)**2
      t.root.visible=range<445**2
      if(t.wait>0){t.wait-=dt;continue}
      const east=t.line===out,stop=t.line.stops[t.stop]
      const dest=stop??(t.line.end-(east?16:21))
      let free=dest-t.distance
      const approach=Math.abs(t.x)<58?5.8:9.1
      const close=fleet.filter(other=>t!==other&&abs(t.x-other.x)<56&&abs(t.z-other.z)<56)
      if(range<205**2||close.length)for(let d=15;d<=38;d+=1.2){
        const [px,pz]=t.line.point(t.distance+d)
        if((!player||abs(player.level)<1.9)&&hypot(px-x,pz-z)<(player?.driving?3.7:2.33)||
          close.some(b=>touches(b,px,pz,1.19))||range<205**2&&fixed?.(px,pz)){
          free=min(free,max(0,d-17));break
        }
      }
      const target=min(approach,sqrt(max(0,2.62*free)))
      t.speed+=max(-dt*2.85,min(dt*1.32,target-t.speed))
      t.distance+=min(max(0,free),t.speed*dt)
      if(dest-t.distance<.05){
        t.speed=0
        if(stop!==undefined){t.stop++;t.wait=7.2}
        else if(east&&range<190**2)t.wait=1
        else{
          choose(t,east?back:out,east?16:21)
          t.wait=east?5:12
        }
      }
      shape(t)
    }
  }
  fleet.forEach(shape)
  return {fleet,tick,blocks:(x,z,r)=>fleet.some(t=>touches(t,x,z,r))}
}
