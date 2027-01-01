# Contribute to Base Reality

[Play](https://playbasereality.com/) · [V67 source record](PUBLIC-RELEASE.md) · [Report an issue](https://github.com/doctorartin/base-reality-game/issues)

For replay changes, use synthetic data in a local test database. Run `npm run test:replay` with Python, Playwright and Chromium available. For the in-game path, build a local preview with `BR_CREATOR_PREVIEW=1 npm run build`, then run `python3 -B tools/replay/entry-test.py --decline --owner`. The test uses an isolated site and a fixture owner. A normal production bundle keeps the invitation off on local test domains. Run `npm run build` again for the standard build. Verify a fresh decline, a separate opt-in and deletion. Test recovery after a missing chunk. Keep private samples and deletion receipts out of commits. Public clones do not grant access to the hosted owner viewer.

For changes to feedback, respawning or activity reports, run `npm run test:insights`. Use a local test database and synthetic messages and visits. Check that declining detailed reporting still allows play and that two browsers on the same network can make independent choices. Keep real messages, player activity and account settings out of issues and commits.

For driving or pursuit changes run `npm run test:handling`, `npm run test:response` and `npm run test:play`. Check armed boarding and offscreen reinforcement arrivals in both cities. Compare a shallow scrape with a direct wall impact at low and high speed. Measure speed against distance travelled. Check the escape meter with an officer facing the player, facing away at the same distance and behind cover. Reacquiring sight must interrupt the countdown. Staying hidden should clear one star at a time.

On touch screens, try turning and firing while running. Confirm the four corners follow the selected target and one tap fires once. Check that camera, first-weapon and steering hints each need two cumulative seconds of active input. Test one-thumb steering after releasing the right stick. Walk and drive behind foliage and past walls to check camera clearance and smooth recovery.

For pickup changes run `VERIFY_OPENING=1 node tools/verify-game.mjs` and `node tools/verify-gear.mjs`. Check the camera handoff between a pedestrian and a wallet, plus automatic collection with empty and full slots.

## Shared pedestrian pickups

Use the standard walker in a community street. The game supplies its pickup and handles collection. Check the interaction on foot and keep space beside the walker for the drop.

## Add a place

1. Choose **Build** under the minimap or on the map. Find a city or tap an unbuilt point. **Build here** and yellow **+** markers work the same way. You can start with a park, lake, street, field or another place. A building or connection to a town is optional.
2. Check the yellow boundary. **+** adds a whole neighbouring unit. **−** reverses the last addition. Use **Change area** to start at a different point. Check the estimate before choosing **Download builder kit**. New selections have a planning limit of about ten hours. A kit alone gives no exclusive rights. The [selection guide](docs/universal-selection.md) explains the boundaries and the limits of the map data.
   If a browser blocks downloads, choose **Open in browser to download** or **Copy build link**. Another browser can prepare the same eligible area. Keep the ZIP and any private files with you.

3. Tap **2 AI** to choose an assistant. Opening the link leaves your file on your device. Attach the ZIP to an assistant with code execution and file tools. We recommend [GPT-6.3 Astra](https://deploymentsafety.openai.com/gpt-6-3-astra) or [Claude Opus 5.6](https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6). You can ask “Read START.md, build the selected area, run the supplied checks and return the finished .br.json as a downloadable attachment.” Keep the ZIP. A link to a file on the assistant’s computer alone won’t transfer it to your device.
   New kits ask the assistant to check the pin and outline before it starts. Keep optional detail grounded in the place. An assistant can report its own stages but a time estimate is only a guide.
4. Save the finished file. Choose **Upload .br.json**. If the tab closed, open **Resume build** in the same browser. The yellow outline is your saved area. **Download ZIP again** retrieves the exact saved kit. You can also choose **Upload a package** directly on the map. Select the finished file. Keep the ZIP, individual sections, work.json and progress.br.json for the assistant. Check the highlighted location and area, then choose **Preview world**. A file from another browser can still be checked without the original ZIP.
5. Walk the whole area in one private preview. In connected Malmö you can leave the outline, visit the surrounding streets and drive back. The blue arrow follows your character or car. Tap the target icon on the map to recenter. Check both sides of each street, the connections, doors, stairs, damage and activity prompts. Tap the minimap, pick a spot within the saved outline and choose **Spawn here**. Back keeps your position. **Leave preview** returns to the main Play map. From the game, **Resume build** returns to the last area you worked on. The locked **Preview** label is yours. Choose **Continue preview**, upload a revision or open **All drafts** to recover an earlier working copy. A failed replacement leaves your earlier file intact. To start another area, use the map in the main game and switch to **Build**.
6. Choose **Review & publish** and then **Publish displayed area**. Check the rights box only if you can share the entire file. **Publish anonymously** shows no public author. The file, its text and source credits become public. This browser keeps your anonymous publishing key. Clearing site data can remove your ability to edit. For a public name, choose **Sign in to get credit** and confirm **Publish with credit**. If login fails, return to the same draft or open Build in your browser and choose the original file there.
7. Wait for the map check before sharing. If **Map check incomplete** appears, use **Check the map again**. A centre requires a complete combined file. A signed-in centre reservation lasts 72 hours and only covers the founder submission. Existing reservations and published ownership still apply. Use the same signed-in account for an attributed update.

### Optional private return

If **Allow private AI return** appears, you can enable it before preparing the kit. Anyone with this ZIP can send progress and one checked file to the issuing browser for up to two hours. Keep the kit private. Open **Resume build** in that same browser to check progress or revoke the pass. A fresh pass can be used with the same completed file. The assistant still owes you a downloadable file. Upload it yourself if the service is unreachable, the file is over 256 KiB or you changed browsers.

Preparing a kit leaves the area open. Verified work can mark it briefly as **Building**. You still decide whether to preview or publish. For details see [private delivery and recovery](docs/builder-concierge.md).

### Connect your street

If the kit contains `world/map.svg`, open it for context. Check `world/index.json` and `world/edges.json` before laying out the street, crossings and complete buildings in the outline. Where the unit has no street, use its actual paths, terrain or water. Leave barriers and incompatible elevations intact. Keep the adjoining unbuilt side traversable. Keep the exact selected boundary and respect neighbouring contributions. Test the approaches in both directions. Check buildings, pavement, cars, waterfronts and usable street props in the private preview.

### Keep your work

Open **Your drafts** in Build to focus a saved area. Choose the revision you need and keep a copy of the kit and finished package before removing anything.

Kits and private previews stay in this browser on this site. Playing, getting a ZIP, uploading and previewing are available to guests. Keep copies outside the browser before clearing data, switching devices or leaving a private tab. **Download ZIP again** uses the saved bytes. Older versions only saved the selected area. To reuse an old ZIP, choose **Restore original ZIP** and pick the original download. If you have lost it, reopen the area for a current kit.

**Need help?** includes a prompt and optional feedback. If the checker rejects a file, keep it and send the repair prompt to your assistant with the original kit. For an older map pin, save the original, get a current kit for that area and ask the assistant to transfer its changes to the new work.json. Never change the map pin to bypass a check.

For a large area, follow START.md. Save validated checkpoints, check adjoining streets and return a single complete package. A separate test deployment has its own storage. To move a build to the [public game](https://playbasereality.com/), use your original saved file.

Check that a private map supports spawning throughout the saved area and closes without changing position. The main Play and Build modes should return only after leaving preview. For changes to this flow, run `npm run test:creator`, `npm run test:cities` and `npm run test:insights`. Test a previously issued kit and a saved draft, then try missing chunks, offline validation and unavailable storage. Confirm that the preview loads the first chunk and that a failed transaction leaves no partial city. Use synthetic packages and an isolated database. Confirm that build checks start off, one report leaves them off, and test browsers stay excluded.

### Reservations and credits

Sign in with ChatGPT to receive credit or reserve a centre. Anonymous publication leaves the public author blank. Open the city information panel to reserve its founder submission for 72 hours. Release it if you stop. Renewal requires new validated progress. Existing holds and active builds are checked before publication. Publish with credit to be named as the founder of a new city centre. Your public profile lists your chosen display name, optional links and contributions.

See [building rules](docs/creator-occupancy.md) and [playable activities](docs/activity-routes.md). Use the shared materials, people, vehicles and actions. Keep scripts, credentials and raw reference photos out of the returned package.

At an eligible doorway, select **Build true interior** to enter the map editor. The gameplay actions on the door stay separate.

## Local checks

Use Node 24 and Python 3. The tools expect both `python` and `python3` in a POSIX shell.

```sh
npm ci
npm run build
npm test
npm run test:launch
npm run test:creator
npm run test:cities
node tools/creator/centre-test.mjs --all
npm run test:handling
npm run test:response
npm run test:rooms
npm run test:play
npm run test:insights
npm run test:replay
npm run dev
```

Open [localhost](http://localhost:4173/) and check the normal game and Map flow. Local changes use temporary storage. For local test starts stop the server, run `BR_CREATOR_PREVIEW=1 npm run build`, then `npm run test:creator:preview` and `npm run dev`. See the [room checks](docs/interiors.md#reproduce-locally) for optional browser tests. Rebuild without the preview flag to restore the normal entry point.

## Report a problem or propose code

Include a reproducible starting place, device, browser, exact inputs, expected and observed behavior. Crop identifying details from screenshots and use fixtures you may redistribute. Report physical phones separately from emulation.

For code, start from the current public branch, add a focused regression test and update the affected guides. Check the [license boundaries](README.md#license-and-credits) before adding an asset. Keep the public source list free of accounts, credentials, service configuration, uploads, private notes and reference photography. GitHub pull requests have no access to the live game. Maintainers review changes in a separate development checkout and sync the approved export after each production release.
