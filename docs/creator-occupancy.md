# Creator entrances and game interiors

The existing Map flow and regional `.br.json` filename stay the same. Keep a single place/3 street. Use one `street.houses[]` record per continuous building or independent wing, with a unique, stable `id`. Its existing `ring`, `holes`, `height` at the eaves, `levels` including ground, and `entry` or `doors` are authoritative. Preserve house and entrance order on updates. Each door retains its own slot. The site and house identify the shared simulation.

## Specify the building once

A new street kit includes `buildings.json` with a schedule of the starter wings, units, window choices and game rules. Use `examples/building.json` as a field reference. Edit `work.json` alone. `node finish.mjs` produces the single regional package plus a local `buildings.review.json` showing the resulting window and balcony counts after door clearances. Only the package goes back to the game. Existing regional files can still be uploaded unchanged. Re-export for the new specification and matching offline viewer.

| Property | Meaning |
| --- | --- |
| Form and finish | Use the surveyed outer ring, optional courts, levels, eave height, roof and rise. Use native wall, style, tint and skin choices. Index edges from the supplied ring, in either winding. |
| `construction` version 1 | Give a plain description up to 160 characters and mark approximations. The lining thickness is 0.12–0.30 m, default 0.153. The deformation finish is auto, brick, concrete, stone, plaster, timber or metal. The game supplies the rim and fragment response and controls all damage strengths. |
| `construction.windows` | Optional rows set edge, inclusive floors from/to starting at zero, and sash, arch, frame, glass or solid pattern. For glazed rows supply bay count, width, height and sill in metres. Only upper rows can request alternate or every balcony. See `FORMAT.md` for trim, clearances and limits. An omitted row uses shared art. |
| Entrances and circulation | Keep stable IDs, door positions and order. Omit lift and roof flags for automatic fit, including pitched roofs. Explicit roof permission requires a flat roof. Respect legacy closures and linked terraces. |
| Shared behavior | Walls and windows inherit contacts. A shot can release a pane. Blasts remove intersected glass, walls, upper floors and roofs. Ground support stays intact. A grappling hook must reach a real landing within 18 m. Decorative art cannot grant a route. |

A new eligible wing starts with optional `"occupancy":{"version":1}`. Safe multistorey layouts have stairs, a lift to the last occupied floor and a final flight through a hinged hatch. Missing doors do not prevent visual damage. A breach can become an entrance if the floor, approach and clearance pass in play. A legacy `damage: false` protects door leaves. Older v2 and v3 streets inherit compatible defaults. V1 scenery stays scenery. Detailed roof routes and authored rooms retain their own access.

Keep the top landing, hatch exit and paths clear. In a car, one tap continues to the roof through the physical hatch. Double-tap to choose a served floor. The game places the optional sniper pickup at an intact landing, handles running climbs on supported ledges and railings and frames the avatar during traversal. Test the approach and the view in the game. Leave room to stand on both sides of any rail intended as a crossing. Check a full run, release and second push across the rail. Do not duplicate these controls, place an extra rifle or submit invisible platforms. Existing compatible returns inherit these systems.

## Replace a generic room

At an eligible doorway, **Build true interior** opens the Kit for that entrance. Confirm the building and slot, including from inside. A street kit keeps the original package, neighbouring entrances and published revision. Only the owner can publish an update. City room packages retain their own slot and attribution.

- An owner can supply up to four authored room overrides per street. Each `occupancy.rooms[]` record contains only `entrance` (the zero-based index of an existing local door), `meshes` and `objects`. Use the usual 8 × 6 m room coordinates and constraints in `assets.json`. The [same checker](../src/creator/contract.js) validates each room with the original lobby, exit, stairs, landing and lift reserves. It cannot grant a city slot, another claim, or a new entrance. Other doors keep their own routes.
- [Runtime bindings](../src/creator/occupancy.js) use the mounted doors and game transform. Generated interiors, access and damage are fictional. Session changes never enter the return file.

## Reproduce the private fixture

Run `node tools/creator/occupancy-test.mjs` for a source-only ZIP round trip, in-memory write and rollback, Three scene bindings and a floor-plan check. It uses a synthetic canvas. For a full offline game, follow the [guest build instructions](../CONTRIBUTING.md#local-checks) and run `node tools/creator/occupancy-test.mjs --viewer /tmp/new-private-directory` with a fresh path. This adds the verified local Worker snapshot. Neither command runs Astra or a browser.

Upload the resulting **Connected entrances · practice 3D package.br.json** through Map while signed out. Stay in private preview. Walk forward from `[0,14]` to the south door at `[0,5]`. Check the door, both upper floors, roof and return. Re-enter at `[5,5]` to check shared state. Try a local opening, remaining solids, rubble and Reset. The west entrance at `[-8,-2.5]` should open the authored radio room and return to that same side. Check on desktop and touch. Record device results separately. The example is fictional and never a public claim or an independent generation.
