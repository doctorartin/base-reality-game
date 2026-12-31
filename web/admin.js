const el=id=>document.getElementById(id),post='MMA-REACH-NEPTUNIGATAN-1'
function add(parent,tag,text,cls){
 const node=document.createElement(tag);if(cls)node.className=cls
 if(text!=null)node.textContent=text
 parent.append(node);return node
}
function failure(e){el('message').textContent=e.message;el('message').className='bad';window.scrollTo(0,0)}
async function call(path,body){
 const r=await fetch('/api/'+path,{method:body?'POST':'GET',headers:{'X-Junction':'16','Content-Type':'application/json'},body:JSON.stringify(body)})
 if(r.status===401)el('login').hidden=false
 const data=await r.json();if(!r.ok)throw Error(data.error||'Try again')
 return data
}
function table(id,header,rows){
 const parent=el(id);parent.replaceChildren()
 const t=add(parent,'table'),head=add(t,'tr')
 for(const name of header)add(head,'th',name)
 for(const values of rows){
   const tr=add(t,'tr')
   for(const v of values){
     const td=add(tr,'td')
     if(typeof v==='function')v(td);else td.textContent=v
   }
 }
 if(!rows.length)add(parent,'p','No activity in this period.')
}
function metrics(id,stats,names){
 const parent=el(id);parent.replaceChildren()
 for(const [key,name] of Object.entries(names)){
   const row=stats.find(s=>s.kind===key),card=add(parent,'div',null,'metric')
   add(card,'span',name);add(card,'b',row?.people||0);add(card,'small',(row?.total||0)+' events')
 }
}
function showLive(data){
 el('live').textContent=data?.browsers??'—'
}
async function liveTick(){
 if(document.hidden||el('dash').hidden)return
 try{showLive(await call('live'))}catch{showLive(null)}
}
setInterval(liveTick,30000)
document.addEventListener('visibilitychange',liveTick)
function controlTable(id,title,dimension,names,rows){
 const result=[]
 for(const [key,name] of Object.entries(names)){
   const r=rows.find(row=>row.dimension===dimension&&row.bucket===key)
   if(!r&&['unknown','pen'].includes(key))continue
   result.push([name,r?.browsers||0,r?.moved||0,r?.maps||0,r?.expands||0,r?.helps||0,(r?.activeSeconds/60||0).toFixed(2)])
 }
 table(id,[title,'Browser IDs','Moved','Map opened','Expand the map','Help','Active min'],result)
}
function gameplay({live,engagement:e,discovery,health,controls=[]}){
 showLive(live)
 controlTable('platforms','Platform','platform',{desktop:'Desktop',mobile:'Mobile',unknown:'Unknown'},controls)
 controlTable('inputs','Active input','input',{keyboard:'Keyboard',mouse:'Mouse',touch:'Touch',pen:'Pen'},controls)
 const cards=el('engagement');cards.replaceChildren()
 for(const [label,value] of [
   ['Reporting browsers',e.players],['Active 15s+',e.active],['Active 1 min+',e.minute],['Active 5 min+',e.five],
   ['Avg min / browser',e.players?((e.ticks||0)/4/e.players).toFixed(1):'—'],['Played on 2+ days',e.repeatPlayers]
 ]){
   const card=add(cards,'div',null,'metric')
   add(card,'span',label);add(card,'b',value??0)
 }
 const panel=el('discovery');panel.replaceChildren()
 const labels={map:'Opened map',vault:'Used parkour',hug:'Hugged someone',attack:'Attacked someone',object:'Interacted with scenery',search:'Searched for loot',dodge:'Dodged fire',aim:'Aimed',shoot:'Fired a weapon',tag:'Drew a tag',pet:'Petted the dog',sit:'Sat down',bike:'Rode a bike',drive:'Drove a vehicle',interior:'Entered a building',roof:'Reached a roof'}
 if(!e.players)add(panel,'p','Waiting for gameplay reports.')
 else for(const [n,label] of Object.entries(labels).map(([key,label])=>[discovery.find(r=>r.kind==='found_'+key)?.people||0,label]).sort((a,b)=>a[0]-b[0])){
   const row=add(panel,'div'),pct=n/e.players*100
   add(row,'small',n+' / '+e.players+' · '+Math.round(pct)+'%')
   add(row,'strong',label)
   add(add(row,'div',null,'bar'),'div').style.width=pct+'%'
 }
 const issues={frame:'Frame failed',audio:'Audio disabled after error',error:'Script error',rejection:'Unhandled promise',gpu:'Graphics context lost',restored:'Graphics restored',stopped:'No frame for 4s+',gap:'Frame gap over 2s',slow:'Below 15 FPS for 8s'}
 table('health',['Latest UTC','Signal','Build and mode','Browsers','Reports'],health.map(r=>[
   new Date(r.latest).toISOString().slice(0,19).replace('T',' '),issues[r.kind.slice(7)]||r.kind,r.area,r.people,r.total]))
}
function firstMinutes(rows=[]){
  const summary=el('loopMetrics')
  summary.replaceChildren()
  const top=rows.find(row=>!row.bucket)
  const pct=(n,d)=>d?(100*n/d).toFixed(1)+'%':'—'
  const stage=(n,d)=>n+' · '+pct(n,d)
  const per=r=>r.browsers?(r.newcomers/r.browsers).toFixed(3):'—'
  const time=r=>r.medianMs==null?'—':(r.medianMs/1000).toFixed(1)+' s'
  const ratio=(n,d)=>n+' / '+d
  const label=r=>td=>{
    if(!r.bucket){add(td,'strong','All visits');return}
    const [city,device,build,arm]=r.bucket.split('/')
    const name=city==='malmo'?'Malmö':'Stockholm'
    add(td,'strong',name+' · '+device)
    add(td,'small',build+' · '+arm)
  }
  if(!top)add(summary,'p','No eligible visits in this period.')
  else for(const [name,value,detail] of [
    ['New active referrals per active browser',per(top),ratio(top.newcomers,top.browsers)+' browser IDs'],
    ['First interaction',time(top),'Median across '+top.interacted+' visits with an action'],
    ['Three actions in 3 min',pct(top.triple,top.mature),ratio(top.triple,top.mature)+' eligible visits']
  ]){
    const card=add(summary,'div',null,'metric')
    add(card,'span',name);add(card,'b',value);add(card,'small',detail)
  }
  const render=(id,head,format)=>{
    el(id).hidden=!top
    if(top)table(id,['Entry',...head],rows.map(r=>[label(r),...format(r)]))
  }
  render('loopPlay',['Visits','Ready','Active','New / active IDs','Per active ID','Acted','Median','3 in 3 min'],
    r=>[r.visits,stage(r.ready,r.visits),stage(r.active,r.ready),ratio(r.newcomers,r.browsers),per(r),
        stage(r.interacted,r.ready),time(r),ratio(r.triple,r.mature)+' · '+pct(r.triple,r.mature)])
  render('loopCue',['Ready','Shown','Tapped','Returned or copied','Friend arrived','Ready to play','Active','Reshared'],
    r=>[r.ready,stage(r.prompted,r.ready),stage(r.tapped,r.prompted),stage(r.completed,r.tapped),stage(r.opened,r.completed),
        stage(r.played,r.opened),stage(r.activated,r.played),stage(r.reshared,r.activated)])
  render('loopLinks',['Taps','Sheet returns','Copies','Links opened by others'],
    r=>[r.taps,stage(r.sheetReturns,r.taps),stage(r.copies,r.taps),stage(r.linked,r.taps)])
  render('loopFriends',['Tagged arrivals','Game ready','Active','Reshared'],
    r=>[r.arrivals,stage(r.friendReady,r.arrivals),stage(r.friendActive,r.friendReady),stage(r.friendReshare,r.friendActive)])
}
const playerReports=globalThis.ownerInsights?.({el,add,call,table})
async function refresh(){
 const date='from='+el('from').value+'&to='+el('to').value
 const report=await call('admin?'+date)
 const {stats,daily,places,funnel,recent,from,to}=report
 const creators=report.creator
 playerReports?.load(from,to)
 globalThis.replayDesk?.load(from,to)
 table('creatorFunnel',['Type','Kits','Legacy uploads','Published','Updates','Rollbacks'],(creators?.groups||[]).map(row=>[
   row.category==='area'?'Areas':'Interiors',row.kits,row.uploads,row.published,row.updates,row.rollbacks]))
 table('creatorReports',['UTC','Revision','Report','Inspect'],[...(creators?.reports||[]),...(creators?.uncredited||[])].map(row=>[
   new Date(row.created).toISOString().slice(0,16).replace('T',' '),row.rev,row.reason||'Anonymous submission',td=>{
     const a=add(td,'a','Open build')
     a.href='/?build='+encodeURIComponent(row.id);a.target='_blank';a.rel='noopener'
     if(row.guest){
       if(row.held)a.remove()
       const action=add(td,'button',row.held?'Restore area':'Hide area')
       action.onclick=async()=>{
         if(!confirm((row.held?'Restore':'Hide')+' this entire submission? History and ownership stay intact.'))return
         action.disabled=true
         try{await call('creator/moderate?id='+encodeURIComponent(row.id),{hide:!row.held});await refresh()}
         catch(e){failure(e);action.disabled=false}
       }
       if(row.held)return
     }
     const history=add(td,'button','Versions')
     history.onclick=async()=>{
       history.disabled=true
       try{
         const {versions}=await call('creator/history?id='+encodeURIComponent(row.id))
         td.replaceChildren(a)
         for(const v of versions.slice(1)){
           const back=add(td,'button','Restore v'+v.rev)
           back.onclick=async()=>{
             if(!confirm('Restore v'+v.rev+' of '+v.name+' on the same link?'))return
             try{await call('creator/rollback?id='+encodeURIComponent(row.id),{to:v.rev,revision:versions[0].rev});await refresh()}catch(e){failure(e)}
           }
         }
         if(versions.length<2)add(td,'span',' No earlier versions')
       }catch(e){failure(e)}
     }
   }]))
 gameplay(report)
 firstMinutes(report.loop)
 metrics('challenges',stats,{challenge_complete:'Verified finishes',challenge_retry:'Chose Retry',challenge_friend_moved:'Friends who moved'})
 const {eligible=0,returned=0}=report.play||{}
 el('returnWindow').textContent=eligible?
   returned+' of '+eligible+' browsers played again 24–48 hours after their first finish in these dates. Only complete windows count.':
   'No first finishes in these dates have a complete 48-hour observation window.'
 el('dash').hidden=false;el('from').value=from;el('to').value=to
 el('message').textContent='Distinct browser IDs · '+from+' to '+to+' UTC';el('message').className=''
 metrics('stats',stats,{visit:'Visited',ready:'Game ready',upload:'Uploaded',submitted:'Published',profile:'Saved profile',invalid:'Invalid ZIPs'})
 metrics('sharing',stats,{share_tap:'Share taps',shared:'Sheet returns',copied:'Copies',referral:'Referred',failed_load:'Load errors'})
 const count=kind=>stats.find(s=>s.kind===kind)?.people||0
 table('sources',['Placement','Tapped','Arrived'],Object.entries({knockout:'Knocked out',published:'After publishing',map:'Place on map',roof:'Rooftop',player:'Profile',guide:'Guide',interaction:'First interactions',find:'Finding supplies',escape:'Dodging under fire'}).map(([k,label])=>[label,count('invite_'+k),count('arrival_'+k)]))
 const panel=el('places');panel.replaceChildren()
 if(!places.some(p=>p.id===post))places.push({id:post,label:'Neptunigatan',status:'verified',created:0})
 for(const p of places){
   const row=add(panel,'div',null,'row'),info=add(row,'div')
   add(info,'strong',p.label)
   add(info,'p',p.status.toUpperCase()+' · '+(p.handle?'@'+p.handle:'Built in')+(p.created?' · '+new Date(p.created).toISOString().slice(0,10)+' · '+Math.ceil(p.size/1024)+' KiB':''))
   if(p.status==='removed')continue
   const links=add(row,'div',null,'links'),id=encodeURIComponent(p.id)
   const play=add(links,'a','Spawn');play.href='/?area='+id;play.target='_blank';play.rel='noopener'
   add(links,'a','ZIP').href='/api/file?id='+id
   function action(title,status){
     const btn=add(links,'button',title,status==='removed'?'remove':'')
     btn.onclick=async()=>{
       if(status==='removed'&&!confirm('Remove '+p.label+' from the shared map and delete its package?'))return
       btn.disabled=true
       try{await call('moderate?id='+id,{status,created:p.created});await refresh()}catch(e){failure(e);btn.disabled=false}
     }
   }
   if(p.created)action(p.status==='verified'?'Unverify':'Verify',p.status==='verified'?'unverified':'verified')
   action('Remove','removed')
 }
 let previous=null
 const steps=el('funnel');steps.replaceChildren()
 for(const [key,label] of Object.entries({visitors:'Visit',ready:'Game ready',map:'Open map',kit:'Request kit',upload:'Upload ZIP',preview:'Preview accepted',submitted:'Publish'})){
   const n=funnel[key]||0,row=add(steps,'div')
   add(row,'strong',label+' · '+n)
   if(previous)add(row,'small','   '+Math.round((1-n/previous)*100)+'% drop-off')
   add(add(row,'div',null,'bar'),'div').style.width=100*n/(funnel.visitors||1)+'%'
   previous=n
 }
 const keys=['visit','ready','map','kit','upload','invalid','submitted','shared','copied','referral']
 table('calendar',['Date',...keys],Array.from(new Set(daily.map(x=>x.day)),day=>[td=>{
   add(td,'button',day).onclick=()=>{el('from').value=el('to').value=day;refresh().catch(failure)}
 },...keys.map(key=>daily.find(x=>x.day===day&&x.kind===key)?.people||0)]))
 table('recent',['Last seen','Profile or browser','Action','Area','Times'],recent.map(x=>[new Date(x.last).toISOString().slice(0,19).replace('T',' '),x.handle?'@'+x.handle:'Browser '+x.browser,x.kind,places.find(p=>p.id===x.area)?.label||({south:'Norra Vallgatan',east:'Norra Vallgatan östra',bridge:'Norra Vallgatan västra',core:'Malmö C',ebba:'Ebbas hus'}[x.area])||x.area||'—',x.hits]))
}
document.querySelector('form').onsubmit=e=>{e.preventDefault();refresh().catch(failure)}
refresh().catch(failure)

// Re-encode locally. The two originals and EXIF metadata never leave the device.
let pair=null
const previews=[el('landscapeArt'),el('portraitArt')]
async function encodeCover(file){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>16000000)throw Error('Choose a PNG, JPEG or WebP under 16 MB.')
 const bitmap=await createImageBitmap(file)
 try{
   const {width:w,height:h}=bitmap
   if(Math.min(w,h)<320||Math.max(w,h)/Math.min(w,h)<1.2)throw Error('Choose a wide image and a tall image, each at least 320 pixels on its shortest side.')
   const scale=Math.min(1,1672/Math.max(w,h))
   const c=document.createElement('canvas')
   c.width=Math.round(w*scale);c.height=Math.round(h*scale)
   c.getContext('2d',{alpha:false}).drawImage(bitmap,0,0,c.width,c.height)
   for(const q of [.81,.73,.64]){
     const image=await new Promise(resolve=>c.toBlob(resolve,'image/webp',q))
     if(image?.type!=='image/webp')throw Error('Open this page in Chrome to encode WebP.')
     if(image.size<=960*1024)return {wide:w>h,image}
   }
   throw Error('Use smaller images.')
 }finally{bitmap.close()}
}
const choose=el('chooseArt'),save=el('saveArt'),message=el('artStatus')
async function checkArtwork(expected){
 const sizes=await Promise.all(previews.map(async(img,i)=>{
   const res=await fetch(img.dataset.current,{cache:'no-store',credentials:'omit'})
   if(!res.ok)throw Error('Could not check the public loading screen. Reload to check again.')
   if(res.headers.get('content-type')!=='image/webp')return null
   const blob=await res.blob()
   if(expected){
     const before=new Uint8Array(await expected[i].arrayBuffer())
     const after=new Uint8Array(await blob.arrayBuffer())
     if(after.length!==before.length||!after.every((v,j)=>v===before[j]))throw Error('The public images differ from the preview. Retry publishing.')
   }
   const picture=await createImageBitmap(blob)
   const {width,height}=picture
   picture.close()
   if((i===0)!==(width>height))throw Error('Could not verify both orientations.')
   return width+' × '+height
 }))
 if(!expected&&(choose.disabled||choose.files.length))return
 if(!sizes.every(Boolean)){
   if(expected)throw Error('The public loading screen is missing an image. Retry publishing.')
   message.textContent='No artwork is live. Select both images and publish them together.'
   return
 }
 message.textContent='Live and verified · Landscape '+sizes[0]+' · Portrait '+sizes[1]
}
checkArtwork().catch(e=>{if(!choose.disabled&&!choose.files.length)message.textContent=e.message})
choose.onchange=async()=>{
 pair=null;save.disabled=true
 for(const img of previews){
   if(img.src.startsWith('blob:'))URL.revokeObjectURL(img.src)
   img.src=img.dataset.current
 }
 choose.disabled=true
 try{
   if(choose.files.length!==2)throw Error('Select both pictures together.')
   message.textContent='Preparing both sizes…'
   const photos=await Promise.all(Array.from(choose.files,encodeCover))
   if(photos[0].wide===photos[1].wide)throw Error('Choose one landscape and one portrait image.')
   pair=[photos.find(p=>p.wide).image,photos.find(p=>!p.wide).image]
   previews.forEach((img,i)=>img.src=URL.createObjectURL(pair[i]))
   message.textContent='Preview only. Publishing changes the loading screen for all players.'
   save.disabled=false
 }catch(e){message.textContent=e.message}
 finally{choose.disabled=false}
}
save.onclick=async()=>{
 if(!pair)return
 choose.disabled=save.disabled=true
 message.textContent='Publishing…'
 try{
   const length=new DataView(new ArrayBuffer(4));length.setUint32(0,pair[0].size)
   const response=await fetch('/api/loading',{method:'POST',headers:{'X-Junction':'16','Content-Type':'application/octet-stream'},body:new Blob([length.buffer,...pair])})
   const result=await response.json()
   if(!response.ok||!result.ok)throw Error(result.error||'Try again.')
   message.textContent='Checking both images on the public game…'
   await checkArtwork(pair)
   pair=null;choose.value=''
 }catch(e){message.textContent=e.message;save.disabled=false}
 finally{choose.disabled=false}
}
