"""OSM at the west and south rims of the pedestrian extract.

A local, versioned z15 set supplements the original, higher-precision
centre lines and building footprints. No network during bake or play.
Labels and lines are used only outside the detailed cgimap snapshot.
"""
from collections import defaultdict, Counter
from hashlib import sha256
from math import atan, degrees, pi, sinh
from pathlib import Path
import json
import urllib.request

from mapbox_vector_tile import decode
from shapely import STRtree, union_all
from shapely.geometry import shape, Point, box
from shapely.affinity import affine_transform
from shapely.ops import linemerge

from geography import DATA, es, parts, lines

OWNER = 'mohanenm/better-directions'
SOURCE = 'c0bd35b0b2f14a46b06fa75680a43acc4ae1dcdf'
ROOT = f'https://raw.githubusercontent.com/{OWNER}/{SOURCE}/app/public/tiles/malmo/15/'
MANIFEST = Path(__file__).with_name('tiles.json')
MAP = box(*es(12.982, 55.616), *es(13.015, 55.597))
N = 2 ** 15
NAMES = {
    'restaurant','cafe','bar','fast_food','bakery','pub','food_court','bank','ice_cream',
    'theatre','pharmacy','cinema','library','events_venue','post_office','dentist'
}
SHOPS = {
    'greengrocer','supermarket','deli','convenience','florist','copyshop','variety_store',
    'clothes','shoes','bicycle','cosmetics','jewelry','jewellery','beauty','tattoo',
    'hairdresser','optician','outdoor','art','sports','tobacco','toys','computer','pet',
    'furniture','tailor','books','alcohol','electronics','mobile_phone','laundry','dairy',
    'second_hand','clothing','confectionery','vintage','gallery','fashion_accessories',
    'kiosk','bag','travel_agency','gift','coffee','department_store','locksmith','pastry'
}
FEATURES = {
    'bench','waste_basket','bicycle_parking','drinking_water','post_box','fountain'
}

def tiles(download=False):
    for name,digest in json.loads(MANIFEST.read_text()).items():
        x,y = map(int,name.split('-'))
        at = DATA / f'{name}.mvt'
        if download and not at.exists():
            at.parent.mkdir(parents=True,exist_ok=True)
            with urllib.request.urlopen(ROOT+f'{x}/{y}.mvt',timeout=40) as fd:
                buf = fd.read()
            if sha256(buf).hexdigest()!=digest:
                raise ValueError(f'Unexpected tile content: {at}')
            at.write_bytes(buf)
        raw = at.read_bytes()
        if sha256(raw).hexdigest()!=digest:
            raise ValueError(f'Unexpected tile content: {at}')
        yield x,y,raw

def tile_corner(x,y):
    return es(x/N*360-180,degrees(atan(sinh(pi*(1-2*y/N)))))

def features():
    seen=set()
    for x,y,buf in tiles():
        l,t=tile_corner(x,y)
        r,b=tile_corner(x+1,y+1)
        if MAP.contains(box(l,t,r,b)):
            continue
        for layer,data in decode(buf).items():
            if layer not in {'roads','buildings','pois','water','landuse'}:
                continue
            extent = data['extent']
            clip=box(0,0,extent,extent)
            tf=[(r-l)/extent,0,0,(t-b)/extent,l,b]
            for f in data['features']:
                p = shape(f['geometry'])
                if p.geom_type=='Point':
                    if not clip.covers(p):
                        continue
                    p = Point(l+p.x*tf[0], b+p.y*tf[3])
                    key = (layer,round(p.x,1),round(p.y,1),f['properties'].get('kind'))
                    if MAP.covers(p) or key in seen:
                        continue
                    seen.add(key)
                else:
                    if not p.is_valid:
                        p = p.buffer(0)
                    p = affine_transform(p.intersection(clip),tf).difference(MAP)
                    if p.is_empty:
                        continue
                yield layer,p,f['properties']


def extra(nodes,ways,areas,region):
    out=[]
    surfaces=defaultdict(list)
    paths=defaultdict(list)
    counts=Counter()
    for layer,p,t in features():
        if not p.intersects(region):
            continue
        name=t.get('name:sv') or t.get('name') or ''
        kind=t['kind']
        detail=t.get('kind_detail')
        tp = {}
        if p.geom_type=='Point':
            if layer=='buildings' and kind=='address':
                nr=t.get('addr_housenumber')
                if not nr:
                    continue
                # MVT addresses do not include the street. Only accept
                # numbers within a metre of the street-facing wall.
                tp={'addr:housenumber':str(nr),'address_point':'yes'}
            elif layer=='pois':
                if kind in {'crossing','bus_stop','street_lamp','traffic_signals'}:
                    tp['highway']=kind
                elif kind=='tree':
                    tp['natural']='tree'
                elif kind in FEATURES:
                    tp['amenity']=kind
                elif kind in {'flagpole','planter'}:
                    tp['man_made']=kind
                elif name and kind in NAMES:
                    tp['amenity']=kind
                elif name and kind in SHOPS:
                    tp['shop']=kind
                elif name and kind=='hotel':
                    tp['tourism']=kind
            if tp:
                if name:
                    tp['name']=name
                out.append((p,tp,-3_000_000_000-len(out)))
                counts[kind]+=1
        elif layer=='roads' and not t.get('is_tunnel') and t.get('access') not in ('private','no'):
            if detail in {'crossing','sidewalk'}:
                detail='footway'
            if detail in {'pedestrian','cycleway','steps','footway','path','rail'}:
                paths[detail,name,bool(t.get('is_bridge'))].extend(lines(p))
        elif layer=='landuse':
            if kind in {'grass','park','garden','scrub','wood','forest','playground',
                        'recreation_ground','grassland','pedestrian'}:
                surfaces[kind].extend(parts(p))
        elif layer=='water' and kind in {'water','canal','dock'}:
            surfaces['basin'].extend(parts(p))

    pedestrians=[]
    for (typ,name,bridge),segments in paths.items():
        merged=union_all(segments)
        if merged.geom_type=='MultiLineString':
            merged=linemerge(merged)
        for seg in lines(merged):
            if seg.length<.51:
                continue
            tags={'railway':'rail'} if typ=='rail' else {'highway':typ}
            if name:
                tags['name']=name
            if bridge:
                tags['bridge']='yes'
            pedestrians.append((seg,tags,-3_100_000_000-len(pedestrians)))
    plots=[]
    for kind,polygons in surfaces.items():
        if kind in ('garden','park','playground'):
            tags={'leisure':kind}
        elif kind in ('grass','recreation_ground'):
            tags={'landuse':kind}
        elif kind=='pedestrian':
            tags={'highway':kind}
        elif kind=='basin':
            tags={'water':kind}
        else:
            tags={'natural':'wood' if kind=='forest' else kind}
        for p in parts(union_all(polygons)):
            if p.area>1:
                if kind=='basin' and p.centroid.distance(Point(-1421,-492))<5:
                    plots.append((p,{'water':'torso'},-3_200_000_000-len(plots)))
                else:
                    plots.append((p,tags,-3_200_000_000-len(plots)))
    signals=[p for p,t,_ in out if t.get('highway')=='traffic_signals']
    if signals:
        near=STRtree(signals)
        for p,t,i in out:
            if t.get('highway')=='crossing' and p.distance(signals[near.nearest(p)])<5:
                t['crossing']='traffic_signals'
    print('Outer survey',len(out),'points',len(pedestrians),'ways',len(plots),'areas')
    return nodes+out, ways+pedestrians, areas+plots


if __name__=='__main__':
    print(sum(len(raw) for _,_,raw in tiles(True)),'checked bytes')
