"""Exercise the actual sheet builders and CSS without a network or GPU.
See geographic-browser.py for the real file, scene and publication path."""
import os,shutil,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[2]
src=base/'src/creator'
shots=os.environ.get('TEST_DIR')
app=(src/'studio.js').read_text()+"""
globalThis.testPreviewMap=()=>{
  const site={game:[[0,0],[1,0],[0,1]],geo:[[13,55.6],[13.000016,55.6],[13,55.599991]],bounds:[-50,-50,50,50]}
  const terrain=c=>{c.fillStyle='#DCEACE';c.fillRect(0,0,2000,2000)}
  previewMap({parts:[{pkg:{},site}],terrain,asset:()=>null,here:[0,0]},'Private area',()=>{},()=>{})
}
globalThis.openCase=async(type,account='guest',long=false)=>{
  closePanel()
  if(el('creatorMap').open)el('creatorMap').close()
  world.signed=account==='credited'
  world.profile=world.signed?{handle:'test'}:null
  const p={name:long?'Regementsgatan · Malmö · Museum and waterfront entrance':'Regementsgatan · Malmö',
    detail:'approximate',rev:1,kind:'area',selection:{kind:'area'},own:true,by:world.signed?'@test':'',
    builder:world.signed?'test':null,credit:'© OpenStreetMap contributors (ODbL 1.0). '+('Approximate building heights and colours from the licensed references. ').repeat(8)}
  const d={package:p,name:p.name,area:9510,raw:'{}',status:long?'standalone':'matched',loginIncomplete:long,
    stats:{walkable:6500,actions:3,joins:2,triangles:6000,bytes:10240},repairs:[],id:'isolated',build:'temporary'}
  if(type==='spawn'){
    // Reproduce Play after leaving Preview. Use the exposed map height
    // and bottom inset that chart.layout supplies to the CSS controls.
    const map=el('creatorMap'),sheet=el('mapSheet'),box=el('atlasShell')
    map.showModal()
    Object.assign(model,{stage:'browse',building:false,spawn:true})
    render()
    const inset=sheet.offsetWidth>box.clientWidth*.85?sheet.offsetHeight:0
    map.style.setProperty('--sheet',inset+'px')
    if(box.clientHeight-inset<208)map.dataset.shortMap='1'
    else delete map.dataset.shortMap
    return
  }
  if(type==='confirm'||type==='sheet'){
    el('creatorMap').showModal()
    Object.assign(model,{stage:'confirm',building:true,spawn:false,resumeRow:d,local:{rows:[{kit:true,build:d.build}],choices:[]}})
    render()
    if(type==='confirm')return
  }
  if(type==='review')return review(d)
  if(type==='success')return publishedInfo(p,true)
  await publicationOptions(d)
}
"""
script=subprocess.check_output([base/'node_modules/.bin/esbuild','--bundle','--log-level=error','--minify','--loader:.gz=binary','--loader:.md=text','--loader:.svg=dataurl','--loader:.webp=dataurl','--loader:.zip=binary'],input=app.encode(),cwd=src)
html=(base/'web/index.html').read_text()
def serve(route):
    path=route.request.url.split('/')[-1]
    if path=='game.js':return route.fulfill(body=script,content_type='text/javascript')
    if path=='style.css':return route.fulfill(path=base/'web/style.css')
    if not path:return route.fulfill(body=html,content_type='text/html')
    return route.abort()
def viewport(page,w,h,pan=0):
    page.set_viewport_size(dict(width=w,height=h+pan*3))
    page.evaluate("""([w,h,pan])=>{
      const root=document.documentElement
      for(const [k,v] of Object.entries({w,h,x:0,y:pan,r:0,b:2*pan}))root.style.setProperty('--visible-'+k,v+'px')
      root.dataset.hud=h<375?'compact':h<=535?'short':'full'
    }""",[w,h,pan])
def inspect(page,kind,w,h,pan=0,expanded=False):
    page.evaluate('() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(0))))')
    ids='#confirmPreview,#chooseAnother,#closeSheet' if kind=='confirm' else '#closeBuildPanel,#buildCommands button,#buildCommands a,#publishRights'
    errors=page.evaluate("""([ids,w,h,pan])=>Array.from(document.querySelectorAll(ids)).map(a=>{
        const {x,y,width,height}=a.getBoundingClientRect()
        const top=document.elementFromPoint(x+width/2,y+height/2)
        return x<-.1||y<pan-.1||x+width>w+.1||y+height>pan+h+.1||!a.contains(top)?
          [a.id||a.textContent,x,y,width,height,top?.id||top?.tagName]:null
      }).filter(Boolean)""",[ids,w,h,pan])
    assert not errors,(kind,w,h,pan,expanded,errors)
    if kind=='confirm':
        assert page.locator('#sheetContent .build-steps li').count()==3
        assert page.locator('#confirmPreview').is_visible()
    elif kind=='success':
        assert page.locator('#getUpdateKit').is_visible()
    elif kind in ('rights','sheet'):
        box=page.locator('#publishRights')
        button=page.locator('#anonymousPublish')
        assert box.is_visible() and not box.is_checked() and button.is_disabled()
        box.tap()
        assert box.is_checked() and button.is_enabled()
        box.tap()
        assert not box.is_checked() and button.is_disabled()
    if shots and not expanded and (w,h) in [(390,594),(360,464),(800,330),(412,840),(360,264)]:
        page.screenshot(path=str(Path(shots)/f'{kind}-{w}x{h}.png'))
with sync_playwright() as pw:
    chrome=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or shutil.which('chromium'),args=['--no-sandbox'])
    ctx=chrome.new_context(has_touch=True,is_mobile=True,device_scale_factor=1,reduced_motion='reduce',
        user_agent='Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36 TwitterAndroid')
    ctx.route('**/*',serve)
    page=ctx.new_page()
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto('https://isolated.invalid/')
    assert not errors,errors
    viewport(page,390,594)
    # The first ResizeObserver pass used to erase the painted canvas for
    # one frame. Check before any pan, zoom or network response can hide it.
    opacity=page.evaluate("""async()=>{
      const c=document.querySelector('#previewPlan')
      const a=[],read=()=>c.getContext('2d').getImageData(20,20,1,1).data[3]
      const cycle=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      for(let i=0;i<5;i++){
        testPreviewMap()
        for(let j=0;j<4;j++) {await cycle();a.push(read())}
        document.querySelector('#stayPreview').click()
        await cycle();await cycle()
      }
      return a
    }""")
    assert not errors and opacity==[255]*20,(opacity,errors)
    print('PASS preview map painted on first frame and across initial resize, five opens')
    for w,h,pan in [(390,594,0),(360,464,0),(412,840,0),(800,330,0),(568,284,0),(360,264,83),(320,379,0),(1280,720,0)]:
        viewport(page,w,h,pan)
        for kind in ['confirm','review','rights','success','sheet']:
            page.evaluate("k=>openCase(k)",kind)
            inspect(page,kind,w,h,pan)
            if kind!='confirm':
                page.evaluate("k=>openCase(k,'credited',true)",kind)
                page.evaluate("()=>document.querySelectorAll('#buildBody details').forEach(el=>el.open=true)")
                inspect(page,kind,w,h,pan,True)
            assert not errors,errors
        page.evaluate("()=>openCase('spawn')")
        covered=page.evaluate("""()=>Array.from(document.querySelectorAll('#atlasControls button')).filter(b=>{
            const {left,top,width,height}=b.getBoundingClientRect()
            return !width||!height||!b.contains(document.elementFromPoint(left+width/2,top+height/2))
        }).map(b=>b.id)""")
        assert not covered,(w,h,pan,covered)
        page.evaluate('''()=>{
            const m=document.querySelector('#creatorMap')
            m.close();m.style.removeProperty('--sheet');delete m.dataset.shortMap
        }''')
        print('PASS controls',w,h,'inset',pan,flush=True)
    viewport(page,390,594)
    page.evaluate("()=>openCase('rights')")
    viewport(page,360,264,84)
    inspect(page,'rights',360,264,84,True)
    viewport(page,800,330)
    inspect(page,'rights',800,330,0,True)
    assert not errors,errors
    page.evaluate("""()=>{
      document.querySelectorAll('dialog[open]').forEach(a=>a.close())
      const show=(id,text)=>{const a=document.getElementById(id);a.hidden=false;if(text)a.textContent=text;return a}
      const span=show('buildBadge').querySelector('span')
      span.textContent='Review & publish'
      span.dataset.preview='Roskildevägen'
      span.dataset.locality='Malmö · Roskildevägen'
      document.getElementById('buildMode').hidden=true
      const place=show('place');place.dataset.wild='yes';place.classList.add('arrive')
      show('street','Unbuilt area')
      show('city','Help build it')
      const toast=show('streetCrossing','Entering an unbuilt area')
      toast.style.animation='none'
      toast.dataset.enter='yes'
    }""")
    for w,h in [(390,594),(360,464),(412,840),(780,424),(800,330),(568,284),(320,379),(1280,720),(375,535),(844,600),(660,540)]:
        viewport(page,w,h)
        rects=page.evaluate("""()=>['stats','buildBadge','place','streetCrossing','lookStick'].map(id=>{
          const {x,y,right,bottom}=document.getElementById(id).getBoundingClientRect()
          return [x,y,right,bottom].map(Math.round)
        })""")
        for i,(l,t,r,b) in enumerate(rects):
            assert l>=0 and t>=0 and r<=w and b<=h,(i,w,h,rects)
            for x,y,a,z in rects[i+1:]:
                assert min(r,a)<=max(x,l) or min(b,z)<=max(t,y),(i,w,h,rects)
    print('PASS 11 preview HUD layouts, arrival outside and review badge clear of joystick')
    chrome.close()
    print('PASS certification remained opt-in across keyboard and rotation')
