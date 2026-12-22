"""Emit an offline Builder Kit handoff from the installed game geometry.

    python3 tools/malmo/seams.py       # Python 3.10+, Shapely 2.1+, Node 24
    python3 tools/malmo/seams.py --check

No invented lines beyond the boundary. A candidate is a physical connection,
not a new exit or permission to build. Width and y describe the GAME, not a
land survey. A bridge does not turn the bank underneath it into a sidewalk.
"""
import argparse
import gzip
import json
import math
import subprocess
from collections import Counter
from pathlib import Path

from shapely import STRtree, union_all, prepare
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import nearest_points

ROOT=Path(__file__).resolve().parents[2]
FILE=ROOT/'tools/malmo/push5.json.gz'
NEAR=24
SURFACES=('road','sidewalk','cycle')
def decimals(pt,n=3):
    return [round(float(x),n) for x in pt]

def aff(frame,p,n):
    o,a,b=frame
    return decimals([v+(a[i]-v)*p[0]+(b[i]-v)*p[1] for i,v in enumerate(o)],n)

def items(shape):
    if shape.is_empty:
        return
    if hasattr(shape,'geoms'):
        for g in shape.geoms:
            yield from items(g)
    else:
        yield shape

def solid(poly):
    p=Polygon(poly[0],poly[1:])
    return p if p.is_valid else p.buffer(0)

def heading(vec):
    return round(math.degrees(math.atan2(vec[0],-vec[1]))%360,4)%360

def tangent(line,d,delta=.41):
    a,b=line.interpolate(max(0,d-delta)),line.interpolate(min(line.length,d+delta))
    length=a.distance(b)
    if length<.001:
        return None
    return (b.x-a.x)/length,(b.y-a.y)/length

def named(names):
    if not names:
        return lambda p,v:''
    lines=[LineString(pts) for n,pts in names]
    index=STRtree(lines)
    def get(p,v):
        best=(5,None)
        for i in sorted(index.query(p,predicate='dwithin',distance=4.5)):
            g=lines[i]
            w=tangent(g,g.project(p),1.2)
            matches=abs(v[0]*w[0]+v[1]*w[1]) if w else 0
            cost=g.distance(p)+7*(1-matches)
            if matches>.85 and cost<best[0]:
                best=cost,names[i][0]
        return best[1] or ''
    return get

def strips(axis,surface):
    pairs=[]
    for line in items(axis.intersection(surface)):
        if line.geom_type=='LineString' and line.length>.02:
            pairs.append(sorted((round(axis.project(Point(line.coords[0])),3),
                                 round(axis.project(Point(line.coords[-1])),3))))
    return sorted(pairs)

def export(city,m):
    points=m['outline']
    area=Polygon(points)
    assert area.is_valid and not area.is_empty
    prepare(area)
    border=area.boundary
    pieces=[LineString([p,points[(i+1)%len(points)]]) for i,p in enumerate(points)]
    index=STRtree(pieces)
    def closest(pt):
        # A vertex belongs to the lower index, also on the closing segment.
        return int(min(index.query_nearest(pt,all_matches=True)))
    def hull(kind):
        a=[]
        for p in m[kind]:
            geom=solid(p)
            if geom.distance(border)<=NEAR+4:
                a.append(geom)
        g=union_all(a)
        prepare(g)
        return g
    roads,paths,base,lawn=map(hull,['lanes','paths','base','lawn'])
    shadow,obstacles=[],[]
    for kind,lo,hi,rings,source in m['solids']:
        p=solid(rings)
        if p.is_empty or p.distance(border)>NEAR:
            continue
        shadow.append(p)
        obstacles.append(dict(kind=kind,low=round(lo,3),high=round(hi,3),
            source=source,rings=[[decimals(point) for point in r] for r in rings]))
    near=STRtree(shadow)
    def around(geom,r=NEAR):
        return sorted(int(i) for i in near.query(geom,predicate='dwithin',distance=r))
    def busy(geom,r=.32):
        return any(obstacles[i]['low']<1.78 and obstacles[i]['high']>.12 for i in around(geom,r))
    # Infer a kerbside connection only on existing open paving. The old
    # Stockholm map has road polygons but no separate sidewalk vectors.
    walkable=base.difference(roads).difference(lawn).union(paths)
    prepare(walkable)
    segments=[]
    for i,edge in enumerate(pieces):
        segments.append(dict(start=i,end=(i+1)%len(points),metres=round(edge.length,3),
             solids=around(edge),asphalt=strips(edge,roads),paths=strips(edge,paths),
             pavedMargin=strips(edge,walkable),connections=[]))
    findName=named(m.get('names'))
    joins=[]
    def record(edge,lineNr,kind,name,style,source,p,v,w,side,flag=''):
        d=pieces[edge].project(p)
        normal=(v[1],-v[0])
        def at(along,across=0):
            return Point(p.x+along*v[0]+across*normal[0],p.y+along*v[1]+across*normal[1])
        axis=LineString([p,at(-3.2)])
        mesh=roads if kind=='road' else walkable
        width=0
        # The clear width is continuous through a real approach, not the
        # sum of disconnected openings on either side of an obstruction.
        if not flag and busy(axis):
            flag='blocked'
        if not flag and not all(area.covers(at(-d)) for d in (.5,1.5,3.2)):
            flag='grazing'
        if not flag and not all(mesh.covers(at(-d)) for d in (.25,1.5,3.2)):
            flag='off-surface'
        if not flag:
            for n in range(1,math.floor(w*5)+1):
                shift=n*.1
                if any(not mesh.covers(at(-dist,t)) or busy(at(-dist,t),.06)
                       for t in (shift,-shift) for dist in (.1,.86,1.85,3.2)):
                    break
                width=shift*2
            if width<(.85 if kind!='road' else 2.4):
                flag='narrow'
        es=(p.x,p.y)
        out=aff(m['game'],es,5)
        step=aff(m['game'],at(1).coords[0],5)
        yaw=math.atan2(out[0]-step[0],out[1]-step[1])
        row=dict(edge=edge,metres=round(d,3),sourceLine=lineNr,kind=kind,
            surface=style,name=name,side=side,source=source,es=decimals(es),xz=out,
            lonLat=aff(m['geo'],es,8),bearing=heading(v),cameraYaw=round(yaw,6),
            width=round(w,3),clearWidth=round(width,3),y=0,grade=0,
            approach=decimals(at(-3.2).coords[0]),status=flag or 'open',
            solids=around(p,16))
        segments[edge]['connections'].append(len(joins))
        joins.append(row)
        return row

    mapped={}
    sources=set()
    for i,r in enumerate(m['roads']):
        line=LineString(r['line'])
        if line.is_empty or line.length<.05 or not line.intersects(border):
            continue
        for g in items(line.intersection(border)):
            p=g if g.geom_type=='Point' else g.interpolate(.5,normalized=True)
            v=tangent(line,line.project(p))
            if not v:
                continue
            edge=closest(p)
            inside=area.contains(Point(p.x-.3*v[0],p.y-.3*v[1]))
            outside=area.contains(Point(p.x+.3*v[0],p.y+.3*v[1]))
            if outside and not inside:
                v=-v[0],-v[1]
            kind='road' if r['kind'] in ('sett','lane','main','road') else 'cycle' if r['kind']=='cycle' else 'sidewalk'
            name=r.get('name') or findName(p,v)
            mark=(round(p.x,2),round(p.y,2),kind,round(heading(v),1))
            if mark in sources:
                continue
            sources.add(mark)
            row=record(edge,i,kind,name,r['kind'],'centreline',p,v,r['w'],'centre',
                       'grazing' if inside==outside else '')
            if kind=='road' and inside!=outside:
                mapped[len(joins)-1]=(p,v,r['w'],name,i,row)
    existing=[Point(r['es']) for r in joins if r['kind']=='sidewalk']
    # Intersect a parallel offset with the same boundary. Never assume that
    # the edge is perpendicular to the road. Keep left/right in outward order.
    for road,(p,v,width,name,i,row) in mapped.items():
        normal=(v[1],-v[0])
        for sign,side in ((1,'left'),(-1,'right')):
            for span in (2.4,1.8,1.35,1.0):
                k=sign*(width*.5+span*.5+.2)
                x=p.x+normal[0]*k
                y=p.y+normal[1]*k
                probe=LineString([(x-15*v[0],y-15*v[1]),(x+15*v[0],y+15*v[1])])
                crosses=[g for g in items(probe.intersection(border)) if g.geom_type=='Point']
                if not crosses:
                    continue
                q=min(crosses,key=p.distance)
                if any(q.distance(a)<1.17 for a in existing):
                    break
                if not all(area.contains(Point(q.x-v[0]*t,q.y-v[1]*t)) for t in (.15,1.2,3.2)):
                    continue
                if area.contains(Point(q.x+v[0]*.15,q.y+v[1]*.15)):
                    continue
                test=LineString([(q.x-v[0]*t,q.y-v[1]*t) for t in (.06,3.2)])
                if busy(test,.48*span) or not walkable.covers(test.buffer(.43*span,cap_style='flat')):
                    continue
                new=record(closest(q),i,'sidewalk',name,'paving','kerb-clearance',q,v,span,side)
                new['road']=road
                existing.append(q)
                break
    assert all(0<=r['edge']<len(segments) and border.distance(Point(r['es']))<.001 for r in joins)
    assert all(r['clearWidth']<=r['width']+.0001 and (r['status']!='open' or r['clearWidth']>0)
               for r in joins)
    assert all(any(r['kind']==k and r['status']=='open' for r in joins) for k in ('road','sidewalk'))
    print(city,len(segments),'edges',len(obstacles),'volumes',len(joins),'connections',
          dict(Counter((a['kind'],a['status']) for a in joins)))
    return {**{k:m[k] for k in ('game','geo','outline','gameOutline','geoOutline')},
        'segments':segments,'connections':joins,'solids':obstacles}

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--check',action='store_true')
    a=parser.parse_args()
    source=json.loads(subprocess.check_output(['node','tools/malmo/seam-source.mjs'],cwd=ROOT))
    out={'schema':'base-reality.seams/1','source':'OpenStreetMap contributors · ODbL 1.0',
         'coordinates':'metres east/south, game XZ, WGS84 longitude/latitude',
         'bearing':'clockwise from north, outwards','cameraYaw':'radians, game camera looking out',
         'y':'play surface metres at the boundary, game datum; grade is rise per metre',
         'solidsWithin':NEAR,'connectionSolidsWithin':16,
         'cities':{k:export(k,t) for k,t in source.items()}}
    payload=json.dumps(out,allow_nan=False,ensure_ascii=False,separators=(',',':')).encode()
    if a.check:
        assert gzip.decompress(FILE.read_bytes())==payload,'stale seams; run python3 tools/malmo/seams.py'
    else:
        with FILE.open('wb') as f,gzip.GzipFile(filename='',mode='wb',fileobj=f,mtime=0) as g:
            g.write(payload)

if __name__=='__main__':
    main()
