import { geographic } from './exterior.js'

export function kitMetadata(area) {
  const [longitude, latitude] = (area.ll||geographic(area.center)).map(value => value.toFixed(6))
  const coordinates = latitude + ', ' + longitude
  let description
  if (area.id === 'MMA-BORSHUSET-A') {
    description = 'Quay exterior preview with a promenade, bank and annex beside Börshuset.'
  } else if (area.id === 'MMA-CENTRALPLAN') {
    description = 'Walking surface on the station approach beside Malmö C. The mapped platform canopy is reserved in full.'
  } else if (area.id === 'MMA-SKEPPSBRON-QUAY') {
    description = 'Harbour-side street surface along Skeppsbron and the Carlsgatan approach. The quay alignment is schematic.'
  } else if (area.catalog||area.world) {
    description=area.description
  } else if (area.cityReach) {
    description = 'Posthuset and Glasvasen on both sides of Neptunigatan. Existing junction retained. Exterior proportions and entrances estimated.'
  } else if (area.shellScope) {
    description = 'Snapperupsgatan 10 · Three exteriors on a separate 45 m street. Side and rear details and heights are estimates. The opposite frontage is outside the pilot.'
  } else if (area.frontageDraft) {
    const count = area.buildings.length
    description = 'Exterior evidence draft for ' + count + ' mapped building footprint' + (count === 1 ? '' : 's') + ' along ' + area.label + '.'
  } else {
    description = 'Street surface prototype for ' + area.label + ' with a bounded paving area and shared street edges.'
  }
  return {schema:'wayfinder/build-kit/1', blockId:area.id, name:area.label, description,
    latitude, longitude, coordinates,
    mapsUrl:'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(coordinates)}
}
