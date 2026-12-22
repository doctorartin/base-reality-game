"""Generate selectable Malmö streets. Inputs are the ODbL extracts pinned in README."""
import json,gzip,sys,re,math
from pathlib import Path
from shapely import Polygon,LineString,Point,box,STRtree,union_all
from shapely.geometry import shape
from shapely.ops import polygonize
from shapely.affinity import affine_transform
from collections import Counter
import shapely
root=Path(sys.argv[1])
def read(name):return json.loads((root/name).read_bytes())
def xy(lon,lat):
 e=(lon-12.99891)*63000;n=(lat-55.60888)*111320
 return round(.275*e-.961*n-15,1),round(-.961*e-.275*n+25,1)
def project(a):return affine_transform(a,[.275*63000,-.961*111320,-.961*63000,-.275*111320,*xy(0,0)])
def split(a):return [p for p in getattr(a,'geoms',[a]) if p.geom_type=='Polygon']
def points(g):return [[round(x,2),round(y,2)] for x,y in g.coords]
def ring(g):return points(g.exterior)[:-1]
def write(name,obj):Path('src/'+name+'.gz').write_bytes(gzip.compress(json.dumps(obj,separators=(',',':'),ensure_ascii=False).encode(),mtime=0))
region=box(-3900,-8400,9200,6900)
land=project(shape(read('land.json')['features'][0]['geometry'])).buffer(0).intersection(region).simplify(.9)
foot=[];maps=[];names=[]
for f in read('foot.json')['features']:
 for a in split(project(shape(f['geometry'])).buffer(0)):
  if a.area<25 or not a.intersects(region):continue
  maps.append(ring(a.simplify(1)))
  if 125<a.area<15500 and a.length<630 and max(a.bounds[2]-a.bounds[0],a.bounds[3]-a.bounds[1])<178:
   g=a.simplify(1.45)
   if g.is_valid and not g.interiors and 4<=len(ring(g))<=22 and g.minimum_clearance>.5:
    foot.append(g);names.append(f['properties'].get('name',''))
ways=[];roads=[];residential=[];labels=[];named=[]
for f in read('roads.json')['elements']:
 t=f['tags'];typ=t.get('highway')
 if t.get('service') in ('driveway','parking_aisle'):continue
 line=LineString([xy(pt['lon'],pt['lat']) for pt in f['geometry']])
 if not line.intersects(region) or line.length<1:continue
 title=t.get('name','')
 w={'motorway':12,'primary':10,'secondary':9,'tertiary':8,'service':3}.get(typ,5)
 roads.append([f['id'],title,w,points(line.simplify(.65))])
 if typ=='service':continue
 ways.append(line)
 if title:
  named.append(line);labels.append(title)
  if typ in ('residential','living_street'):residential.append(line)
write('malmo',dict(roads=roads,land=[ring(p) for p in split(land)],buildings=maps))
meta=json.load(open('src/districts.json'))
reserved=[Polygon(meta[k][0]) for k in ['core','post']+[item['id'] for item in meta['districts']]]
import ast;canals=ast.literal_eval(re.search('const canals = (.*?\n\\])',Path('src/map.js').read_text(),re.S)[1])
cut=union_all(reserved+[box(425,-338,520,-248)]+[LineString(line).buffer(13.5) for line in canals])
lots=STRtree(foot);near=STRtree(named);res=STRtree(residential)
features=[];counts=Counter({item["label"]:1 for item in meta["districts"]})
def emit(p,anchor,name):
 if not p.is_valid or p.interiors:return
 pin=anchor.representative_point() if anchor is not None else p.representative_point()
 road=near.nearest(pin)
 if pin.distance(named[road])>200:return
 label=name if name and len(name)<37 else labels[road]
 counts[label]+=1
 if counts[label]>1:label+=' · '+str(counts[label])
 features.append([label,points(pin)[0],ring(p),ring(anchor) if anchor is not None else None,labels[road]])
# Merge the publicly rendered canal strip with the station highlight only in the map.
# Partition occupied land along road centre lines. Keep complete mapped buildings.
for cell in polygonize(union_all(ways)):
 if cell.area<3200 or cell.area>280000:continue
 for p in split(cell.intersection(land).difference(cut)):
  if p.area<3200 or p.interiors:continue
  candidates=[i for i in lots.query(p,predicate='contains') if foot[i].distance(p.boundary)>1.5]
  if candidates:
   i=max(candidates,key=lambda i:(1.35 if names[i] else 1)*min(foot[i].area,3600)/(1+foot[i].distance(p.centroid)/75))
   emit(p,foot[i],names[i])
  elif p.area>5500 and p.distance(res.geometries[res.nearest(p)])<1 and max(p.bounds[2]-p.bounds[0],p.bounds[3]-p.bounds[1])<205 and not len(lots.query(p,predicate='intersects')):
   emit(p,None,'')
# Fill remaining old town lots with whole buildings and a modest street setback.
used=union_all([Polygon(row[2]) for row in features if abs(row[1][0])<1300 and abs(row[1][1])<1200]+[cut])
for i in sorted(lots.query(box(99,-750,830,500)),key=lambda i:-foot[i].area):
 g=foot[i]
 if g.area<420 or g.intersects(used):continue
 a=g.envelope.buffer(12,join_style='mitre').difference(used).intersection(land)
 for p in split(a):
  if p.area>=2400 and p.contains(g) and p.boundary.distance(g)>1 and not p.interiors:
   emit(p,g,names[i]); used=used.union(p)
features.sort(key=lambda f:math.hypot(*f[1]))
write('malmo-areas',features)
print(len(features),sum(bool(f[3]) for f in features),len(roads),len(maps))
for f in features[:18]:print(f[0],f[1],bool(f[3]))
