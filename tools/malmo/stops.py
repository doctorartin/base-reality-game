"""Malmö kerbside assets. A sign, a platform and an in-lane GTFS/OSM
stopping position are three different things. Do not build at the latter.
Public-transport data supplies street furniture, not a timetable service.
"""
from math import hypot, atan2, cos, sin
from shapely import STRtree
from shapely.geometry import Point
from shapely.ops import nearest_points
from ground import owned


def roofs(areas):
    # The long existing canopies by the station are gameplay geometry.
    return [p for p,t,_ in areas if t.get('shelter_type')=='public_transport' and p.area<150]


def platforms(areas):
    return [(p,t) for p,t,_ in areas if t.get('public_transport')=='platform'
            and t.get('bus')=='yes' and p.area>5 and p.area<520]


def axis(p):
    pts=list(p.minimum_rotated_rectangle.exterior.coords)
    d,dx,dy=max((hypot(b[0]-a[0], b[1]-a[1]), b[0]-a[0], b[1]-a[1])
                for a,b in zip(pts,pts[1:]))
    return (dx/d,-dy/d,d)


def furniture(nodes, areas, records, region):
    road = [(p,w) for p,w,k,*_ in records if k in ('main','road') and p.length>3]
    tree = STRtree([p for p,_ in road])
    stops = [(p,t,i) for p,t,i in nodes
             if t.get('highway')=='bus_stop' and t.get('name') and region.contains(p)]
    pads = platforms(areas)
    occupied=set()
    out=[]
    anchors=[]

    def add(center,cover=None,deck=None,guess=False,override=None):
        if not region.contains(center) or owned.buffer(5).contains(center):
            return
        if deck is None:
            options=[(p.distance(center),i) for i,(p,t) in enumerate(pads)
                     if p.distance(center)<.71]
            if options:
                deck=pads[min(options)[1]]
        letter=deck[1].get('ref','') if deck else ''
        match=[]
        for i,(p,t,osm) in enumerate(stops):
            d=p.distance(center)
            if d>41:
                continue
            if deck and letter and t.get('ref') and t['ref']!=letter:
                continue
            match.append((d+(8 if i in occupied else 0),i))
        if not match and override is None:
            return
        i=override if override is not None else min(match)[1]
        p,t,osm=stops[i]
        if i in occupied and not cover:
            return
        projection=road[tree.nearest(center)][0]
        A=nearest_points(projection,center)[0]
        v=projection.project(A)
        # Measured roof length takes precedence over a platform extent.
        if cover is not None or deck:
            c,s,d=axis(cover if cover is not None else deck[0])
            w=min(8.65, max(3.21,d-.24)) if cover is not None else 4.65
        else:
            a=projection.interpolate(max(0,v-1.6));b=projection.interpolate(v+1.6)
            d=a.distance(b)
            if d<.2:
                return
            c,s,w=(b.x-a.x)/d,(a.y-b.y)/d,4.248
        x,y=center.x,center.y
        if s*(p.x-x)+c*(p.y-y)<0:
            s,c=-s,-c
        # A detached stop point without a mapped shelter or platform
        # gets a modest flag only. Never infer a new roof in the road.
        shelter=not guess and (deck is None or deck[1].get('shelter')!='no')
        w=w if shelter else .22
        if any(center.distance(loc)<(3.5 if shelter else 6.2) for loc in anchors):
            return
        anchors.append(center)
        label=t['name'].removeprefix('Malmö ').replace('Malmö C (','').rstrip(')')
        ref=letter or t.get('ref','')
        occupied.add(i)
        out.append([round(x,2),round(y,2),round(atan2(s,c),4),round(w,2),label,ref])

    for p in roofs(areas):
        add(p.centroid,p)
    for p,t,_ in nodes:
        if t.get('shelter_type')=='public_transport':
            add(p)
    for pad in pads:
        p,t=pad
        if t.get('shelter')=='yes' and all(p.distance(z)>1.1 for z in anchors):
            add(p.centroid,deck=pad)
    for i,(p,t,osm) in enumerate(stops):
        if i in occupied or osm>0 and t.get('public_transport')=='stop_position':
            continue
        if p.distance(road[tree.nearest(p)][0])>=2.1:
            add(p,guess=True,override=i)
    return out
