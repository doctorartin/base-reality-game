"""Append a small offline centre outline to each GeoNames row.

Run after city-index.mjs with a local directory containing the public-domain
Natural Earth 1:10m GeoJSON layers (plain or gzip, upstream names). See
docs/city-index.md. Python 3.11+, numpy and shapely 2.1. No network used.
The coarse lines guide selection only. They are never building/street assets.
"""
import gzip
import hashlib
import json
from pathlib import Path
import sys
import math
import numpy as np
import shapely as geo
from shapely.geometry import shape

hashes = {
    "urban_areas": "5136ffd816a9b28c0f295e6797b4c03eaa421be80d78b90f542db4a932dd4497",
    "rivers_lake_centerlines": "bb854a900ecbd3b408df46d5e16e3e0f974ba55993f9d8b5c26e855273c0905a",
    "roads": "66a0c7b438e92fd124822cc5921cfa11042f48c294ade5e0f03f2c6640fd0248",
    "lakes": "2d036f53dedec578001c5c30c2959ee7d4eebc1306900fa4367c49929ec8f2d9",
    "railroads": "a0962d7866060ae3e24df255f6d662389ac9ba7e0df40cf329c2281190b861e6",
    "land": "1ac90796408bc6ad6911d69448485d3c4dbf2190370080368a09976e1c9f7416",
}
root, index = map(Path, sys.argv[1:3])
records = json.loads(gzip.decompress(index.read_bytes()))
centres = np.array([row[3] for row in records])
metres = np.column_stack((111320*np.cos(np.radians(centres[:, 1])),np.full(len(records),-111320)))
angles = np.arange(16)*math.pi/8
spokes = np.column_stack([np.cos(angles),np.sin(angles)])


def layer(name):
    file = root/('ne_10m_'+name+'.geojson')
    gz = file.with_suffix('.geojson.gz')
    data = gzip.decompress(gz.read_bytes()) if gz.exists() else file.read_bytes()
    if hashlib.sha256(data).hexdigest()!=hashes[name]:
        raise ValueError('Check Natural Earth version for '+name)
    rows = json.loads(data)['features']
    print(name,len(rows),flush=True)
    return geo.get_parts([shape(row['geometry']) for row in rows if row['geometry']])


def coverage(name, samples):
    # Query the point index with polygons so the large shapes are prepared
    # once. Lakes count as water. Tiny islands missing at this scale keep
    # the original pin.
    hit = np.zeros(samples.shape[:-1],dtype=bool)
    tree = geo.STRtree(geo.points(samples.reshape(-1,2)))
    parts = layer(name)
    for i in range(0,len(parts),600):
        pairs = tree.query(parts[i:i+600],predicate='contains')
        hit.flat[pairs[1]]=True
    return hit


def lines(name):
    pts, owners = geo.get_coordinates(layer(name),return_index=True)
    pairs = np.flatnonzero(owners[1:]==owners[:-1])
    return geo.STRtree(geo.linestrings(np.stack([pts[pairs],pts[pairs+1]],axis=1)))


def nearby(tree,c,m,extent):
    delta = extent/np.abs(m)
    ix = tree.query(geo.box(*(c-delta),*(c+delta)))
    if not ix.size:
        return np.empty((0,2,2))
    return (geo.get_coordinates(tree.geometries.take(ix)).reshape(-1,2,2)-c)*m


def score(lines,samples):
    # Distance to a transport corridor or watercourse, in local metres.
    if not len(lines):
        return np.full(len(samples),1e5)
    start = lines[:,0]
    v = lines[:,1]-start
    u = samples[:,None]-start
    f = np.clip((u*v).sum(2)/np.maximum((v*v).sum(1),1),0,1)
    return np.sqrt(np.square(u-f[:,:,None]*v).sum(2).min(1))


def bearing(segments,urban):
    if len(segments):
        v = segments[:,1]-segments[:,0]
        feet = segments[:,0]
        t = np.clip(-(feet*v).sum(1)/np.maximum((v*v).sum(1),1),0,1)
        dist = np.linalg.norm(feet+t[:,None]*v,axis=1)
        weight = np.minimum(np.linalg.norm(v,axis=1),800)/(1+dist/330)**2
        a = np.arctan2(v[:,1],v[:,0])
        if weight.sum()>.1:
            return np.angle((weight*np.exp(2j*a)).sum())/2
    axis = np.sum(urban*np.exp(2j*angles))
    return 0 if abs(axis)<.01 else np.angle(axis)/2


rings = np.array([100,200,300,400,700,1400,3200,6000])
samples = centres[:,None,None,:]+rings[None,:,None,None]*spokes[None,None,:,:]/metres[:,None,None,:]
dry = coverage('land',samples[:,:4])&~coverage('lakes',samples[:,:4])
urban = coverage('urban_areas',samples[:,3:])
roads,rail,rivers = (lines(k) for k in ('roads','railroads','rivers_lake_centerlines'))
out = []
for i,(row,c,m) in enumerate(zip(records,centres,metres)):
    main = nearby(roads,c,m,4100)
    tracks = nearby(rail,c,m,1800)
    water = nearby(rivers,c,m,900)
    density = urban[i].mean(0)
    land = dry[i].mean(0)
    # A missing coastline at this scale is not evidence that an island
    # is uninhabited. Keep its known town centre as the anchor.
    if not land.any(): land = np.ones(16)
    axis = bearing(main if len(main) else tracks,density+land)
    anchor = (land@spokes)*27+((density-density.mean())@spokes)*8
    anchor *= min(1,145/max(1,np.linalg.norm(anchor)))
    axis = int(round(np.degrees(axis)))
    a = np.radians(axis)
    dirs = angles+a
    vectors = np.column_stack([np.cos(dirs),np.sin(dirs)])
    probes = anchor+vectors*310
    affinity = np.exp(-score(main,probes)/310)
    transit = np.exp(-score(tracks,probes)/240)
    bank = np.exp(-score(water,probes)/85)
    built = np.interp(dirs,angles,density,period=2*math.pi)
    coast = np.interp(dirs,angles,land,period=2*math.pi)
    radius = 238+min(57,max(0,math.log10(max(1,row[4])/100000)*34))
    # Follow the strongest road direction and the built-up footprint.
    # Leave more room towards the inland end of a coastal centre.
    shapeFactor = (1+.075*np.cos(2*angles)-.05*np.cos(4*angles)
                   +.18*(affinity-affinity.mean())+.08*(transit-transit.mean())
                   +.17*(built-built.mean())-.34*(1-coast)-.14*bank)
    lengths = np.clip(np.rint(radius*shapeFactor),125,338).astype(int)
    flags = int(bool(len(main)))+2*int(urban[i].any())+4*int(bool(len(tracks)))+8*int(bool(len(water)) or not land.all())
    out.append(row[:6]+[[*np.rint(anchor).astype(int).tolist(),axis,flags,*lengths.tolist()]])
index.write_bytes(gzip.compress(json.dumps(out,ensure_ascii=False,separators=(',',':')).encode(),compresslevel=9,mtime=0))
print(len(out),'outlines',index.stat().st_size,'bytes',flush=True)
