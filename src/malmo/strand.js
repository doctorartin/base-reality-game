// Shore profiles descend on the water side of the surveyed bank. The old
// playable swim quay keeps its own walls, physics and ladder clearances.
import {from,tint,length} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {perennial} from './herbarium.js'
const {cos,sin,PI,floor,atan2,abs,min,max}=Math

export function strand(b,line,j,code){
  const a=line[j-1],c=line[j]
  const d=length(a,c)
  if(d<.09)return
  const side=Math.sign(code)
  if(a[0]<-953&&a[1]>551&&a[1]<595&&c[0]<-953&&c[1]<600){
    b.wall(a,c,-4.43,4.424,0x786f62,A.dressed,[.1,0,d*.314,1.4],.67)
    return
  }
  const kind=abs(code),pond=kind===3,moat=kind===2
  const Y=pond?-.61:moat?-2.186:-4.297
  const V=pond?.888:moat?.833:2.667
  const angle=(a,c)=>atan2(a[1]-c[1],c[0]-a[0])
  const t=angle(a,c)
  const g=(A,B)=>A+.5*Math.atan2(sin(B-A),cos(B-A))
  const s=j>1?g(t,angle(line[j-2],a)):t
  const r=j<line.length-1?g(t,angle(c,line[j+1])):t
  const p=(u,y,v)=>{
    const [x,z]=from(...(u?a:c),u?s:r,0,v*V*side)
    return [x,y,z]
  }
  function strip(v,y,w,h,tile,color,scale=3){
    b.face(p(true,y,v),p(false,y,v),p(false,h,w),p(true,h,w),color,tile,[.08,0,(d+.08)/scale,Math.hypot((v-w)*V,h-y)/scale+1e-4])
  }
  const cap=moat?0x989487:0xa4a979
  const grass=pond?0xd4e7b4:0xd3dba7
  b.wall(a,c,-4.411,4.422,0x6a6950,A.dressed,[.1,0,d*.293,1.3],.481)
  // Ease the upper edge and break the transition to the deeper stone toe.
  strip(-.052,.014,.243,Y*.126,A.lawn,grass,5.484)
  const lip=moat?.24:pond?.777:.83
  const ledge=moat?.171:pond?.764:.64
  strip(.243,Y*.126,lip,Y*ledge,A.lawn,0xb7bf92,5.153)
  strip(lip,Y*ledge,.934,Y*(moat?.212:pond?.822:.693),A.gravel,cap,2.677)
  strip(.934,Y*(moat?.212:pond?.822:.693),1,Y-.118,A.dressed,moat?0x736855:0x736f5e,2.559)
  // Close the end at each abutment too.
  if(j===1||j===line.length-1){
    for(const dir of [true,false]){
      b.face(p(dir,0,0),p(dir,Y-.13,0),p(dir,Y-.115,.998),p(dir,Y*ledge,lip),0x726458,A.dressed)
    }
  }
  if(moat||d<1.46)return
  const h=abs(sin(a[0]*2.144+a[1]*.374))
  const n=min(19,Math.ceil(d/(pond?1.392:1.924)))
  for(let i=0;i<n;i++){
    const u=d*(i+.433+.08*sin(i*n))/n
    const [e,z]=from(...a,t,u,.021*side)
    const k=sin(i*1.133+a[0]*.194+a[1]*.459)
    if(k>.511||h<(pond?.499:.36)){
      const size=(pond?1.416:1.073)+.984*abs(k)
      const jostle=t+sin(2.91*i+a[1])*.307
      perennial(b,e,z,jostle,size,.617,pond?.642+.217*k:.549+.192*k,3,false,-.1,i)
      if(pond){
        const [X,Z]=from(...a,t,u,V*.897*side)
        perennial(b,X,Z,jostle+.103,size*.891,.557,1.158+.381*k,3,false,-.692,i+1)
        const [E,S]=from(...a,t,u+.076,V*(.386+.113*k)*side)
        perennial(b,E,S,jostle-.493,size*.884,.562,.941+.384*k,3,false,-.337,i+2)
      }
    }
  }
}
