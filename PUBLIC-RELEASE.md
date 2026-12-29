# Base Reality V58

[Play Base Reality](https://playbasereality.com/) · [Production source ZIP](https://playbasereality.com/source.zip) · [Release record](PUBLIC-RELEASE.json) · [Contribute](CONTRIBUTING.md)

Released 29 December 2026. This is the reviewed source snapshot of the public game. The V58 release number comes from the hosting service. The package version in `package.json` has a different purpose.

| Record | Value |
| --- | --- |
| Deployed source commit | `4d09f73b60a5e3ced4517efa22cc1cca95728827` |
| V58 source ZIP SHA-256 | `455e476bb0a4db6789d2cbeb0b6b8022482ff0556f6365725239ed2dd8542192` |
| Unpacked source | 708 files under `malmo-junction/` |
| Production game.js SHA-256 | `7ac374f5dd8a38583ff4d4c06c6eae6f1a3f80313c2efcb03dd54f503f940e39` |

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

- **V56** adds city centres, districts and connected blocks on the world map. Builders can reserve a centre, publish a complete build and show their credits. Walking follows the manually controlled camera. Cars recover from wall contact, take gentler corners at low speed and react to impacts from either end. New patrol and footstep audio follows the action.
- **V57** lets players send feedback or request features in Help or after a knockout. A downed player can share the map, respawn or pick another city. The game tracks progress through play, sharing and building. Players can opt in to sharing detailed controls and movement. Test visits can be excluded per browser.
- **V58** adds animated guidance for looking, aiming and steering. Four corners mark the selected target. The camera moves past obstructions and fades intervening leaves. The speed readout follows actual travel. Cars scrape along flat walls and can break through eligible walls in a fast, head-on impact. A red arc points toward incoming damage. Staying out of police sight drains the meter below the stats and clears one star at a time.

## What matches the release

The game, assets, build inputs, server code, package contracts, migrations and tests match the V58 public export. The [release record](PUBLIC-RELEASE.json) lists the documentation edited for GitHub, including the player links, and retains the previously checked-in historical V42 importer. Running a local build rebuilds the source download with these documentation edits. Its ZIP digest will differ from the original. The production download follows later live versions.

For a clean comparison, open the repository at the desired commit, run the [local checks](CONTRIBUTING.md#local-checks) and compare the compiled client with the hash above. The worker can differ because it embeds the source download and local builds have no production account bindings or hosted assets. GitHub changes do not deploy the game.

## Rights and privacy

The [MIT license](LICENSE) covers original code and documentation. OpenStreetMap-derived databases remain under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) with [attribution and rebuild instructions](README.md#malmö-map-data). The [provider marks](src/brand/README.md), resident artwork, other media and third-party dependencies retain their own terms. Distribution in the game grants no separate right to reuse those assets. Original photographic references, hosted loading artwork, private administrative settings, account records, live submissions and credentials are excluded.

City names and population estimates come from [GeoNames](https://www.geonames.org/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [world map guide](docs/city-index.md) describes the adapted index and public-domain Natural Earth data. The [Helsinki extract](src/creator/helsinki.js) uses © OpenStreetMap contributors under [ODbL 1.0](https://www.openstreetmap.org/copyright) and adapted district information from the City of Helsinki, City Survey Services, under CC BY 4.0.
