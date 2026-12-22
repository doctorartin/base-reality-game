import json,base64,zipfile,subprocess,io,tempfile,shutil
from pathlib import Path
p=Path('studio/neptunigatan')
with tempfile.TemporaryDirectory() as work:
 z=zipfile.ZipFile(io.BytesIO(base64.b64decode(json.loads(Path('src/neptuni.json').read_bytes())['kit'])))
 z.extractall(work)
 for f in p.glob('*.json'):shutil.copy(f,work)
 subprocess.run(['python','export.py'],check=True,cwd=work)
 shutil.copy(next(Path(work).glob('3D*.zip')),p/'junction.zip')
