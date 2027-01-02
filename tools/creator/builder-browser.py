"""Real mobile wizard, signed reports, manual recovery and shared feedback inbox.
Only isolated Chromium and the in-process SQLite Worker. No live submissions.
Set TEST_DIR outside the checkout for evidence. Run after npm run build.
"""
import base64, importlib, io, json, os, re, subprocess, sys, tempfile, time, zipfile
from pathlib import Path
from urllib.parse import quote
import browser as h

d=importlib.import_module('delivery-browser')
geo=d.geo
j=d.j
prompt="I'll attach a Base Reality Builder Kit ZIP. Please unzip it and follow its instructions to build the area. If enabled, send progress and return the finished file to my private preview. Reply with just the preview link on success."
sizes=[(390,594),(320,568),(390,844),(844,390),(1120,744),(667,320),(320,494)]
def resize(s,w,h):
    s.p.set_viewport_size(dict(width=w,height=h))
    # Wait for the visual viewport resize handler and the canvas paint,
    # including under software rasterization at low frame rates.
    s.p.wait_for_function('([w,h]) => innerWidth===w && innerHeight===h && Math.abs(visualViewport.height-h)<1',arg=[w,h])
    s.p.evaluate('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))')
def geometry(s,root,selectors):
    return s.e("""([root,targets])=>{
      const host=document.querySelector(root),b=host.getBoundingClientRect()
      const seen=[]
      for(const name of targets){
        const e=document.querySelector(name)
        if(!e){seen.push([name,'missing']);continue}
        const r=e.getBoundingClientRect(),at=(x,y)=>e.contains(document.elementFromPoint(x,y))
        if(r.height<31||r.width<31||r.top<-.5||r.bottom>innerHeight+.5||
           r.left<-.5||r.right>innerWidth+.5||!at(r.x+r.width*.5,r.y+r.height*.5)||
           e.scrollWidth>e.clientWidth+3)
           seen.push([name,[r.x,r.y,r.width,r.height].map(Math.round),e.scrollWidth-e.clientWidth])
      }
      return {scroll:[host.scrollHeight-host.clientHeight,host.scrollWidth-host.clientWidth],
        frame:[innerWidth,innerHeight],visible:[b.width,b.height].map(Math.round),fail:seen}
    }""",[root,selectors])
def layout(s,name,selectors,dialog='#mapSheet',all_sizes=True):
    preserve=s.e('[innerWidth,innerHeight]')
    for size in sizes if all_sizes else [tuple(preserve)]:
        resize(s,*size)
        if dialog=='#mapSheet':s.at('#mapSheet').evaluate('e=>e.scrollTop=0')
        check=geometry(s,dialog,selectors)
        h.log(name,check)
        if check['fail'] or check['scroll'][1]>2:
            failures.append((name,check))
        if h.P and (size in sizes[:4] or size==(320,494) or check['fail'] or not all_sizes):
            s.shot(name+'-%dx%d'%size,False)
        assert not s.bad
    resize(s,*preserve)

def info(s,close='#infoBack',feedback=False):
    stage=s.at('#creatorMap').get_attribute('data-stage')
    original=s.e("()=>[siteName.textContent,mapSheet.scrollTop,sheetContent.innerText,location.href]")
    s.click('#howToBuild')
    assert s.at('#builderInfo').is_visible()
    assert s.at('#builderInfoTitle').inner_text()=='How building works'
    assert s.at('#infoCodex').get_attribute('href').startswith('https://chatgpt.com/')
    assert s.at('#infoClaude').get_attribute('href').startswith('https://claude.ai/')
    if feedback:
        layout(s,'info',['#infoBack','#infoClose','#builderFeedback'],'#builderInfo')
        guest_feedback(s)
    s.at('#infoBody').evaluate('e=>e.scrollTop=e.scrollHeight')
    s.click(close)
    s.p.wait_for_timeout(360)
    assert s.at('#creatorMap').get_attribute('data-stage')==stage
    restored=s.e("()=>[siteName.textContent,mapSheet.scrollTop,sheetContent.innerText,location.href]")
    assert original==restored,('state changed',stage,[i for i in range(len(original)) if original[i]!=restored[i]])

def guest_feedback(s):
    # The first network failure never counts as success. Cancellation must
    # retain the note and category and resubmission must be idempotent.
    s.click('#builderFeedback')
    s.at('#feedbackKind').select_option('bug')
    before=s.writes.count('/api/feedback')
    s.at('#feedbackText').fill('Help with a private link #br-preview-example')
    assert s.at('#feedbackSend').is_disabled() and 'Remove private' in s.at('#feedbackStatus').inner_text()
    s.e('document.querySelector("#feedbackForm").requestSubmit()')
    assert s.writes.count('/api/feedback')==before
    s.at('#feedbackText').fill('Testing a short builder sheet with <placeholder> symbols.')
    text=s.at('#feedbackText').input_value()
    s.p.route('**/api/feedback',lambda r:r.fulfill(status=503,content_type='application/json',body='{"error":"unavailable"}'),times=1)
    s.click('#feedbackSend')
    s.at('#feedbackStatus[data-state=error]').wait_for()
    assert s.at('#feedbackText').input_value()==text
    s.click('#feedbackClose')
    s.click('#builderFeedback')
    assert s.at('#feedbackKind').input_value()=='bug' and s.at('#feedbackText').input_value()==text
    layout(s,'feedback',['#feedbackClose','#feedbackKind','#feedbackText','#feedbackSend'],'#feedbackDialog')
    s.click('#feedbackSend')
    s.at('#feedbackStatus[data-state=sent]').wait_for()
    assert s.at('#feedbackText').input_value()==''
    s.click('#feedbackSend')
    assert s.at('#builderInfo').is_visible() and s.at('#feedbackDialog').is_hidden()
    for category in ('feature','feedback'):
        s.click('#builderFeedback')
        s.at('#feedbackKind').select_option(category)
        s.at('#feedbackText').fill('Builder '+category+' using the same inbox.')
        s.click('#feedbackSend')
        s.at('#feedbackStatus[data-state=sent]').wait_for()
        s.click('#feedbackSend')
    h.log('PASS guest feedback, preserved text and category across error and close, real retry and three categories')

def admin(b):
    h.origin='https://playtest.invalid'
    s=h.Session(b,False,True,'test-report')
    try:
        s.p.goto(h.origin+'/admin.html#messages')
        s.at('#inbox article').nth(2).wait_for(state='attached',timeout=30000)
        assert s.at('#inbox article').count()==3
        assert s.at('#inbox strong').all_text_contents()==['Feedback','Feature request','Bug report']
        assert all('Builder help' in x for x in s.at('#inbox small').all_text_contents())
        assert not s.at('#inbox placeholder').count() and '<placeholder>' in s.at('#inbox').text_content()
        s.at('#inbox').scroll_into_view_if_needed()
        s.shot('same-inbox',False)
        h.log('PASS all three appear once as text in the existing player inbox of the isolated owner dashboard')
    finally:
        s.close()
        h.origin=d.host

def only_zip(s,path,automatic=False):
    s.click('#howToBuild')
    if not automatic:
        s.at('#infoAutomatic').uncheck()
        assert s.at('#infoReports').is_disabled()
    else:s.at('#infoReports').uncheck()
    s.click('#infoClose')
    s.p.wait_for_timeout(300)
    expected=('AI return requires test site access' if s.at('body[data-creator-preview]').count() else 'AI can return') if automatic else 'Upload the finished file here'
    assert expected in s.at('#kitPrivacy').inner_text()
    data=j.download(s,'#kitButton')
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        assert not z.testzip()
        m=json.loads(z.read('manifest.json'))
        assert m['delivery']['enabled']==automatic and m['delivery']['progress'] is False
        for part in ('return.key','deliver.py','delivery.json'):assert (part in z.namelist())==automatic
        z.extractall(path)
    out=subprocess.run(['node','start.mjs','finish'],cwd=path,capture_output=True,check=True)
    raw=(path/m['output']).read_bytes()
    assert raw==(path/'place.br.json').read_bytes() and m['delivery']['importUrl'].encode() in out.stdout
    return data,raw,m

def start_prompt(s):
    # The kit is deliberately absent from both URLs. Do not contact a
    # provider or assume an empty composer automatically starts a build.
    targets=s.at('.ai-tiles a').evaluate_all("aa=>aa.map(a=>[a.href,a.rel,a.target,a.referrerPolicy])")
    assert [a[0] for a in targets]==['https://chatgpt.com/codex/cloud','https://claude.ai/code/new?q='+quote(prompt)]
    assert all(rel=='noopener noreferrer' and dest=='_blank' and policy=='no-referrer' for _,rel,dest,policy in targets)
    assert 'one message' in s.at('.ai-start').inner_text() and s.at('#copyStart').get_attribute('title')==prompt
    before=s.p.url
    # Actual taps, with provider traffic terminated locally. Inspect only
    # the outgoing method and static link. Never contact either provider.
    opened=[]
    def intercept(r):
        req=r.request
        opened.append((req.method,req.url,'referer' in req.headers,req.post_data_buffer is not None))
        r.fulfill(status=200,content_type='text/html',body='<title>Isolated destination check</title>')
    rule=re.compile(r'^https://(?:chatgpt[.]com|claude[.]ai)/')
    s.ctx.route(rule,intercept)
    try:
        s.p.bring_to_front()
        s.click('#copyStart')
        s.at('#copyStart').filter(has_text='Prompt copied').wait_for()
        # This is the throwaway headless browser, after our own write.
        assert s.e('async expected=>await navigator.clipboard.readText()===expected',prompt)
        for index in range(2):
            with s.ctx.expect_page(timeout=20000) as launched:s.click(s.at('.ai-tiles a').nth(index))
            other=launched.value
            other.wait_for_load_state('domcontentloaded')
            assert other.title()=='Isolated destination check'
            assert other.evaluate('window.opener===null')
            other.close()
            s.p.bring_to_front()
        assert opened==[('GET',a[0],False,False) for a in targets]
    finally:s.ctx.unroute(rule,intercept)
    assert s.p.url==before and s.at('#uploadFinished').is_visible()
    s.e("""()=>{window.copyCount=0;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
        writeText:async t=>{if(window.copyCount++)throw new DOMException('blocked','NotAllowedError')
          window.copied=t}}})}""")
    s.click('#copyStart')
    s.at('#copyStart').filter(has_text='Prompt copied').wait_for()
    assert s.e('window.copied')==prompt and s.p.url==before
    s.click('#copyStart')
    fallback=s.at('.ai-start textarea')
    fallback.wait_for()
    assert fallback.input_value()==prompt and fallback.evaluate('e=>e.readOnly&&e.selectionStart===0&&e.selectionEnd===e.value.length')
    assert s.p.url==before and s.at('.build-steps .complete').count()==1 and s.at('#uploadFinished').is_visible()
    assert not s.at('.ai-progress,#confirmPreview').count()
    s.e('()=>delete navigator.clipboard')
    s.click('#stepKit')
    s.click('#stepAI')
    assert not s.at('.ai-start textarea').count()
    h.log('PASS clipboard readback + denied fallback, both real taps captured offline with fixed text, no referrer, no transfer or progress inferred')

def expanded(s,path):
    # Real entry, no qa, returnTest, supplied preferences or installed reader.
    canonical='--canonical' in sys.argv
    s.main('/?create=area#at=55.5552697,12.9196328')
    assert bool(s.at('body[data-creator-preview]').count())!=canonical
    label,minimum,_=geo.ready(s)
    assert label=='Blågransgatan' and minimum=='9,613 m²'
    def resize_area(which):
        geo.mobile.wait_map(s)
        old=s.at('.city-size output').inner_text()
        target='.city-size button:'+which+'-child'
        s.at(target+':enabled').wait_for(timeout=12000)
        s.shot('before-'+which,False)
        s.click(target)
        s.p.wait_for_function("v=>document.querySelector('.city-size output')?.innerText!==v",arg=old,timeout=20000)
        s.at('#kitButton:enabled').wait_for(timeout=30000)
        h.log('resized',which,s.at('.city-size output').inner_text())
        return s.at('.city-size output').inner_text()
    assert resize_area('last')=='17,666 m²'
    assert resize_area('first')==minimum
    assert resize_area('last')=='17,666 m²'
    assert '99'==s.at('#areaEffort').get_attribute('data-minutes')
    if canonical:
        assert 'AI can return' in s.at('#kitPrivacy').inner_text()
    else:
        assert 'test site access' in s.at('#kitPrivacy').inner_text()
    d.inspect(s)
    assert s.at('#infoAutomatic').is_checked() and s.at('#infoReports').is_checked()
    s.click('#infoClose')
    s.shot('combined-available',False)
    data=j.download(s,'#kitButton')
    site=d.unzip(data,path)
    assert site['units']['ids']==['malmo.803_1kjqnon','malmo.799_1w7kuxj']
    m=json.loads((path/'manifest.json').read_text())
    assert m['delivery']['origin']==h.origin and m['targetMinutes']==99
    assert m['delivery']['importUrl'].startswith(h.origin+'/?create=area#br-import-')
    assert m['parts'][0]['selection']==site['selection']
    assert m['mode']=='single' and len(m['parts'])==1
    assert j.download(s,'#downloadAgain')==data and not j.values(s)[0]['zipConfirmed']
    s.click('#confirmZIP')
    assert s.at('.build-steps .complete').count()==1
    start_prompt(s)
    d.signed_start(path)
    d.receive(s,'.ai-progress')
    assert 'AI connected' in s.at('.ai-progress').inner_text()
    assert not s.at('.ai-progress progress,.ai-tiles').count()
    assert s.at('.build-steps li.current.building').count()==1
    s.at('#placeMarks .saved-area.working').wait_for()
    ring="getComputedStyle(document.querySelector('.build-steps li.current span'),'::after').animationName"
    assert s.e(ring)!='none'
    s.p.emulate_media(reduced_motion='reduce')
    assert s.e(ring)=='none'
    s.p.emulate_media(reduced_motion='no-preference')
    s.shot('combined-start',False)
    msg=d.sender(path,'progress modelling 42 3 18 medium')
    assert 'Report acknowledged' in msg and '42%' in msg and '18 minutes left' in msg
    d.receive(s,'.ai-progress progress')
    assert s.at('.ai-progress progress').evaluate('p=>p.value')==42
    assert not s.at('#copyStart,.ai-tiles,#confirmPreview').count()
    s.shot('combined-report',False)
    s.p.close()
    # This is the entire normal final step, from the shipped kit.
    href=d.signed_start(path,finish=True)
    backup=(path/m['output']).read_bytes()
    assert backup==(path/'place.br.json').read_bytes()
    assert receipt_link(path)==href
    assert href.startswith(h.origin+'/?create=area#br-preview-')
    s.new_tab()
    s.p.set_viewport_size(dict(width=390,height=594))
    open_result(s,href)
    s.at('#confirmPreview').wait_for(timeout=65000)
    no_reader(s)
    assert s.at('.build-steps .complete').count()==2 and s.at('#siteName').inner_text()==label
    assert len(j.values(s))==2
    assert not s.at('.saved-area.working,.build-steps .building,.grow-unit').count()
    s.shot('combined-collected',False)
    h.confirm(s)
    j.play(s)
    assert any(v['ready'] and v['selection']==site['selection'] for v in j.values(s))
    assert not any(k in ('/api/creator/publish','/api/creator/reserve','/api/creator/claim') for k in s.writes)
    if not canonical:geo.mobile.excluded(s)
    h.log('PASS combined 17,666 m² ZIP, signed progress, checked return, closed-tab link and playable exact area',h.origin)

def activity(s,path):
    assert '--canonical' in sys.argv
    link='/?create=area#at=55.596526,13.013641'
    s.main(link)
    s.p.set_default_timeout(32000)
    label,base,_=geo.ready(s)
    assert label=='Sankt Knuts torg' and base=='4,962 m²'
    d.inspect(s)
    assert s.at('#infoSignal').is_checked() and s.at('#hammerGuide').is_visible()
    # The close event is asynchronous in browsers. A quick reopen must
    # keep the new guide intact and show the current disclosure immediately.
    s.e("""()=>{
        const button=id=>document.getElementById(id)
        button('infoSignal').click()
        button('infoClose').click()
        if(button('kitPrivacy').textContent.includes('hammer'))throw Error('late privacy update')
        button('howToBuild').click()
    }""")
    s.p.evaluate('()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))')
    assert s.at('#builderInfo').is_visible() and not s.at('#infoSignal').is_checked()
    s.click('#infoBack')
    assert 'hammer' not in s.at('#kitPrivacy').inner_text()
    d.inspect(s)
    assert not s.at('#infoSignal').is_checked()
    s.click('#infoSignal')
    s.click('#infoBack')
    assert 'hammer' in s.at('#kitPrivacy').inner_text()
    geo.directions(s)
    data=j.download(s,'#kitButton')
    site=d.unzip(data,path)
    assert j.download(s,'#downloadAgain')==data
    assert len(site['units']['ids'])==2
    assert site['units']['ids']==s.expected_ids and site['ring']==s.expected_ring
    assert not s.at('.grow-unit,.saved-area.working,.map-signal,.build-steps .building').count()
    s.click('#confirmZIP')
    assert not s.at('.saved-area.working,.ai-progress').count()
    d.signed_start(path)
    d.receive(s,'.saved-area.working')
    assert not s.at('.ai-progress progress').count()
    h.log('PASS chosen second unit matches ZIP, no animation before a real report')
    other=geo.mobile.profile(s.ctx.browser,False,True)
    try:
        # An independent unsigned browser on the isolated compiled build.
        # Its only additional map payload must be an anonymous coarse cell.
        seen=[]
        def read(q):
            if '/api/creator/activity' in q.url:
                seen.append(q)
        other.p.on('request',read)
        other.main(link)
        geo.ready(other)
        assert not j.values(other)
        other.click('#closeSheet')
        other.at('.map-signal').wait_for(timeout=72000)
        assert other.at('.map-signal').count()==1 and not other.at('.working,.grow-unit').count()
        assert other.at('.map-signal').evaluate("e=>getComputedStyle(e).pointerEvents==='none'")
        other.shot('public-activity',False)
        assert seen and all(q.method=='GET' and q.url==h.origin+'/api/creator/activity' and
            not {'authorization','referer','x-visit','x-br-test'}.intersection(q.headers) for q in seen)
        result=other.e("async()=>await (await fetch('/api/creator/activity',{credentials:'omit',referrerPolicy:'no-referrer'})).json()")
        assert list(result)==['cells'] and len(result['cells'])==1 and len(result['cells'][0])==2
        assert all(type(x) is int for x in result['cells'][0])
        assert not other.at('.map-label[data-status=Private],.map-label[data-status=Started]').count()
        h.log('PASS second browser sees one coarse hammer and no identity, percentage, draft or blocking claim')
        s.p.bring_to_front()
        assert '52%' in d.sender(path,'progress modelling 52 12 37 medium')
        d.receive(s,'.ai-progress progress')
        assert s.at('.ai-progress progress').evaluate('e=>e.value')==52
        s.shot('chosen-activity',False)
        s.click('#closeSheet')
        s.at('.map-label.working').first.wait_for()
        assert not s.at('.map-signal').count()
        s.shot('own-map',False)
        s.click(s.at('.map-label.working').first)
        s.at('.saved-area.working').wait_for()
        d.inspect(s)
        s.click('#hideSignal')
        s.at('#hideSignal').wait_for(state='detached')
        s.click('#infoBack')
        s.at('.saved-area.working').wait_for()
        other.p.bring_to_front()
        other.at('.map-signal').wait_for(state='detached',timeout=75000)
        other.shot('no-public-marker',False)
        assert not j.values(other)
        assert not other.bad and not other.unsafe
    finally:
        other.close()
    assert '64%' in d.sender(path,'progress detailing 64 18 30 medium')
    d.receive(s,'.ai-progress progress[value="64"]')
    assert '30 min' in s.at('.estimate-line').inner_text()
    assert s.at('.saved-area.working').count()==1
    assert not any(x in ('/api/creator/reserve','/api/creator/publish') for x in s.writes)
    h.log('PASS hidden from public map, subsequent 64% still private and fresh')
    # Check the DOM in the commit turn, before the next animation frame.
    # Even a suspended map must not expose a stale aria-label or action.
    s.e("""()=>{
      window.atPreview=null
      const observer=new MutationObserver(()=>{
        if(!document.querySelector('#confirmPreview'))return
        window.atPreview=!!document.querySelector('.saved-area.working,.saved-area[aria-label^="Building"],.grow-unit,.build-steps .building')
        observer.disconnect()
      })
      observer.observe(document.querySelector('#sheetContent'),{childList:true,subtree:true})
    }""")
    d.signed_start(path,finish=True)
    d.receive(s,'#confirmPreview')
    assert s.e('window.atPreview') is False
    h.log('PASS hammer, accessible status and controls retired on the same turn as Step 3')
    assert not s.at('.saved-area.working,.grow-unit,.build-steps .building').count()
    assert s.at('.build-steps .complete').count()==2
    h.confirm(s)
    j.play(s)
    assert any(v['ready'] and v['selection']==site['selection'] for v in j.values(s))
    h.log('PASS exact directional expansion through automatic collection, step 3, playable preview')


def ordinary(s,path):
    s.main('/?create=area#at='+geo.road_pin)
    s.p.set_default_timeout(22000)
    geo.ready(s)
    controls=['#howToBuild','#closeSheet']
    layout(s,'kit',controls+['#changeStreet','#uploadBuild','#kitButton','.city-size button:last-child','#atlasPlus','#atlasMinus'])
    info(s,feedback=True)
    data,raw,m=only_zip(s,path)
    assert not any('/delivery' in k for k in s.writes)
    layout(s,'question',controls+['#confirmZIP','#downloadAgain','#needHelp','#uploadFinished'])
    info(s,'#infoClose')
    s.click('#confirmZIP')
    layout(s,'ai',controls+['#copyStart','.ai-tiles a:first-child','.ai-tiles a:last-child','#uploadFinished','#stepAI','#stepKit'])
    info(s)
    start_prompt(s)
    s.click('#stepKit')
    assert j.download(s,'#downloadAgain')==data
    s.click('#stepAI')
    assert not s.at('#kitButton,#downloadAgain,#allDrafts,#needHelp,#checkReturn').count()
    s.file('#uploadFinished',raw)
    s.at('#confirmPreview').wait_for(timeout=38000)
    layout(s,'ready',controls+['#confirmPreview','#chooseAnother'])
    info(s,'#infoClose')
    assert s.at('.build-steps .complete').count()==2
    assert len(j.values(s))==2
    assert not any(x.startswith('/api/creator/reserve') or x.endswith(('/publish','/delivery')) for x in s.writes)
    h.log('PASS voluntary opt-out, manual receipt, exact re-download and guide navigation at every step')
    admin(s.ctx.browser)

def slow(s,path):
    # Return real HTTP headers and real kit references. Delay the body to
    # reproduce a mobile link that takes ten seconds to read the kit data.
    s.main('/?qa=owner&returnTest=1&create=area#at=55.6035934,12.9815070')
    geo.ready(s)
    area=s.at('.city-size output').inner_text()
    assert area=='4,230 m²'
    s.e("""()=>{
      const real=window.fetch
      window.transfers=[]
      window.fetch=async (url,init)=>{
        if(url!=='/api/creator/core')return real(url,init)
        const start=performance.now()
        if(window.forceFault)throw new DOMException('signal timed out','TimeoutError')
        const header=await real(url,init)
        const measure={status:header.status}
        window.transfers.push(measure)
        const done=header.arrayBuffer().then(v=>({v}),e=>({e}))
        return new Response(new ReadableStream({
          async start(c){
            const abort=()=>{measure.aborted=Math.round(performance.now()-start); c.error(init.signal.reason)}
            if(init.signal.aborted)return abort()
            init.signal.addEventListener('abort',abort,{once:true})
            await new Promise(resolve=>setTimeout(resolve,10000))
            init.signal.removeEventListener('abort',abort)
            const {v,e}=await done
            if(init.signal.aborted)return
            if(e)return c.error(e)
            measure.bytes=v.byteLength
            c.enqueue(new Uint8Array(v))
            c.close()
          }
        }),{status:header.status,headers:header.headers})
      }
    }""")
    s.e('window.forceFault=true')
    s.click('#kitButton')
    s.at('#siteNote').wait_for(timeout=50000)
    assert 'No ZIP' in s.at('#siteNote').inner_text() and 'signal' not in s.at('#siteNote').inner_text()
    assert s.at('.city-size output').inner_text()==area and not s.at('#confirmZIP').count()
    assert not any('/delivery' in k or '/reserve' in k for k in s.writes)
    s.shot('timeout',False)
    s.e('window.forceFault=false')
    data=j.download(s,'#kitButton')
    site=d.unzip(data,path)
    assert site['units']['ids']==['malmo.3731_1s1aiuc']
    assert s.at('.build-steps .complete').count()==0 and s.at('#confirmZIP').is_visible()
    assert s.e('window.transfers.length===1 && window.transfers[0].status===200 && window.transfers[0].bytes>100000')
    assert j.download(s,'#downloadAgain')==data
    h.log('PASS timed out early, retained area, slow retry HTTP 200, unconfirmed ZIP and identical retry')

def contexts(s,path):
    # Instrument only player placement and the simulation clock. Both
    # opportunities and the reader run against the actual local Worker.
    site=d.unzip(d.create(s),path)
    label=s.at('#siteName').inner_text()
    d.sender(path,'progress modelling 48 12 104 medium')
    d.receive(s,'#backWhileBuilding')
    s.click('#backWhileBuilding')
    s.at('#buildMode[data-state=building]').wait_for()
    s.main('/?qa=owner&area=MMA-FRIISGATAN')
    s.p.set_default_timeout(55000)
    s.at('#testNotice').wait_for(state='hidden')
    def companion(name):
        s.at('#buildMode[data-state=here]').wait_for()
        s.at('#buildProgress[data-state=building]').wait_for()
        assert s.at('#buildMode').inner_text()=='Build here'
        assert s.at('#buildProgress').inner_text()=='48%'
        assert label in s.at('#buildProgress').get_attribute('aria-label')
        assert not s.at('#here:visible,#edgeOffer:visible,#trueInterior').count()
        assert s.at('#buildMode .spark').is_visible()
        # The gold orbit deliberately extends beyond the button box.
        # Check the label and icon themselves and hit-test the button.
        assert not geometry(s,'body',['#buildProgress'])['fail']
        j.dimensions(s,'#buildMode')
        assert s.at('#buildMode').evaluate('''e=>{
          const r=e.getBoundingClientRect()
          return [...e.children].every(node=>{
            const c=node.getBoundingClientRect()
            return c.left>r.left && c.right<r.right && c.top>r.top && c.bottom<r.bottom
          })
        }''')
        anim="getComputedStyle(document.querySelector('#buildMode'),'::before').animationName"
        assert s.e(anim)=='build-orbit'
        s.p.emulate_media(reduced_motion='reduce')
        assert s.e(anim)=='none'
        s.p.emulate_media(reduced_motion='no-preference')
        s.shot('hud-'+name)
        pos=s.e('G.me.slice(0,3)')
        s.click('#buildProgress')
        s.at('.ai-progress progress[value="48"]').wait_for()
        assert s.at('#siteName').inner_text()==label
        s.click('#backWhileBuilding')
        s.at('#creatorMap').wait_for(state='hidden')
        assert pos==s.e('G.me.slice(0,3)')
    assert s.e('G.horn()')[1]=='Build here'
    assert s.at('#place').inner_text().strip()=='Unbuilt area'
    assert s.at('#place .area-warning').is_visible() and s.at('#place #city').is_hidden()
    companion('street')
    s.click('#buildMode')
    s.at('#kitButton:enabled').wait_for()
    assert 'Hornsgatan' in s.at('#sheetContent').inner_text()
    # A newer, unstarted ZIP cannot take over a genuine in-flight report.
    assert j.download(s,'#kitButton')[:2]==b'PK'
    s.click('#closeSheet')
    s.click('#creatorBack')
    s.at('#creatorMap').wait_for(state='hidden')
    h.log('PASS triangle only, contextual area opens Hornsgatan, active companion returns to original progress')
    h.tower(s,approach_only=True)
    companion('door')
    s.click('#buildMode')
    s.at('#kitButton:enabled').wait_for()
    assert s.at('#siteName').inner_text()=='Turning Torso'
    assert s.at('#creatorMap[data-stage=inside]').is_visible()
    s.click('#closeSheet')
    s.click('#creatorBack')
    s.at('#creatorMap').wait_for(state='hidden')
    assert not s.e('G.inside')
    h.log('PASS unbuilt door and ordinary door controls, exact active draft over newer ZIP, motion preferences')
    assert s.e('G.horn()')[1]=='Build here'
    d.signed_start(path,finish=True)
    d.receive(s,'#buildProgress[data-state=ready]')
    assert s.at('#buildMode').inner_text()=='Build here'
    assert s.at('#buildProgress .check').is_visible()
    s.shot('hud-companion-ready')
    s.click('#buildProgress')
    j.play(s)
    assert label in s.at('#buildBadge').get_attribute('aria-label')
    target=next(r for r in j.values(s) if not r['kit'] and r['selection']==site['selection'])
    assert target['ready'] and not target['shared'] and ('?draft='+target['id']) in s.p.url
    geo.mobile.excluded(s)
    h.log('PASS unbuilt area remains available and secondary shortcut enters the returned private preview')

def hud(s,path):
    # The same guest button used from play, with the ordinary local reader
    # and real signed reports. No HUD setters or map hooks in this case.
    site=d.unzip(d.create(s),path)
    label=s.at('#siteName').inner_text()
    def pill(state,copy,shot=None,wait=77000):
        s.at('#buildMode[data-state='+state+']').filter(has_text=copy).wait_for(timeout=wait)
        b=s.at('#buildMode')
        assert b.inner_text()==copy and label in b.get_attribute('aria-label')
        assert s.at('#buildProgress').is_hidden() and not s.at('#trueInterior').count()
        assert s.at('#creatorMap').is_hidden()
        j.dimensions(s,'#buildMode')
        assert b.evaluate("""e=>{
          const r=e.getBoundingClientRect()
          return [...e.children].every(node=>{
            const c=node.getBoundingClientRect()
            return c.left>r.left && c.right<r.right && c.top>r.top && c.bottom<r.bottom
          })
        }""")
        if shot:s.shot('hud-'+shot,False)
        return list(b.bounding_box().values())
    s.click('#closeSheet')
    s.click('#creatorBack')
    box=pill('resume','Resume build','resume')
    s.click('#buildMode')
    s.at('.ai-tiles').wait_for()
    assert s.at('#siteName').inner_text()==label
    d.sender(path,'started')
    d.receive(s,'#backWhileBuilding')
    assert not s.at('.ai-progress progress').count()
    s.click('#backWhileBuilding')
    assert pill('building','Building','start')==box
    ring="getComputedStyle(document.querySelector('#buildMode svg')).animationName"
    assert s.e(ring)=='builder-turn'
    s.p.emulate_media(reduced_motion='reduce')
    assert s.e(ring)=='none'
    s.p.emulate_media(reduced_motion='no-preference')
    assert '48%' in d.sender(path,'progress modelling 48 12 104 medium')
    # Remain on the gameplay screen. No click, timer override, focus or
    # forced refresh should be necessary to pick up the latest percentage.
    assert pill('building','Building 48%','active',104000)==box
    s.click('#buildMode')
    s.at('.ai-progress progress[value="48"]').wait_for()
    assert s.at('#siteName').inner_text()==label and '~1 h 44 min left' in s.at('.estimate-line').inner_text()
    assert s.at('.build-steps .building').count()==1
    s.shot('hud-sheet',False)
    s.click('#backWhileBuilding')
    assert pill('building','Building 48%')==box
    h.log('PASS exact Back to game, confirmed start without %, automatic 48% and 1 h 44 min on the same sheet')
    s.p.reload(wait_until='domcontentloaded',timeout=180000)
    s.ready()
    pill('building','Building 48%')
    # Advance the display clock and its catalog time reference together.
    # A fresh catalog normally corrects a phone clock that runs fast.
    # No changes to progress timestamps, the sender or private file.
    s.e('''()=>{
      const base=Date.now,read=window.fetch
      let offset=0
      window.fetch=async (...args)=>{
        const r=await read(...args)
        if(!offset||!r.ok||new URL(r.url).pathname!='/api/creator/catalog')return r
        const data=await r.clone().json()
        return Response.json({...data,now:data.now+offset})
      }
      window.ageHUD=n=>{
        offset=n*60000
        Date.now=()=>base()+offset
        window.dispatchEvent(new Event('focus'))
      }
      ageHUD(11)
    }''')
    pill('attention','Last 48%','stale')
    assert s.e(ring)=='none'
    s.click('#buildMode')
    s.at('.ai-progress h3').filter(has_text='Last build update').wait_for()
    assert s.at('.estimate-line progress+b').is_hidden()
    s.click('#backWhileBuilding')
    s.e('ageHUD(0)')
    pill('building','Building 48%')
    h.log('PASS reload, honest stale HUD and inactive spinner, last report opens without ETA')
    d.sender(path,'progress delivering 100 16 0 high')
    s.e("window.dispatchEvent(new Event('focus'))")
    pill('waiting','Awaiting file','await')
    assert s.e(ring)=='none' and not any(not q['kit'] for q in j.values(s))
    assert d.signed_start(path,finish=True).startswith(h.origin+'/?create=area#br-preview-')
    s.e("window.dispatchEvent(new Event('focus'))")
    assert pill('ready','Preview ready','ready')==box
    glow="getComputedStyle(document.querySelector('#buildMode'),'::before')"
    assert s.e(glow+".animationName==='build-glow' && Number("+glow+".animationIterationCount)<=2")
    s.p.emulate_media(reduced_motion='reduce')
    assert s.e(glow+".animationName")== 'none'
    s.p.emulate_media(reduced_motion='no-preference')
    rows=j.values(s)
    result=next(q for q in rows if not q['kit'])
    assert result['status']=='matched' and not result['shared'] and result['selection']==site['selection']
    h.log('PASS 100% waits for checked bytes, then green HUD, bounded glow and reduced motion')
    s.click('#buildMode')
    j.play(s)
    assert ('?draft='+result['id']) in s.p.url
    assert s.at('#buildMode').is_hidden() and s.at('#buildProgress').is_hidden()
    assert not s.at('dialog[open]').count()
    s.shot('hud-arrived',False)
    geo.mobile.excluded(s)
    h.log('PASS one tap to exact playable private draft, no publish or other action')

def reports(s,path):
    s.main('/?create=area#at='+geo.road_pin)
    s.p.set_default_timeout(25000)
    geo.ready(s)
    data=j.download(s,'#kitButton')
    d.unzip(data,path)
    s.click('#confirmZIP')
    d.inspect(s)
    s.at('#infoBody').evaluate('e=>e.scrollTop=e.scrollHeight')
    top=s.at('#infoBody').evaluate('e=>e.scrollTop')
    assert top>0
    d.sender(path,'progress modelling 42 3 18 medium')
    s.e("window.dispatchEvent(new Event('focus'))")
    # Observe the actual committed summary before closing. A wait on
    # a Promise handle can complete before the IDB read has resolved.
    deadline=time.monotonic()+49
    while True:
        kit=next(x for x in j.values(s) if x['kit'])
        if (kit.get('report') or {}).get('percent')==42:
            assert kit['returnStage']=='started'
            break
        assert time.monotonic()<deadline,kit.get('returnStage')
        s.p.wait_for_timeout(450)
    assert s.at('#builderInfo').is_visible() and s.at('#infoBody').evaluate('e=>e.scrollTop')==top
    s.click('#infoBack')
    s.at('.ai-progress progress').wait_for(timeout=7000)
    h.log('PASS progress received with the guide open without interrupting or losing the latest report')
    assert s.at('#backWhileBuilding svg[aria-hidden=true]').count()==1
    layout(s,'progress',['#backWhileBuilding','#uploadFinished','#howToBuild','#closeSheet'])
    info(s)
    s.click('#backWhileBuilding')
    s.at('#creatorMap').wait_for(state='hidden')
    assert '#br-' not in s.p.url
    s.at('#buildMode[data-state=building]').wait_for()
    assert s.at('#buildMode').inner_text()=='Building 42%'
    s.click('#buildMode')
    s.at('.ai-progress progress').wait_for()
    assert s.at('.ai-progress progress').evaluate('e=>e.value')==42
    assert '~18 min' in s.at('.ai-progress').inner_text()
    assert not s.at('#kitButton,.ai-tiles,#checkReturn,#allDrafts').count()
    h.log('PASS Back to game and Building 42% return to the last report in the matching draft')
    # Advance only the display clock. No progress is posted to the Worker.
    s.e('''()=>{const clock=Date.now;window.jumpMinutes=n=>{
        Date.now=()=>clock()+n*60000
        dispatchEvent(new Event('focus'))
    };window.jumpMinutes(2)}''')
    s.at('.report-time').filter(has_text='min ago').wait_for()
    assert '~18 min' in s.at('.estimate-line').inner_text()
    s.e('jumpMinutes(11)')
    s.at('.report-time').filter(has_text='Last update').wait_for()
    assert s.at('.estimate-line progress+b').is_hidden()
    assert s.at('.ai-progress h3').inner_text()=='Last build update'
    assert s.at('.estimate-line progress').evaluate('e=>e.value')==42
    assert 'No recent update' in s.at('.report-detail').first.inner_text()
    s.at('.saved-area.working').wait_for(state='detached')
    assert not s.at('.build-steps .building').count()
    assert not s.at('#confirmPreview').count()
    s.shot('last-report',False)
    h.log('PASS display clock advance preserved the report and removed the stale ETA without counting down')
    d.inspect(s)
    s.click('#stopReports')
    s.at('#stopReports').wait_for(state='detached')
    s.click('#infoBack')
    d.sender(path,'progress modelling 51 9 15 medium',False)
    subprocess.run(['node','start.mjs','finish'],cwd=path,capture_output=True,check=True)
    d.sender(path,'deliver')
    d.receive(s,'#confirmPreview')
    assert s.at('.build-steps .complete').count()==2 and len(j.values(s))==2
    assert not any('/reserve' in x or '/publish' in x for x in s.writes)
    h.log('PASS voluntary reporting stop, report denied, file delivery still accepted and automatically collected')

def muted(s,path):
    s.main('/?create=area#at='+geo.road_pin)
    geo.ready(s)
    data,raw,m=only_zip(s,path,automatic=True)
    s.click('#confirmZIP')
    # A rejected or cancelled native chooser must never claim the ZIP
    # arrived at a provider, mark a preview ready, or corrupt the ZIP.
    s.e("""()=>{
      window.shareCalls=0
      Object.defineProperty(navigator,'canShare',{value:q=>q.files?.length===1 && q.files[0].type==='application/zip' && (!window.filesOnly||!('text' in q))})
      Object.defineProperty(navigator,'share',{value:async q=>{
        window.sharedPrompt=q.text
        const file=q.files[0]
        window.sharedBytes=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')
        if(!window.shareCalls++)throw new DOMException('cancelled','AbortError')
      }})
    }""")
    d.inspect(s)
    s.click('#shareKit')
    s.at('#infoTransfer').filter(has_text='Sharing cancelled').wait_for()
    import hashlib
    assert s.e('sharedBytes')==hashlib.sha256(data).hexdigest()
    s.click('#shareKit')
    s.at('#infoTransfer').filter(has_text='Check your AI').wait_for()
    assert s.e('shareCalls')==2 and s.e('sharedPrompt')==prompt
    s.click('#infoBack')
    s.e('window.filesOnly=true')
    d.inspect(s)
    s.at('#shareKit').filter(has_text='Share ZIP…').wait_for()
    s.click('#shareKit')
    s.at('#infoTransfer').filter(has_text='Check your AI').wait_for()
    assert s.e('shareCalls')==3 and s.e('typeof sharedPrompt')=='undefined'
    assert s.e('sharedBytes')==hashlib.sha256(data).hexdigest()
    s.click('#infoBack')
    assert s.at('.ai-tiles').is_visible() and not s.at('#confirmPreview,.ai-progress').count()
    assert 'Progress disabled' in d.sender(path,'progress started 3 0 24 medium')
    assert 'Progress disabled' in d.sender(path,'checking')
    assert j.values(s)[0]['report'] is None
    href=receipt_link(path)
    d.receive(s,'#confirmPreview')
    assert len(j.values(s))==2 and href==s.p.url
    assert s.at('.build-steps .complete').count()==2
    h.log('PASS simulated OS chooser cancel/return with ZIP and fixed prompt, file-only fallback, muted reports and collection')

def receipt_link(path):
    out=d.sender(path,'deliver')
    href=re.search(r"\[Open your Base Reality preview\]\((https://[^)]+)\)",out).group(1)
    assert href.startswith(h.origin+'/?create=area#br-preview-')
    return href

def open_result(s,href):
    # Drive a real anchor click. Use the exact returned URL without
    # recording the navigation identifier in test logs or Referer.
    s.p.set_content('<a rel="noreferrer">Open your Base Reality preview</a>')
    s.at('a').evaluate('(a,url)=>a.href=url',href)
    s.click('a')
    s.ready()
    s.p.set_default_timeout(37000)

def filelink(s,path):
    # Reloading while waiting for an assistant and following the AI's
    # fallback link are different intents, even on the same device.
    s.main('/?qa=owner&returnTest=1&create=area#at='+geo.road_pin)
    geo.ready(s)
    data,raw,m=only_zip(s,path)
    nav=m['delivery']['navigation']
    href=m['delivery']['importUrl']
    assert href.endswith('#br-import-'+nav)
    s.click('#confirmZIP')
    s.at('.ai-tiles').wait_for()
    assert s.p.url.endswith('#br-kit-'+nav)
    s.p.reload(wait_until='domcontentloaded',timeout=200000)
    s.ready()
    s.at('.ai-tiles').wait_for()
    assert len(j.values(s))==1 and j.values(s)[0]['zipConfirmed']
    s.new_tab()
    s.p.set_viewport_size(dict(width=390,height=594))
    open_result(s,href)
    s.at('#returnToKit').wait_for()
    assert s.at('#uploadFinished.action').is_visible()
    assert not s.at('.ai-tiles,#confirmPreview,#kitButton').count()
    assert 'Roskildevägen' in s.at('#siteName').inner_text()
    assert s.at('.build-steps .complete').count()==1
    layout(s,'import',['#uploadFinished','#returnToKit','#howToBuild','#closeSheet'])
    info(s)
    s.click('#returnToKit')
    s.at('.ai-tiles').wait_for()
    assert s.p.url.endswith('#br-kit-'+nav)
    s.e('u=>location.hash=new URL(u).hash',href)
    s.at('#returnToKit').wait_for()
    s.file('#uploadFinished',raw)
    s.at('#confirmPreview').wait_for()
    assert s.at('.build-steps .complete').count()==2
    assert len(j.values(s))==2 and '#br-preview-' in s.p.url
    assert not any('/delivery' in k for k in s.writes)
    h.confirm(s)
    j.play(s)
    geo.mobile.excluded(s)
    h.log('PASS original browser resumes a kit on reload, opens the exact AI backup link at Upload, plays that file with no pass')

def lapsed(s,path):
    # The real settlement and expiry rules have independent service tests.
    # Here make the local browser reopen after the two-hour window and
    # simulate the expired service response. Keep the actual checked bytes.
    s.main('/?qa=owner&returnTest=1&create=area#at='+geo.road_pin)
    geo.ready(s)
    d.unzip(j.download(s,'#kitButton'),path)
    s.click('#confirmZIP')
    s.p.close()
    subprocess.run(['node','start.mjs','finish'],cwd=path,capture_output=True,check=True)
    raw=(path/'place.br.json').read_bytes()
    href=receipt_link(path)
    s.new_tab()
    s.p.set_viewport_size(dict(width=390,height=594))
    s.p.add_init_script('(()=>{const clock=Date.now;Date.now=()=>clock()+3*3600000})()')
    s.p.route('**/api/creator/delivery', lambda r:r.fulfill(status=403,json={'error':'Expired test pass.'}))
    open_result(s,href)
    s.at('#returnToKit').wait_for(timeout=50000)
    assert 'return expired' in s.at('#mapSheet').inner_text()
    assert s.at('#uploadFinished.action').is_visible()
    assert not s.at('.ai-tiles,#confirmPreview,#kitButton').count()
    assert len(j.values(s))==1 and j.values(s)[0]['returnStage']=='expired'
    s.shot('expired-link',False)
    s.click('#howToBuild')
    assert s.at('#renewReturn').count()==1
    s.click('#infoClose')
    # A second visit with the reader already gone must be just as useful.
    s.new_tab()
    s.p.set_viewport_size(dict(width=390,height=594))
    open_result(s,href)
    s.at('#returnToKit').wait_for()
    s.file('#uploadFinished',raw+b' ')
    s.at('#chooseMatching').wait_for()
    assert not s.at('#confirmPreview').count()
    s.file('#chooseMatching',raw)
    s.at('#confirmPreview').wait_for()
    assert len(j.values(s))==2 and s.at('.build-steps .complete').count()==2
    geo.mobile.excluded(s)
    h.log('PASS simulated expiration restores file recovery twice, links to renewal and checks the exact backup')

def outside(s,path):
    s.main('/?create=area#at='+geo.road_pin)
    geo.ready(s)
    data=j.download(s,'#kitButton')
    site=d.unzip(data,path)
    subprocess.run(['node','start.mjs','finish'],cwd=path,capture_output=True,check=True)
    raw=(path/'place.br.json').read_bytes()
    s.p.close()
    href=receipt_link(path)
    other=geo.mobile.profile(s.ctx.browser,False,True)
    try:
        # Without the original reader there must be no access and no
        # server lookup. The file from the assistant is the only recovery.
        open_result(other,href)
        other.at('#copyReturnLink').wait_for()
        assert 'original browser' in other.at('#mapSheet').inner_text()
        assert not other.at('#confirmPreview,#kitButton').count()
        assert not j.values(other)
        assert not any('/delivery' in k for k in other.writes)
        other.shot('outside',False)
        other.click('#copyReturnLink')
        assert other.e('navigator.clipboard.readText()')==href
        other.file('#uploadFinished',raw+b'\n')
        other.at('#buildBody .br-warn').wait_for()
        assert 'linked build' in other.at('#buildBody').inner_text()
        assert not other.at('#confirmPreview').count()
        assert not j.values(other) and not other.at('#buildBody textarea').count()
        other.file('#chooseMatching',raw)
        other.at('#confirmPreview').wait_for()
        assert other.at('.build-steps .complete').count()==2
        assert other.p.url==href
        assert len([r for r in j.values(other) if r.get('status')=='standalone' and r['selection']==site['selection']])==1
        assert not any(k.endswith(('/publish','/delivery','/reserve')) for k in other.writes)
        other.shot('outside-backup',False)
        h.log('PASS different browser cannot read, copied reference, wrong bytes rejected, exact backup accepted without ownership')
    finally:other.close()
    s.new_tab()
    s.p.set_viewport_size(dict(width=390,height=594))
    open_result(s,href)
    before=j.values(s)
    h.log('Issuing browser',len(before),'rows',[(r.get('kit'),r.get('returnStage'),r.get('status')) for r in before])
    assert any(r.get('kit') and r.get('returnStage') for r in before)
    s.at('#confirmPreview').wait_for()
    assert len(j.values(s))==2
    # Change only the byte-specific stamp. The valid local draft cannot
    # accidentally satisfy a stale, malformed or forged receipt.
    bad=href[:-1]+('f' if href[-1]!='f' else '0')
    s.e('u=>location.hash=new URL(u).hash',bad)
    s.at('#copyReturnLink').wait_for()
    assert not s.at('#confirmPreview').count()
    s.e('u=>location.hash=new URL(u).hash',href)
    s.at('#confirmPreview').wait_for()
    assert len(j.values(s))==2
    h.log('PASS valid draft survives a mismatched receipt and opens again in the issuing browser')

def no_reader(s):
    deadline=time.monotonic()+27
    while not s.e("""()=>new Promise(resolve=>{
      const req=indexedDB.open('base-reality.creator',1)
      req.onsuccess=()=>{
        const db=req.result,r=db.transaction('builds').objectStore('builds').getAllKeys()
        r.onsuccess=()=>{db.close();resolve(!r.result.some(k=>k.startsWith('~zip/receive/')))}
      }
    })"""):
        assert time.monotonic()<deadline,'Acknowledged return still has an inbox key'
        s.p.wait_for_timeout(250)

def publishrace(s,path):
    occupied(s,path,after_play=True)

def occupied(s,path,after_play=False):
    # A pass never reserves the area. A second guest can publish between
    # a receipt and first collection. Two browsers, one isolated Worker.
    s.main('/?qa=owner&returnTest=1&create=area#at='+geo.road_pin)
    geo.ready(s)
    data=j.download(s,'#kitButton')
    d.unzip(data,path)
    s.click('#confirmZIP')
    s.p.close()
    subprocess.run(['node','start.mjs','finish'],cwd=path,capture_output=True,check=True)
    raw=(path/'place.br.json').read_bytes()
    href=receipt_link(path)
    h.log('PASS signed receipt with the issuing tab closed')
    if after_play:
        s.new_tab()
        s.p.set_viewport_size(dict(width=390,height=594))
        open_result(s,href)
        s.at('#confirmPreview').wait_for(timeout=65000)
        no_reader(s)
        h.confirm(s)
        j.play(s)
        s.click('#buildBadge')
        s.click('#publishBuild')
        s.at('#anonymousPublish').wait_for()
        assert s.at('#anonymousPublish').is_disabled() and not s.at('#publishRights').is_checked()
        h.log('PASS first guest previewed and opened certification before competing publication')
    rival=geo.mobile.profile(s.ctx.browser,False,True)
    try:
        rival.main('/?qa=owner')
        j.open_build(rival)
        rival.file('#uploadBuild',raw)
        rival.at('#confirmPreview').wait_for()
        assert len(j.values(rival))==1
        h.confirm(rival)
        j.play(rival)
        rival.click('#buildBadge')
        rival.click('#publishBuild')
        assert rival.at('#anonymousPublish').is_disabled() and not rival.at('#publishRights').is_checked()
        rival.at('#publishRights').check()
        rival.click('#anonymousPublish')
        rival.at('#getUpdateKit').wait_for(timeout=90000)
        assert rival.e("location.search.startsWith('?build=')")
        assert rival.writes.count('/api/creator/publish')==1 and not rival.steps and not rival.bad
        h.log('PASS independent guest published first without claiming, replacing or accessing private drafts')
    finally:rival.close()
    if after_play:
        # Rights review may be open for minutes. The server must decide
        # on current coverage, even when both previews were already ready.
        s.p.bring_to_front()
        s.at('#publishRights').check()
        with s.p.expect_response(lambda r:r.url.endswith('/api/creator/publish'),timeout=65000) as response:
            s.click('#anonymousPublish')
        assert response.value.status==409
        h.log('PASS the later publication was refused by the server, no overwrite')
        def protected():
            s.at('#buildPanel[open]').get_by_text('This spot is built',exact=True).wait_for(timeout=18000)
            assert not s.at('#anonymousPublish,#publishRights,#publishBuild,#getUpdateKit,#buildPanel textarea').count()
            assert s.at('#buildCommands .br-primary').inner_text()=='Back to preview'
            assert j.download(s,s.p.get_by_role('button',name='Download original file'))==raw
            assert 'rebase' not in s.at('#buildBody').inner_text().lower()
        s.shot('late-response',False)
        protected()
        s.click('#buildCommands .br-primary')
        assert 'Review file' in s.at('#buildBadge').get_attribute('aria-label')
        s.click('#buildBadge')
        protected()
        s.shot('late-reopen',False)
        h.log('PASS a second review keeps the file and cannot retry over a public place')
    s.new_tab()
    s.p.set_viewport_size(dict(width=390,height=594))
    open_result(s,href)
    for i in [1,2]:
        if i==2:
            s.new_tab()
            s.p.set_viewport_size(dict(width=390,height=594))
            open_result(s,href)
        s.at('#buildPanel[open]').get_by_text('This spot is built',exact=True).wait_for(timeout=65000)
        assert not s.at('#confirmPreview,#reviewSaved,#publishBuild,#buildPanel textarea').count()
        assert s.at('#buildCommands .br-primary').inner_text()=='Pick another place'
        if not after_play:assert 'already contains' in s.at('#buildBody').inner_text()
        assert not s.at('.ai-progress').count()
        assert j.download(s,s.p.get_by_role('button',name='Download original file'))==raw
        rows=j.values(s)
        assert len(rows)==2
        assert not any(r['ready'] for r in rows)
        assert next(r for r in rows if r['kit'])['returnStage']=='saved'
        assert next(r for r in rows if not r['kit'])['status']=='blocked'
        no_reader(s)
        if i==1:s.shot('late-return' if after_play else 'occupied-return',False)
        s.click('#buildCommands .br-primary')
        s.at('#creatorMap[open][data-mode=build] #uploadBuild').wait_for()
        assert not s.e("location.hash.startsWith('#br-')")
        assert not s.at('#kitButton,#buildPanel[open],#confirmPreview,#continueBuild').count()
        h.log('PASS protected map, backup exact, no polling loop or blocked preview, recovery opens Build',i)
    if after_play:
        assert s.writes.count('/api/creator/publish')==1 and not s.bad and not s.steps and not s.unsafe
        assert not any(p.startswith(('/api/build-checks','/api/journey','/api/trace','/api/replay','/api/creator/reserve')) for p in s.writes)
    else:geo.mobile.excluded(s)

def manualrace(s,path):
    # A backup can arrive before a direct return. A slow or lost
    # revocation must neither block the preview nor lose the cleanup job.
    s.main('/?create=area#at='+geo.road_pin)
    geo.ready(s)
    data=j.download(s,'#kitButton')
    d.unzip(data,path)
    s.click('#confirmZIP')
    subprocess.run(['node','start.mjs','finish'],cwd=path,capture_output=True,check=True)
    raw=(path/'place.br.json').read_bytes()
    s.e('''()=>{
      const real=window.fetch
      window.tries={revoke:0,take:0,collected:0}
      window.fetch=async (url,init)=>{
        if(url==='/api/creator/delivery'){
          const {action}=JSON.parse(init.body)
          if(action in window.tries && !window.tries[action]++ && action==='revoke'){
            await new Promise(resolve=>window.dropRequest=resolve)
            throw Error('offline')
          }
        }
        return real(url,init)
      }
    }''')
    s.file('#uploadFinished',raw)
    s.at('#confirmPreview').wait_for(timeout=39000)
    s.p.wait_for_function("()=>typeof window.dropRequest==='function'",timeout=5000)
    assert s.at('.build-steps .complete').count()==2
    assert len(j.values(s))==2 and s.e('window.tries.revoke')==1
    s.e('()=>window.dropRequest()')
    s.p.wait_for_function('()=>window.tries.revoke>=2',polling=250,timeout=96000)
    no_reader(s)
    assert s.e('window.tries')==dict(take=0,revoke=2,collected=0)
    assert s.at('#confirmPreview').is_visible() and len(j.values(s))==2
    assert not any('/publish' in k or '/reserve' in k for k in s.writes)
    h.log('PASS matching manual backup committed before acknowledgement, one retry, no extra draft or publish')

def interrupted(s,path):
    s.main('/?create=area#at='+geo.road_pin)
    geo.ready(s)
    data=j.download(s,'#kitButton')
    d.unzip(data,path)
    s.click('#confirmZIP')
    # Simulate one transient outage before local storage and one lost
    # acknowledgement afterwards. The server and reader are real.
    s.e("""()=>{
      const real=window.fetch
      window.tries={take:0,collected:0}
      window.fetch=async (url,init)=>{
        if(url==='/api/creator/delivery'){
          const {action}=JSON.parse(init.body)
          if(action in window.tries && !window.tries[action]++)throw Error('offline')
        }
        return real(url,init)
      }
    }""")
    subprocess.run(['node','start.mjs','finish'],cwd=path,capture_output=True,check=True)
    receipt_link(path)
    d.receive(s,'#sheetContent :text("Return not confirmed")')
    assert not s.at('#confirmPreview').count() and len(j.values(s))==1
    assert 'Collecting your build' in s.at('.ai-progress').inner_text()
    assert not s.at('.ai-tiles,#checkReturn').count()
    assert s.at('#uploadFinished').is_visible() and s.at('#backWhileBuilding').is_visible()
    s.shot('recovery',False)
    s.e("()=>{for(let i=0;i<6;i++)dispatchEvent(new Event('online'))}")
    s.at('#confirmPreview').wait_for(timeout=95000)
    assert s.e('window.tries.take')==2
    assert len(j.values(s))==2
    h.log('Local commit after lost reply',s.e('window.tries'),s.e('document.visibilityState'))
    s.p.wait_for_function('()=>window.tries.collected>=2',polling=250,timeout=96000)
    no_reader(s)
    assert s.e('window.tries.take')==2
    assert len(j.values(s))==2
    assert not s.at('#checkReturn').count()
    assert not any('/publish' in k or '/reserve' in k for k in s.writes)
    h.log('PASS interrupted take never presents a ready draft, retry and acknowledgement save exactly one copy')

def twins(s,path):
    # Two real tabs selected the same spot before either one downloaded.
    # An area match or newest timestamp alone would open the wrong receipt.
    import copy,hashlib
    other=copy.copy(s)
    other.p=None
    other.new_tab()
    other.p.set_viewport_size(dict(width=390,height=594))
    for page in [s,other]:
        page.p.bring_to_front()
        page.main('/?qa=owner&returnTest=1&create=area#at='+geo.road_pin)
        geo.ready(page)
    cases=[]
    for n,page in enumerate([s,other]):
        page.p.bring_to_front()
        data=j.download(page,'#kitButton')
        page.click('#confirmZIP')
        part=path/str(n)
        part.mkdir()
        site=d.unzip(data,part)
        changed=json.loads((part/'work.json').read_text())
        changed['credit']='© OpenStreetMap contributors (ODbL 1.0) · Local browser check '+str(n+1)
        (part/'work.json').write_text(json.dumps(changed,ensure_ascii=False))
        subprocess.run(['node','start.mjs','finish'],cwd=part,capture_output=True,check=True)
        raw=(part/'place.br.json').read_bytes()
        manifest=json.loads((part/'manifest.json').read_text())
        nav=manifest['delivery']['navigation']
        assert page.p.url.endswith('#br-kit-'+nav)
        cases.append((data,part,site,raw,nav))
        page.p.close()
    assert cases[0][2]['selection']==cases[1][2]['selection']
    assert cases[0][3]!=cases[1][3] and cases[0][4]!=cases[1][4]
    # Issue dates, receipt order and the order they're opened disagree.
    second=receipt_link(cases[1][1])
    first=receipt_link(cases[0][1])
    assert second!=first
    s.new_tab()
    s.p.set_viewport_size(dict(width=390,height=594))
    open_result(s,first)
    s.at('#confirmPreview').wait_for(timeout=90000)
    for n,href in [(0,first),(1,second),(0,first)]:
        data,part,site,raw,nav=cases[n]
        if href!=s.p.url:
            handle=s.at('#confirmPreview').element_handle()
            s.e('u=>location.hash=new URL(u).hash',href)
            handle.wait_for_element_state('hidden')
            s.at('#confirmPreview').wait_for(timeout=85000)
        assert s.p.url==href and s.at('.build-steps .complete').count()==2
        d.inspect(s)
        assert j.download(s,'#infoRedownload')==data
        s.click('#infoClose')
        actual=s.e("""async nav=>new Promise((resolve,reject)=>{
          const req=indexedDB.open('base-reality.creator',1)
          req.onsuccess=()=>{
            const db=req.result,r=db.transaction('builds').objectStore('builds').getAll()
            r.onsuccess=async()=>{
              const rows=r.result.filter(row=>row.package&&row.direct&&row.navigation===nav)
              db.close()
              if(rows.length!==1)return resolve('')
              const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(rows[0].raw))
              resolve([...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join(''))
            }
          }
        })""",nav)
        assert actual==hashlib.sha256(raw).hexdigest()
    assert len(j.values(s))==4
    geo.mobile.excluded(s)
    h.log('PASS competing tabs on one area, two distinct ZIPs and exact private receipts in reverse order')

def v67(s,path):
    # A V67 browser issues and saves the real kit, then closes. Upgrade
    # only the game server. The exact old Python sender must still work.
    import hashlib
    s.main('/?qa=owner&returnTest=1&create=area#at='+geo.road_pin)
    s.at('#allowReturn').wait_for(timeout=72000)
    assert not s.at('#allowReturn').is_checked()
    s.click('#allowReturn')
    data=j.download(s,'#kitButton')
    s.at('.return-panel').wait_for(state='attached')
    assert data==j.download(s,'#downloadAgain')
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        assert not z.testzip() and 'deliver.py' in z.namelist() and 'return.key' not in z.namelist()
        z.extractall(path)
    subprocess.run(['node','start.mjs','finish'],cwd=path,capture_output=True,check=True)
    raw=(path/'place.br.json').read_bytes()
    d.sender(path,'started')
    before=j.values(s)
    assert len(before)==1 and before[0]['kit']
    s.p.close()
    process=h.worker.proc
    process.stdin.write('switch-to-candidate\n')
    process.stdin.flush()
    assert process.stdout.readline().strip()=='upgraded'
    d.sender(path,'checking')
    # A lost acknowledgement and exact retry must not store twice.
    for _ in range(2):assert 'Private file accepted' in d.sender(path,'deliver')
    s.new_tab()
    s.main('/?qa=owner&returnTest=1')
    # The checked return uses the new one-tap shortcut. Inspect the same
    # file from Your drafts first so we can also test ZIP recovery.
    s.at('#buildMode[data-state=ready]').wait_for(timeout=92000)
    s.click('#globe')
    s.click('#findAddress')
    s.click('#buildList')
    s.click(s.at('#sheetContent .draft-row .br-item').first)
    s.at('#confirmPreview').wait_for(timeout=71000)
    assert s.at('.build-steps .complete').count()==2
    assert len(j.values(s))==2
    d.inspect(s)
    assert j.download(s,'#infoRedownload')==data
    s.click('#infoClose')
    assert s.e("""async()=>new Promise((resolve,reject)=>{
      const req=indexedDB.open('base-reality.creator',1)
      req.onsuccess=()=>{
        const db=req.result,tx=db.transaction('builds'),r=tx.objectStore('builds').getAll()
        r.onsuccess=async()=>{
          const d=r.result.find(row=>!!row.package&&!!row.direct)
          db.close()
          if(!d)return resolve('')
          const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(d.raw))
          resolve([...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join(''))
        }
      }
    })""")==hashlib.sha256(raw).hexdigest()
    saved=next(r for r in j.values(s) if not r['kit'])
    s.click('#closeSheet')
    s.click('#creatorBack')
    s.at('#creatorMap').wait_for(state='hidden')
    s.at('#buildMode[data-state=ready]').wait_for()
    s.click('#buildMode')
    j.play(s)
    assert '?draft='+saved['id'] in s.p.url and not s.at('dialog[open]').count()
    geo.mobile.excluded(s)
    h.log('PASS real V67 ZIP and sender, candidate receipt and retry, closed browser, exact ZIP and package restored')

if __name__=='__main__':
    failures=[]
    with h.sync_playwright() as pw,tempfile.TemporaryDirectory() as td:
        h.pw=pw
        if '--canonical' in sys.argv:
            assert '--expanded' in sys.argv or '--activity' in sys.argv or '--hud' in sys.argv or '--contexts' in sys.argv
            os.environ['BR_TEST_CANONICAL']='1'
            d.host='https://playbasereality.com'
        # The ordinary owner-private site has no production return setting.
        os.environ['BR_TEST_RETURN']='off' if '--expanded' in sys.argv and '--canonical' not in sys.argv else 'on'
        if '--v67' in sys.argv:
            base=Path(sys.argv[sys.argv.index('--v67')+1]).resolve()/'dist/server/index.js'
            assert base.is_file() and base!=Path('dist/server/index.js').resolve()
            os.environ['BR_TEST_V67']=str(base)
        h.origin=d.host
        h.worker=h.Worker()
        b=geo.launch()
        probe='--contexts' in sys.argv
        if probe:h.app=h.instrument(geo.mobile.probe)
        s=geo.mobile.profile(b,True,not probe)
        try:
            task=next((fn for fn in (activity,hud,contexts,expanded,outside,filelink,lapsed,occupied,publishrace,manualrace,interrupted,reports,muted,v67,twins,slow) if '--'+fn.__name__ in sys.argv),ordinary)
            task(s,Path(td))
        except Exception:
            if not s.p.is_closed():
                try:h.log('Local state',[(r.get('kit'),r.get('returnStage'),r.get('status')) for r in j.values(s)])
                except Exception:pass
                s.shot('wizard-failed',False)
                h.log('failure',s.bad[:2],s.at('#sheetContent').inner_text(timeout=1200)[:200] if s.at('#sheetContent').is_visible() else 'closed')
            raise
        finally:
            s.close()
            b.close()
            h.worker.close()
    assert not failures,failures
    h.log('PASS active controls visible across all tested sizes')
