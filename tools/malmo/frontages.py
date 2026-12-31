"""Generate verified street envelopes for the connected region.
Use only street links on the audited drive graph. A neighbouring outline,
cut footprint or missing opposite frontage is a rejection, never a parcel.
"""
from shapely import Point,LineString,Polygon,union_all
from shapely.ops import substring
from region import clip,points,geometry

def street_links(records,path):
    # Real junctions share way vertices on the current level. A bend or
    # a driveway on its own must not split an otherwise complete street.
    touches={}
    nodes={tuple(p):path.project(Point(p)) for p in list(path.coords)[1:-1]}
    for r in records:
        tags=r['tags']
        if tags.get('highway') not in ('residential','unclassified','tertiary','secondary','primary','living_street'):continue
        if tags.get('bridge') or tags.get('tunnel') or tags.get('layer','0')!='0':continue
        if tags.get('access') in ('no','private'):continue
        g=geometry(r)
        for i,p in enumerate(g.coords):
            if p not in nodes:continue
            u=touches.setdefault(p,set())
            if i:u.add(g.coords[i-1])
            if i+1<len(g.coords):u.add(g.coords[i+1])
    qualifying=sorted(nodes[k] for k,n in touches.items() if len(n)>=3)
    return [substring(path,a,b) for a,b in zip(qualifying,qualifying[1:]) if b-a>26]
def fronts(line,width,buildings):
    """First wall along a cross-street ray, then include its whole structure."""
    strip=line.buffer(width/2+2,cap_style='flat')
    chosen=set()
    pairs=[]
    for side in (-1,1):
        hits=set();covered=0;count=int(line.length//2)
        for i in range(count):
            u=(i+.5)*line.length/count;p=line.interpolate(u)
            a=line.interpolate(max(0,u-1));b=line.interpolate(min(line.length,u+1))
            gain=side*(width/2+16)/a.distance(b)
            ray=LineString([p,(p.x+(b.y-a.y)*gain,p.y-(b.x-a.x)*gain)])
            contact=[(p.distance(poly.intersection(ray)),k) for k,poly in buildings.items() if poly.intersects(ray)]
            if contact:
                _,key=min(contact)
                hits.add(key)
                covered+=1
        if not hits or covered<count*.45:raise ValueError('Insufficient opposite frontage')
        chosen.update(hits)
        pairs.append(sorted(hits))
    if set(pairs[0])&set(pairs[1]):raise ValueError('Segment enters a footprint')
    return chosen,pairs,strip
def envelope(strip,chosen,buildings,land):
    # Include connected wings even with slight overlaps in the older
    # survey. Grow across shallow recesses while retaining roads between
    # blocks. A large court stays inside the same complete footprint.
    chosen=set(chosen)
    for _ in range(20):
        combined=union_all([strip,*[buildings[k] for k in chosen]])
        more={k for k,p in buildings.items() if k not in chosen and combined.distance(p)<.72}
        if more:chosen.update(more);continue
        rounded=combined.buffer(7.5,join_style='mitre',mitre_limit=1.35).buffer(-7.09,join_style='mitre',mitre_limit=1.35)
        if rounded.geom_type!='Polygon':raise ValueError('Disconnected rear boundaries')
        # Some large adjoining courtyards are surveyed as separate wings.
        outer=Polygon(rounded.exterior).simplify(.18,preserve_topology=True)
        more={k for k,p in buildings.items() if k not in chosen and outer.distance(p)<.2}
        if more:chosen.update(more);continue
        if not outer.is_valid or not outer.buffer(-.11).covers(combined) or outer.buffer(-1.5).geom_type!='Polygon':
            raise ValueError('Narrow link or cut frontage')
        if outer.distance(land)<1.9:raise ValueError('Overlaps an existing authored street')
        if outer.area>75000 or len(outer.exterior.coords)>240 or len(chosen)>42:raise ValueError('Too large for one street selection')
        return dict(ring=points(outer.exterior)[:-1],houses=sorted(chosen))
    raise ValueError('Cannot isolate a group of whole buildings')
def proposals(records,data,path,parts,land,chain):
    links=street_links(records.values(),path)
    lookup={id(h[0]):h[6] for h in data['houses']}
    buildings={lookup[id(raw)]:p for raw,p in clip([q[0] for q in data['houses']],path.buffer(295))}
    items=[]
    for i,line in enumerate(links):
        mid=line.interpolate(.5,normalized=True)
        rec=min(chain,key=lambda r:geometry(r).distance(mid))
        name=rec['tags']['name']
        options=[(p[1],LineString(list(zip([v/10 for v in p[0][::2]],[v/10 for v in p[0][1::2]])))) for p in data['ways'] if p[3]==name]
        width,near=min(options,key=lambda row:row[1].distance(mid))
        if near.distance(mid)>.45:raise ValueError('Different generation of the road')
        local={k:v for k,v in buildings.items() if v.distance(line)<22}
        chosen,pairs,strip=fronts(line,width,local)
        items.append(dict(name=name,link=points(line),width=width,sides=pairs,chosen=chosen,strip=strip))
    offers=[]
    for n in range(1,len(items)+1):
        for i in range(len(items)-n+1):
            sector=items[i:i+n]
            try:
                obs=envelope(union_all([s['strip'] for s in sector]),set.union(*[s['chosen'] for s in sector]),buildings,land)
            except ValueError as e:
                print('Declined',i,n,e)
                continue
            offers.append(dict(start=i,count=n,**obs))
    # Keep both fronts and inner cuts at the source's native resolution.
    # Do not let a simplified city overview replace a surveyed courtyard.
    ids=set(i for row in offers for i in row['houses'])
    roofs={}
    for k in sorted(ids):
        p=buildings[k]
        if p.geom_type!='Polygon' or not p.is_valid: raise ValueError('Compound or invalid building')
        roofs[k]=[points(q)[:-1] for q in [p.exterior,*p.interiors]]
    return dict(links=[{k:v for k,v in row.items() if k not in ('strip','chosen')} for row in items],offers=offers,roofs=roofs)
