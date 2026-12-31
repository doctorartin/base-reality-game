"""Reproduce the audited MMA pilot from a *regional* Overpass road extract.
Usage: python3 tools/malmo/region.py /path/to/roads.json [--check]
No HTTP, tiles, live players or geocoding. Shapely 2.1 / GEOS 3.13.
"""
import json,gzip,hashlib,sys,math
from pathlib import Path
from shapely import Point,Polygon,LineString,box,union_all,get_parts
from shapely.ops import substring

def checked(value,checksum):
    assert hashlib.sha256(value).hexdigest()==checksum,'Wrong regional release. Re-audit the route before changing a pin.'
    return json.loads(value)
def encode(ob):
    return json.dumps(ob,separators=(',',':'),ensure_ascii=False,allow_nan=False).encode()
def points(line):
    return [[round(x,3),round(z,3)] for x,z in line.coords]
def unpack(line):
    return [[x*.1,z*.1] for x,z in zip(line[::2],line[1::2])]
def shape(rings):
    return Polygon(unpack(rings[0]),[unpack(r) for r in rings[1:]]).buffer(0)
def xy(p):
    return (p['lon']-12.99891)*63000,(55.60888-p['lat'])*111320
def geometry(rec):
    return LineString([xy(p) for p in rec['geometry']])
def road_path(records,land):
    # Reject coincident line crossings, disconnected levels and direction restrictions.
    # This extract retains full OSM vertices but does not include OSM node ids.
    rows=[]
    for rec in records:
        tags=rec['tags']
        assert tags.get('highway') in ('unclassified','residential','tertiary')
        assert tags.get('surface')=='asphalt' and tags.get('layer','0')=='0'
        assert not any(tags.get(k) not in (None,'no') for k in ('bridge','tunnel','oneway','junction','indoor','incline','cutting','embankment'))
        assert all(tags.get(k) in (None,'yes','permissive','designated') for k in ('access','motor_vehicle','motorcar','vehicle'))
        rows.append(geometry(rec))
    joints=[]
    for a,b in zip(rows,rows[1:]):
        p,=set(a.coords)&set(b.coords)
        assert not land.intersects(Point(p))
        joints.append(Point(p))
    parts=[]
    for i,line in enumerate(rows):
        if i and i+1<len(rows):
            piece=substring(line,line.project(joints[i-1]),line.project(joints[i]))
        else:
            point=joints[i-1] if i else joints[i]
            seg,=[s for s in get_parts(line.difference(land)) if s.distance(point)<1e-5 and s.distance(land)<1e-5]
            end,=[Point(p) for p in (seg.coords[0],seg.coords[-1]) if land.distance(Point(p))<1e-5]
            u=line.project(end)
            t=line.project(point)
            deep=u+(24 if t<u else -24)
            assert 0<deep<line.length and land.buffer(-17).contains(line.interpolate(deep))
            piece=substring(line,t,u) if i else substring(line,u,t)
            approach=substring(line,u,deep)
            assert approach.length>23.9
            if i: finish=approach
            else: start=approach
        assert piece.length>1 and piece.intersection(land).length<.01
        if parts:assert math.dist(parts[-1].coords[-1],piece.coords[0])<.001
        parts.append(piece)
    path=LineString([parts[0].coords[0]]+[p for s in parts for p in list(s.coords)[1:]])
    assert path.is_simple and 100<path.length<750
    return path,parts,[start,finish]

def clip(raw,region):
    x,z,u,v=region.bounds
    def near(p):
        ring=p[0]
        return max(ring[::2])>=10*x and min(ring[::2])<=10*u and max(ring[1::2])>=10*z and min(ring[1::2])<=10*v
    return [(piece,shape(piece)) for piece in raw if near(piece)]
def prove(data,path,approaches):
    tested=union_all([path,*approaches])
    region=tested.buffer(4)
    def layer(k):return union_all([p for _,p in clip(data['ground'][k],region)])
    assert layer('asphalt').covers(tested.buffer(1.15))
    assert layer('paving').covers(tested.buffer(1.15))
    assert not any(layer(k).intersects(region) for k in ('closed','water','saltwater','rail','decks','platform','boarding'))
    assert not any(p.intersects(tested.buffer(1.25)) for _,p in clip([q[0] for q in data['houses']],region))
    # A crossing is accepted only with a continuous simulator road and a
    # later two-way check against real ground heights and native car probes.
def walk_finish(data,path,land):
    # The existing context outside a playable polygon can have plain
    # substrate all the way to the carriageway. Give *only* its uncovered
    # walkable verge the same finish as the inner city's sidewalks.
    area=path.buffer(9,quad_segs=3).difference(land)
    def layer(k):
        return union_all([g for _,g in clip(data['ground'][k],area)]).intersection(area)
    road=layer('asphalt')
    protected=union_all([layer(k) for k in ('closed','lawn','water','saltwater','setts','walk','rail','cycle',
      'boarding','platform','decks','foot','gravel')]+[g for _,g in clip([q[0] for q in data['houses']],area)])
    usable=area.intersection(layer('paving')).difference(protected).difference(road)
    setback=road.buffer(.29,quad_segs=2)
    def pack(g):
        result=[]
        for piece in get_parts(g):
            if piece.geom_type!='Polygon' or piece.area<.075:continue
            assert road.intersection(piece).area<.001 and protected.intersection(piece).area<.001
            result.append([points(r)[:-1] for r in [piece.exterior,*piece.interiors]])
        return result
    return dict(walk=pack(usable.intersection(road.buffer(4.5,quad_segs=3)).difference(setback)),
                edge=pack(usable.intersection(setback)))

def regional_cells(data,path,land,approaches,protected):
    ring=path.buffer(32,quad_segs=5)
    merged=land.union(ring)
    assert merged.geom_type=='Polygon' and len(merged.interiors)<=1
    region=box(*path.buffer(102).bounds)
    polys={id(raw):g for raw,g in clip([h[0] for h in data['houses']],region)}
    tiles={}
    for h in data['houses']:
        if id(h[0]) not in polys:continue
        g=polys[id(h[0])]
        if h[11] or h[6] in protected or h[6] in data.get('passages',{}) or str(h[6]) in data.get('passages',{}):continue
        if g.distance(path)>74:continue
        if land.disjoint(g):
            assert h[7]==0,'Review raised footprints'
            key='shell'
        elif land.covers(g) and min(a.distance(g) for a in approaches)<15:
            key='landing'
        else:
            assert not g.intersects(ring.difference(land)),'Review split boundary home'
            continue
        # Never cut a footprint at a cell edge. Large buildings participate
        # according to their whole bounds, including courtyard walls.
        cell=(key,math.floor(path.project(g.centroid)/58),0)
        tiles.setdefault(cell,[]).append((h,g))
    cells=[];packets={}
    for (mode,x,z),pieces in sorted(tiles.items()):
        bounds=union_all([g for _,g in pieces]).bounds
        ids=[h[6] for h,g in pieces]
        # OSM contour, all inner rings, ground and roof elevation. The extra
        # fields on authored approaches refer only to existing native fronts.
        buildings=[[h[6],h[0],h[7],h[3],h[4],h[2]]+
                   ([h[8],h[9],h[10],h[12],h[13:],h[5]] if mode=='landing' else []) for h,_ in pieces]
        content=encode({'schema':1,'kind':mode,'buildings':buildings})
        sha=hashlib.sha256(content).hexdigest()
        assert len(content)<24576 and len(ids)<=16
        packets[sha]=content.decode()
        cells.append(dict(kind=mode,bounds=[round(k,2) for k in bounds],ids=ids,hash=sha,bytes=len(content)))
    assert all(any(c['kind']=='landing' and box(*c['bounds']).distance(a)<11 for c in cells) for a in approaches)
    # Ship the exact combined edge in a collar around the pilot only.
    # This avoids a false 24 m play limit warning where two areas meet.
    collar=ring.buffer(54).envelope
    segments=[]
    for line in [merged.exterior,*merged.interiors]:
        for seg in get_parts(line.intersection(collar)):
            if seg.length:segments.append(points(seg))
    return cells,packets,points(ring.exterior)[:-1],segments

def main():
    root=Path('src/malmo')
    data=checked((root/'plan.json').read_bytes(),'3c315f85c43d5a887493e82bc950ba09c9a90877d9cdf2670873aed2950ff9c3')
    land=Polygon(data['outline'])
    local=(root/'neighbourhood.gz').read_bytes()
    assert hashlib.sha256(local).hexdigest()=='e6440f0b9c7c3449dd27477c6b42f1a7d283ee48650140c5aaf0d24ca56c798e'
    district=json.loads(gzip.decompress(local))
    f=Path(sys.argv[1]).read_bytes()
    source=checked(gzip.decompress(f) if f[:2]==b'\x1f\x8b' else f,'f2480bd046c8242907e042063203b96ad0c1abfc1d06865469fabfc45dba27e2')
    records={r['id']:r for r in source['elements']}
    ids=[10498348,28417490,324776808,28417492,917403344]
    chain=[records[k] for k in ids]
    route,parts,approaches=road_path(chain,land)
    prove(district,route,approaches)
    # Two buildings already belong to the custom native draw pass in
    # friis.js. Never take over a landmark. The headless check resolves
    # every generated id against collectSights for each new data release.
    protected={692976,269786}
    cells,packets,boundary,sides=regional_cells(district,route,land,approaches,protected)
    manifest=dict(schema=1,region='mma-south-1',district=district['version'],
                  attribution='© OpenStreetMap contributors · ODbL 1.0',date=source['osm3s']['timestamp_osm_base'],
                  route=points(route),approaches=[points(a) for a in approaches],
                  ways=ids,names=[r['tags']['name'] for r in chain],boundary=boundary,sides=sides,cells=cells,verge=walk_finish(district,route,land))
    from frontages import proposals
    proposals=proposals(records,district,route,parts,land,chain)
    assert len(proposals['links'])==4 and len(proposals['offers'])==10,'Street proposal coverage changed'
    print('Route',round(route.length,1),'m. Cells',len(cells),'bytes',sum(c['bytes'] for c in cells),'homes',sum(len(c['ids']) for c in cells))
    for k,data in [('route',manifest),('cells',packets),('fronts',proposals)]:
        path=root/('region-'+k+'.json')
        payload=encode(data)+b'\n'
        if '--check' in sys.argv:assert path.read_bytes()==payload
        else:path.write_bytes(payload)
if __name__=='__main__':
    sys.modules['region']=sys.modules[__name__]
    main()
