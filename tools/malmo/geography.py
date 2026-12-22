"""Source geometry for the Malmö scene. Coordinates in local east/south metres.

Derived from OpenStreetMap, ODbL 1.0. See MALMO.md for pinned snapshots.
This is also the alignment used by the existing Malmö Builder Kit parcels.
No individual contributor metadata gets into the game.
"""
import json
import math
import os
from collections import Counter, defaultdict
from pathlib import Path
from xml.etree import ElementTree

from shapely import STRtree
from shapely.affinity import affine_transform
from shapely.geometry import LineString, Point, Polygon, box, shape
from shapely.ops import polygonize, unary_union

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'src' / 'malmo'
DATA = Path(os.environ.get('MMA_DATA', '.'))

def read(file):
    return json.loads((DATA / file).read_bytes())

def es(lon, lat):
    return round((float(lon) - 12.99891) * 63000, 3), round((55.60888 - float(lat)) * 111320, 3)

def ll(e, s):
    return [round(12.99891 + e / 63000, 7), round(55.60888 - s / 111320, 7)]

def game(e, s):
    return [round(.275 * e + .961 * s - 15, 3), round(-.961 * e + .275 * s + 25, 3)]

def north(x, z):
    a, b = x + 15, z - 25
    k = .275**2 + .961**2
    return ((.275 * a - .961 * b) / k, (.961 * a + .275 * b) / k)

def proj(p):
    return affine_transform(p, [63000, 0, 0, -111320, -12.99891 * 63000, 55.60888 * 111320])

def parts(a):
    return [p for p in getattr(a, 'geoms', [a]) if p.geom_type == 'Polygon' and not p.is_empty]

def lines(a):
    return [p for p in getattr(a, 'geoms', [a]) if p.geom_type == 'LineString' and not p.is_empty]

def pts(p, n=1):
    return [[round(x, n), round(y, n)] for x, y in p.coords]

def ring(p, n=1):
    return pts(p.exterior, n)[:-1]

def data():
    extent = box(-2250, -1310, 1190, 2130)
    land = proj(shape(read('land.json')['features'][0]['geometry'])).buffer(0).intersection(extent)
    foot = []
    for a in read('foot.json')['features']:
        b = shape(a['geometry'])
        x, y = b.centroid.coords[0]
        if not (12.961 < x < 13.019 and 55.589 < y < 55.622):
            continue
        for p in parts(proj(b).buffer(0)):
            if p.area > 3 and p.intersects(extent):
                foot.append((p, a['properties']))
    roads = []
    for a in read('roads.json')['elements']:
        if not a.get('geometry'):
            continue
        c = LineString([es(f['lon'], f['lat']) for f in a['geometry']])
        if c.length > 0 and c.intersects(extent):
            roads.append((c, a['tags'], a['id']))
    return land, foot, roads

def osm():
    doc = ElementTree.parse(DATA / 'city.osm').getroot()
    nodes, features, ways, areas = {}, [], {}, []
    def tags(f):
        return {t.get('k'): t.get('v') for t in f.iter('tag')}
    for node in doc.iter('node'):
        key = int(node.get('id'))
        at = es(node.get('lon'), node.get('lat'))
        nodes[key] = at
        if meta := tags(node):
            features.append((Point(at), meta, key))

    for f in doc.iter('way'):
        ls = [nodes.get(int(n.get('ref'))) for n in f.iter('nd')]
        key = int(f.get('id'))
        if None in ls or len(ls) < 2:
            continue
        p = LineString(ls)
        meta = tags(f)
        ways[key] = (p, meta)
        if p.is_ring:
            for a in parts(Polygon(p).buffer(0)):
                areas.append((a, meta, key))

    for f in doc.iter('relation'):
        meta = tags(f)
        if meta.get('type') != 'multipolygon':
            continue
        edges = defaultdict(list)
        for t in f.iter('member'):
            ref = int(t.get('ref'))
            if t.get('type') == 'way' and ref in ways:
                edges[t.get('role')].append(ways[ref][0])
        holes = unary_union(list(polygonize(edges['inner'])))
        for shell in polygonize(edges['outer'] + edges['']):
            for a in parts(shell.buffer(0).difference(holes)):
                areas.append((a, meta, -int(f.get('id'))))
    return features, [(p, t, i) for i, (p, t) in ways.items()], areas
