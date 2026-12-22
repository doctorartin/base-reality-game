"""Rebuild the ODbL Stockholm district file, independently of the Builder Kit.
Run python3 tools/stockholm.py PATH from the project root with Shapely 2.x and
mapbox-vector-tile 2.x. PATH contains s9013.4817 through s9015.4819, the same
nine OpenFreeMap z14 tiles as the original builder map. Source snapshot
12ants/terminalvelocity 9a21a4a8ce1cef6100275443fa90c7c6f18dad03
vendor/worldcache/tiles/14/{x}/{y}.pbf. Only vector facts are used.
© OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright
The IDs below are snapshot ordinals. Keep the tile order for reproducible art.
"""
import gzip, json, math, sys
from collections import defaultdict
from pathlib import Path
import mapbox_vector_tile
from shapely import box, Point, get_parts, union_all, Polygon, STRtree, set_precision
from shapely.geometry import shape
from shapely.geometry.polygon import orient
from shapely.affinity import translate, scale, rotate

def tile(i,j):
    return ((i*360/16384-180-18.07)*56800,
            (59.33-math.degrees(math.atan(math.sinh(math.pi*(1-j/8192)))))*111320)

def extract(directory):
    data=defaultdict(list)
    for i in range(9013,9016):
        for j in range(4817,4820):
            a,b=tile(i,j)
            c,e=tile(i+1,j+1)
            clip=box(a,b,c,e)
            raw=(directory/f's{i}.{j}').read_bytes()
            layers=mapbox_vector_tile.decode(raw,default_options={'y_coord_down':True})
            for k in ('building','water','transportation_name','transportation','landcover','poi'):
                for feature in layers.get(k,{}).get('features',[]):
                    g=translate(scale(shape(feature['geometry']),(c-a)/4096,(e-b)/4096,origin=(0,0)),a,b)
                    for part in get_parts(g):
                        if not part.is_empty and clip.contains(part.representative_point()):
                            data[k].append((feature['properties'],rotate(translate(part,274,286),25.8,origin=(0,0))))
    return data

origin=Point(0,0)
# Use the continuous source area, including islands and the part of
# Södermalm immediately opposite the Old Town. Leave a margin of scenery
# beyond play to hide the tile cut. Local axes follow the plaza.
a,b=tile(9013,4817)
u,v=tile(9016,4820)
frame=rotate(translate(box(a,b,u,v),274,286),25.8,origin=(0,0)).buffer(-12)
plattan=box(-121,-17,-39,29)
# Quarter metres keep detail near the square. Use integer deltas to improve
# transport compression. The client decodes once at the first Stockholm jump.
def xy(p):
    return round(p[0]*4),round(p[1]*4)
def points(line,close=False):
    x=z=0
    out=[]
    for a,b in list(line.coords)[:-1 if close else None]:
        u,v=xy((a,b))
        if x!=u or z!=v or not out:out.extend((u-x,v-z))
        x,z=u,v
    return out
def rings(p):
    p=orient(p,sign=1)
    return [points(p.exterior,True)]+[points(r,True) for r in p.interiors if Polygon(r).area>9]
def parts(g,minimum=8,tol=.5):
    for p in get_parts(set_precision(g.simplify(tol),.25)):
        if p.geom_type=='Polygon' and p.area>minimum:yield p

# Map named OSM façade colours to weathered render swatches. Keep hex
# values verbatim. These are tint multipliers over a mineral base.
paint=dict(yellow='#f7cb79',red='#bb5841',white='#fffcf5',lightyellow='#f9e3a9',
           beige='#efe3ce',firebrick='#b3533c',gray='#b3b0a9',grey='#b3b0a9',
           saddlebrown='#a0684c',brown='#ad6a4b',orange='#dc8f48',lightsalmon='#efa983',
           salmon='#ea9e7b',wheat='#f5daa9',lightgray='#cccdc7',peachpuff='#ffdaba')

def compile_map(d):
    assert d['building'][4257][1].contains(Point(-52,48)), 'Wrong tile release'
    buildings=[]; streets=[]; tracks=[]; bridges=[]; shops=[]; signs=[]
    water=union_all([g.buffer(0) for p,g in d['water'] if g.area>20 and g.intersects(frame) and g.distance(origin)>30]).intersection(frame)
    # Large supports and tunnels below the street grid are not buildings.
    custom={4257,3640,3887,3534,4306,4301,4252,4345,3635,3636,3637,3638,1633,1631,1632}
    features=[]
    for i,(p,g) in enumerate(d['building']):
        if g.geom_type!='Polygon' or not frame.intersects(g) or g.area<14:continue
        dist=g.distance(origin)
        h=p['render_height'];lo=p.get('render_min_height',0)
        if i not in custom and (lo>=h or (g.area<64 and h<10 and dist>320)):continue
        color=p.get('colour','').lower()
        features.append((i,g.buffer(0),h,lo,paint.get(color,color)))
    index=STRtree([g for i,g,*_ in features])
    for i,g,h,lo,color in features:
        # Keep the tallest part of overlapping building volumes and entrances
        # under overhangs. Discard slivers caused by overlapping tile buffers.
        clipped=g
        if i not in custom:
            cover=[]
            for j in index.query(g,predicate='intersects'):
                k,u,H,L,_=features[j]
                if k!=i and (k in custom or (H,-k)>(h,-i)) and L<=lo and u.intersection(g).area>1:
                    cover.append(u)
            if cover:clipped=g.difference(union_all(cover))
        for q in parts(clipped,10 if g.distance(origin)<350 else 28,.45 if g.distance(origin)<300 else 1.1):
            buildings.append([i,h,lo,color if color.startswith('#') else '',*rings(q)])
    widths={'minor':(6.6,4.35),'tertiary':(9.4,6.6),'secondary':(10,7.7),
            'primary':(12,7.9),'trunk':(13,9.3),'busway':(6.6,3.8),'service':(4.1,3.7)}
    roads=[]; rails=[];paths=[]
    for p,g in d['transportation']:
        kind=p.get('class')
        if p.get('indoor') or p.get('brunnel')=='tunnel' or p.get('level',0)<0 or not g.intersects(frame):continue
        if kind=='bridge' and g.geom_type=='Polygon':
            bridges.append(g.buffer(0))
            continue
        if g.geom_type!='LineString':continue
        for line in get_parts(g.intersection(frame)):
            if line.length<.6:continue
            bridge=p.get('brunnel')=='bridge'
            if kind in widths:
                one=int(bool(p.get('oneway')))
                w=widths[kind][one]
                if kind=='service' and (line.length<15 or line.distance(origin)>800):continue
                if kind=='minor' and line.distance(Point(75,6))<5 and line.distance(Point(60,47))<12:continue
                roads.append(line.buffer(w/2,quad_segs=3))
                if line.length>9:streets.append([int(w*10),one,*points(line.simplify(.55))])
                if bridge or line.intersects(water):bridges.append(line.buffer(w/2+1.6,quad_segs=2))
            if kind=='rail' or (kind=='transit' and p.get('subclass')=='tram'):
                tram=int(kind=='transit')
                tracks.append([tram,*points(line.simplify(.3))])
                if not tram:rails.append(line.buffer(1.62,quad_segs=2))
                if bridge or line.intersects(water):bridges.append(line.buffer(2.5,quad_segs=2))
            if kind in ('path','pier') and (bridge or kind=='pier') and line.distance(water)<3:
                bridges.append(line.buffer(1.95,quad_segs=2))
            if kind=='path' and p.get('subclass') in ['cycleway','footway','path','pedestrian'] and line.length>10:
                paths.append(line)
    water=set_precision(water.difference(union_all(bridges).buffer(.2)).simplify(.42),.25)
    road=union_all(roads).buffer(.45,quad_segs=1).buffer(-.45,quad_segs=1).difference(plattan)
    lawn=union_all([g.buffer(0) for p,g in d['landcover'] if p.get('class') in ('grass','wood') and g.area>44 and g.intersects(frame)]).intersection(frame)
    pathindex=STRtree(paths)
    if paths:lawn=lawn.difference(union_all([paths[n].buffer(1.25,quad_segs=1) for n in pathindex.query(lawn,predicate='intersects')]))
    gardens=lawn.difference(road).difference(water)
    for p,g in d['poi']:
        name=p.get('name','')
        kind=p.get('class')
        if not (1<len(name)<30 and g.distance(origin)<640):continue
        if kind in ('shop','restaurant','cafe','clothing_store','grocery','fast_food','bakery','pharmacy','lodging','bar','department_store','book_store'):
            if g.geom_type=='Point' and not p.get('indoor') and p.get('level',0)==0:shops.append([*xy(g.coords[0]),name])
    for p,g in d['transportation_name']:
        n=p.get('name')
        if not n or p.get('brunnel')=='tunnel' or not frame.intersects(g) or g.length<38 or g.geom_type!='LineString': continue
        if p.get('class') in ('minor','primary','secondary','tertiary','trunk','path','busway') and n not in ('Gallerian','Sergelgången','Klaratunneln'):
            signs.append([n,*points(g.simplify(1.25))])
    # Keep coast and road edges whole for kerbs. Triangulate pavement in
    # large, aligned cells to keep water holes and island topology intact.
    pavement=frame.difference(water)
    ground=[]
    centre=box(-180,-72,40,120)
    assert not water.intersects(centre)
    for x in range(-2700,2700,450):
        for z in range(-2250,3600,450):
            square=box(x,z,x+450,z+450)
            # The exact plaza opening is authored with the central mesh.
            for g in parts(square.difference(centre).intersection(pavement),.15,0):
                ground.append(rings(g))
    def pack(g,minimum,tol):
        return [rings(q) for q in parts(g,minimum,tol)]
    return dict(buildings=buildings,water=pack(water,.15,0),gardens=pack(gardens,18,.75),ground=ground,
                roads=pack(road,6,.45),gravel=pack(union_all(rails).difference(road),20,.8),
                lines=streets,rails=tracks,shops=shops,streets=signs)
if __name__=='__main__':
    data=compile_map(extract(Path(sys.argv[1])))
    def encode(v):return gzip.compress(json.dumps(v,ensure_ascii=False,separators=(',',':')).encode(),mtime=0)
    print({k:(len(v),len(encode(v))) for k,v in data.items()})
    target=Path('src/stockholm/district.gz')
    target.write_bytes(encode(data))
    print(target,target.stat().st_size)
