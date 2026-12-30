"""Exercise the real player module and CSS in offline Chromium.
The stage is a test double for checking frame/alpha dispatch. This script
does not exercise WebGL, the server, owner authentication or live data.
"""
import os
import shutil
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[2]
HTML="""<!doctype html><meta name="viewport" content="width=device-width">
<link rel="stylesheet" href="/web/admin.css"><link rel="stylesheet" href="/web/admin-player.css">
<main id="dash"><section id="insights"><details open><summary>Replay fixture</summary>
<section id="host"></section></details></section></main>"""
STAGE="""<!doctype html><meta name="br-replay-release" content="123456abcdef"><script>
window.brReplayStage={rendered:true,show(a,b,k){
  window.sent=[a[8],b?.[8],k]
  this.interpolated=k>0
  return this.rendered?'Test stage':'Loading city'
}}
</script>"""
SETUP="""async()=>{
  const {mountPlayer}=await import('/src/replay/player.js')
  const {packFrame,encodeEvent}=await import('/src/replay/wire.js')
  const {sceneSize}=await import('/src/replay/scene-wire.js')
  const pose=x=>{
    const s=Array(sceneSize).fill(0)
    s[0]=1;s[2]=1;s[4]=511;s[5]=95;s[7]=42;s[8]=x;s[14]=1000
    s[18]=700;s[19]=1000;s[20]=463;s[21]=4
    return s
  }
  let n=0
  function packet(part,times,samples,lost=0){
    let prev
    const frames=times.map(([t,x])=>{
      const a=x==null?[1,2,6]:pose(x),row=packFrame(t,a,prev,times[0][0])
      prev=a
      return row
    })
    const events=samples.map(([t,kind,fields])=>{
      const row=encodeEvent(++n,t,kind,fields)
      if(!row)throw Error('Invalid fixture '+kind)
      return row
    })
    const stamps=[...frames.map(f=>f[0]),...events.map(e=>e[1])]
    return {part,v:1,start:Math.min(...stamps),end:Math.max(...stamps),frames,events,lost}
  }
  const screen=(t,screen,zoom=0,scale='none')=>[t,'screen',{screen,zoom,scale}]
  const l={side:'left',mode:'drive',input:'touch',count:1,dual:0,x:220,y:800}
  const r={...l,side:'right',count:2,dual:1,x:805}
  const p={id:1,role:'map',x:640,y:530}
  const f={step:'file.zip',flow:'import',scope:'centre',file:'zip',size:'to1m',version:'unknown'}
  const one=packet(1,Array.from({length:7},(_,i)=>[1200+100*i,1000+10*i]),[
    [1200,'opt_in'],[1200,'view',{ratio:463}],screen(1200,'game'),
    [1210,'press',l],[1240,'drag',{...l,y:710}],[1250,'press',r],[1260,'dual',{mode:'drive'}],
    [1290,'sticks',{...r,turn:21,power:77}],[1450,'crash',{kind:'wall',speed:42}],
    [1490,'surface',{surface:'wall',source:'car',broken:1}],
    [1500,'release',{...l,count:2,dual:1,ms:290}],[1550,'release',{...r,count:1,dual:0,ms:300}],
    [1650,'feature',{feature:'interact',stage:'failure',reason:'blocked'}],
    screen(1900,'map',9,'centre'),[1950,'point',{...p,phase:'down'}]])
  const two=packet(2,[[2850,null],[3500,1200],[3600,null],[3650,1220]],[
    [2100,'point',{...p,phase:'up'}],[2200,'kit',{scale:'centre'}],
    screen(2300,'build',12,'centre'),[2450,'check',f],
    [2640,'check',{...f,file:'br_json',step:'package.combined',version:'city1'}],
    screen(2750,'preview'),[2900,'check',{...f,file:'br_json',step:'preview.first_chunk',version:'city1'}],
    screen(3100,'account'),[3200,'hidden'],[3400,'resume'],screen(3400,'game')])
  const three=packet(3,[[5700,1310],[5900,1350]],[[6100,'leave']])
  const session={v:1,release:'123456abcdef',part:3,lost:0}
  window.mount=(overrides={})=>{
    window.replay?.destroy()
    window.replay=mountPlayer(document.querySelector('#host'),{
      session,currentRelease:session.release,chunks:[one,two,three],...overrides})
  }
  window.data={one,two,three,session,packet}
  window.mount()
}"""

def verify(browser,width,height,requests):
    page=browser.new_page(viewport={'width':width,'height':height},is_mobile=width<700,has_touch=width<700)
    errors=[]
    release='123456abcdef'
    page.on('pageerror',lambda e:errors.append(str(e)))
    def route(req):
        url=urlparse(req.request.url)
        assert url.hostname=='replay.invalid'
        path=url.path
        requests.append(path)
        if path=='/':return req.fulfill(content_type='text/html',body=HTML)
        if path=='/admin-stage':return req.fulfill(content_type='text/html',body=STAGE.replace('123456abcdef',release))
        allowed={'/web/admin.css','/web/admin-player.css','/src/play-events.js','/src/creator/check-codes.js'}
        assert path in allowed or path.startswith('/src/replay/')
        req.fulfill(content_type='text/css' if path.endswith('css') else 'text/javascript',body=(ROOT/path[1:]).read_text())
    page.route('**/*',route)
    page.goto('https://replay.invalid/')
    page.evaluate(SETUP)
    page.set_default_timeout(4000)
    q=page.evaluate
    el=lambda name:page.locator('.rp-'+name)
    text=lambda name:el(name).inner_text()
    seek=lambda t:q('t=>replay.seek(t)',t)
    sent="document.querySelector('.rp-stage').contentWindow.sent"
    page.wait_for_function("document.querySelector('.rp-status')?.textContent==='Recorded pose'")
    assert q(sent)==[1000,1010,0] and text('play')=='Play'
    assert el('seek').input_value()=='1200'
    seek(1250)
    assert q(sent)==[1000,1010,.5] and text('status')=='Interpolated'
    assert 'Left' in text('touch') and 'Right' in text('touch')
    box=el('surface').bounding_box()
    assert abs(box['width']/box['height']-.463)<.01 and box['height']>150
    seek(1290)
    assert 'Power 77%' in text('touch')
    assert q("document.documentElement.scrollWidth===innerWidth")
    assert q("""()=>{const marks=[...document.querySelectorAll('.rp-marker')].map(m=>m.getBoundingClientRect())
        return marks.every((m,i)=>!i||marks[i-1].right<=m.left)}""")
    if os.getenv('TEST_DIR'):
        out=Path(os.environ['TEST_DIR'])
        out.mkdir(parents=True,exist_ok=True)
        el('player').screenshot(path=out/f'player-{width}.png')
    el('filter').select_option('flags')
    page.locator('.rp-marker[data-kind="crash"]').click()
    assert el('seek').input_value()=='1450' and 'wall' in text('events')
    assert 'Wall · broken' in text('events')
    page.locator('.rp-event[data-kind="check"]').click()
    assert 'ZIP selected' in text('events') and text('screen')=='Builder'
    assert 'Zoom 12' in text('placeholder') and el('stage').is_hidden()
    el('filter').select_option('builder')
    assert 'First chunk playable' in text('events')
    seek(1950)
    assert 'Map 1' in text('touch') and text('screen')=='World map'
    seek(2850)
    assert text('screen')=='Private preview' and el('stage').is_hidden() and el('pointers').is_hidden()
    seek(3250)
    assert text('screen')=='Page hidden' and el('stage').is_hidden()
    seek(3600)
    assert 'unsupported scene' in text('placeholder') and el('stage').is_hidden()
    seek(4350)
    assert q(sent)==[1220,None,0]
    seek(5000)
    assert 'Gap' in text('status') and el('stage').is_hidden()
    seek(1250)
    assert q(sent)==[1000,1010,.5] and 'Left' in text('touch')
    for rendered in [False,True]:
        q("""value=>{const w=document.querySelector('.rp-stage').contentWindow
           w.brReplayStage.rendered=value
           w.dispatchEvent(new w.Event('brReplayReady'))}""",rendered)
        assert el('stage').is_visible()==rendered and el('plan').is_visible()!=rendered
    el('seek').press('ArrowRight')
    assert el('seek').input_value()=='1350'
    el('speed').select_option('2')
    el('play').click()
    page.wait_for_function("Number(document.querySelector('.rp-seek').value)>1450")
    assert text('play')=='Pause'
    q("document.querySelector('details').open=false")
    page.wait_for_function("document.querySelector('.rp-play').textContent==='Play'")
    q("document.querySelector('details').open=true")
    q("mount({currentRelease:'previous'})")
    assert 'Different game release' in text('note') and not el('stage').count() and el('plan').is_visible()
    q("""mount({currentRelease:'previous',chunks:[{...data.one,start:1150,
           events:[[1,1150,'opt_in'],...data.one.events.slice(1)]}]})""")
    assert el('seek').get_attribute('min')=='1150' and el('seek').input_value()=='1200'
    q("mount({currentRelease:'previous',chunks:[data.one,{...data.three,lost:3}]})")
    assert '3 reported losses' in text('coverage') and 'Missing packet' in text('events')
    q("mount({session:{v:2}})")
    assert 'Unsupported' in text('warning')
    q("mount({chunks:[{...data.one,events:[[1,1200,'screen','<input>',0,'none']]}]})")
    assert 'invalid' in text('warning') and not page.locator('.rp-player input').count()
    q("mount({chunks:[]})")
    assert 'No replay samples' in text('warning')
    q("mount({chunks:[data.packet(1,[],[[5200,'screen',{screen:'help',zoom:0,scale:'none'}]])]})")
    assert text('screen')=='Help' and el('play').is_disabled()
    q("""mount({chunks:[data.packet(1,[],Array.from({length:128},(_,i)=>
            [5200,'feature',{feature:'help',stage:i===59?'failure':'attempt',reason:'none'}]))]})""")
    page.locator('.rp-more').click()
    page.locator('.rp-more').first.click()
    assert 'failure' in page.locator('.rp-event[aria-current]').inner_text()
    assert requests.count('/admin-stage')==1
    release='a123456789bc'
    q('mount()')
    page.wait_for_function("document.querySelector('.rp-note')?.textContent.includes('Different game release')")
    assert not q(sent) and el('plan').is_visible() and el('stage').is_hidden()
    q('replay.destroy()')
    assert not el('player').count() and requests.count('/admin-stage')==2
    assert not errors,errors
    page.close()
    print(f'PASS owner player {width}×{height}, offline module + stage double')

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
        try:
            for size in [(1200,900),(390,844),(320,610)]:verify(browser,*size,[])
        finally:browser.close()
