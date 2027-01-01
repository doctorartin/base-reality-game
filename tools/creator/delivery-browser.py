"""Opt-in upload via the production UI and returned kit client, with real
Web Crypto and isolated SQLite. Browser and sender transport both go straight
to the local compiled Worker. No credentials in screenshots or log output."""
import base64, contextlib, importlib, io, json, os, re, runpy, subprocess, sys, tempfile, time, urllib.error, zipfile
from pathlib import Path
from unittest.mock import patch
import browser as h

geo=importlib.import_module('geographic-browser')
j=geo.journey
host='https://base-reality-hud.claynoodle64.chatgpt.site'
def request(r):
    assert r.full_url==host+'/api/creator/receive' and r.method=='POST'
    headers={k.lower():v for k,v in r.header_items()}
    assert set(headers)=={'x-br-stage','x-br-scope','content-type','x-br-sender','x-br-signature'}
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
        with patch('urllib.request.build_opener',return_value=Stub()),patch.object(sys,'argv',['deliver.py',stage]),contextlib.redirect_stdout(out):
            try:
                runpy.run_path(str(path/'deliver.py'),run_name='__main__')
                ok=True
            except SystemExit:ok=False
    finally:os.chdir(old)
    assert 'brw_' not in out.getvalue() and 'brr_' not in out.getvalue()
    assert ok==expected,(stage,out.getvalue()[-180:])
def inspect(s):
    s.p.wait_for_function("() => !!document.querySelector('.return-panel')",polling=80,timeout=50000)
    if not s.e("document.querySelector('.return-panel').open"):s.click('.return-panel summary')
def poll(s,word):
    inspect(s)
    s.click('#checkReturn')
    s.p.wait_for_function("w => document.querySelector('.return-panel')?.innerText.includes(w)",arg=word,polling=100,timeout=24000)
def unzip(archive,path):
    with zipfile.ZipFile(io.BytesIO(archive)) as z:
        assert z.testzip() is None
        assert 'token' not in z.read('manifest.json').decode()
        assert 'deliver.py started' in z.read('START.md').decode()
        key=json.loads(z.read('delivery.json'))['token'].encode()
        assert key.startswith(b'brw_') and len(key)>128
        for name in z.namelist():
            if name=='delivery.json':continue
            data=z.read(name)
            assert key not in data and not re.search(rb'brr_[a-f0-9]{64}',data)
        z.extractall(path)
    subprocess.run(['node','start.mjs'],cwd=path,capture_output=True,check=True)
    return json.loads((path/'site.json').read_text())
def create(s):
    s.main('/?qa=owner&returnTest=1&create=area#at='+geo.road_pin)
    geo.ready(s)
    assert s.at('#allowReturn').count()==1 and not s.at('#allowReturn').is_checked()
    s.shot('pilot',False)
    s.click('#allowReturn')
    assert s.at('#allowReturn').is_checked()
    s.click('#kitButton')
    s.at('#downloadAgain').wait_for(timeout=90000)
    assert s.at('.return-panel').count(),s.at('#sheetContent').inner_text()[:460]
    data=j.download(s,'#downloadAgain')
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
        if q.post_data_buffer and any(t in q.post_data_buffer for t in (b'brw_',b'brr_')):bad.append('body')
    s.ctx.on('request',audit)
    data=create(s)
    site=unzip(data,path)
    sender(path,'started')
    poll(s,'Build started')
    assert s.at('#uploadFinished').is_visible() and s.at('#stepAI').get_attribute('aria-expanded')=='true'
    assert not s.at('#externalKit').count() and not j.values(s)[0].get('zipConfirmed')
    s.shot('building',False)
    s.click('#revokeReturn')
    s.click('#keepReturn')
    poll(s,'Build started')
    s.click('#revokeReturn')
    s.click('#confirmRevoke')
    s.at('#renewReturn').wait_for(state='attached')
    sender(path,'checking',False)
    inspect(s)
    replacement=j.download(s,'#renewReturn')
    assert 'brw_' in replacement.decode() and 'brr_' not in replacement.decode()
    assert j.download(s,'#downloadAgain')==data
    sender(path,'started',False)
    (path/'delivery.json').write_bytes(replacement)
    sender(path,'started')
    sender(path,'checking')
    poll(s,'Validating')
    h.log('PASS progress, cancel revoke, revoke, renew and byte-identical ZIP')
    # Close the entire tab. In a regular browser the original key is
    # non-extractable and remains local in the IndexedDB object store.
    s.p.close()
    subprocess.run(['node','start.mjs','finish'],cwd=path,capture_output=True,check=True)
    raw=(path/'place.br.json').read_bytes()
    assert raw==(path/json.loads((path/'manifest.json').read_text())['output']).read_bytes()
    sender(path,'deliver')
    sender(path,'deliver')
    stranger(s,site)
    s.new_tab()
    s.p.set_viewport_size(dict(width=390,height=594))
    s.main('/?qa=owner')
    # Hold a real response while the same receipt is redrawn. In a slow
    # browser the registry, map and kit check can settle in any order.
    delayed='--delayed' in sys.argv
    if delayed:
        s.e('''() => {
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
        }''')
    s.click('#buildMode')
    if delayed:
        s.p.wait_for_function('()=>!!window.releaseReceipt',polling=80,timeout=50000)
        s.click('#stepKit')
        s.p.wait_for_timeout(800)
        s.e('()=>window.releaseReceipt()')
    s.at('#confirmPreview').wait_for(timeout=35000 if delayed else 70000)
    if delayed:
        assert 1<=s.e('nReceiptReads')<=2
        h.log('PASS replacing a waiting sheet preserves exactly one checked result without a poll storm')
    assert 'Preview ready' in s.at('#sheetContent').inner_text()
    assert not bad
    s.shot('direct-confirm',False)
    saved=j.values(s)
    assert len(saved)==2
    sender(path,'deliver',False)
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
