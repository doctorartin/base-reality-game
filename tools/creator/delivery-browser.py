"""Private upload via the production UI and returned kit client, with real
Web Crypto and isolated SQLite. Browser and sender transport both go straight
to the local compiled Worker. No credentials in screenshots or log output."""
import base64, contextlib, importlib, io, json, os, re, runpy, subprocess, sys, tempfile, time, urllib.error, urllib.request, zipfile
from pathlib import Path
from unittest.mock import patch
import browser as h

geo=importlib.import_module('geographic-browser')
j=geo.journey
host='https://base-reality-hud.claynoodle64.chatgpt.site'
def request(r):
    assert r.full_url==host+'/api/creator/receive' and r.method=='POST'
    headers={k.lower():v for k,v in r.header_items()}
    allowed={'x-br-stage','x-br-scope','content-type','x-br-sender','x-br-signature'}
    if 'x-br-completion' in headers:
        assert headers['x-br-stage']=='deliver' and headers['x-br-completion'].startswith('100.')
        allowed.add('x-br-completion')
    assert set(headers)==allowed
    assert not any('brw_' in v or 'brr_' in v for v in headers.values())
    assert b'brw_' not in r.data and b'brr_' not in r.data
    p=h.worker.proc
    p.stdin.write(json.dumps(dict(url=r.full_url,method=r.method,headers=headers,body=base64.b64encode(r.data).decode()))+'\n')
    p.stdin.flush()
    a=json.loads(p.stdout.readline())
    if a['status']!=200:raise urllib.error.HTTPError(r.full_url,a['status'],'Receipt declined',{},None)
    answer=io.BytesIO(base64.b64decode(a['data']))
    answer.status=200
    return answer
def sender(path,stage,expected=True):
    class Stub:
        def open(self,r,timeout):
            assert timeout<=16
            return request(r)
    old=Path.cwd()
    out=io.StringIO()
    try:
        with patch('urllib.request.build_opener',return_value=Stub()),patch.object(sys,'argv',['deliver.py',*stage.split()]),contextlib.redirect_stdout(out):
            try:
                runpy.run_path(str(path/'deliver.py'),run_name='__main__')
                ok=True
            except SystemExit:ok=False
    finally:os.chdir(old)
    assert 'brw_' not in out.getvalue() and 'brr_' not in out.getvalue()
    assert ok==expected,(stage.split()[0],'unexpected success' if ok else 'sender stopped')
    return out.getvalue()

def receipts(path):
    # A connection or status 200 is not confirmation for a v2 sender.
    # Do not log headers or payloads, even when a test fails.
    import hashlib
    manifest=json.loads((path/'manifest.json').read_text())
    output=path/manifest['output']
    original=output.read_bytes()
    nav=manifest['delivery']['navigation']
    checksum=hashlib.sha256(original).hexdigest()
    stamp=hashlib.sha256(('receipt-2|'+nav+'|'+checksum).encode()).hexdigest()
    url=host+'/?create=area#br-preview-'+nav+'/'+stamp
    ok=dict(ok=True,version=2,status='accepted',checksum=checksum,
        previewUrl=url,homeUrl=host+'/',requiresOriginalBrowser=True,published=False)
    for result in [TimeoutError(),urllib.error.HTTPError('',403,'Denied',{},None),
                   {},{'ok':True},{**ok,'published':True},{**ok,'checksum':'0'*64},
                   {**ok,'previewUrl':url.replace(host,'https://unrelated.invalid')},
                   {**ok,'previewUrl':url+'?extra=1'},ok]:
        calls=[]
        def intercept(req):
            calls.append(True)
            if isinstance(result,Exception):raise result
            response=io.BytesIO(json.dumps(result).encode())
            response.status=200
            return response
        with patch.dict(sender.__globals__,request=intercept):
            message=sender(path,'deliver',result is ok)
        assert len(calls)==1
        assert ('[Open your Base Reality preview]' in message)==(result is ok)
        if result is not ok:
            assert url not in message and 'accepted privately' not in message
            assert '[Import your checked file]('+manifest['delivery']['importUrl']+')' in message
            assert '[Base Reality](' not in message and 'unrelated.invalid' not in message
        else:assert message.strip()=='[Open your Base Reality preview]('+url+')'
    # The helper will not send untested changed bytes, expired keys or
    # a pass with a different geographical binding. Even a failed test
    # restores the same files for the real Worker call below.
    policy=path/'delivery.json'
    key=path/'return.key'
    metadata=policy.read_bytes()
    private=key.read_bytes()
    altered={**json.loads(metadata),'scope':'0'*64}
    for target,data in [(output,original+b' '),(policy,json.dumps(altered).encode()),(key,private[:4]+bytes(8)+private[12:])]:
        saved=target.read_bytes()
        calls.clear()
        try:
            target.write_bytes(data)
            with patch.dict(sender.__globals__,request=intercept):
                sender(path,'deliver',False)
            assert not calls
        finally:target.write_bytes(saved)
    h.log('PASS missing, stale, denied and mismatched receipts, one attempt, wrong bytes and expired key rejected offline')
def signed_start(path,finish=False):
    """The shipped Node entry point and its real Python signing helper.
    Replace only the HTTPS transport with an isolated local request."""
    import shutil
    for name in ['START.md','PROGRESS.md','COMMUNICATION.md']:
        text=(path/name).read_text()
        assert '--report-start' in text and 'every** build percentage' in text
        assert 'finish --return' in text and 'one clickable' in text
    with tempfile.TemporaryDirectory() as td:
        here=Path(td)
        (here/'node').symlink_to(shutil.which('node'))
        # Only this launcher is on PATH for python3. An unavailable
        # launcher fails closed. Neither process has a real HTTP client.
        tool=here/'python3'
        tool.write_text('#!'+sys.executable+' -I\n'+r"""
import io,json,runpy,sys,time,urllib.request
from pathlib import Path
from unittest.mock import patch
tmp=Path(__file__).parent
class Bridge:
    def open(self,req,timeout):
        assert req.method=='POST'
        if sys.argv[-1]=='deliver':
            assert req.data==Path('place.br.json').read_bytes()
            assert req.get_header('X-br-completion').startswith('100.')
        else:assert json.loads(req.data)=={'stage':'started'}
        if (tmp/'bad-receipt').exists():
            response=io.BytesIO(b'{"ok":true,"previewUrl":"https://invalid.example/do-not-forward"}')
            response.status=200
            return response
        obj=dict(headers=dict(req.header_items()),url=req.full_url,data=req.data.decode())
        (tmp/'new').write_text(json.dumps(obj))
        (tmp/'new').replace(tmp/'pending')
        end=time.monotonic()+timeout
        while time.monotonic()<end:
            if (tmp/'done').exists():
                response=io.BytesIO((tmp/'done').read_bytes())
                response.status=200
                return response
            time.sleep(.02)
        raise TimeoutError()
sys.argv=sys.argv[1:]
assert sys.argv in (['deliver.py','started'],['deliver.py','deliver'])
with patch('urllib.request.build_opener',return_value=Bridge()):
    runpy.run_path('deliver.py',run_name='__main__')
""")
        tool.chmod(0o700)
        env=dict(PATH=td)
        def start(args):
            return subprocess.Popen(['node','start.mjs',*args],env=env,cwd=path,
                stdout=subprocess.PIPE,stderr=subprocess.PIPE)
        with start([]) as check:
            out,_=check.communicate(timeout=10)
            assert check.returncode==0 and b'Offline check only' in out and not (here/'pending').exists()
        if finish:
            # Deliberate offline checks and invalid work must never transfer.
            with start(['finish']) as check:
                out,_=check.communicate(timeout=30)
                assert check.returncode==0 and b'Offline validation only' in out
                assert not (here/'pending').exists() and b'#br-preview-' not in out
            # A successful HTTP status cannot substitute for a validated
            # receipt. The output retains the verified file and import link.
            (here/'bad-receipt').touch()
            try:
                saved=(path/'place.br.json').read_bytes()
                with start(['finish','--return']) as bad:
                    out,err=bad.communicate(timeout=30)
                    assert bad.returncode==2 and not err
                    assert b'Private return unconfirmed' in out and b'#br-import-' in out
                    assert not any(t in out for t in (b'#br-preview-',b'invalid.example',b'brw_',b'brr_'))
                    assert saved==(path/'place.br.json').read_bytes() and not (here/'pending').exists()
                    h.log('PASS unverified receipt preserves checked bytes and exact manual import only')
            finally:(here/'bad-receipt').unlink()
            previous=(path/'work.json').read_bytes()
            try:
                (path/'work.json').write_text('{}')
                with start(['finish','--return']) as broken:
                    out,_=broken.communicate(timeout=30)
                    assert broken.returncode and b'#br-preview-' not in out and not (here/'pending').exists()
            finally:(path/'work.json').write_bytes(previous)
        with start(['finish','--return'] if finish else ['--report-start']) as proc:
            until=time.monotonic()+20
            while time.monotonic()<until and proc.poll() is None and not (here/'pending').exists():
                time.sleep(.02)
            assert (here/'pending').exists(),'explicit sender did not attempt its signed request'
            obj=json.loads((here/'pending').read_text())
            req=urllib.request.Request(obj['url'],data=obj['data'].encode(),headers=obj['headers'],method='POST')
            with request(req) as reply:
                assert reply.status==200
                (here/'reply').write_bytes(reply.read())
                (here/'reply').replace(here/'done')
            out,_=proc.communicate(timeout=15)
            assert proc.returncode==0 and b'brw_' not in out and b'brr_' not in out
            if finish:
                m=json.loads((path/'manifest.json').read_bytes())
                raw=(path/m['output']).read_bytes()
                answer=json.loads((here/'done').read_bytes())
                import hashlib
                assert answer['checksum']==hashlib.sha256(raw).hexdigest()
                assert answer['previewUrl'].startswith(host+'/?create=area#br-preview-'+m['delivery']['navigation']+'/')
                assert out.decode().strip()=='[Open your Base Reality preview]('+answer['previewUrl']+')'
                h.log('PASS 100% plus delivery in one request, exact bytes, only the matching link on success')
                return answer['previewUrl']
            assert b'Report acknowledged. started' in out
    h.log('PASS offline inspection, explicit signed start from unmodified kit and local Worker receipt')


def inspect(s):
    if not s.at('#builderInfo').is_visible():s.click('#howToBuild')
    assert s.at('#builderInfoTitle').inner_text()=='How building works'
    assert s.at('#builderFeedback').is_visible()

def receive(s,selector):
    # The tab may have missed the first report while in the provider app.
    s.e("window.dispatchEvent(new Event('focus'))")
    s.at(selector).first.wait_for(timeout=48000)

def unzip(archive,path):
    with zipfile.ZipFile(io.BytesIO(archive)) as z:
        assert z.testzip() is None
        m=json.loads(z.read('manifest.json'))
        assert m['delivery']['enabled'] is True and m['delivery']['publication'] is False
        assert m['delivery']['progress'] is True and m['delivery']['version']==2
        assert 'token' not in json.loads(z.read('delivery.json'))
        assert 'deliver.py deliver' in z.read('START.md').decode()
        key=z.read('return.key')
        assert len(key)>128
        for name in z.namelist():
            if name=='return.key':continue
            data=z.read(name)
            assert key not in data and not re.search(rb'brr_[a-f0-9]{64}|brw_[a-zA-Z0-9+/]{120}',data)
        z.extractall(path)
    subprocess.run(['node','start.mjs'],cwd=path,capture_output=True,check=True)
    return json.loads((path/'site.json').read_text())

def create(s):
    s.main('/?qa=owner&returnTest=1&create=area#at='+geo.road_pin)
    s.p.set_default_timeout(22000)
    label,size,info=geo.ready(s)
    privacy=s.at('#kitPrivacy').inner_text()
    assert ('AI return requires test site access' if s.at('body[data-creator-preview]').count() else 'AI can return') in privacy
    assert s.at('#kitButton').inner_text()=='Download builder kit (.zip)'
    assert size in s.at('#sheetContent').inner_text()
    inspect(s)
    assert s.at('#infoAutomatic').is_checked() and s.at('#infoReports').is_checked()
    s.click('#infoClose')
    s.shot('pilot',False)
    data=j.download(s,'#kitButton')
    s.at('#confirmZIP').wait_for()
    assert 'Did you get the ZIP?' in s.at('#sheetContent').inner_text()
    assert not s.at('.ai-tiles,.return-panel,#checkReturn').count()
    assert s.at('#siteName').inner_text()==label and size in s.at('#mapSheet').inner_text()
    assert '#br-kit-' in s.p.url
    s.shot('zip-question',False)
    assert j.download(s,'#downloadAgain')==data
    assert not j.values(s)[0]['zipConfirmed']
    s.click('#needHelp')
    assert s.at('#infoDownload').is_visible()
    s.click('#infoBack')
    s.click('#confirmZIP')
    assert s.at('.build-steps .complete').count()==1
    assert s.at('.ai-tiles a').count()==2
    assert s.at('#uploadFinished').is_visible() and not s.at('#externalKit').count()
    assert j.values(s)[0]['zipConfirmed']
    s.shot('ai',False)
    return data

def stranger(s,site):
    ctx=s.ctx.browser.new_context(service_workers='block',viewport=dict(width=390,height=594))
    try:
        def local(route):
            if route.request.url==host+'/':return route.fulfill(content_type='text/html',body='<title>Other guest</title>')
            if route.request.url in [host+'/api/creator/delivery',host+'/api/creator/catalog']:return h.worker.respond(route)
            return route.abort()
        ctx.route('**/*',local)
        p=ctx.new_page()
        p.goto(host+'/')
        result=p.evaluate("""async() => {
          const key=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('')
          const answer=await fetch('/api/creator/delivery',{method:'POST',headers:{authorization:'Bearer brr_'+key,
            'x-junction':'16','content-type':'application/json','x-br-test':'1'},body:'{"action":"take"}'})
          const publicIndex=await (await fetch('/api/creator/catalog',{headers:{'x-br-test':'1','x-junction':'16'}})).json()
          return [answer.status,!!(await answer.json()).packet,(await indexedDB.databases()).length,
            publicIndex.places.map(place=>place.selection?.block)]
        }""")
        assert result[:3]==[403,False,0] and site['selection']['block'] not in result[3]
        h.log('PASS second clean browser has no receipt, reader or published entry')
    finally:ctx.close()
def run(s,path):
    bad=[]
    def audit(q):
        if q.url.endswith('/api/creator/delivery'):
            if q.method!='POST' or 'referer' in q.headers or not q.headers.get('authorization','').startswith('Bearer brr_'):
                bad.append('auth')
        elif any(t in str(q.headers) for t in ('brw_','brr_')):bad.append('headers')
        if any(t in q.url for t in ('brw_','brr_')):bad.append('url')
        if any(t in str(q.headers) for t in ('#br-import-','#br-preview-','#br-kit-')):bad.append('link')
        if q.post_data_buffer and any(t in q.post_data_buffer for t in (b'brw_',b'brr_')):bad.append('body')
    s.ctx.on('request',audit)
    data=create(s)
    site=unzip(data,path)
    sender(path,'progress modelling 42 5 18 medium')
    receive(s,'.ai-progress progress')
    assert s.at('.estimate-line').inner_text().split()==['42%','~18','min','left']
    assert s.at('#backWhileBuilding').is_visible() and s.at('#uploadFinished').is_visible()
    assert not s.at('.ai-tiles,#stepAI,#checkReturn,#confirmPreview').count()
    s.shot('building',False)
    inspect(s)
    s.click('#revokeReturn')
    s.click('#keepReturn')
    s.click('#revokeReturn')
    s.click('#confirmRevoke')
    s.at('#renewReturn').wait_for(state='attached')
    sender(path,'checking',False)
    assert j.download(s,'#infoRedownload')==data
    replacement=j.download(s,'#renewReturn')
    assert replacement.startswith(b'BRR2') and b'brw_' not in replacement and b'brr_' not in replacement
    s.click('#infoBack')
    sender(path,'started',False)
    assert 'token' not in json.loads((path/'delivery.json').read_text())
    (path/'return.key').write_bytes(replacement)
    sender(path,'progress delivering 100 2 0 high')
    receive(s,'.ai-progress progress')
    s.p.wait_for_function("() => document.querySelector('.ai-progress progress')?.value===100",timeout=43000)
    assert not s.at('#confirmPreview').count()
    assert s.at('.ai-progress h3').inner_text()=='Waiting for your file'
    assert 'Ask your AI to send the checked .br.json.' in s.at('.ai-progress').inner_text()
    assert not s.at('.estimate-line progress+b,.build-steps .building').count()
    assert s.at('#uploadFinished').is_visible()
    s.shot('report-without-file',False)
    h.log('PASS signed estimate and ETA, cancel revoke, revoke, renew, byte-identical ZIP and no preview from a 100% report')
    # Close the entire tab. In a regular browser the original key is
    # non-extractable and remains local in the IndexedDB object store.
    s.p.close()
    subprocess.run(['node','start.mjs','finish'],cwd=path,capture_output=True,check=True)
    raw=(path/'place.br.json').read_bytes()
    assert raw==(path/json.loads((path/'manifest.json').read_text())['output']).read_bytes()
    receipts(path)
    receipt=sender(path,'deliver')
    assert receipt==sender(path,'deliver')
    href=re.search(r"\[Open your Base Reality preview\]\((https://[^)]+)\)",receipt).group(1)
    assert href.startswith(host+'/?create=area#br-preview-') and not re.search('brw_|brr_|draft=|secret|token',href)
    stranger(s,site)
    s.new_tab()
    s.p.set_viewport_size(dict(width=390,height=594))
    # A user follows the actual receipt from another app with this original
    # browser closed. Neither local ID nor reader goes in the navigation.
    delayed='--delayed' in sys.argv
    if delayed:
        s.p.add_init_script("""(() => {
            const real=window.fetch
            let once=true
            window.nReceiptReads=0
            window.fetch=async (url,init)=>{
                const response=await real(url,init)
                if(url==='/api/creator/delivery'&&JSON.parse(init.body).action==='check'){
                    window.nReceiptReads++
                    if(once){
                        once=false
                        await new Promise(resolve=>window.releaseReceipt=resolve)
                    }
                }
                return response
            }
        })()""")
    s.p.goto(href,wait_until='domcontentloaded',timeout=200000)
    s.ready()
    if delayed:
        s.p.wait_for_function('()=>!!window.releaseReceipt',polling=80,timeout=50000)
        s.at('#howToBuild').wait_for()
        inspect(s)
        s.e('()=>window.releaseReceipt()')
        s.p.wait_for_timeout(1200)
        assert s.at('#builderInfo').is_visible()
        s.click('#infoClose')
    s.at('#confirmPreview').wait_for(timeout=70000)
    if delayed:
        assert 1<=s.e('nReceiptReads')<=2
        h.log('PASS reopening a waiting sheet preserves exactly one checked result without a poll storm')
    assert 'Build received · Preview ready' in s.at('#sheetContent').inner_text()
    assert s.at('.build-steps li.complete').count()==2
    assert not s.at('#uploadFinished,#kitButton,.ai-tiles,#checkReturn').count()
    assert not bad
    s.shot('direct-confirm',False)
    saved=j.values(s)
    assert len(saved)==2
    assert sender(path,'deliver')==receipt
    assert saved[0]['selection']==saved[1]['selection']==site['selection']
    assert saved[0]['build']==saved[1]['build'] and all(saved)
    inspect(s)
    assert j.download(s,'#infoRedownload')==data
    s.click('#infoBack')
    assert s.at('#confirmPreview').is_visible()
    if '--reload' in sys.argv:
        s.p.reload(wait_until='domcontentloaded',timeout=170000)
        s.ready()
        s.at('#confirmPreview').wait_for(timeout=38000)
        assert len(j.values(s))==2
        h.log('PASS reload opens persisted Step 3 for same area with no extra draft')
    geo.mobile.excluded(s)
    h.confirm(s)
    j.play(s)
    h.log('PASS retrieved exact private file on reopen, server copy removed, matched, confirmed, playable')
    if h.P:
        (h.P/'area.json').write_text(json.dumps(site))
        (h.P/'returned.json').write_bytes(raw)
    assert not bad
    geo.mobile.excluded(s)
if __name__=='__main__':
    with h.sync_playwright() as pw,tempfile.TemporaryDirectory() as td:
        h.pw=pw
        h.origin=host
        h.worker=h.Worker()
        h.app=h.instrument(geo.probe)
        b=geo.launch()
        s=geo.mobile.profile(b,True,'--release' in sys.argv)
        try:run(s,Path(td))
        except Exception:
            if not s.p.is_closed():
                s.shot('delivery-failed',False)
                h.log('Panel',s.at('#sheetContent').inner_text(timeout=1200)[:400] if s.at('#sheetContent').is_visible() else 'closed',s.bad[:2])
            raise
        finally:
            s.close()
            b.close()
            h.worker.close()
