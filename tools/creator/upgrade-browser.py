"""One private mobile origin, two compiled Workers. Arguments: trusted V60 root,
and optionally an independent V60 .br.json. Default to the issued kit's own
output. Only the throwaway browser database is used. No public game calls.
"""
import io,json,sys,os,shutil,subprocess,tempfile,hashlib,zipfile
from pathlib import Path
from urllib.parse import urlparse
import browser as h

def digest(data):return hashlib.sha256(data).hexdigest()
def download(s,selector):
 with s.p.expect_download(timeout=155000) as got:s.click(selector)
 return got.value.path().read_bytes()

def finish_issued_kit(data):
 # Only the test's own locally compiled V60 Worker can issue this ZIP.
 # Do not execute files from an upload or extract arbitrary archive paths.
 with zipfile.ZipFile(io.BytesIO(data)) as z,tempfile.TemporaryDirectory() as td:
  assert not z.testzip()
  for name in ('site.json','work.json','contract.mjs','finish.mjs'):
   (Path(td)/name).write_bytes(z.read(name))
  subprocess.run(['node','finish.mjs','work.json'],cwd=td,stdout=subprocess.PIPE,check=True,timeout=60)
  pkg=(Path(td)/'place.br.json').read_bytes()
  original=json.loads(z.read('site.json'))
  output=json.loads(pkg)
  assert original['selection']==output['selection'] and original['pin']==output['pin']
  return pkg

def worker_at(root):
 current=Path.cwd()
 try:
  os.chdir(root)
  return h.Worker()
 finally:os.chdir(current)

def run(browser,base,pkg):
 old=worker_at(base)
 h.worker=old
 s=h.Session(browser,True,True)
 traffic=[]
 s.ctx.on('request',lambda r:traffic.append(urlparse(r.url).path) if r.method=='POST' else None)
 try:
  s.main('/?qa=owner')
  assert not s.at('#buildMode').count()
  s.click('#globe')
  s.at('#placeMarks button.map-label').first.wait_for()
  h.choose(s,'55.5686226, 12.9904427')
  h.current(s,'build')
  kit=download(s,'#kitButton')
  s.at('#uploadFinished').wait_for()
  h.log('V60 kit download',len(kit),digest(kit))
  if pkg is None:
   pkg=finish_issued_kit(kit)
   h.log('PASS matching V60 pin and selection of local finish output',len(pkg),digest(pkg))
  s.file('#uploadBuild',pkg,'independent-name.br.json')
  s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded')
  s.ready()
  s.at('#buildBadge').wait_for()
  s.p.wait_for_function("() => !location.search.includes('check=')")
  assert 'Review' in s.at('#buildBadge').inner_text()
  # Add a second local copy with a pin the current map can no longer use.
  # Never change the working draft or the downloaded kit.
  stale=s.e("""async()=>new Promise((resolve,reject)=>{
    const req=indexedDB.open('base-reality.creator',1)
    req.onsuccess=()=>{
      const db=req.result,tx=db.transaction('builds','readwrite')
      const store=tx.objectStore('builds'),read=store.get(new URLSearchParams(location.search).get('draft'))
      let raw
      read.onsuccess=()=>{
        const d=read.result
        d.id=crypto.randomUUID()
        d.name=d.package.name='Old map example'
        d.package.pin='stale-fixture'
        const source=JSON.parse(d.raw)
        source.pin=d.package.pin;source.name=d.name
        d.raw=raw=JSON.stringify(source,null,1)+'\\n'
        store.add(d)
      }
      tx.oncomplete=()=>{db.close();resolve(raw)}
      tx.onabort=()=>reject(tx.error)
    }
  })""").encode()
  h.log('V60 private draft opened',digest(pkg),'stale original',digest(stale))
  s.p.close()
  old.close();h.worker=h.Worker()
  s.new_tab()
  s.main('/?qa=owner')
  s.click('#buildMode')
  s.at('#confirmPreview').wait_for()
  assert not s.at('.map-label[data-status=Unfounded]').count()
  s.click('#closeSheet')
  s.at('.map-label[data-status=Private]').first.wait_for(timeout=45000)
  h.settled(s)
  assert s.at('.map-label[data-status=Private]').count()==1
  assert 'Old map example' not in s.at('.map-label[data-status=Private]').inner_text()
  s.click('#allDrafts')
  s.click(s.at('#sheetContent .br-item').filter(has_text='Needs update'))
  s.at('#buildPanel[open]').wait_for()
  assert s.at('#buildTag').inner_text().lower()=='needs update'
  assert download(s,s.p.get_by_role('button',name='Download original file',exact=True))==stale
  assert not s.at('#confirmPreview').count()
  s.click('#closeBuildPanel')
  s.click(s.at('#sheetContent .br-item').filter(has_text='Saved area'))
  s.file('#restoreLegacyZip',kit,'renamed.zip')
  s.at('#downloadAgain').wait_for(timeout=30000)
  assert download(s,'#downloadAgain')==kit
  h.log('PASS preserved stale bytes, refused preview, original V60 ZIP explicitly restored and identical')
  s.new_tab()
  s.main('/?qa=owner')
  s.click('#buildMode')
  s.at('#downloadAgain').wait_for(timeout=45000)
  assert download(s,'#downloadAgain')==kit
  with zipfile.ZipFile(io.BytesIO(kit)) as z:
   issuing=json.loads(z.read('site.json'))['selection']
  different=issuing!=json.loads(pkg)['selection']
  s.click('#closeSheet')
  h.settled(s)
  if different:
   # This ZIP and the playable preview are in separate neighbourhoods.
   # The resumed map frames only the kit. Pick the other saved area before
   # looking for its pin, just as a returning builder would.
   assert not s.at('.map-label[data-status=Private]').count()
   s.click('#allDrafts')
   item=s.at('#sheetContent .br-item').filter(has_text='Private preview')
   item.first.wait_for()
   assert item.count()==1
   s.click(item)
   s.at('#confirmPreview').wait_for()
   h.settled(s)
   assert json.loads(pkg)['name'] in s.at('#siteName').inner_text()
   assert not s.at('#placeMarks button.map-label,#kitButton,#cityDownload').count()
   s.click('#closeSheet')
   h.settled(s)
   h.log('PASS All drafts returned from an unrelated kit to the original preview footprint')
  s.click('.map-label[data-status=Private]')
  s.at('#confirmPreview').wait_for()
  assert 'Continue' in s.at('#confirmPreview').inner_text()
  s.click('#confirmPreview')
  s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded')
  s.ready()
  s.at('#buildBadge').wait_for()
  s.p.wait_for_function("() => !location.search.includes('check=')")
  s.click('#buildBadge')
  assert download(s,s.p.get_by_role('button',name='Download original file',exact=True))==pkg
  assert '/api/build-checks' not in traffic
  h.log('PASS V60 to candidate across two tab closes, locked marker, playable, exact V60 package & ZIP, QA excluded')
 finally:
  s.report()
  s.close()
  h.worker.close()

if __name__=='__main__':
 with h.sync_playwright() as pw:
  h.pw=pw
  b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas','--disable-gpu-rasterization','--disable-dev-shm-usage','--enable-webgl','--js-flags=--max_old_space_size=2280'])
  run(b,Path(sys.argv[1]).resolve(),Path(sys.argv[2]).read_bytes() if len(sys.argv)>2 else None)
  b.close()
