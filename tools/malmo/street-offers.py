"""Build the small street option index from the V62 regional OSM snapshots.

Run with Python, Shapely 2.2, roads.orig.gz and buildings.geojson.gz.
Only the prepared index ships. Reference IDs are local to this snapshot.
The game rechecks the exact decimetre site and current claims on selection.
"""
import gzip, hashlib, json, math, sys, subprocess
from collections import defaultdict, Counter
from pathlib import Path
from shapely import Point, LineString, Polygon, STRtree, box, union_all, prepare, remove_repeated_points
from shapely.affinity import affine_transform
from shapely.geometry import shape
from shapely.ops import substring


def read(name, sha=None):
    raw = Path(name).read_bytes()
    if name.endswith('.gz'):
        raw = gzip.decompress(raw)
    if sha:
        assert hashlib.sha256(raw).hexdigest() == sha, 'Review the revised survey first'
    return json.loads(raw)


def es(p):
    x,z = p
    k = .275**2 + .961**2
    return ((.275*(x+15)-.961*(z-25))/k,(.961*(x+15)+.275*(z-25))/k)


def pack(points):
    return [round(c*100) for p in points for c in p]


atlas = read('src/malmo.gz')
region = read('src/malmo/region-field.gz')
raw = read(sys.argv[1], 'f2480bd046c8242907e042063203b96ad0c1abfc1d06865469fabfc45dba27e2')
source = read(sys.argv[2], '957c8f6d350d2e7e3bbe914e9927fa9faf15b9aa9c5e2279aeb232b9f578f0b4')
authored = Polygon(read('src/malmo/plan.json')['outline'])
land = union_all([Polygon([es(p) for p in r]).buffer(0) for r in atlas['land']])
domain = land.intersection(box(*region['extent'])).buffer(-1.1).difference(authored.buffer(1.95))
prepare(domain)
# Select only mapped surface roads that the game actually renders. Topology
# comes from shared source vertices, never a bridge crossing on the page.
ways = {w['id']:w for w in raw['elements']}
kind = ('residential','living_street','unclassified','primary','secondary','tertiary')
lines, roads, nodes, endpoints = {}, {}, defaultdict(set), defaultdict(list)
for i in region['wayRows']:
    way,name,width,path = atlas['roads'][i]
    record = ways[way]
    tags = record['tags']
    if not name or tags.get('highway') not in kind:continue
    if any(tags.get(k) in ('no','private','customers') for k in ('vehicle','motor_vehicle','access')):continue
    line = LineString([es(p) for p in path])
    if line.length <= 1:continue
    coords = [(v['lon'],v['lat']) for v in record['geometry']]
    for a,b in zip(coords,coords[1:]):
        if a != b:
            nodes[a].add(b)
            nodes[b].add(a)
    for v in coords:endpoints[v].append(i)
    lines[i] = line
    roads[i] = (way,name,width,coords)
road_ids = list(lines)
road_tree = STRtree(list(lines.values()))
# Keep the raw roofs and inner courts for the kit. Also check the simplified
# game geometry, which may project a little past the full survey.
roofs = {}
for k,f in enumerate(source['features']):
    g = shape(f['geometry'])
    g = affine_transform(g,[63000,0,0,-111320,-12.99891*63000,55.60888*111320])
    if not g.is_valid:g = g.buffer(0)
    if not g.is_empty and domain.intersects(g):roofs[k] = g
keys = list(roofs)
tree = STRtree(list(roofs.values()))
shells = [Polygon([es(p) for p in row]).buffer(0) for row in atlas['buildings'] if len(row)>=3]
ghost = STRtree(shells)
stats = Counter()


def near(g, d):
    return sorted(keys[k] for k in tree.query(g,predicate='dwithin',distance=d))


def frontage(line, i, k, width):
    p = roofs[k]
    if p.geom_type!='Polygon' or p.area<28 or p.area>7400:return
    projections = [line.project(Point(pt)) for pt in list(p.exterior.coords)[:-1]]
    a,b = min(projections),max(projections)
    if b-a < 5 or b-a > 145:return
    # Probe the visible wall before accepting a building behind another
    # street. A car park or an open rail side is not a missing frontage.
    hits = []
    for f in (.5,.25,.75,.1,.9):
        t = a + (b-a)*f
        q = line.interpolate(t)
        u,v = line.interpolate(max(0,t-.65)),line.interpolate(min(line.length,t+.65))
        nx,ny = (u.y-v.y)/u.distance(v),(v.x-u.x)/u.distance(v)
        side = 1 if nx*(p.centroid.x-q.x)+ny*(p.centroid.y-q.y)>0 else -1
        reach = side*(width/2+24)
        ray = LineString([q,(q.x+nx*reach,q.y+ny*reach)])
        if not ray.intersects(p):continue
        d = q.distance(ray.intersection(p))
        if d<width/2+1.7:continue
        ray = substring(ray,.5,d-.1)
        if any(m!=k for m in near(ray,.02)):continue
        if any(road_ids[m]!=i for m in road_tree.query(ray,predicate='intersects')):continue
        hits.append(0 if side>0 else 1)
        if len(hits)>=2 and hits[-1]==hits[-2]:return a,b,hits[-1]


def envelope(strip, initial, extra=()):
    chosen = set(initial)
    # A convex envelope follows the street and the backs of buildings.
    # Only grow to complete a touched wing. Deep courtyards, winding roads
    # or adjoining property that would make this excessive are declined.
    for _ in range(7):
        if len(chosen)>18:return
        merged = union_all([strip,*extra,*[roofs[k] for k in sorted(chosen)]])
        poly = merged.convex_hull.buffer(.60,join_style='mitre',mitre_limit=1.5)
        poly = remove_repeated_points(poly,.25).simplify(.24)
        if not poly.is_valid or poly.geom_type!='Polygon' or not domain.contains(poly):return
        if poly.area>42000 or not poly.buffer(-.21).covers(merged):return
        more = set(near(poly,.2))-chosen
        if more:
            if any(roofs[k].geom_type!='Polygon' for k in more):return
            chosen.update(more)
            continue
        if poly.length**2>poly.area*40 or len(poly.exterior.coords)>45:return
        if any(not poly.buffer(-.15).contains(shells[j]) for j in ghost.query(poly,predicate='dwithin',distance=.16)):return
        # Both wheels and sidewalks must go through. No edge-only island.
        if any(roofs[k].intersects(strip.buffer(-.25)) for k in chosen):return
        if any(shells[j].intersects(strip.buffer(-.3)) for j in ghost.query(strip)):return
        return poly,sorted(chosen)


def crossings(poly, line):
    return sum(1 for p in getattr(poly.boundary.intersection(line),'geoms',[]) if p.geom_type=='Point')


def candidate(i,line,a,b,k,side):
    way,name,w,_ = roads[i]
    # End caps are aligned to the section. A short gap outside each end
    # remains on the same road, so a nearby parallel road cannot pass
    # for the second connection.
    start,end = max(2,a-4),min(line.length-2,b+4)
    if end-start<24:
        start = max(2,min((a+b)/2-12,line.length-26))
        end = min(line.length-2,start+24)
    if end-start<20:return
    part = substring(line,start,end)
    if part.length>1.10*Point(part.coords[0]).distance(Point(part.coords[-1])):return
    strip = part.buffer(w/2+2.06,cap_style='flat')
    shape = envelope(strip,[k])
    if not shape:return
    poly,ids = shape
    if len(ids)>9 or poly.area>18000 or crossings(poly,line)!=2:return
    if min(poly.distance(Point(line.coords[j])) for j in (0,-1))<.32:return
    if poly.area>6*(strip.area+sum(roofs[x].area for x in ids)):return
    return dict(i=i,part=part,poly=poly,ids=ids,side=side,k=k,strip=strip,start=start,end=end)


small = []
for i,line in lines.items():
    _,name,width,_ = roads[i]
    if line.length<24 or not domain.intersects(line):continue
    seen = set()
    for k in near(line,width/2+24):
        face = frontage(line,i,k,width)
        if not face:continue
        a,b,side = face
        item = candidate(i,line,a,b,k,side)
        if item is None:continue
        key = (tuple(item['ids']),round(a),round(b))
        if key in seen:continue
        seen.add(key)
        small.append(item)
        stats['offers']+=1
print('Prepared',len(small),'compact sites',flush=True)

# Make connected expansions from the same at-grade road or another
# suitable way through a shared OSM vertex. Certify the hull rather than
# unioning two pointed ends, which can create unwalkable notches.
def joins(a,b):
    if a['i']==b['i']:
        road = lines[a['i']]
        mi,ma=min(a['start'],b['start']),max(a['end'],b['end'])
        return substring(road,mi,ma).buffer(roads[a['i']][2]/2+1.8,cap_style='flat')
    same = set(roads[a['i']][3]).intersection(roads[b['i']][3])
    if not same:return
    q=min(same,key=lambda p:math.dist((12.99891+a['part'].centroid.x/63000,55.60888-a['part'].centroid.y/111320),p))
    p=Point((q[0]-12.99891)*63000,(55.60888-q[1])*111320)
    parts=[]
    for entry in (a,b):
        road=lines[entry['i']]
        d=road.project(p)
        if road.distance(p)>.6 or d<entry['start']-28 or d>entry['end']+28:return
        part=substring(road,min(d,entry['start']),max(d,entry['end']))
        parts.append(part.buffer(roads[entry['i']][2]/2+1.8,cap_style='flat'))
    return union_all(parts)


def combine(combo,idx):
    base = [small[i] for i in combo]
    new = small[idx]
    if not set(new['ids']).difference(k for a in base for k in a['ids']):return False
    # The next piece must extend a street, not just add a parallel lot.
    for a in reversed(base):
        if a['part'].distance(new['part'])>32:continue
        if new['i']==a['i'] and a['start']<=new['start']+2 and a['end']>=new['end']-2:continue
        join = joins(a,new)
        if join is None:continue
        poly=union_all([x['poly'] for x in base]+[new['poly']]).convex_hull
        if poly.area>36000 or poly.length**2>poly.area*48 or not domain.contains(poly):continue
        if not poly.buffer(-.1).covers(join):continue
        if len(ghost.query(join.buffer(-.20),predicate='intersects')):continue
        covered=set(k for row in [*base,new] for k in row['ids'])
        if len(covered)>20 or set(near(poly,.20))!=covered:continue
        if any(not poly.buffer(-.15).contains(shells[j]) for j in ghost.query(poly,predicate='dwithin',distance=.16)):continue
        if any(roofs[k].intersects(join.buffer(-.20)) for k in covered):continue
        all_ways={x['i'] for x in [*base,new]}
        if sum(crossings(poly,lines[i]) for i in all_ways)<2:continue
        return True
    return False


# Archive only the nested choices that can be presented. A city's full
# spatial graph isn't iterated on a running frame, nor copied to the kit.
locations=STRtree([p['part'] for p in small])
def ranked(idx):
    a=small[idx]
    def order(n):
        b=small[n]
        return (a['i']!=b['i'],a['part'].centroid.distance(b['part'].centroid),b['poly'].area,n)
    return sorted((int(j) for j in locations.query(a['part'],predicate='dwithin',distance=32)
                   if j!=idx and (a['i']==small[j]['i'] or
                      not set(roads[a['i']][3]).isdisjoint(roads[small[j]['i']][3]))),key=order)[:8]
around=[ranked(i) for i in range(len(small))]
cache={}
def expansions(i):
    combo=[i]
    for _ in range(3):
        for j in dict.fromkeys(j for start in reversed(combo) for j in around[start]):
            if j in combo:continue
            key=(tuple(sorted(combo)),j)
            if key not in cache:cache[key]=combine(combo,j)
            if cache[key]:combo.append(j);break
        else:break
    return combo[1:]


def relative(points,origin,scale=100):
    return [round(n*scale)-origin[k] for p in points for k,n in enumerate(p)]


rows=[];vectors={}
for i,a in enumerate(small):
    origin=pack([a['part'].coords[0]])
    growing=expansions(i)
    for k in a['ids']:
        if k not in vectors:
            g=roofs[k]
            rings=[relative(list(r.coords)[:-1],origin) for r in [g.exterior,*g.interiors]]
            vectors[k]=[origin,*rings]
    # Link paths and footprints are in cm. Rings snap just once in the
    # site's own geographic frame in blockSelection().
    row=[a['i'],origin,relative(list(a['part'].coords)[1:],origin),a['k'],a['side'],
         a['ids'],relative(list(a['poly'].exterior.coords)[:-1],origin),growing]
    rows.append(row)
    stats[len(growing)]+=1
    if roads[a['i']][1]=='Hornsgatan':
        print('Hornsgatan',i,origin,a['ids'],round(a['poly'].area),growing,flush=True)
def encode():
    return json.dumps(dict(region='malmo-street-1',date=region['date'],attribution=region['credit'],
                           rows=rows,roofs=vectors),separators=(',',':'),ensure_ascii=False).encode()


# Check the actual site contract in its own local frame after snapping.
# Never skip a failed level and expose a non-reversible expansion above it.
rejected=json.loads(subprocess.check_output(['node','tools/malmo/check-offers.mjs','--filter'],input=encode()))
for i,level in rejected:
    if level==0:
        rows[i].append(True)
        rows[i][7]=[]
    else:del rows[i][7][level-1:]
print('Pruned levels',Counter(level for _,level in rejected),flush=True)
blob=encode()
compressed=gzip.compress(blob,compresslevel=9,mtime=0)
print('Offered',stats,'bytes',len(blob),len(compressed),flush=True)
p=Path('src/malmo/street-offers.gz')
if '--check' in sys.argv:assert gzip.decompress(p.read_bytes())==blob
else:p.write_bytes(compressed)
