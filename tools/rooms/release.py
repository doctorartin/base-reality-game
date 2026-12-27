"""Private release smoke. Local Worker, production JS bytes, no scene hooks.
Use BR_CREATOR_PREVIEW=1 and BR_ROOM_PROOF with the private fixtures.
"""
from pathlib import Path
import os,sys,shutil,json
sys.path.insert(0,str(Path('tools/creator').resolve()))
import browser as h

def run(s):
 s.main('/interiors',False)
 s.p.wait_for_selector('a.button')
 assert s.e('document.body.scrollWidth <= innerWidth')
 for img in s.at('img').all():
  img.scroll_into_view_if_needed()
  assert img.evaluate("async e=>{await e.decode();return e.naturalWidth>360}")
 s.e('window.scrollTo(0,0)')
 s.shot('guide',False)
 s.click('details:has(a[download]) > summary')
 with s.p.expect_download() as got:s.click('a[download]')
 raw=got.value.path().read_bytes()
 assert json.loads(raw)['name']=='Connected entrances · practice'
 if 'BR_ROOM_PROOF' in os.environ:assert raw==(Path(os.environ['BR_ROOM_PROOF'])/'place.br.json').read_bytes()
 assert got.value.suggested_filename.endswith('3D package.br.json')
 h.log('PASS',s.device,'guide and practice file',len(raw))
 s.click('a.button')
 s.p.wait_for_url('**/?rooms=block',wait_until='domcontentloaded')
 s.ready()
 assert s.e("typeof G==='undefined'")
 def action():
  return s.at('#primaryName').text_content()
 def frame():
  s.e('stepGame()')
 for i in range(6):
  if action()=='Open door':break
  frame()
 assert action()=='Open door',action()
 s.shot('launch',False)
 if s.mobile:
  rail=s.at('#actionHint').bounding_box()
  s.p.touchscreen.tap(rail['x']+rail['width']*.64,rail['y']+16)
  s.p.wait_for_timeout(405)
 else:s.p.mouse.click(616,372)
 for i in range(14):
  frame()
  if action()=='Close door':break
 assert action()=='Close door',action()
 assert not s.at('#exit').is_visible()
 assert not s.bad
 h.log('PASS',s.device,'compiled route and real door action')
 # Exercise each new link first through the same guest guide. The other
 # start and the car are covered in both viewports by impacts.py.
 s.main('/interiors',False)
 assert s.e("[...document.querySelectorAll('.tests a')].map(a=>a.search)")==['?rooms=masonry','?drive=wall','?rooms=glass','?rooms=pulse']
 s.e("document.querySelector('#impacts').scrollIntoView()")
 s.shot('guide-impacts',False)
 route,fire,outcome=('masonry','Pulse','Passage open') if s.mobile else ('glass','Fire','Glass shattered')
 s.click(f'a[href="/?rooms={route}"]')
 s.p.wait_for_url('**/?rooms='+route,wait_until='domcontentloaded')
 s.ready()
 assert s.e("typeof G==='undefined'")
 for i in range(5):
  if action()==fire:break
  frame()
 assert action()==fire,(action(),fire)
 if s.mobile:
  rail=s.at('#actionHint').bounding_box()
  s.p.touchscreen.tap(rail['x']+rail['width']*.64,rail['y']+16)
  s.p.wait_for_timeout(405)
 else:s.p.mouse.click(616,372)
 for i in range(19):
  if s.at('#toast').text_content()==outcome:break
  frame()
 assert s.at('#toast').text_content()==outcome,s.at('#toast').text_content()
 assert not s.bad
 h.log('PASS',s.device,'compiled',route,outcome)
if __name__=='__main__':
 with h.sync_playwright() as pw:
  h.pw=pw;h.worker=h.Worker()
  try:
   browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
     args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas','--disable-gpu-rasterization','--disable-dev-shm-usage','--enable-webgl'])
   for device in sys.argv[1:] or ['desktop','touch']:
    s=h.Session(browser,mobile=device=='touch',release=True)
    try:run(s)
    except Exception:s.report();raise
    finally:s.close()
   browser.close()
  finally:h.worker.close()
