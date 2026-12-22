"""Audit an unmodified *local build* of a kit, including offline error paths.

Use a fresh output from district-test.mjs or form-test.mjs, never a package
downloaded from a contributor. No provider, network refresh or credentials.
"""
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from unittest.mock import patch
import urllib.request
import zipfile

src=Path(__file__).resolve().parent
kit=Path(sys.argv[1]).resolve()/'kit.zip'
viewer=(src/'inspect-draft.py').read_text()
check=(src.parent.parent/'src/creator/contract.js').read_bytes()

def probe(*args,code=0,env=None):
    cmd=[sys.executable,*args]
    p=subprocess.run(cmd,capture_output=True,text=True,env=env,timeout=240)
    msg=(p.stdout+p.stderr).strip()
    if p.returncode!=code:raise AssertionError((cmd,p.returncode,msg[-500:]))
    return msg

def test(root):
    with zipfile.ZipFile(kit) as z:
        names=z.namelist()
        assert len(names)==len(set(names))
        assert not any(name.startswith('/') or '..' in Path(name).parts for name in names)
        assert not any(name.endswith(('.webp','.jpg','.png','.env','.sha256')) for name in names)
        z.extractall(root)
    os.chdir(root)
    stamp=json.loads(Path('release.json').read_text())
    assert Path('contract.mjs').read_bytes()==check
    text=Path('view-draft.py').read_text()
    assert '\n'.join(r if not r.startswith('STAMP = {') else '# STAMP RELEASE HERE'
                     for r in text.splitlines())==viewer.rstrip()
    tag=json.loads(next(l.split(' = ',1)[1] for l in text.splitlines() if l.startswith('STAMP = {')))
    assert tag=={k:stamp[k] for k in ('basis','hashes','sizes')}
    assert Path('preflight.py').read_text()==("import runpy, sys\nsys.argv.insert(1, '--preflight')\nrunpy.run_path('view-draft.py',run_name='__main__')\n")
    # Execute only the local test source after comparing all shipped code.
    ns={'__name__':'local_checks'}
    exec(compile(viewer,'inspect-draft.py','exec'),ns)
    ns['STAMP']=tag
    with patch('urllib.request.build_opener',side_effect=AssertionError('unexpected network')):
        old=ns['local_release'](stamp)
    assert 'PASS preflight' in probe('preflight.py')
    for key in old:
        p=Path('viewer')/(key+'.gz')
        before=p.read_bytes()
        try:
            p.write_bytes(before[:45])
            assert p.as_posix() in probe('preflight.py',code=1)
        finally:p.write_bytes(before)
    assert 'Playwright' in probe('-S','preflight.py',code=1)
    assert 'No Chromium' in probe('preflight.py',code=1,env=dict(os.environ,CHROMIUM=str(root/'absent')))
    chrome=shutil.which(os.environ.get('CHROMIUM','chromium'))
    if chrome:
        wrapper=root/'no-webgl'
        wrapper.write_text('#!/bin/sh\nexec "$REAL_BROWSER" --disable-webgl "$@"\n')
        wrapper.chmod(0o700)
        fail=probe('preflight.py',code=1,env=dict(os.environ,CHROMIUM=str(wrapper),REAL_BROWSER=chrome))
        assert 'WebGL 2 unavailable' in fail,fail[:350]
    else:print('NOT RUN Chromium --disable-webgl fixture requires CHROMIUM or chromium on PATH')
    print('PASS pinned resources, offline preflight and dependency errors')
    # Deliberately different fixture, delivered by a fake in-process opener.
    # Proves version selection and independent hash checks, not connectivity.
    origin=next(iter(ns['HOSTS']))
    stamp['origin']=origin
    fresh={**old,'style.css':old['style.css']+b'\n/* mock newer release */'}
    digest=ns['digest']
    data={'basis':dict(tag['basis'],source=digest(b'control')),
          'hashes':{k:digest(x) for k,x in fresh.items()},
          'sizes':{k:len(x) for k,x in fresh.items()},'parts':{},'reference':{}}
    files={}
    for k,value in fresh.items():
        data['parts'][k]=[]
        for n,i in enumerate(range(0,len(value),1500000)):
            block=value[i:i+1500000]
            key=digest(block)
            data['parts'][k].append([i,i+len(block),len(block),key])
            files[origin+'/api/creator/bytes/'+key+'/'+k+'/'+str(n)]=block
    files[origin+'/api/creator/core']=json.dumps(data).encode()
    class Client:
        def open(self,url,timeout):
            assert url in files
            reply=io.BytesIO(files[url])
            reply.status=200
            return reply
    with patch('urllib.request.build_opener',return_value=Client()):
        result,ver=ns['refresh'](stamp)
        assert result==fresh and ver!=tag['basis']
        assert old==ns['local_release'](stamp)
        files[next(iter(files))]=b'incomplete'
        try:ns['refresh'](stamp)
        except ValueError as e:assert 'failed verification' in str(e)
        else:raise AssertionError('Incomplete remote accepted')
    print('PASS explicit refresh fixture, mismatch blocked, original untouched')
    # Suppressed probes cannot produce a positive visual report.
    for name in ['site.json','work.json']:
        assert Path(name).is_file()
    shutil.copyfile('work.json','place.br.json')
    probe('view-draft.py','--report',code=2)
    result=json.loads(Path('views/quality.json').read_text())
    assert result['evidence']=='incomplete' and result['visual']=='requires human comparison',result
    assert 'unverified' in result['desktop']['captures'] and 'unverified' in result['touch emulation']['input']
    stationary={'inside':False,'phase':'foot','support':None,'local':[4,0],'seat':False,'primary':'Sit'}
    hold={'input':['primary'],'before':stationary,'state':stationary}
    still={'input':['forward',6],'before':stationary,'state':stationary}
    label={'input':['expect','primary','Sit'],'asserted':True,'state':stationary}
    assert ns['verify_actions']([hold,still,label])==(0,[])
    moved={**still,'state':{**stationary,'local':[6.7,0]}}
    sit={'input':['expect','seat',True],'asserted':True,'state':{**stationary,'seat':True}}
    assert ns['verify_actions']([moved,hold,sit])==(2.7,[['primary','seat',True]])
    assert ns['verify_actions']([hold,{'input':['mark',0,2,0]},sit])==(0,[])
    print('PASS missing desktop/touch evidence remains unverified',kit.stat().st_size,'kit bytes')

if __name__=='__main__':
    base=Path.cwd()
    with tempfile.TemporaryDirectory() as d:
        try:test(Path(d))
        finally:os.chdir(base)
