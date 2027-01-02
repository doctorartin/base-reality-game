"""Black-box UI and scene checks against the actual game and Worker, using ephemeral D1.
Run after BR_CREATOR_PREVIEW=1 npm run build. No preview or production accounts used.
Python playwright / chromium; TEST_DIR outside the checkout for optional screen captures.
All HTTPS requests are routed locally, and simulation steps are deterministic. No FPS claims.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import os,json,hashlib,base64,sys,time,subprocess,shutil,tempfile,zipfile,io
P=Path(os.environ['TEST_DIR']) if 'TEST_DIR' in os.environ else None
start=time.time()
def log(*args):print(round(time.time()-start,1),*args,flush=True)
origin='https://playtest.invalid'
stepper=Path('tools/discovery-check.py').read_text().split('stepper = """')[1].split('"""')[0]
def instrument(probe='',timing=False):
 s=Path('src/game.js').read_text()
 marker='  renderer.setAnimationLoop((now) => {'
 assert s.count(marker)==1
 s=s.replace(marker,"""
 const probe=globalThis.G={el,player,created,keys,renderer,camera,outside,openStudio,openRoom,release,
 get door(){return doorway?.slot},get walkIn(){return homes.status()},get inside(){return inside},get room(){return room},get hot(){return {stockActive,north,malmo,unbuilt,entryPlan,seat,vehicle,zoomed,overview,paused:paused()}},
 get presentation(){return {person:tour.guests[1],pole:tour.lamp,gesture,money:balance.cash}},
 get me(){return [player.x,player.z,player.level,player.angle,yaw,pitch,displayYaw]},
 get play(){return {interaction,near,streetTarget:selectedProp}},map,move,showLimit,groundMesh,districtStep,safeStep,streets,notify,
  dt(t=58,n=1,paint=false){window.skipPaint=!paint;for(let i=0;i<n;++i)runFrame(last+t);return this.status()},
  look(k=0,p=.1){displayYaw=yaw=k;pitch=p;player.angle=k+Math.PI;player.pace=0;return probe.dt(10,2,false)},
  cam(x,z,k=0,p=.1){Object.assign(player,{x,z,level:0});return probe.look(k,p)},
  status(){const place=created.current
    return {id:place?.place.id,name:place?.pkg.name,local:place?.here(player.x,player.z),x:player.x,z:player.z,
      inside,door:doorway?.slot,st:stockActive,target:creatorTarget?.o.id,paused:paused(),
      badge:el('buildBadge').hidden?'':el('buildBadge').innerText,hint:el('hint').innerText,notice:el('toast').textContent}}
 }
"""+marker)
 if timing:
  s=s.replace("try{runFrame(now);failures=0}","try{const start=performance.now();runFrame(now);G.measure?.(start,performance.now()-start);failures=0}")
 else:s=s.replace("const renderer = new T.WebGLRenderer({ canvas,","const renderer = new T.WebGLRenderer({ canvas,preserveDrawingBuffer:true,")
 marker='drawPeople(renderer,inside ? room.scene : outside.scene, camera)'
 assert s.count(marker)==1
 s=s.replace(marker,'if(!window.skipPaint)'+marker+';else player.g.updateMatrixWorld()')
 s=s.replace('journey.ready()', '''if(created.primary?.pkg.street)
        G.firstStreet=!!created.primary.asset.group.getObjectByName('Reference only · outside the claim')?.children.length
      journey.ready()''')
 s=("window.skipPaint=false;\n" if timing else "window.skipPaint=true;\n")+s
 if probe:
  head,body=probe.split('// in scene\n',1)
  slot='  renderer.setAnimationLoop((now) => {'
  s=head+s.replace(slot,body+'\n'+slot)
 cmd=['../node_modules/.bin/esbuild','--bundle','--loader:.gz=binary','--loader:.zip=binary','--loader:.md=text','--loader:.webp=dataurl','--loader:.svg=dataurl']
 return subprocess.check_output(cmd,cwd='src',input=s.encode())
# Only for kits just downloaded from the locally compiled test Worker.
# Run each checkout's own tools so a same-city but different release cannot
# accidentally stand in for the issued file in a migration test.
def finish_test_city(archive):
 with tempfile.TemporaryDirectory(prefix='br-kit-receipt-') as work:
  path=Path(work)
  with zipfile.ZipFile(archive) as z:
   assert not z.testzip()
   z.extractall(path)
  meta=json.loads((path/'plan.json').read_bytes())
  assert meta['plan']['cityId']=='658225' and meta['plan']['scale']=='centre'
  count=len(meta['plan']['chunks'])
  assert count>1
  def verify(*args):
   result=subprocess.run(['node','city.mjs',*args],cwd=work,capture_output=True,timeout=100)
   assert result.returncode==0,result.stderr[-400:]
  for n in range(1,count+1):
   # Mechanical finish only. Keep the survey, flags, rights and joins intact.
   target=path/'chunks'/str(n)/'work.json'
   part=json.loads(target.read_bytes())
   part.update(name=f'Private QA {n}',credit='© OpenStreetMap contributors (ODbL 1.0) · Offline QA fixture. Estimated materials only.')
   for j,house in enumerate(part['street']['houses']):
    house.update(tint=['#d0b89f','#bf957b','#dddace','#b7ab95'][(j+n-1)%4],wall='ochre' if j%2 else 'lime')
   target.write_text(json.dumps(part,ensure_ascii=False))
   verify('check',str(n))
  verify('finish')
  raw=(path/meta['output']).read_bytes()
  pkg=json.loads(raw)
  assert pkg['plan']==meta['plan'] and len(pkg['chunks'])==count
  assert meta['output'].endswith('.br.json')
  log('PASS compiled touch ZIP → city.mjs check / finish',count,'chunks',hashlib.sha256(raw).hexdigest())
  return raw,meta

class Worker:
 def __init__(self):
  self.proc=subprocess.Popen(['node','tools/creator/bridge.mjs'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
 def respond(self,r,fixture=''):
  q=r.request
  self.proc.stdin.write(json.dumps(dict(url=q.url,method=q.method,headers=q.headers,
    body=base64.b64encode(q.post_data_buffer or b'').decode(),fixture=fixture))+'\n')
  self.proc.stdin.flush()
  line=self.proc.stdout.readline()
  while line and line[0]!='{':
   log('worker log',repr(line[:130]))
   line=self.proc.stdout.readline()
  if not line:raise RuntimeError('Worker closed before '+q.url)
  try:answer=json.loads(line)
  except Exception as e:raise RuntimeError('Worker '+q.url+' '+repr(line[:128])) from e
  payload=base64.b64decode(answer['data'])
  if answer['status']>=400:log('http',answer['status'],q.url,payload[:172])
  r.fulfill(status=answer['status'],headers=answer['headers'],body=payload)
 def close(self):
  self.proc.stdin.close()
  self.proc.wait(timeout=10)
class Session:
 def __init__(self,browser,mobile=False,release=False,fixture=''):
  self.device='mobile' if mobile else 'desktop'
  self.mobile=mobile;self.fixture=fixture;self.release=release
  self.bad=[]
  def route(r):
   u=urlparse(r.request.url)
   if u.hostname!=urlparse(origin).hostname:return r.abort()
   if u.path.startswith(('/api/','/regions/')) or u.path in ('/session-active','/cities.gz'):return worker.respond(r,self.fixture)
   if not release and u.path=='/game.js':return r.fulfill(body=app,content_type='text/javascript')
   if u.path=='/check-street.js' or release and u.path in ('/','/game.js','/style.css','/interiors','/play'):return worker.respond(r)
   path=Path('dist')/(u.path.lstrip('/') or 'index.html')
   if not path.is_file():return r.abort()
   r.fulfill(path=path)
  self.ctx=ctx=browser.new_context(viewport=dict(width=412,height=840) if mobile else dict(width=1232,height=744),is_mobile=mobile,has_touch=mobile,user_agent=(pw.devices['Pixel 7']['user_agent'] if mobile else None),device_scale_factor=1,service_workers='block',permissions=['clipboard-write','clipboard-read'])
  ctx.route('**/*',route)
  self.new_tab()
 def new_tab(self):
  if getattr(self,'p',None) and not self.p.is_closed():self.p.close()
  self.p=p=self.ctx.new_page()
  def error(e):
   log('PAGE ERROR',str(e.stack or e)[:580]); self.bad.append(str(e))
  def notice(m):
   if m.type=='error' or os.environ.get('VERBOSE') and m.type!='warning':log(m.type,m.text[:364])
   if m.type=='error' and 'Game frame' in m.text:self.bad.append(m.text[:128])
  p.on('console',notice);p.on('pageerror',error)
  p.on('requestfailed',lambda r:log('Local request failed',urlparse(r.url).path,r.failure) if r.url.startswith(origin) else None)
  p.add_init_script('('+stepper+')()')
  p.set_default_timeout(180000)
  self.e=p.evaluate
  self.at=p.locator
 def main(self,url='/',ready=True):
  log(self.device,'load',url)
  self.p.goto(origin+url,wait_until='domcontentloaded',timeout=270000)
  if ready:self.ready()
  return self
 def ready(self):
  self.p.wait_for_function("() => document.getElementById('loadingScreen')?.hidden || document.querySelector('#loadPhase')?.textContent.includes('problem')",polling=250,timeout=390000)
  assert self.e("document.getElementById('loadingScreen').hidden"),self.e('document.body.innerText.slice(0,480)')
  log(self.device,'ready',self.e('G.status()' if not self.release else 'document.body.innerText.slice(0,290)'))
  assert not self.bad,self.bad
 def shot(self,name,paint=True):
  if not P:return
  if paint and not self.release:self.e('G.dt(20,1,true)')
  self.p.screenshot(path=P/(self.device+'-'+name+'.jpg'),quality=92,timeout=140000)
  log('captured',name)
 def click(self,target):
  if isinstance(target,str):target=self.at(target)
  target.tap() if self.mobile else target.click()
 def button(self,name):
  self.click(self.p.get_by_role('button',name=name,exact=True))
 def file(self,selector,pkg,name='place.br.json'):
  with self.p.expect_file_chooser() as got:self.click(selector)
  data=pkg if isinstance(pkg,bytes) else json.dumps(pkg,ensure_ascii=False).encode()
  got.value.set_files({'name':name,'mimeType':'application/json','buffer':data})
 def report(self):
  try:log('page',self.p.url,self.p.evaluate("document.body.innerText.slice(-1350)"))
  except Exception:pass
 def close(self):
  self.ctx.close()
  assert not self.bad,self.bad
def smoke(s,key):
 s.main('/?build='+key)
 s.at('#buildBadge').wait_for()
 if not s.release:
  out=s.e('G.dt(40,2)')
  assert out.get('id')==key and not out['paused'],out
  assert out['inside']==(key=='posthuset'),out
  assert out['st']==(key=='tantolunden'),out
 s.shot(key)
 s.click('#buildBadge')
 s.at('#buildPanel[open]').wait_for()
 assert 'Approximate' in s.at('#buildPanel').inner_text(),s.at('#buildPanel').inner_text()
 s.button('Keep playing')
 if key=='husavik':
  s.click('#globe')
  s.at('#creatorMap[open]').wait_for()
  current(s,'play')
  assert 'Approx.' in s.at('#mapSheet .map-chip').inner_text()
  assert 'Húsavík' in s.at('#siteName').inner_text(),s.at('#siteName').inner_text()
  s.shot('current-place',False)
 log('PASS',s.device,key)
def reviewLayout(browser):
 # Reproduce the simultaneous first-load notices without a WebGL startup or
 # artificial waits for a one-frame state. Exercise the actual shipped CSS.
 import re
 page=browser.new_page()
 try:
  html=Path('web/index.html').read_text()
  page.route('**/*',lambda route:route.abort())
  page.set_content(re.sub(r'<script\b.*?</script>|<link\b.*?>','',html,flags=re.S))
  page.add_style_tag(content=Path('web/style.css').read_text())
  for w,h in [(320,568),(360,710),(390,844),(412,840),(780,400),(920,980),(1040,680),(1440,820)]:
   page.set_viewport_size(dict(width=w,height=h))
   for name in ['Short street','W'*48]:
    boxes=page.evaluate("""name=>{
     const list=['playLimit','buildBadge','toast'].map(id=>document.getElementById(id))
     for(const el of list) el.hidden=false
     list[0].querySelector('span').textContent=name+' · Play area ends in 11 m'
     list[1].querySelector('span').textContent='Review & publish · Approx.'
     list[2].textContent='Approximate layout · Your draft'
     return list.map(el=>{const r=el.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,el.clientWidth,el.scrollWidth]})
    }""",name)
    for i,(l,t,r,b,inner,content) in enumerate(boxes):
     assert 0<=l<r<=w and 0<=t<b<=h and content<=inner+1,(w,h,boxes)
     for x,y,z,k,*_ in boxes[:i]:
      assert r<=x or l>=z or b<=y or t>=k,(w,h,boxes)
   if w<=1000 and h>520:
    assert page.evaluate("""()=>{
     const el=document.getElementById('place')
     el.classList.add('arrive')
     return el.getBoundingClientRect().top>document.getElementById('buildBadge').getBoundingClientRect().bottom
    }"""),(w,h)
  log('PASS first-load draft, title and edge messages remain separate')
 finally:page.close()

def run():
 if any(name.endswith(':pinjourney') for name in sys.argv):reviewLayout(browser)
 errors=[]
 for spec in sys.argv[1:] or ['desktop:husavik','mobile:garden-radio']:
  device,case=spec.split(':')
  s=Session(browser,'mobile' in device,'release' in device)
  try:
   if case in cases:cases[case](s)
   else:smoke(s,case)
  except Exception as e:
   import traceback
   s.report()
   traceback.print_exc()
   errors.append((spec,str(e)[:172]))
  finally:
   try:s.close()
   except Exception as e:errors.append((spec,str(e)[:172]))
 if errors:raise AssertionError(errors)
cases={}
def until(s,expr):
 s.p.wait_for_function('() => '+expr,polling=100,timeout=80000)
def panel(s,heading):
 until(s,'document.querySelector("#buildPanel").open&&document.querySelector("#buildTitle").innerText==='+json.dumps(heading))
def settled(s):
 s.p.wait_for_function("() => !document.querySelector('#creatorMap').dataset.flying",polling=80,timeout=14000)
 s.p.wait_for_timeout(170)
def enterMap(s):
 s.main('/')
 s.click('#globe')
 s.at('#creatorMap[open]').wait_for()
 log('map open',s.device)
 s.at('#placeMarks button.map-label,#serviceState:not([hidden])').first.wait_for()
 assert s.at('#serviceState').is_hidden(),s.at('#serviceState').inner_text()
 assert s.at('#atlasTip').is_visible() and not s.at('#mapSheet').is_visible()
 assert not s.at('#picker').is_visible() and not s.at('#expandMap').is_visible()
 assert s.at('#modeBuild').is_visible() and s.at('#modePlay').get_attribute('aria-pressed')=='true'
 assert s.at('#uploadBuild').is_hidden()
 settled(s)
 # A touch on the minimap must not also tap the new search field.
 assert s.at('#findPanel').is_hidden() and not s.at('#findAddress').evaluate('e=>e===document.activeElement')
 s.shot('map-entry',False)
def choose(s,value):
 s.at('#findAddress').fill(value)
 s.click(s.at('#findResults button').first)
 s.at('#mapSheet').wait_for()
 settled(s)
def kit(s,check='',save_to=None):
 s.at('#kitButton:enabled').wait_for()
 assert not s.at('#buildPanel').is_visible()
 assert not s.at('#kitEngine,#kitLocation,#kitEvidence,.kit-options,#allowReturn').count()
 assert s.at('#siteName').inner_text().strip()
 assert s.at('#kitButton').inner_text().strip()=='Download builder kit (.zip)'
 assert s.at('#mapSheet .build-steps li').count()==3
 s.shot('assistant',False)
 with s.p.expect_download(timeout=155000) as f:
  s.click('#kitButton')
 s.at('#uploadFinished').wait_for()
 assert s.at('#confirmZIP').is_visible() and s.at('#needHelp').is_visible()
 assert 'Did you get the ZIP?' in s.at('#mapSheet').inner_text()
 assert not s.at('.ai-tiles,.build-steps li.complete').count()
 assert f.value.suggested_filename==s.at('#downloadAgain').get_attribute('title')
 assert f.value.suggested_filename.endswith(' Builder Kit.zip')
 settled(s)
 s.shot('download-requested',False)
 with zipfile.ZipFile(f.value.path()) as z:
  if save_to:
   release=json.loads(z.read('release.json'))
   assert release['offline'], 'The offline game was missing from the ZIP'
   assert all(name in z.namelist() for name in ('examples/malmo.json','view-draft.py','viewer/game.js.gz'))
   f.value.save_as(save_to)
   log('ZIP-only handoff',release['basis'],Path(save_to).stat().st_size)
  note=z.read('START.md').decode()+'\n'+z.read('BUILD.md').decode()
  audit=json.loads(z.read('coverage.json'))
  assert audit['ground']['verified']==0 and audit['aerial']['verified']==0
  assert all(k['ground']=='unverified' for k in audit['sections'])
  manifest=json.loads(z.read('manifest.json'))
  assert manifest['format']=='base-reality.build/1' and manifest['delivery']['publication'] is False
  assert manifest['output']==f.value.suggested_filename.removesuffix(' Builder Kit.zip')+' 3D package.br.json'
  assert manifest['output'] in note and manifest['delivery']['importUrl'].split('#')[1].startswith('br-import-')
  assert manifest['delivery']['enabled']==('return.key' in z.namelist())
  assert all(page in z.namelist() for page in ['COMMUNICATION.md','SECURITY.md','PROGRESS.md'])
  original=json.loads(z.read('work.json'))
  street=original.get('street',{})
  if street.get('version')==3:
   schedule=json.loads(z.read('buildings.json'))
   assert schedule['construction']==json.loads(z.read('assets.json'))['street']['construction']
   assert [h['form']['ring'] for h in schedule['houses']]==[h['ring'] for h in street['houses']]
   assert 'buildings.json' in note and 'examples/building.json' in z.namelist()
  info=json.loads(z.read('site.json'))
  s.exported=info
  assert original['selection']==info['selection']
  assert manifest['parts'][0]['selection']==info['selection'] and manifest['parts'][0]['pin']==info['pin']
  if 'roomTask' in info:
   assert 'Build true interior for the selected door only' in note
   assert audit['status']=='doorway'
  elif 'outline' in info:
   assert 'site.outline' in note and info['selection']['block']
   assert 0<info['plan']['targetMinutes']==manifest['targetMinutes']<=600
  log('guest kit',info['selection'],info.get('mark'),len(note))
  with tempfile.TemporaryDirectory() as d:
   for file in ('site.json','work.json','contract.mjs','finish.mjs'):
    z.extract(file,d)
   subprocess.run(['node','finish.mjs','work.json'],cwd=d,stdout=subprocess.PIPE,check=True)
   s.outfile=(Path(d)/'place.br.json').read_bytes()
   pkg=json.loads(s.outfile)
   if street.get('version')==3:
    review=json.loads((Path(d)/'buildings.review.json').read_text())
    assert review==schedule['houses']
   assert pkg==original
 return pkg
def confirm(s):
 s.at('#confirmPreview').wait_for()
 assert s.at('#creatorMap').get_attribute('data-stage')=='confirm'
 assert s.at('#chooseAnother').is_visible()
 assert s.at('#siteName').inner_text().strip() and 'Preview ready' in s.at('#sheetContent').inner_text()
 assert s.at('.build-steps li.complete').count()==2
 assert s.at('.build-steps [aria-current=step]').inner_text().strip()=='3 Preview'
 assert not s.at('#kitButton').is_visible() and s.at('#howToBuild').is_visible()
 s.click('#confirmPreview')
def attempt(s,pkg,frompanel=True,other=None,valid=True):
 choose=other or ('#uploadFinished' if frompanel else '#uploadBuild')
 if not frompanel and not other and not s.at('#uploadBuild').is_visible():s.click('#modeBuild')
 s.file(choose,pkg)
 if valid:confirm(s)
def inspectDraft(s,expected):
 s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=138000)
 s.ready()
 assert s.e('G.created.current?.place.draft&&G.created.current?.site.kind')==expected
 assert 'Review' in s.at('#buildBadge').inner_text()
 s.shot('preview-'+expected)
 s.click('#buildBadge')
 s.at('#buildPanel[open]').wait_for()
 assert s.at('#publishBuild').inner_text()=='Publish displayed area'
 s.click('.area-details summary')
 assert 'Approximate' in s.at('#buildPanel').inner_text()
 s.shot('review-'+expected,False)
def anonymous(s):
 s.button('Publish displayed area')
 s.at('#publishRights').wait_for()
 assert s.at('#anonymousPublish').is_disabled()
 a=s.at('#buildCommands a').filter(has_text='Sign in to get credit')
 a.wait_for()
 assert a.inner_text()=='Sign in to get credit' and a.get_attribute('target')=='_top'
 from urllib.parse import parse_qs,urlsplit
 path=urlsplit(a.get_attribute('href'))
 assert path.path=='/signin-with-chatgpt'
 assert parse_qs(path.query)['return_to']==['/?'+urlsplit(s.p.url).query+'&publish=1']
 s.shot('profile-gate',False)
 s.button('Keep playing')
def atlas(s):
 enterMap(s)
 s.at('#serviceState').wait_for(state='hidden')
 for key,value in [('area','55.6146382, 12.9714973'),('extension','Erik Dahlbergsgatan')]:
  choose(s,value)
  if key=='area':
   current(s,'play')
   assert not s.at('#buildInside').is_visible()
   s.click('#closeSheet');current(s,'browse')
   assert not s.at('[aria-label*="open space"]').count()
   continue
  pick_mode(s,key)
  assert s.at('#kitButton').is_enabled()
  s.p.wait_for_timeout(235)
  s.shot('selected-'+key,False)
 s.click('#findAddress');s.click('#atlasWorld')
 s.p.wait_for_timeout(260)
 s.shot('world',False)
 choose(s,'Turning Torso')
 pick_mode(s,'interior')
 assert 'Turning Torso' in s.at('#siteName').inner_text()
 s.shot('torso',False)
 pkg=kit(s)
 assert pkg['selection']['key']=='mma.449376.-143221.-47525'
 attempt(s,pkg)
 inspectDraft(s,'interior')
 assert s.e('G.inside')
 anonymous(s)
 log('PASS map entry, world, eligible street, no infill markers, door search, checked kit, upload, direct private lobby, publish gate')
def repair(s):
 enterMap(s)
 s.at('#serviceState').wait_for(state='hidden')
 choose(s,'Erik Dahlbergsgatan')
 pick_mode(s,'extension')
 p=kit(s)
 assert p['selection']['kind']=='extension'
 original=p['joins'][0]['x']
 p['joins'][0]['x']=original+1.57
 attempt(s,p,valid=False)
 panel(s,'One repair needed')
 assert 'joins[0]' in s.at('textarea[aria-label="Targeted repair prompt"]').input_value()
 s.shot('repair',False)
 with s.p.expect_download() as downloaded:s.button('Download original file')
 assert json.loads(downloaded.value.path().read_bytes())==p
 p['joins'][0]['x']=original+.12
 attempt(s,p,other=s.p.get_by_role('button',name='Upload repaired package'))
 inspectDraft(s,'extension')
 assert 'Fixed and re-tested' in s.at('#buildPanel').inner_text()
 assert s.e('G.created.current.pkg.joins[0].x')==original
 assert s.e('G.created.current.pkg.objects')==p['objects']
 log('PASS rejected large join, retained source, targeted prompt, corrected + checked 12 cm join, unchanged targets')
def block(s):
 enterMap(s)
 item=s.e("fetch('/api/creator/play?id=garden-radio',{headers:{'X-Junction':'16'}}).then(r=>r.json()).then(q=>q.package)")
 assert item
 attempt(s,item,False,valid=False)
 panel(s,'This spot is built')
 assert 'garden radio' in s.at('#buildPanel').inner_text()
 assert not s.at('#buildPanel textarea').count()
 assert s.at('#buildCommands .br-primary').inner_text()=='Pick another place'
 s.shot('overlap',False)
 s.button('Pick another place')
 s.at('#creatorMap[data-mode=build] #uploadBuild').wait_for()
 s.click('#findAddress');s.click('#buildList')
 s.at('#sheetContent .br-item').first.wait_for()
 assert 'Already built' in s.at('#sheetContent .br-item').first.inner_text()
 s.click(s.at('#sheetContent .br-item').first)
 panel(s,'This spot is built')
 with s.p.expect_download() as downloaded:s.button('Download original file')
 assert json.loads(downloaded.value.path().read_bytes())==item
 log('PASS blocked occupied site and recovered original draft')
cases.update(atlas=atlas,repair=repair,block=block)

def step(s,key,n,t=62,travel=43):
 # Drive movement from actual Chrome keys / touch events. Step only the frame clock.
 if not s.mobile:s.p.keyboard.down(key)
 else:
  finger=s.ctx.new_cdp_session(s.p)
  def touch(op,dy):
   finger.send('Input.dispatchTouchEvent',{'type':op,'touchPoints':[] if op=='touchEnd' else [{'x':100,'y':622+dy,'id':1}]})
  touch('touchStart',0)
  touch('touchMove',-travel if key=='w' else travel)
 path=s.e("([n,t])=>Array.from({length:n},()=>{G.dt(t);return [G.player.x,G.player.z]})",[n,t])
 if s.mobile:touch('touchEnd',0);finger.detach()
 else:s.p.keyboard.up(key)
 return path
def cross(s,slug='pildammsvagen'):
 from math import dist
 s.main('/?build='+slug)
 assert s.e("G.created.current.site.kind")== 'extension'
 assert s.e('G.created.current.site.source[0].status')=='open'
 # All the way from the guest link into the original street and back with continuous movement.
 trace=[s.e('[G.player.x,G.player.z]')]
 # Walk the same distance at 60% speed on touch so the delayed follow
 # can finish the half-turn before the second downward pull.
 for i,key in enumerate(('s','s' if s.mobile else 'w')):
  travel=step(s,key,50,travel=23) if s.mobile else step(s,key,31)
  trace.extend(travel)
  coords=s.e('G.created.primary.asset.here(G.player.x,G.player.z)')
  log('cross',slug,key,coords,s.e('G.status()'))
  assert (coords[1]>0.75 if i==0 else coords[1]<-.6),coords
  assert (s.e('!!G.created.current')==(i==1))
  s.shot(slug+('-city' if not i else '-back'))
 peak=max(dist(a,b) for a,b in zip(trace,trace[1:]))
 assert peak<.35,peak
 log('PASS',s.device,slug,'crossed seam both ways',len(trace),'positions, largest step',round(peak,3),'m')
def touch_object(s,expected,alt=False):
 # Use the projected object on screen, then the actual pointer handler.
 xy=s.e("""id=>{
  const part=G.created.current.actors.find(a=>a.o.id===id)
  const p=G.player
  G.look(Math.atan2(p.x-part.x,p.z-part.z),.14)
  G.dt(42,4)
  G.camera.updateMatrixWorld()
  const v=G.camera.position.clone().set(part.x,part.y,part.z).project(G.camera)
  return [Math.round((v.x+1)*innerWidth/2),Math.round((1-v.y)*innerHeight/2)]
 }""",expected)
 assert s.e("G.status().target")==expected,s.e('G.status()')
 log('pointer',xy,s.e('G.el("primaryName").textContent'),s.e('G.el("alternateName").textContent'))
 if s.mobile:
  s.p.touchscreen.tap(*xy)
  if alt:s.p.touchscreen.tap(*xy)
  s.p.wait_for_timeout(380)
 else:s.p.mouse.click(*xy,button='right' if alt else 'left')
 s.e('G.dt(54,24)')
 check=s.e("([key,act])=>{let a=G.created.current.actors.find(a=>a.o.id===key);return [a.effect,a.o[act].effect,G.el('toast').textContent]}",[expected,'alternate' if alt else 'primary'])
 log('result',check)
 assert check[0]==check[1],s.e('G.status()')
 s.e("G.dt(45,28)")
def garden(s):
 s.main('/?build=garden-radio')
 assert s.e("G.status().id")=='garden-radio'
 touch_object(s,'receiver')
 touch_object(s,'receiver',True)
 s.click('#buildBadge')
 s.button('Copy link')
 until(s,'document.querySelector("#buildFeedback").innerText.includes("copied")')
 assert s.e("navigator.clipboard.readText()")==origin+'/?build=garden-radio'
 s.button('Report build')
 panel(s,'Report this build')
 s.button('Send report')
 panel(s,'Thanks for flagging this')
 log('PASS',s.device,'infill, both object actions, copy and report')
def entrance(s):
 s.main('/?build=posthuset')
 assert s.e('G.inside')
 touch_object(s,'receiver')
 s.click('#exit')
 st=s.e('G.dt(40,5)')
 assert not st['inside']
 d=s.e('G.created.primary.site.entry')
 from math import hypot
 assert hypot(d['x']-st['x'],d['z']-st['z'])<2
 log('returned',st)
 s.shot('posthuset-outside')
 assert st['door']==d['slot'],d
 assert 'Open' in s.e("G.el('primaryName').textContent")
 if s.mobile:s.p.touchscreen.tap(205,392)
 else:s.p.mouse.click(615,357)
 until(s,'G.inside')
 assert s.e('G.dt(40,4).id')=='posthuset'
 log('PASS',s.device,'interactive room, return to its door, Open enters same build')
cases.update(cross=cross,stockholm=lambda s:cross(s,'tantolunden'),garden=garden,door=entrance)

def transition(s,button,startswith):
 old=s.p.url
 s.button(button)
 s.p.wait_for_url(lambda u:u!=old and u.startswith(origin+startswith),timeout=120000,wait_until='domcontentloaded')
 s.ready()
def version(s,name,rev):
 panel(s,name)
 assert 'Published · v'+str(rev) in s.at('#buildTag').text_content()
 assert s.e('G.created.current.place.rev')==rev
 assert s.e('G.created.current.place.own')
 s.shot('published-'+str(rev),False)
 s.button('Copy link')
 until(s,'document.querySelector("#buildFeedback").innerText.includes("copied")')
 link=s.e("navigator.clipboard.readText()")
 from urllib.parse import urlsplit,parse_qs
 import re
 u=urlsplit(link);params=parse_qs(u.query)
 assert u.scheme+'://'+u.netloc==origin and u.path=='/' and not u.fragment
 assert set(params)=={'via','from','ref','build'} and params['via']==['friend']
 assert re.fullmatch('[a-f0-9]{32}',params['ref'][0])
 assert params['build']==[s.e('G.created.current.place.id')]
 assert s.e('!!G.created.current.place.by && !G.created.current.place.anonymous')
 log('checked credited creator link for revision',rev)
 return link,params['build'][0]
def publish_with_credit(s):
 s.button('Publish displayed area')
 assert s.at('#creditPublish').is_disabled()
 s.at('#publishRights').check()
 transition(s,'Publish with credit','/?build=')
def publish(s):
 # Sign-in is simulated ONLY by a local Worker test fixture, after the guest upload.
 s.main('/?create=area')
 s.at('#creatorMap[open] .map-label').first.wait_for()
 s.at('#serviceState').wait_for(state='hidden')
 choose(s,'66.06312, -17.38881' if not s.mobile else '65.97541, -17.32456')
 pick_mode(s,'area')
 assert s.at('#kitButton').is_enabled()
 label='House of weather' if not s.mobile else 'A lantern in the mist'
 pkg=kit(s,label)
 assert pkg['detail']=='approximate' and pkg['name']==label
 s.fixture='rival' if s.mobile else 'author'
 attempt(s,pkg)
 inspectDraft(s,'area')
 s.button('Publish displayed area')
 s.button('Set up public credit')
 panel(s,'Choose your public handle')
 s.at('#publicHandle').fill('creator_touch' if s.mobile else 'creator_keys')
 s.button('Save handle')
 panel(s,label)
 publish_with_credit(s)
 link,public_id=version(s,label,1)
 s.button('Get update kit')
 pkg2=kit(s)
 assert pkg2==dict(pkg,update={'id':public_id,'revision':1})
 # Clear only local kit receipts inside this disposable test context.
 # Updating must still use the revision carried in the checked package.
 s.e('''new Promise((resolve,reject)=>{
  const req=indexedDB.open('base-reality.creator')
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('builds','readwrite'),store=tx.objectStore('builds')
   const keys=store.getAllKeys()
   keys.onsuccess=()=>{for(const k of keys.result)if(k.startsWith('kit/')||k.startsWith('~zip/')||k.startsWith('saved/')&&!k.startsWith('saved/index/'))store.delete(k)}
   tx.oncomplete=()=>{db.close();resolve(true)}
   tx.onabort=()=>reject(tx.error)
  }
  req.onerror=()=>reject(req.error)
 })''')
 pkg2['name']=label+' II'
 # Current starter objects are physical scenery and may not carry an action.
 pkg2['objects'][0]['turn']=15 if pkg2['objects'][0].get('turn')!=15 else 30
 attempt(s,pkg2)
 inspectDraft(s,'area')
 publish_with_credit(s)
 assert version(s,pkg2['name'],2)[1]==public_id
 s.close()
 friend=Session(browser,not s.mobile)
 try:
  friend.main(link[len(origin):])
  assert friend.e('G.created.current.pkg.name')==pkg2['name']
  assert friend.e('!G.created.current.place.own&&G.created.current.place.rev===2')
  friend.shot('friend')
  path=step(friend,'w',7 if not friend.mobile else 10)
  assert path[-1][1]<path[0][1]-.65,path
  log('PASS',friend.device,'signed-out friend loaded the revised place under the first link and moved')
 finally:friend.close()
 log('PASS',s.device,'profile at Publish, immediate create and update')
cases.update(publish=publish)

def tower(s,approach_only=False):
 if not approach_only:s.main('/')
 # Move the observer to the surveyed approach, then use real desk/touch inputs to open and build.
 def prepare():
  target=s.e("""()=>{
    const m=G.hot.malmo,d=m.access.catalog.get('mma.449376.-143221.-47525')
    if(!d)return null
    G.cam(d.x+d.nx*(d.lip+1.32),d.z+d.nz*(d.lip+1.32),Math.atan2(d.nx,d.nz),.08)
    m.update(G.player,G.camera,0,true)
    G.dt(34,5)
    G.camera.updateMatrixWorld()
    const v=G.camera.position.clone().set(d.x,d.sill+d.height*.44,d.z).project(G.camera)
    return [Math.round((v.x+1)*innerWidth/2),Math.round((1-v.y)*innerHeight/2)]
   }""")
  return target
 s.e("""()=>{
  const m=G.hot.malmo,q=m.data.houses.find(q=>q.name==='Turning Torso')
  const near=G.outside.malmo.group.localToWorld(G.camera.position.clone().set(q.x,0,q.z))
  G.cam(near.x,near.z)
  m.update(G.player,G.camera,0,true)
  G.dt(40,2)
 }""")
 pos=prepare()
 log('tower',pos,s.e('G.status()'))
 assert pos and s.e("G.door")== 'mma.449376.-143221.-47525'
 assert 'Open' in s.e("G.el('primaryName').textContent")
 assert not s.at('#trueInterior').count()
 assert s.at('#buildMode[data-state=here][data-door=interior]').is_visible()
 assert s.at('#buildMode').inner_text()=='Build here'
 assert s.at('#alternateHint').is_hidden() or s.at('#alternateName').inner_text()=='Strike door'
 if approach_only:return
 s.shot('tower-entry')
 def tap(pos,alt=False):
  if s.mobile:
   s.p.touchscreen.tap(*pos)
   if alt:s.p.touchscreen.tap(*pos)
   s.p.wait_for_timeout(405)
  else:s.p.mouse.click(*pos,button='right' if alt else 'left')
 pos=prepare()
 start=s.e("G.me.slice(0,3)")
 tap(pos)
 s.e("G.dt(42,19)")
 assert s.e("G.me.slice(0,3)") == start and not s.e("G.inside||G.walkIn")
 assert s.e("G.el('primaryName').textContent")=='Close door'
 # The outside anchor fronts a 2.71 m recessed vestibule. Cross the
 # entire threshold with the actual slower keyboard walk on desktop.
 entered=step(s,'w',24 if s.mobile else 46,42)
 assert s.e('G.walkIn?.id')=='malmo:449376',entered[-2:]
 s.shot('tower-hall')
 # Pulling down turns on touch. Back out before facing the same door again.
 step(s,'s',27 if s.mobile else 47,42)
 assert not s.e('G.walkIn||G.inside'),s.e('G.status()')
 # A downward joystick pull turns the follow camera through 180°. Let
 # the release finish before resetting the observer for the separate
 # Build action, otherwise the projected tap lands off the viewport.
 s.e("G.release();G.dt(40,8)")
 pos=prepare()
 assert s.e("([x,y])=>x>0&&x<innerWidth&&y>0&&y<innerHeight",pos),(pos,s.e('G.me'))
 assert not s.at('#trueInterior').count()
 assert s.at('#buildMode[data-state=here][data-door=interior]').is_visible()
 assert s.at('#buildMode').inner_text()=='Build here'
 assert s.at('#alternateHint').is_hidden() or s.at('#alternateName').inner_text()=='Strike door'
 tap(pos,True)
 s.e('G.dt(45,34)')
 assert not s.at('#creatorMap[open]').count()
 prepare()
 s.click('#buildMode')
 s.at('#creatorMap[open]').wait_for(timeout=15000)
 current(s,'inside')
 assert s.at('#siteName').inner_text()=='Turning Torso'
 assert s.at('#kitButton').is_enabled()
 assert not s.e('G.inside')
 s.shot('tower-chooser',False)
 log('PASS',s.device,'Turning Torso continuous lobby walk, upper-right Build here picks its actual door')
def trial(s,key):
 s.main('/?trial='+key)
 s.button('Check example')
 if key=='fix':
  s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=200000)
  s.ready()
  until(s,'document.querySelector("#buildBadge").innerText.includes("Review example")')
  s.click('#buildBadge')
  s.click('.area-details summary')
  assert 'Fixed and re-tested' in s.at('#buildPanel').inner_text()
  assert s.at('#publishBuild').count()==0
 elif key=='fault':
  panel(s,'One repair needed')
  assert 'joins[0]' in s.at('textarea[aria-label="Targeted repair prompt"]').input_value()
 else:
  panel(s,'This spot is built')
  assert 'garden radio' in s.at('#buildPanel').inner_text()
 s.shot('trial-'+key,False)
 log('PASS',s.device,'try example',key)
cases.update(torso=tower)

def door_room(s):
 # Supply the unchanged connected-entrances fixture via the real Map.
 # Exercise both sides, then replay the ZIP's starter, without publishing.
 source=Path(os.environ['ROOM_PACKAGE']).read_bytes()
 enterMap(s)
 attempt(s,source,False)
 s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=190000)
 s.ready()
 old=s.p.url
 original=json.loads(source)
 assert s.e('G.created.current.pkg')==original
 def approach():
  s.e('G.dt(32,5)')
  step(s,'w',28 if s.mobile else 54,48)
  assert s.e('G.door===G.created.current.street.doors[0].slot'),s.e('G.status()')
 def use():
  xy=s.e("""()=>{
   const d=G.created.current.street.doors[0]
   G.camera.updateMatrixWorld()
   const p=G.camera.position.clone().set(d.x,1.32,d.z).project(G.camera)
   return [Math.round((p.x+1)*innerWidth/2),Math.round((1-p.y)*innerHeight/2)]
  }""")
  tap(s,*xy)
  if s.mobile:s.p.wait_for_timeout(405)
  s.e('G.dt(40,20)')
 def guarded():
  assert s.at('#buildProgress').is_hidden() and s.at('#buildMode').is_hidden()
  s.click('#globe')
  s.at('#previewMap[open] #previewPlan').wait_for()
  assert s.at('#creatorMap').is_hidden() and s.at('#kitButton').is_hidden()
  s.click('#stayPreview')
 def leave():
  s.click('#globe')
  s.at('#previewMap[open] #previewPlan').wait_for()
  s.click('#leavePreview')
  s.at('#creatorMap[open] #spawn-malmo').wait_for(timeout=190000)
  s.click('#spawn-malmo')
  s.at('#buildMode[data-resume=yes]').wait_for()
  s.click('#buildMode')
  s.at('#creatorMap[data-stage=return] #confirmPreview').wait_for()
 approach()
 slot=s.e('G.door')
 assert s.e("G.el('alternateName').textContent")=='Strike door'
 start=s.e('G.me.slice(0,3)')
 guarded()
 assert s.e('G.dt(30,4); G.me.slice(0,3)')==start
 use()
 assert s.e("G.el('primaryName').textContent")=='Close door'
 step(s,'w',14 if s.mobile else 28,48)
 s.e('G.look(Math.PI,.12);G.dt(32,5)')
 assert s.e('!!G.walkIn && !G.inside'),s.e('G.status()')
 guarded()
 leave()
 # Editing a saved street is deliberately a Build action. The verified
 # street can still be extended without issuing a new public contribution.
 s.click('#savedInteriors')
 s.click(s.at('.draft-rooms .br-item').filter(has_text='Door 1'))
 current(s,'inside')
 assert 'Door 1' in s.at('#mapSheet .map-chip').inner_text()
 assert 'whole street' in s.at('#mapSheet').inner_text()
 here=coord(s)
 result=kit(s)
 assert s.exported['roomTask']['slot']==slot
 assert result['selection']==original['selection'] and 'update' not in result
 rooms=result['street']['houses'][0]['occupancy']['rooms']
 assert rooms[:-1]==original['street']['houses'][0]['occupancy']['rooms'] and rooms[-1]['entrance']==0
 attempt(s,s.outfile)
 s.p.wait_for_url(lambda url:url!=old and '?draft=' in url,wait_until='domcontentloaded',timeout=190000)
 s.ready()
 assert s.e('G.created.current.pkg')==result
 approach()
 assert not s.at('#buildMode[data-door=interior]:visible').count()
 use()
 until(s,'G.inside')
 assert s.e('G.created.current.site.key')==slot
 s.click('#exit')
 assert s.e('G.dt(40,5);G.door')==slot
 # Crossing back to Build is explicit, never a new selection at the door.
 leave()
 s.click('#findAddress');s.click('#buildList')
 door_kit=s.at('#sheetContent .br-item').filter(has_text=' · Door 1').filter(has_text='Builder kit')
 door_kit.wait_for(timeout=24000)
 assert s.at('#sheetContent .draft-row select option').filter(has_text='Private preview').count()>=2
 s.click(door_kit)
 s.click('.notice-info > summary')
 s.click('#reopenArea')
 current(s,'inside')
 assert coord(s)==here and 'whole street' in s.at('#mapSheet').inner_text()
 log('PASS',s.device,'preview door and hall avoid kit actions, saved Build door works, original geometry and authored exit')
cases.update(doorroom=door_room)
for key in ('fix','fault','overlap'):
 cases[key]=lambda s,key=key:trial(s,key)

def current(s,stage):
 s.at('#creatorMap[data-stage="'+stage+'"]').wait_for()
 if stage in ('build','inside'):s.at('#kitButton:enabled').wait_for()
 settled(s)
 if stage=='inside':
  # One tap opens this exact entrance and leaves the information page closed.
  assert s.at('#builderInfo').is_hidden() and s.at('#howToBuild').is_visible()
  assert s.at('#sheetContent .area-meta').filter(has_text='Interior ·').count()==1
  assert not s.at('.kit-options[open]').count()
  assert s.at('#kitButton').evaluate('b=>b.getBoundingClientRect().bottom<=window.innerHeight+1')
 assert s.e("""[...document.querySelectorAll('#mapSheet,#creatorMap,#atlasTools')].every(e=>e.clientWidth>=e.scrollWidth-1)""")
 if stage in ('play','build','inside','adjust','downloaded'):
  assert not s.at('#atlasTip').is_visible()
  assert not s.at('#buildPanel').is_visible()
  if stage in ('build','inside'):assert s.at('#uploadBuild').is_visible()
  if stage=='downloaded':assert s.at('#uploadFinished').is_visible()
  assert s.at('#mapSheet button.action').count()==1
def pick_mode(s,mode):
 assert not s.at('.br-modes,[data-create]').count()
 if mode=='interior':s.click('#buildInside')
 current(s,'inside' if mode=='interior' else 'build')
 assert {'interior':'Interior','area':'New area','extension':'Connected extension'}[mode] in s.at('#mapSheet .map-chip').inner_text()
def coord(s):
 return s.at('.kit-options p.compact').first.text_content().split(' · ')[0]
def tap(s,x,y):
 (s.p.touchscreen.tap if s.mobile else s.p.mouse.click)(x,y)
def point(s,color):
 # Inspect the canvas the player sees. Select a solid 5px patch in CSS
 # pixels, away from antialiased edges and overlays. No picker test API.
 return s.e("""c=>{
   const e=document.querySelector('#plan'),r=e.getBoundingClientRect(),ctx=e.getContext('2d')
   const a=ctx.getImageData(0,0,e.width,e.height).data,k=r.width/e.width
   const sheet=document.querySelector('#mapSheet').getBoundingClientRect()
   const bounds=[Math.ceil((sheet.width>=r.width*.85?0:sheet.right+4)/k),
    Math.floor((sheet.width>=r.width*.85?sheet.top-r.top:r.height-62)/k)]
   const match=(x,y)=>{const i=(y*e.width+x)*4,R=a[i],G=a[i+1],B=a[i+2]
    // The green tint blends with real map pixels under the roof or road.
    if(c==='roof')return R>105&&R<163&&G>183&&G<226&&B>144&&B<192&&G-R>47
    if(c==='street')return R>215&&G>238&&G-R>14&&B>221
    return Math.max(...c.map((v,j)=>Math.abs(v-a[i+j])))<5}
   for(let y=22;y<bounds[1]-8;y++)for(let x=bounds[0]+12;x<e.width-12;x++){
    if(match(x,y)&&match(x-2,y)&&match(x+2,y)&&match(x,y+2)&&match(x,y-2)&&document.elementFromPoint(x*k+r.left,y*k+r.top)===e)return [x*k+r.left,y*k+r.top]
   }
 }""",color)
def drag_pin(s):
 current(s,'build')
 before=coord(s)
 spot=point(s,[230,176,0])
 assert spot,'yellow pin missing'
 x,y=spot
 if s.mobile:
  touch=s.ctx.new_cdp_session(s.p)
  def event(kind,x,y):
   touch.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[] if kind=='touchEnd' else [dict(x=x,y=y,id=1)]))
  event('touchStart',x,y)
  for i in range(1,6):event('touchMove',x+i*9,y+i*6)
  event('touchEnd',x+45,y+30)
  touch.detach()
 else:
  s.p.mouse.move(x,y);s.p.mouse.down();s.p.mouse.move(x+45,y+30,steps=5);s.p.mouse.up()
 current(s,'build')
 assert before!=coord(s),(before,coord(s))
 log('PASS',s.device,'dragged pin',before,coord(s))
def visit_map(s):
 enterMap(s)
 # A roof tap must also land on safe ground, independently of the
 # pre-authored landmark button. Use the actual canvas, not a game hook.
 choose(s,'Malmö C');current(s,'play')
 roof=point(s,'roof')
 assert roof
 tap(s,*roof);current(s,'play')
 assert s.at('#buildInside').is_visible()
 s.click('#visitPin')
 until(s,"!document.querySelector('#creatorMap').open || !!document.querySelector('#nearbyPin')")
 if s.at('#nearbyPin').is_visible():
  assert s.at('#changeLanding').is_visible()
  log('Checked exterior proposal',s.at('#sheetContent').inner_text())
  s.click('#nearbyPin')
 s.at('#creatorMap').wait_for(state='hidden',timeout=40000)
 if not s.release:
  assert s.e('G.hot.malmo.nav.safe(G.me[0],G.me[1]) && !G.inside')
 s.click('#globe');current(s,'browse')
 s.at('#placeMarks button.map-label').first.wait_for()
 choose(s,'Turning Torso')
 current(s,'play')
 assert s.at('#siteName').inner_text()=='Turning Torso'
 assert not s.at('#kitButton').is_visible()
 s.shot('tower',False)
 s.click('#buildInside');current(s,'inside')
 assert s.at('button.map-door').count()==1
 s.shot('tower-entrance',False)
 s.click('#creatorBack');current(s,'play')
 assert s.at('#siteName').inner_text()=='Turning Torso'
 s.click('#visitPin')
 s.at('#creatorMap').wait_for(state='hidden',timeout=115000)
 s.at('#picker').wait_for(state='hidden')
 if not s.release:assert s.e('Math.hypot(G.me[0]+797.15,G.me[1]-1214.124)<4')
 log('PASS one map, select entrance, back and visit Turning Torso',s.device)
cases.update(visit=visit_map)

def area_card(s):
 return (s.at('.kit-options .compact').first.text_content().split(' · ',1)[1],
         int(s.at('#areaEffort').get_attribute('data-minutes')))
def step_area(s,side,remove=False):
 before=coord(s)
 q=s.at('.area-step.'+side+' .'+('less' if remove else 'more'))
 assert q.is_enabled(),(side,remove)
 s.click(q);current(s,'build')
 assert coord(s)==before and not s.at('#siteNote').is_visible(),(side,remove,s.at('#siteNote').inner_text())
 return area_card(s)
def yellow_points(s):
 # Sample actual painted border pixels in the final player-visible frame.
 # The exported WGS84 polygon must project onto that same outline.
 return s.e("""()=>{
   const c=document.querySelector('#plan'),sheet=document.querySelector('#mapSheet')
   const phone=sheet.offsetWidth>c.clientWidth*.85
   const left=phone?0:sheet.offsetLeft+sheet.offsetWidth
   const h=c.clientHeight-(phone?sheet.offsetHeight:0),w=c.clientWidth-left
   const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,k=c.width/c.clientWidth
   const xy=[]
   for(let i=0;i<d.length;i+=4)if(Math.abs(d[i]-236)<5&&Math.abs(d[i+1]-179)<5&&Math.abs(d[i+2]-22)<5)
     xy.push([Math.round(i/4%c.width/k),Math.round(Math.floor(i/4/c.width)/k)])
   return {xy,w,h,left}
 }""")
def assert_painted(s,frame,site):
 import math
 w,h,left=[frame[k] for k in ('w','h','left')]
 pixels=set(map(tuple,frame['xy']))
 assert len(pixels)>100
 ring=site['ring'];lon,lat=site['mark']
 # Independent projection using the map's public WGS84 frame.
 fx=111320*math.cos(math.radians(lat))
 xs=[(u-lon)*fx for u,v in ring];zs=[(lat-v)*111320 for u,v in ring]
 dx,dz=max(xs)-min(xs),max(zs)-min(zs)
 midx=lon+(max(xs)+min(xs))*.5/fx
 midy=lat-(max(zs)+min(zs))*.5/111320
 ground=max((dx+12)/max(115,w-106),(dz+19)/max(110,h-115),74/max(155,min(w-78,h-65,465)))
 r=math.radians(midy)
 scale=ground/(math.pi/180*6378137*math.cos(r)/math.sqrt(1-.0066943799901413165*math.sin(r)**2))
 y=lambda v:-math.degrees(math.asinh(math.tan(math.radians(v))))
 points=[(left+w/2+(u-midx)/scale,h/2+(y(v)-y(midy))/scale) for u,v in ring]
 hit=total=0
 for i,(u,v) in enumerate(points):
  x,z=points[i-1]
  n=max(1,math.ceil(math.hypot(u-x,v-z)/1.8))
  for j in range(n):
   a=round(x+(u-x)*j/n);b=round(z+(v-z)*j/n)
   total+=1
   hit+=any((a+i,b+k) in pixels for i in range(-2,3) for k in range(-2,3))
 assert hit>.97*total,(hit,total)
 assert site['outline']==[[float(n)/10 for n in p.split(',')] for p in site['selection']['block'].split(';')]
 log('PASS exported polygon matches visible survey',s.device,hit,total,'edge samples')

def journey(s):
 enterMap(s)
 plan=s.at('#plan').element_handle()
 current(s,'browse')
 labels=s.at('.map-label').all_text_contents()
 log('browse landmarks',labels)
 assert set(['Malmö C','Turning Torso','Triangeln'])<=set(labels),labels
 assert s.at('.map-plus').count()
 s.click('button[aria-label="Play Malmö C"]')
 current(s,'play')
 assert s.at('#buildInside').is_visible() and not s.at('#kitButton').is_visible()
 assert s.at('#visitPin').inner_text()=='Play here'
 s.shot('play',False)
 s.click('#buildInside');current(s,'inside')
 assert 'Main entrance' in s.at('.map-door').inner_text()
 s.shot('inside',False)
 s.click('#chooseEntrance');current(s,'entrances')
 other=s.at('.entrances button[aria-pressed=false]').first
 name=other.inner_text().strip()
 s.shot('entrances',False)
 s.click(other);current(s,'inside')
 assert name in s.at('.map-door').inner_text()
 s.click('#creatorBack');current(s,'play')
 # Tap the selected station footprint itself and then the adjacent street.
 building=point(s,'roof')
 assert building,'No selectable roof in the visible part of the map'
 tap(s,*building);current(s,'play')
 assert s.at('#buildInside').is_visible()
 # Clear of any entrance polygon, even at building-level zoom.
 street=point(s,'street')
 assert street,'No neutral street pixels at Malmö C'
 tap(s,*street);current(s,'play')
 assert not s.at('#buildInside').is_visible()
 log('PASS direct roof tap vs nearby street')
 s.click('#findAddress');s.click('#atlasStockholm');current(s,'browse')
 s.click(s.at('.map-label').filter(has_text='Sergels torg').first)
 current(s,'play')
 assert not s.at('#buildInside').is_visible()
 s.shot('square',False)
 s.click('#findAddress');s.click('#atlasMalmo');current(s,'browse')
 s.click(s.at('.map-plus').first);current(s,'build')
 assert 'Connected to Malmö' in s.at('#mapSheet').inner_text()
 s.shot('edge',False)
 assert s.at('#adjustArea').count()==0
 assert s.at('.area-step .less:enabled').count()==0
 assert int(area_card(s)[0].split(' m²')[0].replace(',',''))>=1650
 log('PASS street-end anchor, complete exterior minimum',area_card(s))
 s.click('#findAddress');s.click('#atlasWorld');current(s,'browse')
 assert s.at('#atlasWorld').get_attribute('aria-pressed')=='true'
 s.shot('world',False)
 # Check a second, smaller block and pin dragging along the opposite frontage.
 choose(s,'55.5686226, 12.9904427');current(s,'build')
 assert 'Allansgatan' in s.at('#siteName').inner_text()
 assert 'Block and street frontage' in s.at('#mapSheet').inner_text()
 s.shot('block',False)
 pt='55.5602497, 12.9229224'
 choose(s,pt);current(s,'build')
 assert coord(s)==pt
 s.shot('new-area',False)
 drag_pin(s)
 # A formerly tiny rectangular strip must now cover the full block and
 # actual fronts. Exercise normal buttons without injected model state.
 pt='55.5914920, 12.9831200'
 choose(s,pt);current(s,'build')
 assert coord(s)==pt and 'Mariedalsvägen' in s.at('#siteName').inner_text()
 assert s.at('#kitButton').inner_text()=='Download builder kit'
 assert s.at('#adjustArea').count()==0
 assert s.at('.area-step button').count()==10
 assert s.e("""Array.from(document.querySelectorAll('.area-step button')).every(b=>{
  const r=b.getBoundingClientRect()
  return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b
 })""")
 initial=area_card(s)
 assert initial[1]>60 and s.at('.area-step .less:disabled').count()==5
 for button in s.at('.area-step .less').all():
  box=button.bounding_box()
  tap(s,box['x']+box['width']/2,box['y']+box['height']/2)
  assert area_card(s)==initial
 s.shot('street-block',False)
 for side in ['north','east','south','west','all']:
  added=step_area(s,side)
  assert added[0]!=initial[0] and added[1]>=initial[1]
  if side=='all':
   assert added[1]>initial[1]
   s.shot('all-added',False)
  assert step_area(s,side,True)==initial
  assert s.at('.area-step .less:disabled').count()==5
  assert area_card(s)==initial
 # End on an adjustment, export without confirmation or opening details.
 revised,minutes=step_area(s,'north')
 assert minutes>initial[1]
 s.shot('north-added',False)
 painted=yellow_points(s)
 assert s.e("el=>el===document.querySelector('#atlasMap #plan')",plan)
 log('PASS one map, individual and all-sided adjustment, unchanged pin, updated estimate',s.device)
 # Exercise the primary action itself, without opening details first.
 with s.p.expect_download(timeout=230000) as download:s.click('#kitButton')
 current(s,'downloaded')
 assert s.at('#uploadFinished').is_visible()
 assert s.at('#mapSheet .build-steps li').count()==3
 s.click('.notice-info summary')
 assert 'kit does not reserve' in s.at('#mapSheet').inner_text() and '24-hour notice' not in s.at('#mapSheet').inner_text()
 assert download.value.suggested_filename==s.at('#downloadAgain').get_attribute('title')=='Mariedalsvägen Builder Kit.zip'
 with zipfile.ZipFile(download.value.path()) as z:
  site=json.loads(z.read('site.json'))
  assert site['selection']['block'] and site['plan']['targetMinutes']==minutes
  assert [site['selection']['lon'],site['selection']['lat']]==[12.98312,55.591492]
  assert site['plan']['steps']==[1,0,0,0]
  assert str(minutes)+' minutes' in z.read('BUILD.md').decode()
  assert_painted(s,painted,site)
  assert site['plan']['footprint']==revised
  assert 'Mariedalsvägen 3D package.br.json' in z.read('START.md').decode()
  assert not z.testzip()
  pkg=json.loads(z.read('work.json'))
  assert pkg['selection']==site['selection'] and pkg['street']['lanes']
  log('guest kit',site['selection'],len(pkg['street']['houses']),download.value.suggested_filename)
  with tempfile.TemporaryDirectory() as d:
   for file in ('site.json','work.json','contract.mjs','finish.mjs'):z.extract(file,d)
   subprocess.run(['node','finish.mjs','work.json'],cwd=d,stdout=subprocess.PIPE,check=True)
   raw=(Path(d)/'place.br.json').read_bytes()
   assert json.loads(raw)==pkg
 s.shot('downloaded',False)
 with s.p.expect_download(timeout=95000) as again:s.click('#downloadAgain')
 assert again.value.path().read_bytes()==download.value.path().read_bytes()
 s.click('#closeSheet');current(s,'browse')
 s.click('#creatorBack');s.at('#creatorMap').wait_for(state='hidden')
 s.click('#globe');current(s,'browse')
 s.click('#modeBuild')
 s.file('#uploadBuild',raw,'Mariedalsvägen 3D package.br.json')
 s.at('#confirmPreview').wait_for()
 assert 'Package matched' in s.at('#mapSheet').inner_text()
 confirm(s)
 s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=180000)
 s.ready()
 assert 'Review' in s.at('#buildBadge').inner_text()
 if not s.release:
  assert s.e('G.created.current.site.outline')==site['outline']
  assert s.e('G.created.current.pkg')==pkg
 s.shot('draft',False)
 log('PASS direct ZIP, adjusted claim, no second handoff, re-download and later signed-out upload',s.device)
cases.update(pinjourney=journey)

def new_entrance(s):
 # Ground-level Stockholm had no registered doorway here. Use the same
 # pin, export, upload and physical door as a signed-out creator.
 enterMap(s)
 s.click('#findAddress');s.click('#atlasStockholm');current(s,'browse')
 choose(s,'59.3270424, 18.0442158');current(s,'play')
 assert s.at('#buildInside').is_visible()
 assert not s.at('#kitButton').is_visible()
 assert not s.at('.map-plus').count()
 s.shot('stockholm-building',False)
 s.click('#buildInside');current(s,'inside')
 assert 'New entrance' in s.at('.map-door').inner_text()
 s.shot('stockholm-entrance',False)
 pkg=kit(s,'Kungsholmen')
 assert pkg['selection']['key']=='facade.stockholm-1ecu8c8'
 attempt(s,pkg)
 s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=170000)
 s.ready()
 s.at('#exit').wait_for()
 if not s.release:
  state=s.e("G.dt(40,8)")
  assert state['inside'] and abs(state['x'])<3.7 and abs(state['z'])<2.7,state
  s.p.keyboard.down('s')
  moved=s.e('G.dt(35,12)')
  s.p.keyboard.up('s')
  assert moved['z']>state['z']+.15 and moved['z']<2.7,moved
 s.shot('new-room',not s.release)
 s.click('#exit')
 s.at('#exit').wait_for(state='hidden')
 if not s.release:
  state=s.e("G.dt(40,8)")
  assert state['st'] and state.get('door')==pkg['selection']['key'],state
 s.at('#primaryName').filter(has_text='Open').wait_for()
 s.shot('new-door',not s.release)
 if s.mobile:s.p.touchscreen.tap(205,392)
 else:s.p.mouse.click(615,357)
 s.at('#exit').wait_for()
 s.click('#exit')
 log('PASS',s.device,'Stockholm building, automatic door, unchanged upload, exit and reopen')
cases.update(newdoor=new_entrance)


def faults(s):
 # Exercise the compiled Worker, simulating broken services only at the
 # specific requests under test. No external hosts receive a test request.
 gate={'catalog':False,'raster':True,'geometry':True,'shard':False}
 seen={'catalog':0,'raster':0,'geometry':0,'notice':0,'bad_shard':0}
 headers=[]
 def intercept(r):
  u=urlparse(r.request.url)
  if u.path=='/api/creator/catalog':
   seen['catalog']+=1
   if gate['catalog']:return r.fulfill(status=503,json={'error':'Service unavailable. Try again.'})
   if gate.get('claimed'):return r.fulfill(json={'places':[gate['claimed']],'notices':[]})
  if u.path=='/api/creator/notice':seen['notice']+=1
  if gate['shard'] and u.path.startswith('/api/creator/bytes/') and u.path.endswith('/index.html/0'):
   seen['bad_shard']+=1
   return r.fulfill(content_type='application/octet-stream',body=b'<html>intermediary</html>')
  if u.hostname=='tile.openstreetmap.org':
   seen['raster']+=1
   headers.append(r.request.headers.get('referer'))
   if gate['raster']:return r.fulfill(status=503)
   return r.fulfill(content_type='image/png',body=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='))
  if u.hostname=='tiles.openfreemap.org':
   seen['geometry']+=1
   headers.append(r.request.headers.get('referer'))
   out={'access-control-allow-origin':'*'}
   if gate['geometry']:return r.fulfill(status=503,headers=out)
   # A valid MVT building elsewhere in this tile. Sparse is different
   # from an unavailable, malformed or partial response.
   return r.fulfill(headers=out,content_type='application/x-protobuf',body=base64.b64decode('GiB4AgoIYnVpbGRpbmcSDxgDIgsJZGQaACQkAAAjDyiAIA=='))
  return r.fallback()
 s.p.route('**/*',intercept)
 enterMap(s)
 assert seen['catalog']>=1
 assert 'Malmö' in s.at('#atlasCoverage').text_content()
 s.click('#creatorBack')
 s.at('#creatorMap').wait_for(state='hidden')
 gate['catalog']=True
 s.click('#buildMode');s.at('#serviceState').wait_for()
 assert s.at('#uploadBuild').is_visible()
 coords='64.2655300, -21.6875400'
 choose(s,coords)
 assert not s.at('#kitButton').is_visible()
 gate['catalog']=False;s.click('#retryServices')
 current(s,'build')
 assert coord(s)==coords
 assert s.at('#kitButton').inner_text()=='Download builder kit'
 assert 'Street details couldn’t load' in s.at('#mapSheet').inner_text()
 assert s.at('#serviceState').is_hidden()
 assert seen['geometry'] and seen['raster']
 log('PASS fail closed on missing catalog, keep chosen pin and distinguish missing geometry',s.device)
 s.shot('no-lookup',False)
 assert not s.at('.area-step').count()
 area=area_card(s)[0]
 gate['geometry']=False
 s.click('#retryStreet')
 current(s,'build')
 assert coord(s)==coords and area in s.at('.kit-options').text_content()
 assert s.at('#kitButton').inner_text()=='Download builder kit'
 assert 'Estimated area' in s.at('#mapSheet').inner_text()
 assert all(not t or t==origin+'/' for t in headers),headers[:3]
 gate['shard']=True
 s.click('#kitButton')
 s.at('#siteNote').filter(has_text='Could not verify the offline game').wait_for()
 assert seen['bad_shard']==2 and seen['notice']==0
 assert coords==coord(s)
 s.shot('bad-release-retry',False)
 gate['shard']=False
 log('PASS independent data retry, empty successful survey and invalid game bytes rejected before notice')
 with s.p.expect_download(timeout=180000) as got:s.click('#kitButton')
 current(s,'downloaded')
 with zipfile.ZipFile(got.value.path()) as z:
  site=json.loads(z.read('site.json'))
  assert site['plan']['footprint']==area
  assert json.loads(z.read('coverage.json'))['lines']==0
  import hashlib,gzip
  release=json.loads(z.read('release.json'))
  assert release['offline'] and not z.testzip()
  for name,expected in release['hashes'].items():
   assert hashlib.sha256(gzip.decompress(z.read('viewer/'+name+'.gz'))).hexdigest()==expected
  assert json.loads(z.read('work.json'))['format']=='base-reality.place/3'
 assert seen['notice']==1
 s.click('#closeSheet')
 gate['geometry']=True
 choose(s,coords);current(s,'build')
 with s.p.expect_download(timeout=180000) as got:s.click('#kitButton')
 current(s,'downloaded')
 with zipfile.ZipFile(got.value.path()) as z:
  m=json.loads(z.read('map.json'))
  assert m['lookup']=='unavailable' and m['sparse'] is None and not m['vectors']
  assert json.loads(z.read('coverage.json'))['lines'] is None
  assert 'Geometry lookup failed' in z.read('BUILD.md').decode()
  assert json.loads(z.read('work.json'))['detail']=='approximate'
  assert json.loads(z.read('site.json'))['mark']==site['mark']
 s.click('#closeSheet')
 log('PASS explicit coordinates-only fallback, correct verified ZIP and distinct sparse result')
 # A publication between selection and download must block the next export.
 count=seen['notice']
 choose(s,coords);current(s,'build')
 gate['claimed']={**site,'id':'new-arrival','name':'New arrival','rev':1,'by':'fixture','detail':'approximate','kind':'area'}
 s.click('#kitButton')
 s.at('#siteNote').filter(has_text='overlaps New arrival').wait_for()
 assert seen['notice']==count and coord(s)==coords
 choose(s,coords);current(s,'play')
 assert s.at('#siteName').inner_text()=='New arrival'
 assert not s.at('#kitButton').is_visible() and not s.at('#buildInside').is_visible()
 log('PASS concurrently claimed area switches to Play here',s.device,seen)
cases.update(faults=faults)

def locationPreview(s):
 enterMap(s)
 pt='55.5602497, 12.9229224'
 choose(s,pt);current(s,'build')
 assert coord(s)==pt
 assert 'Kastanjeallén' in s.at('#siteName').inner_text()
 s.shot('regional-confirmed',False)
 pkg=kit(s,'Bunkeflo Kastanjeallén')
 assert pkg['selection']['block'] and pkg['selection']['lon']==12.9229224 and pkg['selection']['lat']==55.5602497
 assert len(pkg['street']['houses'])>=1 and pkg['street']['lanes']
 assert pkg['detail']=='approximate'
 log('PASS matching map reference, street geometry, pin and unedited ZIP check')
 attempt(s,s.outfile)
 s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=195000)
 s.ready()
 assert 'Review' in s.at('#buildBadge').inner_text()
 if not s.release:
  assert s.e('G.created.current.pkg')==pkg
  assert s.e('G.created.current.site.mark')==[12.9229224,55.5602497]
  assert s.e('G.created.current.contains(G.player.x,G.player.z,.3)')
  assert s.e('''()=>{const m=G.created.current,[l,t,r,b]=m.site.bounds
    return !m.contains(...m.world(l+.5,t+.5),0)&&!m.clear(...m.world(l+.5,t+.5))}''')
 s.shot('regional-upload')
 s.click('#buildBadge')
 s.click('.area-details summary')
 text=s.at('#buildPanel').inner_text()
 assert 'Approximate' in text and 'Visual resemblance needs your review' in text,text
 s.shot('regional-review',False)
 log('PASS signed-out draft on device, original pin and approach, no shared publication',s.device)
cases.update(location=locationPreview)

def fresh(s):
 point='48.4115089, 15.6102080'
 enterMap(s)
 choose(s,point);current(s,'build')
 assert coord(s)==point
 assert 'Local extract' in s.at('#atlasCoverage').text_content()
 s.shot('fresh-browse',False)
 pkg=kit(s)
 assert pkg['selection']['block']
 assert pkg['street']['lanes']
 assert len(pkg['street']['houses'])>=3
 log('PASS fresh off-city pin, oblique section, untouched checker output',len(s.outfile),s.device)
 attempt(s,s.outfile)
 s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=165000)
 s.ready()
 assert s.at('#buildBadge').inner_text()=='Review & publish' and s.at('#buildMode').is_hidden()
 if s.release:
  s.shot('fresh-guest');return
 assert s.e('G.created.current.pkg')==pkg
 assert s.e('G.firstStreet'), 'The first playable frame has no non-walkable street context'
 assert s.e('G.created.current.site.mark')==[15.610208,48.4115089]
 start=s.e('G.status().local')
 assert s.e('G.created.current.contains(G.player.x,G.player.z,.3)')
 until(s,"G.created.current.group.getObjectByName('Reference only · outside the claim')?.children.length>0")
 s.shot('fresh-arrival')
 path=step(s,'w',12 if s.mobile else 23)
 s.e('G.dt(52,15)')
 log('walk along first lane',start,s.e("G.status().local"),s.e('G.me'))
 assert s.e('p=>Math.hypot(...G.status().local.map((x,j)=>x-p[j]))',start)>1.1
 xy=s.e("""()=>{
    const o=G.created.current.parked
    G.look(Math.atan2(G.player.x-o.x,G.player.z-o.z),.15)
    G.dt(43,3)
    G.camera.updateMatrixWorld()
    const a=G.camera.position.clone().set(o.x,.98,o.z).project(G.camera)
    return [Math.round((a.x+1)*innerWidth*.5),Math.round((1-a.y)*innerHeight*.5)]
 }""")
 assert s.e("G.el('primaryName').innerText")=='Enter car',s.e('G.status()')
 s.shot('fresh-board')
 (s.p.touchscreen.tap if s.mobile else s.p.mouse.click)(*xy)
 if s.mobile:s.p.wait_for_timeout(450)
 s.e('G.dt(52,43)')
 assert s.e('G.hot.vehicle.driving'),s.e('G.status()')
 pos='G.created.current.here(G.created.current.parked.x,G.created.current.parked.z)'
 a=s.e(pos)
 step(s,'w',28)
 b=s.e(pos)
 assert sum((x-y)**2 for x,y in zip(a,b))>25 and not s.e('!!G.created.current.parked.wrecked'),(a,b)
 s.shot('fresh-driving')
 s.click('#leaveCar')
 s.e('G.dt(52,54)')
 assert s.e('G.hot.vehicle.phase')=='foot'
 log('PASS signed-out unmodified starter upload and walk, enter, drive, exit on a different diagonal street',a,b,s.device)
cases.update(fresh=fresh)
# Use fixed camera marks only between independent checks. The movement,
# vehicle, marker, clean, fracture and exit inputs are native browser events.
def savedStreet(s):
 if not os.getenv('V12_RETURN'):
  s.main('/?build=kastanjeallen')
  assert s.e("G.created.current?.place.study===true")
  return
 import hashlib
 raw=Path(os.environ['V12_RETURN']).read_bytes()
 enterMap(s)
 attempt(s,raw,False)
 s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=230000)
 s.ready()
 assert s.e("!!G.created.current?.place.draft")
 assert s.e('G.created.current.pkg')==json.loads(raw)
 assert 'Review' in s.at('#buildBadge').inner_text()
 log('PASS unchanged street via Map and upload',s.device,hashlib.sha256(raw).hexdigest())
def nativeStreet(s):
 savedStreet(s)
 assert s.e('G.firstStreet'), 'The first playable frame has no non-walkable street context'
 until(s,"G.created.current.group.getObjectByName('Reference only · outside the claim')?.children.length>0")
 assert s.e('G.status().local')==[0,26]
 assert s.e('G.created.current.site.mark')==[12.9229224,55.5602497]
 assert s.e('G.created.current.pkg.street.lanes')==[[-4.48,30,2.589,-30,5]]
 def get(expr):return s.e(expr)
 def select(id,alt=False):
  xy=s.e("""id=>{
    const o=id==='car'?G.created.current.parked:G.created.current.actors.find(o=>o.o.id===id)
    G.look(Math.atan2(G.player.x-o.x,G.player.z-o.z),.135)
    G.dt(43,3)
    G.camera.updateMatrixWorld()
    const a=G.camera.position.clone().set(o.x,o.y||.98,o.z).project(G.camera)
    return [Math.round((a.x+1)*innerWidth*.5),Math.round((1-a.y)*innerHeight*.5)]
   }""",id)
  hud=get("[G.el('primaryName').innerText,G.el('alternateHint').hidden?'':G.el('alternateName').innerText]")
  log('input',id,xy,'alternate' if alt else 'primary',hud)
  assert hud[0]=={'car':'Enter car','wall':'Paint graffiti','parcel':'Break crate'}[id],get('G.status()')
  assert hud[1]==('Clean' if id=='wall' else '')
  if s.mobile:
   s.p.touchscreen.tap(*xy)
   if alt:s.p.touchscreen.tap(*xy)
   s.p.wait_for_timeout(450)
  else:s.p.mouse.click(*xy,button='right' if alt else 'left')
 def tick(n):return s.e('n=>G.dt(52,n)',n)
 def carstate():
  return get("""(()=>{
    const a=G.created.current,v=a.parked,c=Math.cos(v.angle),d=Math.sin(v.angle)
    let min=Infinity
    for(const k of [-2.25,2.25])for(const j of [-.965,.965])min=Math.min(min,a.clearance(v.x+k*c+j*d,v.z-k*d+j*c))
    return {local:a.here(v.x,v.z),gap:min,drive:G.hot.vehicle.driving,speed:v.speed,dead:!!v.wrecked,edge:G.el('playLimit').innerText}
  })()""")
 s.shot('street-arrival')
 # A full touch pull runs. Unmodified W walks.
 step(s,'w',12 if s.mobile else 23)
 tick(15) # Allow touch release / view smoothing to finish before changing the test heading.
 get('G.look(1.52)')
 # Move to the passenger side. The HUD alone is not proof of entry.
 step(s,'w',3 if s.mobile else 6)
 tick(18)
 log('beside car',get('G.me'))
 select('car');tick(43)
 assert carstate()['drive'],(carstate(),get("G.status()"))
 s.shot('street-boarded')
 # Hold through the existing progressive acceleration ramp before checking position.
 path=step(s,'w',34)
 pos=carstate()
 log('driving',pos)
 assert pos['drive'] and pos['local'][1]<16
 assert all(17970<=z<=18030 and 17970<=x<=18030 for x,z in path)
 s.shot('street-driving')
 path=step(s,'w',100)
 pos=carstate()
 assert pos['drive'] and not pos['dead'] and 0<=pos['gap']<.4 and abs(pos['speed'])<.01,pos
 assert 'Edge of the play area' in pos['edge'] and get("!G.el('playLimit').hidden")
 s.shot('street-car-limit')
 s.click('#leaveCar')
 tick(54)
 assert get("G.hot.vehicle.phase")== 'foot'
 step(s,'w',42)
 pos=get('G.status().local')
 log('PASS board, drive, brake at limit, exit, on-foot edge',carstate(),pos)
 assert -30<pos[1]<-29 and get("!G.el('playLimit').hidden")
 s.shot('street-foot-limit')
 get('G.cam(18000.78,18009,-1.546,.12)')
 select('wall')
 tick(88)
 ink="G.outside.scene.children.filter(m=>m.name==='Marker ink')"
 assert get(ink+'.length')==1
 assert get(ink+"[0].material.map.image.getContext('2d').getImageData(0,0,256,256).data.some((n,i)=>i%4===3&&n>0)")
 assert get("G.created.current.actors.find(o=>o.o.id==='parcel').mark>0")
 s.shot('street-tag')
 select('wall',True)
 tick(47)
 assert get(ink+'.length')==0
 assert get("G.created.current.clear(G.player.x,G.player.z)")
 s.shot('street-clean')
 get('G.cam(17998.48,17984.27,1.51,.16)')
 select('parcel')
 tick(35)
 assert get("G.created.current.actors.some(o=>o.o.id==='parcel'&&o.broken&&!o.root.children[0].visible)")
 assert get("G.created.current.clear(17996.86,17984.1)") and not get('G.status().target')
 s.shot('street-split')
 log('PASS projected pointer or tap, paint, linked signal, alternate clean, crate fracture and released collision',s.device)
 s.click('#globe')
 if os.getenv('V12_RETURN'):
  s.at('#previewMap[open] #previewPlan').wait_for()
  assert not s.at('#creatorMap').is_visible()
  s.click('#stayPreview')
  assert s.e('G.created.current.place.draft')
  log('PASS map leaves a private street in preview, no new selection',s.device)
  return
 s.at('#creatorMap[open]').wait_for()
 s.at('#serviceState').wait_for(state='hidden')
 current(s,'build')
 assert coord(s)=='55.5602497, 12.9229224'
 assert '60 × 60' in s.at('.kit-options').text_content()
 log('PASS exact active area to new pin',s.device)
cases.update(roadplay=nativeStreet)

# Same pin and lenses. "starter" uses the legacy V9 generic example,
# NOT the player's private draft. Only the test context sees this fixture.
def matched(s,before=False):
 label='starter' if before else 'street'
 if before:
  payload=subprocess.check_output(['node','--input-type=module','-e',"""
   import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib'
   import {siteFor} from './src/creator/site.js'
   import {template} from './src/creator/examples.js'
   import {streetStudy} from './tools/creator/fixtures.mjs'
   const data=streetStudy(),atlas=JSON.parse(gunzipSync(readFileSync('src/creator/registry.gz')))
   data.package=template(siteFor(atlas,data.package.selection),'Bunkeflo Kastanjeallén')
   process.stdout.write(JSON.stringify(data))
  """])
  s.p.route('**/api/creator/play?id=kastanjeallen',lambda r:r.fulfill(body=payload,content_type='application/json'))
 if before:s.main('/?build=kastanjeallen')
 else:savedStreet(s)
 assert s.e("!!G.created.current.pkg.street")== (not before)
 assert s.e('G.status().local')==[0,26]
 assert s.e('G.created.current.site.mark')==[12.9229224,55.5602497]
 if not before:until(s,"G.created.current.group.getObjectByName('Reference only · outside the claim')?.children.length>0")
 s.e("G.dt(60,50)")
 geometry=s.e("""()=>{
    function info(obj){
      let triangles=0,meshes=0
      obj?.traverse(m=>{if(m.isMesh){triangles+=(m.geometry.index||m.geometry.attributes.position).count/3;meshes++}})
      return {triangles,meshes}
    }
    const g=G.created.current.group
    return [info(g),info(g.getObjectByName('Reference only · outside the claim'))]
  }""")
 log('registered geometry, of which context',label,geometry)
 for view in ('street','overhead'):
  img=s.e("""view=>{
    const cam=G.camera.clone(),scene=G.outside.scene
    cam.fov=view==='street'?58:57
    cam.updateProjectionMatrix()
    const saved=G.outside.sky.position.clone()
    if(view==='street'){
      cam.position.set(18000,1.67,18026)
      cam.lookAt(17999.2,1.24,18002)
    }else{
      cam.position.set(18000,76,18000.001)
      cam.lookAt(18000,0,18000)
    }
    G.outside.sky.position.copy(cam.position)
    const vis=G.player.g.visible
    G.player.g.visible=false
    G.renderer.render(scene,cam)
    const data=G.renderer.domElement.toDataURL('image/jpeg',.95)
    G.player.g.visible=vis
    G.outside.sky.position.copy(saved)
    return data.split(',')[1]
  }""",view)
  assert len(img)>5000
  if P:(P/('matched-'+label+'-'+view+'.jpg')).write_bytes(base64.b64decode(img))
  log('matched',label,view,len(img))
cases.update(before=lambda s:matched(s,True),after=matched)

def continuity(s):
 # Browser-only provider fixture. No external tile requests, private photos
 # or user-selected acceptance sites. Exercise real canvas input and Worker.
 gate=['fast'];seen=[];held=[];geometry=[]
 def paint(r,level=None):
  z=r.request.url.split('/')[-3]
  if level=='fail':return r.fulfill(status=503)
  r.fulfill(content_type='image/svg+xml',body=f'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#98c7b2"/><path d="M0 0L256 256M0 256L256 0" stroke="white" stroke-width="6"/><text x="30" y="30">Raster test {z}</text></svg>')
 def raster(r):
  seen.append(r.request.url)
  if gate[0]=='hold' and not held:return held.append(r)
  paint(r,gate[0])
 def extract(r):
  geometry.append(r.request.url)
  return r.fulfill(headers={'access-control-allow-origin':'*'},content_type='application/x-protobuf',body=base64.b64decode('GiB4AgoIYnVpbGRpbmcSDxgDIgsJZGQaACQkAAAjDyiAIA=='))
 s.p.route('https://tile.openstreetmap.org/**',raster)
 s.p.route('https://tiles.openfreemap.org/**',extract)
 enterMap(s)
 delay=s.p.wait_for_timeout
 def coverage():return s.at('#atlasCoverage').text_content() or 'OpenStreetMap'
 def band():return s.at('#atlasScale').text_content()
 def pos():return s.at('#plan').get_attribute('title')
 def wait():
  settled(s)
  until(s,"document.getElementById('atlasCoverage').textContent===''")
  delay(160)
 def move(dx,dy=0,pinch=1):
  box=s.at('#plan').bounding_box()
  a,b=box['x']+box['width']*(.50 if s.mobile else .68),box['y']+box['height']*.23
  assert s.e('([x,y])=>document.elementFromPoint(x,y)?.id==="plan"',[a,b]),(a,b)
  if pinch!=1 or s.mobile:
   ctrl=s.ctx.new_cdp_session(s.p)
   for i in range(7):
    k=i/6;spread=63*(1+(pinch-1)*k)
    pts=[dict(x=a+dx*k+j*spread,y=b+dy*k,id=idx+1) for idx,j in enumerate([-1,1] if pinch!=1 else [0])]
    ctrl.send('Input.dispatchTouchEvent',{'type':'touchStart' if not i else 'touchMove','touchPoints':pts})
   ctrl.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
   ctrl.detach()
  else:
   s.p.mouse.move(a,b);s.p.mouse.down();s.p.mouse.move(a+dx,b+dy,steps=6);s.p.mouse.up()
  delay(300)
 wait()
 assert seen
 pt='55.5500000, 12.9200000'
 choose(s,pt);current(s,'build');wait()
 assert coord(s)==pt
 for pinned in [False,True]:
  if not pinned:s.click('#closeSheet');current(s,'browse')
  if not pinned:
   # Clearing the card leaves the local viewport ready to pan.
   start=pos()
   move(87)
   wait();assert pos()!=start
   s.click('#atlasMinus');wait()
   s.click('#atlasPlus');wait()
   choose(s,pt);current(s,'build');wait()
   continue
  for n in range(2):
   levels=[band()]
   for j in range(13):
    s.click('#atlasMinus');wait()
    levels.append(band())
    assert coord(s)==pt and coverage()=='OpenStreetMap'
    if band() in ('200 m','500 m','1 km','2 km'):
     start=pos()
     move(125);wait()
     assert pos()!=start and coord(s)==pt and coverage()=='OpenStreetMap'
     move(-125);wait()
    if band()=='2 km':break
   assert {'200 m','500 m','1 km','2 km'}<=set(levels),levels
   for j in range(len(levels)-1):s.click('#atlasPlus');wait()
   assert coord(s)==pt
   log('PASS repeated zoom and pan through Malmö snapshot boundary',levels)
 for i in range(2):
  start=band()
  if s.mobile:move(0,pinch=.48)
  else:s.p.mouse.move(823,235);s.p.mouse.wheel(0,287)
  wait();assert band()!=start
  if s.mobile:move(0,pinch=2.08333)
  else:s.p.mouse.wheel(0,-287)
  wait();assert coord(s)==pt
 other='59.9135000, 10.7500000'
 choose(s,other);current(s,'build');wait()
 old=len(seen)
 gate[0]='hold';s.click('#atlasPlus');wait();delay(620)
 assert len(held)==1 and len(seen)>old+1,(len(held),len(seen),old)
 assert coverage()=='OpenStreetMap' and coord(s)==other
 prior=pos(),band(),s.at('.kit-options').text_content()
 paint(held.pop(),'fail')
 until(s,"document.getElementById('atlasStatus').textContent.includes('saved streets')")
 assert coverage()=='OpenStreetMap'
 gate[0]='fast';s.click('#tileRetry');s.at('#atlasFallback').wait_for(state='hidden')
 assert (pos(),band(),s.at('.kit-options').text_content())==prior
 assert s.at('#kitButton').is_enabled()
 log('PASS delayed tile, retained coverage, unchanged pin, controls and selection after retry')
 for j in range(11):
  s.click('#atlasMinus');wait()
  assert coverage()=='OpenStreetMap' and coord(s)==other
  if band()=='2 km':break
 gate[0]='fail'
 point='64.2655300, -21.6875400'
 choose(s,point);current(s,'build')
 s.at('#tileRetry').wait_for()
 assert coverage()=='Coordinates',coverage()
 assert 'unavailable' in s.at('#atlasStatus').text_content()
 assert coord(s)==point
 s.shot('coordinates',False)
 gate[0]='fast';s.click('#tileRetry');wait()
 assert coord(s)==point and not s.at('#atlasFallback').is_visible()
 assert geometry
 log('PASS global map polygon survives distant provider failure and recovery',s.device)
cases['continuity']=continuity

def pairedCamera(s):
 # Stage the three legal approach poses in the local test build. Use only
 # normal mouse/touch input for the interaction. Native touches must arrive
 # within the existing double tap interval even on software WebGL.
 import math
 assert not s.release
 s.main('/')
 s.e("""()=>{
  window.observePair=()=>{
   const {person,pole,gesture,money}=G.presentation,c=G.camera
   const at=(p,y)=>c.position.clone().set(p.x,y,p.z)
   const screen=(p,y)=>at(p,y).project(c).toArray().slice(0,2)
   const clear=p=>{
    const v=c.position.clone()
    G.groundMesh.protect(p.x,1.35,p.z,v)
    G.hot.malmo.nav.protect(p.x,1.35,p.z,v)
    return c.position.distanceTo(v)<.005
   }
   return {pos:c.position.toArray(),q:c.quaternion.toArray(),money,mode:gesture.kind,active:gesture.active,t:gesture.progress,
     post:[pole.x,pole.z],aim:screen(pole,2.13),seen:[screen(G.player,1.5),screen(person,1.5),screen(pole,1.55)],
     clear:clear(G.player)&&clear(person)}
  }
  window.takePair=n=>{const a=[];for(let i=0;i<n;i++){
    G.dt(25)
    const f=observePair()
    a.push(f);if(n>128&&f.t>.70&&f.t<.725)break
  }return a}
 }""")
 for name,pose in [('spawn',None),('wall',[-20.23,36.26]),('street',[-22.35,33.64])]:
  for attempt in range(3):
   if pose or attempt:
    if s.at('#dismissMoment').is_visible():s.click('#dismissMoment')
    s.click('#reset')
    s.e('G.dt(35,4)')
    if pose:
     x,z=s.e('observePair().post')
     s.e('v=>G.cam(...v)',[*pose,math.atan2(pose[0]-x,pose[1]-z),-.10])
   u,v=s.e('observePair().aim')
   p=s.p.viewport_size
   x,y=round((u+1)*p['width']/2),round((1-v)*p['height']/2)
   assert s.e("([x,y])=>document.elementFromPoint(x,y)?.id==='view'",[x,y]),(name,x,y)
   if s.mobile:
    s.p.touchscreen.tap(x,y);s.p.touchscreen.tap(x,y)
   else:
    s.p.mouse.move(x,y);s.p.mouse.click(x,y,button='right')
   frames=s.e('takePair(182)')
   if frames[0].get('mode')=='slam':break
   log('retry input',s.device,name,frames[0].get('mode'))
  f=frames[-1]
  assert .70<f['t']<.725,(name,f)
  s.shot('pair-'+name)
  frames+=s.e('takePair(76)')
  active=[q for q in frames if .32<=q['t']<=.785]
  assert len(active)>35
  a,b,d=(q[0] for q in f['seen'])
  gap=abs(a-b)*p['width']/2
  # 25 ms per sample. Compare the last frame to the steady restored view,
  # and bound displacement during the return, including the exact end.
  end=next(i for i,q in enumerate(frames) if not q['active'])
  delta=max(math.dist(q['pos'],w['pos']) for q,w in zip(frames[end-20:end+1],frames[end-19:end+2]))
  angle=max(2*math.acos(min(1,abs(sum(x*y for x,y in zip(q['q'],w['q']))))) for q,w in zip(frames[end-20:end+1],frames[end-19:end+2]))
  log('pair',s.device,name,'clear',sum(q['clear'] for q in active),len(active),'framing',f['seen'],'gap px',round(gap),'max return m/rad',round(delta,3),round(angle,3))
  assert frames[-1]['money']==1000000 and not frames[-1]['active']
  assert all(q['clear'] and max(abs(c) for pt in q['seen'] for c in pt)<.91 for q in active),(name,f)
  assert gap>42 and min(abs(a-d),abs(b-d))*p['width']/2>14,(name,gap,f)
  assert math.dist(frames[end]['pos'],frames[-1]['pos'])<.025
  assert delta<.6 and angle<.3,(name,delta,angle)
  log('PASS paired view',name)
cases['paired']=pairedCamera

# Independent generation is manual and opt-in. No model usage, account,
# server storage, developer injection or identity header in either step.
def handoff(s):
 if not s.release:raise ValueError('Use release:handoff to export the game bytes unchanged.')
 point=os.environ['PIN']
 enterMap(s)
 s.at('#serviceState').wait_for(state='hidden')
 s.click('#modeBuild')
 choose(s,point)
 current(s,'build')
 result=kit(s,save_to=os.environ['KIT_OUT'])
 assert result['selection']['block'] and 0<s.exported['plan']['targetMinutes']<=600
 assert result['format']=='base-reality.place/3' and result['street']['version']==3
 # Test the selected geography directly. Units may use a different centre.
 lat,lng=map(float,point.split(','))
 ring=[((x-lng+180)%360-180,y-lat) for x,y in s.exported['ring']]
 inside=False
 for (x,y),(xx,yy) in zip(ring,ring[1:]+ring[:1]):
  dot=x*xx+y*yy
  if abs(x*yy-y*xx)<1e-14 and dot<=0:inside=True;break
  if (y>0)!=(yy>0) and (x-y*(xx-x)/(yy-y))>0:inside=not inside
 assert inside,'The requested point was not in the supplied selection'
 log('PASS real signed-out Map export',result['name'])
def returned(s):
 import hashlib
 raw=Path(os.environ['RETURN_FILE']).read_bytes()
 pkg=json.loads(raw)
 enterMap(s)
 attempt(s,raw,False)
 s.p.wait_for_url('**/?draft=*',wait_until='domcontentloaded',timeout=230000)
 s.ready()
 assert 'Review' in s.at('#buildBadge').inner_text()
 log('unchanged upload',hashlib.sha256(raw).hexdigest(),pkg['selection'],pkg.get('basis'))
 s.shot('generated-arrival')
 if not s.release:
  assert s.e('G.created.current.pkg')==pkg
  path=step(s,'w',10 if s.mobile else 17)
  log('movement',path[0],path[-1],s.e('G.status()'))
  assert sum((u-v)**2 for u,v in zip(path[0],path[-1]))>.5
  s.shot('generated-walk')
 assert not s.bad
 log('PASS signed-out unchanged return',s.device)
cases.update(handoff=handoff,returned=returned)

if __name__=='__main__':
 with sync_playwright() as pw:
  worker=Worker()
  try:
   app=instrument()
   browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas','--disable-gpu-rasterization','--disable-dev-shm-usage','--enable-webgl','--js-flags=--max_old_space_size=2280'])
   run()
   browser.close()
  finally:worker.close()
