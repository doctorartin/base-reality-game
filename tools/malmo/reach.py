"""Rebuild the Malmö travel index without network requests or new map data.

python3 tools/malmo/reach.py /path/to/roads.json[.gz] [--check]
The same ODbL snapshots as tools/malmo-areas.py and region.py. Coordinates
are east/south in metres. Only at-grade vehicular ways are drawn. A bridge,
tunnel, access-restricted way or mere geometric crossing is never a new link.
"""
import gzip, hashlib, json, math, sys
from pathlib import Path
from collections import defaultdict
from shapely import Polygon, Point, LineString, STRtree, box, union_all, get_parts, set_precision
from shapely.geometry.polygon import orient

def load(path,digest,original=False):
    data=Path(path).read_bytes()
    if data.startswith(b'\x1f\x8b'):
        raw=gzip.decompress(data)
    else:
        raw=data
    assert hashlib.sha256(raw if original else data).hexdigest()==digest,'Reaudit the pinned region before changing this input'
    return json.loads(raw)

atlas=load('src/malmo.gz','6eb4b00660f2cc845100a21d2c54ef633a0088311cba1e137e9b50834a53460f')
city=load('src/malmo/neighbourhood.gz','e6440f0b9c7c3449dd27477c6b42f1a7d283ee48650140c5aaf0d24ca56c798e')
plan=load('src/malmo/plan.json','3c315f85c43d5a887493e82bc950ba09c9a90877d9cdf2670873aed2950ff9c3')
raw=load(sys.argv[1],'f2480bd046c8242907e042063203b96ad0c1abfc1d06865469fabfc45dba27e2',True)
tags={w['id']:w['tags'] for w in raw['elements']}

def es(p):
    x,z=p
    k=.275**2+.961**2
    return ((.275*(x+15)-.961*(z-25))/k,(.961*(x+15)+.275*(z-25))/k)
def shape(rings):
    def u(r):return list(zip([x*.1 for x in r[::2]],[x*.1 for x in r[1::2]]))
    return Polygon(u(rings[0]),[u(r) for r in rings[1:]]).buffer(0)
def polygons(shape):
    for p in get_parts(shape):
        if p.geom_type=='Polygon' and p.area>.02:yield orient(p,1)
def pack(shape):
    return [[ [round(a*10) for xy in list(r.coords)[:-1] for a in xy] for r in [p.exterior,*p.interiors]] for p in polygons(set_precision(shape,.1))]

# Footprints thin out beyond these rows. Keep 1.5 cells past the play line
# for a visible horizon. The signed authored boundary stays unchanged.
size=160
extent=[-5840,-1360,2800,6160]
l,t,r,b=extent
frame=box(l-240,t-240,r+240,b+240)
district=Polygon(plan['outline']).buffer(205,quad_segs=3,join_style=1).simplify(2.4)
land=union_all([Polygon([es(p) for p in a]).buffer(0) for a in atlas['land']]).intersection(frame)
# The district owns water and locks on its side of the seam.
# The old district generator (geography.py) clipped the *land survey*
# before subtracting it from the surrounding 205 m street buffer. Outside
# the clip, dry streets became a spurious 4 m deep basin. Only reclaim a
# polygon completely outside the old land sample and covered by licensed
# land in this release. Real ponds and bridge mouths are never candidates.
survey=box(-2250,-1310,1190,2130)
recover={}
for i,row in enumerate(city['ground']['closed']):
    g=shape(row)
    if g.intersection(survey).area==0 and land.covers(g) and not g.intersects(Polygon(plan['outline'])):
        recover[i]=g
assert len(recover)==2
dry=union_all(list(recover.values()))
rails=[i for i,line in enumerate(city['edges']) if dry.buffer(.05).covers(LineString(list(zip([v*.1 for v in line[::2]],[v*.1 for v in line[1::2]]))))]
assert all(not p.intersects(Polygon(plan['outline'])) for p in recover.values())
ground=land.difference(district.buffer(-.55)).union(dry.buffer(.32).intersection(land))
shore=land.union(district)
# Shared edges of the individual 160 m cells are NOT physical shorelines.
# Index nearby real shores separately so the clearance of a wheel or a
# camera probe stays continuous across cell edges.
banks=shore.boundary
def lines(g):
    return [[round(v*10) for xy in p.coords for v in xy] for p in get_parts(g)
            if p.geom_type=='LineString' and p.length>.01]
blocks=[shape(h[0]) for h in city['houses']]
terrain=STRtree(blocks)
# Off-map context originally had full facades. Only simplify houses that
# cannot be seen as part of the authored frontage, including a 3 m collar.
authored=Polygon(plan['outline']).buffer(3)
plain=[h[6] for h,g in zip(city['houses'],blocks)
       if not h[11] and not g.intersects(authored) and str(h[6]) not in city.get('passages',{})]
def cell(x):return math.floor(x/size)
def keys(p):
    x,y,u,v=p.bounds
    for i in range(cell(x),cell(u)+1):
        for j in range(cell(y),cell(v)+1):yield i,j
houses=defaultdict(list)
lng=defaultdict(list)
for n,ring in enumerate(atlas['buildings']):
    if len(ring)<3:continue
    a=Polygon([es(p) for p in ring]).buffer(0)
    if a.is_empty or not a.intersects(ground):continue
    # Match the entire footprint, not its centroid. Never double-register
    # any part of an existing shell at the edge of the detailed data.
    if len(terrain.query(a,predicate='intersects')):continue
    x,z,u,v=a.bounds
    center=cell((x+u)*.5),cell((z+v)*.5)
    houses[center].append(n)
    if max(u-x,v-z)>size:
        for ij in keys(a):
            if ij!=center:lng[ij].append(center)
roads=[];ids=[];network=[]
for i,(way,name,w,points) in enumerate(atlas['roads']):
    tag=tags[way]
    if tag.get('layer','0')!='0' or any(tag.get(key,'no')!='no' for key in ('tunnel','bridge','indoor','area')):continue
    if tag.get('location')=='underground' or any(tag.get(key) in ('no','private') for key in ('access','motor_vehicle','vehicle')):continue
    path=LineString([es(p) for p in points])
    if not path.intersects(frame) or not shore.intersects(path):continue
    network.append(i)
    if not ground.intersects(path):continue
    ids.append(i)
    roads.append(path.buffer(w*.5,quad_segs=2))
road_tree=STRtree(roads)
rows=[]; roadRefs=0
# Compute substrate once. The neighbourhood owns all inner streets. Clip
# outer runs to the near seam only, avoiding a second road over the first.
for i,j in keys(frame):
    x=i*size;z=j*size
    square=box(x,z,x+size,z+size)
    tile=ground.intersection(square)
    landin=shore.intersection(square)
    if landin.is_empty and not houses[i,j] and not lng[i,j]:continue
    clear=1 if shore.covers(square) else pack(landin)
    coast=lines(banks.intersection(square.buffer(44,join_style=2)))
    base=1 if ground.covers(square) else pack(tile)
    ix=road_tree.query(square.buffer(2.2),predicate='intersects')
    sidewalk=asphalt=[]
    refs=[]
    if len(ix) and base==1:
        refs=[ids[n] for n in sorted(ix)]
        roadRefs+=len(refs)
    elif len(ix) and tile.area>.1:
        streets=union_all([roads[n] for n in sorted(ix)]).simplify(.22)
        asphalt=pack(tile.intersection(streets))
        sidewalk=pack(tile.intersection(streets.buffer(2.05,quad_segs=2)).difference(streets))
    if clear==1 and not (coast or base or asphalt or sidewalk or houses[i,j] or lng[i,j]):
        rows.append([i,j]);continue
    rows.append([i,j,clear,base,sidewalk,asphalt,houses[i,j],sorted(set(lng[i,j])),refs,coast])
out={'schema':1,'step':size,'extent':extent,'date':raw['osm3s']['timestamp_osm_base'],
     'credit':'© OpenStreetMap contributors · ODbL 1.0','count':len(atlas['buildings']),'plain':plain,'rows':rows,'restore':list(recover),'rails':rails,'wayRows':network}
blob=json.dumps(out,ensure_ascii=False,separators=(',',':')).encode()
result=gzip.compress(blob,mtime=0)
print(len(rows),'cells,',roadRefs,'references,',len(roads),'ways,',sum(len(a) for a in houses.values()),'outer buildings,',len(blob),'raw,',len(result),'compressed',flush=True)
target=Path('src/malmo/region-field.gz')
if '--check' in sys.argv:assert gzip.decompress(target.read_bytes())==blob
else:target.write_bytes(result)
