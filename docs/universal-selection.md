# Universal geographic selection

On the Build map, tap any unbuilt point. A city without a playable region, a yellow street-end marker and Build here use the same operation. The initial selection contains the pin. Tap a small plus on a neighbouring unit to grow in that direction. Pan or zoom to bring other neighbours into view. The plus beside the size chooses a compact addition. Minus reverses the last addition, including a directional choice. Change area clears the proposal. The existing Kit → AI → Preview controls handle every new footprint. A published area opens its place sheet. A protected hold explains who can continue and when it expires.

## The shared map

* Version ug1 uses locally generated cells and licensed, fixed guide data. Regional extracts use road alignments, land and water contours, and roof footprints. Small remainders are assigned together to fit a larger adjoining free face. The guide stores reusable cuts, never a set of precomputed private claims.
* Elsewhere a 5 by 5 neighbourhood uses a local street, footprint and terrain survey on first use. Its perimeter cannot move. Connected small groups can keep a coherent feature together. Equal-distance approximate units cover cells without sufficient evidence, including polar bands. Longitude wraps. Very large landscapes are always subdivided. A selection does not imply continuous playable coverage all the way to it.
* A survey key describes a public group of cells. The server pins compact facts for that group, including an approximate fallback if the survey was unavailable. The immutable cache holds at most 4,096 entries of at most 1,024 ASCII bytes plus database overhead. At capacity, new patches use the underlying stable cells. A singleton bounds cold lookups to 32/minute and 512/day. During temporary rate limiting the pin is retained. The API does not accept a URL, a visitor identifier or an uploaded outline as survey input.
* Native outlines and published geometry take precedence. Clip in longitude and latitude, restore inherited coordinates, and cancel internal edges, splitting long segments at real junctions. Keep courtyards or occupied islands out of new polygons. The client and Worker reconstruct from the same guide, cuts, active holds and ordered unit identifiers. The receipt is portable and grants no ownership.
* The work limit is 600 estimated minutes. The estimate combines feature counts, terrain, shape, a size floor and an initial allowance informed by the one measured Allansgatan handoff. Evidence for the mix of terrain types is limited. The estimate is a planning aid. Large or over-budget starter faces split before they are offered. Expansion scores feasible neighbours by compactness, shared edge and connection to playable land. Every visible map addition comes from the same set of eligible units as the size control. When an addition needs more map data, replay the exact ordered unit IDs and check the previous shapes before accepting the enlarged proposal. A failed lookup keeps the previous selection and undo history. The last affordable addition can leave unused minutes.
* A shared outline is a geographic fact. Traversability also depends on the mounted floors, real grades, water and solid masks. Keep intersecting grade-separated routes, rail lines and incompatible water levels separate. Two compatible water units can share a navigable shoreline. The small dry arrival in the open-water template is a game approximation. The original island holes and visible obstacles remain solid. An unloaded neighbour cannot supply a driving or walking surface.
* Within the mapped Malmö region the lower street layer remains present until the authored street can safely mount. Outside it, adjacent standalone packages can stream through shared edges in the arrival's geographic frame. Only validated nearby neighbours join the traversal mask. There are at most five remote scenes including the pinned arrival. The prior city batch and fixed package formats retain their own loaders. Sparse places still need local review for visual accuracy, access and transition details.

The current builder has no reservation step. Neither preparing a ZIP, reporting progress nor receiving a private file claims a unit. The map honors unexpired older reservations. The publication transaction checks eligibility, ownership, revision and overlapping claims again. A simultaneous builder can win publication first. Preserve the private file in that case.

The creator contract continues to accept older valid packages with their original map pins and outlines. Re-download saved ZIPs from their originating browser. Active spatial holds and publications are checked against the same revision counter inside the write. A stale spatial check cannot win a concurrent race. A later eligible revision still requires the original credentials, exact footprint and revision.

## Reproducible checks

Run in a clean checkout after the normal install and build.

```sh
npm run test:geographic
python3 tools/creator/geographic-coverage.py
python3 tools/creator/geographic-browser.py
python3 tools/creator/geographic-browser.py --water
python3 tools/creator/geographic-upgrade.py /path/to/previous-compiled-release
```

The optional independent coverage audit needs Shapely 2.1 or later. Set BR_GEOGRAPHIC_MASK to a local, public catalog geometry snapshot to include later published footprints. The test checks shared nodes separately from accumulated floating-point area error. The latter must be below one square millimetre per region. Never put visitor records or personal drafts in the fixture.

The browser checks use the project’s isolated SQLite Worker bridge and Chromium. TEST_DIR can point to an empty output directory outside this tree. The first run uses a short mobile viewport and the actual Kit, download, upload and preview controls. It then uses controlled simulation time for a long on-foot approach, a driving test, isolated guest publication and a second browser. A simulated mobile viewport does not establish phone FPS or how a particular in-app browser stores a downloaded file.

## Source and redistribution

The original map extracts and their licences remain in the project. Additional map facts come from [OpenFreeMap](https://openfreemap.org/), [© OpenMapTiles](https://openmaptiles.org/schema/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The derived geographic database is available under ODbL 1.0. It is separate from the software licence. Changes include filtering, grouping by feature class, reprojection, per-cell counts, splitting and aligning shared geographic edges. Names alone cannot define geometry.

The frozen vector references, attribution, checksums and test locations are described in tools/creator/geographic-features.mjs and tools/creator/geographic-cases.json. The two build-time reference tiles belong to OpenFreeMap's 20261227_080001_pt edition. Rebuild with the referenced local vector files using tools/creator/geographic-features.mjs and tools/creator/geographic-guides.py. Optional BR_PBF_DIR supplies matching local survey fixtures. Regular tests and clean builds require no external map downloads. Do not silently substitute new guide boundaries for an issued version.
