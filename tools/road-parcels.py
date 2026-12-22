"""Repartition optional map coverage from the bundled OSM extract, with Shapely 2.2.
Keep the original rows for upload and share-link compatibility.
"""
import json,gzip,math
from pathlib import Path
from shapely import Polygon,LineString,Point,STRtree,union_all,MultiPoint,voronoi_polygons
def read(name):return json.loads(gzip.decompress(Path('src/'+name+'.gz').read_bytes()))
def save(name,data):Path('src/'+name+'.gz').write_bytes(gzip.compress(json.dumps(data,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
def coords(line):return [[round(x,2),round(y,2)] for x,y in line.coords]
def ring(g):return coords(g.exterior)[:-1]
def parts(g):
 if g.geom_type=='Polygon':
  if not g.is_empty:yield g
 else:
  for a in getattr(g,'geoms',[]):yield from parts(a)
def usable(p):
 return p.is_valid and not p.interiors and 48<p.area<17000 and p.length<570 and p.minimum_clearance>.33 and 4<=len(p.exterior.coords)-1<=48
def distribute(rows,lots,roads,local=False):
 houses=[Polygon(p).simplify(.24) for p in lots if len(p)>=4]
 houses=[p for p in houses if usable(p)]
 tree=STRtree(houses)
 ways=[(label or 'Street',LineString(points),width) for label,points,width in roads if len(points)>1]
 road=STRtree([w[1] for w in ways])
 groups=[];seeded=set()
 def seed(p,space):
  key=(round(p.x/space),round(p.y/space))
  if key in seeded:return
  seeded.add(key);groups.append(p)
 old=[Polygon(row[2]).buffer(0) for row in rows if row[2]]
 # Recover the centre lines of small gridded gaps before carving new frontages.
 available=union_all([p.buffer(.49,join_style='mitre') for p in old]).buffer(-.5,join_style='mitre')
 for j in road.query(available):
  label,line,width=ways[j]
  if not line.intersects(available):continue
  # Adaptive density. Roads bordered by villas get shorter, opposing-side slices.
  for part in getattr((section:=line.intersection(available)),'geoms',[section]):
   if part.geom_type!='LineString' or part.length<11:continue
   fills=len(tree.query(part,predicate='dwithin',distance=32))
   step=32 if fills>=3 else 53 if fills else 177 if width>=8 else 129
   count=max(1,round(part.length/step))
   for i in range(count):seed(part.interpolate((i+.5)/count,normalized=True),16 if fills else 58)
 for p in old:
  # Extra field anchors bound the reach of rural road strips.
  if local and p.area>11000 and p.centroid.distance(ways[road.nearest(p.centroid)][1])>76:seed(p.representative_point(),166)
 if len(groups)<2:return []
 # Cell walls run perpendicular to adjacent road samples. Reserve whole home footprints.
 cells=voronoi_polygons(MultiPoint(groups),extend_to=available,ordered=True).geoms
 answer=[]
 for center,cell in zip(groups,cells):
  j=road.nearest(center);label,line,width=ways[j]
  patch=cell.intersection(available)
  for piece in parts(patch):
   if piece.area<240:continue
   polygon=piece
   reserve=[]
   for i in tree.query(piece,predicate='intersects'):
    house=houses[i]
    if not piece.covers(house.centroid) or house.area>9200:continue
    if not available.covers(house) or not piece.buffer(14).covers(house):continue
    reserve.append(house)
   claimed=[houses[i] for i in tree.query(piece,predicate='intersects') if not piece.covers(houses[i].centroid) and houses[i].area<=9200]
   if claimed:polygon=polygon.difference(union_all(claimed))
   if reserve:polygon=polygon.union(union_all(reserve))
   for p in parts(polygon):
    if p.area<240 or p.interiors:continue
    p=p.simplify(.23)
    homes=[b for b in reserve if p.buffer(.3).covers(b)]
    homes.sort(key=lambda h:h.centroid.distance(center))
    if not homes and (not local or p.area<1220):continue
    if len(p.exterior.coords)>118 or not Polygon(ring(p)).is_valid:continue
    primary=homes[0] if homes else None
    pin=(primary or p).representative_point()
    other=[ring(h) for h in homes[1:]]
    if local:
     paths=[]
     for s in getattr((seg:=line.intersection(p.buffer(4))),'geoms',[seg]):
      if s.geom_type=='LineString' and s.length>2:paths.append([label,coords(s.simplify(.5))])
     answer.append([label[:35]+' · '+str(len(answer)+1),coords(pin)[0],ring(p),ring(primary) if primary else None,label[:35],other,paths])
    else:answer.append([label[:35]+' · '+str(len(rows)+len(answer)+1),ring(primary),ring(p),other])
 return answer
data=read('malmo');src=[r[:5] for r in read('infill')[:4722]]
new=distribute(src,data['buildings'],[(n,a,w) for _,n,w,a in data['roads'] if n],True)
ids={tuple(row[1]) for row in src}
for row in src:row.extend([[],[],True])
for row in new:
 while tuple(row[1]) in ids:row[1][0]=round(row[1][0]+.1,1)
 ids.add(tuple(row[1]))
print('Malmö',len(new),sum(bool(r[5]) for r in new),flush=True)
save('infill',src+new)
for name in ['city-maps']:
 data=read(name)
 for code,c in (data.items() if name=='city-maps' else [('SE0',data)]):
  key='extra' if code=='SE0' else 'areas'
  rows=c[key][:c.get('legacyEnd',len(c[key]))]
  start=0 if code=='SE0' else max(7,int(.52*len(rows)))
  c['legacyStart']=start;c['legacyEnd']=len(rows)
  new=distribute(rows[start:],c['lots'],[(n,a,5) for n,a in c['roads']])
  print(code,len(rows),len(new),flush=True)
  c[key]=rows+new
 save(name,data)
