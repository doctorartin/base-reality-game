import plan from './plan.json' with {type:'json'}
import {inside,along} from '../stockholm/streets.js'

// Reuse the MMA Builder Kit transform exactly, including its non-unit length.
// Authored neighbourhood geometry is east/south in metres. Game entities
// and legacy shells stay in the original Skeppsbron coordinate system.
const a=.275, b=.961, k=a*a+b*b
export const bearing=Math.atan2(b,a)
export const scale=Math.sqrt(k)
export const xz=(e,s)=>[a*e+b*s-15,-b*e+a*s+25]
export const es=(x,z)=>[(a*(x+15)-b*(z-25))/k,(b*(x+15)+a*(z-25))/k]
export const ll=(e,s)=>[12.99891+e/63000,55.60888-s/111320]
export const outline=plan.outline
export const ring=outline.map(p=>xz(...p))
// Keep the signed perimeter and the published routes independent of
// the precise line taken around street furniture. On the first approach
// to Gustav, bend two metres east of the northernmost bronze basin.
const south=plan.routes.ebba_triangeln.slice()
south.splice(south.findIndex(([,s])=>s>635),0,[150.11,636.1])
export const walks={...plan.routes,ebba_triangeln:south}

export function edge(x,z){
  let nearest=Infinity
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const u=ring[j],v=ring[i]
    if((u[1]-z)*(v[1]-z)>nearest||(u[0]-x)*(v[0]-x)>nearest)continue
    nearest=Math.min(nearest,along(x,z,u,v))
  }
  return (inside(ring,x,z)?1:-1)*Math.sqrt(nearest)
}

// Heading follows the same sign as the orbit camera. These are outdoor
// arrival points only. The existing city opening and its shared setups win.
export function lookAt(e,s,u,v){
  const [x,z]=xz(e,s),[X,Z]=xz(u,v)
  return Math.atan2(x-X,z-Z)
}
const stop=(id,label,p,at,pitch=.06)=>({
  id:'MMA-'+id,label,spawn:xz(...p),ll:ll(...p),yaw:lookAt(...p,...at),pitch
})
export const stallPoint=[109.19,257.59,-Math.PI+.645]
export const stops=[
  stop('TRIANGELN','Triangeln station',[80,1583],[99,1609],-.072),
  stop('TURNING-TORSO','Turning Torso',[-1359,-425],[-1423,-490],-.529),
  stop('MARKNAD','Stortorget market',[106.51,255.98],[110,256.63],.097),
  stop('STORTORGET','Stortorget',[121,273],[163,273],-.109),
  stop('GUSTAV-ADOLF','Gustav Adolfs torg',[139.46,677.54],[145,629.43],-.022),
  stop('LILLA-TORG','Lilla torg',[-15.17,415.32],[-7.836,451.4],-.039),
  stop('TRIANGELN-TORG','Triangeln square',[124,1322],[157,1394],-.19),
  stop('SODERTULL','Davidshallsbron · Södertull',[116.774,866.26],[116.946,832.817],-.027),
  stop('FRIISGATAN','Friisgatan',[563.97,1584.22],[588.521,1590.761],-.044),
  stop('SUNDSPROMENADEN','Sundspromenaden',[-1684.291,-356.8],[-1708,-405],.038),
  stop('MALMO-LIVE','Malmö Live',[-305.2,110.5],[-332.834,97.232],-.052),
  stop('INRE-FYR','Malmö Inre fyr',[-211.61,-367.842],[-189.293,-405.662],-.173),
  stop('KUNGSPARKEN','Kungsparken',[-409.9,607.46],[-419.55,623.75],-.043),
  stop('STADSBIBLIOTEKET','Stadsbiblioteket',[-316.056,891.381],[-308.336,931.017],-.118),
  stop('SLOTTSMOLLAN','Slottsmöllan',[-775.995,704.4],[-810.268,645.206],-.111),
  stop('MALMOHUS','Malmöhus slott',[-785.53,375.255],[-752.228,430.746],-.071)
]
export const findStop=area=>stops.find(stop=>stop.id===area)
export const pin=(x,z)=>stops.find(stop=>Math.hypot(x-stop.spawn[0],z-stop.spawn[1])<.1)
