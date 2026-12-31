// North-up radar guidance is deliberately independent of the mesh cache.
// A destination many streets away should not need a download to be found.
import {bearing,ring as town,scale} from './places.js'
import {bounds2} from '../creator/contours.js'

function boxDistance(node,x,z){
  const dx=Math.max(node.l-x,0,x-node.r),dz=Math.max(node.t-z,0,z-node.b)
  return dx*dx+dz*dz
}
function index(rows){
  let l=Infinity,t=l,r=-l,b=r
  for(const a of rows){
    l=Math.min(l,a.l);t=Math.min(t,a.t);r=Math.max(r,a.r);b=Math.max(b,a.b)
  }
  if(rows.length<=6)return {l,t,r,b,rows}
  const split=rows.length>>1
  rows.sort(r-l>b-t?(a,b)=>a.l+a.r-b.l-b.r:(a,b)=>a.t+a.b-b.t-b.b)
  return {l,t,r,b,left:index(rows.slice(0,split)),right:index(rows.slice(split))}
}

// Project onto every candidate edge, including the closing edge. A centroid,
// pin or staging rectangle can be a long way from the first built street.
export function proximity(rows,core=town){
  const areas=[]
  function add(ring,meta){
    const [l,t,r,b]=bounds2(ring)
    areas.push({l,t,r,b,ring,meta})
  }
  add(core,null)
  for(const row of rows)if(row.regional)add(row.ring,row.meta)
  const root=index(areas)
  return function nearest(x,z,failed){
    let best=Infinity,hit
    function visit(node){
      if(boxDistance(node,x,z)>=best)return
      if(!node.rows){
        const {left:a,right:b}=node
        if(boxDistance(a,x,z)<boxDistance(b,x,z)){visit(a);visit(b)}
        else{visit(b);visit(a)}
        return
      }
      for(const row of node.rows){
        if(boxDistance(row,x,z)>=best||row.meta&&failed?.has(row.meta.id))continue
        const ring=row.ring
        for(let i=0,j=ring.length-1;i<ring.length;j=i++){
          const a=ring[j],b=ring[i],dx=b[0]-a[0],dz=b[1]-a[1]
          const u=Math.min(1,Math.max(0,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
          const px=a[0]+u*dx,pz=a[1]+u*dz,d=(px-x)**2+(pz-z)**2
          if(d<best){
            best=d
            hit={x:px,z:pz,meta:row.meta}
          }
        }
      }
    }
    visit(root)
    if(!hit)return
    hit.metres=Math.sqrt(best)/scale
    hit.angle=Math.atan2(hit.x-x,z-hit.z)+bearing
    return hit
  }
}

export function distanceLabel(m){
  if(!Number.isFinite(m)||m<0)return ''
  // A rounded 0 m would look like arrival while still in the unbuilt layer.
  if(m<999.5)return Math.max(1,Math.round(m))+' m'
  return Math.round(m/100)/10+' km'
}

// Keep the arrow on the true bearing. The number can move inwards a
// little to clear the screen edge and the blue player in the centre.
export function cuePose(angle,diameter,wide){
  const u=Math.sin(angle),v=-Math.cos(angle),r=diameter*.5
  const near=diameter<84,half=wide*.5,icon=near?23:29
  const limit=r-14,cap=Math.max(0,r+4-half)
  const y=Math.round((v>0?1:-1)*Math.max(18,Math.abs(v)*limit))
  // Project the label onto the bearing so the pointer stays outside
  // its text, including long diagonals on short landscape screens.
  const room=(r-1-Math.abs(v)*(Math.abs(y)+8))/Math.max(.001,Math.abs(u))-half+3
  const x=Math.round(Math.sign(u)*Math.max(-cap,Math.min(cap,Math.abs(u)*limit,room)))
  // On the smallest dials the number can span almost the full width.
  // Keep the map glyph in the free corner of the same single button.
  const topMap=y>0&&x+half>r-icon-4
  const cover=y<0&&y-10<23-r&&Math.abs(x)<half+11
  return {x,y,topMap,cover,near}
}
