import schema from './detail-schema.json' with {type:'json'}
export const detailGuide=`## Street detail pass · required after photo confirmation

Research local standards before modeling. Check municipal traffic manuals, transport authorities, licensed material samples and regional street furniture catalogs. Infer plausible unsigned details for obscured sides from city conventions, explain uncertainty and avoid inventing official instructions or businesses. Model distinct fronts, fasteners and metal backs. Orient signals toward pedestrians. Include signal objects for animated stop, walk and call buttons. Align crossing bars parallel to the adjacent curb by running the path perpendicular to that curb. Split at medians, check every approach and keep paint off sidewalks. The exporter clips road paint to asphalt. Verify pavement orientation, scale and continuity at every join.

Alongside design.json, create details.json. Read DETAILS.md and detail-schema.json. Treat each street as an original design. Make a short inventory in chat of visible features by view and which details will represent them. Compare the output against the inventory before returning it. Explicitly cover irregular window groups and reveals, glazing, materials, individual ground surfaces, bike paths, granite edging, tactile paving, drains, crossing paint, signals, the faces AND backs of signs, street furniture and unusual objects. Include bespoke geometry and original pattern artwork wherever supported by the evidence. Never silently substitute a generic asset when the distinguishing feature can be described. Omit unsupported or uncertain details and state important gaps and locked neighbors in chat. Keep coordinates, ground ownership and the street join fixed. Do not copy imagery or embed source pixels. Use photos you may use, authorized plans, the supplied geometry and original art. Do not derive dimensions or geometry from Google imagery.

Use the exporter to combine design.json and details.json. Only its scene.json goes into the ZIP. Leave photos, review, prompts, kit files and code out. The compiler bakes your design into real mesh and texture buffers.`
export const detailsManual=`# Authoring details.json

Read PROMPT.md first. The photo and confirmation requirements apply before any design work.
Use exactly the five arrays below, with at least one path and one window default per building. The JSON schema describes every field in order-independent records. "num" and "int" have inclusive bounds. "list" gives minimum count, maximum count and item format. "tuple" gives the individual items. Colors are #RRGGBB. Point means [x,z] in metres. Only the new decoration is authored here. Never change the land, street profile or collision boundaries. Use the actual observed style, not the example values below.

For Neptunigatan use the local ringXZ axes and ground.json triangles. Use publicSpace for paving and furniture, road for white markings. The original ground, curbs and buildings are locked. The station is outside this kit. For an isolated district use the same local XZ as its building. Its rendered pad extends 20 m beyond the building bounding box. The straight approach runs from 7 to 15 m out from the chosen approach edge of this box, parallel to that edge. The sidewalk is 0 to 7 m out. Design for this pad, not for unrendered survey land. Keep details clear of doors and walking routes. Signals and interactive artwork have runtime responses.

- windows. Include one default per building with edge and floor both -1. Building 0 is the main building or Posthuset, 1 is Glasvasen. Edge and floor count from zero, -1 means all. Specific overrides win, then later rules. Use the ring order even if the front faces away. For uneven spacing specify a sorted list of centres as fractions along that edge, never on a default. Leave [] for regular bays. Preserve the entrance bay count where supplying custom centres on entry edges. Width is a fraction of available pitch, height a fraction of storey height, rise the curved head as a fraction of opening height (0 for square). Transom is its height fraction from the sill, 0 to omit. Specify vertical pane count and unique colors. Example {"building":0,"edge":-1,"floor":-1,"centres":[],"width":0.54,"height":0.61,"rise":0.1,"panes":2,"transom":0.7,"frame":"#392E27","trim":"#BA8067","glass":"#53748A"}.
- paths. Each is a continuous strip centered on path, with width in metres and a tint. Use two or more points at least 0.2 m apart. Split at sharp bends. Setts are cobblestones. Place narrow parallel strips at lane edges. Zebra stripes, dashes and bicycle symbols follow travel along the path. Create separate stop lines perpendicular to travel. Specify surface layers first and markings last. Example {"kind":"zebra","width":3.6,"color":"#FAF8EE","path":[[0,7],[0,15]]}. Only use coordinates in the actual area. Keep total path length below 600 m.
- objects. Each has kind, at, yaw in degrees, height and width in metres. Front faces +Z at 0°, +X at 90°, -Z at 180°. Height sets the top, width the sign face or rail span. A signal includes its control box. Signs have metal backs and fasteners. Only use stop where the face is known. Use panel0 to panel3 for original square sign designs. Do not copy branding.
- assets. Create unique small objects from colored oriented solid parts, for example unusual planters, a ticket box or stone edging. Each record has at, yaw and parts. Each part is [localX,centreHeight,localZ,width,height,depth,tiltDegreesAroundLocalZ,color]. Keep the full object on public paving, upright and clear of traffic. Limit 96 parts total.
- tiles. Draw original vector textures. Each entry has a base color and polygons painted in order, e.g. {"base":"#406788","polygons":[["#F8F5DA",[[50,9],[91,82],[9,82]]]]}. Use a 100 × 100 drawing square with origin at top left. The first tile can be used as panel0 on an object or tile0 on a path, repeated once per strip width. No uploaded pixels, scripts, external resources or personal information.

Read the precise field names and limits in detail-schema.json. The five lists are the only keys. Keep the ZIP under 8 MiB. Check one direction against the opposite view, review all visible seams, and disclose any simplifications. Do not put that review in the return ZIP.`
export const detailPython=String.raw`import re
def street_details(rings, levels, entries, area):
    def require(ok,label):
        if not ok: raise ValueError('Check details.json '+label+' against DETAILS.md and detail-schema.json')
    def read(name):
        return json.loads(Path(name+'.json').read_text(encoding='utf-8'))
    def valid(x,t):
        if t=='color':return type(x) is str and re.fullmatch('#[0-9a-fA-F]{6}',x)
        if t=='point':return type(x) is list and len(x)==2 and all(valid(i,['num',-500,500]) for i in x)
        if type(t) is dict:return type(x) is dict and set(x)==set(t) and all(valid(x[k],v) for k,v in t.items())
        if t[0]=='enum':return x in t[1:]
        if t[0]=='list':return type(x) is list and t[1]<=len(x)<=t[2] and all(valid(i,t[3]) for i in x)
        if t[0]=='tuple':return type(x) is list and len(x)==len(t)-1 and all(valid(i,k) for i,k in zip(x,t[1:]))
        return (type(x) is int or (type(x) is float and t[0]=='num')) and t[1]<=x<=t[2]
    def inside(p,r):
        x,z=p
        return sum((a[1]>z)!=(b[1]>z) and x<a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]) for a,b in zip(r,r[1:]+r[:1]))%2==1
    d=read('details')
    schema=read('detail-schema')
    require(type(d) is dict and set(d)==set(schema),'fields')
    for k,t in schema.items():
        require(valid(d[k],['list']+t),k)
    for i,ring in enumerate(rings):
        require(any(w['building']==i and w['edge']==w['floor']==-1 for w in d['windows']),'window defaults')
    for w in d['windows']:
        i,j,c=w['building'],w['edge'],w['centres']
        require(i<len(rings) and j<len(rings[i]) and w['floor']<levels[i],'wall')
        if c:
            require(j>=0 and all(b-a>=.01 for a,b in zip(c,c[1:])),'centres')
            if j==entries[i][0]:require(len(c)==entries[i][1],'entry edge count')
    total=0
    for t in d['paths']+d['objects']+d['assets']:
        k=t.get('kind','')
        if k.startswith(('tile','panel')):require(int(k[-1])<len(d['tiles']),'tile')
        pts=t['path'] if 'path' in t else [t['at']]
        for p in pts:require(inside(p,area) and not any(inside(p,r) for r in rings),'public ground '+str(p))
        for a,b in zip(pts,pts[1:]):
            length=math.dist(a,b)
            require(length>=.2,'path segment')
            total+=length
    require(total<=600 and sum(len(a['parts']) for a in d['assets'])<=96,'budget')
    return d
`
export const detailFiles={'DETAILS.md':detailsManual,'detail-schema.json':JSON.stringify(schema,null,2)}
