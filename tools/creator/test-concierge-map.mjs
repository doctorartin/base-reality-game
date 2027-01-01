// Public footprint visibility is a drawing choice, never a new claim.
import assert from 'node:assert/strict'
import {Viewport} from '../../src/viewport.js'
import {paintCoverage} from '../../src/creator/coverage-map.js'
import {areaCrossings} from '../../src/creator/crossings.js'
import {cityLabels} from '../../src/creator/city-index.js'

function paint(point,scale,places,atlas={cities:{}}){
  const paths=[],dots=[]
  const v=new Viewport(390,594,point,scale)
  const c={save(){},restore(){},beginPath(){},closePath(){},fill(){},stroke(){},lineTo(x,y){paths.push([x,y])},arc(x,y,r){dots.push([x,y,r])}}
  paintCoverage(c,v,atlas,places)
  return {paths,dots,v}
}
const pin=[12.9868776,55.5991451]
function footprint([x,y]){
  return {kind:'area',mark:[x,y],ring:[[x-.00035,y+.00022],[x+.00035,y+.0002],[x+.0001,y-.00038],[x-.00036,y-.00028]]}
}
const publicRow=footprint(pin)
for(const scale of [.035,.5,1.25,4,9,29,30,55,90,600,3000,40000,100000]){
  const {paths,dots,v}=paint(pin,scale,[publicRow])
  if(scale<=4){
    assert.equal(paths.length,publicRow.ring.length)
    for(const [i,p] of paths.entries()){
      const q=v.project(publicRow.ring[i])
      assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])<.00001)
    }
  }else{
    assert.equal(paths.length,0)
    assert.equal(dots.length,1)
    assert.ok(Math.hypot(dots[0][0]-195,dots[0][1]-297)<.001)
  }
}
for(const scales of [1,1000]){
  const {paths,dots}=paint(pin,scales,[{...publicRow,draft:true},{...publicRow,sample:true},{...publicRow,study:true},
    {...publicRow,kind:'interior'},{...publicRow,protectedOnly:true}])
  assert.equal(paths.length+dots.length,0)
}
const other=footprint([pin[0]+.01,pin[1]])
assert.equal(paint(pin,500,[publicRow,other]).dots.length,2) // centre and cluster core
assert.deepEqual(paint(pin,500,[publicRow,other]).dots.map(q=>q[2]),[8,3.8])
assert.deepEqual(paint(pin,20,[publicRow,other]).dots.map(q=>q[2]),[6.25,6.25])
const antimeridian=footprint([179.99985,40])
const east=paint([-179.99996,40],1,[antimeridian])
assert.equal(east.paths.length,4)
assert.ok(east.paths.every(([x,y])=>x>90&&x<260&&y>200&&y<400))
const native={cities:{a:{geo:[pin,[pin[0]+.00001,pin[1]],[pin[0],pin[1]+.00001]],outline:[[0,0],[100,0],[100,100],[0,100]]}}}
assert.equal(paint(pin,1,[],native).paths.length,4)
assert.equal(paint(pin,5000,[],native).dots.length,1)
assert.equal(cityLabels([{id:1,name:'A',ll:pin}],[publicRow],[])[0].status,'Partial')

const arrive=areaCrossings()
let x=0,events=[]
function roll(key,n=6,speed=.38){
  for(let i=0;i<n;i++){
    const change=arrive(x+=speed,0,.022,key)
    if(change&&change!=='reset')events.push(change)
  }
}
roll('preview')
roll('unbuilt',1) // edge jitter
roll('preview')
roll('unbuilt')
roll('preview')
roll('public')
roll('unbuilt')
roll('pending',15)
roll('public')
roll('preview')
roll('preview')
x+=100
roll('public') // explicit change of spawn
roll('unbuilt',18,0)
assert.deepEqual(events,['unbuilt','preview','public','unbuilt','public','preview','unbuilt'])
console.log('PASS public outlines, tiny areas, regional clusters, date line, native areas, privacy and mounted crossing changes')
