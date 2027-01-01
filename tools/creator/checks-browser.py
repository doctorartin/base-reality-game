"""Browser upload, recovery, and first playable frame against a disposable Worker.
See docs/builder-checks.md. Never points at a hosted game or a real account.
"""
import copy,json,math,os,shutil,sys,traceback
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit,parse_qs
import browser as h

root=Path(os.environ['BR_TEST_FIXTURES'])
received=Counter()
def summary(row):
 return tuple(row[k] for k in ('mode','platform','flow','scope','step','file','size','version'))
def data(name):
 return (root/(name+'.br.json')).read_bytes()
def check_page(s,step):
 s.at('#buildPanel[open] .checkNote small').filter(has_text=step).first.wait_for(timeout=30000)
 assert s.at('#buildCommands button').count()
def close(s):s.click('#closeBuildPanel')
def original(s,expected):
 with s.p.expect_download() as downloaded:s.button('Download original file')
 assert downloaded.value.path().read_bytes()==expected
def drafts(s):
 return s.e("""() => new Promise((resolve,reject)=>{
  const db=indexedDB.open('base-reality.creator',1)
  db.onsuccess=()=>{
   const req=db.result.transaction('builds').objectStore('builds').getAll()
   req.onsuccess=()=>{db.result.close();resolve(req.result.map(d=>({
    root:!!d.cityPlan,part:!!d.cityRoot,raw:d.raw?.length,problem:d.step,pending:d.pending
   })))}
   req.onerror=()=>reject(req.error)
  }
 })""")
def storage_fault(s,kind):
 s.e("""kind=>{
  if(!window.realOpen)window.realOpen=IDBFactory.prototype.open
  if(!window.realAdd)window.realAdd=IDBObjectStore.prototype.add
  IDBFactory.prototype.open=kind==='blocked'?function(){throw new DOMException('Synthetic storage failure','SecurityError')}:window.realOpen
  let n=0
  IDBObjectStore.prototype.add=kind==='batch'?function(...args){
   if(++n===3)throw new DOMException('Synthetic abort inside the batch','QuotaExceededError')
   return window.realAdd.apply(this,args)
  }:window.realAdd
 }""",kind)
def opt_in(s):
 s.click('#help')
 pref=s.at('#buildCheckPreference button')
 assert pref.get_attribute('aria-pressed')=='false'
 s.click(pref)
 assert pref.get_attribute('aria-pressed')=='true'
 assert s.at('#traceToggle').get_attribute('aria-pressed')=='false'
 s.click('#guide .close')
def open_map(s):
 s.click('#buildMode')
 s.at('#creatorMap[open] #uploadBuild').wait_for()
def observe(s):
 s.sent=[];s.posts=[];s.responses=[]
 def request(q):
  if q.method!='POST':return
  path=urlsplit(q.url).path
  s.posts.append(path)
  if path!='/api/build-checks':return
  assert not {'x-visit','referer'}.intersection(q.headers)
  packet=json.loads(q.post_data_buffer)
  assert set(packet)=={'checks','mode','platform'}
  assert 'private-original' not in str(packet) and 'Helsinki' not in str(packet)
  for row in packet['checks']:
   assert set(row)=={'step','flow','size','file','scope','version'}
   report=dict(row,mode=packet['mode'],platform=packet['platform'])
   s.sent.append(report)
   received[summary(report)]+=1
 def response(r):
  if r.url.endswith('/api/build-checks'):s.responses.append(r.status)
 s.p.on('request',request);s.p.on('response',response)
def steps(s):return [r['step'] for r in s.sent]
def seen(s,*required):
 for i in range(80):
  if all(k in steps(s) for k in required):break
  s.p.wait_for_timeout(100)
 assert all(k in steps(s) for k in required),(required,steps(s))
 assert all(code==200 for code in s.responses),s.responses
def problem(s,content,step,name='private-original.br.json',button='#uploadBuild',keep=False):
 before=len(s.sent)
 if button=='#uploadBuild' and not s.at('#uploadBuild').is_visible():button='#uploadFinished'
 s.file(button,content,name)
 check_page(s,step)
 seen(s,step)
 events=steps(s)[before:]
 assert step in events and not any(e.startswith('preview.') for e in events),events
 if keep:
  original(s,content)
  assert s.at('textarea[aria-label="Targeted repair prompt"]').input_value()
 h.log('PASS',step,'→',events)
def await_preview(s,where):
 h.confirm(s)
 s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=210000)
 s.ready()
 assert 'check=' not in s.p.url
 assert 'Review' in s.at('#buildBadge').inner_text()
 last='preview.first_chunk' if where in ['centre','district'] else 'preview.playable'
 seen(s,'preview.requested','preview.opened',last)
 assert steps(s).count(last)==1
 assert next(r['version'] for r in s.sent if r['step']==last)==('city1' if last=='preview.first_chunk' else 'place3')
 assert not any(x in s.posts for x in ['/api/creator/publish','/api/creator/publish-city','/api/creator/renew'])
 h.log('PASS private first frame',where,steps(s)[-8:])
def gate(s):
 s.button('Publish displayed area')
 s.at('#publishRights').wait_for()
 assert not s.at('#anonymousPublish').is_enabled() and 'signin.required' not in steps(s)
 link=s.at('#buildCommands a').filter(has_text='Sign in to get credit')
 ret=parse_qs(urlsplit(link.get_attribute('href')).query)['return_to'][0]
 assert ret=='/?'+urlsplit(s.p.url).query+'&publish=1'
 # Replace only the external identity provider. Return through the real URL.
 def signin(r):
  s.fixture='author'
  r.fulfill(content_type='text/html',body='<script>location.replace('+json.dumps(ret)+')</script>')
 s.p.route('**/signin-with-chatgpt*',signin)
 s.click(link)
 s.p.wait_for_url('**/*publish=1',wait_until='domcontentloaded',timeout=140000)
 s.ready()
 s.at('#publicHandle').wait_for()
 seen(s,'signin.opened','signin.returned','signin.profile')
 s.at('#publicHandle').fill('QA_check')
 s.button('Save handle')
 s.at('#buildCommands .br-primary').filter(has_text='Publish').wait_for()
 for code,reason in [(503,'publish.network'),(403,'publish.auth'),(400,'publish.validation')]:
  s.p.route('**/api/creator/publish',lambda r:r.fulfill(status=code,json={'error':'Synthetic refusal'}),times=1)
  if not s.at('#publishRights').is_visible(): s.button('Publish displayed area')
  s.at('#publishRights').check()
  s.button('Publish with credit');check_page(s,reason);seen(s,reason)
  assert 'publish.complete' not in steps(s)
 s.button('Publish with credit')
 s.p.wait_for_url('**/?build=*',wait_until='domcontentloaded',timeout=160000)
 s.ready()
 seen(s,'publish.started','publish.complete')
 assert steps(s).count('publish.complete')==1 and steps(s).count('preview.playable')==1
 h.log('PASS guest gate, simulated sign-in, real local profile, offline, denied, validation, then confirmed in-memory publish')
def place(s):
 h.enterMap(s)
 s.click('#modeBuild')
 h.choose(s,'55.6035934, 12.9815070')
 h.current(s,'build')
 pkg=h.kit(s,save_to=str(root/'block-kit.zip'))
 raw=s.outfile
 (root/'place.br.json').write_bytes(raw)
 assert pkg['selection']['block']
 # The receipt is a scoped chooser. Test a real return before granting permission.
 s.file('#uploadFinished',b'bad')
 check_page(s,'json.invalid')
 assert not s.sent and '/api/creator/upload' not in s.posts
 original(s,b'bad')
 s.button('Send this report once');seen(s,'json.invalid')
 assert len(s.sent)==1 and s.sent[0]['mode']=='once'
 close(s)
 s.click('#closeSheet')
 s.click('#buildPrivacy > summary')
 choice=s.at('#mapSheet .checkChoice button')
 assert choice.get_attribute('aria-pressed')=='false'
 s.click(choice)
 assert choice.get_attribute('aria-pressed')=='true'
 s.click('#continueBuild')
 with s.p.expect_file_chooser() as picker:s.click('#uploadFinished')
 picker.value.set_files([])
 seen(s,'chooser.cancel')
 assert not s.at('#buildPanel').is_visible()
 for content,key,name in [((root/'block-kit.zip').read_bytes(),'file.zip','kit.zip'),(b'PK\x03\x04','file.zip','renamed.json'),
   (b'bad','file.extension','building.obj'),(b'','file.empty','empty.br.json'),
   (b'{','json.invalid','invalid.json'),(b'null','package.contract','site.json'),
   (b'{"format":"base-reality.place/99"}','package.version','version.json')]:
  problem(s,content,key,name)
  close(s)
 bad=copy.deepcopy(pkg)
 del bad['objects']
 problem(s,json.dumps(bad).encode(),'package.missing',button='#uploadFinished',keep=True)
 assert 'objects' in s.at('.br textarea').first.input_value()
 s.shot('missing',False)
 close(s)
 problem(s,raw+b' '*(1048577-len(raw)),'file.place_limit')
 close(s)
 another=s.e("fetch('/api/creator/play?id=garden-radio',{headers:{'X-Junction':'16'}}).then(r=>r.json()).then(q=>q.package)")
 # A linked upload must keep this receipt pinned to the original area.
 # A deliberate generic upload still checks the live overlap and map pin.
 before=len(s.sent)
 s.file('#uploadFinished',another)
 s.at('#chooseMatching').wait_for()
 seen(s,'package.selection')
 assert 'package.selection' in steps(s)[before:]
 assert s.at('#uploadOther').is_visible() and not s.at('#confirmPreview').count()
 problem(s,another,'site.overlap',button='#uploadOther')
 assert not s.at('#buildPanel textarea').count() and s.at('#buildCommands .br-primary').inner_text()=='Pick another place'
 close(s)
 s.at('#uploadBuild:visible').wait_for()
 problem(s,dict(pkg,pin='wrong'),'package.pin')
 close(s)
 problem(s,another,'site.overlap')
 close(s)
 s.p.route('**/api/creator/catalog',lambda r:r.fulfill(status=503,json={'error':'offline'}),times=1)
 problem(s,raw,'registry.unavailable')
 original(s,raw)
 assert any(d.get('pending') for d in drafts(s))
 storage_fault(s,'blocked')
 s.button('Retry')
 check_page(s,'storage.unavailable');seen(s,'storage.unavailable')
 original(s,raw)
 storage_fault(s,'ok')
 s.button('Retry')
 await_preview(s,'area')
 seen(s,'package.valid','storage.saved')
 assert s.sent[-1]['flow']=='retry'
 assert not any(d.get('pending') for d in drafts(s))
 s.click('#buildBadge')
 original(s,raw)
 h.log('PASS real block ZIP → node finish.mjs → chooser, offline and storage recovery, exact local bytes')
 gate(s)
def city(s,scale):
 if scale=='centre':
  s.p.route('**/api/creator/registry',lambda r:r.fulfill(status=503,json={'error':'offline'}))
 s.main('/')
 opt_in(s)
 open_map(s)
 raw=data(scale)
 pkg=json.loads(raw)
 if scale=='centre':
  s.at('#serviceState').wait_for(timeout=40000)
  problem(s,raw,'registry.unavailable')
  original(s,raw)
  s.p.unroute('**/api/creator/registry')
  close(s)
  incomplete=copy.deepcopy(pkg)
  incomplete['chunks'].pop()
  problem(s,json.dumps(incomplete).encode(),'package.missing_chunk',keep=True)
  assert 'node city.mjs finish' in s.at('textarea[aria-label="Targeted repair prompt"]').input_value()
  s.shot('missing-chunk',False)
  close(s)
  malformed=copy.deepcopy(pkg)
  malformed['chunks'][1]['pin']='private-original'
  problem(s,json.dumps(malformed).encode(),'package.chunk',keep=True)
  assert 'Chunk 2' in s.at('textarea[aria-label="Targeted repair prompt"]').input_value()
  close(s)
  wrong=copy.deepcopy(pkg);wrong['chunks'][1]=wrong['chunks'][0]
  problem(s,wrong,'package.chunk_site')
  close(s)
  storage_fault(s,'batch')
  problem(s,raw,'storage.batch_full')
  original(s,raw)
  storage_fault(s,'ok')
  assert not any(d['part'] or d['root'] for d in drafts(s))
  h.log('PASS failed batch rolled back original and every chunk')
  close(s)
 s.file('#uploadBuild',raw)
 await_preview(s,scale)
 seen(s,'package.combined','storage.batch')
 count=len(pkg['chunks'])
 stored=drafts(s)
 assert sum(d['part'] for d in stored)==count and sum(d['root'] for d in stored)==1
 assert s.e('G.created.primary.draft.place.ordinal')==0
 assert s.e('G.created.primary.pkg')==pkg['chunks'][0]
 assert s.e('G.created.current.place.scale')==scale
 start=s.e('[G.player.x,G.player.z]')
 walk=h.step(s,'w',8)
 moved=max(math.dist(start,loc) for loc in walk)
 if moved<.1:moved=max(math.dist(start,loc) for loc in h.step(s,'s',15))
 assert moved>.1,moved
 s.shot(scale+'-play')
 s.click('#buildBadge')
 original(s,raw)
 assert not s.at('#buildBody button.br-item').count()
 assert 'chunk' not in s.at('#buildPanel').inner_text().lower()
 assert s.at('#publishBuild').inner_text()=='Publish displayed area'
 s.shot(scale+'-review',False)
 s.button('Publish displayed area')
 s.at('#publishRights').wait_for()
 assert s.at('#anonymousPublish').is_disabled() and 'signin.required' not in steps(s)
 assert s.at('#buildCommands a').filter(has_text='Sign in to get credit').is_visible()
 assert all(r['flow']==('publish' if r['step'].startswith('signin.') else 'import') for r in s.sent)
 h.log('PASS',scale,'→',count,'chunks persisted, exact original, first playable, travelled',round(moved,2),'m, guest gate')
def api(s,path,payload=None):
 return s.e("""async ([path,body])=>{
  const res=await fetch('/api/'+path,{method:body?'POST':'GET',
    headers:{'X-Junction':'16','Content-Type':'application/json'},
    body:body?JSON.stringify(body):undefined})
  const data=await res.json()
  if(!res.ok)throw Error(path+' '+res.status+' '+(data?.error||'error'))
  return data
 }""",[path,payload])

def helsinki(s):
 s.at('#findAddress').fill('Helsinki')
 city=s.at('#findResults button').filter(has_text='Helsinki').first
 city.wait_for(timeout=30000)
 s.click(city)

def receipt(s):
 # Compiled touch build. Use only the game-generated ZIP from the locally
 # routed Worker, in a fresh directory with no account or network access.
 s.main('/')
 open_map(s)
 helsinki(s)
 s.at('#kitButton:enabled').wait_for(timeout=65000)
 assert s.at('.city-size button:first-child').is_disabled()
 assert not s.at('#cityInfo,#cityWarning,#cityDownload,#reserveCity').count()
 # City search now produces the same minimum as a tap. Combined returns
 # from earlier kits remain importable after choosing a different area.
 offered=h.kit(s)
 assert offered['selection']['block']
 raw=data('centre')
 s.click('#closeSheet')
 s.click('#buildPrivacy > summary')
 pref=s.at('#mapSheet .checkChoice button')
 assert not s.sent and pref.get_attribute('aria-pressed')=='false'
 s.click(pref)
 s.click('#continueBuild')
 upload=s.at('#uploadFinished')
 # The linked upload refuses an unrelated place. A deliberate switch to
 # a general import then accepts the unchanged earlier district and centre.
 s.file(upload,data('district'))
 s.at('#uploadOther').wait_for()
 seen(s,'package.selection')
 assert not s.at('#confirmPreview').count()
 s.file('#uploadOther',data('district'))
 s.at('#confirmPreview').wait_for()
 assert 'Check the area on the map' in s.at('#mapSheet').inner_text()
 assert 'Build received · Preview ready' in s.at('#mapSheet').inner_text()
 assert s.at('.build-steps li.complete').count()==2
 s.file('#chooseAnother',raw,'Helsinki 3D package.br.json')
 await_preview(s,'centre')
 seen(s,'package.combined','storage.batch')
 assert {'district','centre'} <= {r['scope'] for r in s.sent}
 assert sum(row['step']=='preview.first_chunk' for row in s.sent)==1
 s.click('#buildBadge')
 s.at('#buildPanel[open] #publishBuild').wait_for()
 original(s,raw)
 assert not s.at('#buildBody button.br-item').count()
 assert 'chunk' not in s.at('#buildPanel').inner_text().lower()
 assert s.at('#publishBuild').inner_text()=='Publish displayed area'
 assert '/api/creator/reserve' not in s.posts
 h.log('PASS touch receipt, other district identified by metadata, exact original and combined centre playable')

def renewal(s):
 s.fixture='rival'
 # Synthetic account and reservation only, seeded in throwaway SQLite.
 s.p.goto(h.origin+'/style.css')
 api(s,'creator/builder',dict(name='Test reservation',links=[]))
 api(s,'creator/reserve',dict(city='658225'))
 try:
  verify_hold(s)
 finally:
  # No other case should inherit this synthetic account's Helsinki hold.
  fresh=api(s,'creator/cities')['cities']
  owned=next(c['reservation'] for c in fresh if c['city']=='658225')
  assert owned['own']
  assert api(s,'creator/release',dict(city='658225',expires=owned['expires']))['released']
  assert not any(c.get('reservation') for c in api(s,'creator/cities')['cities'] if c['city']=='658225')
  h.log('PASS isolated reservation cleared by its original account at the verified expiry')

def verify_hold(s):
 s.main('/')
 opt_in(s)
 open_map(s)
 helsinki(s)
 # A legacy centre hold protects its full footprint, even from a new
 # overlapping minimum unit issued to the same builder.
 s.at('#releaseCity').wait_for(timeout=65000)
 assert 'Reserved until' in s.at('#mapSheet').inner_text()
 assert not s.at('#kitButton,#reserveArea,#reserveCity,#cityDownload').count()
 assert not s.p.get_by_role('button',name='Upload progress to renew',exact=True).count()
 assert s.posts.count('/api/creator/reserve')==1
 def held():
  return next(c for c in api(s,'creator/cities')['cities'] if c['city']=='658225')['reservation']
 previous=held()
 assert previous['own']
 # Change the location, keep the old hold, issue an unrelated new kit.
 h.choose(s,'55.5947009, 12.992765')
 s.at('#kitButton:enabled').wait_for(timeout=65000)
 assert 'Roskildevägen' in s.at('#siteName').inner_text()
 assert not s.at('#releaseCity,#reserveArea,#reserveCity').count()
 # A fresh kit now has neither an explicit nor an implicit reservation.
 # Only the targeted legacy endpoint can renew the existing reservation.
 h.kit(s)
 assert held()==previous
 # Generating a ZIP and calling a legacy API do not create a picker event.
 # Make one actual selection and check that saving an unrelated private
 # package also leaves the hold intact.
 assert 'chooser.selected' not in steps(s)
 s.file('#uploadFinished',s.outfile)
 s.at('#confirmPreview').wait_for()
 seen(s,'chooser.selected','json.parsed','registry.ready','package.valid','storage.saved')
 assert steps(s).count('chooser.selected')==1
 # This profile opted into counters only. A kit association is a linked
 # event, so prove the match locally without sending it to the server.
 assert not {'package.matched','package.unmatched'}.intersection(steps(s))
 assert all(r['mode']=='optin' for r in s.sent)
 assert s.e('''() => new Promise((resolve,reject)=>{
  const db=indexedDB.open('base-reality.creator',1)
  db.onsuccess=()=>{
   const q=db.result.transaction('builds').objectStore('builds').getAll()
   q.onsuccess=()=>{
    db.result.close()
    const rows=q.result,kit=rows.find(r=>r.summary?.kit)?.summary
    const drafts=rows.filter(r=>r.package&&typeof r.raw==='string'&&!r.kit)
    const [item]=drafts
    resolve(drafts.length===1&&item.status==='matched'&&!!kit?.navigation&&
     item.navigation===kit.navigation&&item.build===kit.build&&item.mapPin===kit.mapPin)
   }
   q.onerror=()=>reject(q.error)
  }
  db.onerror=()=>reject(db.error)
 })''')
 assert held()==previous
 assert s.posts.count('/api/creator/reserve')==1 and '/api/creator/renew' not in s.posts
 assert not any(k.startswith(('preview.','publish.','renew.')) or k=='storage.batch' for k in steps(s))
 renewed=api(s,'creator/renew',{'package':json.loads(data('progress'))})
 assert held()['expires']==renewed['expires']>previous['expires']
 assert s.posts.count('/api/creator/renew')==1 and '/api/creator/publish-city' not in s.posts
 assert not s.at('#buildPanel').is_visible()
 h.log('PASS new kit did not claim, release or silently extend the old reservation. Explicit validated legacy renewal still works.')
def startup(s):
 s.main('/')
 opt_in(s)
 open_map(s)
 s.at('#placeMarks button.map-label').first.wait_for()
 # Registry is in memory for validation. Only the new document fails.
 s.p.route('**/api/creator/registry',lambda r:r.fulfill(status=503,json={'error':'offline'}))
 s.file('#uploadBuild',data('district'))
 h.confirm(s)
 s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=140000)
 s.ready()
 check_page(s,'preview.registry')
 seen(s,'storage.batch','preview.requested','preview.registry')
 assert not any(t in steps(s) for t in ['preview.opened','preview.first_chunk'])
 s.p.unroute('**/api/creator/registry')
 with s.p.expect_navigation(wait_until='domcontentloaded',timeout=170000):
  s.button('Retry preview')
 s.ready()
 seen(s,'preview.opened','preview.first_chunk')
 assert steps(s).count('preview.first_chunk')==1
 assert steps(s).count('chooser.selected')==1
 assert s.e('G.created.current.place.ordinal')==0
 assert s.sent[-1]['flow']=='retry'
 h.log('PASS preview startup failed after save, then retry played without a new selection')
def exclusion(s):
 s.main('/?qa=owner')
 assert not s.at('#buildCheckPreference button').count()
 open_map(s)
 s.file('#uploadBuild',b'{')
 check_page(s,'json.invalid')
 assert not s.at('.checkNote button').count()
 assert not s.sent
 assert not set(s.posts).intersection(['/api/creator/upload','/api/journey','/api/build-checks'])
 original(s,b'{')
 h.log('PASS owner browser gets local repair only')
def dashboard(s):
 # Use the same disposable database as the chooser tests. GETs use the test
 # owner of env.mjs. The compiled Worker and private identities stay untouched.
 s.fixture='test-report'
 s.p.goto(h.origin+'/admin.html#checks')
 s.at('#checks[open]').wait_for(timeout=30000)
 s.at('#checkExample:enabled').wait_for(timeout=30000)
 assert 'unavailable' not in s.at('#checkStatus').inner_text()
 rows=api(s,'build-checks')['rows']
 assert all(set(row)==set('platform mode flow scope step file size version release hits'.split()) for row in rows)
 stored=Counter()
 for row in rows:stored[summary(row)]+=row['hits']
 assert stored==received,(received-stored,stored-received)
 h.log('PASS every submitted check accounted for separately in owner totals',sum(stored.values()),'events')
 def counts(flow):
  s.at('#checkFlow').select_option(flow)
  assert s.at('#checkRows tr').count()-1==sum(1 for r in rows if
    (flow=='once' and r['mode']=='once') or (r['mode']=='optin' and r['flow']==flow))
 for flow in ['retry','renew','once','publish','import']:counts(flow)
 if rows:
  assert all('private-original' not in str(row) and 'Helsinki' not in str(row) for row in rows)
  assert any(r['mode']=='optin' for r in rows)
  s.at('#checks').scroll_into_view_if_needed()
  s.shot('checks-actual',False)
 s.click('#checkExample')
 assert 'Sample only' in s.at('#checkStatus').inner_text()
 assert 'Incomplete city' in s.at('#checkProblems').inner_text()
 assert s.e('document.documentElement.scrollWidth<=innerWidth+2')
 s.shot('checks-sample',False)
 s.click('#checkExample')
 assert 'Sample' not in s.at('#checkStatus').inner_text()
 assert api(s,'build-checks')['rows']==rows
 h.log('PASS owner page,',len(rows),'aggregate rows, filtered counts, separate read-only sample')

def run(s,case):
 observe(s)
 if case in ['dashboard','exclusion']:
  return (dashboard if case=='dashboard' else exclusion)(s)
 if case=='renew':renewal(s)
 elif case=='receipt':receipt(s)
 elif case=='startup':startup(s)
 elif case=='place':place(s)
 elif case in ['centre','district']:city(s,case)
 else:raise ValueError(case)
 assert s.responses and all(code==200 for code in s.responses),s.responses
 assert not s.bad
 h.log('PASS',case, 'checks:',steps(s))
if __name__=='__main__':
 with h.sync_playwright() as pw:
  h.pw=pw
  h.worker=h.Worker()
  try:
   h.app=h.instrument()
   browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas','--disable-gpu-rasterization','--disable-dev-shm-usage','--enable-webgl','--js-flags=--max_old_space_size=2280'])
   failures=[]
   for case in sys.argv[1:] or ['centre','district','place','receipt','startup','renew','exclusion','dashboard']:
    s=h.Session(browser,case in ['centre','receipt','exclusion','dashboard'],case in ['place','receipt','exclusion'])
    try:run(s,case)
    except Exception as e:
     s.report();traceback.print_exc()
     failures.append(case)
    finally:s.close()
   browser.close()
   if failures:raise AssertionError(failures)
  finally:h.worker.close()
