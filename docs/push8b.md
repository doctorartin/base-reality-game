# Push 8B · street play

[Vehicle checks](push8b-mobility.md) · [Activity checks](activity-routes.md)

Open `/play` on a private build.

Use **Enter the city** to start with the regular wallet. Tap the minimap. Search for Equipment, Café or Street race, or discover a flag in the world. The guide's shop starts lend $1,200 and the gear starts lend two items. Practice grants, damage, temporary objects, health, armor and the current vehicle stay out of profile saves.

### Playtest

1. Walk through a shop door, face a display and check the highlighted item and price. Try a purchase with too little cash. Replace a tool and find the old one on the floor. Eat at a café, or try armor and check the next hit.
2. Tap your avatar or press Q to cycle through small, big and empty hands. Pinch out on the right or press Z to aim. The automatic rifle, minigun, hose and extinguisher give a short burst normally. While aiming, tap once to start and again to stop. Changing gear, opening Map or losing focus also stops the stream. A borrowed grapple goes back after a course.
3. Try a boat from a ladder, then swim back. Use a forklift near a crate. Drive through a crowded street. Check damage and recovery.
4. Finish a course, retry and improve the score. First success pays three times the base amount. Repeats pay the base amount, plus one more base amount for a better score. Open the result in a different browser that can access the private site. Check the same start, version and score to beat, then move. Course links require no game profile.
5. Register a preview profile to check cash, karma and the two equipment IDs across reloads. A guest wallet lasts for that session. Replay a result and interrupt a purchase save. Confirm a single debit or award against the real balance. The Worker checks course events, timing and server receipts. It cannot certify every client input. Do not infer retention from retry clicks or invitations.

### Second playtest

- Visit Regementsgatan papers from the map, close the card and tap the flag in the scene. The minimap uses the same flag and shop symbols as the full map. Check nearby stores on foot and while driving.
- Walk through the glass at `?try=hall`. Run through the concourse towards platform 7. Board at a marked platform door, follow the aisle to either cab and drive. Release to brake. Leave the cab and exit through a passenger door. Travel stops at the limits of the modelled track.
- In `?try=dealer`, face the clerk with a weapon equipped, then deliberately aim at him. He reacts to the sight. Reset and try the primary action with ordinary focus. Check that the closed counter never drops its display stock or sells again during that life.
- Check the spinning barrels after a short wind-up, paint moving with a pedestrian and water knocking a walker down. Compare aiming the bow down an open street with a clear line into a nearby solid wall. Glass, a door or an obstructed path should prevent a catch. Destroying the support releases it.
- Face the wall in `?try=grapple`, climb, walk along the roof and look down over a clear edge. In V12, also try [successive openings and balcony landings](interiors.md#try-the-impact-changes). Face the street from an opening to climb again. Each cast or rappel has an 18 m reach measured in 3D from the current level. The game checks support, headroom and the line again at release.
- Double tap a cart to move with both hands on the handle. Brake and hop off. Pick up a football, kick it from your hands, or double tap it on the ground.

### Bullet contacts

The handgun, automatic rifle, shotgun, sniper rifle and minigun share one costume hit test. A hit on an arm or leg detaches that part. A torso hit leaves the limbs in place. Focused taps and sights use the same visible surface. Each accepted hit puts the actor down once. Repeating a burst cannot score the same fall again. Reset restores hidden pieces. Paint, arrows and sprays keep their own responses.

Run `node tools/verify-gear.mjs` for focused and aimed contacts. Run `VERIFY_GEAR=1 node tools/verify-game.mjs` for the controller, scoped camera and real street.

### Shared rules

- `src/play/catalog.js` defines play version 1. `placement.js`, `creator-routes.js`, `counter-plan.js` and `coast.js` evaluate local geometry. The game and Worker use the same checker as the kit. The kit includes `PLAY.json`, `examples/play.json` and the matching practice site. It accepts a single named return file. Packages carry data only.
- On place/3 streets the optional `play` object accepts vehicles, props, items, shops and activities. Explicit entries are checked first. Suggestions must leave approaches, authored geometry, spawns and joins clear. Invalid explicit rows fail with a reason. Unsuitable suggestions are omitted. Older packages need no edits. City shop and prop anchors are compiled from the navigation data. Review changes with `node --import ./tools/malmo/headless.mjs tools/play/districts.mjs --write`.
- `progress.js` and `worker/play.js` use a revision, receipt and command journal. Only registered wallets are durable. `drizzle/0003_play.sql` commits a checked run, reward and best together. Existing claims, stale versions and repeated requests cannot mint another first win. Challenge results, voluntary retries, recipient movement and eligible 24–48 hour returns have separate counts.

## Repeatable checks

Run in the source checkout with Node 24, Python Playwright, Chromium and locked dependencies. The browser scripts run the local Worker on disposable data. Keep evidence outside the checkout. The first script uses the compiled client. The others instrument time and state in the actual game.

```sh
export TEST_DIR="$(mktemp -d)"
export PLAY_SAVE="$TEST_DIR"
BR_CREATOR_PREVIEW=1 npm run build
npm test && npm run test:rooms && npm run test:launch
node tools/escape-rules.mjs
VERIFY_STATION=1 node tools/verify-game.mjs
node tools/malmo/review.mjs
npm run test:creator && npm run test:play
node tools/creator/occupancy-test.mjs --viewer "$TEST_DIR/kit"
python3 tools/play/release.py
python3 tools/play/check.py shop drive=police drive=truck drive=motorcycle
TOUCH=1 python3 tools/play/check.py map shoppers stock regement upload stunt course=mma.parkour.square
python3 tools/play/station.py hall
TOUCH=1 python3 tools/play/station.py train
TOUCH=1 python3 tools/play/check.py try=grapple try=dealer
TOUCH=1 python3 tools/play/check.py shop try=arms try=cafe try=sports try=cart try=football try=carry fork ski drive=speedboat
EXTRA=1 python3 tools/play/budget.py mobile desktop
```

For the old-file pass set `ROOM_PACKAGE` to the saved V47 practice return and run `python3 tools/rooms/check.py creator`. Compare the hall, stairs, roof, wall, glass and authored room with the [interior checks](interiors.md). Re-run the source repository's Builder Kit release checklist for a fresh independent handoff. A generated fixture cannot establish visual quality at an unseen address.
