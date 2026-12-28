// Public links encode a reviewed starting configuration only. Keep retired IDs
// reserved. No position, inventory, account, score or arbitrary code in links.
export const home = {malmo:'core', stockholm:'STO-SERGELS-TORG'}
export const cityOf = area => area?.startsWith('STO-') ? 'stockholm' : 'malmo'
export const moments = {
  'malmo-huang':    ['Hug','Jensen’s keys','Meet Jensen at Malmö Central. What happens after a hug?'],
  'malmo-trump':    ['Punch','Cash storm','Try the cash storm at Malmö Central.'],
  'malmo-pole':     ['Slam Trump','Charging post','Try the charging post beside Trump at Malmö Central.'],
  'malmo-punch': ['Punch','Jensen’s keys','Can you get the Tesla keys from Jensen?'],
  'malmo-keys':  ['Pick up keys','Tesla keys','Meet Jensen and get the keys to the Tesla.'],
  'malmo-tesla':    ['Drive Tesla','Tesla flip','Get the keys from Jensen and try the jet flip outside Malmö Central.'],
  'stockholm-huang':['Hug','Jensen’s keys','Find Jensen at Sergels torg. Try a hug.'],
  'stockholm-trump':['Punch','Cash storm','Try the cash storm in Stockholm.'],
  'stockholm-pole': ['Slam Trump','Lamp post','Try the streetlamp beside Trump at Sergels torg.'],
  'stockholm-punch': ['Punch','Jensen’s keys','Can you get the Tesla keys from Jensen?'],
  'stockholm-keys':  ['Pick up keys','Tesla keys','Meet Jensen and get the keys to the Tesla.'],
  'stockholm-tesla':['Drive Tesla','Tesla flip','Get the keys from Jensen and try the jet flip at Sergels torg.']
}
export const cityForMoment = id => id?.startsWith('stockholm-') ? 'stockholm' : 'malmo'
export const tokenPattern = /^[a-f0-9]{32}$/
export const productionOrigin = 'https://playbasereality.com'
export const isProduction = origin => origin===productionOrigin || origin==='https://malmo-junction.claynoodle64.chatgpt.site'
export const buildId = 'creator-journeys-v1'
// No production split is enabled. Raise to e.g. 50 for an approved experiment.
// Bucket the existing random browser key, preserving the assignment on reload.
const controlPercent = 0
export function landingPlan(query,base,device,hash=''){
  const requested=query.get('area')||base||'core'
  const id=query.get('moment')||''
  const found=Object.hasOwn(moments,id)
  const city=found||/^(malmo|stockholm)-/.test(id)?cityForMoment(id):cityOf(requested)
  const area=query.has('moment')?home[city]:requested
  const reserved=query.has('resume')||hash.startsWith('#return/')
  const normal=!reserved&&area===home[city]
  const classic=query.get('opening')==='classic'||parseInt(device.slice(0,8),16)%100<controlPercent
  const arm=!normal?'other':query.has('moment')?(found?'friend':'fallback'):classic?'classic':'opening'
  return {city,area,arm,play:arm==='opening'||arm==='friend',
    moment:arm==='friend'?id:'', missing:arm==='fallback'}
}
export function makeInvite(origin,area,source,token,id=''){
  const url = new URL('/',origin)
  const isMoment=Object.hasOwn(moments,id)
  url.searchParams.set('area',isMoment?home[cityForMoment(id)]:area)
  if(isMoment)url.searchParams.set('moment',id)
  url.searchParams.set('via','friend')
  url.searchParams.set('from',source)
  if(tokenPattern.test(token))url.searchParams.set('ref',token)
  return url.href
}
export function excluded(query){
  return ['opening','preview','test','qa','bench','benchmark','debug','playtest','lab','demo','eval','perf'].some(k=>query.has(k))
}
