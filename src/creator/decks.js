// An explicit standable surface is never inferred from render triangles.
// Authored deck footprints double as the drawing stencil and as the
// authority on level, holes and continuity across separate buildings.
import {A} from '../malmo/materials.js'
import {elevation} from '../malmo/detail.js'
import {paintWindowRow,wallBands} from '../malmo/facades.js'
import {from} from '../stockholm/geometry.js'
import {leaves} from '../malmo/lund.js'
import {perennial} from '../malmo/herbarium.js'
import {deckHeight,roofSet,roofLanding,touches,exposedEdges} from './contract.js'
import {local} from './site.js'
import {railIndex} from '../parapets.js'
const {cos,sin,abs,hypot}=Math
const paint=key=>key==='lawn'?0xabc099:key==='roof'?0xb1aaa7:0xd9d8d1

// Low capped parapet along exposed roof edges. Higher guards enclose
// actual courtyard openings. No bar is drawn across a path to a ramp.
function coping(b,{from:[x,z],to:[u,v],row,hole}){
  const y=deckHeight(row,x,z),t=deckHeight(row,u,v),length=hypot(x-u,z-v)
  const dx=(v-z)*.054/length,dz=(x-u)*.054/length,h=hole?.86:.235
  const side=(s,height)=>[[x+s*dx,y+height,z+s*dz],[u+s*dx,t+height,v+s*dz]]
  const face=(a,c,color,tile,size)=>b.face(a[0],a[1],c[1],c[0],color,tile,[0,0,length/2,size],.83)
  for(const s of [-1,1]){
    face(side(s,-.04),side(s,h),hole?0x656960:0xafa69b,A.concrete,h*.53)
    face(side(s*1.14,h),side(s*1.14,h+.045),0x4d5656,A.cast,.065)
  }
  face(side(-1.14,h+.045),side(1.14,h+.045),0x8c9694,A.cast,.09)
  for(const s of [-1,1])face(side(s,h),side(s*1.14,h),0x666d6a,A.cast,.01)
  for(const s of [0,1]){
    const p=(a,h)=>side(a,h)[s]
    b.face(p(-1,-.04),p(1,-.04),p(1,h+.045),p(-1,h+.045),0x676863,A.cast,[0,0,.1,h])
  }
}

function deckMesh(b,a){
  const poly=[a.ring,...a.holes||[]],buf=b.buffer(A[a.finish])
  for(const down of [0,.28]){
    const j=buf.p.length,k=buf.idx.length
    b.surface(poly,a.level,down?0x756960:paint(a.finish),down?A.concrete:A[a.finish],4)
    for(let i=j;i<buf.p.length;i+=3)buf.p[i+1]=deckHeight(a,buf.p[i],buf.p[i+2])-down
    if(down)for(let i=k;i<buf.idx.length;i+=3){
      const t=buf.idx[i]
      buf.idx[i]=buf.idx[i+1];buf.idx[i+1]=t
    }
  }
  for(const ring of poly)for(const [i,[x,z]] of ring.entries()){
    const [u,v]=ring[(i+1)%ring.length],y=deckHeight(a,x,z),h=deckHeight(a,u,v)
    b.face([x,y-.28,z],[u,h-.28,v],[u,h,v],[x,y,z],0x9f9992,A.cast,[0,0,hypot(u-x,v-z)/2,.32])
  }
}

export function paintEnvelope(b,home,q){
  const dark=home.skin==='glass',tile=dark?A.reflection:home.skin==='timber'?A.oak:A[home.skin]
  const tint=home.tint?parseInt(home.tint.slice(1),16):dark?0x544e51:0xe4ded0
  for(const [k,ring] of q.poly.entries())for(const [i,a] of ring.entries()){
    const c=ring[(i+1)%ring.length],d=hypot(a[0]-c[0],a[1]-c[1])
    const bays=Math.max(1,Math.round(d/1.82))
    const rows=!k&&q.windows?.[i],front=q.front.includes(i)
    if(k||!front&&!rows){
      b.wall(c,a,0,q.h,tint,tile,[0,0,d/10,q.floors/3],.65)
      continue
    }
    const lobby=rows?q.h/q.floors:Math.min(3.75,q.h-.22)
    const open=q.openings.some(o=>o.edge===i)
    if(rows){
      // Split only this edge. Never leave printed glass behind a solid
      // override or a second set of mullions behind a specified pane.
      const f=elevation(b,c,a)
      const opaque=dark||tile===A.curtain||tile===A.office?A.cast:tile
      wallBands(rows,front&&!rows[0]?1:0,q.floors,(j,next,custom)=>{
        const ht=(next-j)*lobby
        if(custom){
          b.wall(c,a,lobby*j,ht,tint,opaque,[0,0,d/5,ht/5],.76)
          for(let k=j;k<next;k++)paintWindowRow(b,f,q,rows[k],k)
        }else if(!front)b.wall(c,a,lobby*j,ht,tint,tile,[0,j/3,d/10,next/3],.65)
        else b.wall(c,a,lobby*j,ht,tint,tile,[0,(j-1)/2,bays/4,(next-1)/2],.79)
      })
      if(!front)continue
    }
    if(!rows?.[0]&&(dark||open||home.skin==='curtain')){
      // Deep tinted glazing is separate from the authored upper skin.
      b.wall(c,a,.07,lobby-.07,0x423e42,A.reflection,[0,0,bays/3,.94],.6)
      const nX=(c[1]-a[1])/d,nZ=(a[0]-c[0])/d
      const step=d/bays
      for(let j=0;j<=bays;j++){
        const x=a[0]+j*step*(c[0]-a[0])/d,z=a[1]+j*step*(c[1]-a[1])/d
        if(q.openings.some(o=>hypot(o.x-x,o.z-z)<Math.max(.73,(o.glazed||0)*.5+.09)))continue
        b.box(x+.039*nX,lobby/2,z+.039*nZ,.071,lobby,.095,0x282728,Math.atan2(nX,nZ))
      }
      b.rail(c,a,lobby,.17,.17,0x352e2d,A.cast)
      b.rail(c,a,.095,.19,.139,0x383538,A.copper)
    }else if(!rows?.[0])b.wall(c,a,0,lobby,tint,tile,[0,0,d/5,lobby/5],.76)
    if(!rows)b.wall(c,a,lobby,q.h-lobby,tint,tile,[0,0,bays/4,Math.max(1,q.floors-1)/2],.79)
    // Give repeated engine skins a ground contact, reveal and lintel.
    // Never draw through a custom row, shop fascia or an authored opening.
    if(!rows&&!open&&!home.fascia&&d>2.7&&q.h>4.5){
      b.rail(c,a,.01,.32,.115,0x99938c,A.dressed)
      if(!dark&&home.skin!=='curtain')b.rail(c,a,lobby-.125,.14,.132,0xe0d5c1,A.lintel)
    }
    b.rail(c,a,q.h-.091,.18,.13,0x595454,A.cast)
  }
  b.surface(q.poly,q.h,home.terrace?paint(home.terrace):q.appearance.cover,home.terrace?A[home.terrace]:q.appearance.roofTile,4)
}

const boundary=Array.from({length:12},(_,i)=>[cos(i*Math.PI/6)*.265,sin(i*Math.PI/6)*.265])
// Keep drawn bases, collision and inspection on the same rotated rectangle.
// The planting uses the Malmö leaf atlas, never a new texture per feature.
export function paintRoofDetails(b,details){
  for(const [i,{kind,x,z,w,d,a,y,bays,bands,finish='granite'}] of details.features.entries()){
    if(kind==='path'){
      b.flat(x,y+.009,z,w,d,a,paint(finish),A[finish],[0,0,w/3.5,d/3.5])
      continue
    }
    const bed=kind==='bed',W=w*.5,D=d*.5
    b.box(x,y+.052,z,w-.058,.105,d-.058,0x443c36,a,A.cast,1.3)
    b.box(x,y+.233,z,w,.314,d,bed?0xb39578:0x87908d,a,bed?A.dressed:A.cast,1.74)
    for(const sign of [-1,1]){
      const [p,q]=from(x,z,a,0,(D-.04)*sign),[u,v]=from(x,z,a,(W-.04)*sign)
      b.box(p,y+.402,q,w,.079,.08,0x534840,a,A.cast)
      b.box(u,y+.402,v,.08,.079,d-.16,0x534840,a,A.cast)
    }
    if(bed){
      b.flat(x,y+.396,z,w-.13,d-.13,a,0x536242,A.lawn,[0,0,w/2,d/2])
      const row=(d-.16)/bands
      for(let j=0;j<bands;j++){
        const [u,v]=from(x,z,a,0,(j+.5-bands/2)*row)
        const k=i*7+j
        perennial(b,u,v,a,w-.26,row,.56+.093*cos(k*8),k%4,true,y+.398,k)
        for(let l=0;l<bays;l++){
          const [e,s]=from(u,v,a,(l+.5-bays/2)*(w-.25)/bays)
          const wide=Math.min(.99,(w-.18)/bays,row)
          for(const phi of [.57,-.67])
            b.panel(e,y+.399,s,wide,.74+.091*sin(k*7+l*4),a+phi,l%3?0xb8c973:0x85ae76,'leaf',leaves(k%3,l%2===0),.62)
        }
      }
    }else{
      const at=(u,v,h)=>{const [p,q]=from(x,z,a,u,v);return [p,y+h,q]}
      const ridge=.43+Math.min(.57,d*.23)
      for(const sign of [-1,1]){
        const v=sign*(D-.04),u=sign*(W-.036)
        b.face(at(-u,v,.424),at(u,v,.424),at(u,0,ridge),at(-u,0,ridge),0x92beda,A.reflection,[0,0,bays/3,.69],.67)
        b.face(at(u,-v,.424),at(u,0,ridge),at(u,v,.424),null,0x748688,A.cast)
        for(let j=0;j<=bays;j++){
          const f=u*(2*j/bays-1)
          b.link(at(f,v,.437),at(f,0,ridge+.015),.035,0x252c2e,4)
        }
      }
      b.box(x,y+ridge+.018,z,w,.067,.092,0x414849,a,A.cast,2)
    }
  }
}

export function routes(b,site,def,world,angle){
  const graph=roofSet(def)
  const {surfaces,links}=graph
  for(const q of surfaces)if(q.house==null)deckMesh(b,q)
  const rails=railIndex()
  for(const edge of exposedEdges(graph)){
    coping(b,edge)
    const {from,to,hole,row}=edge,h=hole?.905:.28
    rails.segment(...world(...from),...world(...to),.123,deckHeight(row,...from)+h,deckHeight(row,...to)+h,row)
  }
  paintRoofDetails(b,graph.details)
  const raised=graph.details.features.filter(f=>f.solid)
  const obstruction=(row,x,z)=>raised.find(f=>f.on===row.id&&touches(f.box,x,z,.27))
  return function buildLanding(i,door){
    const base=surfaces.find(v=>v.house===i)
    if(!base)return null
    const start=roofLanding(base,door)
    if(!start)return null
    const [x,z]=world(...start),level=base.level+.012
    let current=base,reason=null
    const connects=(a,b,u,v)=>a===b||links.some(m=>
      (m.a===a.id&&m.b===b.id||m.b===a.id&&m.a===b.id)&&m.gates.some(({ends:[[x,z],[p,q]],length})=>{
        const f=((u-x)*(p-x)+(v-z)*(q-z))/length
        return f>=-.00001&&f<=length+.00001&&abs((u-x)*(q-z)-(v-z)*(p-x))<=.27*length
      }))
    function sample(u,v,level,reach,from){
      for(const row of surfaces){
        if(!touches(row,u,v,.00001)||!connects(row,from,u,v))continue
        const height=deckHeight(row,u,v)+.012
        if(abs(height-level)<=reach)return row
      }
    }
    function tread(x,z,level,reach,commit=true){
      const [u,v]=local(site.game,[x,z])
      const row=sample(u,v,level,reach,current)
      if(!row){
        reason=surfaces.some(s=>touches(s,u,v))?'unlinked level or height step':'edge or opening'
        return null
      }
      const obstacle=obstruction(row,u,v)
      if(obstacle){reason=obstacle.kind+' '+obstacle.id;return null}
      const y=deckHeight(row,u,v)+.012
      if(!boundary.every(([a,b])=>sample(u+a,v+b,y,.13,row))){
        reason='edge clearance';return null
      }
      if(commit)current=row
      reason=null
      return y
    }
    return {x,z,level,yaw:angle+door.angle+Math.PI,pitch:.29,district:true,platform:true,
      tread,supports:(x,z)=>{const [u,v]=local(site.game,[x,z]);return touches(current,u,v)&&!obstruction(current,u,v)},
      railEdge:(p,ux,uz,d)=>rails.hit(p,ux,uz,d,current),
      house:()=>current.house,section:()=>current.id,reason:()=>reason}
  }
}
