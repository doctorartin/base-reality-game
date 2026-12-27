# Building interiors, damage and access

[Play Base Reality](https://playbasereality.com/) · [Creator metadata](creator-occupancy.md) · [Local checks](../CONTRIBUTING.md#local-checks)

The test routes below require a [local preview build](../CONTRIBUTING.md#local-checks). Use the minimap to explore the public game. The building plans and damage effects are fictional.

## Try the roof controls

- [Inside the lift](http://localhost:4173/?rooms=lift) starts on the ground floor of Turning Torso. Tap once to ride up and walk through the hatch automatically. Move the stick to take over on the top floor. Double-tap in the car to pick Ground, a numbered floor or Roof. On desktop use left and right click. Use **Call lift** if the car is elsewhere.
- [Open the hatch](http://localhost:4173/?rooms=hatch) and walk out. Tap the highlighted sniper rifle or use **Equip sniper**. Taking it is optional. The same hatch cannot issue another rifle until the run resets.
- Run at the [street ledge](http://localhost:4173/?rooms=ledge) or the [roof unit](http://localhost:4173/?rooms=roofledge) with a full stick or Shift + W. Reverse to climb back down. A climb needs a solid top, headroom and space to land. The total rise including rails is limited to 3 m.
- On the [three openings](http://localhost:4173/?rooms=chain), keep the avatar in view during each pull, turn and descent. The shoulder camera follows the actual remaining walls, floors and roof. Deliberate sniper scope remains available.

## Public roof edges · V49

Run toward a reachable rail to stand on its cap. Holding the stick keeps you there. Reverse to return, or release and run forward again to cross. Check the far side first. A clear drop can lead to a fall. At Turning Torso the lower tiled roof surrounds the raised deck.

At the outer edge, pinch on the right or press Z to scope in. At full zoom, looking steeply down from tall rooftops increases magnification and opens the centre of the sight so it does not hide a small figure. Fire uses the view through the scope. A solid slab, railing bar, vehicle or wall in the way still blocks the shot. The vertical distance to the street no longer consumes the entire horizontal range.

## Try the impact changes

Each local start puts you in the game with the needed equipment. Reset restores the shell. These tests use shared contacts and movement.

- [Börshuset](http://localhost:4173/?rooms=corner) · Fire Pulse, circle the return and fire a second, overlapping shot. Look through the broken wall, walk in and look back at the street.
- [Upper floor](http://localhost:4173/?rooms=slab) · Fire down through the slab. Step over the edge and land on the next intact surface. The ground stays solid.
- [Roof](http://localhost:4173/?rooms=roof) · Aim up and check the sky through the cut. [Hatch](http://localhost:4173/?rooms=hatch) starts beside the undamaged final flight. Open it, climb out and return.
- Compare [masonry](http://localhost:4173/?rooms=masonry), [glass](http://localhost:4173/?rooms=pulse), [a single pane](http://localhost:4173/?rooms=glass) and [driving](http://localhost:4173/?drive=wall). Check intact sills, narrow strikes and a low, wide vehicle contact.
- [Three openings](http://localhost:4173/?rooms=chain) starts with three actual Pulse cuts. Grapple in, turn to face the street and grapple again. From the edge, look down to rappel. Try the same movement on [balconies](http://localhost:4173/?rooms=balcony). Each leg must reach a clear landing and anchor within 18 m. A damaged landing can invalidate the next cast.

## Check the experience

1. Open a door in the two-door block. Walk up the two flights per storey, or board the lift. Choose the top numbered floor to open the hatch yourself and walk up the short final flight. Return, use the other door and check the first is still open.
2. Walk through a clear ground-level breach. Try the adjoining solid, leave, return and check persistence. Confirm that a narrow hole or high sill still stops you. Reset.
3. Check Turning Torso up to floor 53, then the hatch. In Stockholm, close a door from inside and strike it. Confirm bespoke station and museum routes, counters and authored rooms still work.
4. Choose **Build true interior** at a generic entrance. Check that the Builder Kit keeps the selected door. For a contributed street use its owner’s draft. Reopen an older package, test both doors, the west radio room and its return. Never publish practice files.

## How it works

The same [address index](../src/rooms/city.js) and [planner](../src/rooms/level-plan.js) run in play, the editor draft and the kit viewer. They check actual wings, door clearance, courts, roof profiles, obstacles and the playable edge. Occupied levels share the building’s footprint. Stairs and the lift serve the highest occupied floor. A hinged hatch and a final flight connect the roof. Authored rooms, specialist halls and linked decks keep their routes. Where no safe layout fits, the game keeps fallback access or scenery.

The [room controller](../src/rooms/walk-in.js) streams detailed levels near the player. The [surface system](../src/rooms/surfaces.js) and [clipping code](../src/rooms/cut-volume.js) subtract the same irregular volume from the hit and its returns. Only thin exposed edges remain. Glazing, masonry, partitions and [upper slabs](../src/rooms/slab-breaks.js) can lose material. A pitched roof and its top ceiling share an aperture. Ground support stays intact. The game checks what remains for sight, movement, falling and [grappling](../src/play/facade-lines.js). A visible hole alone cannot grant passage into an unsupported space.

[Debris](../src/rooms/fragments.js) is short lived. Persistent edits use building and panel IDs for this life only. Streaming restores the edits, while reset, respawn or reload clears them. There is no structural collapse simulation. [Small objects](../src/rooms/solid-cut.js) keep their own cut logic and the existing large-prop and vehicle collision proxies. Damage never edits someone else’s game or the uploaded package.

## Reproduce locally

Use Node 24, locked dependencies and Python Playwright with Chromium in the source checkout. Keep evidence outside the checkout. The first two proofs are the two-door block and the pre-existing station room. The other routes exercise the rule beyond those addresses.

```sh
export BR_CREATOR_PREVIEW=1
npm run build
npm run test:rooms
node --import ./tools/malmo/headless.mjs tools/rooms/street-skins.mjs
export TEST_DIR="$(mktemp -d)"
node tools/creator/occupancy-test.mjs --viewer "$TEST_DIR/kit"
export ROOM_PACKAGE="$TEST_DIR/kit/place.br.json"
python3 tools/rooms/check.py lift rail ledge roofledge block station tower stockholm creator
TOUCH=1 python3 tools/rooms/check.py lift rail ledge roofledge block creator
python3 tools/rooms/impacts.py corner glass masonry pulse drive stockholm tower creator slab roof hatch chain balcony
TOUCH=1 python3 tools/rooms/impacts.py corner glass masonry pulse drive stockholm tower creator slab roof hatch chain balcony
python3 tools/creator/browser.py desktop:doorroom mobile:doorroom desktop:torso mobile:torso desktop:newdoor desktop:cross mobile:cross desktop:posthuset
(
  cd "$TEST_DIR/kit"
  python3 test-draft.py --steps examples/wing.steps.json --navigation
  python3 test-draft.py --steps examples/wing.steps.json --navigation --mobile
)
```

To reproduce the guide from these captures, use the same test directory. Ordinary builds omit the guide and practice file.

```sh
export BR_ROOM_PROOF="$TEST_DIR/proof"
mkdir -p "$BR_ROOM_PROOF"
for view in open hall chip breach; do
  cp "$TEST_DIR/desktop-block-$view.jpg" "$BR_ROOM_PROOF/$view.jpg"
done
cp "$TEST_DIR/desktop-tower-roof.jpg" "$BR_ROOM_PROOF/roof.jpg"
cp "$TEST_DIR/desktop-glass-shattered.jpg" "$BR_ROOM_PROOF/glass.jpg"
cp "$TEST_DIR/desktop-pulse-after.jpg" "$BR_ROOM_PROOF/pulse.jpg"
cp "$TEST_DIR/desktop-pulse-falling.jpg" "$BR_ROOM_PROOF/blast.jpg"
cp "$TEST_DIR/desktop-drive-impact.jpg" "$BR_ROOM_PROOF/car.jpg"
cp "$TEST_DIR/desktop-masonry-after.jpg" "$BR_ROOM_PROOF/round.jpg"
cp "$TEST_DIR/desktop-glass-falling.jpg" "$BR_ROOM_PROOF/shards.jpg"
cp "$TEST_DIR/kit/site.json" "$TEST_DIR/kit/place.br.json" "$BR_ROOM_PROOF/"
BR_CREATOR_PREVIEW=1 npm run build
python3 tools/rooms/release.py
```

The additional street sample omits the interior index and checks the rendered city geometry at 18 locations per city, including glass, local edits, the closed recess and Reset. It is a headless geometry test. The inventory samples independent paths through a headless snapshot before live claims. Counts are potential layouts. The browser test drives normal inputs with a deterministic clock and guided steering. Its separate streaming stress moves the observer away after traversal. The release test uses the compiled local Worker with a controlled frame clock. No software render or simulation proves phone performance. On Galaxy S23 Ultra Chrome check the opening, stairs, express lift, impacts and reset at the 40 FPS target and stable 30 FPS fallback. See the [release record](../PUBLIC-RELEASE.md).
