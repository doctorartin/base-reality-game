// Fixed, data-only profile. The runtime supplies rigs and simulation, so
// future improvements also reach accepted streets from older exporters.
export const legacyLife=Object.freeze({
  revision:26,people:'shared-pavements',drivers:'keep-right',detail:'mobile-near-far',
  wheelMotion:'distance',yieldTo:'pedestrians-and-signals',ambient:'local-reactions'
})
export const life28=Object.freeze({
  ...legacyLife,revision:28,selection:'camera-precision',damage:'independent-parts',
  surfaces:'local-materials',residents:'landmark-faces-layered-clothing'
})
export const lifeRules=Object.freeze({
  ...life28,revision:30,residents:'shared-sculpted-rig',portrait:'landmarks-and-blink',
  wardrobe:'layered-local-materials',lod:'adaptive-textured-near'
})
export function validLife(value){
  return [lifeRules,life28,legacyLife].some(profile=>value&&typeof value==='object'&&
    Object.keys(value).length===Object.keys(profile).length&&
    Object.entries(profile).every(([k,v])=>value[k]===v))
}
export const lifeGuide=`# Street life and mobile detail

Respect this kit's scope. A surface-only or interior job keeps exterior simulation intact. For a street, record quiet, everyday or busy activity from evidence. The engine provides animated people and vehicles. Never bake traffic, static crowds or scripts into meshes.

## Prepare a route
Follow mapped road centrelines, world axes and adjacent curbs. Keep 1.5 m of continuous clear pavement, including corners, door landings, bench fronts and bicycle exits. One person should pass several fixtures within 3 m on the same level. Avoid short patrols, intersecting walkers, inaccessible benches, vehicle lanes and evenly spaced sentries. Keep crossings clear. Provide a clear approach to both ends of a bike rack. Leave room to sit, talk and move away from danger.

On Swedish roads drive on the right, follow bends and direction arrows, brake before red lights, yield at crossings and check for pedestrians, traffic and obstacles when parking and merging. Place parking only in verified bays. Preserve lanes and keep traffic off pedestrian plazas. If the map cannot support a safe route, leave that segment free of simulated cars. Use the shared drivable vehicles with doors, turning wheels tied to actual travel, seats, collision, damage and independent tyres.

## Minimum character standard · V29 or better

Use the shared runtime rig for every new resident, driver and officer. The exporter embeds the character profile in scene.json. Older packages inherit today's characters when played. Never substitute flat figures, baked crowds or custom character scripts. The creator avatar and special guests are reserved for the game.

At arm's length require a sculpted head with at least 64 samples per facial ring on the shared close mesh, landmark-aligned skin and eyes, animated lids and a tapered neck. Match the jaw, hairline, ears, facial hair and age. Fit collars, cuffs and seams to the body and distinguish materials and local uniforms. Use only cleared references. Walk past and inspect from front, profile and behind on a phone. Confirm no white masks, clipping or lost clothing through targeting, blinks and adaptive detail changes. Preserve a clear centre sightline while inspecting. Unzoomed camera pans must not show a reticle.

## Inspect at walking distance
Use real proportions, textured skin with distinct faces and blinking eyes, hair, cloth, leather highlights and details appropriate to the local uniform. Preserve the shared skeleton and animation timing. Use the shared near and far representations, limited crowd density and batched materials on phones. Detail each building on every side, with textured surfaces, entrances, roofs and closed collision volumes. Keep interactive objects individually selectable with lasting animated outcomes.

## Street detail and close inspection
Use permission-cleared references for scale and layout. Never paste street imagery, map controls, portraits or logos into textures. Estimate missing detail using the nearest matching local fixture and flag estimates. Vary jaw, complexion, age, hairstyle, facial hair and layered clothing on the shared resident rig. Check eyelid alignment, jaw and collar clearance and the head-to-neck transition in close shoulder view. Approach and leave a highlighted pedestrian as the detail level changes, including in reduced detail. Confirm the face stays textured at close range.

In Malmö, distinguish aggregate concrete slabs, jointed granite edging, worn offset setts and asphalt. Reproduce the local lamp base, shaft, housing and frosted head. Give signs thickness, grey backs, clamps, correctly coloured borders, Swedish lettering and pictograms. Respect the site of each sign. Include hooded red, amber and green lenses, cycling symbols where appropriate and a pedestrian button at hand height. Keep all details in the kit budget. Model glass, lamp heads, lenses and mounts as separate parts. Use shared street assets for active fixtures, with working signal channels. No flattened street furniture or painted-on lights.

Slowly pan from a person to a neighbouring door, bike and pole. Confirm distinct focus and actions. Aim at the whole visible door from the foot of the stairs and on each tread. Check the focus frame at range and allow entry only from a reachable approach. Test individual light and window impacts, retained supports, wheel damage, resets and uninterrupted routes. Record unsupported custom parts explicitly.

## Preview before submitting
Walk both directions across each seam. Watch a full traffic cycle from the curb. Check wheel motion, parking, boarding, yielding and clearance after a vehicle stops. Check variable walking speeds, rests, conversations, bike use where available and distinct witness reactions including fleeing, screams and intervention. Test sound muted too. Review a close face and distant silhouettes in portrait and landscape. Report anything you could not verify. Keep the profile assigned by the exporter. Never supply custom behavior code.`
