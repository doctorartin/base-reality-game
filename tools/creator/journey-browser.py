"""Builder journey in an isolated Chromium origin, SQLite Worker and blank browser profile.
Run after a BR_CREATOR_PREVIEW=1 build. No hosted endpoints, real users or submissions.
BR_RETURN can point to an independently delivered .br.json for the standalone case.
"""
import base64,collections,hashlib,io,json,os,shutil,subprocess,sys,tempfile,traceback,zipfile
from pathlib import Path
from urllib.parse import urlparse
import browser as h

def digest(data):return hashlib.sha256(data).hexdigest()
def download(s,target):
 with s.p.expect_download(timeout=160000) as got:s.click(target)
 blob=got.value.path().read_bytes()
 return blob
def values(s):
 return s.e("""()=>new Promise((resolve,reject)=>{
  const db=indexedDB.open('base-reality.creator',1)
  db.onerror=()=>reject(db.error)
  db.onsuccess=()=>{
   if(!db.result.objectStoreNames.contains('builds')){
    db.result.close();reject(Error('Missing draft store'));return
   }
   const q=db.result.transaction('builds').objectStore('builds').getAll()
   q.onsuccess=()=>{db.result.close();resolve(q.result.filter(r=>!r.shared||r.summary?.id===r.id).map(r=>{
    const d=r.summary||r
    return {id:d.id,build:d.build,scope:d.scope,kit:d.kit,pin:d.pin,ring:d.ring,version:d.version,
      ready:!!d.playable,area:d.area,selection:d.selection,shared:d.shared,raw:!!d.raw,status:d.status,
      returnStage:d.returnStage,zipConfirmed:!!d.zipConfirmed,report:d.report,aiOpen:d.aiOpen}
   }))}
   q.onerror=()=>reject(q.error)
  }
 })""")
def arrange(s):
 s.steps=[];s.responses=[];s.writes=[];s.links=[]
 def request(q):
  if q.method!='POST':return
  path=urlparse(q.url).path
  s.writes.append(path)
  if path!='/api/build-checks':return
  data=json.loads(q.post_data_buffer)
  assert len(q.post_data_buffer)<=4096
  assert 'referer' not in q.headers and 'x-visit' not in q.headers
  assert not any(word in str(data) for word in ('Allansgatan','Helsinki','private-original','selection":','coordinates','secret-input','contents','credit','creator@example','kit1-','ticket','blob:'))
  if data['mode']=='reason':s.steps.append(data);return
  for c in data['checks']:
   if data['mode']=='linked':
    assert data['permission']=='builder-link-1'
    keys=set('build attempt step latency flow scope resumed file size version count'.split())
    if 'input' in c:
     assert data.get('detail')=='builder-input-1' and len(c['input'])==2
     assert c['input'][0] in ('br_json','json','zip','double','other')
     assert c['input'][1] in ('binary','image','pdf','html','text','zip','empty','json','json_like','unknown')
     keys.add('input')
    assert set(c)==keys
    assert len(c['build'])==len(c['attempt'])==32
    s.links.append(c)
   s.steps.append(c)
 def response(r):
  if r.request.method=='POST' and r.url.endswith('/api/build-checks'):s.responses.append(r.status)
 s.ctx.on('request',request);s.ctx.on('response',response)
def seen(s,*stages):
 for t in range(72):
  if all(any(c['step']==k for c in s.steps) for k in stages):break
  s.p.wait_for_timeout(120)
 observed=[r['step'] for r in s.steps]
 assert all(k in observed for k in stages),(stages,observed)
 assert all(r==200 for r in s.responses),s.responses
def play(s):
 s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=200000)
 s.ready()
 s.p.wait_for_function("() => !location.search.includes('check=')",timeout=30000)
 assert 'Review' in s.at('#buildBadge').inner_text()
 for i in range(50):
  if any(r['ready'] for r in values(s)):break
  s.p.wait_for_timeout(100)
 assert any(r['ready'] for r in values(s))
 assert not any(x.startswith('/api/creator/publish') or x in ['/api/creator/reserve','/api/creator/renew'] for x in s.writes)
def dimensions(s,selector):
 assert s.at(selector).evaluate("""e=>{
  const b=e.getBoundingClientRect()
  return b.bottom<=innerHeight+1&&b.top>=0&&b.left>=0&&b.right<=innerWidth+1&&
   e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))
 }"""),(selector,s.at(selector).bounding_box())
def open_build(s):
 s.click('#buildMode')
 s.at('#creatorMap[data-mode=build] #uploadBuild').wait_for()
 s.at('#placeMarks button.map-label[data-status]').first.wait_for(timeout=45000)
 h.settled(s)
 assert s.at('#findPanel').is_hidden() and not s.at('#findAddress').evaluate('e=>e===document.activeElement')
 assert not s.at('#buildPanel').is_visible()
 dimensions(s,'#uploadBuild')
def resume(s,stage):
 s.at('#buildMode[data-resume=yes]').wait_for(timeout=40000)
 s.click('#buildMode')
 s.at('#creatorMap[data-stage='+stage+'] .saved-area').wait_for(timeout=41000)
 assert not s.at('#placeMarks button.map-label,#kitButton,#cityDownload,#uploadDock:visible').count()
 h.settled(s)
def leave(s):
 assert not s.at('#buildMode').is_visible()
 s.click('#globe')
 s.at('#previewMap[open] #previewPlan').wait_for()
 assert not s.at('#creatorMap').is_visible()
 s.click('#leavePreview')
 s.at('#creatorMap[data-mode=play][open] #spawn-malmo').wait_for(timeout=190000)
 assert not s.at('#uploadBuild').is_visible()
 s.click('#spawn-malmo')
 s.at('#creatorMap').wait_for(state='hidden')
def standalone(s):
 raw=Path(os.environ['BR_RETURN']).read_bytes()
 s.main('/?qa=owner')
 s.shot('builder-hud',False)
 open_build(s)
 s.shot('builder-home',False)
 assert not values(s)
 s.file('#uploadBuild',raw,'private-original.br.json')
 s.at('#confirmPreview').wait_for(timeout=24000)
 h.settled(s)
 assert s.at('#siteName').inner_text().strip() and 'Preview ready' in s.at('#mapSheet').inner_text()
 assert 'Check the area on the map' in s.at('#mapSheet').inner_text() and values(s)[0]['status']=='standalone'
 rows=values(s)
 assert len(rows)==1 and rows[0]['selection']==json.loads(raw)['selection']
 assert not rows[0]['ready'] and rows[0]['area']>0
 assert '?draft' not in s.p.url
 s.shot('independent-location',False)
 dimensions(s,'#confirmPreview')
 h.confirm(s)
 play(s)
 s.shot('independent-preview',False)
 s.click('#buildBadge')
 assert download(s,s.p.get_by_role('button',name='Download original file',exact=True))==raw
 s.click('#closeBuildPanel')
 leave(s)
 resume(s,'return')
 assert 'Continue preview' in s.at('#confirmPreview').inner_text()
 s.shot('independent-return',False)
 s.click('#closeSheet')
 s.at('.map-label[data-status=Private]').wait_for()
 assert not s.steps and not any(p in ['/api/build-checks','/api/journey','/api/trace'] for p in s.writes)
 h.log('PASS first independent return from picker, confirmed location, first frame, resume marker, original bytes and owner exclusion',digest(raw))

def finish(data):
 with zipfile.ZipFile(io.BytesIO(data)) as z,tempfile.TemporaryDirectory() as td:
  assert not z.testzip()
  for name in ['site.json','work.json','contract.mjs','finish.mjs']:z.extract(name,td)
  subprocess.run(['node','finish.mjs','work.json'],cwd=td,capture_output=True,check=True)
  return (Path(td)/'place.br.json').read_bytes(),json.loads(z.read('site.json'))

def settings(s):
 s.click('#help')
 assert s.e('document.body.dataset.creatorPreview!==undefined'),'Run the opt-in check against the isolated BR_CREATOR_PREVIEW=1 build'
 control=s.at('#buildCheckPreference .linkChoice input')
 assert s.at('#buildCheckPreference button').get_attribute('aria-pressed')=='false'
 assert s.at('#traceToggle').get_attribute('aria-pressed')=='false'
 return control

def guided(s):
 s.main('/')
 pref=settings(s)
 assert not pref.is_checked()
 s.click(pref)
 assert pref.is_checked() and not s.steps
 s.click('#guide .close')
 open_build(s)
 s.at('#placeMarks button[data-status=Unfounded]').first.wait_for(timeout=25000)
 s.at('#placeMarks button[data-status=Founded]').first.wait_for(timeout=25000)
 s.shot('intro',False)
 h.choose(s,'55.5686226, 12.9904427')
 h.current(s,'build')
 assert 'GPT-' not in s.at('#mapSheet').inner_text() and 'Claude' not in s.at('#mapSheet').inner_text()
 s.click('#howToBuild')
 assert 'GPT-6.3 Astra' in s.at('#infoBody').inner_text() and 'Opus 5.6' in s.at('#infoBody').inner_text()
 s.click('#infoBack')
 dimensions(s,'#kitButton')
 s.shot('kit-selection',False)
 grow=s.at('.city-size button:last-child:enabled').first
 if grow.count():
  s.click(grow)
  h.current(s,'build')
  seen(s,'area.resized')
 data=download(s,'#kitButton')
 s.at('#uploadFinished').wait_for()
 raw,site=finish(data)
 old=values(s)
 assert len(old)==1 and old[0]['kit'] and old[0]['selection']==site['selection'] and old[0]['ring']==site['ring'] and old[0]['pin']==site['mark']
 assert not old[0]['zipConfirmed'] and not s.at('.ai-tiles').count()
 seen(s,'build.open','area.selected','kit.requested','kit.prepared','kit.saved','kit.triggered')
 assert 'Did you get the ZIP?' in s.at('#mapSheet').inner_text()
 assert not any(c['step'] in ('kit.instructions','kit.confirmed') for c in s.links)
 s.click('#needHelp')
 seen(s,'kit.help')
 if s.mobile:
  s.at('#copyBuildLink:enabled').wait_for()
  s.e("""()=>document.querySelector('#externalKit').addEventListener('click',e=>e.preventDefault())""")
  s.click('#externalKit')
  s.click('#copyBuildLink')
  seen(s,'kit.handoff','kit.copied')
  assert not any(c['step']=='kit.confirmed' for c in s.steps)
 s.click('#infoClose')
 s.click('#confirmZIP')
 seen(s,'kit.instructions','kit.confirmed')
 assert s.at('.ai-tiles a').count()==2
 assert values(s)[0]['zipConfirmed']
 old=values(s)
 assert len(set(r['build'] for r in s.links if r['step'].startswith('kit.')))==1
 alias=next(c['build'] for c in s.links if c['step']=='kit.triggered')
 assert alias!=old[0]['build']
 s.shot('kit-saved',False)
 s.click('#howToBuild')
 assert s.at('#builderFeedback').is_visible() and not s.at('.help-reasons').count()
 s.click('#infoBack')
 seen(s,'kit.info')
 assert not any(r['step'].startswith('upload.') or 'failed' in r['step'] for r in s.steps)
 s.new_tab()
 s.main('/')
 resume(s,'downloaded')
 assert s.at('.ai-tiles a').count()==2 and s.at('.build-steps li.complete').count()==1
 assert values(s)==old
 assert not s.at('#allDrafts').count()
 s.click('#howToBuild')
 assert download(s,'#infoRedownload')==data
 s.click('#infoBack')
 seen(s,'kit.resumed','kit.again')
 s.click('#closeSheet')
 with s.p.expect_file_chooser() as picker:s.click('#uploadBuild')
 picker.value.set_files([])
 seen(s,'chooser.cancel')
 s.file('#uploadBuild',raw,'private-original.br.json')
 s.at('#confirmPreview').wait_for()
 assert values(s)[0]['status']=='matched' or values(s)[1]['status']=='matched'
 assert 'preview.requested' not in [r['step'] for r in s.steps]
 assert all(not r['ready'] for r in values(s))
 s.shot('confirm',False)
 h.confirm(s)
 play(s)
 seen(s,'package.matched','preview.requested','preview.opened','preview.playable')
 for stage in ['kit.resumed','package.matched','preview.playable']:
  assert next(c for c in s.links if c['step']==stage)['build']==alias,stage
 rows=values(s)
 playable=next(r for r in rows if r['ready'])
 assert playable['selection']==site['selection'] and playable['build']==old[0]['build']
 h.log('PASS guest, new tab, same area, same ZIP',digest(data),'finish',digest(raw),'first frame')
 s.new_tab()
 s.main('/')
 resume(s,'return')
 assert 'Continue preview' in s.at('#confirmPreview').inner_text()
 s.shot('return',False)
 s.file('#uploadRevision',b'{"bad":"secret-input"')
 s.at('#buildPanel .checkNote small').filter(has_text='json.invalid').wait_for(timeout=20000)
 s.click('#closeBuildPanel')
 assert any(r['id']==playable['id'] and r['ready'] for r in values(s))
 s.click('#closeSheet')
 s.click('.map-label[data-status=Private]')
 assert 'Continue preview' in s.at('#confirmPreview').inner_text()
 s.click('#howToBuild')
 assert download(s,'#infoRedownload')==data
 s.click('#infoBack')
 s.click('#confirmPreview')
 play(s)
 seen(s,'draft.recovered','json.invalid')
 assert sum(c['step']=='preview.playable' for c in s.steps)==2
 assert any(c['step']=='preview.playable' and c['resumed'] for c in s.steps)
 s.click('#buildBadge')
 assert download(s,s.p.get_by_role('button',name='Download original file',exact=True))==raw
 s.click('#closeBuildPanel')
 control=settings(s)
 assert control.is_checked()
 s.click(control)
 assert not control.is_checked()
 s.click('#guide .close')
 before=len(s.steps)
 leave(s)
 s.click('#globe')
 s.click('#modeBuild')
 s.file('#uploadBuild',b'not-json')
 s.at('#buildPanel .checkNote small').filter(has_text='json.invalid').wait_for(timeout=20000)
 s.p.wait_for_timeout(1100)
 assert len(s.steps)==before
 assert all(not r['count'] for r in s.links)
 assert all(r==200 for r in s.responses)
 h.log('PASS exact playable survives failed revision, marker continue, revocation, redaction and no duplicate counter')
 s.fixture='test-report'
 s.p.goto(h.origin+'/admin.html#checks')
 s.at('#checks[open] #saveEvidence:enabled').wait_for(timeout=30000)
 report=json.loads(download(s,'#saveEvidence'))
 assert alias not in str(report) and old[0]['build'] not in str(report) and 'private-original' not in str(report)
 assert any(row['playable'] and row['matched'] and row['resumedLater'] for row in report['kits']),report['kits']
 assert any(row['stage']=='picker' and row['result']=='canceled' for row in report['outcomes'])
 assert all(report[k] for k in ['attempts','stages','outcomes'])
 assert s.e('document.documentElement.scrollWidth<=innerWidth+2')
 s.at('#linkedChecks').scroll_into_view_if_needed()
 s.shot('evidence',False)
 if h.P:(h.P/'synthetic-evidence.json').write_text(json.dumps(report,indent=2))
 h.log('PASS owner aggregate export',len(report['attempts']),'groups',collections.Counter(c['step'] for c in s.steps))

def layouts(s):
 """Actual Build and Play entry points at several viewport sizes and input types."""
 s.main('/?qa=owner')
 for w,height in ([(320,568),(360,700),(412,840)] if s.mobile else [(1280,760)]):
  s.p.set_viewport_size(dict(width=w,height=height))
  s.p.wait_for_timeout(450)
  dimensions(s,'#buildMode')
  if s.mobile:
   open_build(s)
  else:
   s.at('#buildMode').focus()
   s.p.keyboard.press('Enter')
   s.at('#creatorMap[data-mode=build] #uploadBuild').wait_for()
   s.at('#placeMarks button.map-label[data-status]').first.wait_for(timeout=45000)
  h.settled(s)
  s.at('#placeMarks button[data-status=Unfounded]').first.wait_for(timeout=15000)
  s.at('#placeMarks button[data-status=Founded]').first.wait_for(timeout=15000)
  for selector in ['#modePlay','#modeBuild','#uploadBuild','#findAddress','#builderCard']:
   dimensions(s,selector)
  assert s.e("document.querySelector('#mapSheet').scrollWidth<=document.querySelector('#mapSheet').clientWidth+1")
  s.shot('home-'+str(w),False)
  if s.mobile:
   s.click(s.at('#placeMarks button[data-status=Unfounded]').first)
  else:
   s.at('#findAddress').focus()
   s.p.keyboard.type('Helsinki')
   s.at('#findResults button').filter(has_text='Helsinki').first.wait_for()
   s.p.keyboard.press('Enter')
  # The same UGS minimum under the actual tapped city marker since V66.
  s.at('#kitButton:enabled').wait_for(timeout=65000)
  h.settled(s)
  s.at('#howToBuild').wait_for(timeout=9000)
  s.at('.city-size').wait_for(timeout=9000)
  assert '1 Kit' in s.at('#mapSheet').inner_text() and '3 Preview' in s.at('#mapSheet').inner_text()
  assert s.e("document.querySelector('#mapSheet').scrollWidth<=document.querySelector('#mapSheet').clientWidth+1")
  if not s.mobile:assert 'Helsinki' in s.at('#siteName').inner_text()
  s.shot('city-'+str(w),False)
  if height>=700:dimensions(s,'#kitButton')
  else:
   s.at('#kitButton').scroll_into_view_if_needed()
   dimensions(s,'#kitButton')
  if s.mobile:
   s.click('#modePlay')
   s.at('#creatorMap[data-mode=play]').wait_for()
   s.click('#creatorBack')
  else:
   s.p.keyboard.press('Escape')
   s.at('#creatorMap[data-stage=browse]').wait_for(timeout=15000)
   s.at('#modePlay').focus()
   s.p.keyboard.press('Space')
   s.at('#creatorMap[data-mode=play]').wait_for()
   s.p.keyboard.press('Escape')
  s.at('#creatorMap').wait_for(state='hidden')
  assert not s.steps and not values(s)
  h.log('PASS',w,height,'HUD, Build sheet, available and playable cities, one geographic minimum, Play and exit')

def interrupts(s):
 """Control only browser failures. Leave the game, map checks, picker and Worker intact."""
 s.main('/')
 pref=settings(s)
 s.click(pref)
 s.click('#guide .close')
 open_build(s)
 # A slow file picker must not reopen an old panel after the user closes it.
 s.e("""()=>{
   const read=File.prototype.arrayBuffer
   File.prototype.arrayBuffer=function(){
     File.prototype.arrayBuffer=read
     return new Promise(resolve=>{window.finishRead=()=>resolve(read.call(this))})
   }
 }""")
 s.file('#uploadBuild',b'{"format":"unfinished-secret-input"}')
 s.p.wait_for_function('!!window.finishRead',polling=100)
 s.click('#closeBuildPanel')
 seen(s,'upload.interrupted')
 interrupted=next(c['attempt'] for c in s.links if c['step']=='upload.interrupted')
 # Can start a new file without waiting. Its actionable explanation must stay visible.
 with tempfile.TemporaryDirectory() as folder:
  path=Path(folder)/'private-original.br.json'
  with path.open('wb') as f:f.truncate(17*1024*1024)
  with s.p.expect_file_chooser() as picker:s.click('#uploadBuild')
  picker.value.set_files(path)
  seen(s,'file.too_large')
 s.e('window.finishRead()')
 s.p.wait_for_timeout(550)
 assert 'file.too_large' in s.at('#buildPanel').inner_text()
 assert [c['step'] for c in s.links if c['attempt']==interrupted]==['chooser.open','chooser.selected','upload.interrupted']
 assert not values(s)
 s.click('#closeBuildPanel')
 s.e("""()=>{
   const read=File.prototype.arrayBuffer
   File.prototype.arrayBuffer=function(){
    File.prototype.arrayBuffer=read
    return Promise.reject(Error("secret-input"))
   }
 }""")
 s.file('#uploadBuild',b'{}')
 seen(s,'file.read')
 s.button('Retry')
 seen(s,'package.contract')
 s.click('#closeBuildPanel')
 h.log('PASS interrupted read, oversized file, delayed result ignored, read error and retry')
 h.choose(s,'55.5686226, 12.9904427')
 h.current(s,'build')
 s.p.route('**/api/creator/core',lambda r:r.fulfill(status=503,json={'error':'Service unavailable.'}),times=1)
 s.click('#kitButton')
 seen(s,'kit.prepare_failed')
 assert 'Retry' in s.at('#siteNote').inner_text()
 s.e("""()=>{
   const anchor=HTMLAnchorElement.prototype.click
   HTMLAnchorElement.prototype.click=function(){
    HTMLAnchorElement.prototype.click=anchor
    throw Error('secret-input')
   }
 }""")
 s.click('#kitButton')
 s.at('#downloadAgain').wait_for(timeout=120000)
 seen(s,'kit.download_failed')
 assert 'Allow downloads' in s.at('#siteNote').inner_text()
 assert not any(c['step']=='kit.triggered' for c in s.links)
 h.log('PASS failed preparation and download are separate, with no false ZIP trigger')
 data=download(s,'#downloadAgain')
 seen(s,'kit.triggered','kit.again')
 assert finish(data)
 # Storage can fail even on a working browser with IndexedDB.
 s.click('#creatorBack')
 h.current(s,'build')
 s.e("""()=>{
   const add=IDBObjectStore.prototype.add
   IDBObjectStore.prototype.add=function(row){
     if(row.id?.startsWith('~zip/')){
       IDBObjectStore.prototype.add=add
       throw new DOMException('secret-input','QuotaExceededError')
     }
     return add.apply(this,arguments)
   }
 }""")
 # The existing notice may require a deliberate second press.
 s.click('#kitButton')
 s.at('#sheetContent .notice, #uploadFinished').first.wait_for(timeout=120000)
 if s.at('#sheetContent .notice').count():s.click('#kitButton')
 s.at('#uploadFinished').wait_for(timeout=120000)
 seen(s,'kit.storage_failed')
 assert 'The ZIP is available in this tab until you leave this selection' in s.at('#mapSheet').inner_text()
 assert 'Saved here' not in s.at('#mapSheet').inner_text() and 'Did you get the ZIP?' in s.at('#mapSheet').inner_text()
 assert len([r for r in values(s) if r.get('kit')])==1
 assert finish(download(s,'#downloadAgain'))
 assert not any(c['step'].startswith('preview.') for c in s.links)
 h.log('PASS core unavailable with retry, blocked download, storage full, volatile ZIP and no false conversions')

if __name__=='__main__':
 with h.sync_playwright() as pw:
  h.pw=pw;h.worker=h.Worker()
  try:
   browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas','--disable-gpu-rasterization','--disable-dev-shm-usage','--enable-webgl','--js-flags=--max_old_space_size=2280'])
   for case in sys.argv[1:] or ['guided']:
    s=h.Session(browser,'desktop' not in case,True)
    try:
     arrange(s)
     runner=next((fn for fn in (standalone,interrupts,layouts,guided) if case.startswith(fn.__name__)),None)
     if not runner:raise ValueError(case)
     runner(s)
    except Exception:
     s.report()
     if not s.p.is_closed():s.shot('builder-failed',False)
     raise
    finally:s.close()
   browser.close()
  finally:h.worker.close()
