# Base Reality V55

[Play Base Reality](https://playbasereality.com/) · [Production source ZIP](https://playbasereality.com/source.zip) · [Release record](PUBLIC-RELEASE.json) · [Contribute](CONTRIBUTING.md)

Released 28 December 2026. This is the reviewed source snapshot of the public game. The V55 release number comes from the hosting service. The package version in `package.json` has a different purpose.

| Record | Value |
| --- | --- |
| Deployed source commit | `5f05de1eebbc2bccc9d093d9ce40a9c172e93466` |
| V55 source ZIP SHA-256 | `bbb9ac6bd3e0bc84a0c0176e5e3d102e4d3ab140d3addaf7a4cdfc315ca13398` |
| Unpacked source | 663 files under `malmo-junction/` |
| Production game.js SHA-256 | `2ada0c2b5feb2aa7dccf834a4d158bbd650e520ba63dbdca4930b00b8259ac5a` |

## Changes since the V42 snapshot

- **V43–V44** introduced connected block selection, building interiors in Map, progressive touch controls and a more compact HUD.
- **V45–V46** updated vehicle handling, collision feedback, character appearance and movement.
- **V47–V48** added shared building damage and expanded street activities, equipment, vehicles and shops.
- **V49** opens building surfaces into usable floor plans. Lifts serve floors and the roof, grapples reach nearby openings, and running mounts reachable ledges and railings. The scoped rooftop view now accounts for height and respects solid cover.
- **V50** spaces out the Malmö opening and introduces independent touch buttons. The Roadster checks for a safe flight over an obstacle, then a backward recovery. If both routes fail, the normal impact and damage rules apply.
- **V51** adds first-punch pickups to streamed streets and community areas. The south sidewalk at Skeppsbron now follows the slip road with continuous granite, setts and edge paint.
- **V52** collects wallets, keys and free-slot equipment on foot. Direct aim selects reachable pickups during a pursuit. Swaps stay deliberate and wallets no longer offer Return.
- **V53** keeps the original running stride through camera turns. The torso, gaze and weapon follow aim independently of travel.
- **V54** smooths acceleration and steering, lets cars scrape along walls, improves parking and traffic, and lets armed players enter vehicles. Witnessed offences and serious damage can trigger a pursuit. The five-star response adds soldiers in Swedish-style camouflage, a tracked tank and an armed truck. Pursuers search around the last sighting when they lose the player.

- **V55** adds the Sport pedal and steering, a thumb tutorial, optional speed dial and a smoother transition from angled impacts to sliding.

## What matches the release

The game, assets, build inputs, server code, package contracts, migrations and tests match the V55 public export. The [release record](PUBLIC-RELEASE.json) lists the documentation edited for GitHub, including the player links, and retains the previously checked-in historical V42 importer. Running a local build rebuilds the source download with these documentation edits. Its ZIP digest will differ from the original. The production download follows later live versions.

For a clean comparison, open the repository at the desired commit, run the [local checks](CONTRIBUTING.md#local-checks) and compare the compiled client with the hash above. The worker can differ because it embeds the source download and local builds have no production account bindings or hosted assets. GitHub changes do not deploy the game.

## Rights and privacy

The [MIT license](LICENSE) covers original code and documentation. OpenStreetMap-derived databases remain under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) with [attribution and rebuild instructions](README.md#malmö-map-data). The [provider marks](src/brand/README.md), resident artwork, other media and third-party dependencies retain their own terms. Distribution in the game grants no separate right to reuse those assets. Original photographic references, hosted loading artwork, private administrative settings, account records, live submissions and credentials are excluded.
