// Active, rendered intervals only. This is a private drive diagnostic, not a replay.
// No touch traces, journeys, device IDs, upload names or world coordinates.
export const zones=['all','streets','first','unbuilt','return','moving','beyond']
export const fields=['frames','ms','fps','p50','p95','p99','peak','slow','stalls','low','high','width','height','draws','triangles','cpu95']
export const limits=[90000,625000,10000,5000,5000,5000,1200000,90000,90000,100,100,32768,32768,100000,100000000,5000]
const bin=ms=>Math.min(5000,Math.round(ms*10))
class Window {
  times=new Uint32Array(5001)
  cpu=new Uint32Array(5001)
  n=0;ms=0;max=0;over50=0;stalls=0;low=101;high=0;w=0;h=0;draw=0;tri=0
  add(ms,cpu,scale,canvas,render){
    this.n++;this.ms+=ms
    this.times[bin(ms)]++
    this.cpu[bin(cpu)]++
    this.max=Math.max(this.max,ms)
    if(ms>50)this.over50++
    if(ms>=250)this.stalls++
    this.low=Math.min(this.low,scale)
    this.high=Math.max(this.high,scale)
    const {width,height}=canvas
    if(!this.w||width*height<this.w*this.h){this.w=width;this.h=height}
    this.draw=Math.max(this.draw,render.calls)
    this.tri=Math.max(this.tri,render.triangles)
  }
  summary(){
    if(!this.n)return []
    // Times and FPS are fixed point in tenths. Quantiles saturate at 500 ms.
    const pct=(h,q)=>{
      let k=Math.ceil(this.n*q)
      for(let i=0;i<h.length;i++)if((k-=h[i])<=0)return i
      return 5000
    }
    return [this.n,Math.max(1,Math.round(this.ms)),Math.round(10000*this.n/this.ms),
      pct(this.times,.50),pct(this.times,.95),pct(this.times,.99),Math.round(10*this.max),
      this.over50,this.stalls,this.low,this.high,this.w,this.h,this.draw,this.tri,pct(this.cpu,.95)]
  }
}
export class DriveSample {
  constructor(directional=false){
    this.directional=directional
    this.stats=Object.fromEntries(zones.map(z=>[z,new Window()]))
    this.last=null
    this.ghost=null
    this.entries=this.exits=this.crossings=this.losses=0
    this.used=0
    this.current=-1
    this.repeated=false
    this.worst=null
    this.ticks=new Float64Array(8192)
    this.pause()
  }
  pause(){
    this.last=null
    this.oldest=this.next=0
    if(this.directional){this.ghost=null;this.until=-Infinity}
  }
  add(now,cpu,scale,canvas,render,speed,ghost,gate,outside=false){
    if(ghost!==this.ghost){
      if(this.ghost!==null){
        if(ghost)this.entries++
        else this.exits++
        if(this.directional){
          // Count the interval spanning the change, then 2 s in the destination.
          // A quick reversal starts the opposite window immediately. The first
          // sample after a teleport, pause or seat change cannot be a crossing.
          this.crossings++
          this.until=now+2000
        }else if(gate>=0)this.crossings++
      }
      this.ghost=ghost
    }
    if(this.current!==gate){
      this.current=gate
      this.repeated=gate>=0&&!!(this.used&(1<<gate))
      if(gate>=0)this.used|=1<<gate
    }
    if(this.last==null){this.last=now;this.ticks[this.next++]=now;return}
    const dt=now-this.last
    if(!(dt>0))return
    this.last=now
    const a=this.ticks
    a[this.next++%a.length]=now
    if(this.next-this.oldest>=a.length)this.oldest++
    while(this.next-this.oldest>1&&a[(this.oldest+1)%a.length]<=now-10000)this.oldest++
    const span=now-a[this.oldest%a.length]
    if(span>=10000){
      const f=Math.round(10000*(this.next-this.oldest-1)/span)
      this.worst=Math.min(f,this.worst??f)
    }
    const add=b=>b.add(dt,cpu,Math.round(scale*100),canvas,render)
    add(this.stats.all)
    const crossing=this.directional?now<this.until:gate>=0
    const inbound=this.directional?!ghost:this.repeated
    add(crossing?(inbound?this.stats.return:this.stats.first):ghost?this.stats.unbuilt:this.stats.streets)
    if(Math.abs(speed)>=1)add(this.stats.moving)
    if(ghost&&outside)add(this.stats.beyond)
  }
  report(){
    return {entries:this.entries,exits:this.exits,crossings:this.crossings,losses:this.losses,worst:this.worst,
      samples:zones.map(k=>this.stats[k].summary())}
  }
}
