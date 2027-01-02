// Compare the actual drawing order of the opaque road, plaza and verge
// finishes against the intended visible paint at independent points.
import assert from 'node:assert/strict'
import {groundCover} from '../../src/creator/ground-cover.js'
import {bounds2,signed} from '../../src/creator/contours.js'
const {abs,sin,cos}=Math
let state=234275
const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
const box=(x,z,w,d,a=0)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+i*w*cos(a)-j*d*sin(a),z+j*d*cos(a)+i*w*sin(a)])
function inRing(r,x,z){
  let keep=false
  for(let i=0;i<r.length;i++){
    const [a,b]=r[i],[u,v]=r.at(i-1)
    if((b>z)!==(v>z)&&x<a+(u-a)*(z-b)/(v-b))keep=!keep
  }
  return keep
}
const inside=({rings},x,z)=>rings.reduce((q,r)=>inRing(r,x,z)!==q,false)
function check(rows,area,n){
  const cover=groundCover(),out=[]
  for(const {rings,tint,y} of rows)cover.surface(rings,y,tint,1,2.51)
  assert(cover.finish({surface(rings,y,tint,tile,sx,sz){
    assert.equal(tile,1);assert.equal(sx,2.51);assert.equal(sz,sx)
    assert(rings.every(r=>r.flat().every(Number.isFinite)))
    const [l,t,r,b]=bounds2(rings[0])
    out.push({rings,tint,l,t,r,b})
  }}),'bounded sweep')
  assert(abs(area-out.reduce((s,q)=>s+abs(signed(q.rings[0])),0))<.0002,'union area')
  rows.sort((a,b)=>a.y-b.y)
  for(let i=0;i<n;i++){
    const x=random()*50-25,z=random()*50-25
    const expected=rows.findLast(q=>inside(q,x,z))
    const visible=out.filter(q=>q.l<x&&q.r>x&&q.t<z&&q.b>z&&inside(q,x,z))
    assert.equal(visible.length,expected?1:0,'paint count at '+x+', '+z)
    if(expected)assert.equal(visible[0].tint,expected.tint)
  }
  return out.length
}
const base={rings:[box(0,0,25,25)],tint:300,y:0}
const lake={rings:[box(0,0,22,22),box(1,-2,8,5,.78).reverse()],tint:1,y:.002}
check([base,lake],2500,750)
check([lake],22*22*4-8*5*4,750)
check([base,base,{rings:[box(0,0,25,25).reverse()],tint:123,y:0}],2500,240)
let peak=0
for(let k=0;k<36;k++){
  const rows=[base,lake]
  for(let j=0;j<16;j++){
    const p=box(random()*10-5,random()*10-5,15.3,random()*4+.015,random()*3.1)
    rows.push({rings:[j%2?p:p.reverse()],tint:j+10,y:.002+.001*(j%4)})
  }
  peak=Math.max(peak,check(rows,2500,400))
}
console.log('PASS single visible finish, overdraw, holes, crossed roads and bends, 16,140 ground samples, peak polygons',peak)


// Run the renderer's real index cuts against a crossing, a concave
// footprint, and two coincident mounts removed in different orders.
{
  const {Group,MeshStandardMaterial}=await import('three')
  const {Batch}=await import('../../src/stockholm/geometry.js')
  const {groundCuts}=await import('../../src/malmo/ground-cuts.js')
  const mats={ink:new MeshStandardMaterial()},parent=new Group(),batch=new Batch(mats)
  const style=[0xfffcf4,1,5.6,4.2]
  for(const x of [-10,10])batch.surface([box(x,0,10,20)],-.04,...style)
  batch.finish(parent,'street')
  const slab=parent.children[0],raw=slab.geometry.index.array
  const make=(i,l)=>({l,t:-20,r:l+20,b:20,ids:raw.slice(i,i+6)})
  const left=make(0,-20),right=make(6,0),cells=[left,right]
  const a=[[-12,-9],[3,-9],[3,3],[-2,3],[-2,11],[-12,11]]
  const b=box(11,6,6,7,.21)
  let refresh=0
  const add=groundCuts(slab,cells,mats,[{start:0,name:'paving',style}],()=>refresh++)
  function verify(...cuts){
    const polygons=[]
    function include(mesh,ids=mesh.geometry.index.array){
      const {position,uv}=mesh.geometry.attributes
      const row=i=>{
        const k=ids[i],x=position.getX(k),z=position.getZ(k)
        assert(abs(uv.getX(k)-x/5.6)<.00001&&abs(uv.getY(k)+z/4.2)<.00001)
        return [x,z]
      }
      for(let i=0;i<ids.length;i+=3)polygons.push([row(i),row(i+1),row(i+2)])
    }
    for(const c of cells)include(slab,c.trimmed||c.ids)
    for(const m of slab.children)include(m)
    const remaining=polygons.reduce((sum,p)=>sum+abs(signed(p)),0)
    const delta=1600-remaining-cuts.reduce((s,c)=>s+abs(signed(c)),0)
    assert(abs(delta)<.0002,'uncovered square metres '+delta)
    for(let i=0;i<1500;i++){
      const x=random()*40-20,z=random()*40-20
      assert.equal(polygons.filter(p=>inRing(p,x,z)).length,cuts.some(p=>inRing(p,x,z))?0:1)
    }
  }
  verify()
  const releaseA=add(a),repeatA=add(a)
  verify(a)
  const edge=left.edge,releaseB=add(b)
  assert.equal(edge,left.edge)
  verify(a,b)
  releaseA();releaseA();verify(a,b)
  repeatA();verify(b)
  releaseB();verify()
  assert.equal(refresh,6)
  for(const sign of [-1,1]){
    const ring=box(0,0,41,2.1,.385)
    if(sign===1)ring.reverse()
    const restore=add(ring)
    for(const c of cells)assert(c.trimmed&&c.edge)
    restore()
    const coastline=Array.from({length:42},(_,i)=>{
      const r=i%2?15:9,a=sign*i*Math.PI/21
      return [cos(a)*r,sin(a)*r]
    })
    const undo=add(coastline)
    verify(coastline);undo()
  }
  // An aborted or partially prepared arrival is still plain ground.
  const task=add.prepare(a)
  assert(!task.next().done)
  verify()
  const release=add(b)
  verify(b)
  let step
  do{step=task.next()}while(!step.done)
  verify(b)
  const reverse=step.value()
  verify(a,b)
  release()
  verify(a)
  reverse()
  verify()
  assert.throws(step.value,/already mounted/)
  assert.equal(slab.children.length,0)
  assert(cells.every(c=>!c.trimmed))
  console.log('PASS regional underlay cuts, same-location replacements, UVs, independent unlink, 21000 samples')
}

// Real flush signs and plain plinths. The small sign keeps the finish,
// surrounding masonry remains present, and no moving submesh is modified.
{
  const {visibleParts,visibleTriangles,emitBox}=await import('../../src/creator/mesh-finishes.js')
  const part=(center,size,color)=>({shape:'box',center,size,color})
  const big=part([0,1,0],[4,2,2],'#606060')
  const small=part([.4,1.2,.9],[.8,.5,.2],'#336622')
  const original=[big,small]
  const copy=structuredClone(original)
  const [wall,sign]=visibleParts(original)
  assert.deepEqual(copy,original)
  assert.equal(visibleParts([{...big,bone:'leaf'},small])[0].faces,undefined)
  assert.equal(visibleParts([small,big]).find(q=>q.color===big.color).faces.get(5).length,4)
  assert.equal(sign,small)
  assert.equal(visibleParts([small,{...small,color:'#ABCDEF'}]).length,1)
  assert.equal(visibleParts([big,{...small,center:[.4,1.2,.92]}])[0],big)
  const list=[]
  emitBox(wall,(v,n,s)=>list.push({n,s,v:v.map((t,k)=>t*big.size[k]+big.center[k])}))
  let exposed=0
  for(let j=0;j<list.length;j+=3){
    const {v:a,n,s}=list[j],b=list[j+1].v,c=list[j+2].v,u=(n+1)%3,v=(n+2)%3
    const area=((b[u]-a[u])*(c[v]-a[v])-(c[u]-a[u])*(b[v]-a[v]))*.5
    assert(area*s>0)
    if(n===2&&s===1)exposed+=area
  }
  assert(abs(exposed-7.6)<.00001)
  const vertices=[[0,0,0],[1,0,0],[0,1,0],[0,0,0,3,2]]
  const faces=[[0,1,2,'stone'],[3,2,1,'lime']]
  assert.deepEqual(visibleTriangles({vertices,faces}),[faces[1]])
  console.log('PASS single visible mesh finish, winding, material scope, face deduplication and input preservation')
}
