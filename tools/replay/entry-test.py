"""Entry → consent → real game controls → owner UI. All requests are local.
Run from repo root after the private build, optionally with --kit to build
a real block ZIP or --decline to exercise revocation and re-entry.
"""
import sys, os, re, json, base64, gzip, shutil, subprocess, time, tempfile
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
sys.path.insert(0,str(Path('tools/creator').resolve()))
import browser as h
from playwright.sync_api import sync_playwright

class Harness(h.Worker):
 def __init__(self):
  self.proc=subprocess.Popen(['node','tools/replay/bridge.mjs'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
  self.posts=[];self.failures=[];self.aggregate=[];self.payloads=[]
 def exchange(self,data):
  self.proc.stdin.write(json.dumps(data)+'\n');self.proc.stdin.flush()
  return json.loads(self.proc.stdout.readline())
 def report(self):
  return self.exchange({'op':'report'})
 def visit(self,url,fixture='review'):
  response=self.exchange(dict(url=h.origin+url,method='GET',headers={},fixture=fixture))
  assert response['status']==200,(url,response['status'])
  return json.loads(base64.b64decode(response['data']))
 def respond(self,r,fixture=''):
  q=r.request
  if urlsplit(q.url).hostname!='playtest.invalid':return r.abort()
  data=q.post_data_buffer or b''
  if q.url.endswith('/api/journey') and q.method=='POST':
   if q.headers.get('x-br-replay'):
    op='part' if q.headers.get('x-br-part') else json.loads(data)['op']
    self.posts.append((op,len(data)))
    if op=='part':
     raw=data if q.headers.get('x-br-flush') else gzip.decompress(data)
     self.payloads.append(json.loads(raw))
   else:
    self.aggregate.append(json.loads(data))
  answer=self.exchange(dict(url=q.url,method=q.method,headers=q.headers,
    body=base64.b64encode(data).decode(),fixture=fixture))
  payload=base64.b64decode(answer['data'])
  if answer['status']>=400 and '/api/journey' in q.url:
   self.failures.append((answer['status'],payload[:130]))
   h.log('measurement response',self.failures[-1])
  r.fulfill(status=answer['status'],headers=answer['headers'],body=payload)
 def owner(self,browser,folder,built_sample=False,exercise=False):
  owner=browser.new_context(viewport={'width':1100,'height':842},service_workers='block')
  owner.route('**/*',lambda r:self.respond(r,'review'))
  p=owner.new_page();errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('console',lambda m:h.log('owner error',m.text[:136]) if m.type=='error' else None)
  p.set_default_timeout(75000)
  p.goto(h.origin+'/admin#replays')
  p.locator('#dash').wait_for()
  if exercise:
   p.locator('#rdStatus').filter(has_text='No replays').wait_for()
   assert p.locator('#rdOpen').is_disabled()
   p.locator('#rdAudience').click()
   p.locator('#rdTitle').filter(has_text='My builder tests').wait_for()
  p.locator('#rdOpen:enabled').wait_for()
  assert p.locator('#rdFeatures tbody tr').count()>=20
  p.locator('#rdVisit').select_option(index=p.locator('#rdVisit option').count()-1)
  p.locator('#rdOpen').click()
  # An opt-in from Help starts with a UI-only segment. Seek deliberately
  # to an actual gameplay sample before asserting native renderer startup.
  slider=p.locator('.rp-seek').first
  slider.wait_for()
  if '--kit' in sys.argv or exercise:
   findings=p.locator('#rdFindings').inner_text()
   assert '1 opened' in findings and '1 playable' in findings and '0 unknown' in findings,findings
   if '--publish' in sys.argv:assert '1 completed' in findings,findings
   p.locator('#rdNext').click()
   p.locator('#rdBack').wait_for()
   slider.wait_for()
   assert 'Linked build step' in p.locator('#rdTitleLine').inner_text()
   assert 'SecretHandleQA' not in p.locator('#replays').inner_text()
   assert not p.locator('iframe.rp-stage').count()
   p.locator('#rdBack').click()
   slider.wait_for()
   assert not p.locator('#rdBack').is_visible()
   p.evaluate("document.querySelector('#rdTitle').scrollIntoView({block:'start'})")
   p.screenshot(path=folder/'owner-builder.jpg',quality=90)
   assert not errors,errors
   owner.close()
   h.log('PASS owner UI follows upload to private play and back, with a withheld scene')
   return
  first=next(f[0] for c in json.loads((folder/'review-0.json').read_text())['chunks'] for f in c['frames'] if len(f)>5)
  slider.evaluate("(x,t)=>{x.value=t;x.dispatchEvent(new Event('input'))}",first)
  h.log('viewer opening',p.locator('.rp-status').inner_text(),p.locator('.rp-note').inner_text())
  p.locator('iframe.rp-stage').first.wait_for(state='attached')
  p.wait_for_function("() => document.querySelector('iframe.rp-stage')?.contentWindow?.brReplayStage?.rendered",timeout=125000)
  h.log('owner stage',p.locator('.rp-status').inner_text())
  p.evaluate("document.querySelector('#rdTitleLine').scrollIntoView({block:'start'})")
  p.locator('.rp-play').first.click()
  p.wait_for_timeout(400)
  p.locator('.rp-play').first.click()
  p.locator('.rp-seek').first.evaluate("""x=>{x.value=Number(x.min)+.3*(x.max-x.min);x.dispatchEvent(new Event('input'))}""")
  p.wait_for_timeout(450)
  p.screenshot(path=folder/'viewer.jpg',quality=90)
  assert not p.evaluate("document.body.innerText.includes('secret-fixture')")
  assert p.locator('#rdPlayer .rp-events').count()
  p.locator('#rdClose').click()
  assert not p.locator('.rp-stage').count()
  if built_sample:
   p.locator('#rdSample').click()
   p.wait_for_function("() => document.querySelector('iframe.rp-stage')?.contentWindow?.brReplayStage?.rendered",timeout=125000)
   p.locator('#rdClose').click()
  p.locator('#replays').scroll_into_view_if_needed()
  p.screenshot(path=folder/'desk.jpg',quality=88)
  p.set_viewport_size({'width':375,'height':790})
  p.evaluate("document.querySelector('#replays').scrollIntoView({block:'start'})")
  p.screenshot(path=folder/'desk-mobile.jpg',quality=88)
  assert p.locator('#replays').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
  assert not errors,errors
  owner.close()
  h.log('PASS private /admin controls, stage, playback, seek, mobile layout and preserved reports')

def wait(s,condition,n=110):
 for i in range(n):
  if condition():return
  s.p.wait_for_timeout(125)
 raise AssertionError('Missing result '+repr(h.worker.posts[-10:])+' '+s.at('#traceNotice').text_content())

def offer(s,folder,decline=False):
 s.main('/?utm_source=x&utm_campaign=replay_qa')
 s.at('#traceYes').wait_for(timeout=11000)
 assert not h.worker.posts
 # Screenshot capture can exceed the optional 18 s invitation on software
 # WebGL. Use the existing keyboard focus affordance while inspecting it.
 # No choice is made or permission granted until the actual tap.
 s.at('#traceNo').focus()
 s.p.screenshot(path=folder/'choice.jpg',quality=90)
 assert not h.worker.posts and s.at('#traceYes').is_visible()
 s.click('#traceNo' if decline else '#traceYes')
 if decline:
  s.click('#help')
  assert s.at('#traceToggle').get_attribute('aria-pressed')=='false' and not h.worker.posts
  s.click('#traceToggle')
 wait(s,lambda:'Sharing this tab' in (s.at('#traceNotice').text_content() or ''))
 if decline:s.click('#guide .close')
 assert not s.bad
 h.log('PASS no upgrade from historical consent, explicit opt-in',s.at('#traceToggle').get_attribute('aria-pressed'))

def walk(s,folder):
 c=s.ctx.new_cdp_session(s.p)
 def touch(phase,*points):
  c.send('Input.dispatchTouchEvent',{'type':'touch'+phase,'touchPoints':[dict(x=x,y=y,id=i+1) for i,(x,y) in enumerate(points)]})
 def step(n):
  for _ in range(n):s.e('stepGame()')
 touch('Start',(95,665))
 touch('Move',(95,574))
 step(5)
 touch('Start',(95,574),(321,629))
 for x in (300,263,224):
  touch('Move',(95,574),(x,650))
  step(2)
 touch('End')
 step(2)
 s.p.screenshot(path=folder/'walk.jpg',quality=90)
 touch('Start',(295,420));touch('End')
 step(2)
 s.click('#help')
 s.click('#guideFeedback')
 s.at('#feedbackText').fill('secret-fixture with movement keys WASD')
 s.at('#feedbackText').press('ArrowLeft')
 s.click('#feedbackClose')
 if s.at('#guide').is_visible():s.click('#guide .close')
 step(2)
 s.click('#buildMode')
 s.at('#creatorMap[open] #uploadBuild').wait_for()
 h.settled(s)
 s.click('#atlasPlus')
 h.settled(s)
 s.at('#findAddress').fill('secret-fixture query')
 s.at('#findAddress').fill('')
 s.file('#uploadBuild',b'{"secret-fixture":"never send"','secret-fixture.br.json')
 s.at('.checkNote small').filter(has_text='json.invalid').first.wait_for()
 s.p.screenshot(path=folder/'upload-failure.jpg',quality=90)
 s.click('#closeBuildPanel')
 s.click('#creatorBack')
 step(2)
 s.p.evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}))")
 wait(s,lambda:any(row[2]=='leave' for chunk in h.worker.payloads for row in chunk['events']))
 h.log('PASS walk, two touches, look, Help, map zoom, failed file and page exit',h.worker.posts)

def kit(s,folder):
 s.click('#buildMode')
 s.at('#creatorMap[open] #uploadBuild').wait_for()
 h.settled(s)
 h.choose(s,'55.5914920, 12.9831200')
 h.pick_mode(s,'area')
 with tempfile.TemporaryDirectory(prefix='br-check-') as out:
  h.kit(s,save_to=str(Path(out)/'kit.zip'))
 raw=s.outfile
 s.file('#uploadFinished',b'PK\x03\x04','secret-fixture.zip')
 s.at('.checkNote small').filter(has_text='file.zip').first.wait_for()
 s.p.screenshot(path=folder/'kit-repair.jpg',quality=87)
 s.file(s.p.get_by_role('button',name='Choose a file',exact=True),raw,'secret-fixture.br.json')
 h.confirm(s)
 s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=190000)
 s.ready()
 assert 'Review' in s.at('#buildBadge').inner_text()
 s.p.screenshot(path=folder/'private-draft.jpg',quality=87)
 s.click('#buildBadge')
 s.at('#buildPanel[open]').wait_for()
 s.button('Publish displayed area')
 s.at('#buildPanel a').filter(has_text='Sign in').first.wait_for()
 if '--publish' in sys.argv:
  link=s.at('#buildCommands a.br-primary')
  ret=parse_qs(urlsplit(link.get_attribute('href')).query)['return_to'][0]
  assert ret=='/?'+urlsplit(s.p.url).query+'&publish=1'
  def signin(r):
   s.fixture='author'
   r.fulfill(content_type='text/html',body='<script>location.replace('+json.dumps(ret)+')</script>')
  s.p.route('**/signin-with-chatgpt*',signin)
  s.click(link)
  s.p.wait_for_url('**/*publish=1',wait_until='domcontentloaded',timeout=130000)
  s.ready()
  s.at('#publicHandle').fill('SecretHandleQA')
  s.button('Save handle')
  s.at('#buildCommands .br-primary').filter(has_text='Publish').wait_for()
  s.p.route('**/api/creator/publish',lambda r:r.fulfill(status=503,json={'error':'secret-fixture'}),times=1)
  s.button('Publish displayed area')
  s.at('.checkNote small').filter(has_text='publish.network').first.wait_for()
  s.button('Publish displayed area')
  s.p.wait_for_url('**/?build=*',wait_until='domcontentloaded',timeout=155000)
  s.ready()
  h.log('PASS synthetic sign-in return, publish refused then retried against ephemeral D1')
 s.p.wait_for_timeout(3600)
 s.e("window.dispatchEvent(new PageTransitionEvent('pagehide'))")
 wait(s,lambda:any(row[2]=='check' and row[3]=='preview.playable' for c in h.worker.payloads for row in c['events']))
 h.log('PASS kit ZIP, finish tool, chooser, ZIP error, repair, private preview playable, sign-in boundary')

def review(folder):
 w=h.worker
 data=w.report()
 assert not data['legacy'] and not data['checks'],data
 assert len(data['sessions'])>0 and all(r['part'] for r in data['sessions']),data['sessions']
 assert w.aggregate and all(not p['events'] and not p['detail'] and not p['progress']['places'] for p in w.aggregate)
 assert not any(code!=409 for code,_ in w.failures),w.failures
 report=w.visit('/api/replay?mode=sessions')
 assert report['coverage']['runs']>=len(data['sessions'])
 events=[]
 for i,s in enumerate(reversed(report['sessions'])):
  parts=[];after=0
  while True:
   page=w.visit('/api/replay?mode=chunks&id='+s['id']+'&after='+str(after))
   parts+=page['chunks'];after=page['after']
   if not after:break
  rows=[r for part in parts for r in part['events']]
  events+=rows
  assert s['part']==len(parts)
  assert 'secret-fixture' not in json.dumps([parts,s])
  assert 'SecretHandleQA' not in json.dumps([parts,s])
  if i:assert all(len(f)<=5 for p in parts for f in p['frames'])
  evidence={'chunks':parts,'release':s['release']}
  (folder/('review-%d.json'%i)).write_text(json.dumps(evidence,separators=(',',':')))
  (folder/('evidence-%d.json'%i)).write_text(json.dumps(s['summary'],indent=2))
  h.log('recorded',i,'frames',s['frames'],'events',s['events'],'bytes',s['bytes'],'duration',s['end']-s['start'],'steps',[r[3] for r in rows if r[2]=='check'])
 kinds={r[2] for r in events}
 if '--kit' in sys.argv:
  checks={r[3] for r in events if r[2]=='check'}
  assert {'file.zip','storage.saved','preview.requested','preview.opened','preview.playable','signin.required'}<=checks,checks
  assert {'kit','upload','preview'}<=kinds
  segments=list(reversed(report['sessions']))
  assert segments[1]['via']=='preview' and segments[1]['prior']==segments[0]['id']
  if '--publish' in sys.argv:
   assert {'signin.opened','signin.returned','signin.profile','publish.network','publish.complete'}<=checks,checks
   assert 'publish' in kinds
   assert [s['via'] for s in segments]==[None,'preview','signin','saved']
   assert all(b['prior']==a['id'] for a,b in zip(segments,segments[1:]))
   h.log('PASS same-tab consented builder transition chain, no external or typed content')
  assert '55.591492' not in str(w.payloads)
 else:
  assert {'press','drag','release','help','map','screen','view','check','feedback_open','leave'}<=kinds,kinds
  assert any(row[2]=='check' and row[3]=='json.invalid' for row in events)
  assert any(row[2]=='press' and row[6]==2 for row in events)
  assert not any(row[2]=='key' for row in events)
 h.log('PASS player-data exclusions, no duplicate trace or separate build checks, private owner read',len(events),'events')

def ownerExercise(browser,folder):
 w=h.worker
 path='/?qa=builder-replay'
 for who,status in [('',302),('author',403)]:
  response=w.exchange(dict(url=h.origin+path,method='GET',headers={},fixture=who))
  assert response['status']==status,response['status']
  if not who:assert parse_qs(urlsplit(response['headers']['location']).query)['return_to']==[path]
 s=h.Session(browser,True,True,'review')
 try:
  # Synthetic authenticated owner at the game entry (not only API calls).
  s.ctx.route(re.compile(r'^https://playtest\.invalid/(\?|$)'),lambda r:w.respond(r,'review'))
  s.p.add_init_script("localStorage.setItem('br.skip-reports.1','1');sessionStorage.setItem('br.replay.tab.1', Date.now()+600000)")
  s.main(path)
  s.at('#traceYes').wait_for(timeout=16000)
  assert 'Record my builder test?' in s.at('#traceInvite').inner_text() and not w.posts
  s.shot('builder-test-consent',False)
  for width,height in [(412,430),(800,360),(412,840)]:
   s.p.set_viewport_size(dict(width=width,height=height))
   for name in ['traceYes','traceNo']:
    assert s.at('#'+name).evaluate('''b=>{
      const r=b.getBoundingClientRect()
      return r.height>=44&&r.top>0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&
        b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    }'''),(name,width,height,s.at('#'+name).bounding_box())
  if '--decline' in sys.argv:
   s.click('#traceNo')
   s.click('#help')
   assert not w.posts and not w.report()['sessions']
   assert s.at('#journeyChoice').is_visible() and s.at('#traceToggle').get_attribute('aria-pressed')=='false'
   s.click('#traceToggle')
  else:s.click('#traceYes')
  wait(s,lambda:'Recording builder test' in s.at('#traceNotice').text_content())
  if '--decline' in sys.argv:s.click('#guide .close')
  s.click('#buildMode')
  s.at('#creatorMap[open] #uploadBuild').wait_for()
  s.file('#uploadBuild',b'PK\x03\x04','secret-fixture.zip')
  s.at('.checkNote small').filter(has_text='file.zip').first.wait_for(timeout=27000)
  raw=(Path(os.environ['BR_TEST_FIXTURES'])/'centre.br.json').read_bytes()
  s.file(s.p.get_by_role('button',name='Choose a file',exact=True),raw,'secret-fixture.br.json')
  h.confirm(s)
  s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=170000)
  s.ready()
  h.until(s,"!location.search.includes('check=')")
  assert 'Helsinki'==s.at('#street').text_content()
  wait(s,lambda:'Recording builder test' in s.at('#traceNotice').text_content())
  s.click('#globe')
  s.at('#previewMap[open]').wait_for()
  s.click('#stayPreview')
  s.e("window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))")
  wait(s,lambda:any(e[2]=='check' and e[3]=='preview.first_chunk' for p in w.payloads for e in p['events']))
  data=w.report()
  assert not w.failures and not w.aggregate and not data['checks'] and not data['legacy'] and not data['journeys'],(w.failures,data)
  assert not w.visit('/api/replay?mode=sessions')['sessions']
  items=w.visit('/api/replay?mode=sessions&audience=builder_test')['sessions']
  assert len(items)==2 and items[0]['prior']==items[1]['id'] and items[0]['via']=='preview',[(x['source'],x['part'],x['via']) for x in items]
  assert all(r['source']=='owner_qa' and r['campaign']==None and r['part'] for r in items)
  assert 'secret-fixture' not in json.dumps([w.payloads,items]) and 'Helsinki' not in json.dumps(w.payloads)
  checks=[r[3] for p in w.payloads for r in p['events'] if r[2]=='check']
  assert {'file.zip','preview.requested','preview.opened','preview.first_chunk'}<=set(checks),checks
  assert any(r[2]=='builder' for p in w.payloads for r in p['events'])
  assert items[0]['frames']==items[0]['summary'].get('privateFrames',0)
  h.log('PASS owner test isolated, explicit, no campaign or draft content',checks)
  w.owner(browser,folder,exercise=True)
  s.e("window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))")
  s.click('#help')
  s.click('#traceToggle')
  wait(s,lambda:not w.report()['sessions'])
  assert not w.visit('/api/replay?mode=sessions&audience=builder_test')['sessions']
  assert s.e("localStorage.getItem('br.skip-reports.1')")== '1'
  assert not s.bad
  h.log('PASS withdrawn in Help, no readable records, owner exclusion preserved')
 except:
  s.report()
  h.log('Observed milestones',[r[3] for p in w.payloads for r in p['events'] if r[2]=='check'])
  s.shot('test-error',False)
  raise
 finally:s.close()

def test(browser,folder):
 w=h.worker
 s=h.Session(browser,True,True)
 s.p.add_init_script("localStorage.setItem('br.play-traces.1','yes')")
 s.p.set_default_timeout(45000)
 try:
  offer(s,folder,'--decline' in sys.argv)
  if '--kit' in sys.argv:kit(s,folder)
  else:walk(s,folder)
  s.p.wait_for_timeout(450)
  review(folder)
  if '--owner' in sys.argv:w.owner(browser,folder,os.getenv('BR_REPLAY_SAMPLE'))
  if '--decline' in sys.argv:
   s.e("window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))")
   s.click('#help')
   s.click('#traceToggle')
   wait(s,lambda:not w.report()['sessions'])
   assert w.report()['journeys']
   assert not w.visit('/api/replay?mode=sessions')['sessions']
   h.log('PASS stopping replay deletes prior uploads, preserves cumulative metrics')
  assert not s.bad
 except Exception:
  h.log('Test upload steps by transmitted packet',[[e[3] for e in p['events'] if e[2]=='check'] for p in w.payloads])
  h.log('Test stored parts',[s['part'] for s in w.report()['sessions']])
  s.report()
  s.p.screenshot(path=folder/'error.jpg',quality=85)
  raise
 finally:s.close()

if __name__=='__main__':
 folder=Path(os.environ.get('TEST_DIR') or tempfile.mkdtemp(prefix='replay-entry-'))
 folder.mkdir(parents=True,exist_ok=True)
 h.worker=Harness()
 try:
  with sync_playwright() as pw:
   h.pw=pw
   browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-gpu-rasterization','--enable-webgl'])
   if '--builder-test' in sys.argv:ownerExercise(browser,folder)
   else:test(browser,folder)
   browser.close()
 finally:h.worker.close()
