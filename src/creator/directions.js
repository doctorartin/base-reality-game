// Optional information signs reference an actual entrance in this build.
// The marker lives in the current play session only. Route calculations
// are on demand and never change the player's steering or the build pin.
import {paintFootprint,edgeDistance} from './contract.js'

export function doorPath(site,blocks,start,end){
  const [l,t,r,b]=site.bounds,step=.32,inset=.38
  const w=Math.ceil((r-l)/step)+1,h=Math.ceil((b-t)/step)+1
  const blocked=new Uint8Array(w*h),source=new Int32Array(w*h),queue=new Int32Array(w*h)
  const point=i=>[l+(i%w)*step,t+Math.floor(i/w)*step]
  for(const a of blocks){
    if(a.broken)continue
    const box=a.ring?a:{...a,ring:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>[a.x+x*a.w/2,a.z+z*a.d/2])}
    paintFootprint(blocked,w,h,l,t,step,box,.37)
  }
  for(let i=0;i<blocked.length;i++){
    const [x,z]=point(i)
    if(site.outline&&edgeDistance(site.outline,x,z)<inset||x<l+inset||x>r-inset||z<t+inset||z>b-inset)blocked[i]=1
  }
  const nearest=([x,z])=>{
    let k=-1,best=.56
    const a=Math.round((x-l)/step),d=Math.round((z-t)/step)
    for(let i=Math.max(1,a-2);i<Math.min(w-1,a+3);i++)for(let j=Math.max(1,d-2);j<Math.min(h-1,d+3);j++){
      const n=j*w+i
      if(blocked[n])continue
      const [u,v]=point(n),e=Math.hypot(u-x,v-z)
      if(e<best){best=e;k=n}
    }
    return k
  }
  const s=nearest(start),g=nearest(end)
  if(s<0||g<0)return null
  let size=1
  queue[0]=s;source[s]=-1
  for(let i=0;i<size&&!source[g];i++){
    const p=queue[i]
    for(const n of [p-1,p+1,p-w,p+w])if(!blocked[n]&&!source[n]){
      source[n]=p;queue[size++]=n
    }
  }
  if(!source[g])return null
  let dir=0
  const path=[]
  for(let p=g;p>=0;p=source[p]){
    if(p===s||p-source[p]!==dir)path.push(point(p))
    dir=p-source[p]
  }
  return path.reverse()
}

export function signage(pkg,site,props,doors,blocks,here,world){
  const signs=pkg.objects.filter(o=>o.mesh==='br/directory@1')
  if(!signs.length)return
  const way={current:null}
  for(const o of signs){
    const i=pkg.street.houses.findIndex(h=>h.id===o.door[0])
    const target=doors.find(d=>d.slot.startsWith('place.'+i+'.'+o.door[1]+'.'))
    const prop=props.find(p=>p.creatorId===o.id)
    if(!prop)continue
    prop.guide={
      available:!!target,
      get mode(){return way.current?.id===o.id?way.current.mode:null},
      use(player,route,notify){
        if(!target)return
        const mode=route?'route':'marker'
        if(this.mode===mode||this.mode==='route'){
          way.current=null;notify('Entrance marker cleared',1150);return
        }
        const goal=here(target.x+target.nx*1.08,target.z+target.nz*1.08)
        const path=route?doorPath(site,blocks,here(player.x,player.z),goal):null
        if(route&&!path){notify('No clear walking route here',1300);return}
        way.current={id:o.id,mode,goal:world(...goal),path:path?.map(p=>world(...p))}
        notify((route?'Walk marked':'Entrance marked')+' on the minimap',1550)
      }
    }
  }
  way.paint=(ctx,player,k)=>{
    const dest=way.current
    if(!dest)return
    const [x,z]=dest.goal,u=(x-player.x)*k,v=(z-player.z)*k
    const distance=Math.hypot(u,v)
    if(distance<1.6*k){way.current=null;return}
    const scale=Math.min(1,111/distance)
    ctx.save()
    if(dest.path){
      ctx.beginPath()
      for(const [a,b] of dest.path)ctx.lineTo((a-player.x)*k,(b-player.z)*k)
      ctx.lineJoin='round';ctx.lineCap='round'
      ctx.strokeStyle='#49372b';ctx.lineWidth=7;ctx.stroke()
      ctx.strokeStyle='#ffcb53';ctx.lineWidth=3.7;ctx.stroke()
    }
    ctx.beginPath();ctx.arc(u*scale,v*scale,8,0,Math.PI*2)
    ctx.fillStyle='#ffbd30';ctx.strokeStyle='#2d2117';ctx.lineWidth=3
    ctx.fill();ctx.stroke()
    ctx.beginPath();ctx.arc(u*scale,v*scale,2.4,0,Math.PI*2)
    ctx.fillStyle='#2d2117';ctx.fill()
    ctx.restore()
  }
  return way
}
