// Fixed public return on the existing Skeppsbron paving slots. This lower
// layer cannot be changed by a contributor. Legacy paving may cover it.
export const promenade=[
  [-107,-2.250215323300486,-94.2714853429068,16],
  [-179,16,-94.2714853429068,21]
]
export const onPromenade=([x,z])=>promenade.some(([l,t,r,b])=>x>=l&&x<=r&&z>=t&&z<=b)

// The public return and beyond it, background scenery. Grade stays below any older
// imported paving. The two mapped lots are background edges, with estimated
// window spacing and height. Neither gets a spawn or a completion claim.
import context from './post-context.json' with {type:'json'}
export function drawPostContext(face){
  for(const [kind,...points] of context.panels){
    const road=kind===1
    face(road?'roadMap':'pavement',points.map(([x,z])=>[x,-.012,z]),kind===2?0xd4cdb9:0xffffff,
      points.map(([x,z])=>road?[(x+53)/7.2,(z-13.69)/7.2]:[(x+53.5)/4.8,(36.9-z)/4.8]))
  }
  // The mapped road does not extend to both lot lines. Hide the flat
  // atlas lettering in the residual verge between the facing walls only.
  const [a,b]=context.front
  const verge=[a[2],a[3],b[3],b[0]]
  face('pavement',verge.map(([x,z])=>[x,-.017,z]),0xb2ada7,
    verge.map(([x,z])=>[(x+53.5)/4.8,(36.9-z)/4.8]))
  for(const [n,lot] of context.front.entries()){
    const top=n?24:18
    face('trim',lot.map(([x,z])=>[x,top,z]),0x626568,lot)
    for(let i=0;i<lot.length;i++){
      const [x,z]=lot[i],[u,v]=lot[(i+1)%lot.length],dx=u-x,dz=v-z
      const w=Math.hypot(dx,dz)
      const point=(t,y,d)=>[x+(dx*t-dz*d)/w,y,z+(dz*t+dx*d)/w]
      function strip(k,a,b,y,h,d,tint){
        face(k,[point(a,y,d),point(b,y,d),point(b,h,d),point(a,h,d)],tint,[[0,0],[w/4,0],[w/4,top/4],[0,top/4]])
      }
      strip(n?'trim':'brick',0,w,-.2,top,0,n?0xb7b9b8:0xe9c1ae)
      if(i>2&&i!==lot.length-1)continue
      const bays=Math.round(w/(n?4.7:3.9))
      for(let j=0;j<top-2;j+=4){
        strip('trim',0,w,j+.3,j+.62,.085,0x8c867e)
        for(let l=0;l<bays;l++){
          const mid=(l+.5)*w/bays,half=n?2:1.28
          strip('trim',mid-half,mid+half,j+1,j+3.45,.06,(l+j)%5?0x40525c:0x687579)
          strip('trim',mid-.065,mid+.065,j+1,j+3.45,.1,0x9ca5a6)
        }
      }
      strip('trim',0,w,top-.4,top,.18,0x666d6e)
    }
  }
}
