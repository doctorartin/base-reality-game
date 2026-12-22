"""Collect real installed entrances on the normal bundled profile.

The district drawing also has versions of Posthuset and Glasvasen. These
are culled on ordinary visits because the Neptunigatan kit owns the sites.
Keep room ids attached to what players actually see.
"""
from pathlib import Path
import json,subprocess
def mounted():
    fixture=Path('tools/verify-game.mjs').read_text().split("console.log('started',qa.player")[0].replace('../src/', './src/')
    fixture=fixture.replace('globalThis.qa={','globalThis.qa={get malmo(){return malmo},streets,loadSouth,')
    fixture=fixture.replace('MMA-REACH-NEPTUNIGATAN-1','core')
    fixture+=r"""
await qa.loadSouth()
const m=qa.malmo,doors=qa.doors
assert(doors.some(d=>d.slot.startsWith('MMA-REACH-NEPTUNIGATAN-1.entry.')))
assert(doors.some(d=>d.slot.startsWith('MMA-EBBAS-HUS.entry.')))
const ids=m.data.houses.filter(q=>q.covered).map(q=>q.id)
assert(ids.includes(443868)&&ids.includes(129561))
const usable=doors.filter(d=>qa.safeStep(d.x+d.nx*(d.lip+.64),d.z+d.nz*(d.lip+.64)))
console.log('REGISTER '+JSON.stringify({ids,doors:usable,skipped:doors.filter(d=>!usable.includes(d)).map(d=>d.slot)}))
"""
    data=subprocess.run(['node','--input-type=module'],input=fixture,text=True,capture_output=True,check=True)
    return json.loads(next(s[9:] for s in data.stdout.splitlines() if s.startswith('REGISTER ')))
if __name__=='__main__':
    data=mounted()
    print('Mounted',len(data['doors']),'entries.',data['skipped'])
    print([d['slot'] for d in data['doors'] if d['label'].startswith('Posthuset')])
