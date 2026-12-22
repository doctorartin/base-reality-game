// First-party geometry for the bundled pilot only. Keep contributor parcel
// coordinates, bytes, revision and scope unchanged. The apron ends at the
// planted edge, the cross-lane sett strip and the two opposing front walls.
export function streetEdge(unit){
  const [ox,oz]=unit.center,L=Math.hypot(9.6,15.7),ux=-9.6/L,uz=15.7/L
  const project=([x,z])=>[(x-ox)*ux+(z-oz)*uz,(x-ox)*uz-(z-oz)*ux]
  const world=(u,v,y=0)=>[ox+ux*u+uz*v,y,oz+uz*u-ux*v]
  const xz=([u,v])=>{const [x,,z]=world(u,v);return [x,z]}
  const [a,b,c,d]=unit.context.map(part=>part.road.map(project))
  const south=a[1],north=d[1],line=b[1][0]
  const hedge=[[south[0],-6.8],[line,-6.8]]
  const lane=[hedge[1],[19.4,-6.8]]
  const corner=[19.4,-4.9],bend=[33.6,-3.2],end=[55.2,1.7]
  const stop=[north[0],bend[1]+(end[1]-bend[1])*(north[0]-bend[0])/(end[0]-bend[0])]
  const walls=[lane[1],corner,bend,stop]
  const edge=[...hedge,...walls]
  const anchor=i=>unit.corners.findIndex(([x,z])=>{
    const [a,b]=unit.context[i].road[1]
    return x===a&&z===b
  })
  const first=anchor(3),last=anchor(0)
  if(first<0||last<=first)throw Error('Street end anchors changed')
  return {world,project,ux,uz,hedge,lane,walls,stop,
    corners:[...unit.corners.slice(first,last+1),...edge.map(xz)],
    pavers:[south,b[1],hedge[1],hedge[0]],
    setts:[b[1],c[1],north,...edge.slice(1).reverse()]}
}

// Cover thin oblique walls with short AABBs. The movement solver already
// expands them by the actor radius. Avoid blocking the whole diagonal box.
export function frontageCollision(world,barriers){
  return function segment([u,v],[s,t],width,height){
    const start=barriers.length
    const [x,,z]=world(u,v),[a,,b]=world(s,t)
    const count=Math.max(1,Math.ceil(Math.hypot(s-u,t-v)/.24))
    const dx=(a-x)/count,dz=(b-z)/count
    for(let i=0;i<count;i++)barriers.push({x:x+(i+.5)*dx,z:z+(i+.5)*dz,
      w:Math.abs(dx)+width,d:Math.abs(dz)+width,h:height})
    return barriers.slice(start)
  }
}
