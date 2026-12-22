import {buildId,productionOrigin,excluded,tokenPattern} from './moment-catalog.js'

export const newToken=()=>crypto.randomUUID().replaceAll('-','')

// A visit is one page load, even if the player respawns. The transient run
// key and per-tap tag are never written to browser storage. community.js
// supplies the SAME anonymous browser key used for the controls report.
export function firstPlay({query,plan,platform,previous,send,clock=()=>performance.now()}){
  const run=newToken()
  const atLoad=clock()
  const incoming=query.get('via')==='friend'?query.get('ref'):''
  const ref=tokenPattern.test(incoming)?incoming:''
  const verbs=new Set()
  let atReady=null,sequence=0,moved=false,shown=false
  function log(step,fields={}){
    const ms=Math.round(clock()-(atReady??atLoad))
    const record={run,city:plan.city,arm:plan.arm,build:buildId,platform,step,
      seq:++sequence,ms:Math.max(0,Math.min(ms,86400000)),...fields}
    // Never block a render, native share or gameplay on analytics.
    try{send(record)?.catch(()=>{})}catch{}
  }
  return {
    begin(){if(!sequence)log('arrival',{link:ref,previous:!!previous,moment:plan.moment})},
    ready(){
      if(atReady!==null)return
      atReady=clock()
      log('ready')
    },
    move(){
      if(atReady===null||moved)return
      moved=true;log('move')
    },
    action(verb){
      if(atReady===null||!verb||verbs.has(verb)||verbs.size>=3)return
      verbs.add(verb)
      log('action',{verb})
    },
    prompt(moment){
      if(shown||atReady===null)return
      shown=true;log('prompt',{moment})
    },
    link(step,link,source,moment){
      if(atReady!==null)log(step,{link,source,moment})
    }
  }
}

export function productionTraffic(where,query,nav,playtest){
  return where.origin===productionOrigin&&!playtest&&!excluded(query)&&!nav.webdriver&&
    !/bot\b|spider|crawler|headless|preview|lighthouse|prerender|facebookexternalhit/i.test(nav.userAgent||'')
}
