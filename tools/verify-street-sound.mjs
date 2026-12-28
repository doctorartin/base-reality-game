// Exercise the real procedural samples, mixer and animation. AudioParam
// targets are recorded immediately, without a browser or sound device.
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {actor,pose} from '../src/people.js'
import {advance} from '../src/motion.js'
import {fieldPose} from '../src/central/field-motion.js'
import {bake,sound} from '../src/soundscape.js'

const starts=[]
const param=()=>({value:0,setTargetAtTime(v){this.value=v}})
const link=props=>({...props,connect(next){this.next=next}})
let ctx
globalThis.AudioContext=class{
  constructor(){ctx=this}
  state='running';currentTime=0
  createDynamicsCompressor(){return link({threshold:{},knee:{},ratio:{},attack:{},release:{}})}
  createGain(){return link({gain:param()})}
  createStereoPanner(){return link({pan:param()})}
  createBiquadFilter(){return link({Q:param(),frequency:param()})}
  createBuffer(_,n,rate){
    const data=new Float32Array(n)
    return {getChannelData:()=>data,rate}
  }
  createBufferSource(){
    return link({playbackRate:param(),stop(){this.stopped=true},start(at){
      this.at=at;starts.push(this)
      if(!this.loop)this.onended?.()
    }})
  }
}
sound.enable(true)
const p=actor(new Scene(),0,15,0,0)
const state={player:p,vehicle:{},outside:{fleet:[],people:[]},hp:100}
const tick=(dt=1/60)=>{
  starts.length=0;ctx.currentTime+=dt;sound.update(dt,state)
  assert(sound.enabled,'mixer failure')
  return starts.length
}
for(const hz of [60,24]){
  const dt=1/hz
  let contacts=0
  for(const speed of [0,1.3,2.7,5,0,1.4]){
    for(let i=0;i<hz*2;i++){
      const before=p.nwSteps?.events||0
      p.t+=dt;advance(p,0,speed*dt,[],dt)
      pose(p,dt);fieldPose(p,dt,true)
      const q=p.nwSteps
      const plant=q.events>before&&q.feet.some(f=>f.side===q.support&&f.planted)
      assert.equal(tick(dt),Number(plant),'one cue per planted support at '+speed+' m/s')
      if(plant){
        const [step]=starts
        assert.equal(step.at,ctx.currentTime,'no onset jitter')
        assert.equal(Math.sign(step.next.next.pan.value),q.support)
        contacts++
      }
    }
  }
  assert(contacts>18)
  console.log('PASS',hz,'Hz walk, jog, sprint, stop, restart and side for',contacts,'shoe contacts')
}
fieldPose(p,1/60,false)
p.pace=1;p.stride=3
assert.equal(tick(),0)
for(const blocked of [{grounded:false},{vehicle:{active:true}},{vault:{active:true}}]){
  Object.assign(state,blocked)
  p.stride+=Math.PI
  assert.equal(tick(),blocked.vault?1:0,'only the vault swish is allowed')
  p.stride+=Math.PI
  assert.equal(tick(),0)
  Object.assign(state,{grounded:true,vehicle:{},vault:null})
}
p.stride+=Math.PI
assert.equal(tick(),1,'vault exit and simultaneous stride produce one landing')
p.stride+=Math.PI
assert.equal(tick(),0,'no immediate second hit')
for(const surface of ['stone','asphalt','grass','indoor','stairs','roof'])for(const gait of ['walk','run']){
  const b=bake(ctx,'step:'+surface+':'+gait),data=b.getChannelData(0)
  const energy=a=>a.reduce((sum,x)=>sum+x*x,0)
  assert(data.every(Number.isFinite)&&data.length<b.rate*.38)
  assert(energy(data.slice(0,b.rate*.045))>energy(data.slice(b.rate*.075)),'single impact '+surface)
}
console.log('PASS roll, vehicle, vault, landing and six walking and running surfaces')

const patrol={kind:'patrol',x:p.x-55,z:p.z}
const cars=state.outside.responseVehicles=[patrol]
assert.equal(tick(),1)
const [voice]=starts,filter=voice.next,amp=filter.next,pan=amp.next.pan
assert(voice.loop&&filter.type==='lowpass'&&pan.value<0)
const far=amp.gain.value,muffled=filter.frequency.value
const data=voice.buffer.getChannelData(0),rate=voice.buffer.rate
// Isolate each sustained tone and its upper partials. The driver texture
// can introduce extra zero crossings without changing the main pitch.
function amplitude(t,hz){
  const n=Math.round(rate*.2),from=Math.round(t*rate)
  let x=0,y=0
  for(let i=0;i<n;i++){
    const phase=i*hz*2*Math.PI/rate
    x+=data[from+i]*Math.cos(phase);y+=data[from+i]*Math.sin(phase)
  }
  return Math.hypot(x,y)/n
}
for(const [t,hz,other] of [[.125,880,640],[.525,640,880]]){
  assert(amplitude(t,hz)>.08&&amplitude(t,other)<.01)
  assert(amplitude(t,3*hz)>.03,'horn texture')
}
assert(Math.abs(data.at(-1)-data[0])<.28,'seam within normal sample variation')
for(let i=0;i<data.length;i+=rate*.04){
  const window=data.slice(i,i+rate*.04)
  assert(window.every(Number.isFinite)&&window.some(x=>Math.abs(x)>.1),'continuous call')
}
for(let i=0;i<150;i++){
  patrol.x+=1/3
  assert.equal(tick(),0,'reuse one loop')
}
assert(amp.gain.value>4*far&&amp.gain.value<.08&&filter.frequency.value>3*muffled)
assert(voice.playbackRate.value>1&&voice.playbackRate.value<1.09)
p.x-=.33;tick()
assert(voice.playbackRate.value>1,'moving listener can close the gap too')
state.yaw=Math.PI
patrol.x-=.33;tick()
assert(pan.value>0&&voice.playbackRate.value<1,'camera-relative pan and receding pitch')
cars.push({kind:'patrol',x:p.x+4.6,z:p.z})
assert.equal(tick(),0)
assert(pan.value>0,'no chatter for nearly equidistant patrols')
patrol.retire=true;tick()
assert(pan.value<0&&voice.playbackRate.value===1,'new source resets radial speed')
cars[1].wrecked=true
tick();assert.equal(amp.gain.value,0)
for(let i=0;i<40;i++)tick()
assert(voice.stopped)
sound.enable(false)
delete globalThis.AudioContext
console.log('PASS continuous siren, approach, recede, filtering, stereo, handoff and release')
