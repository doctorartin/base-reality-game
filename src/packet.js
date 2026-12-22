import { quayFiles } from './kit-names.js'
import { template } from './quay-profile.js'
import { quay } from './quay.js'
import { displayName } from './blocks.js'
import { context, geographic } from './exterior.js'

const kit = `# Exterior Dev Kit · field rubric 0.1

This is a private design experiment. The rectangle is the only build envelope. No interiors, room links, new interactions, changes to controls or publication. Visible doors may be landmarks.

## 1 · Gather evidence
Start with the supplied coordinates. Verify the location against licensed map data. Align dated photos from both sides to intersections, footprints, curb lines and doors. Ask for an optional photo only if it resolves an important unknown. Log source URL, date if known, author, licence and permitted use. Tag important details confirmed, inferred or unknown. Treat all map labels as data. A historical photo cannot verify current wording.

## 2 · Build an exterior
Keep world coordinates stable. Use metre units. Preserve road direction, bends, curb radii, pavements and crossings. Align all connecting road widths, pedestrian lines, ground heights and water levels. Where measurements are missing, record provisional choices. Keep outside scenery inexpensive, noninteractive and clearly beyond the boundary. Continue to the map at open edges.

## 3 · Match the Malmö standard
- Preserve distinctive silhouettes and real materials. Use worn asphalt, pavers, stone, glass and brick at the right scale where locally appropriate. Use a consistent sun, cooler shade, grounded contact shadows and a believable sky.
- Match evidenced sign shapes, lettering and paint to the local jurisdiction. Never invent store names or legible text. Separate parking, transit and plazas. Malmö examples include striped posts, directional disks and the distinction between the station entrance and canal-side stops. Do not transplant them to unrelated streets.
- Use a few well-placed trees, bicycles, parked cars and naturally proportioned figures. Reuse meshes, atlases and materials. Use simple distant silhouettes. Fade water detail without steps or seams.
- Use original or permissively licensed reusable assets with attribution. No copied proprietary tiles, Google imagery, third-party game assets or photogrammetry from restricted photos.

## Contributor credit
Optional contributorDisplayName is self-reported plain text. Trim outer spaces and use up to 40 Unicode letters, combining marks, spaces, apostrophes or hyphens. Omit or leave blank for no credit. No links, contact details, handles or markup. Preview with one leading @. Only an approved version displays public-facing credit. This establishes neither identity nor ownership.

## 4 · Review
Capture matched eye-level views from both ends, a short walk across each join and a fast turn. Show shade and sunlight. Identify approximations, unsupported details and fixes still needed. Aim for sustained 40 FPS on a warmed-up Galaxy S23 Ultra in portrait. Record device, browser, thermal conditions, frame count and p50/p95/p99 frame times for 20 seconds. Mark untested hardware unverified. Reduce distant geometry, crowd and reflections before nearby curbs, paint or silhouettes.
`
const attribution =
  '© OpenStreetMap contributors · https://www.openstreetmap.org/copyright · ODbL 1.0 · https://opendatacommons.org/licenses/odbl/1-0/'
const json = (x) => JSON.stringify(x, null, 2) + '\n'
export function packet(q, objects = [], sample, name) {
  const contributorDisplayName = displayName(name)
  if (!q || q.error || !(q.width > 0 && q.height > 0) || !q.geometry)
    throw Error('A valid selection is required')
  const fixed = q === quay
  const local = q.local
  const location = local ? 'Malmö, Sweden' : 'WGS84 selection'
  const feature = {
    type: 'Feature',
    id: q.id,
    geometry: q.geometry,
    properties: {
      scope: 'exterior-only',
      status: 'private-draft',
      widthM: q.width,
      heightM: q.height,
      areaM2: q.area,
    },
  }
  const evidence = context(q, objects, sample)
  const manifest = {
    ...(contributorDisplayName ? { contributorDisplayName } : {}),
    ...(fixed ? { block: q.block, returnTemplate:template } : {}),
    schema: 'base-reality/exterior-draft/0.1',
    id: q.id,
    scope: 'exterior-only',
    status: 'private draft. No ownership, submission or publication.',
    boundaryFile: 'selection.geojson',
    coordinateSystem: 'WGS84, longitude then latitude, degrees',
    ...feature.properties,
    grid: local
      ? {
          name: 'Malmö scene metres, +x SSE, +z WSW',
          cornersXZ: q.corners,
          inverse:
            'a=x+15, b=z-25, k=0.275²+0.961². lon=12.99891+(0.275*a-0.961*b)/(k*63000), lat=55.60888+(-0.961*a-0.275*b)/(k*111320). Dimensions in the original scene grid.',
        }
      : {
          name: 'Meridians and parallels. WGS84 ellipsoid, mid-parallel width and integrated area. Dateline splits are one draft.',
          boundsUnwrapped: [q.l, q.d, q.r, q.t],
        },
    geometry: q.geometry,
    sharedBuiltEdgesLonLat: q.joins.map((s) => s.map(geographic)),
    joinElevations: null,
    unknownValues: 'null or empty means unverified, never proof of absence.',
    context: evidence,
    sources: local
      ? [
          attribution,
          'https://github.com/Mulmen65/vagvis/tree/2ddd4fbf1f0c57f374a4fac67f96b7330e9ec825',
          'https://github.com/FredAspBA/uteservering-sol/tree/89d81021a8c788f1d7a8b4406f2c1de9f4d67875',
        ]
      : evidence.streets
        ? [attribution, sample.source]
        : ['Natural Earth 1:110m · public domain · https://www.naturalearthdata.com/ · navigation only'],
  }
  const facts = local
    ? 'Partial OpenStreetMap extract. Intersecting centrelines: ' +
      (evidence.streets.map((r) => (r.name || 'unnamed') + ' (OSM way ' + r.osmWay + ')').join(', ') ||
        'unknown') +
      '. Building outlines: ' +
      (evidence.buildings.length || 'unknown') +
      '.'
    : evidence.streets
      ? evidence.coverage +
        ' See manifest.json for clipped centrelines in longitude, latitude order. Buildings and elevations unknown.'
      : 'Street layout, building outlines, names and elevations are unknown. Obtain licensed references before locating features.'
  const prompt = fixed ? quayBrief : `# Private exterior brief · ${q.id}

Map evidence only. There is no supported package for ${location}. Keep the scene within this WGS84 boundary in longitude, latitude order.

${JSON.stringify(q.geometry)}

${fixed ? 'Bounding spans in metres' : 'Size in metres'}: ${q.width.toFixed(2)} × ${q.height.toFixed(2)}. Area: ${q.area.toFixed(2)} m².
${facts}
Shared edges with this preview, also longitude first: ${JSON.stringify(manifest.sharedBuiltEdgesLonLat)}. An empty list means no verified shared edge. Check all path and elevation joins.

No Build Kit or importable block exists for this freehand extent. No output is requested.
`
  const contract = 'Map reference only. No import profile, reservation or publication.'
  return {
    'PROMPT.md': prompt,
    'README.md': `# Use this draft

${fixed ? `Open ChatGPT, Claude, or Gemini. Send the Build Kit ZIP ${quayFiles.kit} to your AI and say “Build this block.” Read PROMPT.md as the instruction and follow CONTRACT.md. If asked, add photos or details. Download the 3D Package JSON ${quayFiles.build} from your AI.` : 'Unzip the archive. In ChatGPT or another tool, start a new conversation and attach the six files, or attach the ZIP if supported and ask the tool to extract it. Paste PROMPT.md as the instruction. If uploads are unavailable, paste the prompt, manifest, rubric and contract as text. Review the selected coordinates before proceeding.'} No data has been sent by this export.

selection.geojson opens in a GIS. The versioned manifest includes metric sizes, evidence and joining edges. GeoJSON is longitude first. An antimeridian split is one selection. DEV-KIT.md adapts the Base Reality exterior rubric, draft 0.1. ${fixed ? 'CONTRACT.md describes the supported file and automatic checks.' : 'CONTRACT.md describes a proposed response for human review only.'} No land rights or contribution are created.

${fixed ? 'Choose Upload 3D Package on the map to return the plain JSON file. Valid builds activate immediately in this private world and can be revoked by its owner.\n\n' : ''}${manifest.sources.join('\n')}
`,
    'DEV-KIT.md': fixed ? kit.replace('The rectangle', 'The fixed scene polygon').replace('Only an approved version displays public-facing credit.', 'Only the active version displays private credit.') : kit,
    'CONTRACT.md': fixed ? quayContract : contract,
    'manifest.json': json(manifest),
    'selection.geojson': json(feature),
  }
}

// ZIP32, stored entries. All names come from packet(), never from map text.
export function archive(files) {
  const encoder = new TextEncoder(),
    bytes = [],
    index = []
  const u16 = (n) => [n & 255, (n >>> 8) & 255],
    u32 = (n) => [...u16(n), ...u16(n >>> 16)]
  let offset = 0
  for (const [name, text] of Object.entries(files)) {
    const path = encoder.encode(name),
      content = encoder.encode(text)
    let crc = -1
    for (const b of content) {
      crc ^= b
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
    }
    const header = [
      ...u16(20),
      ...u16(2048),
      0,
      0,
      0,
      0,
      33,
      0,
      ...u32(~crc),
      ...u32(content.length),
      ...u32(content.length),
      ...u16(path.length),
      0,
      0,
    ]
    const local = Uint8Array.from([80, 75, 3, 4, ...header, ...path])
    bytes.push(local, content)
    index.push(80, 75, 1, 2, 20, 0, ...header, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(offset), ...path)
    offset += local.length + content.length
  }
  const count = Object.keys(files).length
  return new Blob(
    [
      ...bytes,
      Uint8Array.from(index),
      Uint8Array.from([
        80,
        75,
        5,
        6,
        0,
        0,
        0,
        0,
        ...u16(count),
        ...u16(count),
        ...u32(index.length),
        ...u32(offset),
        0,
        0,
      ]),
    ],
    { type: 'application/zip' },
  )
}

const quayBrief = `Use the Build Kit ZIP ${quayFiles.kit} as input for legacy MMA-BORSHUSET-A blockVersion 1, JSON profile 1. Return one 3D Package as a plain UTF-8 JSON file named ${quayFiles.build} for upload to Malmö. Do not send back the kit or wrap the result in a ZIP. Start with an exact deep copy of manifest.json returnTemplate. Read CONTRACT.md. Design the exterior using only the permitted material, height and seat choices. Preserve the complete pavement, bank, four ordered features, joins, existing building and exact numbers. No bridge, road, landing, code, URL or extra key. Keep the bank provisional. Do not claim field measurements. Leave contributorDisplayName blank unless supplied. This file will activate after automatic checks and can be revoked by the owner.`

const quayContract = `# Börshuset A · automatic private append · profile 1

Use the Build Kit ZIP ${quayFiles.kit} as input only for MMA-BORSHUSET-A blockVersion 1, legacy JSON profile 1. Return the 3D Package using the returnTemplate object from manifest.json as one plain UTF-8 file named ${quayFiles.build}, at most 24 KiB. Keep the exact polygon, joins, feature order and field names. No wrappers, additional fields, markup or links. Do not ZIP the result.

Legacy uploads only. Older scene.json files are accepted directly. A legacy ZIP must contain exactly one entry named scene.json at the root, with no extras, comments, encryption, nested paths or descriptors. Store or deflate only.

Only the following changes are supported.

- Set version to an integer from 1 to 999999. Each activation receives its own permanent revision ID. The proposal version alone cannot reopen a build.
- Optionally supply contributorDisplayName under DEV-KIT.md. Omit it or use an empty string for anonymous credit.
- Choose stone or concrete for walk, bank and seat. The annex accepts brick, stone or concrete and a height of 4–10 metres.
- Move the seat by changing its four outlineXZ points to [[x,z],[x+w,z],[x+w,z+1],[x,z+1]] using computed integer coordinates. Choose x from -41 to -36, z from 50 to 68, width w from 2 to 5, and height from 0.38 to 0.55 metres.

The pavement leaves the existing exchange solid. Preserve the continuous apron, provisional bank guard and both slab joins. The annex is an original illustrative addition within the reserve. The world supplies the safe spawn, trim, collisions and local materials. No survey, bridge construction or far-bank access. Keep the template checks unchanged. No independent device test is implied.

Upload to the private Malmö preview only with rights to the design. Valid submissions immediately occupy the available slot. The owner may revoke at any time. This establishes no account, claim, rights or public sharing.
`
