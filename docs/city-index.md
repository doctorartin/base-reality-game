# World map data

City names, identifiers, positions, population estimates and capital classifications come from [GeoNames](https://www.geonames.org/), © GeoNames contributors under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The input is the frozen extract distributed by all-the-cities 3.1.0. These are settlement estimates as recorded in that extract. They do not measure current metro populations. The filter keeps populated places at 100,000 or more, excludes historic, abandoned and subdivision records, and retains capital seats regardless of population. Several additional government seats are flagged explicitly. The index includes territories. Country labels use English region names. Astana's display name is updated. Ciudad de la Paz uses the existing public-domain Natural Earth capital layer and reserved local ID 90000000001. Other IDs are GeoNames IDs as strings.

## Rebuild the world index

The first six fields are the gazetteer. The seventh holds a compact proposal for each of the 4,354 centres. The local offset, bearing and sixteen radial distances are in east/south metres and degrees. The flags record nearby major roads, built-up areas, railways and water. These guides derive from [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) public domain geography at 1:10 million. The scale cannot resolve individual streets. In the 106 locations with no regional signal, the location and population alone guide the initial extent. The city registry supplies play status and credits independently.

Install all-the-cities@3.1.0 in a scratch directory. Prepare Python 3.11 with NumPy and Shapely 2.1.2. Save the [Natural Earth GeoJSON](https://github.com/nvkelso/natural-earth-vector/tree/master/geojson) files for land, lakes, rivers_lake_centerlines, roads, railroads and urban_areas as ne_10m_LAYER.geojson or the corresponding .geojson.gz in that directory. The generator verifies each uncompressed SHA-256 against the version recorded in tools/creator/centres.py. From the project root, substitute your scratch directory below.

```sh
WORK=/path/to/scratch
NODE_PATH="$WORK/node_modules" node tools/creator/city-index.mjs "$WORK/cities.gz"
python3 tools/creator/centres.py "$WORK" "$WORK/cities.gz"
cmp "$WORK/cities.gz" src/creator/cities.gz
node tools/creator/centre-test.mjs --all
```

The selection starts from a stored outline when streets are slow or unavailable. Prefer connected street blocks from reliable local or downloaded data when possible. Keep Helsinki's bundled station and Esplanadi plan. Once the builder interacts with the estimate, keep that exact selection for the ZIP. Each ZIP includes the selected polygons in area.geojson. Where a map is incomplete, check real buildings, streets, water and open spaces before modelling. The outline itself supplies no fabricated geometry or authority to publish.
