import {from} from '../stockholm/geometry.js'

// OSM 99363139 traces the outer gallery. The stone drum at ground
// level is narrower. Share the octagon and gallery datum with the
// collision world so a visitor can walk under its projecting lip.
export const mill={x:-809.97,z:645.045,direction:.663,deck:4.683}
export function course(r){
  return Array.from({length:8},(_,i)=>from(mill.x,mill.z,mill.direction+(.5-i)*Math.PI/4,0,r))
}
