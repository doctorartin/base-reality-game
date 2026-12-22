// A 256 px strip along the leaf sheet. Four original perennial silhouettes
// for the allotments, quay planters and flower borders. No new material pass.
import {random} from '../stockholm/surfaces.js'
import {from,tint} from '../stockholm/geometry.js'
const {cos,sin,PI,min,max,abs}=Math
const TAU=2*PI
export function herbarium(ctx){
  for(let i=0;i<4;i++){
    const c=ctx,rng=random(644434+i*2291)
    c.save()
    c.translate(i*256,1024)
    c.beginPath()
    c.rect(3,3,250,250)
    c.clip()
    function shape(x,y,w,h,a,C){
      c.fillStyle=C;c.beginPath();c.ellipse(x,y,w,h,a,0,TAU);c.fill()
    }
    function bloom(x,y,k){
      if(i===2){
        for(let l=0;l<9;l++){
          const a=l*TAU/9
          shape(x+cos(a)*6*k,y+sin(a)*4*k,6*k,1.644*k,a,'#ece8d6')
        }
        shape(x,y,3.8*k,2.4*k,0,'#e1ac30')
      }else if(i===0){
        const shade=['#f1afc5','#f7a498','#ffe1d2','#e47696','#f2a6ac'][Math.floor(rng()*5)]
        for(let l=0;l<14;l++){
          const a=l*2.39
          shape(x+cos(a)*l*k*.91,y+sin(a)*l*k*.61,6.51*k,4.244*k,a,l<7?'#d37591':shade)
        }
        shape(x,y,4.18*k,3.492*k,0,'#d78485')
        shape(x+.19,y-.684,2.3*k,1.727*k,.83,'#ffdaca')
      }else if(i===1){
        for(let l=0;l<16;l++){
          const w=(1.2-.038*l)*k
          shape(x+cos(l*3.283)*4*w,y-.785*k*l*3.2,3.817*w,3.616*w,-1.15,l%2?'#a897ce':'#846cb8')
        }
      }
    }
    for(let j=0;j<82;j++){
      const x=28+195*rng(),v=rng()
      const a=x+14-28*rng()
      const h=max(28,(254-146*v)*(.131+.869*Math.pow(sin(x*PI/256),.913)))
      const y=max(i===1?58:i===3?39:21,251-h)
      const lum=32+rng()*26-15*v
      c.strokeStyle='hsl('+(74+44*rng())+',34%,'+lum+'%)'
      c.lineWidth=1.28+1.11*rng()
      c.beginPath();c.moveTo(a,263);c.quadraticCurveTo(a,y,x,y);c.stroke()
      for(let k=0;k<8;k++){
        const s=k%2?-1:1,t=.07+.83*rng()
        const u=(x-a)*t*t+a
        const hue=i===3?55+34*rng():78+36*rng()
        const L=((i===3?23:14)+9*rng())*(.44+.56*sin(x*PI/256))
        const d=19+24*rng()+11*t-13*v
        shape(u+s*L*.52,243-12-t*h,L,(i===3?.92:4.22)+4*rng(),s*(1.668+1.19*rng()),
          'hsl('+hue+',33%,'+d+'%)')
      }
      if(i===3){
        if(rng()<.61){
          const l=8+22*rng(),r=1.7+rng(),tilt=.671*(rng()-.5)
          shape(x,y,l,r,PI/2+tilt,'#ad9b69')
          shape(x+.74,y-6,l*.917,.94,PI/2+tilt,'#efda9d')
        }
      }else if(j===0||v<.51&&rng()<.66)bloom(x,y,.59+rng()*.639)
    }
    c.restore()
  }
}
function uv(k,i){
  const u=k*.25
  return [u+(i%2?.247:.003),.003,u+(i%2?.003:.247),.198]
}

// Cross planes with a few tilted foreground tufts. The same geometry
// reads in profile on the path and from above across the water.
export function perennial(b,x,z,a,w,d,h,k,near=true,y=.03,index=0,tone){
  const C=tone||[0xfff0ec,0xf2eefc,0xfeffe7,0xf7eed4][k]
  const n=near?max(1,Math.ceil(w/1.524)):1,step=w/n
  for(let j=0;j<n;j++){
    const [e,s]=from(x,z,a,(j+.5-n*.5)*step)
    const col=tint(C,.91+.079*cos(5.124*(index+j)))
    const H=h*(.913+.143*sin(7.738*(j+index)))
    b.panel(e,y,s,step*1.04,H,a,col,'leaf',uv(k,j))
    if(!near)continue
    for(const l of [-1,1]){
      const [E,S]=from(e,s,a,.183*step*l,d*.225*l)
      const t=a+(.652+.342*sin(j*9.814))*l
      b.panel(E,y,S,min(step*1.033,d*1.11),H*.933,t,C,'leaf',uv(k,j+1))
      const q=(u,v,p)=>{
        const [X,Z]=from(E,S,a,u*step,v*d*l)
        return [X,y+H*p,Z]
      }
      b.face(q(-.438,.308,0),q(.438,.308,0),q(.422,.07,.852),q(-.417,.07,.809),col,'leaf',uv(k,j+2))
    }
  }
}
