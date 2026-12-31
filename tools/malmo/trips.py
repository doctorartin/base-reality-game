"""Reproduce the two local driving tests from the licensed regional road snapshot.

Usage: python3 tools/malmo/trips.py path/to/roads.json[.gz] [--check]
No path through a grade crossing, arbitrary line intersection or geometric shortcut.
Coordinates in the source are ordered OSM way vertices. The input has no turn
restrictions or ground-height survey. These are game test routes, not navigation.
"""
import gzip, hashlib, heapq, json, math, sys
from pathlib import Path
from collections import defaultdict

def load(path):
    data = Path(path).read_bytes()
    if data.startswith(b'\x1f\x8b'):
        data = gzip.decompress(data)
    return data

raw = load(sys.argv[1])
assert hashlib.sha256(raw).hexdigest() == 'f2480bd046c8242907e042063203b96ad0c1abfc1d06865469fabfc45dba27e2'
region = json.loads(load('src/malmo/region-field.gz'))
roads = json.loads(load('src/malmo.gz'))['roads']
allowed = {roads[i][0]:roads[i] for i in region['wayRows']}
graph = defaultdict(list)
from shapely import Polygon,LineString,prepare
core = Polygon(json.loads(Path('src/malmo/plan.json').read_text())['outline']).buffer(6)
prepare(core)


def es(p):
    return round((p['lon'] - 12.99891)*63000,4), round((55.60888 - p['lat'])*111320,4)
def arc(a,b):
    d = math.dist(a,b)
    return (b[0]-a[0])/d,(b[1]-a[1])/d

for row in json.loads(raw)['elements']:
    way,t = row['id'],row['tags']
    if way not in allowed or allowed[way][2] < 4.5:continue
    if t['highway'] in ('construction','proposed','motorway','motorway_link','track','steps','cycleway','footway','pedestrian','path'):continue
    if any(t.get(k) in ('no','private','customers') for k in ('motor_vehicle','access','vehicle')):continue
    points = [es(p) for p in row['geometry']]
    for a,b in zip(points,points[1:]):
        if a==b:continue
        # Avoid cutting through the western part of the authored core:
        # occupied curbside parking narrows the old route near Carl Gustafs väg.
        if a[0]<330 and core.intersects(LineString([a,b])):continue
        penalty = 1+4*(t['highway']=='service')+.3*(allowed[way][2]<6)
        if t.get('oneway')!='-1':graph[a].append((b,way,penalty))
        if t.get('oneway') not in ('yes','true','1') and t.get('junction')!='roundabout':
            graph[b].append((a,way,penalty))

def route(goal):
    # The first decision is at Friisgatan and Bergsgatan.
    start = (594.3294,1596.7407)
    heap = [(0,start,0,())]
    visited = set()
    while heap:
        cost,a,old,path = heapq.heappop(heap)
        if a==goal:return path
        if (a,old) in visited:continue
        visited.add((a,old))
        prev = arc(path[-1][0],a) if path else (.974,.24)
        for b,way,weight in graph[a]:
            if path and b==path[-1][0]:continue
            if not (-5700 < b[0] < 2200 and 650 < b[1] < 5900):continue
            angle = 1-sum(x*y for x,y in zip(prev,arc(a,b)))
            if angle>1.55:continue
            extra = 120 if old and allowed[old][1]!=allowed[way][1] else 0
            new = cost+math.dist(a,b)*weight+extra+45*angle
            heapq.heappush(heap,(new,b,way,path+((a,b,way),)))
    raise ValueError('No connected ground route')

def build(goal):
    legs = route(goal)
    assert legs and all(a[1]==b[0] for a,b in zip(legs,legs[1:]))
    points = [legs[0][0]]
    ways = []
    for a,b,way in legs:
        if not ways or ways[-1][1]!=way: ways.append([len(points)-1,way,allowed[way][1]])
        points.append(b)
    print(ways[-1][2], len(legs),'segments',round(sum(math.dist(a,b) for a,b,w in legs)),'m from first turn')
    return {'points':[[round(x*100),round(y*100)] for x,y in points], 'ways':ways}

result = {'version':1,'date':region['date'],'credit':region['credit'],'units':'Malmö east/south centimetres',
          'emporia':build((-1500.7734,5105.0016)), 'ovagen':build((-4552.5501,2400.9943))}
target = Path('src/malmo/trips.json')
out = json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n'
if '--check' in sys.argv:assert target.read_text()==out
else:target.write_text(out)
