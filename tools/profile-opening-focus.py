"""Profile CPU costs inside the existing local game fixture.

Run from the repo root with Python 3 and Node 24. No network, renderer,
persistent storage or synthetic game inputs. Compare target selection at
rest with a disabled Tesla, the normal spawn, then forced car queries.
These timings include JS, garbage collection and the synthetic DOM. They
are not render timings and must never be treated as phone performance.
"""
from pathlib import Path
import subprocess

base = Path('tools/verify-game.mjs').read_text()
marker = "console.log('started',qa.player"
assert base.count(marker) == 1
fixture = base.split(marker)[0].replace('../src/', './src/')
assert fixture.count("globalThis.qa={") == 1
fixture = fixture.replace('globalThis.qa={', 'globalThis.qa={tour,targets,bikeOffset,')
probe = """
const {tour,vehicle,targets,bikeOffset}=qa
const sample=(fn,n=12)=>{
  const cpu=process.cpuUsage()
  for(let i=0;i<n;++i)fn()
  const t=process.cpuUsage(cpu)
  return (t.user+t.system)*.001/n
}
const series=[[],[],[]]
for(let i=-5;i<21;++i){
  for(const j of (i%2?[0,1,2]:[2,1,0])){
    tour.car.wrecked=j===0
    const ms=sample(j!==2?()=>targets(.04):()=>{
      vehicle.choose(true,bikeOffset,true)
      vehicle.choose(false)
    })
    if(i>=0)series[j].push(ms)
  }
}
for(const [i,t] of series.entries()){
  t.sort((a,b)=>a-b)
  console.log(tour.city,['Tesla unavailable','normal focus','vehicle query only'][i],
    'median/p95 CPU ms',t[10].toFixed(3),t[19].toFixed(3),'boxes',qa.outside.boxes.length)
}
process.exit(0)
"""
for area in ['core', 'STO-SERGELS-TORG']:
    source = fixture.replace('MMA-REACH-NEPTUNIGATAN-1', area) + probe
    subprocess.run(['node', '--input-type=module'], input=source, text=True, check=True)
