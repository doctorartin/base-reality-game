"""Upgrade shipped archives in-place without changing any geometry, images or policy records."""
from pathlib import Path
import base64,json,zipfile,io,hashlib
guide=Path('src/view-checklist.md').read_text()
gate=Path('src/photo-review.js').read_text().split('`')[1]
def apply(text):
 if text.startswith(guide): return text
 text='\n'.join(line for line in text.splitlines() if not line.startswith(('## Visual references','Attach this Build Kit ZIP','AI, check the exact','Respect imagery usage','Proceed with published evidence')))
 return guide+'\n'+text.strip()+'\n'
def patch(data,post=False):
 src=zipfile.ZipFile(io.BytesIO(data))
 buf=io.BytesIO()
 with zipfile.ZipFile(buf,'w') as z:
  for info in src.infolist():
   name=info.filename;b=src.read(info)
   if name in ['PROMPT.md','CONTRACT.md']:b=apply(b.decode()).encode()
   if name=='export.py' and b'verify_photo_review' not in b:
    assert b'from __future__' not in b
    b=gate.encode()+b
    if post:b=b.replace(b'scene=dict(schema=',b'scene=dict(activity=street_activity,schema=')
   z.writestr(info,b)
  if 'PHOTO-REVIEW.md' not in src.namelist():z.writestr(zipfile.ZipInfo('PHOTO-REVIEW.md'),guide,compress_type=8)
 return buf.getvalue()
for n in ['neptuni','shell-scope-kit','ring','frontage-kits']:
 p=Path('src/'+n+'.json')
 d=json.loads(p.read_bytes())
 for entry in (d if type(d)==list else [d] if 'kit' in d else d.values()):
  if not entry.get('kit'):continue
  data=patch(base64.b64decode(entry['kit']),n=='neptuni')
  entry['kit']=base64.b64encode(data).decode()
  entry['prompt']=apply(entry['prompt'])
  if n=='neptuni':print(hashlib.sha256(data).hexdigest())
 p.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':')))
p=Path('studio/quay/Build-Kit-Borshuset-Quay-A.zip')
p.write_bytes(patch(p.read_bytes()))
