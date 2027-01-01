"""Real, offline Chromium IndexedDB checks. No hosted endpoints or accounts."""
import gzip
import io
import os
import shutil
import subprocess
import zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[2]
SOURCE="""
export * from './src/creator/build-saves.js'
export {areaVersions,groupDrafts,previewName,revisionTarget} from './src/creator/build-path.js'
export {checkPackage} from './src/creator/contract.js'
export {siteFor,selectionKey} from './src/creator/site.js'
export {template,sampleSelections} from './src/creator/examples.js'
export {proposeCity,verifyPlan} from './src/creator/city-plan.js'
"""
BUNDLE=subprocess.check_output([ROOT/'node_modules/.bin/esbuild','--bundle','--global-name=S',
    '--minify','--loader:.gz=binary','--loader:.zip=binary'],input=SOURCE.encode(),cwd=ROOT)
ZIP=io.BytesIO()
with zipfile.ZipFile(ZIP,'w') as archive:
    archive.writestr('site.json','{"fixture":"private"}')
    archive.writestr('binary',bytes(range(256))*1024)

# Direct storage operations here reproduce the old v1 schema, including the
# exact read/filter path used by an older client following a rollback.
HELPERS="""async()=>{
  window.expect=(test,why)=>{if(!test)throw Error(why)}
  window.rejects=async(fn,name)=>{
    try{await fn()}catch(e){if(e.name===name)return;throw e}
    throw Error('Expected '+name)
  }
  window.v60=rows=>new Promise((yes,no)=>{
    const db=indexedDB.open('base-reality.creator',1)
    db.onupgradeneeded=()=>db.result.createObjectStore('builds',{keyPath:'id'})
    db.onerror=()=>no(db.error)
    db.onsuccess=()=>{
      const tx=db.result.transaction('builds',rows?'readwrite':'readonly')
      const store=tx.objectStore('builds')
      for(const row of rows||[])store.add(row)
      const req=store.getAll()
      tx.oncomplete=()=>{db.result.close();yes(req.result)}
      tx.onabort=()=>no(tx.error)
    }
  })
  window.atlas=await (await fetch('/registry')).json()
  window.site=S.siteFor(atlas,S.sampleSelections.husavik)
  const basis={source:'a'.repeat(64),renderer:'b'.repeat(64),schema:'c'.repeat(64)}
  window.pkg=S.checkPackage({...S.template(site),basis},site).package
  window.meta={name:pkg.name,filename:'kit.zip',selection:site.selection,basis,mapPin:site.pin,
    release:'fixture',version:pkg.format,scope:'block',area:3600,ring:site.ring,pin:site.mark,region:'IS',
    date:2000,until:86402000}
  window.bytes=new Uint8Array(await (await fetch('/kit')).arrayBuffer())
  window.same=async(meta,expected)=>{
    const zip=await S.kitBytes(meta),actual=new Uint8Array(await zip.arrayBuffer())
    return zip instanceof Blob&&zip.type==='application/zip'&&actual.length===expected.length&&
      actual.every((v,i)=>v===expected[i])
  }
}"""
LEGACY="""async()=>{
  const city={id:'658225',name:'Helsinki',ll:[24.93545,60.16952]}
  const {plan}=await S.proposeCity(atlas,city)
  const ids=plan.chunks.map((_,i)=>'4-part-'+i)
  const old=[
    {id:'1-old',date:10,name:pkg.name,selection:pkg.selection,package:pkg,raw:JSON.stringify(pkg)},
    {id:'2-fix',date:11,error:'Repair',step:'json.invalid',raw:'private bytes'},
    {id:'3-city',date:12,cityPlan:plan,ids,raw:new Blob(['private city'])},
    ...ids.map((id,i)=>({id,cityRoot:'3-city',package:{selection:plan.chunks[i]}})),
    {id:'kit/'+S.selectionKey(site.selection),kit:true,name:'Old',selection:site.selection,until:86400001},
    {id:'trial',trial:true},{id:'renew',renewCity:'658225'},{id:'done',progress:true},
    {id:'shared',shared:'published'}
  ]
  await v60(old)
  const rows=await S.recentBuilds()
  expect(rows.length===4&&rows.every(r=>r.legacy)&&rows[0].cityPlan&&rows[1].error,'legacy roots')
  expect(rows.every(r=>!('raw' in r)&&!('package' in r)),'metadata only')
  expect((await S.matchKit(pkg)).legacy,'old receipt')
  expect(await (await S.drafts('get','3-city')).raw.text()==='private city','legacy blob')
  expect((await S.drafts('get','2-fix')).raw==='private bytes','legacy repair')
  expect((await S.drafts()).length===old.length,'legacy getAll contract')
  expect((await S.drafts('get','1-old')).raw===JSON.stringify(pkg),'legacy bytes')
  const kit=await S.saveKit({...meta,selection:undefined,scope:plan.scale,expectedPlan:plan},bytes)
  // Use real verified plans with only the metadata that survives the
  // checker. This exercises attribution, not city geometry validation.
  function returned(plan){
    const checked=S.verifyPlan(atlas,plan)
    return {plan:checked.plan,chunks:checked.sites.map(s=>({selection:{...s.selection},pin:s.pin,basis:{...pkg.basis}}))}
  }
  const verified=returned(plan)
  expect((await S.matchKit(verified)).id===kit.id,'verified city')
  const district=await S.proposeCity(atlas,city,{scale:'district',district:'Kluuvi'})
  expect(await S.matchKit(returned(district.plan))===null,'wrong district')
  for(const change of [p=>p.plan.chunks.reverse(),p=>p.plan.name+=' West',p=>p.chunks.pop(),
      p=>p.chunks.at(-1).selection.lon++,p=>p.chunks.at(-1).pin='other',p=>p.chunks.at(-1).basis.schema='f'.repeat(64)]){
    const altered=structuredClone(verified)
    change(altered)
    expect(await S.matchKit(altered)===null,'plan or final chunk mismatch')
  }
  const newer=await S.saveKit({...meta,selection:undefined,scope:'district',expectedPlan:district.plan},bytes)
  expect((await S.matchKit(returned(district.plan))).id===newer.id,'verified district')
}"""
ISSUE="""async()=>{
  const build=S.newBuildId()
  const a=await S.saveKit({...meta,build},bytes)
  const b=await S.saveKit({...meta,date:2050},bytes.subarray(40))
  expect(a.id==='saved/'+build&&a.build!==b.build&&/^[0-9a-f]{32}$/.test(b.build),'independent builds')
  expect((await S.matchKit(pkg)).id===b.id&&(await S.matchKit(pkg,build)).id===a.id,'most recent and preferred')
  expect(await S.matchKit(pkg,null,null,true)===null,'unattributed duplicate keeps both private returns')
  expect((await S.matchKit(pkg,build,null,true)).id===a.id,'explicit older kit')
  expect((await S.matchKit({...pkg,name:'Changed',selection:{...pkg.selection,lon:-1}}))===null,'other place')
  expect(!S.matchesKit(a,{...pkg,pin:'another'}),'map version')
  expect(!S.matchesKit(a,{...pkg,basis:{...pkg.basis,source:'f'.repeat(64)}}),'basis')
  const update={id:'current',revision:2}
  const patched=S.checkPackage({...pkg,update},site).package
  const revision=await S.saveKit({...meta,edit:update.id,revision:update.revision,date:3000},bytes)
  expect((await S.matchKit(patched,build)).id===revision.id,'update identity')
  expect(await S.matchKit({...patched,update:{...update,revision:1}})===null,'other revision')
  await rejects(()=>S.saveKit({...meta,build},bytes.subarray(20)),'ConstraintError')
  expect(await same(a,bytes)&&await same(b,bytes.subarray(40)),'ZIP byte identity')
  const id='fresh'
  await S.drafts('batch',[{...meta,build,attempt:S.newBuildId(),id,raw:JSON.stringify(pkg),package:pkg,date:4000}])
  expect(!(await S.drafts('get',id)).playable,'no optimistic success')
  const rows=await S.recentBuilds()
  expect(rows[0].id===id&&!rows[0].raw&&!rows[0].package&&rows[0].attempt,'latest draft')
  return [a,b]
}"""
REOPEN="""async([a,b])=>{
  expect(await same(a,bytes)&&await same(b,bytes.subarray(40)),'ZIPs survive reload')
  const d=await S.drafts('get','fresh')
  expect(d.playable&&d.resumed&&!d.shared&&d.raw===JSON.stringify(pkg),'independent tab updates')
  await S.markBuild('fresh',{playable:false,raw:'stale',build:'stale'})
  const rows=await S.recentBuilds()
  expect(rows[0].playable&&rows[0].build===a.build,'late update')
  const all=await v60()
  const items=all.filter(d=>!d.cityRoot&&!d.kit&&!d.shared)
  expect(all.filter(d=>d.kit).length===1&&items.every(d=>!d.summary&&!d.zip),'V60 rollback')
  const plan=rows.find(r=>r.cityPlan).cityPlan
  const ids=plan.chunks.map((_,i)=>'first-chunk-'+i)
  const root={id:'new-city',cityPlan:plan,build:S.newBuildId(),ids,raw:new Blob(['original'])}
  await S.drafts('batch',[root,...ids.map(id=>({id,cityRoot:root.id,package:{name:id}}))])
  const api=IDBObjectStore.prototype,read=api.get,allRows=api.getAll
  let gets=0,ranges=0
  api.get=function(...args){gets++;return read.apply(this,args)}
  api.getAll=function(range){
    expect(range&&!range.includes('~zip/'+a.build)&&!range.includes(ids[0])&&!range.includes('4-part-0')&&!range.includes('fresh'),'bounded read')
    ranges++
    return allRows.call(this,range)
  }
  try{
    const recent=await S.recentBuilds()
    expect(recent.length===rows.length+1&&recent.find(r=>r.id===root.id)?.ids.length===5,'new city')
    expect(gets===0&&ranges===1,'listing read a file, ZIP, or city chunk')
  }finally{api.get=read;api.getAll=allRows}
  api.get=function(key){
    expect(key==='saved/index/1-old','opening a saved area reread the large package')
    return read.call(this,key)
  }
  try{await S.rememberDraft('1-old')}finally{api.get=read}
  const picked=(await S.recentBuilds())[0],untouched=await S.drafts('get','1-old')
  expect(picked.id==='1-old'&&picked.date===10&&picked.resumed,'restore by activity without changing revision time')
  expect(!untouched.lastWorked&&untouched.raw===JSON.stringify(pkg),'legacy bytes stay on the original row')
  const oldPicker={preferredOnly:true,raw:'never copy',name:'other',resumed:true}
  const scoped=S.revisionTarget({...oldPicker,...root})
  expect(!scoped.preferredOnly&&scoped.expectedPlan===plan&&!scoped.raw&&scoped.revisionOf===root.id,'V39 revision keeps the full plan')
  const one=S.revisionTarget({...oldPicker,id:'old-place',package:pkg})
  expect(!one.preferredOnly&&!one.expectedPlan&&one.selection===pkg.selection,'single-area revision keeps the original selection')
  expect(S.revisionTarget({...oldPicker,...scoped,id:'another'}).revisionOf===root.id,'choose another keeps original revision')
  const previous={id:'earlier',date:3400,build:a.build,pin:[0,0],playable:true}
  await S.drafts('put',previous)
  const ready=S.groupDrafts([a,previous,{...previous,id:'older'}])
  expect(ready.newest===previous&&ready.markers.length===1&&!ready.started.length,'one playable marker over prior kit')
  const doorKit={...a,name:'Street',region:'Street',room:{house:2,entrance:0}}
  const sameStreet=S.groupDrafts([previous,doorKit])
  expect(sameStreet.choices.length===2&&sameStreet.markers.length===1&&!sameStreet.started.length,'street and door kit are distinct')
  expect(S.previewName(doorKit)==='Street · Building 3 · Door 1','entrance kit identifies the selected door')
  const started=S.groupDrafts([{...a,pin:[0,0],ring:[[0,0],[1,1],[1,0]]}])
  expect(started.started.length===1&&!started.markers.length,'single saved yellow outline')
  const stale=S.groupDrafts([{...previous,playable:false,stale:true},a])
  expect(stale.choices.includes(a)&&!stale.markers.length,'stale pin must not conceal a ZIP or show a marker')
  await S.markBuild('fresh',{shared:'public',sharedRev:3})
  await S.markBuild('fresh',{shared:'public',sharedRev:1})
  expect((await S.drafts('get','fresh')).sharedRev===3,'late share acknowledgment')
  await S.markBuild(a.id,{shared:'public',sharedRev:3})
  expect(!(await S.recentBuilds()).some(r=>r.shared||r.trial||r.progress||r.renewCity),'home exclusions')
  expect(!(await S.recentBuilds()).some(r=>r.id===previous.id),'completed build cannot resume an older revision')
  const recovery=await S.recentBuilds({all:true})
  const listed=S.groupDrafts(recovery).choices.map(r=>r.id)
  expect(listed.includes(previous.id)&&listed.includes(a.id),'recover both old revision and kit after publication')
  expect(['trial','renew','done',a.id].every(id=>recovery.some(row=>row.id===id)),'recovery paths')
  expect(recovery.every(r=>!r.shared||r.kit)&&await same(a,bytes),'recover published ZIP only')
}"""
FAILURES="""async()=>{
  const api=IDBObjectStore.prototype,add=api.add,open=IDBFactory.prototype.open
  const pending={id:'pending',pending:true,date:5000,raw:'pending original'}
  await S.drafts('put',pending)
  const before=await v60()
  const abort=api.put
  api.put=function(...args){
    const req=abort.apply(this,args)
    if(args[0].id==='aborted')queueMicrotask(()=>this.transaction.abort())
    return req
  }
  try{
    await rejects(()=>S.drafts('put',{id:'aborted',raw:'aborted'}),'AbortError')
  }finally{api.put=abort}
  expect(!(await S.drafts('get','aborted')),'aborted write')
  let calls=0
  api.add=function(...args){
    if(++calls===2)throw new DOMException('Synthetic quota fault','QuotaExceededError')
    return add.apply(this,args)
  }
  try{
    await rejects(()=>S.saveKit(meta,bytes),'QuotaExceededError')
    calls=0
    await rejects(()=>S.drafts('batch',[{id:'root',ids:['part']},{id:'part',cityRoot:'root'}],'pending'),'QuotaExceededError')
  }finally{api.add=add}
  expect((await v60()).length===before.length,'partial mutation')
  expect((await S.drafts('get','pending')).raw===pending.raw,'failed retry preserved pending')
  await S.drafts('batch',[{id:'retry',raw:pending.raw,date:5001}],'pending')
  expect(!(await S.drafts('get','pending'))&&(await S.drafts('get','retry')).raw===pending.raw,'atomic retry')
  await S.drafts('batch',[{id:'another'}],'1-old')
  expect((await S.drafts('get','1-old')).raw===JSON.stringify(pkg),'never discard old originals')
  const kit=await S.saveKit({...meta,navigation:'local'},bytes,{mark:'one',version:2,opened:100,expires:1000})
  const manual={id:'manual',build:kit.build,package:pkg,navigation:kit.navigation,date:900}
  api.put=function(row){
    if(row.secret?.saved==='manual')throw new DOMException('Synthetic quota fault','QuotaExceededError')
    return abort.call(this,row)
  }
  try{
    await rejects(()=>S.drafts('batch',[manual],null,kit),'QuotaExceededError')
  }finally{api.put=abort}
  expect(!await S.drafts('get',manual.id)&&!(await S.receiver(kit)).saved,'manual interruption keeps the inbox open')
  for(const [id,stamp,ref] of [['old','old','local'],['different','one','other']]){
    expect(!await S.drafts('batch',[{...manual,id,navigation:ref}],null,{...kit,returnMark:stamp}),'never revoke a different key')
    expect(!(await S.receiver(kit)).saved,'original key untouched')
    await S.drafts('delete',id)
  }
  expect(await S.drafts('batch',[manual],null,kit),'matching original closes after commit')
  const row=await S.drafts('get',kit.id)
  expect(row.cleanupPending&&row.returnStage==='saved'&&(await S.receiver(row)).saved==='manual','durable manual cleanup flag')
  await rejects(()=>S.changeReturn(kit,'receive',{draft:{...manual,id:'duplicate'}}),'Error')
  expect(!await S.drafts('get','duplicate'),'delayed delivery did not duplicate the file')
  await S.changeReturn(kit,'release')
  expect(!(await S.receiver(kit))&&!(await S.drafts('get',kit.id)).cleanupPending&&await same(kit,bytes),'release keeps original')
  IDBFactory.prototype.open=()=>{throw new DOMException('Storage off','SecurityError')}
  try{await rejects(()=>S.saveKit(meta,bytes),'SecurityError')}
  finally{IDBFactory.prototype.open=open}
}"""

REMOVE="""async()=>{
  const kit=await S.saveKit({...meta,name:'Same city'},bytes)
  const another=await S.saveKit({...meta,name:'Same city',selection:{...meta.selection,lon:123}},bytes)
  const copy={...kit,id:'oneVersion',kit:false,playable:true,raw:'one'}
  const other={...copy,id:'twoVersions',date:1001,name:'Renamed',raw:'two'}
  await S.drafts('batch',[copy,other])
  const grouped=S.areaVersions([kit,another,copy,other])
  expect(grouped.length===2&&grouped[0].length===3&&grouped[0][0]===copy,'same label, distinct area')
  expect(S.areaVersions([kit,{...another,selection:kit.selection,room:{house:1,entrance:2}}]).length===2,'door slot')
  const ids=['a-first','a-second']
  const root={id:'a-root',ids,cityPlan:{scale:'centre'},date:9000}
  const children=ids.map((id,ordinal)=>({id,cityRoot:root.id,place:{batch:root.id,ordinal}}))
  await S.drafts('batch',[root,...children])
  const api=IDBObjectStore.prototype,remove=api.delete
  api.delete=function(id){if(id===ids[1])throw new DOMException('fault','AbortError');return remove.call(this,id)}
  try{await rejects(()=>S.removeVersion(root),'AbortError')}finally{api.delete=remove}
  expect(await S.drafts('get',ids[0])&&await S.drafts('get',root.id),'aborted delete rolled back')
  await S.removeVersion(root)
  expect(!await S.drafts('get',root.id)&&!await S.drafts('get',ids[1]),'only owned sections deleted')
  await S.removeVersion(copy)
  expect((await S.drafts('get',other.id)).raw==='two'&&await same(kit,bytes),'sibling and ZIP intact')
  await S.markBuild(other.id,{shared:'live',sharedRev:2})
  await rejects(()=>S.removeVersion(other),'Error')
  expect((await S.drafts('get',other.id)).sharedRev===2,'published row protected')
  await S.removeVersion(kit)
  await rejects(()=>S.kitBytes(kit),'Error')
  expect(await same(another,bytes),'distinct same-name kit retained')
}"""

def serve(route):
    path=route.request.url.split('guest.invalid')[-1]
    if path=='/':
        route.fulfill(content_type='text/html',body='<meta charset=utf-8><script src="/saves.js"></script>')
    elif path=='/saves.js':
        route.fulfill(content_type='text/javascript',body=BUNDLE)
    elif path=='/registry':
        route.fulfill(content_type='application/json',body=gzip.decompress((ROOT/'src/creator/registry.gz').read_bytes()))
    elif path=='/kit':
        route.fulfill(content_type='application/zip',body=ZIP.getvalue())
    else:
        route.abort()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or shutil.which('chromium'))
    context=browser.new_context()
    context.route('**/*',serve)
    page=context.new_page()
    page.goto('https://guest.invalid/')
    page.evaluate(HELPERS)
    assert page.evaluate('S.recentBuilds()')==[]
    assert page.evaluate('S.matchKit(pkg)') is None
    page.evaluate(LEGACY)
    print('PASS guest, V60 roots and repair, checked legacy package, Helsinki centre and district')
    receipts=page.evaluate(ISSUE)
    print('PASS independent ZIPs, validated selection, update, basis, duplicate protection')
    other=context.new_page()
    other.goto(page.url)
    # Start on two connections without waiting for either write to finish first.
    page.evaluate("()=>{window.ack=S.markBuild('fresh',{playable:true})}")
    other.evaluate("S.markBuild('fresh',{resumed:true})")
    page.evaluate('ack')
    page.reload()
    page.evaluate(HELPERS)
    page.evaluate(REOPEN,receipts)
    print('PASS tab progress, reload, V60 rollback, metadata listing, recovery, published ZIP only')
    page.evaluate(REMOVE)
    print('PASS stable area grouping, atomic scope, sibling, publication and unrelated ZIP protection')
    page.evaluate(FAILURES)
    print('PASS storage refusal, atomic retry, manual commit, rotated or different returns, original retention')
    context.close()
    browser.close()
