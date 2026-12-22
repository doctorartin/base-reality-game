"""Short surface links where blocks span a mapped street.

Rodergatan has 3 covered=yes segments. In the vector tiles further west
an elevated floor and a path are separately drawn without the relation.
Clip the opening to the plot on that line. Never connect two endpoints
or extend an isolated path through an enclosed court.
"""
from shapely.geometry import Point
from shapely.ops import substring


def links(buildings, roads, water):
    for k,h in enumerate(buildings):
        key=h['seed']
        if key==558622:
            # S:t Gertrud 7B. The path is tagged layer=-1 under the
            # ochre entrance house, surface=sett. The courtyard and both
            # ends of this passage are at street level. Clip its curve
            # between the two door jambs, without cutting the north row.
            for line,_,_,_,i,t in roads:
                if i==1256324196 and t.get('surface')=='sett':
                    short=substring(line,0,14.966)
                    assert 10<short.intersection(h['geom']).length<12
                    yield k,(short.buffer(1.536,cap_style='square'),short,'',i)
            continue
        if key in (96290,881637,62645,166925):
            # Layer=1 at Storgatan and the recessed entry under the
            # overhang on the north of Masttorget. At Dockan, keep the
            # existing path in the gap between a shed and apartment facade
            # under their eaves. Don't change either roof outline.
            p=h['geom']
            for line,width,kind,name,i,t in roads:
                if key==96290 and i in (1541196424,1541196425):
                    shape=line.buffer(.98,cap_style='square')
                elif key in (881637,62645) and i==852384515:
                    shape=line.buffer(.97,cap_style='square')
                elif key==166925 and t['highway']=='footway' and line.distance(Point(-1303.83,-340.77))<.32:
                    line=substring(line,line.length-8.51,line.length)
                    shape=line.buffer(1.33,cap_style='square')
                else:
                    continue
                assert p.intersects(shape)
                yield k,(shape,line,'',i)
            continue
        if key not in (192555,987893,177375,252503,299287,150609):
            continue
        p=h['geom']
        for line,width,kind,name,i,t in roads:
            if not line.intersects(p):
                continue
            r=line.intersection(p)
            is_road=(name=='Rodergatan' and t.get('covered')=='yes'
                     and t['highway']=='living_street')
            public=(t['highway']=='footway' and key in (299287,252503)
                    or key==150609 and (name=='Barometergatan' or t['highway']=='path'))
            if not (is_road or public) or r.length<7 or r.geom_type!='LineString':
                continue
            if is_road:
                span=line
                w=4.51
            else:
                start=line.project(Point(r.coords[0]))
                end=line.project(Point(r.coords[-1]))
                if start<1 or line.length-end<1:
                    continue
                span=substring(line,start-.58,end+.58)
                w=4.57 if kind=='walk' else 2.73
            cut=span.buffer(w/2,cap_style='square',join_style='mitre')
            if key==150609 and kind=='foot':
                # Lilla Kockumskanalen runs below Barometergatan 40.
                # Maintain the landward walkway on the east side. Removing
                # supporting wall at the canal MUST NOT open water in nav.
                channel=water.intersection(p.buffer(4))
                assert channel.area>120
                cut=cut.union(channel.buffer(.82,join_style='mitre'))
            yield k,(cut,span,name if is_road else '',i)
