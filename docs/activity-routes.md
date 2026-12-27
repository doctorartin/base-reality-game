# Street activities · route checks

The game, place checker and reward replay use `src/play/creator-routes.js` to turn a measured line into a course. Native city lines live in `src/play/routes.js`. When changing a street, rerun the geometry check and review any route that moves. Keep compatible route IDs and versions stable. Change the version when checkpoints or scoring change incompatibly.

A creator activity uses local metres. Its first point is the start. Give a jump one straight, a hunt three separate finds or more, and a grapple course at least two landings. The checker sweeps the body width against paving, colliders, the playable outline and the reserved seam. A shared street can supply one automatic vehicle challenge and one on foot where suitable. Explicit entries take precedence. Leave the start and approach open.

## Repeatable checks

Run from the game source root with Node 24 and the project dependencies installed.

```sh
node --import ./tools/malmo/headless.mjs tools/play/courses.mjs
node --import ./tools/malmo/headless.mjs tools/play/generated.mjs
node --import ./tools/malmo/headless.mjs tools/play/run.mjs --streets
```

- **courses** prints the ID, length and game-space start for each city route. It probes static street geometry and fixed parking, including both race lanes and early turns at checkpoint edges. Traffic, moved objects and streaming still need a live check.
- **generated** checks imported fixtures, a split road, explicit overrides, stable IDs and unsuitable placements. It includes a concave lot, a disconnected lane, water, blockers and a protected join.
- **run** exercises the challenge controller, NPC roles, chassis, jump arc, grapple loan and native contact. It completes and retries every city route and two automatic routes on an imported street. The driver and walker use scripted inputs. The `--streets` option reuses the geometry audit, checks each walking and grapple step against actual static streets, and runs the vehicle controller against both city navigation models. Omit it for a faster flat-ground smoke test. It uses a test ledger and rejects malformed, truncated and implausible event streams. This checks replay consistency. The server still owns identity, payout and links.

## Signed-out preview check

Use the game map or walk up to the chequered flag. Start deliberately. The jump at Nordenskiöldsgatan (`mma.stunt.quay`, game x −266.07, z 226.59) is a short check of Retry and Challenge a friend. Confirm a fresh recipient sees the same course and score, moves voluntarily and can play without a profile. Check the map again after leaving. Walk past an unmarked start such as Carlsgatan (`mma.stunt.post`, x −85.01, z −731.14) to check organic discovery.

Include the Stockholm cable at Sergels torg (`sto.parkour.arc`, x 7876, z 7981). Approach each ring, use Grapple, and confirm the borrowed hook disappears on exit with both slots preserved. Test a newly imported area and a blocked start separately. Record hosted and device coverage separately from Node results.
