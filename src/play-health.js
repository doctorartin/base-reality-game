// Fixed categories only. No raw exceptions, movement, account or device details.
export function playHealth(canvas,version,send,state){
 const seen=new Set(),reported=new Map()
 let frameAt=0,next=0,input=-Infinity,playing=0,slow=0,frames=0,mode='start',lost=false
 function discover(key){
   if(seen.has(key))return
   seen.add(key)
   send('found_'+key)
 }
 function issue(kind,loc=''){
   const now=performance.now()
   if(now-(reported.get(kind)??-Infinity)<60000)return
   reported.set(kind,now)
   send('health_'+kind,'v'+version+'.'+(innerWidth>innerHeight?'wide':'tall')+'.'+mode+loc)
 }
 const touch=()=>{input=performance.now()}
 for(const type of ['pointerdown','pointermove'])
   canvas.addEventListener(type,e=>{if(type!=='pointermove'||e.buttons)touch()},{passive:true})
 window.addEventListener('keydown',touch)
 document.addEventListener('visibilitychange',()=>{
   frameAt=next=frames=slow=0;input=-Infinity
 })
 window.addEventListener('error',e=>{
   if(e.error)issue('error',Number.isInteger(e.lineno)&&Number.isInteger(e.colno)?'.L'+e.lineno+'.C'+e.colno:'')
 })
 window.addEventListener('unhandledrejection',()=>issue('rejection'))
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;issue('gpu')})
 canvas.addEventListener('webglcontextrestored',()=>{lost=false;frameAt=0;issue('restored')})
 // A stopped animation loop may never reach the next frame. The timer
 // also runs after a blocked main thread resumes.
 const timer=setInterval(()=>{
   if(frameAt&&!document.hidden&&!state.paused()&&performance.now()-frameAt>4000)issue('stopped')
 },4000)
 timer.unref?.()
 function frame(context,now=performance.now()){
   mode=context
   if(document.hidden||lost){frameAt=0;return}
   if(now>=next){next=now+30000;send('presence')}
   const elapsed=frameAt?now-frameAt:0
   frameAt=now
   if(elapsed>2000)issue('gap')
   if(elapsed>0&&elapsed<1000){
     if(now-input<15000){
       playing+=elapsed
       if(playing>=15000){playing-=15000;send('playing')}
     }
     slow+=elapsed;frames++
     if(slow>=8000){
       if(frames*1000/slow<15)issue('slow')
       slow=frames=0
     }
   }
 }
 return {frame,discover,pause(){frameAt=slow=frames=0;input=-Infinity},issue}
}
