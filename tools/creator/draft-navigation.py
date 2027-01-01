"""Private, isolated guest and owner regressions for the normal Build entry.
Only fixture rows on playtest.invalid may be deleted by this test.
"""
import gzip,json,os,shutil,subprocess
from pathlib import Path
import browser as h
helpers=subprocess.check_output(['node_modules/.bin/esbuild','--bundle','--global-name=DraftFixture','--minify','--loader:.gz=binary','--loader:.zip=binary'],input=b"""
export * from './src/creator/build-saves.js'
export {siteFor} from './src/creator/site.js'
export {locationFor} from './src/creator/build-path.js'
""").decode()
def labels(s):
    h.settled(s)
    return s.e("""()=>{
      const list=[...document.querySelectorAll('#placeMarks .map-label')]
      return list.map((btn,i)=>{
        const rect=btn.querySelector('span').getBoundingClientRect()
        for(const other of list.slice(i+1)){
          const t=other.querySelector('span').getBoundingClientRect()
          if(t.left<rect.right&&t.top<rect.bottom&&t.bottom>rect.top&&t.right>rect.left)
            throw Error('Overlapping labels '+btn.innerText+' + '+other.innerText)
        }
        return btn.dataset.status||'local'
      })
    }""")
def workflow(s):
    s.main('/?qa=owner')
    assert s.p.url.startswith(h.origin+'/')
    s.click('#buildMode')
    s.at('#placeMarks .map-label[data-status=Unfounded]').first.wait_for()
    wide=labels(s)
    assert 'local' not in wide and 'Unfounded' in wide and 'Founded' in wide,wide
    s.shot('labels-regional',False)
    s.click('#findAddress')
    s.click('#atlasMalmo')
    labels(s)
    s.click('#atlasPlus')
    local=labels(s)
    assert 'local' in local and 'Unfounded' not in local,local
    s.shot('labels-local',False)
    h.log('PASS regional and local labels, nonoverlapping',len(wide),len(local))
    s.click('#allDrafts')
    s.at('#uploadExisting').wait_for()
    assert s.at('#draftInfo').inner_text()=='Saved in this browser'
    assert s.at('.draft-row').count()==0
    assert s.at('#uploadBuild').is_hidden()
    s.shot('drafts-empty',False)
    s.e(helpers+';window.D=DraftFixture;true')
    package=json.loads((Path(os.environ['BR_TEST_FIXTURES'])/'centre.br.json').read_bytes())
    # Same visible title, different complete selection identities.
    s.e("""async plan=>{
      const atlas=await new Response((await fetch('/api/creator/registry')).body.pipeThrough(new DecompressionStream('gzip'))).json()
      window.plan=plan
      window.make=async(i,offset)=>{
        const selection=plan.chunks[i],site=D.siteFor(atlas,selection)
        return D.saveKit({...D.locationFor([site],'block','Helsinki'),selection,
          name:'Helsinki',filename:'a.zip',date:Date.now()+offset,mapPin:site.pin},new Uint8Array([5,offset]))
      }
      window.k1=await make(0,0);window.k2=await make(0,2);window.k3=await make(1,4)
      window.insertCentre=()=>D.saveKit({...D.locationFor(plan.chunks.map(c=>D.siteFor(atlas,c)),'centre',plan.name),
        expectedPlan:plan,name:plan.name,date:Date.now(),filename:'a.zip'},new Uint8Array([9]))
      new BroadcastChannel('br.local.drafts.1').postMessage('refresh')
    }""",package['plan'])
    h.until(s,"document.querySelectorAll('.draft-row').length===2")
    assert s.at('.draft-row select option').count()==2
    assert s.at('#buildMode').get_attribute('data-resume')=='yes'
    s.shot('drafts-multiple',False)
    select=s.at('.draft-row select')
    select.select_option(index=1)
    s.click(s.at('.draft-row:has(select) .br-item'))
    s.at('#downloadAgain').wait_for()
    with s.p.expect_download() as dl:s.click('#downloadAgain')
    assert dl.value.path().read_bytes()==bytes([5,0])
    assert s.at('.saved-area').is_visible()
    s.click('#closeSheet')
    s.click('#allDrafts')
    s.click(s.at('.draft-row:has(select) .remove-draft'))
    s.at('#buildPanel[open]').wait_for()
    body=s.at('#buildPanel').inner_text()
    assert 'Delete this version?' in body and '1 of 2' in body and 'km²' in body,body
    s.button('Cancel')
    assert s.e('(async()=> (await D.recentBuilds()).length)()')==3
    for remaining in (2,1,0):
        s.click(s.at('.remove-draft').first)
        s.button('Delete from browser')
        h.until(s,"!document.querySelector('#buildPanel').open")
        h.until(s,f"document.querySelectorAll('.draft-row').length==={remaining}")
        assert s.e('(async()=> (await D.recentBuilds()).length)()')==remaining
    h.until(s,"document.querySelector('#buildMode').dataset.resume==='no'")
    s.click('#creatorBack')
    if s.at('#creatorMap').is_visible():s.click('#creatorBack')
    assert s.at('#buildMode').inner_text().strip()=='Build'
    assert s.e("getComputedStyle(document.getElementById('buildMode'),'::after').content")=='none'
    h.log('PASS guest, two different areas, two ZIP versions, cancel, exact version, last draft HUD')
    s.fixture='author'
    s.e("""async()=>{
      await insertCentre()
      const v=await fetch('/api/creator/reserve',{method:'POST',headers:{'Content-Type':'application/json','X-Junction':'16'},body:JSON.stringify({city:plan.cityId})})
      if(!v.ok)throw Error('fixture reserve '+v.status)
    }""")
    s.click('#buildMode')
    s.click('#allDrafts')
    s.click('.remove-draft')
    s.at('#buildPanel[open]').wait_for()
    assert 'releases your reservation' in s.at('#buildPanel').inner_text()
    s.shot('drafts-confirm',False)
    s.p.route('**/api/creator/release',lambda route:route.fulfill(status=503,body='{}'),times=1)
    s.button('Delete and release')
    s.at('#siteNote').filter(has_text='unconfirmed').wait_for(timeout=15000)
    assert s.e('(async()=> (await D.recentBuilds()).length)()')==1
    s.click('.remove-draft')
    s.button('Delete and release')
    s.at('#draftInfo').filter(has_text='released').wait_for(timeout=18000)
    assert not s.e("""async()=> (await (await fetch('/api/creator/cities',{headers:{'X-Junction':'16'}})).json()).cities.find(c=>c.city===plan.cityId)?.reservation""")
    s.new_tab()
    s.main('/?qa=owner')
    s.at('#buildMode[data-resume=no]').wait_for(timeout=29000)
    s.click('#buildMode')
    s.click('#allDrafts')
    s.at('#uploadExisting').wait_for()
    assert s.at('.draft-row').count()==0
    h.log('PASS owned reservation failure, retained kit, retry, release and new-tab HUD')
    s.e(helpers+';window.D=DraftFixture;true')
    s.e("""async plan=>{
      const atlas=await new Response((await fetch('/api/creator/registry')).body.pipeThrough(new DecompressionStream('gzip'))).json()
      const selection=plan.chunks[0],site=D.siteFor(atlas,selection)
      await D.saveKit({...D.locationFor([site],'block','Older area'),selection,
        name:'Older area',filename:'old.zip',date:Date.now(),mapPin:'past-map'},new Uint8Array([9,7]))
      new BroadcastChannel('br.local.drafts.1').postMessage('refresh')
    }""",package['plan'])
    s.click(s.at('.br-item').filter(has_text='Needs update'))
    s.at('#downloadAgain').wait_for()
    with s.p.expect_download() as dl:s.click('#downloadAgain')
    assert dl.value.path().read_bytes()==bytes([9,7])
    assert not s.at('#confirmPreview').count()
    assert s.at('#buildMode').get_attribute('data-resume')=='no'
    h.log('PASS stale-only ZIP stays recoverable without a playable marker or HUD dot')
if __name__=='__main__':
    with h.sync_playwright() as pw:
        h.pw=pw
        browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--enable-webgl'])
        h.worker=h.Worker()
        s=h.Session(browser,True,True)
        try:workflow(s)
        except Exception:
            s.report()
            if h.P:s.shot('drafts-fail',False)
            raise
        finally:s.close();h.worker.close();browser.close()
