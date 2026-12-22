"""Stable building silhouettes, inferred typologies and street-facing addresses.

Building coordinates come from the OSM layers, including party walls and
courtyards. Storeys that are missing in the snapshot are art direction, not
survey results. Override individual landmarks before assigning street types.
"""
from collections import defaultdict
from math import hypot
from random import Random

from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

from geography import parts, pts
from ground import number
from stops import roofs

# District palettes. Preserve the distinction between historic stone, late
# nineteenth-century masonry, yellow brick and the post-industrial waterfront.
STONE, MASONRY, RENDER, LOW, WORKS, OFFICE, PORT, FUNKIS, BO01, PARKING, CIVIC, TIMBER, QUAY_FLATS, COURT, BO_HOUSE = range(15)

# Eaves in metres, not including spires, gables or rooftop plant.
overrides = {
    'Hotel Kramer': (4, 17.6, STONE, 5),
    'Rådhuset': (2, 14.6, CIVIC, 5.2),
    'Länsresidenset Malmö': (2, 10.1, MASONRY, 4.7),
    'Jörgen Kocks hus': (2, 9.5, MASONRY, 6),
    'Teschska palatset': (5, 20, STONE, 3.8),
    'Sankt Petri kyrka': (3, 17.8, CIVIC, 0),
    'Sankt Johannes kyrka': (3, 13.6, CIVIC, 0),
    'Caroli kyrka': (3, 12, CIVIC, 0),
    'Malmöhus slott': (3, 12.2, MASONRY, 4.9),
    'Malmö Stadsbibliotek': (4, 15, OFFICE, 0),
    'Orkanen': (5, 19.5, OFFICE, 0),
    'Malmö Live': (25, 85, PORT, 0),
    'Malmö Saluhall': (1, 7.6, WORKS, 4.1),
    'Glasvasen': (6, 25.8, PORT, 0),
    'Foajén': (8, 29, OFFICE, 0),
    'Slagthuset': (3, 11, MASONRY, 3.5),
    'Niagara': (12, 54.5, OFFICE, 0),
    'Malmö konsthall': (1, 6.7, FUNKIS, 0),
    'Turning Torso': (54, 190, PORT, 0),
    'Station Triangeln': (1, 7.7, OFFICE, 0),
    'Hotel Scandic Triangeln': (22, 69, OFFICE, 0),
    'Triangelns köpcentrum': (3, 12.6, FUNKIS, 0),
    'Stadshuset': (7, 24.9, FUNKIS, 0),
    'Glasbubbla': (1, 8.21, OFFICE, 0),
    'Gängtappen': (15, 65, OFFICE, 0),
    'Malmö Opera': (2, 13.2, FUNKIS, 0),
    'Posthuset': (3, 15, MASONRY, 5),
    'P-hus Anna': (6, 18, PARKING, 0),
    'Ubåtshallen': (2, 11, WORKS, 1.8),
    'Kranen': (4, 15, WORKS, 0),
    'Hippodromen': (3, 13.4, STONE, 4),
    'Moderna Museet': (2, 10.3, WORKS, 1.9),  # Turbine hall
    'Hovrätten över Skåne och Blekinge': (5, 18, OFFICE, 0),
    'Kompanihuset': (2, 8, MASONRY, 5.4),
    'Malmö Nya Domstol': (14, 53, PORT, 0),
    'Malmö Konserthus': (4, 16, MASONRY, 0),
    'Hansacompagniet': (5, 19, MASONRY, 2.4),
    'Studio Malmö': (14, 55.8, OFFICE, 0),
    'Story Hotel Studio Malmo, Part of JDV by Hyatt': (14, 55.8, OFFICE, 0),
    'World Trade Center': (6, 23.8, PORT, 0),
    'Quality Hotel The Mill': (13, 44.5, FUNKIS, 0),
    'Kockum Fritid': (3, 14, WORKS, 0),
    'P-hus Godsmagasinet': (7, 21, PARKING, 0),
    'Hästhagens sporthall': (2, 11, WORKS, 0),
    'Kommendanthuset': (2, 9, RENDER, 3.7),
    'Vår Frälsares Kyrka': (2, 10.4, MASONRY, 3.8),
    'Gamla Hovrätten': (4, 17.8, MASONRY, 5.5),
    'Studentcentrum': (5, 18, OFFICE, 0),
    'Comfort Hotel Malmö': (5, 18.3, RENDER, 3),
    'Teknikens och sjöfartens hus': (2, 10, FUNKIS, 0),
    'Gula paviljongen': (1, 4.3, RENDER, 3),
    'P-Huset Öglan': (6, 18.4, PARKING, 0),
    'Skansen 1': (5, 17.8, BO01, 0),
    'Best Western Plus Park City': (7, 24.8, PORT, 0),
    'Gjuteriet': (2, 12, WORKS, 1.8)
}


# Eaves and roof silhouettes for identifiable, sometimes unnamed buildings.
# The deep plan in the middle of Gustav is the single-storey pavilion.
lot_profiles = {
    308470: (1, 3.74, WORKS, 0),
    753074: (1, 2.92, WORKS, 0),
    592752: (2, 7.4, TIMBER, 4.6),
    977276: (2, 7.79, TIMBER, 5.61),
    313273: (2, 7.23, RENDER, 4.83),
    632046: (5, 18.26, RENDER, 5.94),
    763442: (3, 10.8, OFFICE, 0),
    187228: (6, 23.1, OFFICE, 0),
    143005: (4, 13.95, OFFICE, 0),
    27302: (4, 16.17, MASONRY, 4.79),
    432453: (3, 10.61, MASONRY, 5.57),
    # Södertull. Low commercial wings below the yellow offices.
    750633: (2, 7.3, OFFICE, 0),
    504853: (2, 8.1, OFFICE, 0),
    77915: (3, 11.4, OFFICE, 0),
    # Delfinen 12 and Tigern 1 on opposite banks of the same crossing.
    983794: (5, 18.1, MASONRY, 5.5),
    299078: (4, 15.26, MASONRY, 4.6),
    605575: (4, 14.32, STONE, 3.26),
    519567: (5, 17.76, RENDER, 3.92),
    878060: (4, 15.12, RENDER, 3.51),
    901017: (5, 19.2, RENDER, 4.5),
    # Former Kockums workshops, Snickeriet and Magasinet. The latter
    # are a low two-storey timber workshop and a three-storey warehouse.
    717141: (3, 12.18, WORKS, 4.51),
    935533: (2, 9.0, WORKS, 2.96),
    344550: (3, 10.96, WORKS, 2.33),
    248707: (2, 7.63, WORKS, 2.27),
    859217: (1, 18, CIVIC, 0),
    133395: (2, 12.52, WORKS, 3.88),
    # Two-level row houses at the back of Utzon's tall concrete grid.
    713882: (2, 6.43, BO_HOUSE, 0),
    974868: (2, 6.43, BO_HOUSE, 0),
    824951: (2, 6.43, BO_HOUSE, 0),
    488875: (2, 6.43, BO_HOUSE, 0),
    # Converted boats, not high-rises. Collision heights above the quay.
    720229: (1, 3.26, PORT, 0),
    77375: (1, 3.54, PORT, 0),
    559970: (1, 19.8, CIVIC, 0),
    # Old western terminus, then Anna Lindhs plats stair canopies and
    # the low grill kiosk across the canal from Malmö C.
    262828: (2, 8.44, MASONRY, 3.18),
    624816: (1, 4.68, CIVIC, 0),
    454380: (1, 4.68, CIVIC, 0),
    144793: (1, 3.14, WORKS, .61),
    # Between Malmö Live and Neptunigatan. A 19-floor residential
    # tower immediately west of Västra station. St Nicolai is a chapel.
    76704: (19, 53.84, MASONRY, 0),
    229630: (1, 5.26, MASONRY, 1.65),
    345078: (3, 10.96, MASONRY, 2.64),
    657268: (3, 10.46, MASONRY, 2.41),
    # Hamnmästarbostället: one yellow floor above a granite plinth
    # and three dormers. The taller Tornhuset is across the square.
    335160: (1, 4.65, RENDER, 3.84),
    236884: (3, 13.65, MASONRY, 6.62),
    21388: (4, 17.76, OFFICE, 2.52),
    83928: (5, 19.68, OFFICE, 0),
    # Twenty internal levels at Malmö Living, the cycle floor shares
    # a facade bay. The courts step from four floors into five towers.
    336818: (19, 59.8, OFFICE, 0),
    143677: (13, 49.827, OFFICE, 0),
    915769: (1, 3.73, OFFICE, 0),
    992314: (1, 3.437, OFFICE, 0),
    999079: (5, 16.3, PARKING, 0),
    # Kungsparken and Slottsträdgården. The glazed growing houses have
    # one storey even on the large horticultural nursery footprint.
    449445: (2, 8.041, RENDER, 4.142),
    422855: (4, 15.92, TIMBER, 2.927),
    863946: (1, 2.943, RENDER, 2.454),
    670540: (1, 3.742, WORKS, 1.837),
    269480: (1, 3.195, WORKS, 2.113),
    536616: (1, 2.742, WORKS, 1.789),
    631994: (1, 2.624, WORKS, 1.844),
    535604: (1, 2.476, WORKS, 1.711),
    267883: (1, 3.304, RENDER, 2.284),
    901163: (1, 3.631, TIMBER, 2.721),
    416046: (2, 6.319, TIMBER, 2.643),
    810362: (1, 3.533, TIMBER, 1.872),
    816911: (1, 3.358, TIMBER, 1.337),
    307052: (4, 14.396, MASONRY, 0),
    738386: (5, 17.76, MASONRY, 0),
    387806: (5, 18.855, OFFICE, 0),
    568940: (4, 14.185, OFFICE, 0),
    114341: (5, 19.271, OFFICE, 0),
    743785: (4, 18, CIVIC, 0),
    334652: (2, 9.17, RENDER, 3.419),
    # Upper walkways 1105562225 and 1243545131. Street surface remains
    # at grade. No building volume in the surveyed gap underneath.
    963222: (1, 8.332, OFFICE, 0),
    756067: (1, 9.553, OFFICE, 0),
    788065: (2, 9.416, FUNKIS, 0),
    791010: (2, 8.651, FUNKIS, 0),
    # Ticket booths, terraces and the service block at Malmö IP.
    # The terraces are not the surrounding five-storey housing.
    187961: (1, 8.31, CIVIC, 0), 414457: (2, 6.24, WORKS, 0),
    394032: (1, 7.27, CIVIC, 0), 778578: (1, 6.97, CIVIC, 0),
    732714: (1, 6.69, CIVIC, 0), 280838: (1, 7.62, CIVIC, 0),
    144239: (1, 3.64, LOW, 2.92), 449431: (1, 3.2, LOW, 1.7),
    121347: (1, 3.7, LOW, 0),
    514915: (2, 7.379, LOW, 3.72),
    207278: (3, 10.112, CIVIC, 3.42),
    445191: (3, 14.806, CIVIC, 0),
    # Klerken and Dekanen. Bike & Ride is a two-level cycle facility
    # sharing its street frontage with two shops on Bo Widerbergs plats.
    693257: (6,20.36,CIVIC,2.4), 898764: (1,4.466,OFFICE,0),
    158731: (1,4.466,OFFICE,0), 751201: (2,6.182,WORKS,0),
    158974: (2,6.182,WORKS,0),
    969509: (3,12.42,CIVIC,2.71), 774840: (3,13.93,CIVIC,3.546),
    94900: (2,9.443,CIVIC,0), 1770161: (2,8.666,CIVIC,2.53),
    # Four lamellhus at Kapellplan, Vesslan and the 1909 school.
    935650: (4,13.933,FUNKIS,.815), 335596: (4,13.933,FUNKIS,.815),
    735799: (4,13.933,FUNKIS,1.412), 126478: (4,13.933,FUNKIS,1.412),
    937976: (4,11.541,PARKING,0),
    926673: (4,14.618,MASONRY,0), 635813: (4,14.618,MASONRY,0),
    672459: (4,14.618,MASONRY,0), 234842: (5,17.386,FUNKIS,1.06),
    462756: (4,17.63,CIVIC,5.996),
    # Kiosk on the far side of Bergsgatan, visible across the boundary.
    470438: (1,3.994,LOW,1.291),

}

def profile(p, t, name, seed):
    if seed in lot_profiles:
        return lot_profiles[seed]
    if name in overrides:
        return overrides[name]
    r = Random(seed)
    x, y = p.centroid.coords[0]
    tag = t.get('building')
    levels = int(number(t.get('building:levels')))
    style, stories = STONE, r.choice([3,4,4,5])
    if y < 70 or (x < -180 and y < 230):
        style, stories = r.choice([OFFICE, PORT, PORT, MASONRY]), r.choice([5,6,6,7,8])
        if x < -1360:
            style, stories = BO01, r.choice([2,3,3,4,5])
        if x > 250 and y < -214:
            style, stories = r.choice([WORKS, FUNKIS, OFFICE]), r.choice([2,3,5])
    elif y > 845:
        style, stories = r.choice([STONE,MASONRY,RENDER,RENDER,FUNKIS]), r.choice([4,4,5,5,6])
        if 200 < x < 475 and y < 1335:
            style, stories = r.choice([FUNKIS, MASONRY]), r.choice([3,4,5,6])
    elif x < -65 and 250 < y < 607 and p.area < 580:
        style, stories = r.choice([LOW,RENDER,MASONRY,LOW]), r.choice([1,2,2,3])
    elif 260 < y < 470 and -93 < x < 44:
        style, stories = r.choice([TIMBER,LOW,LOW,RENDER]), r.choice([2,2,3])
    elif x > 353 and y < 625:
        style, stories = r.choice([RENDER,MASONRY,LOW]), r.choice([2,3,3,4])
    elif y < 860:
        style, stories = r.choice([STONE,STONE,RENDER,MASONRY]), r.choice([3,4,4,5])
    docklands = x < -355 and y < 224 or y < 15
    small_house = tag in ('house','detached','terrace','bungalow','semidetached_house')
    # The 2001 expo lanes alternate closely spaced one-family houses
    # with apartment buildings. Several of the town houses have *smaller*
    # footprints than maintenance sheds. Preserve these specific uses.
    if tag in ('garage','shed','garages','service','toilets'):
        style, stories = COURT, 1
    elif x < -1350 and (small_house or p.area < 158 and tag == 'yes' and p.area >= 49):
        style, stories = BO_HOUSE, 3 if p.area>98 else 2
    elif docklands and tag in ('apartments','residential','dormitory'):
        style, stories = (BO01 if x < -1360 else QUAY_FLATS), r.choice([4,5,5,6])
    elif p.area < 76:
        style, stories = LOW, 1
    elif small_house and x >= -1360:
        style, stories = r.choice([LOW,RENDER]), 2
    elif tag in ('warehouse','industrial','sports_centre','sports_hall','hangar'):
        style, stories = WORKS, r.choice([1,2])
    elif tag in ('parking','carpark') or name.lower().startswith(('p-hus','p-huset')):
        style, stories = PARKING, 5
    elif p.area > 4800:
        style, stories = (WORKS if y < 25 else FUNKIS), 3
    elif levels >= 9:
        style = FUNKIS if y > 500 else PORT
    elif name.startswith('P-huset'):
        style = PARKING
    floors = levels or stories
    height = number(t.get('height')) or sum(
        [r.uniform(4.0,4.7) if style not in (BO01, LOW, TIMBER) else r.uniform(3.1,3.8),
         (floors-1) * (r.uniform(3.42,3.89) if style in (STONE, RENDER) else r.uniform(2.94,3.35))])
    # A few Western Harbour lots have the older garage height as
    # well as the completed apartment level count. Five full levels
    # cannot fit within 8 m. Respect the levels, estimate the height.
    if floors>=2 and height < floors*2.35:
        if not levels and height<=2.5:
            floors, style = 1, COURT
        else:
            height = 3.64 + 3.08*(floors-1)
    if style == WORKS:
        height = max(height, r.uniform(7.5,11.5))
    rise = 0 if style in (OFFICE, PORT, FUNKIS, PARKING, BO01, QUAY_FLATS, COURT, BO_HOUSE) else r.uniform(2.4,4.6)
    if style == WORKS:
        rise = r.choice([0,2.4,0,1.8])
    if style == BO_HOUSE and t.get('roof:shape') not in ('flat','skillion') and seed%7 in (1,2,4):
        rise = min(1.76, p.area**.5*.142)
    if style == COURT and not levels and not t.get('height'):
        height = 3.17 if p.area>38 else 2.64
    if t.get('roof:shape') == 'gabled':
        rise = number(t.get('roof:height'), 3.1)
    if seed==150609:
        # White six-bay block above Lilla Kockumskanalen. Height from
        # vector overlay, including its parapet. One open storey below four.
        floors, height, rise = 5, 17.0, 0
    # Triangeln's western exit. Preserve the survey heights for Priorn,
    # also where the denser map cuts off at the corner of the school.
    district={
        456299:(7,23.,0),121809:(4,14.,0),629865:(5,17.4,0),
        908911:(4,14.2,0),503696:(8,26.,0),342248:(3,10.38,1.98),
        43038:(5,17.,2.08),918178:(5,17.,2.34),280259:(5,17.,2.06),
        924203:(1,3.8,.72),715720:(1,4.36,0)}
    if seed in district:
        floors,height,rise=district[seed]
    # Snapperupsgatan. Retain the brick roastery, four-level corner
    # returns and the existing lane's eave line. The setback between
    # the offices is a lower one-storey link in both OSM snapshots.
    ellenbogen={
        981955:(4,13.0,3.3),490268:(4,12.9,3.0),547731:(6,19.5,.5),
        390029:(4,13.0,3.4),304156:(4,13.3,3.2),299999:(4,13.7,2.1),
        550748:(1,4.7,0),936091:(4,13.4,0)}
    if seed in ellenbogen:
        floors,height,rise=ellenbogen[seed]
    # Eastern canal. Match the massing visible from the opposite bank.
    # Danzig 19 has five floors with a tiled attic, Danzig 22 has six.
    # The school and the 1970s Stralsund wings have very different eaves.
    # Remaining floor counts and all heights here are estimates.
    promenaden={
        285611:(5,18.55,0),33751:(6,18.81,3.55),
        194376:(6,20.44,0),827950:(6,20.44,0),586387:(5,16.57,2.788),
        940224:(5,16.45,3.69),158234:(5,17.1,3.987),
        266496:(3,14.6,4.78),650844:(2,9.52,3.54),856662:(5,16.3,3.19),
        900768:(5,15.75,.0),725381:(5,16.94,3.97),
        515373:(5,15.99,3.61),695214:(5,16.12,3.58),847951:(6,18.55,3.44),
        42930:(6,18.55,3.21),375693:(4,12.58,2.01),
        36473:(4,13.4,2.74),497610:(4,13.66,2.61),173665:(4,13.62,3.02)
    }
    if seed in promenaden:
        floors,height,rise=promenaden[seed]
    if seed==953216:  # former Hussar riding hall, Drottningtorget
        floors,height,rise=1,7.64,4.46
    if seed==401672:  # eight office levels, flat roof and rooftop plant
        floors,height,rise=8,26.5,0
    if seed in (754232,433561,56836):
        # Drottninghus, five floors in the 1907 corner block and its
        # two neighbours on Norra Vallgatan.
        floors,height,rise=(5,18.79,4.41) if seed==754232 else (5,18.25,4.13)
    # Carolus precinct. Respect both the seven-storey arms and the
    # low mall between them. The 16th/17th century timber houses at
    # Östergatan belong to a separate, much lower eave line.
    carolus={
        557540:(7,23.,0),544316:(1,5.,0),627036:(7,23.,0),
        698092:(2,6.45,3.8),46169:(2,6.16,3.43),
        624576:(4,13.71,.26),997094:(4,13.71,.26)}
    if seed in carolus:
        floors,height,rise=carolus[seed]
    # S:t Gertrud. Two-storey merchant houses at the Östergatan
    # gateway, taller former warehouses backing on Norra Vallgatan.
    courtyard={
        558622:(2,7.36,3.54),136898:(2,6.83,3.81),
        822654:(2,6.81,3.55),206036:(2,6.68,3.81),
        658099:(4,13.65,4.27),945120:(4,13.38,4.25),
        349939:(5,16.8,3.47)}
    if seed in courtyard:
        floors,height,rise=courtyard[seed]
    if t.get('roof:shape') == 'flat':
        rise = 0
    return floors, round(height,1), style, round(min(rise, p.area**.5*.23),1)


def houses(foot, areas, region):
    # The station shell, exchange and Ebba neighbours remain owned by their
    # original gameplay meshes. Keep their outlines for maps and masks.
    names = {(167,271):'Rådhuset', (81,213):'Jörgen Kocks hus', (543,255):'Caroli'}
    legacy = {(-22,41), (80,-20), (415,393), (433,391), (437,395)}
    # Several untagged inner members of the older multipolygons also
    # occur as top-level shapes. They are courts (incl. Malmöhus), not
    # extra buildings placed inside their own surrounding walls.
    voids = [Polygon(r) for p,t in foot if t for r in p.interiors]
    holes = STRtree(voids)
    raw = [(p,t) for p,t in foot if p.intersects(region) and p.area >= 6 and
           (t or not any(p.intersection(voids[i]).area>p.area*.65 for i in holes.query(p)))]
    # Layer 1 of the pinned southern vector overlay has the missing
    # rear deck. Share points with lot 751201 and 158731 at its returns.
    cycling=Polygon([(149.39,1808.55),(223.74,1810.91),(223.5,1831.6),
                     (201.,1830.4),(171.53,1829.97),(171.5,1843.3),(148.3,1842.)])
    raw.append((cycling,dict(building='bicycle_parking',name='Bike & Ride Triangeln')))
    actual = [(p,t) for p,t,i in areas if t.get('building') and p.intersects(region)]
    # Only use a more complete tag record for an unambiguous footprint.
    tags = STRtree([p.centroid for p,t in actual])
    furniture=roofs(areas)
    records = []
    for p,t in raw:
        # Some bus shelters are tagged building=yes. The platform and
        # open glazed roof are authored by stops.py, never a solid shed.
        if p.area<65 and any(s.contains(p.centroid) for s in furniture):
            continue
        x,y = p.centroid.coords[0]
        key = round(x),round(y)
        name = names.get(key,t.get('name',''))
        j = tags.nearest(p.centroid)
        q, more = actual[j]
        if q.centroid.distance(p.centroid)<.5 and abs(p.area-q.area)<.05*p.area:
            t = {**more,**t}
            name = name or t.get('name','')
        kind = t.get('building')
        if kind in ('roof','construction','underground','ruins','bridge') or name=='Stapelbädden':
            continue
        if name == 'Story Hotel Studio Malmo, Part of JDV by Hyatt':
            continue
        seed = (round(x*10)*1387 + round(y*10)*1187 + int(p.area)) % 1000003
        # These retail polygons are shop units within the larger building.
        # The outward wall and roof belong to the parent plot. Keep the
        # actual shop label for the neighbouring frontage export below.
        # Möllevångstorget's matching roof outlines by the bus stops land
        # on an outer tile where the shelter tag is missing. Both are
        # authored by the square renderer, including the near-side seat.
        if seed in (291048,893044):
            continue
        if seed in (644980, 687436):
            continue
        f, h, style, roof = profile(p, t, name, seed)
        old = key in legacy
        lod = p.simplify(.125 if p.area < 650 else .26)
        q = orient(lod, sign=1)
        if q.area < 5:
            continue
        records.append(dict(geom=q, name=name, seed=seed, floors=f, height=h, style=style,
                            roof=roof, old=old, base={963222:4.892,756067:5.72}.get(seed,number(t.get('min_height'))),
                            use=kind, addr=t.get('addr:street','')))
    # OSM multicontours can repeat whole buildings as both relations and
    # outlines. Keep parts with real setbacks, but remove duplicate geometry.
    records.sort(key=lambda r:(int(r['old']),int(bool(r['name'])),r['geom'].area), reverse=True)
    streets=STRtree([r['geom'] for r in records])
    for i,r in enumerate(records):
        p = r['geom']
        if r['old']:
            continue
        for j in sorted(streets.query(p)):
            if j>=i or records[j].get('duplicate'):
                continue
            q = records[j]['geom']
            if p.area*.95<=q.area and p.intersection(q).area>p.area*.94 and not r['name']:
                r['duplicate']=True
                break
    kept = [r for r in records if not r.get('duplicate')]
    # This value seeds the façade pattern and also keys passage cuts and
    # hand-authored surfaces. Never apply one building's cuts to another.
    used = set()
    for r in kept:
        while r['seed'] in used:
            r['seed'] += 1000003
        used.add(r['seed'])
    return kept


def shop_points(nodes, areas):
    for p,t,i in nodes + areas:
        if not (name := t.get('name')):
            continue
        typ = t.get('amenity')
        if not t.get('shop') and not t.get('tourism') == 'hotel' and typ not in (
            'cafe','bank','bar','fast_food','bakery','restaurant','pub','pharmacy','theatre','cinema','ice_cream'):
            continue
        if t.get('level','0') not in ('0','0;1','ground') or t.get('indoor'):
            continue
        if len(name) > 39 or name.isupper() and len(name) == 1:
            continue
        yield p.centroid, name, typ in ('cafe','restaurant','pub','bar','ice_cream')


def frontages(buildings, roads, nodes, areas):
    tree = STRtree([r['geom'] for r in buildings])
    streets = [p for p,w,k,n,i,t in roads if k not in ('cycle','foot','gravel','lane')]
    road_tags = [(w,k,n) for p,w,k,n,i,t in roads if k not in ('cycle','foot','gravel','lane')]
    axes = STRtree(streets)
    # Large squares can be wider than a road search and have no centreline
    # at all. Give the exposed shop fronts on the square the same detail.
    squares = STRtree([p for p,t,_ in areas if t.get('place')=='square' or
                       t.get('highway')=='pedestrian' and p.area>210])
    addresses = [(p,t.get('addr:street'),t['addr:housenumber'])
                 for p,t,_ in nodes if t.get('addr:housenumber') and len(t['addr:housenumber'])<=6]
    doors = STRtree([p for p,_,_ in addresses])
    blocks = [(p,t['name']) for p,t,_ in areas if t.get('place')=='city_block' and t.get('name')]
    block_index = STRtree([p for p,_ in blocks])
    def marked(r, edge, st, normal):
        if r['old'] or not st or st.startswith('_') or r['base']>.5 or edge.length<4.2:
            return []
        numbers = []
        # A point is only a street-door reference when it lies against
        # this address's wall, not a POI deep inside a neighbouring lot.
        for k in sorted(doors.query(edge,predicate='dwithin',distance=1.94)):
            p,label,number = addresses[k]
            if (label!=st and (label or p.distance(edge)>.91)) or not number[0].isdigit():
                continue
            where = int(round(1000*(1-edge.project(p,normalized=True))))
            if 17<where<983 and not any(num==number or abs(where-u)*.001*edge.length<1.6 for u,num in numbers):
                numbers.append([where,number])
        numbers.sort()
        # Identify an actual corner with a second named street. Prioritise
        # that end of the facade, not the position of the shop label.
        ends = []
        nx,ny = normal
        for n,(x,y) in enumerate(reversed(edge.coords)):
            pt = Point(x+1.3*nx,y+1.3*ny)
            for k in axes.query(pt,predicate='dwithin',distance=13.8):
                w,kind,other=road_tags[k]
                if not other or other==st:
                    continue
                q=streets[k]
                s=q.project(pt)
                a=q.interpolate(max(0,s-4))
                b=q.interpolate(s+4)
                size=hypot(a.x-b.x,a.y-b.y)
                if abs(nx*(a.x-b.x)+ny*(a.y-b.y))<.5*size:
                    continue
                ends.append((round(pt.distance(q)-w*.5,2),n))
        if not numbers and not ends:
            return []
        lo,side = min(ends) if ends else (100,0)
        if lo>8.85:
            return ['',0,numbers,''] if numbers else []
        anchor=r['geom'].representative_point()
        block=next((blocks[i][1] for i in sorted(block_index.query(anchor,predicate='within'))),'')
        return [st,side,numbers,block]
    edges, owners = [],[]
    for i,r in enumerate(buildings):
        p = r['geom']
        exposed, front, upper, plates = [],[],[],[]
        vs = list(p.exterior.coords)
        for j, (a,b) in enumerate(zip(vs,vs[1:])):
            edge = LineString([a,b])
            d = edge.length
            if d<1.6:
                continue
            c = edge.centroid
            nx,ny = (b[1]-a[1])/d,(a[0]-b[0])/d
            out = Point(c.x+nx*.65,c.y+ny*.65)
            shared=[buildings[k] for k in tree.query(out) if k!=i and buildings[k]['geom'].contains(out)]
            if shared:
                # A ground-level party wall is not proof that the rest of
                # a high-rise is blind. Keep windows above the podium.
                cover = max(b['height']+b['roof']*.63 for b in shared)
                if d>=3 and cover+3.1 < r['height']:
                    upper.append([j,round(cover+.13,1)])
                continue
            exposed.append(j)
            if d<2.8:
                continue
            ray=LineString([out, (c.x+nx*34,c.y+ny*34)])
            candidates=list(axes.query(ray,predicate='intersects'))
            z=axes.nearest(out)
            if candidates:
                z=min(candidates,key=lambda k:streets[k].distance(out))
            offset = streets[z].distance(out)
            if offset>15 and len(squares.query(LineString([out, (c.x+nx*18,c.y+ny*18)]),predicate='intersects')):
                offset=0
            if not candidates and offset>15 and r['geom'].area<1800 and not r['name']:
                continue
            if offset>44 and not r['name']:
                continue
            edges.append(edge)
            owners.append((i,j))
            front.append(j)
            if candidates and offset<27:
                st=road_tags[z][2]
                plate = marked(r,edge,st,(nx,ny))
                if plate:
                    plates.append([j,plate])
        r.update(exposed=exposed,front=front,shops=[],upper=upper,plates=plates)
    shops = STRtree(edges)
    taken = defaultdict(list)
    for position,name,cafe in shop_points(nodes,areas):
        options = shops.query(position.buffer(24))
        if not len(options):
            continue
        def score(j):
            edge=edges[j]
            i,k=owners[j]
            g=buildings[i]['geom']
            return edge.distance(position)+(0 if g.buffer(.32).covers(position) else 7)+max(0,6-edge.length)
        eid=min(options,key=lambda j:(score(j),j))
        i,j=owners[eid]
        if buildings[i]['old'] or edges[eid].distance(position)>22:
            continue
        edge=edges[eid]
        d=edge.length
        if d<3.6 or len(taken[eid])>=max(1,d//7):
            continue
        where=max(.05,min(.95,edge.project(position,normalized=True)))
        if any(s==name or abs(where-k)*d<4.2 for k,s in taken[eid]):
            continue
        taken[eid].append((where,name))
        buildings[i]['shops'].append([j,round(where*100),name,int(cafe)])
