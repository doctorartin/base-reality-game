"""Pack OSM data into small, deterministic, disjoint build candidates. See README.md."""
from shapely import Polygon,LineString,box,STRtree,union_all
from shapely.ops import polygonize
import json,gzip,sys,ast,re,math
from pathlib import Path
src=Path('src')
def read(name):return json.loads(gzip.decompress((src/(name+'.gz')).read_bytes()))
def save(name,data):(src/(name+'.gz')).write_bytes(gzip.compress(json.dumps(data,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
def coords(line):return [[round(x,1),round(y,1)] for x,y in line.coords]
def ring(g):return coords(g.exterior)[:-1]
def parts(g):
 if g.geom_type=='Polygon':
  if not g.is_empty:yield g
 else:
  for a in getattr(g,'geoms',[]):yield from parts(a)
def usable(p):
 return p.is_valid and not p.interiors and 60<p.area<17000 and p.length<580 and p.minimum_clearance>.65 and 4<=len(p.exterior.coords)-1<=21
def patches(land,exclude,buildings,roads,step=132,allow_empty=False):
 tree=STRtree(buildings);taken=STRtree(exclude)
 labels=[t for t,g in roads if t];named=[g for t,g in roads if t];near=STRtree(named)
 l,t,r,b=land.bounds
 patches=[]
 for x in range(math.floor(l),math.ceil(r),step):
  for y in range(math.floor(t),math.ceil(b),step):
   cell=box(x,y,x+step,y+step)
   clips=[exclude[i] for i in taken.query(cell,predicate='intersects')]
   area=land.intersection(cell)
   if clips:area=area.difference(union_all(clips))
   for g in parts(area):
    if g.area<420:continue
    for p in parts(g.buffer(-.35,join_style='mitre')):
     if p.interiors or p.area<410 or len(ring(p))>95:continue
     candidates=[buildings[i] for i in tree.query(p,predicate='contains') if buildings[i].distance(p.boundary)>1]
     anchor=max(candidates,key=lambda a:a.area,default=None)
     if anchor is None and (not allow_empty or p.area<1550 or p.buffer(-9).is_empty):continue
     pin=(anchor if anchor is not None else p).representative_point()
     j=near.nearest(pin)
     if j is None or pin.distance(named[j])>170:continue
     line=ring(p)
     if not Polygon(line).is_valid:continue
     label=labels[j][:35]
     patches.append([label,coords(pin)[0],line,ring(anchor) if anchor is not None else None,label])
 return patches
def local():
 data=read('malmo')
 shapes=json.loads((src/'districts.json').read_text())
 masks=[Polygon(shapes[k][0]).buffer(0) for k in ['core','post']+[item['id'] for item in shapes['districts']]]
 masks.extend(Polygon(row[2]).buffer(0) for row in read('malmo-areas'))
 masks.append(Polygon(json.loads(re.search('rings:(.*),\n',(src/'rundelen.js').read_text())[1])[0]))
 canals=ast.literal_eval(re.search('const canals = (.*?\n\\])',(src/'map.js').read_text(),re.S)[1])
 masks.extend(LineString(a).buffer(13.6) for a in canals)
 land=union_all([Polygon(a).buffer(0) for a in data['land']])
 buildings=[Polygon(a) for a in data['buildings'] if len(a)>3]
 rows=patches(land,masks,[p for p in buildings if usable(p)],[(n,LineString(a)) for _,n,w,a in data['roads']],144,True)
 rows.sort(key=lambda row:math.hypot(*row[1]))
 for i,row in enumerate(rows):row[0]+=' · M'+str(i+1)
 print('Malmö',len(rows),sum(bool(row[3]) for row in rows),flush=True)
 save('infill',rows)
if __name__=='__main__':local()
import osmium as o,hashlib
class Extract(o.SimpleHandler):
 def __init__(self):super().__init__();self.b=[];self.r=[];self.w=[]
 def way(self,w):
  if 'building' in w.tags and w.is_closed():d=self.b
  elif 'highway' in w.tags:d=self.r
  elif w.tags.get('natural')=='water' or 'waterway' in w.tags:d=self.w
  else:return
  pts=[(n.lon,n.lat)for n in w.nodes if n.location.valid()]
  if len(pts)>1:d.append([w.tags.get('name',''),pts])
def abroad(root):
 maps={}
 for code,name,country,lon,lat,url,sha in json.loads(Path(__file__).with_name('city-inputs.json').read_text()):
  path=root/url.split('/')[-1]
  if hashlib.sha256(path.read_bytes()).hexdigest()!=sha:raise ValueError(f'Unexpected extract {path}')
  f=Extract()
  f.apply_file(str(path),locations=True,idx='flex_mem')
  data=[f.b,f.r,f.w]
  mx=round(111320*math.cos(math.radians(lat)))
  def xy(x,y):return round((x-lon)*mx,1),round((lat-y)*111320,1)
  frame=box(-636,-636,636,636)
  lots=[];roads=[];water=[]
  for i,lines in enumerate(data):
   for label,pts in lines:
    if abs(pts[0][0]-lon)*mx>1200 or abs(pts[0][1]-lat)*111320>1200:continue
    a=[xy(x,y) for x,y in pts]
    if i==1:
     for line in [LineString(a).intersection(frame)]:
      for g in getattr(line,'geoms',[line]):
       if g.geom_type=='LineString' and g.length>8:roads.append([label,g.simplify(1)])
    elif len(a)>=4 and a[0]==a[-1]:
     p=Polygon(a).simplify(.85)
     if p.is_valid and p.area>30 and p.intersects(frame):
      if i==0:lots.append(p)
      else:water.append(p)
  cells=patches(frame,water,[p for p in lots if usable(p)],roads,94)
  cells.sort(key=lambda c:math.hypot(*c[1]))
  print(name,len(lots),len(roads),len(cells),flush=True)
  if len(cells)<4:continue
  maps[code]=dict(row=[code,name,country,lon,lat],mx=mx,areas=[[c[0]+' · '+str(i+1),c[3],c[2]] for i,c in enumerate(cells)],lots=[ring(p) for p in lots],roads=[[label,coords(g)] for label,g in roads],water=[[ring(p)] for p in water])
 save('city-maps',maps)
if __name__=='__main__' and len(sys.argv)>1:abroad(Path(sys.argv[1]))
