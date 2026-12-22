// Static site survey with actual motion and seating code. No NPCs, vehicles
// or custom installations. Fixed time steps exercise contact logic, not FPS.
import assert from 'node:assert/strict'
import {seating} from '../../src/seat.js'
import {moveOutside} from '../../src/canal.js'

export function verifySeats(nav,seats){
  const rates=[[1/40,5],[1/60,5],[.075,5],[1/50,2]]
  const {abs,sin,cos,hypot}=Math
  for(const s of seats){
    const p=s.districtProp,nx=sin(s.seat),nz=cos(s.seat)
    const label=(p.kind||'Stage')+' near '+[p.x,p.z].map(Math.round)
    const local=seats.filter(a=>abs(a.x-s.x)<6&&abs(a.z-s.z)<6)
    // A normal approach, with room for an adjacent bin or planter.
    const d=[1.86,1.3,1.01].find(d=>nav.safe(s.x+nx*d,s.z+nz*d))
    assert.ok(d,label+' cannot be reached')
    const start={x:s.x+nx*d,z:s.z+nz*d}
    for(const [dt,speed] of rates){
      const actor={...start,angle:0,stride:0,pace:0}
      const bench=seating(actor)
      const dx=-nx*dt*speed,dz=-nz*dt*speed
      const msg=label+' at dt='+dt+' speed='+speed
      for(let j=0;j<(d+.45)/(dt*speed)&&!bench.active;j++){
        if(!bench.update(dt,dx,dz,local,[],true))moveOutside(actor,dx,dz,[],dt,nav.safe)
      }
      assert.ok(s.taken&&bench.active,msg+' did not register the correct seat')
      for(let j=0;j<.7/dt;j++)bench.update(dt,0,0,local,[],true)
      assert.equal(bench.stage,'rest',msg+' did not settle')
      if(p.kind==='bus_stop'){
        const eye={x:actor.x+.58*nx,z:actor.z+.58*nz,y:1.425,set(){this.blocked=true}}
        nav.protect(actor.x,1.41,actor.z,eye,bench.furniture)
        assert(!eye.blocked,msg+' camera trapped inside the shelter')
      }
      assert.ok(hypot(actor.x-s.x,actor.z-s.z)<.56,msg+' off-centre')
      for(let j=0;j<.7/dt&&bench.active;j++)bench.update(dt,-dx,-dz,local,[],true)
      assert.ok(!bench.active&&!s.taken&&nav.safe(actor.x,actor.z),msg+' could not stand up safely')
    }
  }
  console.log('Seat approach, use and exit',seats.length,'seats ×',rates.length,'fixed steps')
}
