# Map and controls checkpoint

This is a preview on top of Base Reality V32. Leave the live deployment alone until a separate release decision.

## Starting point and desktop report

The active Stockholm release at the start of this work was Sites version 36, package 32.0.0, Git main `f3b0f975a6befac970d03df2da8d32e40e7cdcd5`. The local branch name still mentioned V30. The Sites deployment record, repository head and local commit agreed. The checked-in Worker returned the same HTML, JS and CSS bytes as the checked-in distribution. Source lives in `web/`, `src/` and `worker/`. Rebuild `dist/` from source.

Before changing files, a fresh desktop Chromium session loaded the original build at `/?area=STO-SERGELS-TORG` from local assets with an empty community response. At 1366 × 768 the round map was 110 × 110 CSS pixels at (1238, 18). It had canvas pixels, passed a center hit test and opened the atlas. Its only visible text was N. The walk view gave no keyboard movement instruction. The map also passed hit tests after resizing to 1920 × 1080, 1024 × 600, 960 × 540, 768 × 432 and 640 × 360.

The lack of visible guidance reproduced. Complete disappearance of the circle did not. The original browser, scaling and extensions are unknown. This was an outdoor test. The game still hides the map indoors.

## Decisions

- Keep one round map control. Both the dial and its attached **Map** label open it. Desktop shows **M** and a noninteractive **W A S D** cue, without a new prompt over play. The shortcut respects text fields, modifiers, key repeat and dialogs. **M** closes the plain map. **Escape** backs out one layer at a time.
- The cue lasts until the first manual step on that page load. `src/cue.js` checks horizontal displacement above 0.0001 world units after the existing movement resolver, with nonzero intent. Keydown, opposed keys, collision, camera turns, map jumps and automatic approaches cannot dismiss it. The cue does not create stored state. The original touch tip remains dismissible.
- Help starts with the relevant icon rows. A hybrid user can switch layouts. The active pointer or keyboard changes the words used for the same actions. No changes to gesture recognition, driving, world geometry, publication, upload contracts or access controls.
- `src/planner.js` lists up to three distinct available plot names nearest the atlas center in the current city. It filters out hidden, legacy, already loaded, playable and published projects. Generating additional areas is still an explicit choice. Picking a plot calls the same `openZone` and Build Kit handoff as selecting its yellow area. Opening the list does not download, submit or publish anything.

## Activity and privacy

The existing browser ID and activity table are reused. The client sends coarse platform and last observed input enums on location-free signals. Only the server constructs the reserved `ui.<platform>.<input>` aggregate key in the otherwise empty area field. Real place IDs and health reports retain their original meaning. The owner activity list hides that internal key. There is no schema change and no new identifier. Do not send key values, raw user agents, coordinates or platform strings to the report.

Platform is a best effort from browser hints, coarse OS families and the desktop-mode iPad heuristic. A touch laptop stays desktop and a phone with an external keyboard stays mobile. The initial input is unknown. The first use of each method per page sends `input_used`. Map, expansion, Help, movement and play signals reflect the latest method. Unknown and older platforms stay separate, and unobserved inputs are omitted. Active minutes sum the existing 15-second gameplay samples.

Each row in **Map and controls** counts distinct browser IDs in the selected UTC dates, folded across sign-in suffixes and repeated hits. One ID can appear under multiple methods. One browser can be shared and one person can have many IDs. Do not total the rows or label these counts as people. The older API field names remain compatible.

## Repeat the checks

Use Node 24, Python 3 and a clean install from the lock file. Rebuild after edits, including edits to the source ZIP allowlist, docs or tests. The launch suite compares every bundled public file byte for byte.

```sh
npm run build
npm test
npm run test:launch
python3 tools/discovery-check.py /tmp/base-reality-check --step
node tools/standalone.mjs /tmp/Base-Reality-Stockholm.html --stockholm
```

The optional browser check requires Python Playwright and Chromium. Set `CHROMIUM` to a custom executable if needed. Requests are intercepted for a reserved test origin. Static files come from the build. Gameplay events go to the built Worker and an in-memory SQLite fixture. The owner report uses the same database and a local test identity. No credentials or live database are needed. On CPU-only WebGL, `--step` allows the first real draw, then advances the recurring 3D frame callback on demand. This keeps the UI live and makes opposed-key checks deterministic. Omit the flag for a continuous loop. Results include screenshots and an aggregate-only JSON file.

1. In two fresh profiles, open the Stockholm query with a desktop mouse and a mobile touch viewport. Check both the dial and label are within the viewport and that Help is closed. Resize a fresh page to 390 × 320, 464 × 320 and 465 × 380 before moving. Check that the keycaps clear the fullscreen button, the label stays on screen and the location badge and tip clear the actions.
2. Open **Map**. Find **Expand the map** without scrolling. Check the map navigation also fits a 360 × 320 window. Pick a Stockholm plot, confirm the provider buttons and back out. Repeat using the direct yellow area and in Malmö. Do not submit a package.
3. Check both **?** layouts and **Open map**. Test **M**, a modified M and typing M in **Browse world**. Rotate the phone viewport and try the dial.
4. Hold W against an obstacle or hold W and S together. Check the character and cue stay put. Walk freely and check the cue disappears once. The game smoke test supplies a temporary collision box in its synthetic fixture. The stepped browser test also checks a key press between frames.
5. Check browser IDs under **Desktop** and **Mobile**. The first session should appear in both mouse and keyboard rows. The second should appear under touch. Run the Worker tests for mixed devices, sign-in changes, invalid fields, date filters, active minutes and old events.

## Results from 20 December 2026

The project build, `npm test` and `npm run test:launch` passed locally. Coverage included both cities, movement, package import, dashboard date filters, sign-in changes, existing gesture and vehicle tests, and concurrent upload fixtures. The Stockholm single-file export matched the compiled JavaScript, stylesheet and script digest. In a separate continuous Chromium session, the exact export loaded from memory with the community API unavailable. It started at Sergels torg and reached the original provider buttons via **M** and **Expand the map**.

The fresh 1366 × 768 desktop and 390 × 844 touch sessions both opened the atlas, saw the expansion action without scrolling, selected Konserthuset and reached the two original providers. Both opened Help, switched the control layout and used its map link. The 844 × 390 rotation also reached the builder. The desktop check exercised M, Shift+M and typing m in the map search. The collision fixture and opposing-key test kept the cue visible until displacement.

The isolated dashboard returned the following distinct browser ID counts. The two desktop input rows describe the same test browser.

| Dimension | Bucket | IDs | Moved | Map | Expand | Help |
|---|---|---:|---:|---:|---:|---:|
| Platform | Desktop | 1 | 1 | 1 | 1 | 1 |
| Platform | Mobile | 1 | 1 | 1 | 1 | 1 |
| Input | Keyboard | 1 | 1 | 1 | 0 | 0 |
| Input | Mouse | 1 | 0 | 1 | 1 | 1 |
| Input | Touch | 1 | 1 | 1 | 1 | 1 |

## Limits

Local Chromium with software WebGL and mobile emulation verifies controls and event routing. It cannot certify phone hardware, device FPS, other browsers or the original reporter's setup. The short UI check does not accumulate a full 15-second play sample. The Worker test supplies explicit 15-second samples. The standalone file is for local play and builder navigation. Hosted account, sharing, reporting and publishing services are unavailable there. No provider was launched and no live upload or submission was attempted. The managed preview relay was unavailable and the managed browser blocked direct file URLs. Test the downloaded file on a user device before considering a release.
