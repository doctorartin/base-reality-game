// Original mono foley. Bake a sound once, then vary pitch, distance and pan
// per occurrence. Nothing waits on a network or on a remote speech service.
const { PI, sin, cos, exp, sqrt, abs, min, max, hypot, random, floor } = Math
const rate=24000,tau=PI*2,clamp=x=>max(0,min(1,x))
const aliases={
  lamp:'metal',bollard:'metal',rail:'metal',pane:'glass',bench:'wood',tree:'leaves',
  chalk:'draw',kick:'thud',smash:'thud',hug:'cloth',inspect:'cloth',touch:'click',
  brush:'wipe',pet:'cloth',sit:'cloth',apple:'leaves',spin:'swish',switch:'click',
  chime:'bell',ring:'bell',tune:'bell',gun:'pop',punch:'thud',fall:'land'
}
const loops=new Set(['motor','electric','diesel','convoy','siren','rolling','skid','fire','air','winch'])
// Surface response: weight, edge, grit, low resonance (Hz), room return.
const soles={
  stone:   [1,   1,   .34,  156, .105],
  asphalt: [.96, .58, 1,    101, 0],
  roof:    [1.1, .34, .21,   87, 0],
  stairs:  [.89, 1.2, .19,  192, .105],
  indoor:  [.95, .76, .07,  121, .18],
  grass:   [.72, .11, 1.36,  78, 0]
}
// Sample the same street ribbons as frontage.js, only on audible contacts.
function paving({x,z}){
  const ease=(v,a,b)=>{const u=clamp((v-a)/(b-a));return u*u*(3-2*u)}
  if(x>=-53&&x<=102){
    const axis=19.05+.031*(min(x,-32)+53)+5.25*ease(x,-36,-21)-2.55*ease(x,10,68)
    const width=5.36+1.34*ease(x,29,64)
    const bay=2.48*ease(x,-15,-10)*(1-ease(x,12,19))
    if(z>axis-width-bay&&z<axis+width)return 'asphalt'
  }
  if(z>=-43&&z<=22){
    const bus=39.15+.022*(z+43)+1.1*ease(z,1,8)+7.4*ease(z,6,25)
    if(abs(x-bus)<2.27||abs(x-(55.4+.028*(z+43)))<2.27)return 'asphalt'
  }
  return 'stone'
}

// fieldPose owns cadence, setoff, shortening steps on stairs and the
// airborne phase of a run. Consume each change of support once, even if a
// slow frame covered several poses. Never play stale contacts on resume.
function planted(s,p,dt,mode,walking){
  const q=p.nwPose&&p.nwSteps
  s.contactGap=(s.contactGap??1)+dt
  let side
  if(q){
    const changed=q===s.gait&&q.events>s.events
    s.gait=q;s.events=q.events;s.walkMode=null
    if(!changed||!q.active)return false
    const foot=q.feet[0].side===q.support?q.feet[0]:q.feet[1]
    if(!foot.planted)return false
    side=foot.side
  }else{
    s.gait=null
    side=phaseContact(s,p,mode)
  }
  if(!walking||!side||!(dt>0)||dt>.18||s.contactGap<.1)return false
  s.side=side;s.contactGap=0
  return true
}
// Other poses (e.g. walking in sights) still animate a cyclic stride.
// Use its actual crossings. A separate rate-limited clock drifts on turns.
function phaseContact(s,p,mode){
  let phase=(p.stride||0)/PI
  if(mode==='commuter')phase=(p.stride||0)/(3.25*1.19*.5)
  if(mode==='traveller')phase=p.stride/(3.25*1.55*.5)
  if(mode==='station')phase=(5.54-p.z)/.36
  if(mode==='flight')phase=p.level/.172
  if(mode==='canal')phase=p.level/.18
  if(mode==='swim')phase*=.5
  const before=s.walkMode===mode?s.walkPhase:phase
  s.walkPhase=phase;s.walkMode=mode
  const stairs=mode==='station'||mode==='flight'||mode==='canal'
  if(floor(before)===floor(phase)||!(abs(phase-before)<2)||!stairs&&phase<before)return 0
  const side=(floor(phase)&1)?-1:1
  return stairs?-side:side
}
export function engineNote(v,speed,accel){
  if(!v||v.bike&&v.kind!=='motorcycle'&&v.kind!=='scooter'||v.wrecked||v.inverted||v.tumble)return null
  const load=clamp(max(v.load||0,accel))
  if(v.boat||v.kind==='motorcycle'){
    const high=v.kind!=='speedboat'
    return {bed:'motor',volume:.067+.088*load+.026*clamp(speed/17),
      rate:(high?1.52:1.04)+load*.43+clamp(speed/(v.boat?19:37))*(high?1.63:1.14)}
  }
  if(v.bus||v.kind==='truck'||v.kind==='van'){
    const gear=speed>15?3:speed>9?2:speed>4?1:0
    return {bed:'diesel',volume:.115+.066*load,rate:.82+load*.34+speed*[.25,.148,.098,.064][gear]}
  }
  if(v.spec?.kind==='petrol'||v.kind==='estate'||v.kind==='compact'||v.kind==='police'){
    const gear=speed>33?4:speed>22?3:speed>13?2:speed>6?1:0
    return {bed:'motor',volume:.076+.071*load+.027*clamp(speed/17),
      rate:.94+load*.49+speed*[.30,.18,.124,.088,.067][gear]}
  }
  const sport=v.spec?.kind==='sport'
  return {bed:'electric',volume:clamp(speed/2)*(.028+.056*load+.031*clamp(speed/22)),
    rate:(sport?.82:.61)+speed*(sport?.041:.048)+load*.24}
}
export function bake(context,kind){
  const [base,surface='stone',gait]=kind.split(':')
  const loop=loops.has(kind)
  const length=base==='step'?.46:kind==='siren'?.8:loop?2:kind==='explosion'?2.4:kind==='burst'?1.1:1.55
  const samples=new Float32Array(Math.ceil((length+(loop?.08:0))*rate))
  let end=0
  // Exponential percussion tails and a short resonant pitch envelope. For
  // noise, subtract two low-pass integrators to get a controllable band.
  function layer(start,span,volume,lo,hi,noise,attack=.002,slope=5){
    const from=Math.round(start*rate),to=min(samples.length,from+Math.ceil(span*rate))
    const fast=1-exp(-tau*hi/rate),slow=1-exp(-tau*lo/rate)
    const boost=1.8*sqrt(rate/(hi+1))
    let phase=0,a=0,b=0
    for(let i=from;i<to;i++){
      const t=(i-from)/rate,q=t/span
      let value
      if(noise){
        const white=random()*2-1
        a+=fast*(white-a);b+=slow*(white-b)
        value=(a-b)*boost
      }else{
        phase+=tau/rate*(hi+(lo-hi)*exp(-6*q))
        value=sin(phase)
      }
      const env=min(1,t/attack,(1-q)*25)*exp(-slope*q)
      samples[i]+=volume*env*value
    }
    end=max(end,to)
  }
  const tone=(t,d,v,f,last=f,a=.002,s=5)=>layer(t,d,v,f,last,false,a,s)
  const noise=(t,d,v,l,h,a,s)=>layer(t,d,v,l,h,true,a,s)
  const knock=(t,v=1,hz=145)=>{
    tone(t,.145,v*.44,hz*1.72,hz)
    noise(t,.095,v*.31,100,1400,.001)
    noise(t,.034,v*.077,1200,5400,.003)
  }
  const shatter=(t,v)=>{
    noise(t,.32,.28*v,1250,9700)
    for(let i=0;i<33;i++){
      const at=t+.62*random()**2,f=1680+random()*5800
      tone(at,.028+random()*.14,(.025+.075*random())*v,f)
      noise(at,.029,v*.056,1410,6300)
    }
  }
  switch(base){
    case 'cry':case 'murmur':{
      // Voiced harmonics through two moving vowel resonances. Nonverbal
      // fallback on phones without a local Swedish voice.
      const fear=base==='cry'
      let phase=0
      end=Math.round((fear?.81:1.04)*rate)
      for(let i=0;i<end;i++){
        const t=i/rate,k=i/end
        const rise=sin(PI*k**.65)
        const f=fear?271+214*rise+11*sin(41*t):142+21*sin(t*9)+9*rise
        phase+=tau*f/rate
        let v=0
        for(let h=1;h<=11;h++){
          const a=h*f
          const form=(center,width)=>exp(-(((a-center)/width)**2))
          v+=sin(phase*h)*(.18/h+.27*form(510+315*rise,190)+.12*form(1260+340*sin(t*15),220))
        }
        samples[i]=v*rise*(fear?.8+.12*sin(37*t):.45+.32*cos(t*22))
      }
      noise(.01,.56,fear?.16:.045,730,3240,.038,3)
      break
    }
    case 'pop':case 'burst':case 'vista':{
      const rifle=kind==='vista',count=kind==='burst'?3:1
      for(let i=0;i<count;i++){
        const t=i*.092
        noise(t,.047,.38,1200,8100,.0004)
        noise(t,.128,.64,190,3600,.0005)
        tone(t,.131,.51,rifle?208:320,rifle?70:111)
        noise(t+.012,rifle?.8:.38,.39,55,520,.004)
        noise(t+.057,.22,.115,680,7200)
        noise(t+.122,rifle?1.35:.61,.153,240,1750,.018)
        noise(t+.226,.61,.077,180,1050,.033)
      }
      knock(rifle?.59:.18,.14,1300)
      knock(rifle?.83:.226,.09,2200)
      break
    }
    case 'paintball':
      tone(0,.134,.37,612,142);noise(.024,.147,.46,660,2240,.01)
      break
    case 'bow':
      noise(0,.19,.24,770,5560,.007)
      tone(0,.26,.29,389,126,.005,3.8);tone(.018,.38,.14,772,413)
      break
    case 'shotgun':
      knock(0,1.04,104);noise(0,.32,.71,76,2270,.001)
      noise(.012,.43,.46,355,7300,.004);tone(.063,.41,.42,128,65)
      knock(.44,.19,729)
      break
    case 'minigun':
      for(const t of [0,.072]){
        knock(t,.48,172);noise(t,.093,.37,415,4960,.001)
        tone(t,.129,.19,244,91);tone(t+.019,.088,.085,1312,864)
      }
      break
    case 'extinguisher':
      knock(0,.28,1063);noise(.014,.68,.38,1200,7780,.028)
      noise(.065,.48,.21,286,1780,.06)
      break
    case 'toolkit':
      for(let i=0;i<5;i++)knock(.034*i,.23,1200+i*104)
      tone(.18,.22,.076,1934,1104)
      break
    case 'puff':
      knock(0,1,87)
      noise(.012,.52,.78,40,790)
      noise(.059,.9,.42,850,5900,.075)
      tone(.072,.68,.19,620,139,.06)
      break
    case 'explosion':
      noise(0,.15,.74,320,8400,.001)
      noise(.018,.71,.76,70,900,.012)
      tone(.017,.64,.76,135,42,.014)
      noise(.09,2.24,.64,26,310,.09)
      noise(.15,1.58,.22,360,2450,.055)
      for(let i=0;i<23;i++)knock(.12+random()**2*1.12,.025+random()*.12,220+random()*1300)
      break
    case 'crash':
      knock(0,1.2,68)
      noise(0,.43,.69,114,2700)
      for(let i=0;i<8;i++)tone(.02*random(),.24+random()*.31,.115,127+random()*980,135+random()*570)
      noise(.11,.65,.31,510,1760,.044)
      shatter(.075,.73)
      break
    case 'glass':shatter(0,1);break
    case 'scrape':noise(0,.48,.29,630,5500,.05,2);tone(0,.36,.078,1530,1270,.053);break
    case 'door':knock(.003,.92,84);knock(.027,.43,580);noise(.042,.32,.14,110,550);break
    case 'metal':case 'slam':
      knock(0,1,kind==='slam'?86:228)
      for(const f of [326,549,1048,1614])tone(.008,.44,.087,f)
      break
    case 'wood':case 'branch':
      knock(0,.7,180)
      for(let i=0;i<12;i++)noise(.014*random()*i,.032,.24,420,6400)
      noise(.105,.4,.14,160,1690)
      break
    case 'chime':
      // A soft, pitched contact for the gift and the fountain's glass fins.
      tone(0,.84,.285,522,523,.009,5)
      tone(.005,.51,.092,1047,1047,.005,7)
      tone(0,.27,.055,1567,1567,.008,8)
      break
    case 'bell':
      for(const [t,hz] of [[0,790],[.115,1036]]){
        tone(t,1.09,.16,hz);tone(t,.53,.053,hz*2.7);tone(t,.43,.034,hz*4.12)
      }
      break
    case 'click':knock(0,.33,1530);knock(.054,.27,912);break
    case 'bat':case 'thud':case 'land':
      knock(0,kind==='land'?1.1:.88,kind==='bat'?157:86)
      noise(.015,.23,.36,48,540)
      if(kind==='bat')tone(.007,.15,.26,443,328)
      if(kind==='land')noise(.041,.44,.27,630,3480)
      break
    case 'step':{
      // One weight-bearing impact. Blend the rubber contact into the
      // rolling sole instead of making a second, equally loud toe knock.
      const [weight,edge,grit,resonance,room]=soles[surface]||soles.stone
      const fast=gait==='run',soft=surface==='grass'
      const roll=(fast?.024:.042)+random()*(fast?.01:.024)
      const body=weight*(fast?1.11:.95),texture=.78+.44*random()
      const pressure=.74+.48*random(),drag=fast?.09:.131
      // The heel loads the sole first. Its short descending resonance
      // is followed by a quieter and less pitched ball-of-foot contact.
      const bend=(.87+.28*random())*(fast?1.12:1)
      const f=(73+resonance*.32)*bend
      tone(0,.084,.064*body,1.62*f,.71*f,.0031,5.4)
      tone(.001,.043,.012*edge,f*3.23,f*2.35,.002,4.7)
      noise(0,.065,.015*edge,420,2100*texture,.0015,5)
      noise(.001,.048,.0075*edge,1520,5480*texture,.002,5.4)
      noise(0,.13,.048*body,49,resonance+95,.003,4.5)
      noise(.003,.101,.02*body,163,722*texture,.005,5)
      noise(.01,.142,.043*body,38,151,.012,4)
      noise(roll,.105,.033*body,73,438,.006,4.4)
      noise(roll+.001,.053,.017*edge,260,1410*texture,.003,4.5)
      // Rubber tread grips and releases in small uneven clusters.
      const rub=(.013+.016*grit)*pressure*(soft?.72:1)
      noise(.009,drag+.07,rub,soft?610:510,soft?5100:3280,.031,2.4)
      for(let i=0;i<6+floor(grit*9);i++){
        const start=random()**1.35*drag
        noise(start,.009+.04*random(),rub*(.21+.64*random()),1250,2380+random()*4220,.0013,3.8)
      }
      // A few very quiet, diffuse early reflections on harder floors.
      if(room){
        const source=samples.slice(0,end)
        for(const ms of [19,37,62,103]){
          const offset=floor(ms*rate/1000)
          let smooth=0
          for(let i=0;i<source.length;i++){
            smooth+=.45*(source[i]-smooth)
            samples[offset+i]+=smooth*room*exp(-ms/97)
          }
          end=max(end,source.length+offset)
        }
      }
      break
    }
    case 'roll':
      // Sleeve, shoulder, pack and the last scuff as the feet come under.
      noise(0,.29,.118,390,2870,.084,2.7)
      for(const [t,v] of [[.096,.29],[.252,.39],[.374,.14],[.52,.23]]){
        noise(t,.19,v,45,492,.006,5.7)
        noise(t+.014,.16,v*.46,260,2300,.023)
      }
      noise(.115,.518,.138,530,3910,.13,2.2)
      noise(.518,.22,.11,115,1370,.017)
      break
    case 'bin':
      // Hollow steel body with a loose lid and diminishing rattles.
      for(const [t,v] of [[0,1],[.095,.49],[.221,.31],[.267,.2],[.318,.114]]){
        noise(t,.086,.179*v,217,3800,.001)
        noise(t,.242,.118*v,76,630,.003)
        for(const f of [132,257,413,642,1037,1693])
          tone(t,.49,.062*v,f*(1+random()*.014),f,.0015,6)
      }
      break
    case 'armor':
      // Damped plate impact, fabric tug and a buckle rattling in response.
      noise(0,.085,.19,285,3810,.001)
      noise(.005,.174,.26,46,621,.003)
      tone(.004,.108,.13,372,288)
      tone(.007,.112,.071,1128,1027)
      noise(.021,.263,.077,674,5210,.052,2.5)
      for(const t of [.086,.134]){
        knock(t,.17,658)
        tone(t,.073,.029,2370)
      }
      break
    case 'water':
      noise(0,.65,.28,680,5700,.052)
      noise(0,.49,.33,90,620,.01)
      for(let i=0;i<14;i++){
        const f=190+random()*870
        tone(random()*.29,.047,.072,f,1.64*f)
      }
      break
    case 'bark':
      for(const t of [0,.205]){
        for(let i=1;i<=5;i++)tone(t,.151,.208/i,420*i,196*i,.026,2.9)
        noise(t,.122,.122,600,2870,.014)
      }
      break
    case 'draw':case 'tag':
      noise(0,.105,.139,1170,7300,.015,2)
      if(kind==='tag')tone(0,.081,.043,1940,1200,.015,2.5)
      break
    case 'wipe':
      noise(0,.2,.17,1030,5700,.067,2.8)
      tone(.021,.123,.039,1000,1270,.036)
      break
    case 'cloth':case 'leaves':
      for(let i=0;i<3;i++)noise(.077*i,.24,.093,kind==='cloth'?346:2110,6270,.06,2.62)
      break
    case 'swish':
      noise(0,.355,.32,220,2100,.155,2.86)
      noise(.069,.31,.16,980,6780,.135,2.66)
      break
    case 'brake':noise(0,.38,.2,1300,6800,.023,3.8);tone(.02,.22,.039,1210,980,.03);break
    case 'electric':
      // Motor and reduction gear harmonics. No idle layer on an EV.
      for(const [f,v] of [[95,.16],[190,.30],[380,.115],[760,.06],[950,.045]])
        tone(0,2.08,v,f,f,.001,0)
      noise(0,2.08,.055,236,1900,.001,0)
      break
    case 'siren':{
      // Continuous Nordic-style two-tone horn, one call per loop.
      // Keep phase through the short pitch changes. The upper partials
      // of the compression driver are the first to fade with distance.
      const period=length*rate,half=period/2,dry=new Float32Array(period)
      let phase=0,rough=0
      for(let i=0;i<period;i++){
        const k=clamp((i%half)/(.064*rate)),glide=k*k*(3-2*k)
        const high=i<half?glide:1-glide
        phase+=tau/rate*(640+240*high)
        // A second slightly detuned driver, low body resonance and the
        // rough upper edge of an overdriven horn. Integer cycles meet at
        // the loop seam, including a very slight drift in the carrier.
        const u=tau*i/period,a=phase+.32*sin(4*u)+.12*sin(7*u)
        const horn=.244*sin(a)+.122*sin(2*a+.54)+.143*sin(3*a-.21)+.078*sin(5*a+.39)+.041*sin(7*a+.18)
        const body=.061*sin(.5*a)+.043*sin(a+3*u)+.033*sin(3*a-8*u+.67)
        rough+=.63*(random()-.5-rough)
        dry[i]=(horn+body+.045*rough)*(1-.075*high-.12*4*k*(1-k))
      }
      // Short street returns carry the previous tone through each turn.
      for(let i=0;i<samples.length;i++){
        const n=i+period
        samples[i]=dry[i%period]+.16*dry[(n-552)%period]+.107*dry[(n-1320)%period]+.054*dry[(n-2232)%period]
      }
      break
    }
    case 'convoy':
    case 'diesel':
      for(const [f,v] of [[18,.45],[36,.53],[54,.36],[90,.23],[108,.21],[144,.11],[198,.07]])
        tone(0,2.08,v,f,f,.001,0)
      for(let i=0;i<36;i++)noise(i/18,.08,.102,63,496,.004,3)
      noise(0,2.08,.19,98,510,.001,0)
      break
    case 'motor':
      // A periodic firing order, with half-order pulses and a little intake noise.
      for(const [f,v] of [[24,.31],[48,.47],[72,.16],[96,.19],[144,.14],[192,.085],[288,.046],[336,.037],[480,.024]])
        tone(0,2.08,v,f,f,.001,0)
      noise(0,2.08,.121,117,702,.001,0)
      break
    case 'rolling':noise(0,2.08,.47,85,1100,.001,0);noise(0,2.08,.12,1180,5200,.001,0);break
    case 'air':noise(0,2.08,.32,73,370,.001,0);noise(0,2.08,.084,550,2900,.001,0);break
    case 'fire':
      noise(0,2.08,.51,50,680,.001,0)
      for(let i=0;i<43;i++)noise(random()*2,.064,.036+.22*random()**3,1250,7000)
      break
    case 'skid':
      noise(0,2.08,.36,1360,3850,.001,0)
      for(const [f,v] of [[785,.22],[902,.13],[1567,.07]]){
        for(let i=0;i<samples.length;i++){
          const t=i/rate
          samples[i]+=v*sin(tau*f*t+.58*sin(tau*16*t)+1.2*sin(tau*3*t))
        }
      }
      break
    case 'winch':
      tone(0,2.08,.21,148,148,.001,0)
      noise(0,2.08,.26,414,2600,.001,0)
      tone(0,2.08,.091,712,712,.001,0)
      break
    default:knock(0,.23,730)
  }
  if(loop){
    end=length*rate
    for(let i=0;i<.08*rate;i++){
      const mix=i/(.08*rate)
      samples[i]=mix*samples[i]+(1-mix)*samples[end+i]
    }
  }
  const out=context.createBuffer(1,end,rate),data=out.getChannelData(0)
  for(let i=0;i<end;i++)data[i]=Math.tanh(samples[i])
  return out
}

const exchanges=[
  ['Bussen går om en minut!', 'Då får vi skynda oss!'],
  ['Har du sett min cykel?', 'Där vid stationen.'],
  ['Ska vi gå längs kanalen?', 'Ja, det är så fint idag.'],
  ['Hej! Hur är läget?', 'Bara bra, tack. Själv då?'],
  ['Ska vi ta en fika?', 'Gärna! Jag känner ett ställe.'],
  ['När går tåget till Lund?', 'Om tio minuter, tror jag.'],
  ['Vi ses på torget sen!', 'Ja, klockan fem.'],
  ['Vart ska du nu?', 'Jag ska ner till hamnen.'],
  ['Vet du vägen till Stortorget?', 'Ja, gå över bron och sedan rakt fram.']
]
// Attenuate after resolving aliases so a punch and its thud share one mix.
// Leave quieter interaction cues and the persistent master switch alone.
const trim={thud:.43,bat:.42,land:.44,crash:.39,scrape:.52,glass:.39,metal:.44,wood:.49,slam:.55,
  pop:.44,shotgun:.38,minigun:.36,explosion:.29,puff:.47,burst:.47,vista:.43,swish:.59,cry:.58}
const pref='junction.audio'
function mixer(){
  let ctx,bus,level,enabled=true,paused=false,bound=false
  let listener,heading=0,previous={},cooldown=7,answer,ownSpeech,duo=floor(random()*exchanges.length)
  const sounds=new Map(),beds=new Map(),playing=new Set(),actors=new WeakMap(),cars=new WeakMap()
  try{if(globalThis.document?.body?.dataset?.replayStage!=='1')enabled=localStorage.getItem(pref)!=='off'}catch{}
  function unlock(){
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext
    if(!enabled||!Audio)return
    try{
      if(!ctx){
        const c=new Audio({latencyHint:'interactive'})
        const compress=c.createDynamicsCompressor()
        compress.threshold.value=-16;compress.knee.value=12;compress.ratio.value=5
        compress.attack.value=.002;compress.release.value=.245
        level=c.createGain();level.gain.value=paused?0:.78
        bus=c.createGain()
        bus.connect(compress);compress.connect(level);level.connect(c.destination)
        ctx=c
      }
      if(ctx.state!=='running')ctx.resume()?.catch(()=>{})
    }catch{} // No sound permission or audio hardware: the game remains usable.
  }
  function bind(){
    if(bound||!globalThis.document)return
    bound=true
    for(const type of ['pointerup','pointerdown','keydown'])document.addEventListener(type,unlock,{capture:true,passive:true})
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
    globalThis.addEventListener?.('pagehide',pause)
  }
  function hush(){
    answer=null
    if(ownSpeech){
      try{speechSynthesis.cancel()}catch{}
      ownSpeech=null
    }
  }
  function fadeOut(){
    hush()
    previous.gait=null;previous.walkMode=null;previous.patrol=null
    if(!ctx)return
    level.gain.setTargetAtTime(0,ctx.currentTime,.009)
    for(const {node} of beds.values())node.stop(ctx.currentTime+.05)
    for(const source of playing)source.stop(ctx.currentTime+.05)
    playing.clear();beds.clear()
  }
  function pause(){
    if(paused)return
    paused=true;fadeOut()
  }
  function enable(value){
    enabled=!!value
    try{localStorage.setItem(pref,enabled?'on':'off')}catch{}
    if(!enabled)fadeOut()
    else{unlock();if(ctx&&!paused)level.gain.setTargetAtTime(.78,ctx.currentTime,.025)}
  }
  function sample(name){
    if(!sounds.has(name))sounds.set(name,bake(ctx,name))
    return sounds.get(name)
  }
  function spatial(at,reach){
    if(!at||!listener||!Number.isFinite(at.x+at.z))return {gain:1,pan:0}
    const dx=at.x-listener.x,dz=at.z-listener.z
    const height=Number.isFinite(at.level)?at.level:at.y||0
    const distance=hypot(dx,dz,height-(listener.level||0))
    return {distance,gain:1/sqrt(1+(distance/reach)**2),pan:.92*(dx*Math.cos(heading)-dz*Math.sin(heading))/max(1,distance)}
  }
  function play(name,at,volume=1,pitch=1,delay=0,stereoBias=0){
    if(!enabled||paused||!ctx||ctx.state!=='running'||!name)return
    const kind=aliases[name]||name,loud=kind==='explosion'||kind==='crash'||kind==='pop'
    if(playing.size>=(loud?32:22))return
    const {gain,pan:position}=spatial(at,kind==='explosion'?43:loud?14:3.2)
    const pan=max(-1,min(1,position+stereoBias))
    volume*=trim[kind]??1
    if(volume*gain<.026)return
    if(loud||kind==='puff'||kind==='burst'||kind==='vista'){cooldown=max(9,cooldown);hush()}
    const node=ctx.createBufferSource(),amp=ctx.createGain()
    node.buffer=sample(kind)
    node.playbackRate.value=pitch*(1+(random()-.5)*(kind.startsWith('step:')?.052:.106))
    amp.gain.value=volume*gain
    node.connect(amp)
    if(pan&&ctx.createStereoPanner){
      const panNode=ctx.createStereoPanner()
      panNode.pan.value=pan; amp.connect(panNode);panNode.connect(bus)
    }else amp.connect(bus)
    playing.add(node);node.onended=()=>playing.delete(node)
    node.start(ctx.currentTime+delay)
  }
  function footfall(p,s,material,volume,fast){
    const shoe=s.gait?.feet.find(f=>f.side===s.side)
    const surface=Object.hasOwn(soles,material)?material:paving(shoe||p)
    // Keep six different variations per surface and gait, avoiding adjacent
    // repeats or reuse of the last sound played by this foot.
    let take=floor(random()*6)
    while(take===s.lastTake||take===s.otherTake)take=(take+1)%6
    s.otherTake=s.lastTake;s.lastTake=take
    const side=s.side||1
    const name='step:'+surface+':'+(fast?'run':'walk')+':'+take
    const weight=(.94+.12*random())*(1+.018*side)
    const pitch=(fast?1.025:.985)+.009*side
    const local=p===listener
    const bias=local?.092*side*Math.cos((p.angle||0)-heading):0
    play(name,local?null:p,volume*weight*(local?.41:.33),pitch,0,bias)
  }
  function bed(kind,volume,pitch,pan=0,cutoff){
    let voice=beds.get(kind)
    if(volume<.001&&!voice)return
    if(!voice){
      const node=ctx.createBufferSource(),amp=ctx.createGain(),stereo=ctx.createStereoPanner?.()
      node.buffer=sample(kind);node.loop=true
      node.playbackRate.value=pitch;amp.gain.value=0
      const filter=cutoff&&ctx.createBiquadFilter?.()
      if(filter){
        filter.type='lowpass';filter.Q.value=-3;filter.frequency.value=cutoff
        node.connect(filter);filter.connect(amp)
      }else node.connect(amp)
      if(stereo){amp.connect(stereo);stereo.connect(bus)}
      else amp.connect(bus)
      node.start();beds.set(kind,voice={node,amp,stereo,filter,last:ctx.currentTime})
    }
    const now=ctx.currentTime
    if(volume>=.001)voice.last=now
    else if(now-voice.last>.56){voice.node.stop();beds.delete(kind);return}
    const smooth=(param,v,t)=>{
      if(abs(param.value-v)>.0009)param.setTargetAtTime(v,now,t)
    }
    smooth(voice.amp.gain,volume,kind==='skid'?.033:.076)
    smooth(voice.node.playbackRate,pitch,.075)
    if(voice.stereo)smooth(voice.stereo.pan,pan,.077)
    if(voice.filter&&cutoff&&abs(voice.filter.frequency.value-cutoff)>6)
      voice.filter.frequency.setTargetAtTime(cutoff,now,.095)
  }

  // Never send text or identifiers to a network speech service. Speak only
  // if two people are still nearby and a Swedish voice is installed locally.
  function speak(actor,line,which){
    const synth=globalThis.speechSynthesis
    if(!synth||synth.speaking||synth.pending||!actor||actor.action||actor.angry||!actor.g.visible)return false
    const {gain}=spatial(actor,2.4)
    if(gain<.29)return false
    try{
      const voices=synth.getVoices().filter(v=>v.localService&&/^sv(-|$)/i.test(v.lang))
      if(!voices.length)return false
      const u=new SpeechSynthesisUtterance(line)
      u.voice=voices[which%voices.length];u.lang=u.voice.lang
      u.pitch=which?.96:1.04;u.rate=which?1.06:1;u.volume=.33*gain
      u.onend=u.onerror=()=>{if(ownSpeech===u)ownSpeech=null}
      ownSpeech=u;synth.speak(u)
      return true
    }catch{ownSpeech=null;return false}
  }
  function crowd(dt,people,quiet){
    let first,second,threat=false
    cooldown-=dt
    for(const p of people){
      const flash=!!(p.armed?.gun?.visible&&p.armed.spark?.visible)
      const prev=actors.get(p)
      if(flash&&!prev?.flash&&!p.responseGuard)play('gun',p,.94)
      if(p.angry||p.responseGuard&&p.armed?.gun.visible)threat=true
      if(p.dog?.startle>0&&!prev?.startle)play('bark',p,.82,1.24)
      if(p.action==='fall'&&p.t>=.52&&prev?.fallen===false)play('land',p,.51)
      if(p.angry&&p.action==='strike'&&p.hit&&!prev?.hit)play('thud',p,.73)
      const record=prev||{}
      if(p.scream&&p.scream!==record.scream&&p.flee>0&&p.g.visible)
        play('cry',p,.66,.78+random()*.42,random()*.24)
      record.scream=p.scream
      const chase=p.angry&&p.action==='run'
      const walk=p.g.visible&&!p.cycle&&!p.resting&&!p.ragdoll&&!p.bump&&(chase||!p.action)&&p.pace>.08
      const style=(p.head||p.study)&&!chase?'commuter':'stride'
      if(planted(record,p,dt,style,walk)&&spatial(p,2).gain>(chase?.145:.29))
        footfall(p,record,null,chase?.58:.19,chase)
      record.flash=flash;record.startle=p.dog?.startle;record.hit=p.hit;record.fallen=p.action==='fall'&&p.t>=.52
      if(!prev)actors.set(p,record)
      if(quiet&&cooldown<0&&p.chat?.lead&&!p.angry&&!p.action&&p.g.visible&&hypot(p.x-listener.x,p.z-listener.z)<6){
        first=p;second=p.chat.with
      }
    }
    if(!quiet||threat){hush();return}
    if(answer){
      answer.t+=dt
      if(answer.t>5)answer=null
      else if(answer.t>.86&&!ownSpeech){speak(answer.who,answer.line,1);answer=null}
    }
    if(cooldown<0&&second){
      const [a,b]=exchanges[duo++%exchanges.length]
      if(speak(first,a,0))answer={who:second,line:b,t:0}
      else{play('murmur',first,.35,1.18);play('murmur',second,.29,.88,1.16)}
      cooldown=8+random()*7
    }
  }
  function engines(dt,outside,vehicle,inside){
    let driver=vehicle.occupied,near=null,fire=null,heat=0,best=0
    for(const car of outside.fleet){
      const data=cars.get(car)||{}
      const broken=!!car.wrecked,tyres=car.tyres?.size||0
      if(!inside&&broken&&!car.bike&&!car.totaled){
        if(!data.broken){
          play('explosion',car,1,.86,.052)
          if(car.bus){play('explosion',car,.45,1.19,.28);play('explosion',car,.38,.83,.57)}
        }
        const {gain}=spatial(car,4)
        if(gain>heat){heat=gain;fire=car}
      }else if(!inside&&!broken){
        if(tyres>(data.tyres||0))play('thud',car,.95,1.67)
        if(car!==driver&&(car.lane?.velocity||hypot(car.vx,car.vz))>.7){
          const {gain}=spatial(car,6)
          if(gain>best){best=gain;near=car}
        }
      }
      data.broken=broken;data.tyres=tyres;cars.set(car,data)
    }
    bed('fire',heat*.175,.93,spatial(fire,4).pan)
    let patrol,signal,closest=Infinity,rumble=0,convoyPan=0,rpm=1
    if(!inside&&outside.responseVehicles?.length)for(const u of outside.responseVehicles){
      if(u.active===false||u.wrecked||u.retire||u.kind==='barrier')continue
      if(u.kind==='patrol'){
        // Keep one voice. A small handoff margin prevents stereo chatter
        // when two cars on opposite sides are nearly equidistant.
        const mix=spatial(u,11),rank=mix.distance-(u===previous.patrol?2:0)
        if(rank<closest&&mix.distance<115){closest=rank;patrol=u;signal=mix}
        continue
      }
      const {gain,pan}=spatial(u,14)
      if(gain>rumble){
        rumble=gain;convoyPan=pan
        rpm=(u.kind==='tank'?.82:1.04)+clamp(abs(u.speed)/21)*.51
      }
    }
    if(patrol){
      const {distance,gain,pan}=signal
      // Relative range includes movement of the listener. Reject scene
      // jumps and unit handoffs before applying a modest Doppler shift.
      const closing=patrol===previous.patrol&&dt>0&&dt<.2?(previous.range-distance)/dt:0
      const radial=abs(closing)>90?0:max(-27,min(27,closing))
      const volume=.059*gain*clamp((115-distance)/35)
      bed('siren',volume,343/(343-radial),pan*.83,890+4550*gain*gain)
      previous.range=distance
    }else bed('siren',0,1)
    previous.patrol=patrol
    bed('convoy',rumble*.074,rpm,convoyPan)
    const phase=vehicle.phase
    if(phase!==previous.phase){
      if(phase==='water')play('water',null,1.22,.77)
      if(phase==='diving'||phase==='tumble'){play('swish');play('land',null,1,.88,.46)}
      if(phase==='entering'||phase==='exiting')play(driver?.boat?'water':vehicle.bike||driver?.forklift?'metal':'door',null,.87,vehicle.bus?.76:1)
      if(phase==='driving')play(driver?.boat?'water':vehicle.bike||driver?.forklift?'click':'door',null,.76,1.09)
    }
    if(phase==='diving'||phase==='water'||driver?.wrecked)driver=null
    const v=inside?null:driver||near
    const speed=v?(v.lane?.velocity||hypot(v.vx||0,v.vz||0)):0
    const accel=v&&v===previous.car?clamp((speed-previous.speed)/max(.001,dt*11)):0
    const total=v?(driver?1:best*.41):0
    const pan=driver?0:spatial(near,6).pan
    if(v?.boat){
      const wash=(previous.roll||0)+speed*dt
      if(wash>6)play('water',v,.24,.89)
      previous.roll=wash%6
    }else if(v&&(v.bike&&v.kind!=='scooter'&&v.kind!=='motorcycle'||v.tyres?.size)){
      // Freewheel clicks on bikes, a wheel-speed knock on a damaged tyre.
      const period=v.bike?.43:2.08
      const roll=(previous.roll||0)+speed*dt
      if(roll>=period)play(v.bike?'click':'thud',v,v.bike?.21:.35,v.bike?1.57:1.28)
      previous.roll=roll%period
    }else previous.roll=0
    const spin=v?.wheelSlip||0
    const note=engineNote(v,speed+spin,accel)
    const braking=!!(v&&!v.boat&&v.braking&&speed>3)
    const slip=v&&!v.boat&&!v.bike&&(speed>3||spin)?clamp((v.skid||0)+(braking?.19:0)):0
    if(braking&&!previous.braking)play('brake',v,.37,v.bus?.79:v.bike?1.67:1.1)
    for(const kind of ['motor','electric','diesel'])
      bed(kind,note?.bed===kind?note.volume*total:0,note?.rate||1,pan)
    const rolling=v&&!v.boat&&!v.tumble&&!v.inverted
    bed('rolling',rolling?clamp(speed/(v.bike?5:21))*(v.bike?.043:.061)*total:0,.67+speed*.04,pan)
    bed('skid',slip*.176*total,.81+.32*slip+.006*speed,pan)
    const stats=vehicle.stats
    if(stats){
      const prior=previous.stats||{}
      if(stats.shelters>prior.shelters)play('crash',v,.63)
      if(stats.shattered>(prior.shattered||0))play('glass',v,.82,.92)
      if(stats.panes>prior.panes)play('glass',v)
      if(stats.rails>prior.rails||stats.signs>prior.signs||stats.bikes>prior.bikes)play('metal',v)
      if(stats.trees>prior.trees)play('wood',v)
      if(stats.bumps>prior.bumps)play('thud',v)
      previous.stats={...stats}
    }
    previous.speed=speed;previous.braking=braking;previous.car=v;previous.phase=phase
  }
  // Drive the small movements from the same clock as the animation. In
  // particular, don't start drawing or wiping during the approach walk.
  const impact={pet:'bark',apple:'leaves',branch:'branch',slam:'slam',spin:'swish',smash:'thud',kick:'thud',touch:'click',inspect:'cloth'}
  function gestures(gesture){
    const kind=gesture?.kind
    if(!kind){previous.gesture=null;return}
    const fresh=previous.gesture!==kind
    const last=fresh?-1:previous.time
    const t=gesture.progress
    if(fresh){
      previous.contact=false
      if(kind==='sit')play('sit',null,.86,.92)
    }
    const crosses=at=>last<at&&t>=at
    const rhythm=(count,start,end)=>t>=start&&t<end&&floor(t*count)>floor(last*count)
    if(crosses(0))play(kind==='tag'?'click':'cloth',null,.69)
    if(kind==='tag'||kind==='draw'){
      const writing=kind==='tag'?rhythm(28,.24,.83):rhythm(15,.13,.90)
      if(writing)play(kind,null,.88,.86+.48*random())
      if(kind==='tag'&&crosses(.94))play('click',null,.74,.92)
    }else if(kind==='wipe'||kind==='brush'){
      if(rhythm(8,.12,.91))play('wipe',null,.96,.84+.34*random())
    }else if(kind==='apple'||kind==='branch'){
      if(rhythm(10,.09,.83))play('step',null,.48,.77)
      if(crosses(.3)||crosses(.69))play('leaves',null,.96)
      if(crosses(.86))play(kind==='apple'?'wood':'land',null,.53,kind==='apple'?1.72:1)
    }else if(kind==='drum'){
      if(rhythm(5,.16,.84))play('metal',null,.58,1.05+.14*random())
    }else if(kind==='spin'){
      if(crosses(.14))play('metal',null,.34)
      if(crosses(.32))play('swish',null,1,.65)
      if(crosses(.88))play('step')
    }else if(kind==='slam'){
      if(crosses(.23))play('cloth')
      if(crosses(.36))play('scrape',null,.53,.78)
      if(crosses(.705))play('swish',null,.81)
    }else if((kind==='kick'||kind==='smash')&&crosses(.27))play('swish',null,.9)
    const contact=gesture.contacted
    if(contact&&!previous.contact&&impact[kind])play(impact[kind],null,kind==='pet'?.51:.91)
    previous.contact=contact;previous.gesture=kind;previous.time=t
  }
  function actions(player,balance){
    const {action,pulse=0,t=0}=player
    if(pulse>(previous.pulse||0)+.002)play(balance?.equipped||player.heldArcade||'pop')
    previous.pulse=pulse
    const fresh=action!==previous.action||t<previous.clock
    if(action==='strike'&&!player.heldArcade){
      const last=fresh?-1:previous.clock
      const combo=player.combo
      for(let i=0;i<(combo?6:1);i++){
        const at=combo?.38+.48*i:.26
        if(last<at-.18&&t>=at-.18)play('swish',null,.93,combo?.84:1.1)
        if(last<at&&t>=at)play(combo?'bat':'punch')
      }
    }else if(fresh){
      if(action==='hug'||action==='plead')play('cloth',null,.76,.83)
      else if(action==='ouch')play('thud',null,.58,.79)
      else if(action==='down'&&!previous.airborne)play('land',null,.91,.79,.38)
    }
    previous.action=action;previous.clock=t
    const picking=!!balance?.picking
    if(!picking&&previous.picking)play('click',null,.91,.73)
    if(previous.equipped&&!balance?.equipped)play('click',null,.68,.67,.19)
    previous.picking=picking;previous.equipped=balance?.equipped
  }
  function update(dt,{player,outside,vehicle,gesture,hook,drains,vault,lowerStep,falling,inside,trip,balance,hp,yaw,surface,grounded=true}){
    listener=player;heading=yaw||0
    if(globalThis.document?.hidden)return
    if(paused){
      paused=false
      if(enabled&&ctx)level.gain.setTargetAtTime(.78,ctx.currentTime,.022)
    }
    if(!enabled||!ctx||ctx.state!=='running')return
    engines(dt,outside,vehicle,inside)
    crowd(dt,inside?[]:outside.people,!inside&&hp>0&&!vehicle.active&&!player.action&&!gesture?.active&&!player.rooftop)
    gestures(gesture)
    actions(player,balance)
    const airborne=!!falling,climbing=!!drains?.moving,rope=!!hook?.moving
    const lift=trip?.mode==='lift',jump=!!vault?.active,step=!!lowerStep?.active
    const wet=!!player.swimming
    const station=!inside&&!player.rooftop&&abs(player.x)<4.44&&player.z>3.18&&player.z<5.54
    const flight=trip?.mode==='stairs'&&trip.t>.52
    const canal=!inside&&!wet&&player.level<0&&player.level> -3.24
    const material=surface||(station||flight||canal?'stairs':inside?'indoor':player.rooftop?'roof':null)
    const free=grounded&&!vehicle.active&&!jump&&!airborne&&!climbing&&!rope&&!lift&&!step
    const landing=free&&!wet&&(previous.airborne||previous.jump||previous.step||previous.rope||previous.climbing)
    const walking=free&&!landing&&hp!==0&&!player.action&&!player.dive&&player.pace>.08
    const mode=wet?'swim':station?'station':flight?'flight':canal?'canal':player.offsetStudy>.5?'traveller':'stride'
    if(planted(previous,player,dt,mode,walking)){
      const effort=clamp(player.pace)
      if(wet)play('water',null,.17+.25*effort)
      else{
        const fast=previous.gait?previous.gait.run>.5:effort>.79
        const volume=(.45+.25*effort)*(1-.42*clamp(player.crouch||0))
        footfall(player,previous,material,volume,fast)
      }
    }
    if(wet&&!previous.wet)play('water',null,1.13,.85)
    if(jump&&!previous.jump)play('swish')
    if(step&&!previous.step)play('cloth')
    if(landing){
      previous.contactGap=0
      if(previous.airborne)play('land',null,1,.79)
      else if(previous.jump||previous.step)footfall(player,previous,material,1.04,true)
      else footfall(player,previous,material,.91,false)
    }
    if(rope&&!previous.rope){play('metal',null,.67,1.36);play('swish',null,.8)}
    if(climbing&&floor(ctx.currentTime*4)!==previous.beat)play('metal',null,.32,.88)
    if(lift&&!previous.lift){play('door',null,.58);play('bell',null,.36,.95)}
    if(previous.inside!==undefined&&!!inside!==previous.inside&&!lift&&!previous.lift)play('door',null,.69)
    bed('winch',rope?.14:lift?.087:0,rope?1.15:.64)
    bed('air',inside?0:airborne?.21:player.rooftop?.047:0,airborne?1.74:1)
    Object.assign(previous,{wet,airborne,jump,step,rope,climbing,lift,beat:floor(ctx.currentTime*4),inside:!!inside})
  }
  // Three schedules the next frame after the callback returns. Isolate
  // Web Audio failures so a failed sound cannot stop the street simulation.
  let report
  const guard=fn=>(...args)=>{
    try{return fn(...args)}catch{
      enabled=false
      try{fadeOut()}catch{}
      report?.()
    }
  }
  return {bind,enable:guard(enable),get enabled(){return enabled},pause:guard(pause),
    play:guard(play),update:guard(update),onFailure(fn){report=fn}}
}
export const sound=mixer()
