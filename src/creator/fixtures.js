// Classify a loose authored detail, never a house, slab, deck, bridge,
// terrain patch or structural panel. Names also cover older data-only kits.
// Geometry is bounded independently. A hint cannot make a building yield.
export const fixtureKinds=['fixed','loose','post','tree','rail','produce']
const substantial=/(^|[-_ ])(house|warehouse|kiosk|stone|marble|brick|granite|boulder|rock|concrete|masonry|building|plinth|statue|monument|sculpture|fountain|foundation|facade|wall|roof|stairs?|pier|abutment|bridge|platform|ramp|garage|mur|tegel|betong|stodmur|gardmur|silo|obelisk|car|truck|van|bus|generator|transformer|vending|container|tram|train)([-_ 0-9]|$)/
const organic=/(^|[-_ ])(trees?|pine|oak|birch|spruce|linden|lind|maple|oxel|ash|rowan|thicket|copse|willow|palm|grove|allee|chestnut|poplar|plane-tree|trad|oxeltree|appletree|streettree|planetree|bjork|rönn|ronn|ek|kastanj|poppel|pil|arbre|arbol|baum)([-_ 0-9]|$)/
const pole=/(^|[-_ ])(posts?|bollard|signal|lamp|streetlamp|streetlight|trafficlight|lamppost|lightpole|light|lighting|flagpole|stolpe|sign|lyktstolpe|mast|trafikljus|gatlykta|gatubelysning|poles?|postbox)([-_ 0-9]|$)/
const fence=/(^|[-_ ])(fence|gate|rail|railing|staket|plank|yard-screen)([-_ 0-9]|$)/
const stall=/(^|[-_ ])(produce|fruit|frukt|greengrocer|market-stall|fruitstand|vegetable)([-_ 0-9]|$)/
const furniture=/(^|[-_ ])(chair|table|seat|sofa|canopy|tent|awning|umbrella|parasols?|stalls?|stand|crate|pallet|planter|basket|barrel|cart|bench|stool|bin|kiosk-cart|lastpall|cycle-hoops|hedge|ad-board|sandwich-board|bikes?|racks?|scooter|bicycles?)([-_ 0-9]|$)/
export function fixtureKind(o,width,depth,height){
  const label=o.mesh+' '+o.id
  const span=Math.max(width,depth),short=Math.min(width,depth)
  if(o.fixture==='fixed'||substantial.test(label))return 'fixed'
  // Only street-sized trees and poles participate in the knockdown system.
  // The actual trunk/foot comes from the lower section of the submitted mesh.
  if((o.fixture==='tree'||organic.test(label))&&span<=22&&height<=28)return 'tree'
  if((o.fixture==='post'||pole.test(label))&&short<=2.4&&span<=12&&height<=28)return 'post'
  if(height>17||span>11)return 'fixed'
  if((o.fixture==='rail'||fence.test(label))&&short<=1.35&&height<=3.4)return 'rail'
  if(height>.37&&height<=4.4&&span<=6.8&&short<=4.6){
    if(o.fixture==='produce'||stall.test(label))return 'produce'
    if(o.fixture==='loose'||furniture.test(label))return 'loose'
  }
  if(o.fixture)return 'fixed'
  // Small anonymous details are often stools or packages in older ZIPs.
  // Keep slabs, paving, deliberate architectural accents and large unknowns.
  return height>.27&&height<2.3&&span<=1.7&&short>.17?'loose':'fixed'
}

// Narrow physical contact to the actual base, in the object's axes. This
// never grows a checked footprint. A canopy, crown or signal head over two
// metres above the pavement does not fill the space below it.
export function baseBox(o,def,width,depth,h,kind){
  const turn=o.turn*Math.PI/180,c=Math.cos(turn),s=Math.sin(turn),k=o.scale||1
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity
  // Keep disconnected supports separate. Projecting the whole lower
  // envelope as one box would seal the aisle under a market awning.
  const pads=[]
  const add=(x,z,u,v,round=false)=>{
    l=Math.min(l,x);r=Math.max(r,u);t=Math.min(t,z);b=Math.max(b,v)
    pads.push({x:(x+u)/2,z:(z+v)/2,w:(u-x)/2,d:(v-z)/2,round})
  }
  const trunk=kind==='tree'||kind==='post'
  const limit=trunk?Math.min(1.58,h*.45):1.79
  const floor=trunk?Math.min(.285,h*.17):.106
  // A root grate or painted foot is not the trunk. Intersect tall faces
  // with the walkable band too, so a low-poly pole spanning that entire
  // band is measured even when all its vertices are either above or below.
  if(def?.vertices){
    // Weld faces only where they meet within the walking band. A roof
    // joining two posts above head height must not join their contacts.
    const groups=[],joins=new Map()
    let group
    const find=g=>{while(g.next)g=g.next;return g}
    const extend=(x,z,key)=>{
      const other=joins.get(key)
      if(other){
        const g=find(other)
        if(g!==group){
          g.next=group
          group.l=Math.min(group.l,g.l);group.r=Math.max(group.r,g.r)
          group.t=Math.min(group.t,g.t);group.b=Math.max(group.b,g.b)
        }
      }else joins.set(key,group)
      group.l=Math.min(group.l,x);group.r=Math.max(group.r,x)
      group.t=Math.min(group.t,z);group.b=Math.max(group.b,z)
    }
    const band=(p,q,i,j)=>{
      const [x,y,z]=p,[X,Y,Z]=q
      if(y*k>=floor&&y*k<=limit)extend(x*k,z*k,i)
      for(const level of [floor,limit]){
        if((level>y*k)===(level>Y*k))continue
        const f=(level/k-y)/(Y-y)
        extend((x+f*(X-x))*k,(z+f*(Z-z))*k,(1+Math.min(i,j))*1024+Math.max(i,j))
      }
    }
    for(const [i,j,n] of def.faces){
      const {vertices:v}=def
      const a=v[i],c=v[j],d=v[n]
      if(Math.min(a[1],c[1],d[1])*k>limit||Math.max(a[1],c[1],d[1])*k<floor)continue
      group={l:Infinity,t:Infinity,r:-Infinity,b:-Infinity}
      groups.push(group)
      band(a,c,i,j);band(c,d,j,n);band(d,a,n,i)
    }
    for(const g of groups)if(!g.next&&g.l<=g.r)add(g.l,g.t,g.r,g.b)
  }else if(def)for(const {shape,center:[x,y,z],size:[u,v,w]} of def.parts){
    if((y-v*.5)*k<=limit&&(y+v*.5)*k>=floor)
      add((x-u/2)*k,(z-w/2)*k,(x+u/2)*k,(z+w/2)*k,shape==='drum'&&u===w)
  }
  if(!(r>l+.03&&b>t+.03)){
    r=trunk?Math.min(width*.5,.216):width*.5;b=trunk?Math.min(depth*.5,.216):depth*.5
    l=-r;t=-b;pads.length=0
  }
  const at=(x,z)=>[o.x+x*c+z*s,o.z-x*s+z*c]
  const [x,z]=at((l+r)/2,(b+t)/2),u=r-l,v=b-t
  const shape={x,z,w:u*Math.abs(c)+v*Math.abs(s),d:u*Math.abs(s)+v*Math.abs(c),h,
    ring:[at(l,t),at(r,t),at(r,b),at(l,b)]}
  // Runtime-only narrow phase, never a new input to package validation.
  // Bound work even for intentionally fragmented high-detail meshes.
  if((pads.length>1||pads[0]?.round)&&pads.length<=64)
    shape.contactPads={x:o.x,z:o.z,c,s,pads}
  return {shape,width:u,depth:v}
}
