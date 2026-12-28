# Contribute to Base Reality

[Play](https://playbasereality.com/) · [V55 source record](PUBLIC-RELEASE.md) · [Report an issue](https://github.com/doctorartin/base-reality-game/issues)

For driving or pursuit changes run `npm run test:handling`, `npm run test:response` and `npm run test:play`. Check armed boarding, shallow wall scrapes, offscreen reinforcement arrivals and loss of sight in both cities.

For pickup changes run `VERIFY_OPENING=1 node tools/verify-game.mjs` and `node tools/verify-gear.mjs`. Check the camera handoff between a pedestrian and a wallet, plus automatic collection with empty and full slots.

## Shared pedestrian pickups

Use the standard walker in a community street. The game supplies its pickup and handles collection. Check the interaction on foot and keep space beside the walker for the drop.

## Add a place

1. Open the minimap in [the game](https://playbasereality.com/). Search or tap. Green marks playable areas. Choose a building for an available interior, a yellow **+** for a connected expansion, or unbuilt land for a new place.
2. Check the proposed footprint and entrances. **Adjust area** changes adjacent sections. Keep complete street blocks and both sides of a street. Check estimated edges against available evidence. The time estimate can grow with the area.
3. Choose **Download Builder Kit**. Give the ZIP alone to Astra in Persistent Mode. For example, `Övägen Builder Kit.zip` asks for one `Övägen 3D package.br.json`. Keep a copy. Use licensed evidence and label approximations.
4. Select **Upload finished build** or the upload icon beside **Find a place**. Upload the returned file unchanged. In the private draft, walk across each seam, check the doors, stairs and roofs, try nearby interactions and drive where appropriate. Compare street-level views with your evidence.
5. Only **Publish** requires a profile. Review the place before sharing it. A 24-hour notice is advisory. Existing published areas and entrances stay protected.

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
npm run test:rooms
npm run test:play
npm run dev
```

Open [localhost](http://localhost:4173/) and check the normal game and Map flow. Local changes use temporary storage. For local test starts stop the server, run `BR_CREATOR_PREVIEW=1 npm run build`, then `npm run test:creator:preview` and `npm run dev`. See the [room checks](docs/interiors.md#reproduce-locally) for optional browser tests. Rebuild without the preview flag to restore the normal entry point.

## Report a problem or propose code

Include a reproducible starting place, device, browser, exact inputs, expected and observed behavior. Crop identifying details from screenshots and use fixtures you may redistribute. Report physical phones separately from emulation.

For code, start from the current public branch, add a focused regression test and update the affected guides. Check the [license boundaries](README.md#license-and-credits) before adding an asset. Keep the public source list free of accounts, credentials, service configuration, uploads, private notes and reference photography. GitHub pull requests have no access to the live game. Maintainers review changes in a separate development checkout and sync the approved export after each production release.
