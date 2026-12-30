"""No-network release comparison via existing Chromium harness.
Use --baseline PATH_TO_V59_DIST after building a private candidate.
The same local Worker fixtures serve every run. No physical-phone claim.
"""
import argparse, gzip, hashlib, importlib, json, math, os, shutil, statistics, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
entry=importlib.import_module('entry-test')
h=entry.h
origin=h.origin

def weight(folder):
 out={}
 for path in ['index.html','style.css','game.js']:
  data=(folder/path).read_bytes()
  out[path]={'sha256':hashlib.sha256(data).hexdigest(),'bytes':len(data),'gzip':len(gzip.compress(data,6,mtime=0))}
 return out

def measure(browser,label,root,n):
 s=h.Session(browser,True,True)
 page=s.p
 worker=h.worker
 prior=len(worker.posts)
 errors=len(worker.failures)
 # Identical local file transport for all releases. Keep each release's
 # own HTML, CSS and game. Routes never reach the real domain or network.
 for path,name,mime in [('/','index.html','text/html'),('/game.js','game.js','application/javascript'),('/style.css','style.css','text/css')]:
  page.route(origin+path,lambda r,request,f=root/name,t=mime:r.fulfill(path=f,content_type=t))
 page.add_init_script("""(()=>{
   const m=new MutationObserver(()=>{
     if(!document.getElementById('loadingScreen')?.hidden)return
     window.readyMs=performance.now();m.disconnect()
   })
   m.observe(document,{subtree:true,attributes:true,attributeFilter:['hidden']})
 })()""")
 try:
  s.main('/')
  if label=='allow':
   s.click('#traceYes')
   entry.wait(s,lambda:'Sharing this tab' in (s.at('#traceNotice').text_content() or ''))
  elif s.at('#traceNo').is_visible():s.click('#traceNo')
  c=s.ctx.new_cdp_session(page)
  c.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=110,y=663,id=1)]))
  c.send('Input.dispatchTouchEvent',dict(type='touchMove',touchPoints=[dict(x=110,y=575,id=1)]))
  raw=page.evaluate("""async n=>{
    const samples=[]
    // The stepper gates the app's own scheduled animation callback.
    // Release it in each rAF including actual scene drawing and compositing.
    for(let i=0;i<4;i++)await stepGame()
    for(let i=0;i<n;i++){
      const t=performance.now()
      await stepGame()
      samples.push(performance.now()-t)
    }
    const view=document.getElementById('view')
    return {readyMs,extent:[view.width,view.height],samples}
  }""",n)
  c.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
  page.evaluate("dispatchEvent(new PageTransitionEvent('pagehide'))")
  page.wait_for_timeout(500)
  posts=worker.posts[prior:]
  if label=='allow':
   assert any(op=='part' for op,_ in posts)
   assert not [code for code,_ in worker.failures[errors:] if code!=409]
  else:assert not posts
  intervals=raw['samples']
  record=dict(label=label,readyMs=round(raw['readyMs']),extent=raw['extent'],frames=n,
   medianMs=round(statistics.median(intervals),2),p95Ms=round(sorted(intervals)[math.ceil(n*.95)-1],2),
   meanFps=round(1000*n/sum(intervals),3),replayBodyBytes=sum(n for _,n in posts))
  h.log('full WebGL run',record)
  return {**record,'intervals':intervals}
 finally:s.close()

if __name__=='__main__':
 parser=argparse.ArgumentParser()
 parser.add_argument('--baseline',type=Path,required=True)
 parser.add_argument('--rounds',type=int,default=2)
 parser.add_argument('--frames',type=int,default=18)
 args=parser.parse_args()
 current=Path('dist')
 assert (args.baseline/'game.js').is_file() and 'data-creator-preview' in (current/'index.html').read_text()
 folder=Path(os.environ.get('TEST_DIR') or tempfile.mkdtemp(prefix='br-benchmark-'))
 folder.mkdir(parents=True,exist_ok=True)
 results={'baseline':weight(args.baseline),'candidate':weight(current),'runs':[]}
 h.worker=entry.Harness()
 try:
  with sync_playwright() as pw:
   h.pw=pw
   for i in range(args.rounds):
    labels=['allow','decline','baseline'] if i%2 else ['baseline','decline','allow']
    for label in labels:
     b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-gpu-rasterization','--enable-webgl'])
     run=measure(b,label,args.baseline if label=='baseline' else current,args.frames)
     results['runs'].append(run)
     (folder/'runtime.json').write_text(json.dumps(results,indent=2))
     b.close()
 finally:h.worker.close()
