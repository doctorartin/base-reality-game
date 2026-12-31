// Portable context for this selection. Build rights still come only from the
// existing signed site or city plan. Never pass the local draft list here.
import {regionalScene} from './reference.js'
import {ll,es,outline} from '../malmo/places.js'
import trips from '../malmo/trips.json' with {type:'json'}
import {crossingOf} from '../malmo/links.js'
import {contains,local} from './site.js'
import {localPoint} from '../exterior.js'

const point=p=>es(...localPoint(p))
const wgs=p=>ll(...p).map(v=>+v.toFixed(7))
const inBounds=([x,z],[l,t,r,b])=>x>=l&&x<=r&&z>=t&&z<=b
const round=p=>p.map(v=>+v.toFixed(2))
import {coverage as frame} from '../malmo/coverage.js'
const index='world/index.json'
export const directionsForWorld='Open world/map.svg for the whole region. Read world/index.json. Check every crossing in world/edges.json against map.json and the signed selection. The regional lines are simplified. Resolve differences against the signed connections, current neighbouring builds and detailed local references before modelling. Keep the unbuilt road and both pavements continuous to the exact edge. Check the grade and land on each side. Leave all other published work and its credit intact. Test both driving directions and walking before handoff. The regional layer is shared reference data. Do not copy it into work.json, add duplicate distant terrain, claim neighbours or move a site boundary.'
// Capture intersections in the exact local frame of each site, including
// a through street that has neither endpoint in the selection. Reject
// tangent touches and collinear edges as evidence of connectivity.
export function roadEntries(site,roads,allowed){
  const ring=site.ring.map(p=>local(site.geo,p))
  const polygon=site.ring.map(localPoint),out=[]
  const xs=polygon.map(p=>p[0]),zs=polygon.map(p=>p[1])
  const l=Math.min(...xs),t=Math.min(...zs),r=Math.max(...xs),b=Math.max(...zs)
  const project=p=>local(site.geo,ll(...es(...p)))
  for(const n of allowed){
    const [way,name,width,path]=roads[n]
    for(let i=1;i<path.length;i++){
      const a=path[i-1],q=path[i]
      if(Math.max(a[0],q[0])<l||Math.min(a[0],q[0])>r||Math.max(a[1],q[1])<t||Math.min(a[1],q[1])>b)continue
      const [x,z]=project(a),[u,v]=project(q),dx=u-x,dz=v-z,len=Math.hypot(dx,dz)
      if(len<.01)continue
      for(let j=0;j<ring.length;j++){
        const [h,k]=ring[j],[p,s]=ring[(j+1)%ring.length],ex=p-h,ez=s-k
        const det=dx*ez-dz*ex
        if(Math.abs(det)<1e-8)continue
        const m=((h-x)*ez-(k-z)*ex)/det,f=((h-x)*dz-(k-z)*dx)/det
        if(m<0||m>1||f<0||f>1)continue
        const px=x+m*dx,pz=z+m*dz
        const side=d=>contains(ring,[px+d*dx/len,pz+d*dz/len])
        const inside=side(.05)
        if(inside===side(-.05)||out.some(o=>o.way===way&&Math.hypot(o.point[0]-px,o.point[1]-pz)<.1))continue
        const sign=(inside?1:-1)/len
        out.push({way,name,width,point:round([px,pz]),inward:[dx,dz].map(a=>+(a*sign).toFixed(5)),edge:j})
      }
    }
  }
  return out
}
function overview(data,roads,land,allowed){
  // Static vector reference, no network, user markup, code, images or fonts.
  const path=(p,loop=false)=>'M'+p.map(([x,y])=>Math.round(x)+','+Math.round(y)).join(' ')+(loop?'Z':'')
  const roadLines=allowed.map(n=>path(roads[n][3].map(q=>es(...q)))).join('')
  const landPath=land.map(r=>path(r.map(q=>es(...q)),true)).join('')
  const region=path(outline,true)
  const routes=data.corridors.map(c=>path(c.line.map(point))).join('')
  const publicShapes=data.published.map(p=>path(p.ring.map(point),true)).join('')
  const focus=data.selection.map(r=>path(r.map(point),true)).join('')
  const [l,t,r,b]=frame
  const mark=([x,z],label,offset=0)=>{
    const anchor=x>750?'end':'start',shift=anchor==='start'?113:-113
    return '<circle cx="'+x+'" cy="'+z+'" r="60" fill="#087359" stroke="white" stroke-width="16"/>'+
      '<text font-size="118" font-weight="700" fill="#053d36" paint-order="stroke" stroke="#fff" stroke-width="32" x="'+(x+shift)+'" y="'+(z+40+offset)+'" text-anchor="'+anchor+'">'+label+'</text>'
  }
  const labels=data.published.map(p=>p.trip?mark(point(p.mark),p.trip==='emporia'?'Emporia':'Övägen'):'').join('')
  const base='<rect x="'+l+'" y="'+t+'" width="'+(r-l)+'" height="'+(b-t)+'" fill="#b9dbe5"/>'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1560" viewBox="0 0 1600 1560" font-family="system-ui, sans-serif">
  <title>Malmö • Connected streets and selected area</title>
  <rect width="1600" height="1560" fill="#fafaf6"/>
  <g fill="#093932"><text x="54" y="67" font-weight="750" font-size="43">Malmö</text>
  <text x="54" y="105" font-size="21">Regional game map   /   North up</text>
  <g font-size="22" transform="translate(475 72)">
  <rect x="0" y="-19" width="25" height="25" fill="#ffcf32" stroke="#995800"/><text x="40">Your selection</text>
  <rect x="247" y="-19" width="25" height="25" fill="#8fe5bc" stroke="#08624f"/><text x="287">Built area</text>
  <path d="M470,-6h50" stroke="#778784" stroke-width="6"/><text x="536">Street reference</text>
  <path d="M804,-6h50" stroke="#1859d6" stroke-width="6"/><text x="870">Drive test</text>
  </g></g>
  <defs><clipPath id="window"><rect x="${l}" y="${t}" width="${r-l}" height="${b-t}"/></clipPath></defs>
  <g transform="translate(50 136) scale(${1500/(r-l)}) translate(${-l} ${-t})" clip-path="url(#window)">
  ${base}<path d="${landPath}" fill="#f1f0e9"/>
  <path d="${region}" fill="#92dfbe" stroke="#07654b" stroke-width="12"/>
  <path d="${roadLines}" fill="none" stroke="#748581" stroke-width="5.6" stroke-linecap="round" opacity=".8"/>
  <path d="${routes}" fill="none" stroke="#fff" stroke-width="39" stroke-linejoin="round"/>
  <path d="${routes}" fill="none" stroke="#1859d6" stroke-width="23" stroke-linejoin="round"/>
  <path d="${publicShapes}" fill="#6fd9ad" stroke="#08624f" stroke-width="17"/>
  ${mark([0,0],'Malmö')}${labels}
  <path d="${focus}" fill="#ffcf32" stroke="#995800" stroke-width="16" stroke-linejoin="round"/>
  <g transform="translate(-5650 5940)"><path d="M-8 0h1016" stroke="#122d27" stroke-width="58"/><path d="M500 0h492" stroke="white" stroke-width="41"/><text y="-68" font-size="112" font-weight="650">1 km</text></g>
  </g>
  <g fill="#103d35" font-size="19"><text x="52" y="1486">Grey streets show regional context. Coverage and access vary. Only the signed selection is editable.</text>
  <text x="52" y="1521">© OpenStreetMap contributors · ODbL 1.0   /   Base Reality   /   Game reference only</text></g></svg>`
}
export async function kitRegion(sites,places,scene=regionalScene()){
  if(!scene?.regionalData||!sites.length||!sites.some(s=>!s.entry&&s.kind!=='interior'&&inBounds(point(s.mark),frame)))return
  const {atlas,field}=scene.regionalData
  const info=await new Response(new Blob([field]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
  if(info.schema!==1||JSON.stringify(frame)!==JSON.stringify(info.extent)||!info.wayRows.length||info.count!==scene.buildings.length)
    throw Error('The regional reference changed. Reload the map and try again.')
  const published=[]
  for(const p of places){
    if(p.draft||p.study||p.private||p.sample&&!crossingOf(p)||p.kind==='interior'||!p.mark||!p.ring?.length||!inBounds(point(p.mark),frame))continue
    // Names are public on the map. No accounts, private notes, reservations,
    // uploaded bytes, creator contact details or executable text in the SVG.
    published.push({name:p.name,kind:p.kind,revision:p.rev,mark:p.mark,ring:p.ring,trip:crossingOf(p)?.trip})
  }
  const data={format:'base-reality.region/1',area:'Malmö',date:info.date,credit:info.credit,
    license:'https://www.openstreetmap.org/copyright',regionBounds:[wgs(frame.slice(0,2)),wgs(frame.slice(2))],
    units:'WGS84 [longitude, latitude]. Bounds are the NW and SE corners of the indexed window, including water. See site.json for build limits.',
    corridors:published.filter(p=>p.trip).map(p=>({destination:p.name,revision:p.revision,
      line:trips[p.trip].points.map(([e,s])=>wgs([e/100,s/100])),
      note:'In-game test drive. Verify each street connection and any changes at the active release.'})),
    selection:sites.map(s=>s.ring),authored:outline.map(wgs),published,
    files:{'edges.json':'Road crossings grouped by selection index. Point and estimated width in site metres. Inward is a unit vector into the site. Edge is a zero-based ring segment index. A candidate is not a verified path, exact elevation, right of way or permission to edit.',
      'atlas.json.gz':'Gzip JSON. roads = [OSM way ID, name, estimated width in metres, line]. buildings = complete simplified rings. land = dry land rings. All coordinates in the game frame below.',
      'field.json.gz':'Gzip JSON. wayRows indexes roads at grade in this release. rows index the streamed street cells. A road crossing another line does not prove a drivable junction. Ground access and individual details can be incomplete.'},
    gameFrame:{origin:[-15,25],east:[.275,-.961],south:[.961,.275],originWgs84:[12.99891,55.60888],metresPerDegree:[63000,111320]},
    counts:{roads:scene.roads.length,atGrade:info.wayRows.length,buildings:info.count,cells:info.rows.length},
    instructions:directionsForWorld}
  const edges=sites.map((site,selection)=>({selection,roads:roadEntries(site,scene.roads,info.wayRows)}))
  const files={[index]:JSON.stringify(data,null,2),'world/edges.json':JSON.stringify(edges,null,2),'world/map.svg':overview(data,scene.roads,scene.land,info.wayRows),
    'world/atlas.json.gz':atlas,'world/field.json.gz':field}
  return {files,reference:{index,map:'world/map.svg',crossings:'world/edges.json',coverage:data.regionBounds,counts:data.counts,
    publicAreas:published.map(p=>({name:p.name,revision:p.revision,mark:p.mark})),frame:'WGS84 · regional reference only'}}
}
