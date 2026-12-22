"""Generate compact parcel outlines from the embedded Stockholm map (Shapely 2)."""
import gzip,json,math
from pathlib import Path
from shapely import Polygon, LineString, box, STRtree, union_all
source=Path('src/stockholm.gz')
data=json.loads(gzip.decompress(source.read_bytes()))
water=union_all([Polygon(r[0],r[1:]).buffer(0) for r in data['water']])
reserved=[box(*Polygon(a[1]).bounds).buffer(7,join_style='mitre') for a in data['areas']]
roads=[(name,LineString(line)) for name,line in data['roads'] if name and len(line)>1]
tree=STRtree([p for _,p in roads])
projects=[]
def ring(g):return [[round(x,2),round(y,2)] for x,y in list(g.exterior.coords)[:-1]]
for lot in data['lots']:
 if len(lot)<3:continue
 original=Polygon(lot)
 if not original.is_valid or not 65<=original.area<15000:continue
 p=original
 for tol in [.2,.7,1.3,2.1,3.2]:
  p=original.simplify(tol)
  if len(ring(p))<=20:break
 if not 4<=len(ring(p))<=20 or p.minimum_clearance<.7 or p.length>=520:continue
 q=original.union(p).convex_hull.buffer(2.6,join_style='mitre')
 if not q.is_valid or q.intersects(water) or any(q.intersects(g) for g in reserved):continue
 name,line=roads[tree.nearest(p)]
 if line.distance(p)>110:continue
 reserved.append(q)
 projects.append([name[:35]+' · '+str(len(projects)+1),ring(p),ring(q)])
print('Stockholm projects',len(projects))
data['extra']=projects
source.write_bytes(gzip.compress(json.dumps(data,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
