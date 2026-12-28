// Signed-out UI fixtures. No request leaves this process.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {playerFeedback} from '../src/player-feedback.js'

const page=readFileSync(new URL('../web/index.html',import.meta.url),'utf8')
const guide=page.split('<dialog id="guide"')[1].split('class="controlModes"')[0]
assert.match(guide,/Give feedback[\s\S]*Request a feature[\s\S]*id="journeyChoice"/)
assert.match(page,/<textarea id="feedbackText"[^>]*maxlength="1200"/)
const elements=new Map()
let focused
for(const [,id] of page.matchAll(/\bid="([^"]+)"/g)){
  elements.set(id,{
    id,dataset:{},open:false,style:{setProperty(name,value){this[name]=value}},
    showModal(){assert(!this.open);this.open=true},
    close(){this.open=false},
    focus(){focused=id}
  })
}
const el=id=>{assert(elements.has(id),id);return elements.get(id)}
globalThis.document={getElementById:el}
const listeners=new Map()
globalThis.visualViewport={
  height:720,offsetTop:0,
  addEventListener(name,fn){listeners.set(name,fn)},
  removeEventListener(name,fn){assert.equal(listeners.get(name),fn);listeners.delete(name)}
}
const sent=[],events=[],actions=[]
let delivery,invite
const ui=playerFeedback({
  send(body){sent.push({...body});return delivery.promise},
  share(button){actions.push(button.id);return invite.promise},
  respawn(){assert(!ui.open);actions.push('respawn')},
  chooseCity(){assert(!ui.open);actions.push('map')},
  track(kind,fields){events.push({kind,...fields});throw Error('metrics offline')}
})
const input=el('feedbackText'),button=el('feedbackSend'),editor=el('feedbackDialog')
const click=id=>el(id).onclick()
const type=value=>{input.value=value;input.oninput()}
const submit=()=>el('feedbackForm').onsubmit({preventDefault(){}})
const close=()=>click('feedbackClose')
const cancel=node=>{
  let blocked=false
  node.oncancel({preventDefault(){blocked=true}})
  assert(blocked)
}

assert(!ui.open&&!ui.writing)
click('guideFeedback')
assert(ui.writing&&!ui.open&&button.disabled)
assert.deepEqual(events,[{kind:'feedback_open',category:'feedback',source:'help'}])
visualViewport.height=286;visualViewport.offsetTop=23
listeners.get('resize')()
assert.equal(editor.style['--room'],'286px')
assert.equal(editor.style['--offset'],'23px')
for(const invalid of ['  \n ','😀'.repeat(601)]){
  type(invalid)
  assert(button.disabled)
  await submit()
  assert.equal(sent.length,0)
}
type('😀'.repeat(600))
assert(!button.disabled)
assert.equal(el('feedbackCount').textContent,'1200 / 1200')
const note='My <b>first</b> visit\nwas great'
type(' '+note+' ')
delivery=Promise.withResolvers()
const fail=submit()
assert(input.readOnly&&button.disabled)
await submit()
assert.equal(sent.length,1)
assert.match(sent[0].id,/^[a-f0-9]{32}$/)
assert.deepEqual(sent[0],{id:sent[0].id,category:'feedback',source:'help',text:note})
delivery.reject(Error('offline'))
await fail
assert.equal(button.textContent,'Try again')
assert(!input.readOnly&&!button.disabled)
cancel(editor)
assert.equal(focused,'guideFeedback')
assert(!ui.writing&&!listeners.size)
click('guideFeedback')
assert.equal(input.value,' '+note+' ')
delivery=Promise.withResolvers()
const retry=submit()
assert.deepEqual(sent[1],sent[0])
close()
click('guideFeature')
assert.equal(input.value,'')
type('More ferries')
delivery.resolve({ok:true})
await retry
assert.equal(input.value,'More ferries')
assert.equal(button.textContent,'Send request')
assert.equal(focused,'guideFeedback')
close()
assert.equal(focused,'guideFeature')
click('guideFeedback')
assert.equal(input.value,'')
close()

ui.show();ui.show()
cancel(el('knockout'))
assert(ui.open&&!ui.writing)
invite=Promise.withResolvers()
const sharing=click('knockoutShare')
assert.deepEqual(actions,['knockoutShare']) // Still inside the user gesture.
await click('knockoutShare')
invite.resolve('copied')
await sharing
assert.equal(el('knockoutStatus').textContent,'Link copied')
click('knockoutFeature')
assert(ui.open&&ui.writing)
assert.equal(input.value,'More ferries')
delivery=Promise.withResolvers()
delivery.resolve({ok:false})
await submit()
assert.equal(sent.at(-1).source,'knockout')
assert.equal(sent.at(-1).category,'feature')
type('More trains')
await submit()
assert.notEqual(sent.at(-1).id,sent.at(-2).id)
close()
assert.equal(focused,'knockoutFeature')
click('knockoutRespawn')
click('guideFeature')
delivery=Promise.withResolvers()
delivery.resolve({ok:true})
await submit()
assert.notEqual(sent.at(-1).id,sent.at(-2).id)
assert.equal(sent.at(-1).source,'help')
assert.equal(input.value,'')
assert.equal(button.textContent,'Done')
assert.match(el('feedbackStatus').textContent,/Thanks/)
await submit()
assert(!ui.writing)
assert.equal(sent.length,5)

ui.show()
click('knockoutFeedback')
type('Quick note')
ui.hide()
assert(!ui.writing&&!ui.open&&!listeners.size)
ui.show()
click('knockoutFeedback')
assert.equal(input.value,'Quick note')
delivery=Promise.withResolvers()
const sending=submit()
close()
click('knockoutFeedback')
assert(button.disabled&&input.readOnly)
await submit()
assert.equal(sent.length,6)
delivery.resolve({ok:true})
await sending
assert.equal(button.textContent,'Done')
assert.equal(sent.at(-1).source,'knockout')
close()
invite=Promise.withResolvers()
const staleShare=click('knockoutShare')
click('knockoutCity')
assert.deepEqual(actions,['knockoutShare','respawn','knockoutShare','map'])
ui.show()
invite.resolve('copied')
await staleShare
assert.equal(el('knockoutStatus').textContent,'')
ui.hide()
assert.deepEqual(events.filter(e=>e.kind!=='feedback_open').map(e=>e.kind),
  ['feedback_error','feedback_sent','feedback_error','feedback_error','feedback_sent','feedback_sent'])
for(const event of events){
  assert.deepEqual(Object.keys(event).sort(),['category','kind','source'])
  assert(['feature','feedback'].includes(event.category))
  assert(['help','knockout'].includes(event.source))
}
console.log('PASS guest feedback and requests, draft isolation, retry IDs, metrics fields, share and respawn')
