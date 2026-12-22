import { Group } from 'three'
import { attachStationContext } from './station-context.js'
import { attachStationDetails } from './station-details.js'
import { attachApproaches } from './station-approaches.js'
import { attachStationFrontage, portalJambs } from './station-frontage.js'
import { attachStationMassing } from './station-massing.js'

const stationId = 'MMA-MALMO-C-STATION'

// The original facade, linking range, clock tower and shed roof spans are
// already in the V6 static batch. The station owns one supplemental exterior
// group across street-package boundaries. It never owns a street's paving.
export function attachStationExterior(block, palette) {
  const existing = block.children.find(child => child.userData.stationId === stationId)
  if (existing) return existing
  if (!attachStationContext(block)) {
    console.warn('Malmö Centralstation exterior unavailable: the two V6 scenery cards could not be identified.')
    return null
  }
  const exterior = new Group()
  exterior.name = 'Malmö Centralstation exterior'
  exterior.userData.stationId = stationId
  attachStationDetails(exterior)
  attachStationMassing(exterior, palette, !!block.userData.connected)
  const frontage = attachStationFrontage(block, exterior)
  const barriers = attachApproaches(exterior, palette, !!block.userData.connected)
  if (frontage) barriers.push(...portalJambs)
  exterior.userData.barriers = barriers
  block.add(exterior)
  return exterior
}
