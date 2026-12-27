"""Build the signed-off city, doorway and infill register. No requests at run time.

Python 3.10+, Shapely 2.1+, Node 24. Run from the repository root.
Connections come verbatim from the Push 4 handoff. Fail closed where a
rectangular starter site cannot carry the full width of a street.
"""
from pathlib import Path
from mounted import mounted
import argparse, json, gzip, hashlib, subprocess, tempfile
from math import hypot, sin, cos, radians, floor
from shapely import STRtree, union_all, prepare
from shapely.geometry import Point, Polygon, LineString, box
from shapely.affinity import affine_transform

ROOT = Path(__file__).resolve().parents[2]
SEAMS = ROOT/'tools/malmo/push5.json.gz'
PIN = '3d78152c87a8fb03b03f9971b350e005719a19bafe7ea4c0be09e9563ae07460'
assert hashlib.sha256(SEAMS.read_bytes()).hexdigest() == PIN, 'Review source boundary and connections before updating the pin.'
parser = argparse.ArgumentParser()
parser.add_argument('--check', action='store_true')
args = parser.parse_args()
def write(name,obj):
    data=gzip.compress(json.dumps(obj,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode(),mtime=0)
    path=ROOT/'src/creator'/name
    if args.check:
        assert gzip.decompress(path.read_bytes())==gzip.decompress(data), name+' is stale'
    else:
        path.write_bytes(data)
    print(name,len(data))
def polygon(rings):
    p=Polygon(rings[0],rings[1:])
    return p if p.is_valid else p.buffer(0)
def pt(p,n=3):
    return [round(float(x),n) for x in p]
def inv(frame,p):
    o,a,b=frame
    x,z=p[0]-o[0],p[1]-o[1]
    u,v=a[0]-o[0],a[1]-o[1]
    s,t=b[0]-o[0],b[1]-o[1]
    det=u*t-v*s
    return ((x*t-z*s)/det,(u*z-v*x)/det)
def doors(m):
    with tempfile.TemporaryDirectory() as tmp:
        dst=Path(tmp)/'entries.json'
        subprocess.run(['node','tools/malmo/access.mjs',dst],cwd=ROOT,check=True)
        rows=json.loads(dst.read_bytes())
    installed=mounted()
    city=installed['doors']
    print('Mounted entries',len(city),'occluded buildings',installed['ids'],'blocked legacy approaches',installed['skipped'])
    catalog=[[d[k] for k in ('slot','label','x','z','nx','nz','width','height','lip','sill')] for d in city]
    catalog+=[[id,label,x,z,nx,nz,w,h,lip,sill] for id,label,owner,x,z,nx,nz,w,h,lip,sill,approx in rows['rows'] if id not in rows['bad'] and owner not in installed['ids']]
    # Occupied, developer-authored units in old mounted packages stay on their original flow.
    result={}
    for id,label,x,z,nx,nz,w,h,lip,sill in catalog:
        if id in result:continue
        pos=inv(m['game'],[x,z])
        result[id]=[label,*pt(pos),*pt([x,z,nx,nz,w,h,lip,sill],6)]
    return result

def extensions(c,outline,tree,solids):
    result={}
    for idx,j in enumerate(c['connections']):
        if j['kind']!='road' or j['status']!='open' or j['grade'] or j['y']: continue
        i=j['edge']
        seg=c['segments'][i]
        a,b=[c['outline'][seg[key]] for key in ('start','end')]
        length=hypot(b[0]-a[0],b[1]-a[1])
        # Exact projection onto signed edge, removing only the 0.001 m export rounding.
        x,z=[(v-u)/length for u,v in zip(a,b)]
        off=sum((p-o)*s for o,p,s in zip(a,j['es'],(x,z)))
        o=[a[0]+x*off,a[1]+z*off]
        if outline.contains(Point(o[0]+z,o[1]-x)): x,z=-x,-z
        def at(u,v):return [o[0]+u*x-v*z,o[1]+u*z+v*x]
        def local(p):return [(p[0]-o[0])*x+(p[1]-o[1])*z,-(p[0]-o[0])*z+(p[1]-o[1])*x]
        # Fixed seam mouth, 8 m of protected continuation, then room for a new block.
        for half in [23,19,16,13]:
            if min(off,length-off)<half+.06:continue
            base=Polygon([at(u,v) for u,v in [(-half,-48),(half,-48),(half,0),(-half,0)]])
            if base.intersection(outline).area>.005: continue
            if len(tree.query(base.buffer(-.055),predicate='intersects')):continue
            linked=[]
            bad=False
            for k in seg['connections']:
                link=c['connections'][k]
                lateral=local(link['es'])[0]
                if link['status']!='open':continue
                theta=radians(link['bearing'])
                u=x*sin(theta)-z*cos(theta)
                v=-z*sin(theta)-x*cos(theta)
                if abs(lateral)-link['width']/2>half:continue
                if v>=-.28:
                    bad=True;break
                reach=abs(lateral)+link['width']/(2*abs(v))
                if reach>half-.05 or abs(lateral+8*u)+link['width']/(2*abs(v))>half-.05:
                    bad=True;break
                linked.append([k,*pt([lateral,u,v],6)])
            if bad or not linked:continue
            # The seam and in-game approach already exist. Preserve every incoming strip.
            result[str(idx)]={'o':pt(o,8),'right':pt([x,z],10),'half':half,'links':linked}
            break
    return result

def empty(c,m,outline,tree,doorpoints,name):
    # A pad has a completely free 8 x 8 m surface and at least 1.6 m of
    # walkable clearance outside on all four sides. No paths or overhangs.
    ground=union_all([polygon(r) for r in m['base']+m['lawn']])
    ground=ground.intersection(outline.buffer(-10))
    excluded=[polygon(r) for r in m['lanes']+m['paths']]
    excluded+=[LineString(r['line']).buffer(r['w']/2+1.6) for r in m['roads'] if len(r['line'])>1]
    excluded+=[Point(p).buffer(4) for p in doorpoints]
    if name=='malmo':
        # Central, opening vehicles, dealer, Ebbas hus, scripted streets and the post quay.
        excluded+=[Point(inv(c['game'],p)).buffer(r) for p,r in [([0,0],190),([470,-293],110),([45,90],130)]]
        excluded += [Point(109.19,257.59).buffer(38),box(120,-70,500,450)]
    else:
        excluded += [Point(0,0).buffer(300),box(-500,300,800,1540)]
    index=STRtree(excluded)
    prepare(ground)
    l,t,r,b=ground.bounds
    result={}
    # A spatial index of eligible locations, not a division of land into plots.
    for u in range(floor(l),floor(r),12):
        for v in range(floor(t),floor(b),12):
            if not ground.contains(Point(u,v)):continue
            sq=box(u-5.7,v-5.7,u+5.7,v+5.7)
            if not ground.contains(sq) or len(tree.query(sq,predicate='intersects')) or len(index.query(sq,predicate='intersects')):continue
            if any(key in result for key in (str(u-12)+'_'+str(v+off) for off in (-12,0,12))):continue
            if str(u)+'_'+str(v-12) in result:continue
            result[str(u)+'_'+str(v)]=[u,v]
    return result

def build():
    source=json.loads(gzip.decompress(SEAMS.read_bytes()))['cities']
    inputs=json.loads(subprocess.check_output(['node','tools/malmo/seam-source.mjs'],cwd=ROOT))
    atlas={'pin':PIN,'cities':{}}
    context={}
    for name,c in source.items():
        m=inputs[name]
        assert c['outline']==m['outline'] and c['geo']==m['geo'] and c['game']==m['game']
        outline=Polygon(c['outline'])
        solids=[polygon(p) for _,_,_,p,_ in m['solids']]
        tree=STRtree(solids)
        register=doors(m) if name=='malmo' else {}
        offered=extensions(c,outline,tree,solids)
        eligible=empty(c,m,outline,tree,[d[1:3] for d in register.values()],name)
        print(name,len(register),'doors',len(offered),'road mouths',len(eligible),'verified pads')
        atlas['cities'][name]={**{k:c[k] for k in ('outline','game','geo','connections')},
            'doors':register,'extensions':offered,'pads':eligible}
        # Only the map and downloaded brief need the larger context. Never
        # put marker, road or building geometry into the per-frame loop.
        def line(path):return [pt(p) for p in path]
        context[name]={'solids':[[kind,round(low,3),round(high,3),[line(r) for r in rings],id] for kind,low,high,rings,id in m['solids']],
            'roads':[[r['w'],r.get('name',''),line(r['line'])] for r in m['roads']],
            'streets':[[n,line(p)] for n,p in m.get('names',[])],
            'banks':[[line(r) for r in p] for p in m['lawn']]}
    atlas=json.loads(subprocess.check_output(['node','--import','./tools/malmo/headless.mjs','tools/creator/survey.mjs'],cwd=ROOT,input=json.dumps(dict(atlas=atlas,context=context)).encode()))
    for name,c in atlas['cities'].items():
        print('Navigable',name, len(c['pads']), 'pads', *c['extensions'].keys())
        assert len(c['pads'])>100 and len(c['extensions'])>1
    write('registry.gz',atlas)
    write('context.gz',context)
if __name__=='__main__':build()
