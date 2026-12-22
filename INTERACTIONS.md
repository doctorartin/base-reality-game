# Push 2 playtest

The starting point is the accepted Push 1 checkpoint, Sites V37 (`c1ae597a759b`). Keep that build available as the rollback. A new source checkpoint and its private playtest can be evaluated independently of the live release.

## Interaction decisions

- Each frame compares eligible objects using their angle to the cursor or the view direction. Existing distance, line-of-sight and approach checks still apply. The actual door rectangle wins a direct hit against a pedestrian approaching the player. A distant inspection alone gives no entry permission.
- The selected entity and its action IDs drive both input and the read-only hints. A red contour marks the selected pursuer. With no valid alternate there is no second glyph. The panel and every child pass through pointer events.
- On foot, left click or one tap runs the primary action, and right click or two taps runs the alternate. Opening a door is primary. Editing the room still uses the original editor. An unarmed pedestrian offers Hug and Punch. A friendly reward is shown only while it can be earned. Carried gear and pursuit can change the offered actions.
- Two-action touch targets wait up to 255 ms after a release. A new target cancels the previous pending action and starts a fresh gesture. A drag, pinch, cancellation, UI press or changed action pair cannot turn into a delayed interaction. Single-action targets resolve on release. The browser context menu is suppressed only for a matching secondary interaction on the game canvas.
- Keep the V37 movement, driver and exit controls, atlas, expansion steps, world meshes, animations and package format. The existing kit field names `tap` and `double` are serialized effects. Runtime hints determine their bindings. The pinned kits and expansion workflow are unchanged. Older authoring text still uses the original gesture names. Use the on-screen hints when playtesting.

## Repeatable checks

Run these commands from the site checkout with dependencies installed, Node 24, Python, Chromium and Python Playwright.

```sh
npm run build
npm test
npm run test:launch
python3 tools/discovery-check.py /tmp/base-reality-ui --step
python3 tools/discovery-check.py /tmp/base-reality-actions --actions
```

The two browser passes intercept requests locally and use a temporary Worker database. The regular pass loads the built game on desktop and a touch viewport, checks a stationary press versus a real step, opens Help and the map, follows Expand the map, and verifies the platform and input rows. The action pass inserts a pose and observers into an in-memory browser response. It positions the player at the station and moves an actor closer in controlled increments. It checks the real pointer handlers, a returning camera drag, the glyph hit area, one entry and alternate-only room editing. No pose controls ship in the game bundle.

For a manual check, start at `?area=core`, approach Malmö Central and point at a door with a pedestrian in view. Test both actions. A second touch on a different target must never trigger the first target's alternate. Try a bench, a pedestrian, a search bin and an occupied car. Check native right-click behavior in the room editor and outside the canvas. Start again at `?area=STO-SERGELS-TORG` for the map and Help checks.

The private standalone playtest uses bundled streets and local room previews. Shared uploads, profile changes and production activity are outside that playtest. Browser emulation does not establish physical phone performance.
