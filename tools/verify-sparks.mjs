// Run with node tools/verify-sparks.mjs. Inspect the render batch without a GPU.
import assert from 'node:assert/strict'
import * as T from 'three'
import {tracks} from '../src/drive-effects.js'

function sweep(fps,speed,side,slices=1){
  const scene=new T.Scene(),ink=tracks(scene,()=>2),batch=ink.sparks
  const m={x:0,z:0},data=batch.instanceMatrix.array
  assert(batch.isInstancedMesh&&batch.geometry.index.count===6)
  assert(batch.material.depthTest&&!batch.material.depthWrite)
  const counts=[]
  for(let i=0;i<fps;i++){
    m.x=i*speed/fps
    // A flat face and the rounded probe of a mapped wall. Contacts
    // can be separated by a few ticks or repeat within a single frame.
    if(i%(fps/20)===0){
      const q=side<0?{nx:0,nz:side,x:m.x,z:side}:
        {nx:0,nz:side,probeX:m.x,probeZ:0,radius:1,x:m.x+2,z:5}
      for(let j=0;j<slices;j++)ink.scrape(m,q,-side*speed)
    }
    ink.advance(1/fps,m)
    assert.equal(batch.instanceMatrix.array,data)
    assert(batch.visible&&batch.count>0&&batch.count<=48)
    counts.push(batch.count)
    let gap=Infinity
    for(let j=0;j<batch.count*16;j+=16){
      const x=data[j+12],y=data[j+13],z=data[j+14]
      assert(data[j]*speed<0,'trail must oppose travel')
      assert(y>=2&&side*z<1,'stay above road and clear of wall')
      gap=Math.min(gap,Math.abs(m.x-x))
    }
    assert(gap<1.3*Math.abs(speed)/fps+.001,'continuous at moving contact')
  }
  assert(data.every(Number.isFinite))
  m.z=-side
  ink.advance(.04,m)
  assert(batch.visible,'natural cooling after leaving the wall')
  ink.advance(.36,m)
  assert(!batch.visible&&!batch.count)
  ink.scrape(m,{x:0,z:1,nx:0,nz:1},2.9)
  ink.advance(1/fps,m)
  assert(!batch.count,'no shower at walking pace')
  ink.scrape(m,{x:0,z:1,nx:0,nz:1},20)
  ink.advance(1/fps,m)
  assert(batch.count)
  ink.reset()
  ink.advance(1/fps,m)
  assert(!batch.visible&&!batch.count)
  return counts
}

for(const fps of [20,60,120])for(const side of [-1,1]){
  const fast=sweep(fps,29,side)
  assert.deepEqual(fast,sweep(fps,29,side,5))
  assert(fast.at(-1)>sweep(fps,-6,side).at(-1))
}
console.log('PASS continuous pooled scrape trails on both faces, reverse, speed, substeps, separation and reset')
