// Compose flat street finishes once, at mount, in the local metre frame.
// Every vertical interval belongs to just one material. A deeper Z buffer
// alone can't resolve coplanar road bends, repeated lawns or cut paving.
// Geometry for ownership, contacts and the original package stays untouched.
const {min,max,abs}=Math
const eps=1e-7
const value=(e,x)=>x===e.l?e.a:x===e.r?e.b:e.a+(x-e.l)*e.slope
const order=(a,b)=>a.z-b.z||a.id-b.id
function sweep(rows,level){
  const edges=[],events=[]
  for(const row of rows){
    if(row.detail>level)continue
    row.live=false
    for(const ring of row.rings)for(let i=0;i<ring.length;i++){
      let [l,a]=ring.at(i-1),[r,b]=ring[i]
      if(l>r){const t=l;l=r;r=t;const u=a;a=b;b=u}
      if(r-l<eps)continue
      edges.push({l,a,r,b,slope:(b-a)/(r-l),row,id:edges.length})
    }
  }
  // Skip fine decorative paint first on extreme submissions. Bound both
  // the comparisons and generated strips, including coincident inputs.
  if(edges.length>5400)return
  edges.sort((a,b)=>a.l-b.l)
  let attempts=0
  for(let i=0;i<edges.length;i++){
    const a=edges[i]
    events.push(a.l,a.r)
    for(let j=i+1;j<edges.length&&edges[j].l<a.r;j++){
      if(++attempts>380000)return
      const b=edges[j],d=a.slope-b.slope
      if(abs(d)<1e-10)continue
      const x=b.l+(b.a-value(a,b.l))/d
      if(x>b.l+eps&&x<min(a.r,b.r)-eps)events.push(x)
    }
  }
  events.sort((a,b)=>a-b)
  const blocks=[],open=[],filled=[]
  let prev,at=0,work=0
  for(const end of events){
    if(prev==null){prev=end;continue}
    if(end-prev<eps)continue
    const mid=(prev+end)*.5
    for(let j=open.length-1;j>=0;j--)if(open[j].r<=mid)open.splice(j,1)
    while(at<edges.length&&edges[at].l<mid){
      const edge=edges[at++]
      if(edge.r>mid)open.push(edge)
    }
    if((work+=open.length)>530000)return
    for(const e of open)e.z=value(e,mid)
    open.sort(order)
    let top,low
    for(const edge of open){
      const q=edge.row
      q.live=!q.live
      if(q.live){
        let j=filled.length
        while(j&&filled[j-1].rank>q.rank)j--
        filled.splice(j,0,q)
      }else filled.splice(filled.lastIndexOf(q),1)
      const next=filled.at(-1)
      if(top===next)continue
      if(top&&edge.z-low.z>eps){
        // Carry both boundaries until either actually changes. Tiny
        // drains on the other side of the block don't split this face.
        const last=low.block
        if(last&&last.high===edge&&last.end===prev&&last.row===top)last.end=end
        else{
          low.block={low,high:edge,prev,end,row:top}
          blocks.push(low.block)
          if(blocks.length>18000)return
        }
      }
      low=edge;top=next
    }
    if(filled.length)return
    prev=end
  }
  return blocks
}

export function groundCover(){
  const rows=[]
  // Priority follows the existing surface order. Equal levels retain the
  // later finish deterministically, even on duplicated old package data.
  function surface(rings,y,color,tile=-1,sx=5,sz=sx,_origin,detail=0){
    rows.push({rings,y,color,tile,sx,sz,detail,rank:y*1e6+rows.length*1e-6})
  }
  function finish(batch,ground=.002){
    const blocks=sweep(rows,2)??sweep(rows,1)??sweep(rows,0)
    if(!blocks){
      // Only the most complex masks need the original drawing path. Never
      // reject a previously valid place or modify the playable mask.
      for(const p of rows)if(!p.detail)batch.surface(p.rings,p.y,p.color,p.tile,p.sx,p.sz)
      return false
    }
    for(const {low,high,prev:l,end:r,row:q} of blocks){
      const a=value(low,l),b=value(low,r),c=value(high,r),d=value(high,l)
      const ring=[[l,a],[r,b]]
      if(c-b>eps)ring.push([r,c])
      if(d-a>eps)ring.push([l,d])
      if(ring.length>2)batch.surface([ring],ground,q.color,q.tile,q.sx,q.sz)
    }
    return true
  }
  return {surface,finish}
}
