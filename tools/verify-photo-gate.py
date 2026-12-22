"""No authoring or network access. Exercise the missing-evidence guard on shipped kits."""
from pathlib import Path
from base64 import b64decode
from io import BytesIO
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import json
import subprocess
import sys

def kits():
    for key in ('neptuni','shell-scope-kit','ring','frontage-kits'):
        obj=json.loads(Path('src',key+'.json').read_bytes())
        rows=obj if isinstance(obj,list) else [obj] if 'kit' in obj else obj.values()
        for row in rows:
            if row.get('kit'):
                yield b64decode(row['kit'])
    yield Path('studio/quay/Build-Kit-Borshuset-Quay-A.zip').read_bytes()

count=0
for blob in kits():
    with ZipFile(BytesIO(blob)) as kit, TemporaryDirectory() as work:
        assert kit.read('PROMPT.md').startswith(b'# Required first')
        assert b'wait' in kit.read('PHOTO-REVIEW.md')
        path=Path(work,'export.py')
        path.write_bytes(kit.read('export.py'))
        for confirmation,views in [(None,[]),(False,['test front','test back']),(True,['test front','TEST FRONT'])]:
            if confirmation is not None:
                Path(work,'photo-review.json').write_text(json.dumps(dict(views=views,confirmed=confirmation,activity='busy')))
            check=subprocess.run([sys.executable,path.name],cwd=work,capture_output=True)
            assert check.returncode and b'Stop. Request opposite photos' in check.stderr,check.stderr
        count+=1
print(count,'shipped exporters rejected missing reviews, incomplete uploads and duplicate view descriptions')
