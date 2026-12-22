// Clip each mapped road ribbon to the triangulated survey, including
// concave lots. Both neighbours use the same centreline and curb offsets.
export function roadsAtBoundary(zone,triangles,face){
  const ring=zone.boundary
  const side=([x,z],[u,v],[p,q])=>(u-x)*(q-z)-(v-z)*(p-x)
  const facets=triangles.map(ids=>ids.map(i=>ring[i]))
  for(const [,path] of zone.roads||[]){
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],[u,v]=path[i]
      const len=Math.hypot(u-x,v-z)
      if(len<.1)continue
      const nx=(z-v)/len,nz=(u-x)/len
      const offset=(x,z,k)=>[x+nx*k,z+nz*k]
      const rect=[offset(x,z,3.55),offset(x,z,-3.55),offset(u,v,-3.55),offset(u,v,3.55)]
      for(const tri of facets){
        const sign=Math.sign(side(...tri))
        let poly=rect
        for(let j=0;j<3&&poly.length;j++){
          const input=poly,a=tri[j],b=tri[(j+1)%3]
          poly=[]
          for(let k=0;k<input.length;k++){
            const p=input[k],q=input[(k+1)%input.length]
            const s=side(a,b,p)*sign,t=side(a,b,q)*sign
            if(s>=0)poly.push(p)
            if((s<0)!==(t<0))poly.push(p.map((c,i)=>c+(q[i]-c)*s/(s-t)))
          }
        }
        if(poly.length>=3)face('roadMap',0xffffff,poly.map(([x,z])=>[x,.002,z]))
      }
    }
  }
}
export function containsPoint(ring,[x,z]){
  let inside=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[u,v]=ring[j]
    if((b>z)!==(v>z)&&x<a+(u-a)*(z-b)/(v-b))inside=!inside
  }
  return inside
}
export function findLanding(corners,barriers,door,toward){
  const target=door?[door.x+door.nx*3,door.z+door.nz*3]:toward
  const clear=([x,z])=>containsPoint(corners,[x,z])&&
    !barriers.some(b=>Math.abs(b.x-x)<b.w/2+.63&&Math.abs(b.z-z)<b.d/2+.63)
  for(const point of [target,toward])if(clear(point))return point
  for(let r=1;r<22;r++)for(let i=0;i<20;i++){
    const p=[target[0]+r*Math.sin(i*Math.PI/10),target[1]+r*Math.cos(i*Math.PI/10)]
    if(clear(p))return p
  }
  for(const [x,z] of corners)for(const d of [1,2,4,8])for(let i=0;i<12;i++){
    const p=[x+d*Math.sin(i*Math.PI/6),z+d*Math.cos(i*Math.PI/6)]
    if(clear(p))return p
  }
}
