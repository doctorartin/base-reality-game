# Base Reality V50

[Play Base Reality](https://playbasereality.com/) · [Production source ZIP](https://playbasereality.com/source.zip) · [Release record](PUBLIC-RELEASE.json) · [Contribute](CONTRIBUTING.md)

Released 28 December 2026. This is the reviewed source snapshot of the public game. The V50 release number comes from the hosting service. The package version in `package.json` has a different purpose.

| Record | Value |
| --- | --- |
| Deployed source commit | `0c686f444984b9cbecbfa9f81748a06c97d3e57d` |
| V50 source ZIP SHA-256 | `2d1feb49bb51b65bd9e282f3ec6db4d0e6f335935aa8351b4fd2cddfc6706d2e` |
| Unpacked source | 650 files under `malmo-junction/` |
| Production game.js SHA-256 | `ea41e780cfcad24a2047bca843ab03a7541d3faec66f42d7addb22de7d67c8ea` |

## Changes since the V42 snapshot

- **V43–V44** introduced connected block selection, building interiors in Map, progressive touch controls and a more compact HUD.
- **V45–V46** updated vehicle handling, collision feedback, character appearance and movement.
- **V47–V48** added shared building damage and expanded street activities, equipment, vehicles and shops.
- **V49** opens building surfaces into usable floor plans. Lifts serve floors and the roof, grapples reach nearby openings, and running mounts reachable ledges and railings. The scoped rooftop view now accounts for height and respects solid cover.
- **V50** spaces out the Malmö opening and introduces independent touch buttons. The Roadster checks for a safe flight over an obstacle, then a backward recovery. If both routes fail, the normal impact and damage rules apply.

## What matches the release

The game, assets, build inputs, server code, package contracts, migrations and tests match the V50 public export. The [release record](PUBLIC-RELEASE.json) lists the documentation edited for GitHub, including the player links, and retains the previously checked-in historical V42 importer. Running a local build rebuilds the source download with these documentation edits. Its ZIP digest will differ from the original. The production download follows later live versions.

For a clean comparison, open the repository at the desired commit, run the [local checks](CONTRIBUTING.md#local-checks) and compare the compiled client with the hash above. The worker can differ because it embeds the source download and local builds have no production account bindings or hosted assets. GitHub changes do not deploy the game.

## Rights and privacy

The [MIT license](LICENSE) covers original code and documentation. OpenStreetMap-derived databases remain under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) with [attribution and rebuild instructions](README.md#malmö-map-data). The [provider marks](src/brand/README.md), resident artwork, other media and third-party dependencies retain their own terms. Distribution in the game grants no separate right to reuse those assets. Original photographic references, hosted loading artwork, private administrative settings, account records, live submissions and credentials are excluded.
