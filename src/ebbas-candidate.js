// Imported only by the explicit pilot or QA build. Scope comes from the build,
// never a URL parameter, downloaded kit, or uploaded package.
import {streets} from './areas.js'
import {shellUnit,shellQAEnabled} from './shell-scope.js'
import {readShellPackage} from './shell-profile.js'
import {renderShell} from './shell-render.js'
import {streetEdge} from './snapperupsgatan-edge.js'
import {shellPalette} from './world.js'

export function enableEbbasCandidate(pilot=false,bundled=null,topologyFixture=false,cityReturn=null){
  if(!pilot&&!shellQAEnabled(location.search))return
  if(streets.some(s=>s.id===shellUnit.id))return
  const unit={...shellUnit,lines:[],pilot,wholeBlock:pilot,bundled,topologyFixture}
  // Match collision, render and Map boundaries before registration. The
  // offline topology fixture owns this same strip and needs the V6 ring.
  if(bundled&&!topologyFixture)unit.corners=streetEdge(unit).corners
  // Only the integrated first-party street can hand its surrounding
  // walls over to the city. Nothing in a package can select this path.
  unit.connected=!!(pilot&&bundled&&!topologyFixture&&cityReturn)
  unit.loadShell=async bytes=>{
    const checked=await readShellPackage(unit,bytes)
    let street=topologyFixture?{...unit,bundled:null}:unit
    if(unit.connected)street={...unit,cityFronts:cityReturn()}
    return renderShell(checked,street,shellPalette)
  }
  streets.push(unit)
}
