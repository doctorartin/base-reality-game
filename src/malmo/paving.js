import {DynamicDrawUsage} from 'three'
import {groundCuts,market} from './ground-cuts.js'
import {A} from './materials.js'
import region from './region-route.json' with {type:'json'}
import {staircase} from './sodertull.js'
import {bankFlight} from './stair-profile.js'
import {strand} from './strand.js'
import {Batch,from,length,lineMap,loops} from '../stockholm/geometry.js'
import {inside,along} from '../stockholm/streets.js'
import {elevation} from './detail.js'
import {bearing,es,xz,walks} from './places.js'
const {cos,sin,PI,floor,round,min,max,hypot,atan2,abs}=Math
const white=0xeee9d9,iron=0x36464a,granite=0x99978c
const streets=new Set(['road','main','lane','sett'])
export const curve=(a,b)=>-atan2(b[1]-a[1],b[0]-a[0])
const key=(x,z)=>floor(x/32)+floor(z/32)*1024

export function segmentIndex(data){
  const segs=[],grid=new Map()
  for(const {line,w,kind,name,span} of data.roads){
    lineMap(line,(a,b)=>{
      const L=length(a,b)
      if(L<.2)return
      const seg={a,b,L,w,kind,name,span,angle:curve(a,b),drive:streets.has(kind)}
      segs.push(seg)
      for(let x=floor((min(a[0],b[0])-24)/32);x<=floor((max(a[0],b[0])+24)/32);x++){
        for(let z=floor((min(a[1],b[1])-24)/32);z<=floor((max(a[1],b[1])+24)/32);z++){
          const k=x+z*1024
          if(!grid.has(k))grid.set(k,[])
          grid.get(k).push(seg)
        }
      }
    })
  }
  function road(x,z,drive=false,named=false){
    let best,d=30*30
    for(const seg of grid.get(key(x,z))||[]){
      if(drive&&!seg.drive||named&&!seg.name)continue
      const dd=along(x,z,seg.a,seg.b)
      if(dd<d){best=seg;d=dd}
    }
    return best
  }
  function busy(x,z,margin=.5){
    for(const seg of grid.get(key(x,z))||[]){
      if((seg.drive||seg.kind==='cycle')&&along(x,z,seg.a,seg.b)<(seg.w*.5+margin)**2)return true
    }
    return false
  }
  return {segs,road,busy}
}

const groundStyles=[
  ['paving',-.04,0xfffcf4,A.pavement,5.6,4.2],
  ['lawn',-.021,0xd4e7ca,A.lawn,7],
  ['water',-4.297,0xc0e1e2,A.water,8,7],
  ['saltwater',-1.159,0xaccdbf,A.water,8,7],
  ['asphalt',.002,0xb7b9b8,A.road,5],
  ['setts',.004,0xfff8ef,A.cobble,2.7],
  ['walk',-.011,0xeedcca,A.pavement,4.5,3.8],
  ['gravel',-.009,0xf5ebce,A.cobble,2.2],
  ['foot',-.007,0xf0dfc7,A.concrete,4.2],
  ['cycle',-.001,0xead8cd,A.road,3.5],
  ['rail',-.019,0xc8b7a3,A.gravel,3.2],
  ['boarding',.015,0xf1eddf,A.pavement,3.713,2.127],
  ['platform',.022,0xd2c7af,A.pavement,4.7]
]
function nearLegacy(x,z){
  const [u,v]=xz(x,z)
  return u>=-97&&u<103&&v>-48&&v<87||x>386&&x<466&&z>363&&z<405
}
export function kerbSigns(mats){
  mats.letter('Pedestrian crossing','#0e57a0',null,1,(c,x,y,w,h)=>{
    c.save();c.translate(x,y);c.scale(w/100,h/100)
    c.strokeStyle='#eee9e2';c.lineWidth=4;c.strokeRect(2,2,96,96)
    c.fillStyle='#efece5'
    c.beginPath();c.moveTo(50,9);c.lineTo(92,88);c.lineTo(8,88);c.fill()
    c.strokeStyle='#1b2532';c.lineWidth=5
    c.fillStyle='#1b2532';c.beginPath();c.arc(50,37,5,0,PI*2);c.fill()
    for(const p of [[[36,51],[46,46],[54,46],[58,55],[66,60]],
                    [[53,44],[48,59],[35,75]],[[48,59],[55,66],[62,76]]]){
      c.beginPath()
      for(const [a,b] of p)c.lineTo(a,b)
      c.stroke()
    }
    for(let i=0;i<5;i++)c.fillRect(18+i*14,81,9,4)
    c.restore()
  },76)
  mats.letter('Parking','#145598','#ffffff',.82,(c,x,y,w,h)=>{
    c.strokeStyle='#fefefe';c.lineWidth=2;c.strokeRect(x+1,y+1,w-2,h-2)
    c.fillStyle='#fafafa';c.font='700 '+.88*h+'px sans-serif'
    c.fillText('P',x+w*.15,y+.82*h)
  },44)
  mats.letter('Cycle path','#17628d','#fff',1,(c,x,y,w,h)=>{
    c.save();c.translate(x,y);c.scale(w/100,h/100)
    c.strokeStyle='#fff';c.lineWidth=5
    for(let u of [25,75]){c.beginPath();c.arc(u,60,15,0,2*PI);c.stroke()}
    c.beginPath()
    for(const [u,v] of [[25,60],[49,60],[37,35],[35,30],[43,30],[38,30],[49,60],[67,36],[75,60],[65,24],[71,24]])c.lineTo(u,v)
    c.stroke();c.restore()
  },48)
}

// Triangulate each surveyed polygon once without clipping a hole or
// bridge at tile borders. At street height a single indexed draw covers
// the surfaces. Repack only its index when crossing a small city block.
// Bounds include the longest triangle in a bin so even the longest quay
// or canal still reaches its far end. Nothing changes in the map or nav.
function groundPass(district,data,mats){
  const decks=new Batch(mats),styles=[]
  const start=(name,...style)=>styles.push({name,style,start:decks.buffer(-1).p.length/3})
  for(const [layer,y,color,tile,w,d] of groundStyles.slice().sort((a,b)=>b[1]-a[1])){
    start(layer,color,tile,w,d)
    for(const [i,p] of data.ground[layer].entries()){
      const level=layer==='water'?data.levels?.[i]:null
      decks.surface(p,level??y,color,tile,w,d)
    }
  }
  // Same atlas and draw as the city. These polygons stop at actual
  // asphalt edges, mapped sidewalks, other land uses and all footprints.
  start('verge',0xded7c8,A.pavement,4.5,3.8)
  for(const p of region.verge.walk)decks.surface(p,.006,0xded7c8,A.pavement,4.5,3.8)
  start('edge',0xa9a197,A.dressed,2.4)
  for(const p of region.verge.edge)decks.surface(p,.006,0xa9a197,A.dressed,2.4)
  const n=district.children.length
  decks.finish(district,'Street surface',false,true)
  const slab=district.children[n]
  slab.renderOrder=2
  const {geometry:g}=slab,index=g.index,idx=index.array,p=g.attributes.position.array
  index.setUsage(DynamicDrawUsage)
  const cells=new Map()
  for(let i=0;i<idx.length;i+=3){
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
    const x=(p[a]+p[b]+p[c])/3,z=(p[a+2]+p[b+2]+p[c+2])/3
    const id=floor(x/97)+floor(z/97)*512
    let row=cells.get(id)
    if(!row)cells.set(id,row={l:x,r:x,t:z,b:z,ids:[]})
    row.l=min(row.l,p[a],p[b],p[c]);row.r=max(row.r,p[a],p[b],p[c])
    row.t=min(row.t,p[a+2],p[b+2],p[c+2]);row.b=max(row.b,p[a+2],p[b+2],p[c+2])
    row.ids.push(idx[i],idx[i+1],idx[i+2])
  }
  for(const row of cells.values())row.ids=new idx.constructor(row.ids)
  let u=Infinity,v=Infinity
  function update(x,z,force=false){
    if(!force&&(x-u)**2+(z-v)**2<32**2)return
    u=x;v=z
    let offset=0
    for(const cell of cells.values()){
      const visible=max(0,cell.l-x,x-cell.r)**2+max(0,cell.t-z,z-cell.b)**2<589**2
      if(cell.edge)cell.edge.visible=visible
      if(visible){
        const ids=cell.trimmed||cell.ids
        idx.set(ids,offset);offset+=ids.length
      }
    }
    g.setDrawRange(0,offset)
    index.clearUpdateRanges()
    if(offset)index.addUpdateRange(0,offset)
    index.needsUpdate=true
  }
  update.replace=groundCuts(slab,cells,mats,styles,()=>{if(Number.isFinite(u))update(u,v,true)},
    [0xc7bdac,A.cobble,2.497,2.497])
  update.replace(market)
  return update
}

// Draw a single row where several survey nodes describe one crossing.
// Adjacent carriageways still get their own stripes. Keep the original
// nodes for furniture, navigation and persistent fixture identities.
export function crossingPaint(crossings){
  const rows=[]
  for(const node of crossings){
    let {x,z,a,w}=node
    const [u,v]=xz(x,z)
    if(abs(u-102.37)<.15&&abs(v-22.51)<.15){
      // The Skeppsbron deck tapers from four lanes to two. At the survey
      // point both ends of a 6.5 m zebra would land in the traffic lanes.
      // Centre it between the parallel curbs just past the taper instead.
      ;[x,z]=es(106.05,22.49)
      a=-bearing-.012
    }
    const c=cos(a),s=sin(a)
    const overlap=rows.findIndex(q=>{
      const dx=x-q.x,dz=z-q.z
      return abs(dx)<6&&abs(dz)<6&&abs(dx*c-dz*s)<3.54&&
        abs(dx*s+dz*c)<min(w,q.w)*.4&&abs(cos(a-q.a))>.97
    })
    if(overlap<0)rows.push({...node,x,z,a})
    else if(node.lights&&!rows[overlap].lights)rows[overlap]={...node,x,z,a}
  }
  return rows
}

export function hardscape(district,data,mats,nav,roads,dryEdges=[]){
  const update=groundPass(district,data,mats)
  const crossings=crossingPaint(data.crossings)
  const cap=0xaba395
  // Detailed canal linings are separate from the water plane. Break the
  // balustrade at surveyed bridge mouths and at the preserved dive quay.
  const groups=new Map()
  function batch([x,z]){
    const id=floor(x/162)+floor(z/162)*128
    if(!groups.has(id))groups.set(id,new Batch(mats))
    return groups.get(id)
  }
  function originalQuay(a){
    const [u,v]=xz(...a)
    return u>69&&u<101&&v>=-43.1&&v<=59.1||u>-54&&u<=71.1&&v>85.8&&v<114.2
  }
  for(const [i,line] of data.banks.entries())if(!dryEdges.includes(i))lineMap(line,(a,c,j)=>{
    const l=length(a,c)
    if(l<.1)return
    const b=batch(a)
    if(originalQuay(a)&&originalQuay(c))return
    const stair=bankFlight(a,c)
    if(stair)return staircase(b,stair)
    const shore=data.shores?.[i]?.[j-1]
    if(shore)return strand(b,line,j,shore)
    const basin=a[0]<-540&&a[1]>530
    if(basin)b.wall(a,c,-4.43,4.46,0x948b78,A.dressed,[0,0,l/4,1.3],.38)
    else b.wall(a,c,-4.43,4.46,0xfeffff,A.quay,[0,0,l,4.46],.708)
    if(l>.3)b.rail(a,c,.052,.152,.426,cap,A.granite)
    if(l>2.6){
      b.rail(a,c,-3.84,.39,.2,0x414f46,A.oxidized)
      b.rail(a,c,-.17,.109,.29,0x847460,A.dressed)
    }
  })
  // The railing stops at the bridge but the retaining wall beneath
  // it continues along the canal. Keep its silhouette below deck level.
  for(const line of data.abutments)lineMap(line,(a,c)=>{
    if(originalQuay(a)&&originalQuay(c))return
    const l=length(a,c)
    if(l>.05)batch(a).wall(a,c,-4.455,4.432,0xa2adb0,A.quay,[0,0,l,4.432],.438)
  })
  for(const {r,name} of data.bridges){
    if(name==='Skeppsbron')continue
    for(const line of r){
      loops(line,(a,c)=>{
        if(length(a,c)<5.4)return
        const b=batch(a)
        b.wall(a,c,-.83,.765,0xb0aba2,A.dressed,[0,0,length(a,c)/4.5,.4],.73)
        b.rail(a,c,-.79,.138,.25,iron,A.oxidized)
      })
    }
  }
  for(const line of data.curbs)lineMap(line,(a,c)=>{
    const d=length(a,c)
    if(d>.15)batch(a).strip(a,c,.019,.23,0xc1b59f,A.dressed,2.45)
  })
  for(const {a,b,L,w,angle,kind} of roads.segs){
    if(L<4.2||w<5.4||!['main','road'].includes(kind))continue
    const q=batch(a)
    for(let k=3;k<L-1.6;k+=6.2){
      const p=from(...a,angle,k)
      if(nearLegacy(...p)||crossings.some(v=>(v.x-p[0])**2+(v.z-p[1])**2<16))continue
      if(w>6.35)q.flat(p[0],.017,p[1],1.84,.107,angle,0xd6d2c2)
    }
  }
  // Cycle pavement follows the actual cycle lines, including where the
  // asphalt meets a cobbled raised crossing. Stamp the approach side,
  // never place symbols over zebra crossings or across car lanes.
  const pathMarks=new Set()
  for(const {a,angle,L,w,kind} of roads.segs){
    if(kind!=='cycle'||L<7||w<1.78)continue
    for(let i=min(4.32,L*.5);i<L-2;i+=41){
      const [e,s]=from(...a,angle,i),vehicle=roads.road(e,s,true)
      if(nearLegacy(e,s)||vehicle&&along(e,s,vehicle.a,vehicle.b)<(vehicle.w*.5+1.316)**2)continue
      const tag=round(e/7)+round(s/7)*1024
      if(pathMarks.has(tag))continue
      pathMarks.add(tag)
      batch([e,s]).flat(e,.012,s,1.687,1.056,angle-PI*.5,0xfefdfa,A.street,[.008,.529,.992,.991])
    }
  }
  for(const {x,z,a,w} of crossings){
    const b=batch([x,z]),n=max(2,round((w-.24)/.844))
    for(let j=0;j<n;j++){
      const p=from(x,z,a,0,(j-(n-1)*.5)*w/n)
      b.flat(p[0],.029,p[1],3.54,.456,a,0xf5f2e7,A.plaster,[0,0,2,.3])
    }
    for(const side of [-1,1]){
      const [u,v]=from(x,z,a,side*3.1,-side*w*.25)
      b.flat(u,.025,v,.27,w*.425,a,white)
      const [e,s]=from(x,z,a,0,side*(w*.5+.52))
      if(!roads.busy(e,s,.28)&&!nav.test(e,s,1.27,.065,.388)){
        // Touch-readable apron, with a clear 1.2 m dropped centre.
        for(const offset of [-1.064,1.064]){
          const [k,l]=from(e,s,a,offset,.027)
          b.flat(k,.023,l,.922,.732,a,0xfdf6dd,A.street,[.009,.008,.492,.492])
        }
        b.flat(e,.026,s,1.174,.134,a,0xa7a49f,A.dressed,[0,0,.32,.053])
      }
    }
  }
  for(const line of data.rails)lineMap(line,(a,c)=>{
    const q=batch(a),angle=curve(a,c),l=length(a,c)
    if(l<.28)return
    if(!nearLegacy(...a))q.flat((a[0]+c[0])*.5,.014,(a[1]+c[1])*.5,l,2.61,angle,
      0xffffff,A.sleeper,[0,-1.305,max(1,round(l/.62)),1.305])
    for(const s of [-1,1]){
      const v=s*.718
      if(!nearLegacy(...a))q.strip(from(...a,angle,0,v),from(...c,angle,0,v),.048,.095,0x7d7770)
    }
  })
  for(const b of groups.values())b.finish(district,'Quays and carriageway',false,true,275)
  return update
}

export function crossingDetail(b,p){
  const {x,z,a,w,lights,side}=p
  const d=a+side*PI/2
  b.post(x,-.023,z,3.28,.054,0x929996,8,.049)
  b.post(x,.01,z,.32,.115,0x586467,7,.096)
  for(let i=0;i<4;i++){
    b.post(x,.45+i*.355,z,.179,.056,0x305b95,7,.055,false)
    b.post(x,.629+i*.355,z,.176,.056,0xe6e5df,7,.055,false)
  }
  const [u,v]=from(x,z,d,0,.082)
  if(lights){
    b.box(u,2.65,v,.305,.88,.205,0x202725,d)
    for(let i=0;i<3;i++){
      const [j,k]=from(u,v,d,0,.109)
      b.panel(j,2.32+i*.261,k,.154,.156,d,i===2?0xa94432:0x283435)
      b.box(u,2.51+i*.261,v,.256,.04,.32,0x253134,d)
    }
    b.box(u,1.12,v,.125,.256,.13,0x255e95,d)
  }else{
    b.box(x,2.66,z,.69,.69,.065,0x596566,d)
    b.sign(u,2.316,v,.69,.69,d,'Pedestrian crossing')
  }
}
