# Base Reality V71

[Play Base Reality](https://playbasereality.com/) · [Production source ZIP](https://playbasereality.com/source.zip) · [Release record](PUBLIC-RELEASE.json) · [Contribute](CONTRIBUTING.md)

Released 2 January 2027. This is the reviewed source snapshot of the public game. The V71 release number comes from the hosting service. The package version in `package.json` has a different purpose.

| Record | Value |
| --- | --- |
| Deployed source commit | `945d25b1f0a6dffef76d053469c4aa27a905186d` |
| V71 source ZIP SHA-256 | `ef016c2dfd5cf687d2d8e0772f2e5c3362599e37c60da79397511bb2591d5e71` |
| Unpacked source | 876 files under `malmo-junction/` |
| Production game.js SHA-256 | `52604e58be7c6c0f8f568615e7fb194b1e4d07d573e4b6a9179d8294725b1d93` |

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
- **V59** explains why a build failed and how to repair it. A combined centre or district is checked before its parts are saved together on your device. Builders can choose to share a single error report or enable build checks for a tab. These choices are separate from sharing gameplay details.
- **V60** adds voluntary replay for this tab. The owner can review reconstructed views and safe actions for up to seven days. A new opt-in is required. Help allows players to stop and delete. The game keeps its separate milestone and build-check reporting. Replay has a 100 MB storage budget and skips recording when storage checks fail.
- **V61** separates Play and Build, saves kits and draft revisions in this browser, checks the package location before preview and keeps a connected area playable from one private map. Builder checks distinguish a cancelled upload, a rejected file and a playable preview. Consented owner rehearsals stay separate from campaign metrics.
- **V62** connects Malmö streets to Emporia and Övägen. Unbuilt areas have simpler scenery and a contextual **Build here** action. New regional kits include a map and neighbouring road connections. Drafts group revisions by area and let builders return to the exact selection. Shared building checks and preview streaming also apply to contributed areas. Coverage and tested routes are local to Malmö.
- **V64** streams eligible local previews and new published areas on the same Malmö streets. A live distance and direction on the minimap lead to the closest built boundary. The full map shows the place and the player. Publication supports a browser-owned anonymous contribution or a credited account. A compact street can qualify with one complete neighbouring building. Embedded browsers can hand the same selection to another browser for a download. The AI step, small screen controls and nearby landing choices are easier to use.
- **V66** starts every new selection from the geographic unit under the chosen point. The same boundaries serve city labels, map taps, Build here and yellow edge markers. Neighbours expand and shrink in whole steps up to a planning estimate of about ten hours. Published edges and active reservations take precedence. Existing kits and private drafts remain supported. See [Geographic selection](docs/universal-selection.md) for map sources and limits.
- **V67** shows published coverage at wider zoom levels, distinguishes private and public crossings and keeps review controls within the mobile screen. Kits emphasize exploration and verified file delivery. An optional small-area return pass can relay real stages and a checked file to the issuing browser. [Builder guide](docs/builder-concierge.md)
- **V68** keeps the three horizontal steps. Confirm the ZIP, send it with the start prompt and follow your assistant’s link to the matching private preview. New geographic kits support a single private return for the entire selection by default, including expansions. The checked file can return directly up to 256 KiB. Larger valid files use manual upload. The game shows signed AI estimates when supplied. Until the file is checked and saved, the preview stays locked. The information page holds recovery, privacy choices and feedback. Neither a ZIP nor a progress report reserves land.
- **V69** lets builders add a specific neighbouring unit and undo it. New kits ask assistants to acknowledge the start and send every percentage they share. The AI step shows recent signed activity. A successful return pairs the final report with the checked file and gives the builder one link to their private preview. A nearby hammer is optional. Older ZIPs retain their original privacy settings.
- **V70** adds landmark and local design research to new kits. Möllevångstorget has a new model of Arbetets ära, market stalls with usable fruit and street trees with branches and foliage. Vehicles can displace loose fixtures. The game also improves street surfaces, stairs, lifts, roofs and passage through clear openings. The button under the minimap now follows AI progress, opens private previews and offers the local street or interior when available.
- **V71** lets builders keep full-height landmarks. Exterior geometry supports up to 10,000 m above local ground. The game and kit viewer adapt to tall structures. Existing parcel boundaries, file sizes and review requirements stay in place. See [older kit instructions](CONTRIBUTING.md#building-at-real-height).

## What matches the release

The game, assets, build inputs, server code, package contracts, migrations and tests match the V71 public export. The [release record](PUBLIC-RELEASE.json) lists the documentation edited for GitHub, including the player links, and retains the previously checked-in historical V42 importer. Running a local build rebuilds the source download with these documentation edits. Its ZIP digest will differ from the original. The production download follows later live versions.

For a clean comparison, open the repository at the desired commit, run the [local checks](CONTRIBUTING.md#local-checks) and compare the compiled client with the hash above. The worker can differ because it embeds the source download and local builds have no production account bindings or hosted assets. GitHub changes do not deploy the game.

## Rights and privacy

The [MIT license](LICENSE) covers original code and documentation. OpenStreetMap-derived databases remain under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) with [attribution and rebuild instructions](README.md#malmö-map-data). The [provider marks](src/brand/README.md), resident artwork, other media and third-party dependencies retain their own terms. Distribution in the game grants no separate right to reuse those assets. Original photographic references, hosted loading artwork, private administrative settings, account records, live submissions and credentials are excluded.

City names and population estimates come from [GeoNames](https://www.geonames.org/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [world map guide](docs/city-index.md) describes the adapted index and public-domain Natural Earth data. The [Helsinki extract](src/creator/helsinki.js) uses © OpenStreetMap contributors under [ODbL 1.0](https://www.openstreetmap.org/copyright) and adapted district information from the City of Helsinki, City Survey Services, under CC BY 4.0.
