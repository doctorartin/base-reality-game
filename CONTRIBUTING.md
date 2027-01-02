# Contribute to Base Reality

[Play](https://playbasereality.com/) · [V71 source record](PUBLIC-RELEASE.md) · [Report an issue](https://github.com/doctorartin/base-reality-game/issues)

For replay changes, use synthetic data in a local test database. Run `npm run test:replay` with Python, Playwright and Chromium available. For the in-game path, build a local preview with `BR_CREATOR_PREVIEW=1 npm run build`, then run `python3 -B tools/replay/entry-test.py --decline --owner`. The test uses an isolated site and a fixture owner. A normal production bundle keeps the invitation off on local test domains. Run `npm run build` again for the standard build. Verify a fresh decline, a separate opt-in and deletion. Test recovery after a missing chunk. Keep private samples and deletion receipts out of commits. Public clones do not grant access to the hosted owner viewer.

For changes to feedback, respawning or activity reports, run `npm run test:insights`. Use a local test database and synthetic messages and visits. Check that declining detailed reporting still allows play and that two browsers on the same network can make independent choices. Keep real messages, player activity and account settings out of issues and commits.

For driving or pursuit changes run `npm run test:handling`, `npm run test:response` and `npm run test:play`. Check armed boarding and offscreen reinforcement arrivals in both cities. Compare a shallow scrape with a direct wall impact at low and high speed. Measure speed against distance travelled. Check the escape meter with an officer facing the player, facing away at the same distance and behind cover. Reacquiring sight must interrupt the countdown. Staying hidden should clear one star at a time.

On touch screens, try turning and firing while running. Confirm the four corners follow the selected target and one tap fires once. Check that camera, first-weapon and steering hints each need two cumulative seconds of active input. Test one-thumb steering after releasing the right stick. Walk and drive behind foliage and past walls to check camera clearance and smooth recovery.

For pickup changes run `VERIFY_OPENING=1 node tools/verify-game.mjs` and `node tools/verify-gear.mjs`. Check the camera handoff between a pedestrian and a wallet, plus automatic collection with empty and full slots.

## Shared pedestrian pickups

Use the standard walker in a community street. The game supplies its pickup and handles collection. Check the interaction on foot and keep space beside the walker for the drop.

## Add a place

1. Choose **Build** under the minimap or on the map. Find a city or tap an unbuilt point. **Build here** and yellow **+** markers work the same way. You can start with a park, lake, street, field or another place. A building or connection to a town is optional.
2. Check the yellow boundary and time estimate. Tap a small **+** on the map to choose which neighbour to add. Pan or zoom to see more neighbours. The **+** beside the size picks a compact addition. **−** undoes your last addition. Use **Change area** to start elsewhere. The [selection guide](docs/universal-selection.md) explains the approximate ten-hour limit. Choose **Download builder kit (.zip)**. Check Downloads before selecting **Yes, I have the ZIP**. If an app blocked it, choose **Download not working?** to see how to open the same selection in a browser.
3. Choose **Copy start prompt**. Open [Codex](https://chatgpt.com/codex/cloud) or [Claude Code](https://claude.ai/code/new) with file and code tools. Check that your plan includes GPT-6.3 Astra or Opus 5.6. Attach the ZIP, paste the prompt if missing and send both in one message. Opening a link alone leaves the ZIP with you. If the tool rejects ZIPs, extract the folder locally and ask Codex or Claude Code to follow `START.md` in that folder. Local tips are optional.
4. On successful return, open **Open your Base Reality preview** in the browser that issued the kit. The file imports automatically. Wait for **Build received · Preview ready**, then choose **Preview world**. You can also use **Upload .br.json manually** or **Upload a package** on the Build map. Choose the finished file, keeping the ZIP and any intermediate files separate. For a different browser, ask the AI for the same checked file.

5. Walk the whole area in one private preview. In connected Malmö you can leave the outline, visit the surrounding streets and drive back. The blue arrow follows your character or car. Tap the target icon on the map to recenter. Check both sides of each street, the connections, doors, stairs, damage and activity prompts. Tap the minimap, pick a spot within the saved outline and choose **Spawn here**. Back keeps your position. **Leave preview** returns to the main Play map. From the game, **Resume build** returns to the last area you worked on. The locked **Preview** label is yours. Choose **Continue preview**, upload a revision or open **All drafts** to recover an earlier working copy. A failed replacement leaves your earlier file intact. To start another area, use the map in the main game and switch to **Build**.
6. Choose **Review & publish** and then **Publish displayed area**. Check the rights box only if you can share the entire file. **Publish anonymously** shows no public author. The file, its text and source credits become public. This browser keeps your anonymous publishing key. Clearing site data can remove your ability to edit. For a public name, choose **Sign in to get credit** and confirm **Publish with credit**. If login fails, return to the same draft or open Build in your browser and choose the original file there.
7. Wait for the map check before sharing. If **Map check incomplete** appears, use **Check the map again**. A centre requires a complete combined file. Existing reservations and published ownership still apply. Use the same signed-in account for an attributed update.

### Private return when available

Keep your ZIP private. One temporary pass covers the whole selection, including units added with **+**. For a new geographic kit, the pass lasts two hours for estimates up to two hours. For longer estimates it lasts the estimated time plus one hour, up to eleven hours total. Older passes retain their original expiry.

The pass allows progress reports and one checked file of up to 256 KiB for this build. It cannot read drafts, publish or sign in as you. Your AI needs permission to send HTTPS requests to the game. If delivery is unavailable or the file is larger, use the matching import link and upload the complete file manually. Open **ⓘ** beside the place name to disable automatic return or progress before download. For an issued kit, use **ⓘ** to stop reports, revoke access or replace an expired pass. Keep replacement files private. The server validates the file and encrypts it for the issuing browser. Reports give the AI’s latest estimate. New kits send 100% with the checked file where progress is enabled. A report alone can’t unlock a preview.

The hammer and moving ring on step 2 mean the game received a recent signed update. Eligible kits can also show other players a nearby hammer for up to ten minutes after each report. You can turn it off in **ⓘ** before downloading, or choose **Hide public hammer** on the current kit. Your name, progress and file stay private. Neither downloading nor reporting progress reserves the area. You can keep playing and return using **Resume build**. [Eligibility, time limits and recovery](docs/builder-concierge.md) also appear under **ⓘ**. **Give feedback** there reaches the game's regular inbox. Keep your report free of private links, account details and files.

### Connect your street

If the kit contains `world/map.svg`, open it for context. Check `world/index.json` and `world/edges.json` before laying out the street, crossings and complete buildings in the outline. Where the unit has no street, use its actual paths, terrain or water. Leave barriers and incompatible elevations intact. Keep the adjoining unbuilt side traversable. Keep the exact selected boundary and respect neighbouring contributions. Test the approaches in both directions. Check buildings, pavement, cars, waterfronts and usable street props in the private preview.

### Keep your work

Open **Your drafts** in Build to focus a saved area. Choose the revision you need and keep a copy of the kit and finished package before removing anything.

Kits and private previews stay in this browser on this site. Playing, getting a ZIP, uploading and previewing are available to guests. Keep copies outside the browser before clearing data, switching devices or leaving a private tab. **Download ZIP again** uses the saved bytes. Older versions only saved the selected area. To reuse an old ZIP, choose **Restore original ZIP** and pick the original download. If you have lost it, reopen the area for a current kit.

Use **ⓘ** to find download help and send feedback. If the checker rejects a file, keep it and send the repair prompt to your assistant with the original kit. For an older map pin, save the original, get a current kit for that area and ask the assistant to transfer its changes to the new work.json. Never change the map pin to bypass a check.

For a large area, follow START.md. Save validated checkpoints, check adjoining streets and return a single complete package. A separate test deployment has its own storage. To move a build to the [public game](https://playbasereality.com/), use your original saved file.

Check that a private map supports spawning throughout the saved area and closes without changing position. The main Play and Build modes should return only after leaving preview. For changes to this flow, run `npm run test:creator`, `npm run test:cities` and `npm run test:insights`. Test a previously issued kit and a saved draft, then try missing chunks, offline validation and unavailable storage. Confirm that the preview loads the first chunk and that a failed transaction leaves no partial city. Use synthetic packages and an isolated database. Confirm that build checks start off, one report leaves them off, and test browsers stay excluded.

### Ownership and credit

Choose **Publish anonymously** for no public author credit. Keep this browser’s site data to edit later. For credit, use **Sign in to get credit** and confirm the rights. An issued kit or a progress report leaves the area open. The game checks existing public coverage, ownership, active reservations and competing publications before it accepts a contribution.

See [building rules](docs/creator-occupancy.md) and [playable activities](docs/activity-routes.md). Use the shared materials, people, vehicles and actions. Keep scripts, credentials and raw reference photos out of the returned package.

At an eligible doorway, select **Build true interior** to enter the map editor. The gameplay actions on the door stay separate.

## Building at real height

Measure vertically in metres above the site's local ground. Exterior panel controls and custom meshes support up to 10,000 m. Each grounded mesh keeps a 22 × 22 m horizontal envelope. Use separate solid supports and raised panels to keep arches open. Check the silhouette from street level and look up at the tip. Use occupied storeys for buildings (up to 320 at 2.55–6.2 m each), a repeated skin for tall façades and separate geometry for unoccupied spires. File size, triangle budgets, deck connections, room sizes and the exact land boundary still apply.

To finish an older ZIP with the current checker, work in a copy. From a trusted matching source checkout with the locked dependencies installed, run `node tools/creator/portable.mjs` and save its output as `contract.mjs` in the kit copy. Keep the original selection, pin, revision, basis and return keys. In that copy run `node start.mjs finish`. A kit's bundled offline game is still its original version. Review the checked file in the current game.

## Local research and review

Open the new kit’s `LOCALITY.md` with `START.md`. When public research is available, check municipal heritage and public art records, road authority guidance and legitimate recent views. Start with the street, widen to the city and then the country. Keep private kit data out of searches. Record what you verified, what you estimated and which sources informed the model. Treat a nearby town, a public map pin and a country outline as leads.

- Compare distinctive objects from more than one angle. Match scale, silhouette, openings, gestures, relief and materials before adding background detail. Preserve the space around a shared landmark when an area boundary crosses it.
- Check language and script, signs, crossings, signal heads, lamps, road paint, pavement, planting and local materials. Leave uncertain lettering out. Use symbols when appropriate.
- Give separate objects separate contact areas. Keep gaps between stalls and chairs open. Choose shared produce, tree and signal models where they fit. Keep heavy foundations fixed. Inspect surfaces from a moving camera at low angles for flicker.
- Test entrances, stairs, the lift and each roof edge where the footprint supports them. Keep authored rooms and accessible routes intact. Try both directions through a boundary on foot and in a vehicle where appropriate.

Run the supplied verifier, review its local advice and inspect the preview. A technical pass cannot establish visual accuracy or permission to use a source. Already downloaded ZIPs keep the instructions they shipped with.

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
