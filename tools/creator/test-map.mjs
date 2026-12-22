// Exercise independent, out-of-order image delivery without a tile service.
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {Viewport} from '../../src/viewport.js'
import {regionAt} from '../../src/creator/reference.js'
import {regionalLayer} from '../../src/map-layers.js'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {streetTiles} from '../../src/creator/street-tiles.js'
import {evidence} from '../../src/creator/evidence.js'

for(const [w,h] of [[412,530],[1120,744]]){
  const images=[],mat=streetTiles(()=>{const image={naturalWidth:256};images.push(image);return image})
  const view=new Viewport(w,h,[12.92,55.55],16)
  const frame=(settled=true)=>mat.frame(view,()=>{},settled)
  const paint=f=>{
    const rows=[]
    f.paint({drawImage(img,x,y,w,h){rows.push({src:img.src,x,y,w,h})}})
    return rows
  }
  frame(false)
  await wait(142)
  assert.equal(images.length,0)
  const settle=async()=>{
    const n=images.length
    frame();await wait(150)
    return images.slice(n)
  }
  const start=await settle()
  assert(start.length>1)
  assert(start.every(o=>o.referrerPolicy==='origin'&&o.src.startsWith('https://tile.openstreetmap.org/')))
  for(const img of start)img.onload()
  const visible=paint(frame())
  assert.equal(visible.length,start.length)
  // Partial incoming zoom. No first-tile handover. All the old coverage
  // must be reprojected to the new zoom, under the same geographical pin.
  view.move(.5)
  const next=await settle()
  assert(next.length>1)
  for(const img of next.slice(1).reverse()){
    img.onload()
    const f=frame()
    assert(f.covered&&!f.complete&&f.pending)
    const retained=paint(f)
    assert(retained.every(o=>visible.some(v=>v.src===o.src)))
    assert(Math.abs(retained[0].w-visible[0].w*2)<.5)
  }
  next[0].onerror()
  const broken=frame()
  assert(broken.failed===1&&broken.covered)
  mat.retry()
  const retry=await settle()
  assert(frame().retrying&&frame().covered)
  assert.deepEqual(retry.map(q=>q.src),[next[0].src])
  retry[0].onload()
  assert(frame().complete&&!frame().retrying)
  const live=paint(frame())
  assert(live.every(o=>next.some(v=>v.src===o.src)))
  const n=images.length
  for(let i=0;i<10;i++){
    view.move(2);assert(frame().complete)
    view.move(.5);assert.deepEqual(paint(frame()),live)
  }
  assert.equal(images.length,n)
  // If the larger viewport was never loaded, preserve useful overlap.
  view.move(4)
  const incomplete=frame(false)
  assert(incomplete.partial&&!incomplete.covered&&paint(incomplete).length)
  view.go([10.75,59.9135],16)
  assert.deepEqual(paint(frame(false)),[])
  // Move while a request is pending. Responses from the abandoned
  // viewport cannot repaint over a different city or trigger new fetches.
  const stale=await settle()
  view.go([12.92,55.55],16)
  stale.forEach(q=>q.onload())
  assert.deepEqual(paint(frame()),visible)
  view.go([179.99999,10],45)
  const wrap=await settle()
  wrap.forEach(q=>q.onload())
  assert(frame().complete)
  assert(wrap.some(q=>/\/0\/\d+\.png$/.test(q.src)))
  console.log('PASS',w,'gesture, slow, out of order, fail, retry, exact retained levels, city jump, dateline')
}
// The local extract ends in the reported viewport. Clip every road to it,
// but let the letters continue past the boundary at an in-survey anchor.
{
  const {roads,land}=JSON.parse(gunzipSync(readFileSync(new URL('../../src/malmo.gz',import.meta.url))))
  const view=new Viewport(412,510,[12.92,55.55],16)
  const stack=[],names=[],strokes=[]
  let clipped=false
  const ctx=new Proxy({
    save(){stack.push(clipped)},restore(){clipped=stack.pop()},
    clip(){clipped=true},stroke(){assert(clipped);strokes.push(this.strokeStyle)},
    fillText(name){assert(!clipped);names.push(name)}
  },{get:(o,k)=>o[k]??(()=>{})})
  assert(regionalLayer(ctx,view,{roads,land,canals:[]},true))
  assert(strokes.length>30&&names.length>2)
  assert.equal(stack.length,0)
  assert(!regionAt(view.at([0,255]),true))
  assert(regionAt(view.center,true))
  console.log('PASS clipped local roads, whole labels at the 1 km scale')
}
const rect={bounds:[-18,-18,18,18],mark:[12.92,55.55]}
const inputs={lookup:'openfreemap',vectors:[
  {geometry:'street centreline',name:'A',points:[[-70,0],[100,0]]},
  {geometry:'street centreline',name:'Context',points:[[-70,27],[100,27]]},
  {geometry:'building outline',tags:{render_height:13},points:[[-10,-6],[1,-6],[1,-12],[-10,-12]]},
  {geometry:'building outline',tags:{render_height:5},points:[[24,22],[32,22],[32,30],[24,30]]}
]}
const a=evidence(rect,inputs)
assert.equal(a.lines,1);assert.equal(a.outlines,1)
assert.equal(a.sections.length,2)
assert.deepEqual(a.sections.map(p=>p.from),[[-18,0],[0,0]])
assert.deepEqual(a.sections.at(-1).to,[18,0])
assert.equal(a.ground.verified+a.heights.measured+a.aerial.verified,0)
assert.equal(a.heights.renderHints,1)
assert.equal(evidence(rect,{lookup:'unavailable'}).outlines,null)
assert.equal(evidence(rect,{lookup:'openfreemap',vectors:[]}).outlines,0)
const cover=(extra={})=>evidence({...rect,kind:'area'},{lookup:'regional',vectors:[
  {geometry:'building outline',points:[[-27,-27],[27,-27],[27,27],[-27,27]],...extra}
]})
assert.match(cover().approachWarning,/whole selection/)
assert.equal(cover({tags:{render_min_height:3}}).approachWarning,undefined)
assert.equal(cover({holes:[[[-3,-3],[3,-3],[3,3],[-3,3]]]}).approachWarning,undefined)
assert.equal(cover({points:[[-26,-26],[26,-26],[26,1],[-26,1]]}).approachWarning,undefined)
console.log('PASS in-footprint evidence, estimates, unavailable vs empty, section bounds')
