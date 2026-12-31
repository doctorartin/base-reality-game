"""Read BR_SAVED_PLAY from a public GET fixture. Never contact an external host.
Real client, isolated compiled Worker and fresh SQLite. Simulated input and clock.
Launch a second character outside the block BEFORE any publication. No navigation
or position reset on approach, handoff, return or recrossing.
"""
import base64, hashlib, importlib, json, os, shutil, sys, time
from pathlib import Path
from urllib.parse import urlparse
import browser as h
interim=importlib.import_module('interim-browser')
j=interim.j
source=Path(os.environ['BR_SAVED_PLAY'])
saved=json.loads(source.read_bytes())
raw=Path(os.environ['BR_PACKAGE']).read_bytes()
assert json.loads(raw)==saved['package']
assert hashlib.sha256(raw).hexdigest()=='dbc3529a202557ddabbdc37f5ad2c77feab2a280c0a62fcee8245c2f1b307fdb'
probe="""import {es as ES,xz as town} from './malmo/places.js'
import {frameFor as frameForCheck} from './malmo/world-grid.js'
import {siteFor as fixtureAt,local as fromWorld,project as toWorld} from './creator/site.js'
// in scene
let frame,initial
G.configure=async selection=>{
  const site=fixtureAt(await pack('registry'),selection)
  frame=frameForCheck(site).game
  return G.details()
}
G.coord=(p=player)=>fromWorld(frame,[p.x,p.z])
G.advance=()=>{
  malmo.field.update(...ES(player.x,player.z))
  created.tick(.8,false)
}
G.actor=()=>G.created.primary?.asset||G.created.current
G.details=()=>{
  const a=G.actor(),m=vehicle.occupied,b=a?.street?.doors?.[0]
  return {loaded:!!a,authored:!!G.created.current?.regional,regional:a?.regional,
    walking:!!G.walkIn,car:!!m,driving:vehicle.driving,position:G.coord(),pace:m?.speed,
    topology:a?[a.pkg.street.houses.length,a.pkg.objects.length,a.street.doors.length,a.blocks.length,a.actors.length]:null,
    visible:!!a?.group.parent&&a?.group.visible,door:b&&[...fromWorld(frame,[b.x,b.z]),b.nx,b.nz],
    preview:!!a?.place.draft,model:!!a&&a.group.children.length,collision:a&&[[-8,-39],[-5,0],[12,-5]].map(p=>{
      const [x,z]=toWorld(frame,p)
      return malmo.nav.test(...ES(x,z),1.75,.12,.19)?.type||null}),
    street:!!malmo.field,world:gameMarker(),ui:el('buildBadge').innerText,notice:el('toast').textContent}
}
G.nearby=()=>outside.scene.children.filter(c=>c.name.startsWith('Shared · ')).map(c=>[c.visible,c.children.length])
G.where=()=>ES(player.x,player.z)
G.road=p=>G.walk(fromWorld(frame,town(...p)))
G.walk=(goal,limit=2200)=>{
  const [x,z]=toWorld(frame,goal)
  let stuck=0,travel=0,step=0,flips=0,prev=!!created.current?.regional,n=0
  keys.add('KeyW');keys.add('ShiftLeft')
  for(;n<limit;n++){
    const u=player.x,v=player.z
    if(Math.hypot(u-x,v-z)<.28)break
    yaw=displayYaw=Math.atan2(u-x,v-z)
    move(.04)
    created.tick(.04,false)
    malmo.field.update(...ES(player.x,player.z))
    const now=!!created.current?.regional
    if(now!==prev){prev=now;flips++}
    const len=Math.hypot(player.x-u,player.z-v)
    travel+=len;step=Math.max(step,len)
    if(len<.001){if(++stuck>10)break}else stuck=0
  }
  keys.clear();G.dt(20,3)
  return {m:travel,flips,step,n,remaining:Math.hypot(x-player.x,z-player.z),pos:G.coord(),inside:prev}
}
G.lookAt=(target)=>{
  const [x,z]=toWorld(frame,target)
  G.look(Math.atan2(player.x-x,player.z-z),.115)
  G.dt(32,14)
  return G.details()
}
G.launched=()=>{
  if(!vehicle.driving)throw Error('Missing approach car')
  initial=vehicle.occupied
  return G.savedPose()
}
G.carStart=()=>{
  const a=G.actor(),m=a?.parked
  if(!m||!vehicle.driving||m!==vehicle.occupied)throw Error('No authored vehicle')
  initial=m
  G.dt(10,4)
  return G.details()
}
G.gas=(power,goal,limit=800)=>{
  const m=vehicle.occupied
  if(!m||initial!==m)throw Error('Lost vehicle')
  let travel=0,step=0,flips=0,prev=!!created.current?.regional,n=0
  const side=Math.sign(goal-G.coord(m)[1]),speed=[]
  for(;n<limit;n++){
    const u=m.x,v=m.z
    vehicle.update(2/90,0,power)
    malmo.field.update(...ES(m.x,m.z))
    created.tick(2/90,false)
    const len=Math.hypot(u-m.x,v-m.z)
    travel+=len;step=Math.max(step,len)
    const now=!!created.current?.regional
    if(prev!==now){prev=now;flips++;speed.push(m.speed)}
    if(side*(goal-G.coord(m)[1])<.1)break
    if(n>200&&travel<.2)break
  }
  hud()
  return {n,m:travel,step,flips,speed,pos:G.coord(m),inside:prev,alt:m.alt,goal,body:m===initial}
}
G.savedPose=()=>[...G.coord(),vehicle.occupied===initial,...(vehicle.occupied?[initial.x,initial.z,initial.angle,initial.speed,initial.vx,initial.vz]:[])]
G.public=()=>outside.scene.children.filter(c=>c.name.startsWith('Shared · ')).map(c=>[c.visible,c.children.length])
"""
def start(s):
    info=s.e('q=>G.configure(q)',saved['package']['selection'])
    h.log('Launch',info)
    return info
def upload(s):
    s.main('/?qa=owner')
    j.open_build(s)
    s.file('#uploadBuild',raw)
    s.at('#confirmPreview').wait_for()
    assert 'Västkustvägen' in s.at('#siteName').inner_text()
    h.confirm(s)
    j.play(s)
    info=start(s)
    assert info['regional'] and info['preview'] and info['visible'] and info['topology'][:3]==[4,20,1],info
    assert info['collision'][:2]==['published','published']
    assert s.at('#buildMode').is_hidden()
    assert not s.bad
    h.log('PASS file chooser, confirmed matched place, at native entrance, mounted physics')
def map_check(s,preview,build=False):
    s.click('#buildMode' if build else '#globe')
    name='preview' if preview else 'atlas'
    s.at('#'+name+'Me').wait_for()
    s.click('#'+name+'Me')
    s.p.wait_for_timeout(880)
    s.at('#'+name+'Player').wait_for()
    js="""el=>{
      const r=el.getBoundingClientRect(),box=el.parentElement.getBoundingClientRect(),cx=r.x+r.width/2,cz=r.y+r.height/2
      return [cx,cz,box.x,box.y,box.right,box.bottom,el.style.transform,document.elementFromPoint(cx,cz)?.id]}"""
    p=s.at('#'+name+'Player').evaluate(js)
    h.log(name,'map bearing',p)
    assert p[2]<p[0]<p[4] and p[3]<p[1]<p[5] and 'rotate' in p[6],p
    assert abs(float(p[6].split('rotate(')[1].split('rad')[0])-s.e('G.details().world.heading'))<.0002
    s.shot(('build' if build else name)+'-me',False)
    if preview:
        assert not s.at('#creatorMap').is_visible() and s.at('#kitButton').is_hidden()
        s.click('#stayPreview')
    else:s.click('#creatorBack')
def walk(s,goal,cross=None):
    info=s.e('p=>G.walk(p)',goal)
    h.log('walk',info)
    assert info['step']<.25 and info['remaining']<.4,info
    if cross is not None:assert info['flips']==cross,info
def car(s):
    walk(s,[13.25,-9.6],0)
    s.e('G.lookAt([11.58,-9.8])')
    assert s.at('#primaryHint').inner_text()=='Enter car'
    s.click('#primaryHint')
    s.e('G.dt(35,52)')
    h.log('seated',s.e('G.carStart()'))
    for power,goal in [(-1,43),(1,-25),(-1,39)]:
        path=s.e('q=>G.gas(...q)',[power,goal])
        h.log('car',path)
        assert path['n']<800 and path['body'] and path['flips'] and path['step']<1 and not path['alt'],path
    assert not s.at('#buildBadge').is_hidden()
    s.shot('moving-car')
def publish(s,interrupt=False):
    s.click('#buildBadge')
    s.click('#publishBuild')
    assert s.at('#anonymousPublish').is_disabled()
    assert s.at('#buildCommands a').filter(has_text='Sign in to get credit').is_visible()
    s.shot('anonymous',False)
    s.at('#publishRights').check()
    before=s.e('G.savedPose()')
    if interrupt:
        s.p.route('**/api/creator/play?id=p-*',lambda r:r.fulfill(status=503,json={'error':'Temporary test outage'}),times=1)
    s.click('#anonymousPublish')
    wait="() => location.search.startsWith('?build=')||!document.querySelector('#buildFeedback').hidden"
    s.p.wait_for_function(wait+"||document.querySelector('#verifyPublication')",polling=200,timeout=60000)
    if interrupt:
        assert s.at('#verifyPublication').is_visible(),s.at('#buildPanel').inner_text()
        assert s.e('!!G.created.primary.draft') and '?draft=' in s.p.url
        assert 'Map check incomplete' in s.at('#buildPanel').inner_text()
        s.shot('awaiting-verification',False)
        s.click('#verifyPublication')
        s.p.wait_for_function(wait,polling=200,timeout=60000)
        h.log('PASS missed readback shows incomplete map check, retains local draft, single POST')
    assert s.e("location.search.startsWith('?build=')"),s.at('#buildPanel').inner_text()
    assert s.e('!!G && !G.created.primary.draft')
    # Still outside in the same car. No timer or extra catalog fetch should
    # be needed to see the newly confirmed boundary in this browser.
    assert s.e('G.created.nearestBuilt()?.meta?.id===G.created.primary.place.id')
    after=s.e('G.savedPose()')
    assert before==after,(before,after)
    assert s.at('#buildMode').is_visible()
    assert s.at('#globe').get_attribute('aria-label')=='Open map'
    assert not s.e('G.created.primary.place.by') and s.e('G.created.primary.place.own')
    assert not s.steps and s.writes.count('/api/creator/publish')==1
    s.shot('published',False)
    s.click('#closeBuildPanel')
    h.log('PASS uncredited guest publish, no reload, exact motion and vehicle identity retained')
    return s.e('G.created.primary.place.id')
class Mirror:
    # Source is an unmodified signed-out GET. Catalog and /play carried
    # identical place metadata. No POST, reseeding, reservation or link jump.
    def __init__(self,s):
        self.catalog=0;self.files=0
        self.fail=False
        def places(r):
            self.catalog+=1
            reply={'places':[saved['place']],'notices':[],'seq':217,'now':saved['place']['created']}
            if 'since=217' in r.request.url:reply={'seq':217,'unchanged':True}
            r.fulfill(json=reply,headers={'Cache-Control':'private, no-store'})
        def read(r):
            self.files+=1
            assert r.request.method=='GET'
            if self.fail:r.fulfill(status=503,json={'error':'Temporary availability check'})
            else:r.fulfill(body=source.read_bytes(),content_type='application/json',headers={'Cache-Control':'private, no-store'})
        s.ctx.route('**/api/creator/catalog*',places)
        s.ctx.route('**/api/creator/play?id='+saved['place']['id'],read)

def depart(s,reload=False):
    if reload:
        s.p.reload(wait_until='domcontentloaded',timeout=200000)
        s.ready()
    else:s.main('/?area=MMA-STORTORGET&qa=owner')
    start(s)
    where=s.e('G.where()')
    h.log('City entry',where)
    assert abs(where[0]-121)<.1 and abs(where[1]-273)<.1,where
    assert not s.e("indexedDB.databases().then(d=>d.some(x=>x.name==='base-reality.creator'))") or not j.values(s)
    assert not s.e('G.created.primary')
    assert '?build=' not in s.p.url and '?draft=' not in s.p.url

def approach(s,north=False):
    route=[[149,245],[153,239],[291,237],[309,231],[319,223],[351,167],[351,165],[351,163],[351,157],[351,129],[349,127],[327,9],[327,-5],[325,-7],[349,-21],[405,-37],[415,-35],[539,-63],[719,-85],[801,-81],[875,-73],[891,-43],[923,-31],[1159,-74]]
    route+=[[1247,-390],[1271,-414]] if north else [[1287,-286]]
    total=0
    for goal in route:
        path=s.e('p=>G.road(p)',goal)
        if os.getenv('QA_PATH'):h.log('Segment',goal,round(path['m'],2),round(path['remaining'],2))
        assert path['step']<.25 and path['remaining']<.45,(goal,path,s.e('G.where()'))
        total+=path['m']
    h.log('PASS approach from Stortorget on foot via signed edge',round(total,1),'m',s.e('G.where()'),'north' if north else 'south')
    assert not s.e('!!G.created.current')
    assert total>1200

def check_scene(s,published,north=False):
    s.p.wait_for_function('() => {G.advance();return G.nearby().some(a=>a[0])}',polling=160,timeout=140000)
    if north:
        walk(s,[7,-47],1)
        s.e('G.lookAt([-12,-41])')
    else:
        walk(s,[14,4],1)
        s.e('G.lookAt([-5,-18])')
    info=s.e('G.details()')
    h.log('On approach',info)
    assert info['regional'] and info['authored'] and info['visible'] and not info['preview']
    assert info['collision'][:2]==['published','published']
    assert info['topology'][:3]==[4,20,1]
    assert s.e('G.created.current.place.id')==published and not s.e('G.created.current.place.own')
    assert s.e('G.created.current.pkg')==saved['package']
    assert s.e('G.created.current.street.doors.length')==1
    assert s.e('G.actor().actors.filter(a=>a.root.visible&&a.root.parent===G.actor().group&&a.root.children.length).map(a=>a.o.id)')==['litter','frakt']
    assert len(s.e('G.nearby()'))==1
    s.shot('approach-'+('north' if north else 'south'))
    h.log('PASS same verified package, live facade, doorway, props and wall collisions')
    assert not s.steps and not any(p.startswith('/api/creator/') for p in s.writes)

def door(s,north=False):
    if not north:
        walk(s,[13.6,-10],0)
        walk(s,[7,-47],0)
    walk(s,[.94,-47.34],0)
    s.e('G.lookAt([.96,-39])')
    assert s.at('#primaryHint').inner_text()=='Open door',s.e('G.status()')
    s.click('#primaryHint')
    s.e('G.dt(40,26)')
    def forward(n):
        pos,inside=s.e('n=>{G.keys.add("KeyW");G.dt(35,n);G.keys.clear();G.dt(23,5);return [G.coord(),!!G.walkIn]}',n)
        assert inside,(pos,s.e('G.status()'))
        return pos
    forward(21)
    s.shot('door')
    end=forward(52)
    assert end[1]>-43
    s.shot('room')
    h.log('PASS opened the installed door and walked inside the native approximate room',end)
def pilot(s,north=False,fault=False):
    seen=[]
    threads=[]
    s.p.on('worker',lambda w:threads.append(urlparse(w.url).path))
    def intercept(req):
        if '/api/creator/play?' in req.url:
            assert req.headers.get('x-br-readback')=='1' and req.headers.get('x-br-test')=='1'
            seen.append(req.method)
    s.ctx.on('request',intercept)
    if fault:
        s.p.route('**/api/creator/play?id=*',lambda r:r.fulfill(status=503,json={'error':'Temporary outage'}),times=1)
    s.main('/?qa=owner&drive=existing'+('&from=north' if north else ''))
    info=start(s)
    assert info['driving'] and not info['authored'],info
    before=s.e('G.launched()')
    s.p.wait_for_function('() => {G.advance();return G.nearby().some(a=>a[0])}',polling=160,timeout=50000)
    assert before==s.e('G.savedPose()')
    path=s.e('q=>G.gas(1,q,340)',-46 if north else 4)
    h.log('approach drive',path)
    assert path['inside'] and path['body'] and path['flips']==1 and path['n']<340 and not path['alt'],path
    assert s.e('G.details().collision')[:2]==['published','published']
    assert s.e('G.created.current.pkg')==saved['package']
    assert s.e('G.created.current.place')==saved['place']
    assert seen==['GET']*(2 if fault else 1) and not s.writes and not s.steps and not s.bad
    assert '/check-street.js' in threads,threads
    h.log('PASS started a public validation worker without loading private data')
    s.e('G.dt(20,7)')
    s.shot('pilot-north' if north else 'pilot-south')
    h.log('PASS drive through the ordinary index and public snapshot',len(seen),'GETs including',int(fault),'simulated failures')
def release_pair(s,visitor):
    # No probes, game hooks, clock replacement, routing overrides, or
    # position setters. Use the actual compiled game in both contexts.
    assert s.release and visitor.release
    reads=[]
    def count(req):
        if '/api/creator/play?' in req.url:
            assert req.method=='GET' and 'x-br-readback' not in req.headers
            reads.append(req.url)
    visitor.ctx.on('request',count)
    s.main('/?qa=owner')
    j.open_build(s)
    s.file('#uploadBuild',raw)
    s.at('#confirmPreview').wait_for()
    h.confirm(s)
    j.play(s)
    assert s.e("typeof G==='undefined' && typeof stepGame==='undefined'")
    s.shot('release-private',False)
    s.click('#buildBadge')
    s.click('#publishBuild')
    assert s.at('#anonymousPublish').is_disabled()
    # Both browsers share two software rendering cores. Background the idle app
    # like an Android tab while its neighbour is using the renderer.
    def lifecycle(tab):
        session=tab.ctx.new_cdp_session(tab.p)
        def apply(value):
            if value=='active':tab.p.bring_to_front()
            session.send('Page.setWebLifecycleState',{'state':value})
        return apply
    source_tab=lifecycle(s)
    visitor.p.bring_to_front()
    source_tab('frozen')
    visitor.main('/?qa=owner&drive=arrival',ready=False)
    visitor.p.wait_for_function("() => document.getElementById('loadingScreen')?.hidden || document.querySelector('#loadPhase')?.textContent.includes('problem')",polling=400,timeout=590000)
    assert visitor.e("document.getElementById('loadingScreen').hidden")
    h.log('Visitor reached the unbuilt road')
    assert visitor.e("typeof G==='undefined' && typeof stepGame==='undefined'")
    visitor.at('#speed').wait_for()
    assert visitor.at('#buildBadge').is_hidden() and not reads
    visitor.shot('release-before',False)
    other_tab=lifecycle(visitor)
    other_tab('frozen')
    source_tab('active')
    s.at('#publishRights').check()
    s.click('#anonymousPublish')
    s.p.wait_for_function("""() => location.search.startsWith('?build=')||
      document.querySelector('#verifyPublication')||!document.querySelector('#buildFeedback').hidden""",polling=250,timeout=140000)
    assert s.e("location.search.startsWith('?build=')"),s.at('#buildPanel').inner_text()
    assert s.writes.count('/api/creator/publish')==1
    s.shot('release-published',False)
    assert not s.bad and not s.steps
    source_tab('frozen')
    other_tab('active')
    deadline=time.monotonic()+145
    while not reads and time.monotonic()<deadline:visitor.p.wait_for_timeout(600)
    assert len(reads)==1,reads
    assert visitor.at('#buildBadge').is_hidden()
    s.p.close()
    h.log('Observed committed area via the existing browser on foreground return')
    visitor.p.wait_for_timeout(2900)
    visitor.shot('release-after',False)
    rect=visitor.at('#moveStick').bounding_box()
    x=rect['x']+rect['width']/2
    y=rect['y']+rect['height']/2
    touch=visitor.ctx.new_cdp_session(visitor.p)
    def finger(event,offset=0):
        touch.send('Input.dispatchTouchEvent',dict(type='touch'+event,touchPoints=[] if event=='End' else [dict(id=1,x=x,y=y+offset)]))
    finger('Start')
    finger('Move',-64)
    try:visitor.at('#buildBadge').wait_for(timeout=260000)
    finally:finger('End')
    assert 'Share place' in visitor.at('#buildBadge').inner_text()
    visitor.shot('release-drive',False)
    visitor.click('#buildBadge')
    assert 'Västkustvägen' in visitor.at('#buildPanel').inner_text()
    assert 'Version history' not in visitor.at('#buildPanel').inner_text()
    assert not visitor.bad and not visitor.steps and not visitor.writes
    h.log('PASS uninstrumented release pair, actual picker, isolated anonymous publication, independent cold approach using a real touch drag, no owner tools')
def combined(s):
    # The city kit runner writes into a private, disposable directory.
    content=(Path(os.environ['BR_TEST_FIXTURES'])/'centre.br.json').read_bytes()
    expected=json.loads(content)['chunks']
    s.main('/?qa=owner')
    j.open_build(s)
    s.file('#uploadBuild',content)
    s.at('#confirmPreview').wait_for()
    h.confirm(s)
    j.play(s)
    assert s.e('!!G.created.previewPlan()&&G.created.primary.area.parts.size')==len(expected)
    before=s.e('[G.player.x,G.player.z]')
    s.click('#buildBadge')
    s.click('#publishBuild')
    assert s.at('#anonymousPublish').is_disabled()
    s.at('#publishRights').check()
    s.click('#anonymousPublish')
    s.p.wait_for_function("""() => location.search.startsWith('?build=')||
      document.querySelector('#verifyPublication')||!document.querySelector('#buildFeedback').hidden""",polling=250,timeout=140000)
    assert s.e("location.search.startsWith('?build=')"),s.at('#buildPanel').inner_text()
    assert s.e("!G.created.previewPlan()&&!G.created.primary.draft&&G.created.current.place.anonymous")
    assert s.e('[G.player.x,G.player.z]')==before
    assert s.e('Array.from(G.created.primary.area.parts.values(),p=>[p.place.ordinal,!!p.place.draft,!!p.place.by,p.place.batch===G.created.primary.place.id])')==[[i,False,False,True] for i in range(len(expected))]
    assert not s.bad and not s.steps and s.writes.count('/api/creator/publish-city')==1
    s.shot('combined',False)
    h.log('PASS guest combined kit, all',len(expected),'parts verified and promoted under one ID without a jump or credit')
def incomplete_signin(s):
    upload(s)
    s.click('#buildBadge')
    s.click('#publishBuild')
    sign=s.at('#buildCommands a').filter(has_text='Sign in to get credit')
    from urllib.parse import parse_qs
    ret=parse_qs(urlparse(sign.get_attribute('href')).query)['return_to'][0]
    assert ret.startswith('/?draft=') and ret.endswith('&publish=1')
    s.p.route('**/signin-with-chatgpt*',lambda r:r.fulfill(content_type='text/html',body='<script>location.replace('+json.dumps(ret)+')</script>'))
    s.click(sign)
    s.p.wait_for_url('**/*publish=1',wait_until='domcontentloaded',timeout=120000)
    s.ready()
    s.at('#anonymousPublish').wait_for()
    assert s.at('#anonymousPublish').is_disabled()
    s.click('#buildBody .area-details summary')
    target=s.at('#buildBody a').filter(has_text='Open Build in browser').get_attribute('href')
    assert 'create=area' in target and 'draft=' not in target and 'key' not in target
    assert s.e('!!G.created.primary.draft')
    assert s.e('G.created.primary.pkg')==json.loads(raw)
    assert not s.steps and '/api/creator/publish' not in s.writes
    s.shot('sign-in-return',False)
    h.log('PASS incomplete sign-in returns to anonymous option, external Build handoff, identical private package and no publish')
def original(s):
    m=Mirror(s)
    depart(s)
    approach(s)
    check_scene(s,saved['place']['id'])
    door(s)
    assert m.files==1
    depart(s,True)
    approach(s,True)
    check_scene(s,saved['place']['id'],True)
    assert m.files==2
    h.log('PASS cold and reload original GET-only public edition, no upload, no build link')

def owner(s):
    upload(s)
    s.e('G.lookAt([-8,-22])')
    s.shot('facade')
    walk(s,[18.2,38],1)
    assert s.at('#buildBadge').is_visible()
    map_check(s,True)
    walk(s,[14,4],1)
    walk(s,[18.2,38],1)
    walk(s,[14,4],1)
    car(s)
def run(s):
    owner(s)
    publish(s)
    map_check(s,False)
    map_check(s,False,True)
    assert not s.bad
def pair(s,c):
    owner(s)
    # This profile stays signed out with no local drafts and never receives
    # a build link, credential, synthetic spawn, or the private payload.
    reads=[]
    def inspect(r):
        if '/api/creator/' in r.url:reads.append(urlparse(r.url).path)
        assert 'x-br-edit' not in r.headers
    c.ctx.on('request',inspect)
    depart(c)
    approach(c)
    check="""fetch('/api/creator/catalog',{headers:{'X-Junction':'16'}}).then(r=>r.json()).then(data=>data.places.map(p=>p.id))"""
    catalog=c.e(check)
    assert not c.e('G.nearby().length') and not any(i.startswith('p-') for i in catalog)
    assert '/api/creator/play' not in reads
    assert not any('/publish' in x for x in s.writes) and not s.unsafe and not s.steps
    h.log('PASS no pre-publication download, ID, credit, scene or local file in second profile')
    before=c.e('G.savedPose()')
    s.p.bring_to_front()
    link=publish(s,True)
    c.p.bring_to_front()
    # Do not signal a manual refresh. Wait for the ordinary active-game poll.
    t=time.monotonic()
    c.p.wait_for_function('() => {G.advance();return G.nearby().some(a=>a[0])}',polling=200,timeout=80000)
    assert before==c.e('G.savedPose()') and '?build=' not in c.p.url
    assert reads.count('/api/creator/play')==1
    h.log('PASS live session discovered a new release, no movement/reset or map reload',round(time.monotonic()-t,1),'s')
    check_scene(c,link)
    door(c)
    s.p.bring_to_front()
    map_check(s,False)
    map_check(s,False,True)
    path=s.e('G.gas(1,-16)')
    assert path['body'] and path['flips']==1 and path['inside'] and not s.e('G.details().preview')
    h.log('PASS post-publication drive back in the same car')
    c.p.bring_to_front()
    depart(c,True)
    approach(c,True)
    check_scene(c,link,True)
    assert not s.bad and not c.bad
    h.log('PASS independent user cold versus warm approach, reload from the other direction')
if __name__=='__main__':
    with h.sync_playwright() as pw:
        h.pw=pw
        def launch():return pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-accelerated-2d-canvas','--disable-gpu-rasterization'])
        browser=launch()
        h.worker=h.Worker()
        case=os.getenv('BR_CASE','owner')
        live=case=='release'
        if live:h.stepper="()=>{}"
        else:h.app=h.instrument(probe)
        s=interim.profile(browser,live or case in ('owner','pair','combined','signin'),live)
        try:
            if case=='mirror':original(s)
            elif case=='combined':combined(s)
            elif case=='signin':incomplete_signin(s)
            elif case in ('south','north'):pilot(s,case=='north',case=='south')
            elif case in ('pair','release'):
                # Fully independent Chromium instances for the release check.
                # This also keeps SwiftShader command queues independent.
                second=launch() if live else browser
                c=interim.profile(second,False,live)
                try:(release_pair if live else pair)(s,c)
                finally:
                    c.close()
                    if second is not browser:second.close()
            else:run(s)
        except Exception:
            s.report()
            raise
        finally:s.close();h.worker.close();browser.close()
