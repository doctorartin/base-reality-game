"""Offline renderer simulation. Run after a private preview build from the repository root.
Uses the in-game mobile inputs, stepper, opt-in, recorder, Worker and owner read.
The clock is stepped and intermediate draws are omitted. Never use this for FPS.
A short synthetic recording can be supplied to a matching private build as BR_REPLAY_SAMPLE.
"""
import argparse, importlib, json, math, os, shutil, statistics, tempfile, time
from pathlib import Path
from playwright.sync_api import sync_playwright
entry=importlib.import_module("entry-test")
h=entry.h

probe="""// in scene
const realNow=performance.now.bind(performance)
let t0=0,advanced=0,started=false
const frames=[],timeSteps=[],costs=[],locations=[]
const qa=globalThis.qa={
 init(mode){
   if(mode!=='walk'){
     const url=location.href
     history.replaceState(null,'','/?drive='+mode)
     stageDrive()
     history.replaceState(null,'',url)
   }
   G.dt(50,4)
   t0=Math.round(realNow())
   Object.defineProperty(performance,'now',{configurable:true,value:()=>t0+advanced})
   Object.defineProperty(Event.prototype,'timeStamp',{configurable:true,get:()=>t0+advanced})
   return [G.status(),readReplayScene().slice(0,22)]
 },
 start(){
   if(!track.capture)throw Error('No game observer')
   if(started)throw Error('Repeated observer')
   const hook=track.capture
   track.capture=(t,read)=>{
     const start=realNow()
     let sample
     hook(t,()=>{camera.updateMatrixWorld();return sample=read()})
     const elapsed=realNow()-start
     if(sample){
       frames.push([t0+advanced,sample])
       costs.push(elapsed)
     }
   }
   started=true
 },
 step(n){
   for(let i=0;i<n;i++){
     advanced+=50
     const s=realNow()
     runFrame(last+50)
     timeSteps.push(realNow()-s)
   }
   return [Math.round(vehicle.speed*3.6),vehicle.driving,el('knockout').open]
 },
 finish(){
   dispatchEvent(new PageTransitionEvent('pagehide'))
   return {frames,costs,timeSteps,advanced}
 }
}
"""

def recover(parts):
 for p in parts:
  prev=None
  for t,code,*values in p['frames']:
   if not code:prev=values
   else:
    assert prev is not None
    prev=prev.copy()
    for j in range(0,len(values),2):prev[values[j]]=values[j+1]
   yield [t,prev]

def test(browser,folder,args):
 w=h.worker
 s=h.Session(browser,True,False)
 s.p.add_init_script("let seed=773;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)")
 s.main('/')
 try:
  h.log('QA start',s.e('m=>qa.init(m)',args.mode))
  s.at('#traceYes').wait_for()
  s.click('#traceYes')
  entry.wait(s,lambda:'Sharing this tab' in (s.at('#traceNotice').text_content() or ''))
  s.e('qa.start()')
  active=args.mode!='walk'
  n=args.seconds*10
  warm=0
  if active:
   s.e('qa.step(4)')
   h.log('tap vehicle',s.at('#primaryHint').text_content()[:30])
   s.click('#primaryHint')
   s.p.wait_for_timeout(320)
   status=s.e('qa.step(32)')
   warm=18
   h.log('entered',status)
   assert status[1]
  c=s.ctx.new_cdp_session(s.p)
  def touch(phase,*points):
   c.send('Input.dispatchTouchEvent',dict(type='touch'+phase,touchPoints=[
    dict(x=x,y=y,id=i+1) for i,(x,y) in enumerate(points)]))
  def release():
   touch('End')
  start=time.monotonic()
  # Actual pointer handlers. Repeated changes in both axes create
  # substantially more input data than an idle stick or a straight run.
  phases=0
  for j in range(n-warm):
   period=175 if active else 96
   i=j%period
   if not i:
    phases+=1
    touch('Start',(95,656))
   if i==5:touch('Start',(94,566),(318,655))
   if active:
    y=548 if i<48 or i>=124 else 757
    left=(95+round(9*math.sin(i*.22)),y+round(7*math.sin(i*.32)))
    direction=1 if phases%2 else -1
    turn=0 if i<47 else (.82 if i<84 else -.8 if 123<i<151 else 0)
    right=(318+round(69*direction*turn+4*math.sin(i*.4)),657+round(5*math.cos(i*.18)))
   else:
    left=(95+round(32*math.sin(i*.137)),575+round(14*math.cos(i*.34)))
    right=(318+round(68*math.sin(i*.12)),638+round(18*math.cos(i*.095)))
   if i!=5:touch('Move',left,*([right] if i>=5 else []))
   interaction=s.e('qa.step(2)')
   if i==period-1 or j==n-warm-1:release()
   if interaction[2] and j<n-warm-1:
    if i!=period-1:release()
    s.click('#knockoutRespawn')
    if i!=period-1:
     touch('Start',(95,656))
     if i>=5:touch('Start',(94,566),(318,655))
    h.log('QA respawn from the actual knockout dialog at tick',j)
   if j%60==59:
    s.p.wait_for_timeout(75)
    assert not w.failures,w.failures
  s.p.wait_for_timeout(270)
  original=s.e('qa.finish()')
  entry.wait(s,lambda:any(r[2]=='leave' for c in w.payloads for r in c['events']))
  s.p.wait_for_timeout(350)
  assert not w.failures,w.failures
  report=w.visit('/api/replay?mode=sessions')
  assert len(report['sessions'])==1
  session=report['sessions'][0]
  chunks=[];after=0
  while True:
   page=w.visit('/api/replay?mode=chunks&id='+session['id']+'&after='+str(after))
   chunks.extend(page['chunks']);after=page['after']
   if not after:break
  frames=list(recover(chunks))
  events=[r for part in chunks for r in part['events']]
  kinds={r[2] for r in events}
  assert not s.bad and not session['lost'] and not w.report()['legacy']
  assert frames==original['frames'],(len(frames),len(original['frames']))
  assert {'press','release','drag','dual','leave'}<=kinds and any(e[2]=='press' and e[6]==2 for e in events),kinds
  if active:assert {'drive','sticks'}<=kinds,kinds
  if args.mode=='wall' and args.seconds>=15:assert 'crash' in kinds or 'slide' in kinds,kinds
  if not active:assert 'look' in kinds,kinds
  def stats(v):
   return {'mean':round(statistics.mean(v),4),'p95':round(sorted(v)[math.floor(.95*len(v))],4)}
  out=dict(mode=args.mode,simulatedMs=original['advanced'],rendered=False,release=session['release'],
   frames=len(frames),events=len(events),kinds=sorted(kinds),lost=session['lost'],payload=session['bytes'],
   sentBodyBytes=sum(n for _,n in w.posts),chargedBytes=w.report()['sessions'][0]['reserved']+8192,parts=len(chunks),
   chargedWriteUnits=20+6*len(chunks),peakPartBytes=max(n for _,n in w.posts),
   summedSignals=session['summary']['signals'],captureMs=stats(original['costs']),
   simulationTickMs=stats(original['timeSteps']),medianInterval=statistics.median(b[0]-a[0] for a,b in zip(frames,frames[1:])))
  (folder/'review-0.json').write_text(json.dumps(dict(chunks=chunks,release=out['release']),separators=(',',':')))
  (folder/'stats.json').write_text(json.dumps(out,indent=2))
  (folder/'evidence.json').write_text(json.dumps(session['summary'],indent=2))
  h.log('coverage',len(frames),'of',n,'last',frames[-1][0]-frames[0][0],'events',events[-8:],
   'final game state',s.e('G.status()'),'visible',s.e('[...document.querySelectorAll("dialog[open]")].map(e=>e.id)'))
  assert len(frames)>=n*.94,out
  h.log('PASS identical samples after owner read',out,'wall time',round(time.monotonic()-start,1))
 finally:s.close()
 if args.owner:w.owner(browser,folder,False)

if __name__=='__main__':
 p=argparse.ArgumentParser()
 p.add_argument('--mode',choices=['walk','wall','rear','impact'],default='wall')
 p.add_argument('--seconds',type=int,default=120)
 p.add_argument('--owner',action='store_true')
 args=p.parse_args()
 assert 8<=args.seconds<=120
 folder=Path(os.environ.get('TEST_DIR') or tempfile.mkdtemp(prefix='br-simulation-'))
 folder.mkdir(parents=True,exist_ok=True)
 h.worker=entry.Harness()
 try:
  with sync_playwright() as pw:
   h.pw=pw
   h.app=h.instrument(probe)
   browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-gpu-rasterization'])
   test(browser,folder,args)
   browser.close()
 finally:h.worker.close()
