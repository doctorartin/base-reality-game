import sys,json,hashlib,io,zipfile,base64,re
from pathlib import Path
src=json.load(sys.stdin)
path=Path('src/neptuni.json')
d=json.loads(path.read_bytes())
z=zipfile.ZipFile(io.BytesIO(base64.b64decode(d['kit'])))
members={f:z.read(f) for f in z.namelist()}
prompt=members['PROMPT.md'].decode().split('## Street detail pass')[0].strip().replace('No signs or addresses can be supplied.','Use original unsigned artwork or road signs.').replace('The game builds their meshes and the exact roads, pavement and collisions locally.','Compile original facade and street meshes. The game retains the exact ground, roof envelope, entrances and collision joins.').replace('No binary model, external artwork, links','No separate model, external artwork, links')
prompt=prompt+'\n\n'+src['detailGuide']+'\n\n'+src['meshGuide']+'\n'
code=members['export.py'].decode().split('raw=json.dumps(scene')[0].split('# V15 artwork')[0]
code+='# V15 artwork\n'+src['pack']+src['detailPython']+'''
rings=[s['ringXZ'] for s in b['structures']]
facades=[e['facade'] for e in buildings]
entries=[(s['entryEdge'],f['bays'][s['entryEdge']],f['entryBay']) for s,f in zip(b['structures'],facades)]
details=street_details(rings,[f['levels'] for f in facades],entries,b['selectionXZ'])
scene['art']=compile_art(details,rings,facades,entries,True)
save_scene(scene,'3D Package – Neptunigatan street.zip')
'''
members.update(src['artFiles']);members.update(src['detailFiles'])
members.update({'PROMPT.md':prompt,'CONTRACT.md':prompt,'export.py':code})
out=io.BytesIO()
with zipfile.ZipFile(out,'w') as archive:
 for name,data in members.items():archive.writestr(zipfile.ZipInfo(name),data,compress_type=8)
raw=out.getvalue();d['kit']=base64.b64encode(raw).decode();d['prompt']=prompt
path.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':')))
p=Path('verify.mjs')
p.write_text(re.sub(r"(?<=digest\('hex'\),')[0-9a-f]{64}(?='\)\s*assert\(js.includes\(kit\))",hashlib.sha256(raw).hexdigest(),p.read_text()))
print(hashlib.sha256(raw).hexdigest())
