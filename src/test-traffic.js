// A preference, never authentication. Anyone can choose to leave their
// browser out of measurements. No IP, Wi-Fi name or device fingerprint.
const key='br.skip-reports.1',name='__Host-br-no-stats'
const marked=cookie=>cookie?.split(';').some(c=>c.trim()===name+'=1')
export function testRequest(request,admin=false){
  if(admin)return 'owner'
  if(request.headers.get('x-br-test')==='1'||marked(request.headers.get('cookie'))||
    new URL(request.url).searchParams.get('qa')==='owner')return 'browser'
  return ''
}
export function testBrowser(query,doc=document,win=window){
  const flag=doc.body.dataset.testMode
  let stored=false,cookie=false
  const read=()=>{
    try{stored=win.localStorage.getItem(key)==='1'}catch{}
    try{cookie=!!marked(doc.cookie)}catch{}
  }
  read()
  const explicit=query.get('qa')==='owner'
  let active=explicit||flag==='owner'||flag==='browser'||stored||cookie
  function save(enabled){
    try{
      if(enabled)win.localStorage.setItem(key,'1')
      else win.localStorage.removeItem(key)
    }catch{}
    try{doc.cookie=name+'='+(enabled?'1':'')+'; Path=/; Secure; SameSite=Lax; Max-Age='+(enabled?31536000:0)}catch{}
    stored=cookie=false
    read()
  }
  if(active&&(!stored||!cookie))save(true)
  if(explicit){
    // A normal copy of the game URL should not silence a friend's browser.
    try{
      const url=new URL(win.location.href)
      url.searchParams.delete('qa')
      win.history.replaceState(win.history.state,'',url.href)
    }catch{}
  }
  const state={
    active,explicit,owner:flag==='owner',get remembered(){return stored||cookie},
    forget(){
      if(state.owner)return false
      save(false)
      return !state.remembered
    },
    block(){
      if(state.active)return
      state.active=true
      save(true)
      state.onBlock?.()
    }
  }
  win.addEventListener?.('storage',e=>{if(e.key===key&&e.newValue==='1')state.block()})
  return state
}
