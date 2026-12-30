# Contribute to Base Reality

[Play](https://playbasereality.com/) · [V60 source record](PUBLIC-RELEASE.md) · [Report an issue](https://github.com/doctorartin/base-reality-game/issues)

For V60 replay changes, use synthetic data in a local test database. Run `npm run test:replay` with Python, Playwright and Chromium available. For the in-game path, build a local preview with `BR_CREATOR_PREVIEW=1 npm run build`, then run `python3 -B tools/replay/entry-test.py --decline --owner`. The test uses an isolated site and a fixture owner. A normal production bundle keeps the invitation off on local test domains. Run `npm run build` again for the standard build. Verify a fresh decline, a separate opt-in and deletion. Test recovery after a missing chunk. Keep private samples and deletion receipts out of commits. Public clones do not grant access to the hosted owner viewer.

For changes to feedback, respawning or activity reports, run `npm run test:insights`. Use a local test database and synthetic messages and visits. Check that declining detailed reporting still allows play and that two browsers on the same network can make independent choices. Keep real messages, player activity and account settings out of issues and commits.

For driving or pursuit changes run `npm run test:handling`, `npm run test:response` and `npm run test:play`. Check armed boarding and offscreen reinforcement arrivals in both cities. Compare a shallow scrape with a direct wall impact at low and high speed. Measure speed against distance travelled. Check the escape meter with an officer facing the player, facing away at the same distance and behind cover. Reacquiring sight must interrupt the countdown. Staying hidden should clear one star at a time.

On touch screens, try turning and firing while running. Confirm the four corners follow the selected target and one tap fires once. Check that camera, first-weapon and steering hints each need two cumulative seconds of active input. Test one-thumb steering after releasing the right stick. Walk and drive behind foliage and past walls to check camera clearance and smooth recovery.

For pickup changes run `VERIFY_OPENING=1 node tools/verify-game.mjs` and `node tools/verify-gear.mjs`. Check the camera handoff between a pedestrian and a wallet, plus automatic collection with empty and full slots.

## Shared pedestrian pickups

Use the standard walker in a community street. The game supplies its pickup and handles collection. Check the interaction on foot and keep space beside the walker for the drop.

## Add a place

1. In [World](https://playbasereality.com/?create=area), select a city or find a smaller town. Check available areas and credits. Choose the centre, a district or a block. Some districts use actual named boundaries. A custom district uses the area you select.
2. Review the outline. Use **−** and **+** to adjust the area. Keep buildings whole and keep both street faces visible at the edges. Confirm estimated boundaries against licensed local evidence. Protect water, parks and connections to existing places.
3. **Building a full city centre can take 10+ hours of AI-agent work, depending on its size and complexity. For a faster contribution, start with a district or block.** Download the ZIP and give it to your AI builder. Guest downloads leave the area open.
4. For a centre or district, follow START.md. Save checkpoints as you complete connected sections. Run `node city.mjs check 1` for the first section and repeat for each section. Preview each part privately, then run `node city.mjs finish` to combine them. For a block, follow its own kit instructions.
5. Upload the returned `.br.json` unchanged using the arrow beside **Find a place**. Walk across each seam, check entrances, stairs, damage and rooftops, and test traffic and activities in your private draft. Publish only after checking against your references.

### If a file fails to open

Keep the original file and the kit. A kit ZIP is input for the builder. Return only the finished `.br.json` to the map. On a package error, use **Copy repair prompt** and keep the same site. If a centre or district is missing a chunk, correct that chunk and repeat the kit’s checks before combining the full build again. For a connection or storage error, follow the retry instructions before asking for new files. Open **Your drafts** in the same browser to recover a saved copy. Clearing site data can erase local work.

For changes to this flow, run `npm run test:creator`, `npm run test:cities` and `npm run test:insights`. Test a previously issued kit and a saved draft, then try missing chunks, offline validation and unavailable storage. Confirm that the preview loads the first chunk and that a failed transaction leaves no partial city. Use synthetic packages and an isolated database. Confirm that build checks start off, one report leaves them off, and test browsers stay excluded.

### Reservations and credits

Sign in with ChatGPT to publish or reserve a centre. Open the city information panel to reserve its founder submission for 72 hours. Release it if you stop. Renewal requires new validated progress. Districts and blocks remain open and are checked at publication. The first complete, validated centre to be published earns permanent City Founder credit. Your public profile lists your chosen display name, optional links and contributions.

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
