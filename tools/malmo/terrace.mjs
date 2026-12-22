import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {from} from '../../src/stockholm/geometry.js'
import {xz} from '../../src/malmo/places.js'
import {flights,bankFlight,riser,tread,run,steps,foot} from '../../src/malmo/stair-profile.js'

// Sample both stair profiles, the navigable lower quay and every seat.
// The ordinary game camera must be able to look inland from the water side.
export function checkStairs(nav,data,seats){
  const found=[]
  for(const line of data.banks)for(let i=1;i<line.length;++i){
    const flight=bankFlight(line[i-1],line[i])
    if(flight)found.push(flight)
  }
  assert.equal(new Set(found).size,flights.length,'Unmatched stair / bank')
  assert.equal(found.length,flights.length)
  for(const q of flights){
    const at=(u,v)=>xz(...from(q.x,q.z,q.a,u,v))
    for(const u of q===flights[0]?[17,32.8,43.2,59.7]:[10.7,17.6,29.3,36]){
      let h=0
      for(let j=0;j<=96;j++){
        const v=-run+(run-.48)*j/96
        const p=at(u,v)
        assert(nav.safe(...p),'Blocked stair '+p)
        const y=nav.ground(...p)??0
        assert(y<=h+1e-5&&y>=h-.061,'Discontinuous stair')
        h=y
      }
      assert.equal(h,foot)
      assert(!nav.safe(...at(u,-.124))&&!nav.safe(...at(u,.4)))
      assert.equal(nav.ground(...at(u,-run-.05)),undefined)
      assert(nav.car({length:1.75,bike:true},...at(u,-3),1,0))
    }
    for(let i=0;i<steps;i++){
      const p=at(q.falls[0],-run+(i+.17)*tread)
      assert(!nav.safe(...p),'Cascade collision')
      assert(Math.abs(nav.ground(...p)+riser*(i+.17))<1e-5)
    }
    // A continuous narrow walk serves the seating between the rills
    // and the canal, clear of the vertical exclusion along the water.
    for(let u=q.left+.69;u<q.right-.69;u+=.05){
      assert(nav.safe(...at(u,-.747)),u+' m along lower quay')
    }
  }
  const stones=seats.filter(s=>s.districtProp.kind==='mooring')
  assert.equal(stones.length,11)
  for(const s of stones){
    assert(nav.ground(s.x,s.z)===foot,'Seat disconnected')
    const camera=new Vector3(s.x+Math.sin(s.seat)*4.25,foot+2.25,s.z+Math.cos(s.seat)*4.25)
    const p=camera.clone()
    nav.protect(s.x,foot+1.41,s.z,camera,s.districtProp)
    assert(camera.equals(p),'Short camera over the lower quay')
  }
  console.log('Södertull · 2 flights, 6 falls, 11 stone seats, quay and camera')
}
