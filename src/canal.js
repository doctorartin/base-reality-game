import { play } from './play-options.js'
import { advance } from './motion.js'

// Original channel exclusion for NPCs. Only the player can walk through the
// four gaps on the station bank, between the bollards at 3.8 m intervals.
export const channel = { x: 85, z: -15.5, w: 27.7, d: 55, h: 0.3 }
const guards = [
  { ...channel, z: -23, d: 40 }, // -43 to -3
  ...[0.8, 4.6, 8.4].map(z => ({ ...channel, z, d: 0.44 })),
  { ...channel, z: 11.65, d: 0.7 }, // keep clear of pier and bridge
  { ...channel, x: 85.85, w: 26.0 }, // keep opposite bank closed
]
// Player centres can follow the raised quay strip on both sides. Retain
// the full channel for NPCs and vehicle collision.
const bank=b=>({...b,w:b.w-.66,channel:true})
export const walkingBoxes = boxes => boxes.flatMap(b => b===channel?
  guards.map(g=>g.x===85?bank(g):g):b.channel?bank(b):b)

// Keep the existing camera sweep inside the two quay faces and clear of
// the projecting piers. The water is 4.21 m below street grade.
export const swimWalls = [
  { x: 71, z: 25, w: 1.1, d: 72, h: 6 },
  { x: 99, z: 25, w: 1.1, d: 72, h: 6 },
  { x: 85, z: 32.65, w: 28, d: .85, h: 6 },
  { x: 85, z: 12.1, w: 28, d: 0.85, h: 6 },
]

const clear = []
const duration = 0.64
export function swimLevel(p, surface) {
  const t = 1 - (p.dive || 0) / duration
  return (surface - 1.29) * t * t
}

// Pose is rebuilt every frame. Open the arms, tuck, then settle at water level.
export function fallingPose(p) {
  const arc = Math.sin(Math.PI * p.dive / duration)
  p.trunk.rotation.x += 0.66 * arc
  for (const limb of p.limbs) {
    limb.arm.rotation.z += limb.s * 1.14 * arc
    limb.knee.rotation.x += arc * 0.87
  }
}
export function moveOutside(p, dx, dz, boxes, dt, localClear=null) {
  if (!p.swimming) {
    const start = p.x
    advance(p, dx, dz, boxes, dt, localClear)
    if (start <= 71.5 && p.x > 71.5 && p.z > -3 && p.z < 11.3) {
      p.entrySpeed=Math.hypot(dx,dz)/Math.max(dt,.001)
      p.bridgeSide=0
      p.swimming = true
      if (play.dive) {
        p.dive = duration
        p.x = Math.max(p.x, 71.85)
      } else p.x = 72.3
    }
    return
  }
  if (p.dive > 0) {
    const step = Math.min(dt, p.dive)
    p.dive = Math.max(0, p.dive - step)
    advance(p, p.bridgeSide?0:2.45 * step, (p.bridgeSide||0)*step*1.5, clear, dt)
    return
  }
  const x = Math.min(97.9, Math.max(play.dive ? 72.22 : 71, p.x + dx))
  const z = p.bridgeSide>0?Math.max(33.7,Math.min(56,p.z+dz)):Math.max(-2.7, Math.min(11, p.z + dz))
  advance(p, x - p.x, z - p.z, clear, dt)
  if (p.bridgeSide&&p.x<=72.23&&dx<0&&Math.abs((p.z+41)%3.8-1.9)<1.25){
    p.swimming=false;p.x=70;p.bridgeSide=0
  }else if (!play.dive && p.x <= 72.1) {
    p.swimming = false
    p.x = 70
  }
}

// A run towards the open channel can clear either bridge parapet.
// Leave piers and the stone abutments solid. Keep swimmers on their
// side of the arch, with a way out at the west bank.
export function bridgeDive(p,dx,dz,boxes){
 const d=Math.hypot(dx,dz),side=Math.sign(dz)
 if(!d||Math.abs(dz)<.72*d||p.x<72.8||p.x>97.2)return
 const rail=boxes.find(b=>b.rail===side&&!b.broken&&Math.abs(p.x-b.x)<2.78&&
  (b.z-p.z)*side>0&&(b.z-p.z)*side<.46+d)
 if(!rail)return
 const x=p.x+dx/d*1.25,z=rail.z+side*1.64
 if(Math.abs(x-rail.x)>3.02||boxes.some(b=>b.vehicle&&!b.broken&&Math.abs(b.x-x)<b.w/2+.38&&Math.abs(b.z-z)<b.d/2+.38))return
 return {x:p.x,z:p.z,dx:x-p.x,dz:z-p.z,t:0,top:1.04,duration:.64,
  land(){Object.assign(p,{swimming:true,dive:duration,bridgeSide:side,entrySpeed:4.7})}}
}
