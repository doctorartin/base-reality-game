import assert from 'node:assert/strict'
import {xz,es} from '../../src/malmo/places.js'
import {proximity,distanceLabel,cuePose} from '../../src/malmo/proximity.js'

const square=(x,y,n=10)=>[[x,y],[x+n,y],[x+n,y+n],[x,y+n]].map(p=>xz(...p))
const remote=square(-20000,45000)
const area=(id,ring)=>({regional:true,meta:{id},ring})
const near=proximity([area('north',square(100,-1010)),area('farther',square(105,-1200)),
   {regional:false,meta:{id:'not-connected'},ring:square(100,-50)}],remote)
const hidden=new Set()
function check(target,m,degrees,key){
  const radians=degrees*Math.PI/180
  assert.ok(Math.abs(target.metres-m)<1e-6)
  assert.ok(Math.abs(Math.cos(target.angle-radians)-1)<1e-9)
  assert.equal(target.meta?.id,key)
}
check(near(...xz(105,0),hidden),1000,0,'north')
hidden.add('north')
check(near(...xz(105,0),hidden),1190,0,'farther')
hidden.clear()
check(near(...xz(99,-1005)),1,90,'north')  // final edge
check(near(...xz(209,-1005)),99,-90,'north')
check(near(...xz(104,-1050)),40,180,'north')
check(near(...xz(113,-996)),5,-Math.atan2(3,4)*180/Math.PI,'north')
check(proximity([],square(-100,-100))(...xz(-95,100)),190,0,undefined)

// Check the spatial index against an independent brute-force calculation.
// The closer place might have its centre or pin much further away.
const rows=Array.from({length:5000},(_,i)=>{
  const x=i%100*94,y=Math.floor(i/100)*90,n=10+i%70
  return {...area(String(i),square(x,y,n)),x,y,n}
})
const search=proximity(rows,remote)
for(let i=0;i<240;i++){
  const e=i*137%100*94+87,s=i*137%50*90+85
  let best=Infinity
  for(const {x,y,n} of rows){
    const dx=Math.max(x-e,0,e-x-n),dy=Math.max(y-s,0,s-y-n)
    best=Math.min(best,Math.hypot(dx,dy))
  }
  const hit=search(...xz(e,s)),[x,y]=es(hit.x,hit.z)
  assert.ok(Math.abs(hit.metres-best)<1e-6)
  assert.ok(Math.abs(Math.hypot(e-x,s-y)-best)<1e-6)
}

assert.deepEqual([.2,1.9,500,999,999.5,1000,1050,5000,10500,NaN,-1,Infinity].map(distanceLabel),
  ['1 m','2 m','500 m','999 m','1 km','1 km','1.1 km','5 km','10.5 km','','',''])
for(const d of [70,72,80,84,93.6,110])for(const w of [30,49,62])for(let i=0;i<360;i++){
  const {x,y,topMap,near}=cuePose(i*Math.PI/180,d,w)
  const r=d*.5,icon=near?23:29
  assert.ok(Math.abs(x)+w/2<=r+6.5)
  assert.ok(Math.abs(y)+10<=r)
  assert.ok(Math.abs(y)>=18)
  assert.ok((topMap?-y:y)+10<=r-icon-2||x+w/2<=r-icon-2)
}
console.log('PASS regional bearings, exact edges, refresh after failure, 5000 footprints, distance thresholds and 6480 compact HUD layouts')
