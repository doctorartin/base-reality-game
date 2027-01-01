"""Pack only reviewed public files. Reuse the game's asset bytes for large ZIP entries."""
from pathlib import Path
from base64 import b64encode
from io import BytesIO
from zipfile import ZipFile, ZipInfo, ZIP_STORED, ZIP_DEFLATED
import json, hashlib, re

bundle = Path('dist/game.js').read_bytes()
archive = BytesIO()
ranges = []
files = Path('tools/source-files.txt').read_text().splitlines()
assert files == sorted(set(files))
district = {'src/playable.js'} | {str(p) for p in Path('src/malmo').iterdir()
    if p.suffix in ('.js','.gz','.json') and not p.name.startswith('push5')}
assert not (district-set(files)), f'Missing Malmö source: {sorted(district-set(files))}'
people = {str(p) for p in Path('src/human').glob('*.js')}
assert people and not (people-set(files)), f'Missing character source: {sorted(people-set(files))}'
rooms = {str(p) for p in Path('src/rooms').glob('*.js')}
assert rooms and not (rooms-set(files)), f'Missing interior source: {sorted(rooms-set(files))}'
creator = {'worker/creator.js','drizzle/0002_creator.sql'} | {str(p) for p in Path('src/creator').iterdir() if p.suffix in ('.js','.gz')}
assert not (creator-set(files)), f'Missing creator source: {sorted(creator-set(files))}'
forbidden = re.compile(r'(^|/)(\.|dist/|covers/|node_modules/|owner\.sha256|photo-review\.json)')
with ZipFile(archive, 'w') as z:
    for name in files:
        p = Path(name)
        if name != '.gitignore' and forbidden.search(name):
            raise ValueError(name)
        if not p.is_file() or p.is_symlink() or p.resolve() != Path.cwd() / p or p.is_absolute():
            raise ValueError(name)
        data = p.read_bytes()
        encoded = b64encode(data) if len(data) >= 16000 else b''
        at = bundle.find(encoded) if encoded else -1
        asset = p.stem if name in ('src/creator/registry.gz','src/creator/context.gz') else None
        if name == 'src/creator/cities.gz':
            asset = 'cityIndex'
        if name == 'src/malmo/street-offers.gz':
            asset = 'streetOffers'
        if name == 'src/creator/geographic-guides.gz':
            asset = 'geography'
        entry = ZipInfo('malmo-junction/' + name)
        z.writestr(entry, data, compress_type=ZIP_STORED if at >= 0 or asset else ZIP_DEFLATED)
        if asset:
            ranges.append((archive.tell()-len(data),archive.tell(),[0,len(encoded),asset]))
            continue
        if at >= 0:
            # JS slice uses UTF-16 code units, even for an otherwise ASCII bundle.
            at = len(bundle[:at].decode('utf-8').encode('utf-16-le')) // 2
            ranges.append((archive.tell()-len(data),archive.tell(),[at,len(encoded)]))
raw = archive.getvalue()
parts = []
cursor = 0
for start, stop, pair in ranges:
    parts.extend([b64encode(raw[cursor:start]).decode(),pair])
    cursor = stop
parts.append(b64encode(raw[cursor:]).decode())
print(json.dumps(dict(parts=parts,size=len(raw),hash=hashlib.sha256(raw).hexdigest())))
