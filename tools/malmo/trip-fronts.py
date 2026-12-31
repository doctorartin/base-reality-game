"""Street-complete offers on the same roads as the game drives.
Usage: python3 tools/malmo/trip-fronts.py roads.json[.gz] buildings.geojson[.gz] [--check]
Offline only. The same pinned ODbL inputs as trips.py and malmo-areas.py.
We decline proposals if the input cannot support both frontages. Street
access and changes to adjacent claims must also be checked at runtime.
"""
import gzip,hashlib,json,math,sys
from collections import defaultdict, Counter
from pathlib import Path
from shapely import LineString,Polygon,Point,STRtree,union_all,box
from shapely.geometry import shape
from shapely.affinity import affine_transform
from region import points,encode
from frontages import fronts,envelope

def read(path,sha=None):
    raw=Path(path).read_bytes()
    if raw.startswith(b'\x1f\x8b'):raw=gzip.decompress(raw)
    if sha:assert hashlib.sha256(raw).hexdigest()==sha,'Recheck the source before issuing offers'
    return json.loads(raw)
trips=read('src/malmo/trips.json')
atlas=read('src/malmo.gz')
index=read('src/malmo/region-field.gz')
foot=read(sys.argv[2],'957c8f6d350d2e7e3bbe914e9927fa9faf15b9aa9c5e2279aeb232b9f578f0b4')
ways=read(sys.argv[1],'f2480bd046c8242907e042063203b96ad0c1abfc1d06865469fabfc45dba27e2')
authored=Polygon(read('src/malmo/plan.json')['outline'])
def es(p):
    x,z=p
    k=.275**2+.961**2
    return ((.275*(x+15)-.961*(z-25))/k,(.961*(x+15)+.275*(z-25))/k)
land=union_all([Polygon([es(p) for p in ring]).buffer(0) for ring in atlas['land']]).intersection(box(*index['extent']))
catalogue={atlas['roads'][i][0]:atlas['roads'][i] for i in index['wayRows']}
vertex=defaultdict(set)
arcs={}
key=lambda a:(round(a[0]*100),round(a[1]*100))
for w in ways['elements']:
    if w['id'] not in catalogue or w['tags'].get('highway') not in ('residential','living_street','unclassified','primary','secondary','tertiary'):continue
    for a,b in zip(w['geometry'],w['geometry'][1:]):
        p,q=key(((a['lon']-12.99891)*63000,(55.60888-a['lat'])*111320)),key(((b['lon']-12.99891)*63000,(55.60888-b['lat'])*111320))
        if p!=q:
            vertex[p].add(q)
            vertex[q].add(p)
            arcs[p,q]=arcs[q,p]=w['id']
links=[];lookup={};offers=[];fails=Counter()
junctions_on_route=defaultdict(list)
for name in ['emporia','ovagen']:
    trip=trips[name]
    line=trip['points']
    junctions=[j for j,p in enumerate(line) if len(vertex[tuple(p)])>=3]
    for i in junctions:junctions_on_route[tuple(line[i])].append([name,i,i])
    for i,k in zip(junctions,junctions[1:]):
        seg=tuple(tuple(p) for p in line[i:k+1])
        ids={next(item[1] for item in reversed(trip['ways']) if item[0]<=j) for j in range(i,k)}
        names={catalogue[n][1] for n in ids}
        if len(names)!=1 or not list(names)[0]:continue
        if seg in lookup:
            links[lookup[seg]]['routes'].append([name,i,k]);continue
        geo=LineString([(x/100,z/100) for x,z in seg])
        if not (26<geo.length<240) or geo.distance(authored)<5:continue
        width=max(catalogue[n][2] for n in ids)
        if not geo.is_simple or geo.length>1.25*math.dist(geo.coords[0],geo.coords[-1]):continue
        lookup[seg]=len(links)
        links.append(dict(name=list(names)[0],width=width,link=points(geo),routes=[[name,i,k]],geo=geo))
# Check real side streets reachable at a shared, at-grade turn. Only
# follow a single road to its next junction. No proximity-based edges.
# For a longer expansion continue on that same street to the next junction.
visited={edge for tag in ('emporia','ovagen') for a,b in zip(trips[tag]['points'],trips[tag]['points'][1:])
    for edge in ((tuple(a),tuple(b)),(tuple(b),tuple(a)))}
def branch(origin,first):
    route=[origin,first];length=math.dist(origin,first)*.01
    while length<215 and len(vertex[route[-1]])==2:
        nxt,=vertex[route[-1]]-{route[-2]}
        if nxt in route:return
        length+=math.dist(route[-1],nxt)*.01
        route.append(nxt)
    if len(vertex[route[-1]])<3 or not 26<length<215:return
    steps=list(zip(route,route[1:]))
    if any((p,q) in visited for p,q in steps):return
    ids=[arcs[p,q] for p,q in steps]
    names={catalogue[n][1] for n in ids}
    if len(names)!=1 or not list(names)[0]:return
    geo=LineString([(x/100,z/100) for x,z in route])
    if not geo.is_simple or geo.distance(authored)<5 or length>1.17*math.dist(geo.coords[0],geo.coords[-1]):return
    return dict(name=list(names)[0],width=max(catalogue[n][2] for n in ids),link=points(geo),geo=geo,
                routes=junctions_on_route.get(origin,[])+junctions_on_route.get(route[-1],[]),steps=steps)
for origin in sorted(junctions_on_route):
    for first in sorted(vertex[origin]):
        side=branch(origin,first)
        if not side:continue
        for p,q in side.pop('steps'):visited.update(((p,q),(q,p)))
        links.append(side)
# The data includes polygons with inner courts. Preserve complete rings.
polys={}
for n,f in enumerate(foot['features']):
    g=shape(f['geometry'])
    g=affine_transform(g,[63000,0,0,-111320,-12.99891*63000,55.60888*111320])
    if not g.is_valid:g=g.buffer(0)
    if g.area>=3:polys[n]=g
ids=list(polys)
tree=STRtree(list(polys.values()))
def near(g,r):
    return {ids[j]:polys[ids[j]] for j in tree.query(g,predicate='dwithin',distance=r)}
def walking_ring(rows,boundary,roofs):
    # A very short stretch can have two long perimeter buildings. The
    # whole roof does not make the street walkable. Keep the public gap
    # between facing walls and an exterior pavement, never an inner court.
    # This geometric preflight is conservative. The game checker still
    # flood-fills the actual starter and validates every door and prop.
    entry=rows[0]['geo'].interpolate(.5,normalized=True)
    wall=union_all([polys[i] for i in roofs]).buffer(.38)
    def usable(shape):
        walk=shape.buffer(-.38).difference(wall)
        pieces=walk.geoms if hasattr(walk,'geoms') else [walk]
        return any(g.contains(entry) and g.area>shape.area*.203 for g in pieces)
    if usable(boundary):return boundary
    # Fill short pinches in the street. Preserve physically unrelated
    # gaps, shore and all other blocks. Clip additional pavement to the
    # clear side of every neighbouring roof.
    blocked=union_all([p for k,p in near(boundary,20).items() if k not in roofs]).buffer(.62,join_style='mitre')
    close=boundary.buffer(13,join_style='mitre',mitre_limit=1.35).buffer(-13,join_style='mitre',mitre_limit=1.35)
    spine=union_all([boundary,close])
    for width in (0,1.4,2.1,2.8,3.5,4.2,4.9):
        for base in (spine,boundary):
            ring=base.buffer(width,join_style='mitre',mitre_limit=1.35).difference(blocked).union(boundary)
            ring=ring.simplify(.09,preserve_topology=True)
            if ring.geom_type!='Polygon' or ring.interiors or not ring.is_valid:continue
            if len(ring.exterior.coords)>240 or ring.area>min(75000,boundary.area*1.35):continue
            if not ring.buffer(.11).covers(boundary) or ring.buffer(-1.5).geom_type!='Polygon':continue
            if ring.distance(authored)<1.9 or not land.contains(ring.buffer(1)):continue
            if any(k not in roofs for k in near(ring,.18)):continue
            if usable(ring):return ring
    raise ValueError('Too little connected pavement')
def make(rows):
    path=union_all([q['geo'] for q in rows])
    local=near(path,230)
    obs=envelope(union_all([q['strip'] for q in rows]),set.union(*[q['chosen'] for q in rows]),local,authored)
    outline=walking_ring(rows,Polygon(obs['ring']),obs['houses'])
    obs['ring']=points(outline.exterior)[:-1]
    outline=Polygon(obs['ring'])
    if not land.contains(outline.buffer(1)):raise ValueError('Water or frame')
    if not outline.buffer(-.15).covers(union_all([polys[i] for i in obs['houses']])):raise ValueError('Cut')
    if any(n not in obs['houses'] for n in near(outline,.14)):raise ValueError('Missed roof')
    if any(polys[n].geom_type!='Polygon' for n in obs['houses']):raise ValueError('Multipart roof')
    return obs
single=[]
for row in links:
    line=row['geo']
    try:
        local={k:v for k,v in near(line,30).items() if v.area>=25}
        chosen,pairs,strip=fronts(line,row['width'],local)
        if min(p.distance(line) for p in local.values())<row['width']/2+1.55:raise ValueError('Narrow road')
        row.update(chosen=chosen,sides=pairs,strip=strip)
        obs=make([row])
    except ValueError as ex:
        fails[str(ex)]+=1;continue
    row['houses']=obs['houses']
    single.append(row)
# A divided street can split at an intermediate junction while the same
# two buildings continue along both sections. Issue one continuous street,
# including its parallel branch, rather than a choice of overlapping U
# shapes which all claim the very same walls.
groups=[]
for item in single:
    for group in groups:
        head=group[0]
        if (head['name']==item['name'] and head['houses']==item['houses'] and
            any(tuple(item['link'][0]) in q['geo'].coords or
                tuple(item['link'][-1]) in q['geo'].coords for q in group)):
            group.append(item)
            break
    else:groups.append([item])
single=[]
for group in groups:
    main=group[0]
    line=main['link'].copy()
    routes=main['routes'].copy()
    for part in group[1:]:
        if line[-1]==part['link'][0]:line.extend(part['link'][1:])
        elif part['link'][-1]==line[0]:line[:0]=part['link'][:-1]
        routes.extend(part['routes'])
    geo=LineString(line)
    if any(not geo.buffer(part['width']+3).covers(part['geo']) for part in group):
        raise ValueError('Check the approaches on the divided road')
    row=dict(main,link=line,geo=geo,routes=routes,strip=union_all([q['strip'] for q in group]),
             width=max(q['width'] for q in group),chosen=set.union(*[q['chosen'] for q in group]))
    obs=make([row])
    offers.append(dict(start=len(single),count=1,**obs))
    single.append(row)
# Only adjacent sections sharing an audited junction can expand.
for i,row in enumerate(single):
    for n in range(2,min(len(single)-i,4)+1):
        segment=single[i:i+n]
        if segment[-1]['link'][0]!=segment[-2]['link'][-1]:break
        try:obs=make(segment)
        except ValueError:break
        offers.append(dict(start=i,count=n,**obs))
roofs={k:[points(r)[:-1] for r in [polys[k].exterior,*polys[k].interiors]]
    for k in sorted({i for offer in offers for i in offer['houses']})}
clean=[{k:v for k,v in row.items() if k not in ('geo','chosen','strip','houses')} for row in single]
print('checked',len(links),'accepted',len(clean),'options',len(offers),'roofs',len(roofs),fails)
for row in clean:print(row['name'],row['routes'],len(row['sides'][0]),len(row['sides'][1]))
result=encode(dict(region='malmo-drives-1',date=index['date'],attribution=index['credit'],links=clean,offers=offers,roofs=roofs))
path=Path('src/malmo/trip-fronts.json')
if '--check' in sys.argv:assert path.read_bytes()==result
else:path.write_bytes(result)
