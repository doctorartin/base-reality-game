// SPDX-License-Identifier: MIT
// Authored identities have a fixed head and wardrobe. Street variants are
// compatible combinations of those same cuts (never the named/guest faces).
// Assign once on creation. A route can borrow only its own slot on return.
const profiles=[
 // face, haircut, mature, height, breadth, dye RGB multiplier
 [8,2,.19,.968,.965,[.47,.72,1.3]],
 [12,12,.54,1.016,1.061,[1.34,.83,.68]],
 [4,13,.28,1.002,.96,[.48,.8,1.12]],
 [1,1,.71,.99,.947,[.82,1.17,1.21]],
 [6,8,.28,.96,.926,[.54,.71,.85]],
 [10,4,.72,1.02,1.033,[.63,.93,.96]],
 [9,3,.18,.982,.966,[1.12,.92,.72]],
 [11,15,.71,1.034,1.072,[.69,.99,1.33]],
 [7,7,.13,.98,1.064,[1.48,.93,.56]],
 [15,6,.47,1.026,1.049,[1.12,.67,.53]],
 [2,11,.48,1.01,.948,[1.03,1.26,.75]],
 [3,9,.22,.961,.99,[.69,.86,1.11]],
 [13,13,.84,1.037,.978,[.77,1.14,1.29]],
 [14,14,.12,.941,1.042,[.81,.59,.78]]
]
const mature={1:.45,2:.16,3:.06,4:.17,5:.11,6:.22,7:.32,8:.12,9:.07,10:.58,11:.68,12:.31,13:.54,14:.09,15:.23}
export function outfitProfile(id,guest,slot){
 if(guest||slot==null)return {face:id,style:id,skinAge:guest?0:mature[id]||0,height:1,breadth:1}
 const row=profiles[slot%profiles.length]
 const [face,style,skinAge,height,breadth,dye]=row
 // The second bank uses a different head/garment pairing and cut.
 const other=slot>=profiles.length
 return {face,style:other&&!([7,12].includes(face))?face:style,
   skinAge:other?1-skinAge:skinAge,height:other?1.98-height:height,
   breadth:other?2-breadth:breadth,dye:other?[dye[2],dye[0],dye[1]]:dye}
}
export function dyeGarment(node,dye,sleeve=false){
 if(!dye)return
 const draw=node.children.find(o=>o.isMesh)
 for(const far of [true,false]){
   node.detail(far)
   const {position:p,color:c}=draw.geometry.attributes
   for(let i=0;i<c.count;i++){
     if(sleeve?p.getY(i)<-.203:p.getY(i)>.445)continue
     const f=Math.min(1,Math.max(0,11*(sleeve?p.getY(i)+.262:.52-p.getY(i))))
     c.setXYZ(i,c.getX(i)*(1+f*(dye[0]-1)),c.getY(i)*(1+f*(dye[1]-1)),c.getZ(i)*(1+f*(dye[2]-1)))
   }
 }
}
let generation=0
export function clearStreetHistory(){generation++}
export function lend(p,route,previous,slot,reset){
 if(previous){
   previous.actor=null
   previous.record={mind:p.mind,generation}
 }
 route.slot=slot
 route.actor=p
 reset(p)
 if(route.record?.generation===generation)p.mind=route.record.mind
 route.record=null
}
