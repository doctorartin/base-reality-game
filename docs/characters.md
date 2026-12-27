# People in Base Reality

## Adding a resident to a street

Use the existing `br/walker@1` object once per person. This example assumes a six-metre clear sidewalk in the site's own coordinate frame. Move the two ends to actual surveyed pavement and run the kit's checker and game viewer.

```json
{"id":"commuter","mesh":"br/walker@1","x":-3,"z":1,"turn":90,"outfit":9,"to":[3,1]}
```

- `to` is an optional walking destination. Choose real reasons to be there, such as a station approach, a seat or a store. Avoid car lanes, unplayable scenery, conflicting paths and inaccessible entrances. Reserve room to pass. Use the same outfit on return visits and vary adjacent people.
- `outfit` takes an existing number from 1 through 11. Leave it out to use the game's defaults. The game handles the skeleton, perception, clothing, reactions, movement and actions. Names, weapons, role overrides, scripts, rigs, textures and animation files are not part of this reference. The package's existing actor cost is a validation weight. Actual visible triangles vary with the rig, view and detail level.
- A supported old package uses the current runtime automatically. Avoid decorative doubles and never replace a resident with a prop. Test movement and contextual actions from both approaches in the actual game. A stationary character still needs room to interact. Use the local actor limit from your kit.

## Working on the game

The common entry point is `actor(scene, outfit, x, z, angle, guest, slot)` in `src/people.js`. Distances are in metres, Y is up, and the rig looks down local +Z at zero yaw. The public package heading is in degrees. The engine converts it once. Preserve all object IDs, role ownership, foot and hand anchors and equipment attachments.

| Area | Source and invariant |
| --- | --- |
| Identity | `station-locals.js`, `commuter.js`, `human/identity.js` and `people.js` retain the player, named regulars, guests and uniformed roles. Only the two city pools borrow wardrobe combinations. An active route keeps its actor. A returning route reuses its slot and personal record. |
| Rig | The root drives gameplay. The visual body and torso carry pairs of hips, knees, feet, shoulders and elbows. The player portrait uses the existing merged torso and gaze transform. Other heads have an independent joint. Hand shapes are attached below the elbow. Keep the 11-joint body palette and the separate NPC head. |
| Surfaces | `commuter-finish.js` maps the existing portrait atlas. `human/groom.js`, `wardrobe.js`, `grip.js` and `surface.js` generate and shade the near meshes. Preserve the same shader on selected and palette meshes. Keep a textured middle-distance head and the cheap distant silhouette. |
| Motion | `central/field-motion.js` samples the existing stride curves and actual ground. `human/contact.js` and `traverse.js` solve hands against the second actor or existing object. Keep controllers and gameplay timers authoritative. |
| Impacts | `contacts.js` records the moving car. `human/impact.js` resolves the chassis, ground, wall and prop contacts. `human/falls.js` owns the pelvis while a nearby vehicle fall is active. The 90 Hz clock caps each body at six substeps per frame. Admit at most three NPCs plus the player. Reduce new admissions to two NPCs under load and finish current flights. Distant and excess hits retain their existing gameplay effects. |
| Standing up | `human/recovery.js` solves elbows and knees from the actual pose, checks clearance, braces against the ground and blends into the current animation. The car's 0.62 s repeat-contact delay is independent of the time the body needs to settle. Let the feet replant before resuming the idle or walk. |
| Daily life | `daily.js` and `human/routines.js` use the actual seats, crossings, traffic and validated endpoints. Keep shop and police responsibilities in `malmo/stall.js`, `patrol.js` and `motion.js`. New locations must supply their own valid paths. |
| Reactions | `human/notice.js` receives only first-hand incidents and never republishes reactions. `human/state.js` owns gaze, expression, temperament and a per-life record. No cookies, accounts, remote inference or saved relationship data. |

For a future presentation layer use `disposition(actor)` to read a snapshot of role, temperament, attention, feeling, response, willingness, latest direct encounter and up to five recent events. Roles include player, Arvin, guest, police, guard, handler, shop, commuter, local and resident. The result is descriptive. Recheck availability, sight, reach and inventory in the existing action controller. Never write directly to the reward, damage or pursuit state. Reset advances the street memory generation and clears active records.

## Provenance and checks

The new geometry, fabric and skin shaders, gestures, gait processing, joint constraints, routines and tests were authored in this repository under its [MIT licence](../LICENSE). These additions have no external model, motion, paid service or texture dependency. Three.js remains under its existing MIT licence. Existing game character artwork in `src/residents.webp` and `src/character-study.webp` is unchanged and remains separate from the code licence as stated in the [README](../README.md). These files come from the existing distributed game source. No reference photographs or new third-party assets are included. Do not infer standalone reuse rights for artwork from the code licence.

Run `node tools/verify-living.mjs`, `node tools/verify-contact.mjs`, `node tools/verify-game.mjs`, then the project regression checks. Capture matched views with `TEST_DIR=/tmp/people python3 tools/character-views.py` and in-world scenes with `TEST_DIR=/tmp/streets python3 tools/street-views.py` after a preview build. The scripts need Playwright, Chromium and WebGL 2. They use the actual game scene in a local test browser. A deterministic camera or motion study cannot measure phone performance.
