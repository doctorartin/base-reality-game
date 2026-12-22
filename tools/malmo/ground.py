"""Map furniture and surfaces. Keep separate hard and soft ground in the bake."""
import math
import json
from pathlib import Path
import re
from collections import defaultdict

from shapely import STRtree, set_precision
from shapely.affinity import translate
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

from geography import north, lines, parts


def game_rect(x, z, X, Z):
    return Polygon([north(a, b) for a, b in ((x, z), (X, z), (X, Z), (x, Z))])


def number(text, fallback=0):
    match = re.match(r'^(\d+(?:\.\d+)?)', str(text or ''))
    return float(match[1]) if match else fallback


# Match the existing station, installed Neptunigatan apron and museum street.
# Only their owners paint the foreground, including the original road markings.
central = unary_union([
    game_rect(-53.5, -3, 71.2, 36.9), game_rect(30.5, -43, 71.2, -3),
    game_rect(71, 12, 102, 32.6), game_rect(-94.27, -2.25, -53.5, 87.07),
    game_rect(-53.5, 36.9, 70.7, 86), game_rect(-97, -48, 30.5, -2.8),
    game_rect(-105, -78, 35, -48)
])
museum = Polygon([(388, 369), (414, 368), (430, 364), (456, 375),
                  (465, 396), (457, 405), (441, 395), (386, 389)])
owned = central.union(museum)
dive = game_rect(71, -43, 99, 59)
canal = game_rect(71, -43, 99, 59).union(game_rect(-53.5, 86, 71, 114))

# Paved forecourts between the mapped paths and door thresholds.
squares = [
    [(72, 1310), (206, 1324), (200, 1356), (128, 1354), (93, 1346)],
    [(80, 1576), (126, 1581), (132, 1658), (80, 1652)],
    [(-1490, -473), (-1396, -512), (-1386, -467), (-1452, -435)]
]

classes = {
    # nominal width in metres, road style
    'primary': (10, 'main'), 'secondary': (9.8, 'main'), 'tertiary': (7.4, 'main'),
    'secondary_link': (5, 'main'), 'tertiary_link': (4.8, 'main'), 'busway': (5.8, 'main'),
    'unclassified': (6, 'road'), 'residential': (5.7, 'road'),
    'living_street': (4.5, 'sett'), 'service': (3.4, 'lane'), 'pedestrian': (6.2, 'walk'),
    'footway': (2.18, 'foot'), 'cycleway': (2.35, 'cycle'), 'path': (1.9, 'foot'),
    'steps': (2.0, 'foot')
}


def profile(tags):
    width, kind = classes[tags['highway']]
    name = tags.get('name', '')
    lanes = number(tags.get('lanes'))
    if kind in {'main', 'road'}:
        if lanes:
            width = max(3.35, min(18, lanes * 3.1 + .25))
        elif tags.get('oneway') == 'yes':
            width *= .71
        if tags.get('surface') in ('sett', 'cobblestone', 'unhewn_cobblestone'):
            kind = 'sett'
    if tags.get('service') == 'parking_aisle':
        width = 3.7
    if name=='Friisgatan' and kind=='walk':
        width = 8.44
    if name in ('Södra Förstadsgatan', 'Södergatan') and kind == 'walk':
        width = 9.1
    if kind == 'foot' and tags.get('surface') in ('gravel', 'fine_gravel', 'compacted', 'unpaved'):
        kind = 'gravel'
    width = max(.9, min(22, number(tags.get('width'), width)))
    return round(width, 1), kind


def road_lines(roads, ways, region):
    road_ids = set()
    for p, t, i in roads + ways:
        h = t.get('highway')
        if h not in classes or i in road_ids or not p.intersects(region):
            continue
        if t.get('area') == 'yes' or t.get('tunnel') == 'yes' or t.get('indoor') == 'yes':
            continue
        # The tile cache omits indoor tags on the stairs down into the
        # Citytunneln. Their top landings are inside the two domes and the
        # bottom ones terminate on the two underground platform lines.
        if i in (-3100000880,-3100001984,-3100001982):
            continue
        # A public-service-only street is still visible and has a paved
        # carriageway. Keep private roads out of export and land matching.
        bus_lane = t.get('psv')=='yes' or t.get('bus') in ('yes','designated')
        if t.get('location') == 'underground' or t.get('access')=='private' or (t.get('access')=='no' and not bus_lane):
            continue
        road_ids.add(i)
        width, style = profile(t)
        # Dockan. The eastbound way reports lanes=4 but has a separate
        # westbound line, stopping bays and a segregated cycleway. The
        # generic 12.7 m strip covers part of the passenger platforms.
        if i in (23626860,1039323901):
            width = 6.7 if i==23626860 else 8.6
        if i in (10608577,308624577):
            # Paired loading bays between the two islands at Gustav.
            width, style = 12.1, 'road'
        if i in (10422330,295308498):
            width = 10.1
        if p.length < .6 or p.is_ring and p.length < 20:
            continue
        name = t.get('name', '')
        if name.startswith('Malmö C ('):
            name = ''
        span = width * .55
        for line in lines(p.intersection(region)):
            if line.length > .25:
                yield line.simplify(.14), width, style, name, i, t


def combine(group, tol=.12):
    return unary_union([set_precision(p.buffer(0), .025) for p in group if not p.is_empty and p.area > .08]).simplify(tol)


def hydrology(land, areas, roads, region):
    # The outer harbour and the old city canals are two separate OSM sources.
    # Preserve the historic Skeppsbron deck, arch and dive clearance verbatim.
    lakes = [p for p, t, i in areas if t.get('water') in ('pond', 'lake', 'canal', 'moat', 'basin')]
    water = combine(lakes + [region.difference(land)])
    # Some survey outlines stop at the edge beams, up to 1.8 m shy of
    # the bank on the companion water layer. Extend along each existing
    # long edge to cover its abutments. Do not widen these bridges or fill
    # the gaps between Neptunibron's four parallel, independent decks.
    def span(p,i):
        if i not in (1284932634, -17709592):
            return p
        r = list(p.exterior.coords)
        assert len(r) == 5
        a,b = max(zip(r,r[1:]),key=lambda pair:math.dist(*pair))
        u,v = ((y-x)*2.751/math.dist(a,b) for x,y in zip(a,b))
        return translate(p,u,v).union(translate(p,-u,-v)).convex_hull
    bridges = [span(p,i) for p, t, i in areas if t.get('man_made') == 'bridge']
    mapped = combine(bridges)
    for p, width, style, name, i, t in roads:
        if t.get('bridge') == 'yes' and not mapped.buffer(1).contains(p.centroid):
            bridges.append(p.buffer(width*.5+.55, cap_style=3))
        elif style=='walk' and name=='Barometergatan':
            # The canal line is marked layer=-1. Its surface path is
            # continuous, but is_bridge is absent from the source tiles.
            # Span only this 12 m crossing, not the rest of the seafront.
            section=p.intersection(box(-1579,-717,-1550,-700))
            if section.intersection(water).length>10:
                bridges.append(section.buffer(width*.5+.29,cap_style=2))
    # Blend surveyed banks into the fixed 28 m legacy channel at its ends.
    water = water.difference(game_rect(54, -43, 105, 59)).difference(game_rect(-53.5, 76, 62, 124))
    # The retained playable swim lane has fixed walls (71,99). Blend the
    # free banks on either side into the surveyed lines, outside both the
    # dive and public bridge. No right-angle 14 m step in the quay face.
    def mouth(outer,edge,x,z):
        rim = water.intersection(LineString([north(54,outer),north(109,outer)]))
        assert isinstance(rim, LineString) and rim.length>15
        a,b = rim.coords[0],rim.coords[-1]
        return Polygon([a,b,north(z,edge),north(x,edge)])
    east=mouth(-72,-43,71,99)
    west=mouth(71,59,71,99)
    water = water.difference(game_rect(54,-72,109,-43)).union(east)
    water = water.difference(game_rect(54,59,109,71)).union(west)
    water = water.union(canal)
    water = water.union(game_rect(61, 86, 76, 114))
    # Retain the original in-game west pier where the station's rear apron ends.
    water = water.difference(central.difference(dive))
    deck = combine(bridges).difference(dive).union(game_rect(71, 12, 99, 32.7))
    # The Skeppsbron footway is 0.30–0.47 m inside its original
    # game railing, so check that known datum separately.
    blocked = water.difference(deck)
    for p, width, style, name, i, t in roads:
        if t.get('bridge') != 'yes' or not p.intersects(region.buffer(-193)):
            continue
        if p.length > 2 and blocked.intersects(p.buffer(.21 if i==155351120 else .35)):
            raise ValueError(f"{name} ({i}): barrier across a mapped bridge")
    return water.intersection(region), deck


def streetscape(roads, ways, areas, nodes, region, water, deck, footprints):
    land = region.difference(water.difference(deck))
    plant_beds = []
    plazas = [Polygon(r) for r in squares]
    marks = []
    paving = defaultdict(list)
    for p, t, i in areas:
        if not p.intersects(region):
            continue
        if t.get('leisure') in ('garden','park','playground') or t.get('landuse') in ('forest','grass','cemetery','recreation_ground','village_green') or t.get('natural') in ('wood','scrub','shrubbery','grassland'):
            plant_beds.append(p)
        if t.get('place') == 'square' or t.get('highway') == 'pedestrian':
            plazas.append(p)
    roads_by_type = defaultdict(list)
    for p, width, kind, name, i, tags in roads:
        roads_by_type[kind].append(p.buffer(width * .5, quad_segs=3, join_style=1))
    # Djäknegatan. Joined street ways change name mid-platform. Fill
    # only the waiting bays, keeping the narrower approaches on each side.
    roads_by_type['road'].append(Polygon([(340.5,257.7),(345.9,255.7),(355.6,265.4),
        (365.8,287.2),(363.6,295.8),(353.2,294.2),(343.4,273.6)]))
    first = land.difference(owned)
    paved = combine(plazas)
    # Merge junctions before tessellation. Make the road outlines available
    # to the kerb pass, rather than drawing a strip down every crossed road.
    for category in ('main', 'road', 'sett', 'lane', 'cycle', 'walk', 'foot', 'gravel'):
        if category not in roads_by_type:
            continue
        union = combine(roads_by_type[category])
        if category in ('main','road','lane','sett'):
            paving['setts' if category=='sett' else 'asphalt'].append(union)
        else:
            paving[category].append(union)

    surfaces = {}
    streets = combine(paving['setts'] + paving['asphalt'])
    boarding = combine([p for p,t,i in areas if t.get('public_transport')=='platform'
        and t.get('bus')=='yes' and p.area>5 and p.area<520]).intersection(first)
    surfaces['boarding'] = boarding
    streets = streets.difference(boarding)
    open_road = combine(paving['asphalt']).difference(boarding)
    surfaces['asphalt'] = open_road.intersection(first)
    # Keep square finishes independent of kerbs. Mapping the public
    # stonework as a carriageway would put a raised kerb at every door.
    stone = [p for p,t,i in areas if t.get('surface') in ('sett','cobblestone',
        'unhewn_cobblestone') and (t.get('place')=='square' or
        t.get('highway')=='pedestrian') and p.intersects(first)]
    # Stone court at S:t Gertrud; follow the mapped setts into the arch
    # and around the two small bends in the open-air north passage.
    stone.append(Polygon([(520.12,106.34),(517.23,62.12),
        (532.98,60.9),(536.73,105.49)]))
    stone.extend(p.buffer(w*.5) for p,w,k,n,i,t in roads if i==1256324196)
    surfaces['setts'] = combine(paving['setts'] + stone).difference(
        open_road.union(boarding)).intersection(first)
    strips = streets.union(owned)
    surfaces['cycle'] = combine(paving['cycle']).difference(strips).intersection(land)
    surfaces['walk'] = combine(paving['walk']).union(paved).difference(strips).difference(surfaces['setts']).intersection(land)
    surfaces['gravel'] = combine(paving['gravel']).difference(strips).intersection(land)
    gardens = combine(plant_beds).difference(strips.buffer(.65)).intersection(first)
    surfaces['foot'] = combine(paving['foot']).difference(strips).intersection(gardens.buffer(.7))
    surfaces['lawn'] = gardens
    # Keep the shallow architectural basin at grade. Cut the real
    # 7.91 m south-west entrance bridge out of the reflecting water.
    basin = next(p for p,t,_ in areas if t.get('water')=='torso')
    ramp = LineString([(-1435.1,-471.0),(-1430.7,-477.5)]).buffer(2.412, cap_style=3)
    surfaces['torso'] = basin.difference(ramp)
    rails = [p.intersection(region) for p, t, i in ways if t.get('railway') == 'rail'
             and not t.get('tunnel') and not t.get('location') == 'underground' and p.intersects(region)]
    rails = [l.simplify(.14) for p in rails for l in lines(p) if l.length > 3.5]
    track_bed = combine([p.buffer(1.69, quad_segs=2) for p in rails]).difference(owned).intersection(land)
    surfaces['rail'] = track_bed
    surfaces['platform'] = combine([p for p,t,i in areas if t.get('railway') == 'platform' and t.get('location') != 'underground']).difference(owned).intersection(land)
    # The sheltered flights descend into the existing quay, never into
    # mapped water. Leave the bank boundary and bridge corners unmodified.
    stairs = json.loads((Path(__file__).parents[2]/'src/malmo/sodertull.json').read_text())
    for bank in stairs['flights']:
        x, z = bank['start']
        e, s = bank['end']
        length = math.hypot(e-x, s-z)
        a, b = (e-x)/length, (z-s)/length
        flight = Polygon([(x+a*u+b*v,z-b*u+a*v) for u, v in
                          [(bank['left'],.24),(bank['right'],.24),
                           (bank['right'],-stairs['run']),(bank['left'],-stairs['run'])]])
        land = land.difference(flight)
        for k in ('foot','setts','walk','lawn','cycle'):
            surfaces[k] = surfaces[k].difference(flight)
    surfaces['paving'] = land
    surfaces['water'] = water
    # Pumped BO01 saltwater runnels north and south of Lilla
    # Varvsgatan. The northern basin spills to sea below the promenade.
    # Overlay the higher sheet only inside the mapped water footprint.
    western = Polygon([(-1585,-705.19),(-1545,-714.48),(-1460,-592),
                       (-1505,-568.61),(-1585,-568.61)])
    surfaces['saltwater'] = water.intersection(western)
    surfaces['decks'] = deck.intersection(water.buffer(.3)).difference(dive)
    surfaces['closed'] = water.difference(deck).difference(dive)
    return surfaces, rails, streets

def waterlines(areas, water, terrain, lines):
    """The two ponds, the moat and the open canal have separate water levels.
    Classify only the exposed edge runs. A signed code points into the water
    independent of winding. The shores are visual profiles on the water side
    of the same collision boundary used by the walks, map and seam export.
    """
    from shapely.prepared import prep

    still = {i:p for p,t,i in areas if i in (
        -50753,-50755,-6007250,102193094,953065009,1059352235)}
    boundary = [(p.boundary,2 if i==-50753 else 3) for i,p in still.items()]
    alive = prep(water)
    contour = {}
    for j,l in enumerate(lines):
        points = list(zip(l[::2],l[1::2]))
        codes = []
        for a,b in zip(points,points[1:]):
            x,z = ((u+v)/20 for u,v in zip(a,b))
            code = 0
            if -1079<x<-293 and 339<z<965:
                p=Point(x,z)
                code = next((c for g,c in boundary if g.distance(p)<.29),0)
                if not code and z>550 and x< -354:
                    code=1
                if code:
                    w=.49/math.dist(a,b)
                    if not alive.contains(Point(x-(b[1]-a[1])*w,z+(b[0]-a[0])*w)):
                        code=-code
            codes.append(code)
        if any(codes):
            contour[j]=codes
    levels={}
    for j,r in enumerate(terrain['water']):
        ring=[list(zip([x*.1 for x in l[::2]],[z*.1 for z in l[1::2]])) for l in r]
        g=Polygon(ring[0],ring[1:])
        if g.contains(Point(-1496.21,-503.75)) or g.contains(Point(-1463.397,-276)):
            levels[j] = -1.152
            continue
        if g.area>36000:
            continue
        for i,p in still.items():
            if abs(p.area-g.area)<max(11,p.area*.07) and p.distance(g.representative_point())<.2:
                levels[j]=-2.186 if i==-50753 else -.61
                break
    return contour,levels


def flower_rows(areas, paths, outline):
    """Planting follows mapped beds in Slottsträdgården and Kungsparken.
    Preserve the paths through each named theme garden. Estimate the crop
    rows from its own orientation. Flower species are illustrative.
    """
    gardens=[]
    for p,t,i in areas:
        named=t.get('leisure')=='garden' and t.get('name') and 1084451627<=i<=1084451666
        if not (named or t.get('landuse')=='flowerbed') or not outline.covers(p):
            continue
        r=list(p.minimum_rotated_rectangle.exterior.coords)
        a,b=max(zip(r,r[1:]),key=lambda pair:math.dist(*pair))
        u,v=((y-x)/math.dist(a,b) for x,y in zip(a,b))
        if named and i!=1084451627:
            u,v=.95533,-.29552
        x,z=p.centroid.coords[0]
        width=max(1,math.dist(r[0],r[2]))
        raw=p.buffer(-.296)
        for trail,w,kind,_,_,_ in paths:
            margin=min(2.3,w*.5+.17) if kind!='foot' and kind!='gravel' else min(.948,w*.5+.09)
            if p.distance(trail)<margin:
                raw=raw.difference(trail.buffer(margin,quad_segs=2))
        spacing=1.921 if named else 1.662
        rows=[]
        for j in range(-int(width/spacing),int(width/spacing)+1):
            t0=j*spacing
            axis=LineString([(x-v*t0+jump*u*width,z+u*t0+jump*v*width) for jump in (-1,1)])
            for strip in lines(axis.intersection(raw)):
                if strip.length>.719:
                    rows.append(strip)
        if rows:
            yield i,t.get('name',''),int(t.get('barrier')=='hedge'),p,rows


def grove_sites(areas, paths, outline, nodes, foot, ground):
    """Sample tree stands only inside mapped woodlots. A forest polygon
    gives the stand outline, not the location or species of each trunk.
    Space plants in metres in the map plane, away from public paths,
    hedges, mapped furniture and the principal historical sight lines.
    """
    from random import Random
    from shapely import contains_xy, prepare

    woods=combine([p for p,t,_ in areas if t.get('natural')=='wood' or t.get('landuse')=='forest'])
    woods=woods.intersection(outline).intersection(ground['lawn'])
    clearance=woods.buffer(4)
    prepare(clearance)
    keep=[
        box(-838,527,-526,676),
        box(-1028,532,-927,604),
        box(-893,722,-835,770),
        box(-458,642,-390,697),
        box(-771,844,-733,884),
        box(-431,611,-408,636),
    ]
    for p,w,k,name,i,t in paths:
        if clearance.intersects(p):
            keep.append(p.buffer(w*.5+.839,quad_segs=2))
    for p,t in foot:
        if clearance.intersects(p):
            keep.append(p.buffer(2.16,quad_segs=2))
    for p,t,i in areas:
        if (t.get('leisure') in ('playground','pitch') or t.get('landuse')=='flowerbed') and clearance.intersects(p):
            keep.append(p.buffer(.87,quad_segs=3))
    for p,t,i in nodes:
        if clearance.intersects(p) and (t.get('natural')=='tree' or t.get('amenity') or t.get('tourism') or t.get('historic')):
            keep.append(p.buffer(4.3 if t.get('natural')=='tree' else 2.71,quad_segs=3))
    pool=ground['water'].intersection(clearance)
    if not pool.is_empty:
        keep.append(pool.buffer(1.09))
    allowed=woods.buffer(-.739).difference(unary_union(keep))
    rng=Random(477291)
    grid=defaultdict(list)
    spacing=7.29
    count=0
    for p in sorted(parts(allowed),key=lambda p:(p.bounds,p.area)):
        if p.area<22:
            continue
        prepare(p)
        l,t,r,d=p.bounds
        for _ in range(round((r-l)*(d-t)/15.42)):
            x=round(rng.uniform(l,r),1)
            z=round(rng.uniform(t,d),1)
            if not contains_xy(p,x,z):
                continue
            j,k=math.floor(x/spacing),math.floor(z/spacing)
            if any((u-x)**2+(v-z)**2<spacing**2 for i in (-1,0,1) for h in (-1,0,1)
                   for u,v in grid.get((j+i,k+h),())):
                continue
            grid[j,k].append((x,z))
            phase=.46*math.sin(x*.15+z*.074)+.54*math.cos(z*.095-x*.171)
            species=rng.choice((0,0,1,1,2,3) if phase<.04 else (0,0,0,1,1,2))
            height=rng.uniform(8.43,15.78)+phase*1.07
            count+=1
            yield [round(10*x),round(10*z),round(10*height),species]
    print(f'{count} estimated tree locations in {woods.area/1e4:.2f} ha of mapped woodland')

