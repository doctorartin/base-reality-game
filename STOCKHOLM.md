# Stockholm on foot

**[Start at Sergels torg](https://malmo-junction.claynoodle64.chatgpt.site/?area=STO-SERGELS-TORG)**. From Malmö, tap the map, select **Stockholm** and choose **Spawn here**. Open **Browse world** and type a place name to jump directly to it. Return with **Spawn · Malmö C · Börshuset**. The first Stockholm visit assembles the scenery locally. Walking, turning, inspection, seating and riding use the existing game controls.

## Walks to try

* **Sergels torg and Plattan**. Start at the T-Centralen pavilion. Walk down the broad flight into the triangular paving, try a bench and take the narrower steps back up beside Kulturhuset. Walk around the fountain to see the fins and changing reflections of Kristallvertikalaccent. Watch for line 7 on the north side.
* **[Soltrappan](https://malmo-junction.claynoodle64.chatgpt.site/?area=STO-SOLTRAPPAN)**. Look back at the plaza from Malmskillnadsgatan. The 36 treads lead down to Sveavägen. Hamngatan passes beneath the upper street.
* **Drottninggatan to Gamla stan**. Go south between the concrete lions to Riksbron and Parliament. Cross to the old town, follow the ramps up Lejonbacken and continue to [Stortorget](https://malmo-junction.claynoodle64.chatgpt.site/?area=STO-STORTORGET). Look for the stepped gables and the old well.
* **[Slussbron](https://malmo-junction.claynoodle64.chatgpt.site/?area=STO-SLUSSBRON)**. Walk the edge, or take the cycle path between Slussen and Skeppsbron. Look back over the lock and ferries. At [Katarinahissen](https://malmo-junction.claynoodle64.chatgpt.site/?area=STO-KATARINAHISSEN), the on-screen lift action switches between the lookout and the street. Follow the railed walkway over the roofs to the second landing at Mosebacke.
* **Further out**. Browse to Odenplan, Stadshuset, Stureplan, Kungsträdgården, Karlaplan, Vasamuseet, Katarina kyrka or Medborgarplatsen. The 30 destinations are defined in [places.js](src/stockholm/places.js). A share link starts at the nearest named landing.

## What is modelled

The playable boundary measures about 3.48 × 3.53 km, including water and buildings. A small scenery margin continues beyond the boundary. The map is a snapshot with hand-built exterior landmarks. The streets, shores and 5,669 building volumes derive from vector data. A volume may be part of a building. The plaza, glass, façade details, plantings, rolling stock, signs and street furniture use original meshes and procedural materials. The most detailed streets radiate from the sunken square. Farther blocks reuse façade and roof treatments.

The district simplifies terrain and infers storeys for many untagged footprints. It connects both banks of Slussbron to one ground datum with an eased bridge grade. Katarinahissen changes floors directly and the far landing represents the slope of Södermalm. The game represents selected public street levels, not the full tunnel system, building interiors or every stage of construction at Slussen. Boats are scenery. Line 7 runs a representative section of track with automatic stops. The timetable, shops and traffic are illustrative. Bikes, cars, residents and the marked rest spots support play.

## Builder compatibility and testing

The district uses its own scene origin and reserved `STO-` destination links. It preserves Stockholm's existing Builder Kit map, project IDs, package readers, authorship, uploads and community locations. A street package still follows the separate community review and placement process. The city renderer shares the game bundle, while scene construction, sign rasterisation and pedestrian allocation happen on demand. The map uses the original Stockholm geographic origin and a 25.8° rotation for the local street grid.

Run `npm ci`, `npm run build`, `npm test` and `npm run test:launch` with the toolchain in the [README](README.md). `node tools/verify-stockholm.mjs` checks the decoded scene, signs, all landings, stacked passages, rail clearance, bridge grade and a simulated 20 minutes of trams. The game test covers map travel, a bike, the stairs, a bench, both lifts and the return to Malmö. These tests do not measure phone frame rates.

## Map data and reproducibility

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The derived database in [district.gz](src/stockholm/district.gz) is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The public source archive contains the database and [conversion script](tools/stockholm.py). [OpenFreeMap](https://openfreemap.org/) vector tiles use the [OpenMapTiles](https://openmaptiles.org/) schema. The original program code is covered by the [project license](LICENSE).

The input is the same [nine zoom 14 tile snapshot](https://github.com/12ants/terminalvelocity/tree/9a21a4a8ce1cef6100275443fa90c7c6f18dad03/vendor/worldcache/tiles/14) as the Stockholm project map. Place each `14/x/y.pbf` into one directory as `sx.y` (for example `s9013.4817`) for every combination of x from 9013 to 9015 and y from 4817 to 4819. Use Shapely 2.x and mapbox-vector-tile 2.x, then run `python3 tools/stockholm.py /path/to/tiles` at the project root. Retain the snapshot order. Individual exterior treatments are keyed to this edition of the geometry.

## Architectural references

* [The square in Stockholm's archives](https://stockholmskallan.stockholm.se/teman/Stockholmsplatser/sergels-torg/), [municipal paving programme](https://insynsverige.se/documentHandler.ashx?did=2006895), [Kulturhuset art and glass](https://kulturhusetstadsteatern.se/konsten-i-kulturhuset), [fountain glazing](https://www.betong.heidelbergmaterials.se/sv/sergelstorg-fontan) and [Sergelhusen](https://vasakronan.se/projekt/sergelhusen/).
* [Concrete lions](https://via.tt.se/pressmeddelande/2353025/nya-storre-betonglejon-placerades-ut-pa-drottninggatan), [City Hall tower](https://stadshuset.stockholm/en/visit-stockholm-city-hall/city-hall-tower/), [the Royal Palace](https://www.kungligaslotten.se/artiklar-film-360/kungliga-slottet/2019-09-05-varfor-ar-slottet-sa-stort.html), [Gustaf Vasa church](https://www.svenskakyrkan.se/gustafvasa/gustaf-vasa-church-in-english) and [Asplund's library](https://biblioteket.stockholm.se/about-the-stockholm-public-library-by-gunnar-asplund).
* [Slussen and Vattentorget](https://vaxer.stockholm/omraden/stadsutvecklingsomraden/slussen/fordjupa-dig-i-projektet/sa-blir-nya-slussen/), [Slussbron dimensions](https://www.skanska.com/se/sv/om-skanska/press/nyheter/lang-batresa-for-slussens-nya-bro), [Katarinahuset](https://www.al.se/katarinahuset/), [Räntmästarhuset](https://hufvudstaden.se/var-verksamhet/fastigheter/achilles-1/) and [Spårväg City](https://sl.se/reseplanering/var-trafik/sparvag-city).

The links give context for the modelling. The build downloads no photographs or map tiles at runtime.
