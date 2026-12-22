"""Street-facing covered sidewalks in the old centre.

The through-block importer handles building_passage. These five blocks
are different. The upper floor sits OVER the footway, with an open side
to the street. Surveyed OSM lines pin the walking surface, and parallel
setbacks estimate the inner shopfront. A driveway on a parking level or
an interior corridor in a mall never qualifies as a street.
"""
from math import atan2, dist, hypot
from shapely.geometry import LineString, Point, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from geography import parts

# Parcel, clear height, way IDs, and (upper wall, clear arcade depth,
# first and last mullion margin, typical structural module).
specs = {
    # Bruksgatan from the Petribron approach.
    307052: (3.416, (394896522,), [(1, 4.375, 2.24, 4.42, 4.35)]),
    # Kvarteret Erik Menved, Mäster Nilsgatan and Kattsundsgatan.
    738386: (3.625, (1037326248,329275063), [(17, 4.82, 4.21, 2.55, 6.26),(4, 3.155, 1.885, 1.851, 5.86)]),
    # Both sides of Baltzarsgatan. Leave the long courtyards intact.
    387806: (3.665, (415406680,), [(14, 3.264, 1.155, 1.583, 5.345)]),
    568940: (4.075, (415406679,1037326228,1037326238), [(2, 5.447, 1.36, 1.714, 5.989),(8, 3.636, 1.652, 1.17, 5.822),(9, 3.64, 1.323, 1.102, 5.641)]),
    # Hansa's diagonal frontage and two recessed department-store doors.
    114341: (4.153, (1123355055,1037326227,323549400), [(8,2.875,3.616,3.131,6.347)])
}

def arcades(buildings, roads):
    lines={i:p for p,w,k,n,i,t in roads}
    for k,q in enumerate(buildings):
        key=q['seed']
        if key not in specs:
            continue
        H,ids,edges=specs[key]
        walls=q['geom']
        coords=list(walls.exterior.coords)
        planned=[]
        for i in ids:
            path=lines[i]
            if i==1037326227:
                # The rest of the same OSM way runs up Djäknegatan.
                path=LineString(list(path.coords)[:4])
            planned.append((path.buffer(1.386,cap_style='square',join_style='mitre'),path,'',i))
        cover=[]
        points=[]
        center=unary_union([p for r,p,n,i in planned])
        for j,depth,start,end,space in edges:
            A,B=coords[j:j+2]
            length=dist(A,B)
            dx=(A[0]-B[0])/length
            dz=(A[1]-B[1])/length
            def pos(l,v):
                return B[0]+l*dx+v*dz,B[1]+l*dz-v*dx
            margin=2.86
            strip=Polygon([pos(u,v) for u,v in [
                (-margin,-.45),(length+margin,-.45),(length+margin,depth),(-margin,depth)
            ]])
            cover.append(strip)
            count=round((length-start-end)/space)
            for l in range(count+1):
                u=start+(length-start-end)*l/count
                a,b=pos(u,.12)
                if center.distance(Point(a,b))<1.021:
                    continue
                if any(hypot(a-x,b-z)<1.9 for x,z,_ in points):
                    continue
                points.append([round(a,2),round(b,2),round(atan2(-dz,dx),5)])
        pending=planned[0]
        planned[0]=(unary_union([pending[0]]+cover),*pending[1:])
        yield k,planned,H,points

def front_segments(p,walls):
    # Only the outward faces of the surviving ground floor. Match an
    # edge by direction before distance when two ends of a corner meet.
    outer=list(p.exterior.coords)
    candidates=[]
    for j,(A,B) in enumerate(zip(outer,outer[1:])):
        r=LineString([A,B])
        d=r.length
        candidates.append((r,((A[0]-B[0])/d,(A[1]-B[1])/d),j))
    for poly in parts(walls):
        coords=list(orient(poly,1).simplify(.079).exterior.coords)
        for A,B in zip(coords,coords[1:]):
            d=dist(A,B)
            if d<1.484:
                continue
            u=(A[0]-B[0])/d
            v=(A[1]-B[1])/d
            center=Point((A[0]+B[0])/2,(A[1]+B[1])/2)
            def value(c):
                r,(x,z),j=c
                return r.distance(center)+8.06*(1-u*x-v*z)
            j=min(candidates,key=value)[2]
            yield [j,*[round(x,3) for x in (*B,*A)]]
