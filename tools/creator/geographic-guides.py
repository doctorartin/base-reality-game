"""Compile reusable OSM cut guides, never owner or package geometry.

Run at the repo root with Shapely 2.2 and NumPy. The versioned map extracts
are already in the game. A domain replaces an *integral* rectangle of the
world lattice. Only the local, feature-informed divisions are stored. No
city outline, reservation, published boundary, unit, expansion or gameplay
permission is baked in. Those are resolved by the common on-demand JS code.
"""
from pathlib import Path
import math, json, gzip, hashlib, sys
from collections import Counter, defaultdict
import numpy as np
from shapely import (prepare, Polygon, Point, LineString, STRtree, union_all, box, get_parts,
                     polygonize, intersection, set_precision, coverage_is_valid,
                     coverage_simplify, coverage_invalid_edges)
from shapely.affinity import affine_transform

def load(rel):
    return json.loads(gzip.decompress(Path('src', rel+'.gz').read_bytes()))

def mma(p):
    x,z = p
    k = .275**2 + .961**2
    return (12.99891+(.275*(x+15)-.961*(z-25))/k/63000,
            55.60888-(.961*(x+15)+.275*(z-25))/k/111320)

def inputs():
    data = load('malmo')
    yield ('malmo', 'Malmö', (12.900,55.551,13.049,55.624),
           [[mma(p) for p in r] for r in data['buildings']],
           [(n,[mma(p) for p in r]) for _,n,w,r in data['roads']],
           [[mma(p) for p in r] for r in data['land']], [])
    for k,data in load('city-maps').items():
        _,name,_,lon,lat = data['row']
        mx = data['mx']
        def convert(path):
            return [(lon+x/mx,lat-z/111320) for x,z in path]
        yield (k,name,(lon-420/mx,lat-.0036,lon+420/mx,lat+.0036),
               [convert(r) for r in data['lots']],
               [(n,convert(r)) for n,r in data['roads']],[],[])
    # The same public survey as helsinkiReference, in signed decimetres.
    hel = Path('src/creator/helsinki.js').read_text().split('export const survey=')[1]
    lon,lat = 24.945,60.17
    roofs,roads,leisure = [],[],[]
    for _,g,name,kind,coords,_ in json.loads(hel):
        path = [(lon+x/1113200/math.cos(math.radians(lat)),lat-z/1113200)
                for x,z in zip(coords[::2],coords[1::2])]
        if g=='b': roofs.append(path)
        elif g=='r': roads.append((name,path))
        elif kind!='water': leisure.append((name,path))
    yield 'HEL','Helsinki',(24.938,60.1665,24.952,60.1735),roofs,roads,[],leisure
    c = load('creator/registry')['cities']['stockholm']
    data = load('stockholm')
    o,u,v = c['geo']
    def convert(path):
        return [(o[0]+x*(u[0]-o[0])+z*(v[0]-o[0]),o[1]+x*(u[1]-o[1])+z*(v[1]-o[1])) for x,z in path]
    yield ('STO','Stockholm',(18.05,59.321,18.085,59.342),
           [convert(r) for r in data['lots']],
           [(row[0] if isinstance(row[0],str) else '',convert(row[-1])) for row in data['roads']],[],[])

def cuts(rect, roofs, ways):
    """Balanced cuts aligned with street and frontage axes. Charge for
    crossing a surveyed house or isolating a short, acute corner. Retain
    cut coordinates on both sides. A later planar subdivision resolves
    unavoidable whole-roof transfers and incorporates small remainders."""
    lines = [rect.exterior]
    rooftree,roadtree = STRtree(roofs), STRtree(ways)
    wall = np.array([g.bounds for g in roofs], dtype='float64').reshape(-1,4)
    centres = (wall[:,0:2]+wall[:,2:4])/2
    radii = (wall[:,2:4]-wall[:,0:2])/2
    road = np.array([list(r.coords) for r in ways], dtype='float64').reshape(-1,2,2)
    if len(road):
        vec = road[:,1]-road[:,0]
        length = np.linalg.norm(vec,axis=1)
        theta = np.arctan2(vec[:,1],vec[:,0])
        bearing = np.exp(4j*theta)*np.minimum(45,length)
    def cut(poly, depth):
        left,bot,right,top = poly.bounds
        w,h = right-left,top-bot
        if poly.area < 5800: return
        lots = rooftree.query(poly)
        streets = roadtree.query(poly)
        limit = 21200 if len(lots)<4 else (16600 if len(lots)<16 else 11300)
        if poly.area < limit and max(w,h)<235 and len(lots)<36: return
        pts = np.array(poly.exterior.coords)[:-1]
        center = np.array([poly.centroid.x,poly.centroid.y])
        axis = np.angle(np.sum(bearing[streets]))/4 if len(streets) else 0
        # Coarse cuts turn only when a consistent bearing actually exists.
        if max(w,h)>1800: axis = 0
        options = [axis,0]
        if max(w,h)<640 and len(streets):
            dominant = streets[np.argmax(length[streets])]
            options.append(theta[dominant])
        best = math.inf
        for direction in sorted(set(round(float(v),5) for v in options)):
            for a in [direction,direction+math.pi/2]:
                n = np.array([math.cos(a),math.sin(a)])
                proj = pts@n
                span = np.ptp(proj)
                if span < max(w,h)*.6: continue
                middle = center@n
                candidates = middle+span*np.linspace(-.19,.19,13)
                penalty = np.abs(candidates-middle)/span*2.7
                penalty += (max(w,h)/span)**2 + (0 if direction==round(axis,5) else .28)
                if len(lots):
                    d = centres[lots]@n
                    radii1 = radii[lots]@np.abs(n)
                    hits = np.maximum(0,(radii1[:,None]+.75)-np.abs(d[:,None]-candidates))
                    penalty += np.minimum(1,hits*.4).sum(axis=0)*1.8
                if len(streets) and span<680:
                    seg = road[streets]@n
                    # Prefer a real verge (include the full carriageway).
                    parallel = np.abs(seg[:,0]-seg[:,1])<np.maximum(2,length[streets]*.18)
                    if parallel.any():
                        dist = np.abs(seg.mean(axis=1)[parallel,None]-candidates)
                        penalty -= np.minimum(1, (np.maximum(0,1-np.abs(dist-5.8)/6)
                            *np.minimum(1,length[streets][parallel,None]/42)).sum(axis=0))*.59
                idx = int(np.argmin(penalty))
                value = penalty[idx]
                if value<best:
                    best,normal,offset = value,n,candidates[idx]
        if not math.isfinite(best) or depth>24: return
        # Clip both convex children using the same two intersection points.
        crossing = []
        children = [[],[]]
        signed = pts@normal-offset
        for j,p in enumerate(pts):
            q = pts[j-1]
            if (signed[j]>=0)!=(signed[j-1]>=0):
                meet = p+(q-p)*(signed[j]/(signed[j]-signed[j-1]))
                crossing.append(meet)
                for c in children: c.append(meet)
            children[int(signed[j]>=0)].append(p)
        if len(crossing)!=2: return
        halves = [Polygon(r) for r in children]
        if min(g.area for g in halves)<1150: return
        lines.append(LineString(crossing))
        for g in halves: cut(g,depth+1)
    cut(rect,0)
    return lines

def noded(lines):
    return union_all(lines,grid_size=.01)

def polygons(linework):
    return list(get_parts(polygonize(get_parts(linework))))

def consolidate(parts):
    # Every square centimetre has a neighbour or stays in the only region.
    # An edge contact, never a shared corner, is required to transfer land.
    for _ in range(12):
        tiny = [i for i,g in enumerate(parts) if g.area<1970 or g.area/g.length<7.6]
        if not tiny:break
        tree = STRtree(parts)
        used = set()
        for i in sorted(tiny,key=lambda i:(parts[i].area,i)):
            if i in used:continue
            g = parts[i]
            options = []
            for j in sorted(tree.query(g)):
                if j==i or j in used:continue
                q = parts[j]
                length = g.boundary.intersection(q.boundary).length
                if length<.1:continue
                combo = g.union(q,grid_size=.01)
                if combo.geom_type!='Polygon' or combo.interiors:continue
                cost = combo.length**2/combo.area-2*length/max(1,math.sqrt(g.area))
                options.append((cost,j,combo))
            if options:
                _,j,parts[j] = min(options)
                parts[i] = None
                used.update([i,j])
        if not used: break
        parts = [g for g in parts if g is not None]
    return parts

def surfaces(point):
    areas = defaultdict(list)
    names = defaultdict(dict)
    paths = []
    for t in load('creator/geographic-features')['tiles']:
        l,b,r,u=t['bounds']
        tile=box(*point((l,b)),*point((r,u)))
        for typ,rings in t['areas']:
            rings=[list(map(point,r)) for r in rings]
            shape=Polygon(rings[0],rings[1:]).buffer(0).intersection(tile)
            if shape.area>0:areas[typ].append(shape)
        for typ,name,ll in t['names']:
            names[typ][name]=Point(point(ll))
        for path in t['paths']:
            for line in get_parts(LineString(list(map(point,path))).intersection(tile)):
                if line.geom_type=='LineString' and line.length>2:paths.append(line)
    lands = []
    for typ,shapes in sorted(areas.items()):
        # Eliminate buffered MVT duplicates along the true tile seam.
        for q in get_parts(noded(shapes)):
            if q.geom_type!='Polygon' or q.area<130:continue
            label=''
            candidates=[(pt.distance(q.centroid),n) for n,pt in names[typ].items() if q.covers(pt)]
            if candidates:label=min(candidates)[1]
            lands.append((typ,label,q))
    return lands,paths

def divide_terrain(net,lands):
    """Split at real shores and field boundaries. Erase cuts through a
    manageable, intact pitch. A surrounding pocket cannot become a hole."""
    for kind,name,q in sorted(lands,key=lambda a:-a[2].area):
        if q.area<1900 or kind=='forest':continue
        contour=Polygon(q.exterior).simplify(.68)
        # Never cut on a contained ring if it would make a holed exterior.
        if not contour.exterior.intersects(net):continue
        if q.area<22400 and kind in ('sports','park','water'):
            net=net.difference(contour,grid_size=.01)
        net=noded([net,contour.exterior])
    return net

def polygon_guide(rect, roofs, ways, lands=()):
    lines = cuts(rect,roofs,ways)
    net = divide_terrain(noded(lines),lands)
    # A small buffer allows the kit to retain complete wall loops. Very
    # large features may legitimately span several manageable subdivisions.
    prepare(net)
    crossed = [q for q in roofs if 12<q.area<25000 and net.intersects(q)]
    if crossed:
        paint = union_all([q.buffer(.92,quad_segs=1,join_style='mitre') for q in crossed],grid_size=.01)
        walls = [p.simplify(.35,preserve_topology=True) for p in get_parts(paint)
                 if p.area<=27000 and max(np.ptp(p.bounds[::2]),np.ptp(p.bounds[1::2]))<274
                 and rect.contains(p) and p.geom_type=='Polygon']
        # Polygonize once, assign faces on both sides by the same topology,
        # then dissolve an internal cut across each protected footprint.
        if walls:
            faces = polygons(net)
            tree = STRtree(faces)
            output = defaultdict(list)
            guards = STRtree(walls)
            pick = []
            for mask in walls:
                take = [(intersection(mask,faces[i],grid_size=.01).area,int(i)) for i in tree.query(mask)]
                pick.append(max(take)[1])
            net = noded([net]+[w.exterior for w in walls])
            for atom in polygons(net):
                inside = atom.representative_point()
                protected = guards.query(inside,predicate='within')
                if len(protected): idx=pick[min(protected)]
                else:
                    possible = tree.query(inside,predicate='within')
                    idx = min(possible) if len(possible) else tree.nearest(inside)
                output[idx].append(atom)
            parts = []
            for idx in sorted(output):
                for part in get_parts(noded(output[idx])):
                    if part.geom_type!='Polygon':continue
                    if part.interiors:
                        # Keep a pocket connected to an adjacent unit.
                        parts.extend(output[idx])
                        break
                    parts.append(part)
        else: parts=polygons(net)
    else:parts=polygons(net)
    return consolidate(parts)

def compile_area(key,name,extent,raw,lane,land,parks):
    west,south,east,north = extent
    assert math.floor(south)==math.floor(north)
    count = round(1000*math.cos(math.radians(math.floor(south)+.5)))
    boxid = [math.floor(west*count), math.floor(south*1000), math.ceil(east*count), math.ceil(north*1000)]
    left,bot,right,top = boxid
    sx,sy = 111.32*count,111320
    xmin,ymin = left/count,bot/1000
    def point(p):return ((p[0]-xmin)*sx,(p[1]-ymin)*sy)
    def toLL(x,y):
        return [round(1e8*(xmin+x/sx))-round(1e8*xmin),round(y*1e8/sy)]
    frame = box(0,0,(right-left)*111.32,(top-bot)*111.32)
    def polygon(path):
        if len(path)<3:return None
        q = Polygon(list(map(point,path)))
        if not q.is_valid:q=q.buffer(0)
        if q.is_empty or q.geom_type!='Polygon' or not frame.intersects(q):return None
        return q
    roofs = [q for path in raw if (q:=polygon(path)) is not None and q.area>4]
    park = [(n,q) for n,r in parks if (q:=polygon(r)) is not None]
    roads,labels=[],[]
    for n,r in lane:
        if len(r)<2:continue
        line = LineString(list(map(point,r)))
        if not frame.intersects(line):continue
        roads.append(line)
        labels.append(n)
    segs = [LineString([a,b]) for r in roads for a,b in zip(r.coords,list(r.coords)[1:]) if math.dist(a,b)>2]
    wet = union_all([q for p in land if (q:=polygon(p)) is not None])
    print(key,len(roofs),'buildings',len(roads),'roads',boxid,flush=True)
    lands,paths=surfaces(point) if key=='malmo' else ([],[])
    # Real walking paths guide cuts inside large parks. A line crossing a
    # river is not evidence that a pedestrian or vehicle can cross there.
    guides=segs+[LineString([p,q]) for path in paths for p,q in zip(path.coords,list(path.coords)[1:]) if math.dist(p,q)>3]
    parts = polygon_guide(frame,roofs+[q for n,q in park],guides,lands)
    domain=STRtree([area for _,_,area in lands])
    path_index=STRtree(paths)
    for part in parts: assert part.is_valid and not part.interiors
    assert abs(noded(parts).area-frame.area)<.01,(key,frame.area,noded(parts).area)
    # Simplification applies solely to unpublished guide lines, jointly.
    # It never sees a playable outline or a reservation.
    net = noded([g.exterior for g in parts])
    parts = polygons(net)
    assert coverage_is_valid(parts),key
    parts = list(coverage_simplify(parts,.38,simplify_boundary=False))
    assert coverage_is_valid(parts)
    roof_index = STRtree(roofs)
    lane_index = STRtree(roads)
    def label(g,road):
        votes=Counter()
        for j in road:
            if labels[j]:votes[labels[j]]+=g.intersection(roads[j]).length
        return max(sorted(votes),key=votes.get) if votes else ''
    result,types=[],Counter()
    for g in sorted(parts,key=lambda p:(p.centroid.x,p.centroid.y)):
        road = sorted(lane_index.query(g,predicate='intersects'))
        houses = [i for i in roof_index.query(g,predicate='intersects') if g.contains(roofs[i].centroid)]
        length = sum(roads[j].intersection(g).length for j in road)
        corners = sum(max(0,len(roofs[i].exterior.coords)-5) for i in houses)
        kind = 'street' if length>6 or houses else 'land'
        title = label(g,road)
        if not wet.is_empty:
            share = intersection(wet,g).area/g.area
            if share<.03: kind='water'
            elif share<.97:kind='shore'
        for n,q in park:
            if q.contains(g.representative_point()):
                kind,title='park',n
        for idx in sorted(domain.query(g),key=lambda j:(lands[j][0] in ('sports','water','river'),-lands[j][2].area)):
            cat,n,q=lands[idx]
            share=g.intersection(q).area/g.area
            if share>.48:
                kind,title=cat,n
            elif .034<share<=.48 and cat in ('water','river'):
                kind,title='shore',title or n
        if paths:
            length+=sum(paths[j].intersection(g).length for j in path_index.query(g))
        types[kind]+=1
        coords = [c for x,y in list(g.exterior.coords)[:-1] for c in toLL(x,y)]
        result.append([coords,kind,title,len(houses),int(round(length)),corners])
    print('guides',len(result),types,'min/max',round(min(g.area for g in parts)),round(max(g.area for g in parts)),flush=True)
    return [key,name,boxid,result]

def cartography():
    # Keep the licensed land-cover and walking paths alongside the guide.
    # These are map/kit context, never a claim or a playable collision mesh.
    def metric(p): return ((p[0]-13)*63000,(55.6-p[1])*111320)
    def coords(ring):
        return [[round(13+x/63000,8),round(55.6-y/111320,8)] for x,y in ring.coords]
    areas,paths=surfaces(metric)
    return dict(land=[[kind,[coords(r)[:-1] for r in (q.exterior,*q.interiors)]] for kind,name,q in areas],
                paths=[coords(p) for p in paths],sources=[t['source'] for t in load('creator/geographic-features')['tiles']])

if __name__=='__main__':
    regions = [compile_area(*args) for args in inputs() if len(sys.argv)==1 or args[0] in sys.argv]
    pack = dict(version='ug1',credit='OpenFreeMap · © OpenMapTiles (CC BY 4.0) · © OpenStreetMap contributors · ODbL 1.0 · https://www.openstreetmap.org/copyright',regions=regions,context=cartography())
    data = gzip.compress(json.dumps(pack,ensure_ascii=False,separators=(',',':')).encode(),compresslevel=9,mtime=0)
    print('size',len(data),'sha256',hashlib.sha256(data).hexdigest())
    Path('src/creator/geographic-guides.gz' if len(sys.argv)==1 else '/tmp/ug1-small.gz').write_bytes(data)
