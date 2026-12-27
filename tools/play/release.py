"""Private release bytes through a local Worker with a disposable DB.
Uses only DOM controls. Game time steps on request on the software GPU.
"""
from pathlib import Path
import os,sys,shutil
sys.path.insert(0,str(Path('tools/creator').resolve()))
import browser as h

def check_labels(browser):
 # Verify the actual CSS even during the short arrival and exchange notices.
 p=browser.new_page(is_mobile=True,has_touch=True)
 paths={'https://playtest.invalid/':'dist/index.html','https://playtest.invalid/style.css':'dist/style.css'}
 p.route('**/*',lambda r:r.fulfill(path=paths[r.request.url]) if r.request.url in paths else r.abort())
 try:
  p.goto('https://playtest.invalid/')
  for w,hgt in [(320,568),(360,710),(412,840),(540,720)]:
   p.set_viewport_size(dict(width=w,height=hgt))
   failures=p.evaluate("""()=>{
    const el=id=>document.getElementById(id)
    const box=id=>el(id).getBoundingClientRect()
    for(const id of ['actionHint','primaryHint','alternateHint','toast','buildBadge'])el(id).hidden=false
    el('toast').textContent='Approximate layout · Your draft'
    el('alternateName').textContent='Strike door'
    el('playLimit').textContent='Quayside · Play area ends in 3 m'
    const failed=[]
    for(const edge of [true,false])for(const shop of [true,false]){
      el('actionHint').dataset.shop=shop?'yes':'no'
      el('primaryName').textContent=shop?'Body armor $25':'Open door'
      el('playLimit').hidden=!edge
      const first=box('primaryHint'),last=box('alternateHint'),notice=box('toast'),limit=box('playLimit')
      if(!first.height||!last.height||!notice.height||notice.top<0||last.bottom>innerHeight||
         notice.bottom>first.top-5||edge&&(!limit.height||limit.bottom>first.top-5||notice.bottom>limit.top-4))
        failed.push({edge,shop,y:[notice.top,notice.bottom,limit.top,limit.bottom,first.top,last.bottom]})
    }
    return failed
   }""")
   assert not failures,(w,hgt,failures)
  h.log('PASS action labels clear of draft, purchase and boundary feedback, four phone viewports')
 finally:p.context.close()

def run(s,lift=False):
 s.main('/play',False)
 s.p.wait_for_selector('a[href="/"]',timeout=8000)
 assert s.e('document.body.scrollWidth <= innerWidth')
 links=s.at('a').evaluate_all("aa=>aa.map(a=>a.getAttribute('href'))")
 assert len(set(links))==len(links)
 assert sum(k.startswith('/?course=') for k in links)==28
 assert all('/?try='+k in links for k in ['equipment','cafe','sports','arms','carry','grapple','dealer','hall','train'])
 assert all('/?drive='+k in links for k in ['police','forklift','speedboat','jetski','wall'])
 assert all('/?rooms='+k in links for k in ['corner','masonry','pulse','glass','hatch','slab','roof','chain','balcony','block','tower','stockholm','lift','ledge','roofledge'])
 assert s.at('.hero').evaluate("""e=>{
  const css=getComputedStyle(e)
  return css.backgroundColor==='rgb(9, 62, 51)'&&css.color==='rgb(255, 255, 255)'&&
    (css.backgroundImage==='none'||css.backgroundImage.startsWith('linear-gradient'))
 }""")
 s.shot('8b-guide',False)
 route='/?rooms=lift' if lift else '/?course=mma.stunt.quay' if s.mobile else '/?try=equipment'
 s.click('a[href="'+route+'"]')
 s.p.wait_for_url('**'+route,wait_until='domcontentloaded')
 s.ready()
 assert s.e("typeof G==='undefined'")
 def settle(selector,visible=True):
  for _ in range(10):
   if s.at(selector).is_visible()==visible:return
   s.e('stepGame()')
  raise AssertionError((selector,s.e('document.body.innerText.slice(0,400)')))
 if lift:
  settle('#actionHint')
  # Flush the cold software GPU's first presented frame before timing
  # two physical taps. The loading sheet hides when JS finishes setup.
  if h.P:s.shot('initial-lift',False)
  else:s.p.screenshot(timeout=140000)
  assert s.at('#primaryName').text_content()=='Lift ↑ Roof'
  assert s.at('#alternateName').text_content()=='Choose floor'
  def choose():
   rect=s.at('#actionHint').bounding_box()
   pt=rect['x']+rect['width']*.60,rect['y']+15
   if s.mobile:
    s.p.touchscreen.tap(*pt)
    s.p.touchscreen.tap(*pt)
   else:s.p.mouse.click(616,372,button='right')
   s.at('#floorPicker').wait_for(state='visible',timeout=4000)
   assert s.at('.liftGrid button').count()==53
  choose()
  for w,hgt in [(320,568),(412,840),(640,320)]:
   s.p.set_viewport_size(dict(width=w,height=hgt))
   assert s.e("""()=>{
    const d=document.getElementById('floorPicker'),rect=d.getBoundingClientRect()
    const b=d.querySelector('.liftGrid button').getBoundingClientRect()
    return rect.top>=0&&rect.bottom<=innerHeight&&d.scrollWidth<=d.clientWidth&&
     b.width>=42&&b.height>=44&&d.querySelector('.liftGrid').clientHeight>=44
   }"""),(w,hgt)
   if h.P:s.shot('picker-'+str(w),False)
  s.p.set_viewport_size(s.mobile and dict(width=412,height=840) or dict(width=1232,height=744))
  s.click('#floorPicker .close')
  choose()
  s.button('Floor 53')
  assert not s.at('#floorPicker').is_visible()
  settle('#actionHint',False)
  h.log('PASS',s.device,'guide, built JS, picker, three sizes, cancel, top floor choice')
  return
 if s.mobile:
  settle('#activityStart')
  s.click('#activityStart')
  s.e('stepGame()')
  settle('#activityStart',False)
  settle('#activityExit')
  assert s.at('#activity').is_visible()
  s.shot('8b-stunt',False)
  s.click('#activityExit')
  s.e('stepGame()')
  settle('#activityExit',False)
 else:
  def check_action(label):
   for _ in range(12):
    if s.at('#primaryName').text_content()==label:return
    s.e('stepGame()')
   raise AssertionError(s.at('#primaryName').text_content())
  check_action('Open door')
  s.p.mouse.click(616,372)
  s.p.wait_for_timeout(405)
  check_action('Close door')
  s.shot('8b-store',False)
 assert not s.bad
 h.log('PASS',s.device,'guide, production JS and input',route,len(links),'starts')
if __name__=='__main__':
 with h.sync_playwright() as pw:
  h.pw=pw;h.worker=h.Worker()
  try:
   browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
     args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas','--disable-gpu-rasterization','--disable-dev-shm-usage','--enable-webgl'])
   check_labels(browser)
   for device in sys.argv[1:] or ['desktop','touch']:
    if device=='layout':continue
    s=h.Session(browser,mobile=device.startswith('touch'),release=True)
    try:run(s,device.endswith('-lift'))
    except Exception:s.report();raise
    finally:s.close()
   browser.close()
  finally:h.worker.close()
