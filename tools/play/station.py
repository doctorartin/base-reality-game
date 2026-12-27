"""Private local Worker, real WebGL, fixed simulation clock. Run after the
private build. TEST_DIR collects optional views. No physical FPS claim."""
from pathlib import Path
import sys,os,shutil
sys.path.insert(0,str(Path('tools/creator').resolve()))
import browser as h

probe=Path('tools/rooms/probe.js').read_text()+"""
G.station=()=>({
 at:G.me.map(n=>+n.toFixed(2)),act:interaction?.primary?.label,inside,
 ride:rail.active,driving:rail.driving,speed:rail.speed,m:rail.trains[0].start,
 hint:el('hint').textContent,draws:renderer.info.render.calls,tris:renderer.info.render.triangles})
G.stationStep=(a,n)=>{
  G.look(a,.09);keys.add('KeyW');keys.add('ShiftLeft');G.dt(70,n)
  keys.clear();G.dt(30,2);return G.station()
}
"""
def run(s,route):
 q=s.e
 def read():
  data=q('G.station()')
  h.log(data)
  return data
 def tick(n):q('n=>G.dt(70,n)',n)
 def shot(label):
  if not os.getenv('FAST'):s.shot(label,True)
  return read()
 def press():
  if s.mobile:
   r=q("G.el('actionHint').getBoundingClientRect().toJSON()")
   s.p.touchscreen.tap(r['x']+r['width']*.64,r['y']+16)
   s.p.wait_for_timeout(330)
  else:s.p.mouse.click(616,372)
  tick(16)
 s.main('/?try='+route)
 tick(8)
 if route=='hall':
  assert shot('glass')['act']=='Open door'
  press()
  assert shot('glass-open').get('act')!='Open door'
  h.step(s,'w',26,70)
  tick(4)
  data=shot('atrium')
  assert not data['inside'] and -95<data['at'][0]<-70
  # Only the heading and clock are controlled on the two long legs.
  x=data['at'][0]
  q('n=>G.stationStep(-Math.PI/2,n)',round((-24-x)/.35))
  q('G.look(0,.098)')
  shot('concourse')
  q('G.stationStep(0,49)')
  shot('platform')
  data=read()
  assert data['at'][1]<-80
  q('d=>go([{x:-22.96,z:d}])',-110.3347)
  q('G.look(-Math.PI/2,.095)')
 assert shot('train-'+route)['act']=='Board train'
 press()
 assert shot('aisle-'+route)['ride']
 h.step(s,'w',330 if route=='hall' else 76,70)
 tick(5)
 assert shot('front-'+route)['act']=='Drive train'
 press()
 assert shot('cab-'+route)['driving']
 h.step(s,'w',130,70)
 data=shot('ride-'+route)
 assert data['m']>170
 s.click('#leaveCar')
 tick(40)
 data=shot('braked-'+route)
 assert data['ride'] and not data['driving']
 h.step(s,'w',6 if s.mobile else 8,70)
 tick(1)
 if read().get('act')!='Leave train':h.step(s,'w',2,70)
 assert read()['act']=='Leave train'
 press()
 data=shot('back-'+route)
 assert not data['ride'] and not data['inside'] and data['at'][2]==0
 assert not s.bad,s.bad
 h.log("PASS",s.device,route)

if __name__=='__main__':
 with h.sync_playwright() as pw:
  h.pw=pw;h.worker=h.Worker()
  try:
   h.app=h.instrument(probe)
   b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
     args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-accelerated-2d-canvas','--disable-gpu-rasterization','--disable-dev-shm-usage','--enable-webgl'])
   for route in sys.argv[1:] or ['hall','train']:
    s=h.Session(b,mobile=bool(os.getenv('TOUCH')))
    try:run(s,route)
    finally:s.close()
   b.close()
  finally:h.worker.close()
