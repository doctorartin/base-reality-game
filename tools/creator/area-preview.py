"""Exercise the actual Build button, file picker, draft play and exits.
The compiled Worker, cookie, storage and all packages are local test fixtures.
BR_TEST_FIXTURES must contain the checked city-kit-test.mjs outputs.
Set BR_PREVIOUS to an optional V39 build for the same-origin upgrade case.
"""
import hashlib,io,json,os,shutil,sys,zipfile
from pathlib import Path
from urllib.parse import urlparse
import browser as h

fixtures=Path(os.environ['BR_TEST_FIXTURES'])
def sha(data):return hashlib.sha256(data).hexdigest()
def download(s,target):
 with s.p.expect_download(timeout=155000) as got:s.click(target)
 assert not got.value.failure()
 return got.value.path().read_bytes()

def worker_at(root):
 here=Path.cwd()
 try:
  os.chdir(root)
  return h.Worker()
 finally:os.chdir(here)

def selected(s,name):
 s.at('#findAddress').fill(name)
 s.at('#findResults button').filter(has_text=name).first.wait_for(timeout=45000)
 s.click(s.at('#findResults button').filter(has_text=name).first)
 s.at('#cityDownload').wait_for(timeout=60000)
 h.settled(s)

def exit_choice(s):
 s.at('#previewMap[open] #previewPlan').wait_for()
 assert s.at('#previewSpawn').is_disabled()
 assert not s.at('#previewMap [download], #previewMap input, #buildMode:visible').count()
 assert s.at('#creatorMap').is_hidden()
 assert s.at('#leavePreview').is_visible() and s.at('#stayPreview').is_visible()
 assert not s.at('#kitButton:visible,#cityDownload:visible,#modeBuild:visible,#uploadBuild:visible').count()

def check_play(s,name):
 s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=170000)
 s.ready()
 h.until(s,"!location.search.includes('check=')")
 assert s.at('#street').text_content()==name
 assert s.at('#buildBadge').inner_text()=='Review & publish'
 assert not s.at('#buildMode:visible,#buildProgress:visible,#edgeOffer:visible,#here:visible,#creatorMap[open]').count()

def return_to_game(s):
 s.click('#globe')
 exit_choice(s)
 s.click('#leavePreview')
 s.at('#creatorMap[open][data-mode=play]').wait_for(timeout=190000)
 s.at('#spawn-malmo').wait_for(timeout=32000)
 assert s.at('#spawn-stockholm').is_visible()
 assert not urlparse(s.p.url).query and s.at('#uploadBuild').is_hidden()
 h.settled(s)
 assert not s.at('#placeMarks .map-plus,#placeMarks [data-status=Started],#placeMarks [data-status=Private]').count()
 s.shot('spawn-choices',False)
 # A missed tap or an unbuilt coordinate cannot silently start a new kit.
 h.choose(s,'60.1695, 24.9354')
 assert s.at('#creatorMap').get_attribute('data-mode')=='play'
 assert not s.at('#kitButton,#cityDownload,#uploadBuild:visible,#buildInside').count()
 assert s.at('#spawn-stockholm').is_visible()
 assert 'isn’t playable' in s.at('#sheetContent').inner_text()
 s.click('#spawn-malmo')
 s.at('#creatorMap').wait_for(state='hidden',timeout=45000)
 s.at('#buildMode[data-resume=yes]').wait_for(timeout=32000)

def check_focus(s,stage,name):
 s.at('#creatorMap[data-stage='+stage+'] .saved-area').wait_for(timeout=42000)
 h.settled(s)
 assert name in s.at('#siteName').inner_text()
 assert s.at('#placeMarks button.map-label,#kitButton,#cityDownload,#uploadDock:visible').count()==0
 assert not s.at('#atlasMap .area-step:visible').count()
 assert s.at('#placeMarks .saved-area').get_attribute('data-stage')==stage
 before=s.at('#sheetContent').inner_text()
 # A second tap on the original footprint cannot silently select a new spot.
 b=s.at('.saved-area').bounding_box()
 x,y=b['x']+b['width']/2,b['y']+b['height']/2
 if s.mobile:s.p.touchscreen.tap(x,y)
 else:s.p.mouse.click(x,y)
 s.p.wait_for_timeout(175)
 assert s.at('#sheetContent').inner_text()==before

def return_flow(s):
 posts=[]
 s.ctx.on('request',lambda r:posts.append(urlparse(r.url).path) if r.method=='POST' else None)
 s.ctx.add_cookies([{'name':'synthetic-session','value':'allowed','url':h.origin,
                    'httpOnly':True,'secure':True,'sameSite':'Strict'}])
 parts=[]
 def restrict(r):
  session='synthetic-session=allowed' in (r.request.header_value('cookie') or '')
  parts.append((session,urlparse(r.request.url).path.split('/')[-2:]))
  if not session or len(parts)==1:return r.fulfill(status=401,body='Sign in privately.')
  return r.fallback()
 s.ctx.route('**/api/creator/bytes/**',restrict)
 s.main('/?qa=owner')
 s.click('#buildMode')
 s.at('#placeMarks button[data-status=Unfounded]').first.wait_for(timeout=45000)
 # A release-identical browser cache hit can skip the large game parts.
 # Exercise the cold (every part protected) branch too.
 s.p.route('**/game.js',lambda r:r.fulfill(status=504,body='cache miss') if r.request.resource_type=='fetch' else r.fallback())
 selected(s,'Göteborg')
 assert s.at('#siteName').inner_text()=='Göteborg'
 s.shot('choose-goteborg',False)
 s.click('#cityDownload')
 s.at('#siteNote').filter(has_text='sign in').wait_for(timeout=60000)
 assert s.at('#cityDownload').inner_text()=='Retry download'
 assert not s.at('#uploadFinished').count()
 s.shot('session-retry',False)
 kit=download(s,'#cityDownload')
 assert all(p[0] for p in parts),parts
 assert {p[1][0] for p in parts}=={'index.html','game.js','style.css','registry'},parts
 with zipfile.ZipFile(io.BytesIO(kit)) as z:
  assert not z.testzip()
  meta=json.loads(z.read('plan.json'))
  assert meta['plan']['cityId']=='2711537'
 h.log('PASS restricted same-origin cookie, 401, retry, verified Göteborg ZIP',len(parts),sha(kit))
 s.new_tab()
 s.main('/')
 s.at('#buildMode[data-resume=yes]').wait_for()
 s.click('#buildMode')
 check_focus(s,'downloaded','Göteborg')
 s.shot('resume-kit',False)
 assert download(s,'#downloadAgain')==kit
 s.click('#creatorBack')
 s.at('#creatorMap').wait_for(state='hidden')
 s.click('#globe')
 s.click('#modeBuild')
 s.at('.map-label[data-status=Started]').first.wait_for(timeout=30000)
 h.settled(s)
 assert s.at('#placeMarks button.map-label').filter(has_text='Göteborg').count()==1
 s.shot('one-marker',False)
 s.click(s.at('.map-label[data-status=Started]').first)
 check_focus(s,'downloaded','Göteborg')
 s.click('#closeSheet')
 h.log('PASS exact redownload, no duplicate pill, protected selection, explicit regular map')
 # This is a separate, valid multi-part area with a bundled reference.
 raw=(fixtures/'centre.br.json').read_bytes()
 s.file('#uploadBuild',raw,'unrelated-name.br.json')
 h.confirm(s)
 check_play(s,'Helsinki')
 s.shot('preview-play',False)
 draft=s.p.url
 s.click('#buildBadge')
 s.at('#publishBuild').wait_for(timeout=21000)
 assert s.at('#publishBuild').inner_text()=='Publish displayed area'
 text=s.at('#buildPanel').inner_text().lower()
 assert all(word not in text for word in ('chunk','builder kit','centre','district','download zip'))
 assert download(s,s.p.get_by_role('button',name='Download original file',exact=True))==raw
 s.shot('area-review',False)
 s.click('#closeBuildPanel')
 s.click('#globe')
 exit_choice(s)
 s.shot('preview-map',False)
 s.click('#stayPreview')
 assert s.p.url==draft and not s.at('dialog[open]').count()
 s.p.keyboard.press('m')
 exit_choice(s)
 s.p.keyboard.press('Escape')
 s.at('#previewMap').wait_for(state='hidden')
 s.click('#help')
 assert 'draft stays private' in s.at('#guideMoment').text_content()
 s.click('#guideMap')
 exit_choice(s)
 s.click('#stayPreview')
 assert s.p.url==draft and not s.at('dialog[open]').count()
 h.log('PASS one review, exact original, minimap, keyboard, Help, stay and cancel')
 before=parts.copy()
 return_to_game(s)
 s.click('#buildMode')
 check_focus(s,'return','Helsinki')
 assert s.at('#confirmPreview').inner_text()=='Continue preview'
 assert s.at('#uploadRevision').is_visible() and s.at('#allDrafts').is_visible()
 s.shot('resume-area',False)
 s.click('#closeSheet')
 s.at('.map-label[data-status=Private]').first.wait_for(timeout=25000)
 assert s.at('#placeMarks .map-label').filter(has_text='Helsinki').count()==1
 s.click('.map-label[data-status=Private]')
 check_focus(s,'return','Helsinki')
 s.click('#allDrafts')
 s.click(s.at('#sheetContent .br-item').filter(has_text='Göteborg').first)
 check_focus(s,'downloaded','Göteborg')
 # Returning to an older kit is consistent in the same map and after restart.
 s.click('#closeSheet')
 assert 'Göteborg' in s.at('#sheetContent .resume-name').inner_text()
 s.click('#continueBuild')
 check_focus(s,'downloaded','Göteborg')
 s.new_tab()
 s.main('/')
 s.click('#buildMode')
 check_focus(s,'downloaded','Göteborg')
 assert download(s,'#downloadAgain')==kit and parts==before
 assert not set(posts).intersection(['/api/creator/reserve','/api/creator/renew','/api/build-checks','/api/creator/publish','/api/creator/publish-city'])
 assert not s.bad
 h.log('PASS leave → Play → spawn → latest area → older kit → reload → same bytes, no publish')

def migration(s):
 # Reuse the same isolated HTTPS origin and IndexedDB through the upgrade.
 # Check both the old top-level receipt and a deep link to its second part.
 posts=[]
 s.ctx.on('request',lambda r:posts.append(urlparse(r.url).path) if r.method=='POST' else None)
 s.main('/?qa=owner')
 old=s.at('meta[name=br-replay-release]').get_attribute('content')
 s.click('#buildMode')
 s.at('#placeMarks button[data-status]').first.wait_for(timeout=45000)
 selected(s,'Helsinki')
 kit=download(s,'#cityDownload')
 raw,meta=h.finish_test_city(io.BytesIO(kit))
 package=json.loads(raw)
 s.file('#uploadFinished',raw)
 s.at('#confirmPreview').wait_for()
 assert 'Build received · Preview ready' in s.at('#mapSheet').inner_text()
 h.confirm(s)
 s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=170000)
 s.ready()
 s.click('#buildBadge')
 s.at('#buildBody button.br-item').first.wait_for(timeout=20000)
 assert s.at('#buildBody button.br-item').count()==len(package['chunks'])
 second=s.e("""async()=>new Promise(resolve=>{
   const open=indexedDB.open('base-reality.creator',1)
   open.onsuccess=()=>{
     const store=open.result.transaction('builds').objectStore('builds')
     const req=store.getAll()
     req.onsuccess=()=>{
       const root=req.result.find(item=>item.cityPlan)
       open.result.close()
       resolve(root.playable&&root.ids[1])
     }
   }
 })""")
 assert second
 h.log('PASS older compiled ZIP matched on original build, old manual buttons reproduced',old)
 s.p.close()
 h.worker.close()
 h.worker=h.Worker()
 s.new_tab()
 s.main('/')
 new=s.at('meta[name=br-replay-release]').get_attribute('content')
 assert old!=new
 s.click('#buildMode')
 check_focus(s,'return','Helsinki')
 s.click('#howToBuild')
 assert download(s,'#infoRedownload')==kit
 s.click('#infoBack')
 s.click('#reviewSaved')
 s.at('#publishBuild').wait_for()
 assert 'chunk' not in s.at('#buildPanel').inner_text().lower()
 assert download(s,s.p.get_by_role('button',name='Download original file',exact=True))==raw
 s.click('#closeBuildPanel')
 s.click('#confirmPreview')
 check_play(s,'Helsinki')
 s.new_tab()
 s.main('/?draft='+second+'&create=area',ready=False)
 check_play(s,'Helsinki')
 s.click('#buildBadge')
 s.at('#publishBuild').wait_for()
 assert s.at('#buildTitle').inner_text()=='Helsinki'
 assert download(s,s.p.get_by_role('button',name='Download original file',exact=True))==raw
 # The Build entry parameter cannot override preview isolation, either
 # on arrival or via the failed/cancelled revision paths.
 s.file(s.p.get_by_role('button',name='Upload a revision',exact=True),(fixtures/'district.br.json').read_bytes())
 s.at('#buildPanel .checkNote small').filter(has_text='package.selection').wait_for(timeout=25000)
 assert s.at('#creatorMap').is_hidden()
 assert s.at('#chooseRevision').is_visible() and s.at('#confirmPreview').count()==0
 assert s.at('#buildTitle').inner_text()=='Different area'
 s.file('#chooseRevision',raw)
 s.at('#confirmPreview').wait_for(timeout=30000)
 s.file('#chooseAnother',(fixtures/'district.br.json').read_bytes())
 s.at('#chooseRevision').wait_for(timeout=30000)
 assert s.at('#creatorMap').is_hidden() and s.at('#confirmPreview').count()==0
 s.click('#closeBuildPanel')
 s.click('#buildBadge')
 s.at('#publishBuild').wait_for()
 s.file(s.p.get_by_role('button',name='Upload a revision',exact=True),raw)
 s.at('#confirmPreview').wait_for(timeout=30000)
 assert s.at('#creatorMap').is_hidden() and s.at('#cityDownload').count()==0
 s.button('Cancel')
 assert second in s.p.url and s.at('#buildMode').is_hidden()
 s.click('#globe')
 exit_choice(s)
 assert not any('/publish' in p or p in ['/api/creator/reserve','/api/creator/renew','/api/build-checks'] for p in posts)
 h.log('PASS same-origin',old,'→',new,'unchanged ZIP + raw file, resume and old direct link, revision isolation',sha(kit),sha(raw))

# Use the shipped geometry and collision code, stage only the approach. Cross
# by real key/touch events, including the return trip. No frame-rate claim.
probe="""import {cityPoint as crossingPoint} from './creator/city-stream.js'
import {edgeDistance as roomDistance} from './creator/contract.js'
// in scene
G.fall=()=>{hp=0;endLife('other');G.dt(54,118)}
G.picks=()=>{
 const plan=G.created.previewPlan(),parts=plan.parts
 const ranges=ps=>{
  const xs=ps.map(p=>p[0]),zs=ps.map(p=>p[1])
  return [Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]
 }
 const [l,t,r,b]=ranges(parts.flatMap(p=>p.ring))
 const canvas=document.querySelector('#previewPlan'),box=canvas.getBoundingClientRect()
 const w=canvas.clientWidth,h=canvas.clientHeight,k=Math.min((w-104)/(r-l),(h-106)/(b-t))
 return parts.map((p,i)=>{
  const [a,c,d,e]=ranges(p.ring)
  let best=-1,pixel
  for(let x=a;x<d;x+=3)for(let z=c;z<e;z+=3){
   const away=roomDistance(p.ring,x,z)
   if(away<=best)continue
   best=away
   pixel=[box.left+w/2-(w<700?19:0)+(x-(l+r)/2)*k,box.top+h/2+6+(z-(t+b)/2)*k]
  }
  return {i,pixel,loaded:!!plan.asset(p)}
 }).sort((a,b)=>a.loaded-b.loaded)
}
G.approach=(a,b)=>{
 const data=G.created.primary
 const parts=Array.from(data.area.parts.values())
 const from=parts[a],to=parts[b],link=from.place.links.find(l=>l.id===to.place.id)
 const [x,z]=crossingPoint(data.site,link.ll)
 for(let i=0;i<32;i++){
   const dx=Math.cos(i*Math.PI/16),dz=Math.sin(i*Math.PI/16)
   const steps=Array.from({length:43},(_,j)=>[x+dx*(j-9)*.1,z+dz*(j-9)*.1])
   if(roomDistance(from.ring,...steps[0])<.56||roomDistance(to.ring,...steps.at(-1))<.45)continue
   const yaw=Math.atan2(-dx,-dz)
   G.cam(...steps[0],yaw,.1)
   G.dt(54,8)
   if(G.created.current?.place.ordinal!==a||!steps.slice(0,20).every(p=>G.created.clear(...p)))continue
   return {a,b,yaw,first:steps[0],last:steps.at(-1)}
 }
 throw Error('Could not stage an open crossing '+a+' → '+b)
}
"""
def walk(s):
 s.main('/?qa=owner')
 s.click('#buildMode')
 s.at('#creatorMap[open] #uploadBuild').wait_for()
 raw=(fixtures/'centre.br.json').read_bytes()
 s.file('#uploadBuild',raw)
 h.confirm(s)
 check_play(s,'Helsinki')
 url=s.p.url
 route=s.e("""()=>{
   const p=Array.from(G.created.primary.area.parts.values())
   const to=l=>p.findIndex(q=>q.place.id===l.id)
   const b=p[0].place.links.map(to).find(i=>p[i].place.links.length>1)
   const c=p[b].place.links.map(to).find(i=>i!==0)
   return [0,b,c,b,0]
 }""")
 for i,(a,b) in enumerate(zip(route,route[1:])):
  start=s.e('([a,b])=>G.approach(a,b)',[a,b])
  if not i:s.shot('seam-start')
  path=h.step(s,'w',10 if s.mobile else 15,47,51)
  end=s.e('G.dt(28,3);G.created.current?.place.ordinal')
  assert end==b,(start,path,end,s.e('G.status()'))
  assert s.p.url==url and s.at('#street').text_content()=='Helsinki'
  assert s.at('#buildMode').is_hidden() and not s.at('dialog[open]').count()
  if i==1:
   s.shot('seam-far')
   s.click('#buildBadge')
   s.at('#publishBuild').wait_for()
   assert s.at('#buildTitle').inner_text()=='Helsinki'
   assert download(s,s.p.get_by_role('button',name='Download original file',exact=True))==raw
   s.click('#closeBuildPanel')
  s.e('G.dt(50,14)')
  h.log('PASS crossed',a,b,'using',s.device,'steps',len(path))
 s.click('#reset')
 s.e('G.dt(40,6)')
 assert s.e('G.created.current.place.ordinal')==0
 s.click('#globe')
 exit_choice(s)
 bounds=s.at('#previewPlan').bounding_box()
 h.tap(s,bounds['x']+8,bounds['y']+12)
 assert s.at('#previewSpawn').is_disabled() and 'inside' in s.at('#previewMapHint').inner_text()
 s.click('#previewPlus')
 s.click('#previewFit')
 picks=s.e('G.picks()')
 assert any(not row['loaded'] for row in picks),picks
 for j,row in enumerate(picks):
  if j:
   s.click('#globe')
   exit_choice(s)
  h.tap(s,*row['pixel'])
  assert s.at('#previewSpawn').is_enabled(),(row,s.at('#previewMapHint').inner_text())
  if not j:s.shot('selected-preview-map',False)
  s.click('#previewSpawn')
  assert not s.at('dialog[open]').count(),(row,s.at('#previewMapHint').inner_text())
  s.e('G.dt(42,4)')
  assert s.p.url==url and s.e('G.created.current?.place.ordinal')==row['i'],(row,s.e('G.status()'))
  assert s.e('G.created.clear(...G.me.slice(0,2))')
 h.log('PASS tapped outside, zoomed, spawned across',len(picks),'sections including unloaded streets')
 if not s.mobile:
  s.p.keyboard.press('m')
  exit_choice(s)
  s.p.keyboard.press('Shift+ArrowRight')
  assert s.at('#previewSpawn').is_enabled()
  s.p.keyboard.press('Enter')
  assert not s.at('dialog[open]').count()
 h.log('PASS complete preview kept the same route, title, original and controls across',route)
 s.e('G.fall()')
 s.at('#knockout[open]').wait_for(timeout=16000)
 assert s.at('#knockoutShare').inner_text()=='Send the game to a friend'
 s.click('#knockoutCity')
 exit_choice(s)
 s.click('#stayPreview')
 s.e('G.dt(54,8)')
 s.at('#knockout[open]').wait_for(timeout=16000)
 s.click('#knockoutRespawn')
 s.e('G.dt(54,16)')
 assert s.p.url==url and not s.at('dialog[open],#buildMode:visible').count()
 assert s.e('G.created.current.place.ordinal')==0
 h.log('PASS knockout → other city → stay → respawn in the same private area')

def run(browser,case):
 h.worker=worker_at(os.environ['BR_PREVIOUS']) if case=='migration' else h.Worker()
 if case.startswith('walk'):h.app=h.instrument(probe)
 s=h.Session(browser,case!='walk-desktop',not case.startswith('walk'))
 try:
  if case=='return':return_flow(s)
  elif case=='migration':migration(s)
  elif case in ['walk','walk-desktop']:walk(s)
  else:raise ValueError(case)
 except Exception:
  s.report()
  if h.P:s.shot('area-failure',False)
  raise
 finally:
  s.close()
  h.worker.close()

if __name__=='__main__':
 with h.sync_playwright() as pw:
  h.pw=pw
  b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-gpu-rasterization','--enable-webgl'])
  for case in sys.argv[1:] or ['return']:run(b,case)
  b.close()
