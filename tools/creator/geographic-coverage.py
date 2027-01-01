"""Independent GEOS audit. Run from repo root with Shapely >= 2.1.
No provider, browser, API or database connections are used."""
from pathlib import Path
import math, json, gzip, subprocess
from shapely import Polygon, coverage_is_valid, union_all, box, coverage_invalid_edges

guides = json.loads(gzip.decompress(Path('src/creator/geographic-guides.gz').read_bytes()))
data = json.loads(subprocess.check_output(['node','tools/creator/geographic-coverage.mjs']))
mask = union_all([Polygon(p) for p in data['mask']])
for key,name,(l,b,r,t),values in guides['regions']:
    n = round(math.cos(math.radians(math.floor(b/1000)+.5))*1000)
    drafts = [Polygon(list(zip(v[::2],v[1::2]))) for v,*_ in values]
    rectangle = box(0,0,round(r/n*1e8)-round(l/n*1e8),(t-b)*100000)
    assert coverage_is_valid(drafts) and union_all(drafts).equals(rectangle), key
    rings = [Polygon(p) for uid,p in data['entries'] if uid.split('.')[0]==key]
    assert all(r.is_valid and not r.interiors for r in rings), key
    if not coverage_is_valid(rings):
        raise AssertionError([r.wkt[:150] for r in coverage_invalid_edges(rings) if r.length>0][:4])
    frame = box(round(l/n*1e8)/1e8,b/1000,round(r/n*1e8)/1e8,t/1000)
    expected = frame.difference(mask)
    actual = union_all(rings)
    # Exact shared coordinates above. Only accumulated GEOS double-area
    # comparisons use a tolerance (one square millimetre over a region).
    scale = 111320**2*n/1000
    miss = expected.difference(actual).area*scale
    excess = actual.difference(expected).area*scale
    overlap = abs((math.fsum(p.area for p in rings)-actual.area)*scale)
    assert max(miss,excess,overlap)<1e-6,(key,miss,excess,overlap)
    print('PASS',name,len(rings),'units. Missing %.9f m², excess %.9f m², overlap %.9f m²'%(miss,excess,overlap))
