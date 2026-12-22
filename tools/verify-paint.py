"""Check actual shipped crossing triangles, including their edge midpoints."""
import base64, json, zipfile, struct
from pathlib import Path
road=json.loads(Path('src/neptuni.json').read_bytes())['geometry']['road']
def contains(tri, x, z):
    sides=[(c-a)*(z-b)-(d-b)*(x-a) for (a,b),(c,d) in zip(tri,tri[1:]+tri[:1])]
    return min(sides)>=-.001 or max(sides)<=.001
with zipfile.ZipFile('studio/neptunigatan/junction.zip') as package:
    parts=json.loads(package.read('scene.json'))['art']['parts']
count=0
for name,payload,rule in parts:
    if name!='solid' or rule: continue
    pts=struct.iter_unpack('<5f3B',base64.b64decode(payload))
    for tri in zip(pts,pts,pts):
        if not all(.044<pt[1]<.079 and pt[5:]==(239,236,225) for pt in tri):continue
        for a,b in zip(tri,tri[1:]+tri[:1]):
            for x,z in [(a[0],a[2]),((a[0]+b[0])/2,(a[2]+b[2])/2)]:
                assert any(contains(face,x,z) for face in road),(x,z)
        count+=1
assert count>40,count
print('PASS',count,'paint triangles on asphalt')
