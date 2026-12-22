"""Build the client-only ODbL vector layers. Run from repository root.

    MMA_DATA=/path/to/snapshots python3 tools/malmo/build.py

Coordinates are absolute decimetres in the north-up neighbourhood frame.
Metadata retained in the runtime contains public places, not OSM editors.
"""
import gzip
import json
import math
from collections import Counter
from pathlib import Path

from shapely import STRtree, set_precision
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

from geography import SRC, data, osm, parts, lines, north, game, ll
from ground import grove_sites, flower_rows, waterlines, road_lines, streetscape, hydrology, owned, dive, number
import colonnades
import underpasses
from houses import houses, frontages
from supplement import extra
from stops import furniture as stop_data


def pair(pt):
    return [int(round(a*10)) for a in pt]


def coords(ls, end=0):
    data = []
    for p in list(ls.coords)[:end or None]:
        x,y = pair(p)
        if not data or data[-2:] != [x,y]:
            data.extend((x,y))
    return data


def poly(p):
    return [coords(p.exterior,-1)] + [coords(h,-1) for h in p.interiors if Polygon(h).area>.65]


def regions(p, tol=.11):
    cleaned=set_precision(p.buffer(0).simplify(tol), .1)
    return [poly(g) for g in parts(cleaned) if g.area>.64]


def chain(line):
    return coords(line.simplify(.13))


def rooftop(p, rise):
    if not rise or p.area < 32:
        return []
    # Inset in plan rather than scaling round the centroid. A scaled L-shape
    # would send ridges across the neighbours, a passage or a courtyard.
    for depth in (1.43, 1.07, .67, .39):
        r=p.buffer(-rise*depth,join_style=2,mitre_limit=2)
        if not r.is_empty and r.area > p.area*.048:
            return regions(r,.33)
    return []


def crossing_marks(roads, nodes, region):
    road = [(p,w,k,t) for p,w,k,n,i,t in roads if k in ('road','main','lane','sett')]
    tree = STRtree([p for p, *_ in road])
    seen=set()
    for pos,t,i in nodes:
        if t.get('highway')!='crossing' or not region.contains(pos) or owned.contains(pos):
            continue
        if t.get('crossing')=='unmarked' or t.get('crossing:markings')=='no':
            continue
        options=tree.query(pos.buffer(1.6))
        if not len(options):
            continue
        j=min(options,key=lambda k: (round(pos.distance(road[k][0]),1), -road[k][1], k))
        path,width,kind,tags=road[j]
        if path.distance(pos)>width*.5+1.1:
            continue
        length=path.project(pos)
        a,b=path.interpolate(max(0,length-.6)),path.interpolate(min(path.length,length+.6))
        x,y=pos.coords[0]
        cell=(round(x/2),round(y/2))
        if cell in seen:
            continue
        seen.add(cell)
        yield [*pair((x,y)),round(math.atan2(a.y-b.y,b.x-a.x),3),width,int(t.get('crossing')=='traffic_signals')]


def furniture(nodes, ways, areas, region):
    props=[]
    compass={k:i*45 for i,k in enumerate(('N','NE','E','SE','S','SW','W','NW'))}
    def add(p,kind,a=0,direction=None):
        if region.contains(p) and not owned.contains(p):
            row=[kind,*pair(p.coords[0]),round(a,2)]
            if direction is not None:
                row.append(direction)
            props.append(row)
    for p,t,i in nodes:
        if t.get('amenity') == 'bench':
            d=t.get('direction','').upper()
            heading=int(d)%360 if d.isdigit() else compass.get(d)
            add(p,'bench',direction=heading)
        elif t.get('amenity') in ('waste_basket','bicycle_parking','drinking_water','post_box','fountain'):
            add(p,t['amenity'])
        elif t.get('natural') == 'tree':
            add(p,'tree',number(t.get('height')))
        elif t.get('highway') in ('street_lamp',):
            add(p,t['highway'])
        elif t.get('man_made') in ('flagpole','planter'):
            add(p,t['man_made'])
    for p,t,i in ways:
        if t.get('natural')!='tree_row':
            continue
        k=max(1,int(p.length/7.8))
        for j in range(k+1):
            add(p.interpolate(j/k,normalized=True),'tree')
    for p,t,i in areas:
        if t.get('amenity') in ('bicycle_parking','fountain') and p.area<340:
            add(p.centroid,t['amenity'])
    return props


def arcades(buildings, roads, nodes, water):
    # Keep only public building_passage ways. A tunnel tagged as underground
    # or a private yard cannot turn into a ground-level shortcut. The cap
    # extension bridges sub-metre rounding at the two surveyed thresholds.
    records = {}
    indices = STRtree([r['geom'] for r in buildings])
    for line, width, kind, name, i, tags in roads:
        if tags.get('tunnel') != 'building_passage' or tags.get('access') in ('private','no'):
            continue
        if tags.get('indoor') == 'yes' or tags.get('location') == 'underground':
            continue
        widths = {1084464896: 2.92, 681438385: 2.81, 681438383: 2.73}
        w = widths.get(i, min(width, 3.26))
        road = line.buffer(w*.5,cap_style='square',join_style='mitre')
        for k in sorted(indices.query(road)):
            q = buildings[k]
            if q['old'] or q['base'] > 1 or q['height'] < 4.26:
                continue
            # The south wall of Lejonetpassagen overlaps the parallel
            # facade by up to a metre in the legacy footprint snapshot.
            # Keep the passage at the mapped point, with clear shoulders.
            if line.intersection(q['geom']).length <= .45 and not (
                    q['seed']==806602 and name in ('Lejonetpassagen','Lejonpassagen')):
                continue
            records.setdefault(k, []).append((road,line,name,i))
    # The castle's entrance is mapped as a sally port node at the end of
    # service way 442432751. The cobbled court (973318174) reaches the
    # opposite face. Connect the two lips only within the surveyed gateway.
    gate = next(p for p,t,i in nodes if i == 4401191035 and t.get('barrier')=='sally_port')
    castle = next(k for k,q in enumerate(buildings) if q['seed']==270431)
    passage = LineString([gate,(-761.78,438.8)])
    throat = passage.buffer(1.59, cap_style='square',join_style='mitre')
    assert passage.intersection(buildings[castle]['geom']).length > 7
    records.setdefault(castle, []).append((throat,passage,'',4401191035))
    galleries={}
    for k,path in underpasses.links(buildings,roads,water):
        records.setdefault(k,[]).append(path)
    for k, paths, height, points in colonnades.arcades(buildings,roads):
        records.setdefault(k,[]).extend(paths)
        galleries[k]=(height,points)
    result = {}
    for k, paths in sorted(records.items()):
        h = buildings[k]
        p = h['geom']
        open_area = unary_union([r for r,g,n,i in paths])
        cuts = {}
        for j,(a,b) in enumerate(zip(p.exterior.coords,list(p.exterior.coords)[1:])):
            edge = LineString([b,a])
            for s in lines(edge.intersection(open_area)):
                if s.length < .062:
                    continue
                span = sorted(round(edge.project(Point(c)),3) for c in (s.coords[0],s.coords[-1]))
                cuts.setdefault(j, []).append(span)
        if not cuts:
            continue
        deck = p.intersection(open_area)
        walls = p.difference(open_area)
        height = 3.012 if h['seed'] in (668342,592752) else round(min(3.28,h['height']*.527),2)
        if h['seed']==270431:
            height=3.75
        result[h['seed']] = dict(cuts=cuts, walls=regions(walls,.042), deck=regions(deck,.035),
            height=height, ways=[[i,n,chain(g)] for r,g,n,i in paths])
        if h['seed']==62645:
            result[h['seed']].update(height=2.719)
        if h['seed']==252503:
            result[h['seed']].update(height=2.842)
        if h['seed']==150609:
            result[h['seed']].update(height=3.921,channel=True)
        if k in galleries:
            h0,columns=galleries[k]
            result[h['seed']].update(height=h0,columns=columns,
                back=list(colonnades.front_segments(p,walls)))
    return result


def skyline(areas):
    # OSM building:part gives individual footprints and heights at Live
    # and Niagara. Do not blanket-extrude the entire lot to its tallest
    # elevation. Ground collision continues to use the building outline.
    program = {
        472750: {
            182754746: 45, 182754747: 21, 182754749: 21,
            182754751: 21, 182754752: 14, 182754753: 21,
            182754757: 85, 182754758: 8, 182754760: 65,
        },
        # Hotel Garden. Hotel rooms behind the lower office wings.
        568940: {30407441:17.1, 30407442:17.1, 1037326233:23.1,
                 -13892376:20.1},
        915174: {342563362: 54.5, 342563377: 37.5, 342563386: 29},
    }
    parts_by_id = {i: (p,t) for p,t,i in areas if t.get('building:part')}
    profiles = {}
    for parcel, parts_ in program.items():
        rows=[]
        for i, estimate in parts_.items():
            p,t=parts_by_id[i]
            rows.append([i, float(t.get('height', estimate)),
                         int(t.get('building:levels', 5)), coords(p.simplify(.155).exterior,-1)])
        profiles[parcel]=rows
    return profiles


def compile_scene(debug=None):
    plan=json.loads((SRC/'plan.json').read_text())
    outline=Polygon(plan['outline'])
    assert outline.is_valid
    region=outline.buffer(205,quad_segs=3,join_style=1).simplify(2.4)
    if debug:
        land,foot,roads,nodes,ways,areas=debug
    else:
        land,foot,roads=data()
        nodes,ways,areas=osm()
    assert not any(outline.boundary.intersects(p) for p,t in foot)
    nodes,ways,areas=extra(nodes,ways,areas,region)
    paths=list(road_lines(roads,ways,region))
    water,deck=hydrology(land,areas,paths,region)
    buildings=houses(foot,areas,region)
    frontages(buildings,paths,nodes,areas)
    ground,rails,streets=streetscape(paths,ways,areas,nodes,region,water,deck,foot)
    print(f"{outline.area/1e6:.4f} km², {len(buildings)} shells incl. context, {sum(len(b['shops']) for b in buildings)} shop labels")
    terrain={k:regions(p,.09 if k not in ('lawn','gravel','foot','rail') else .24) for k,p in ground.items()}
    data_out=dict(
        version=plan['version'],
        ground=terrain,
        woods=list(grove_sites(areas,paths,outline,nodes,foot,ground)),
        beds=[[i,n,h,poly(p),[chain(r) for r in rows]] for i,n,h,p,rows in flower_rows(areas,paths,outline)],
        skyline=skyline(areas),
        passages=arcades(buildings,paths,nodes,water),
        houses=[[poly(h['geom']), h['name'], h['floors'], h['height'], h['style'], h['roof'],
                 h['seed'], h['base'], h['exposed'], h['front'], h['shops'], int(h['old']),
                 rooftop(h['geom'],h['roof']),h['upper'],h['plates']] for h in buildings],
        # Keep unnamed bridge walks for furniture clearance and tests.
        # All other unnamed footpaths are already in the ground mesh.
        ways=[[chain(p),w,kind,name]+([i] if t.get('bridge') == 'yes' and
              p.length > 2 and p.intersects(outline) and p.distance(water) < 3 else [])
              for p,w,kind,name,i,t in paths if p.length > 1 and
              (name or t.get('bridge') == 'yes' or kind not in ('gravel','foot','walk'))],
        lines=[chain(l) for l in rails],
        crossings=list(crossing_marks(paths,nodes,region)),
        shelters=stop_data(nodes,areas,paths,region),
        props=furniture(nodes,ways,areas,region),
        bridges=[[t.get('name',''),poly(p)] for p,t,i in areas if t.get('man_made')=='bridge' and p.intersects(region)],
        # Open spans only. These line strings follow both faces of each
        # crossing, including the small western footbridges without an OSM
        # man_made outline. Never rail across a connection to the street.
        parapets=[coords(l.simplify(.105)) for l in lines(deck.boundary
            .intersection(water.buffer(-.095)).intersection(outline.buffer(44))
            .difference(dive.buffer(2.5))) if l.length>.462],
        abutments=[coords(l) for l in lines(water.boundary.intersection(deck.buffer(.7)).intersection(outline.buffer(78))) if l.length>.12],
        edges=[coords(l) for l in lines(water.boundary.difference(deck.buffer(.7)).intersection(outline.buffer(78))) if l.length>.35],
        curbs=[coords(l) for l in lines(streets.boundary.difference(owned).difference(water.difference(deck)).intersection(outline.buffer(84))) if l.length>.4]
    )
    data_out['shores'],data_out['levels']=waterlines(areas,water,terrain,data_out['edges'])
    for k,value in data_out.items():
        if isinstance(value,(list,dict)):
            print(k,len(value),len(gzip.compress(json.dumps(value,separators=(',',':')).encode(),mtime=0)))
    print('Route clearance at mapped banks')
    for name, route in plan['routes'].items():
        walk=LineString(route)
        hits=walk.intersection(ground['closed'])
        print(name,round(walk.length),'wet',round(hits.length,2))
        if hits.length>.01:
            print([coords(q)[:8] for q in lines(hits)])
    return data_out


def write(scene):
    out=SRC/'neighbourhood.gz'
    out.write_bytes(gzip.compress(json.dumps(scene,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode(),mtime=0))
    print('Packed',out.stat().st_size)


if __name__=='__main__':
    write(compile_scene())
