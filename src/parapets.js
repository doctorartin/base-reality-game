// Narrow rails are supports for a deliberate climb only. Keep these out
// of the ordinary terrain height, automatic landing and camera queries.
const {abs,hypot,min,max,floor}=Math
const cell=x=>floor(x/4),key=(i,j)=>i*100000+j

// One half of a horizontal rectangular cap. Its longest side is the
// diagonal; the other long side and the short edge give the centreline.
export function railIndex(){
  const bins=new Map()
  function cap(a,b,c,y){
    const ab=(a.x-b.x)**2+(a.z-b.z)**2,bc=(b.x-c.x)**2+(b.z-c.z)**2,ca=(c.x-a.x)**2+(c.z-a.z)**2
    // Choose the corner opposite the diagonal. Ignore non-rectangular
    // trim, narrow window ledges and isolated posts.
    let o=a,u=b,v=c
    if(ab>bc&&ab>=ca){o=c;u=a;v=b}
    else if(ca>=bc){o=b;u=c;v=a}
    let dx=u.x-o.x,dz=u.z-o.z,hx=v.x-o.x,hz=v.z-o.z
    if(dx*dx+dz*dz<hx*hx+hz*hz){[dx,hx]=[hx,dx];[dz,hz]=[hz,dz]}
    const len=hypot(dx,dz),w=hypot(hx,hz)
    if(len<.52||w<.019||w>.36||abs(dx*hx+dz*hz)>.025*len*w)return
    const x=o.x+hx/2,z=o.z+hz/2
    segment(x,z,x+dx,z+dz,w,y)
  }
  function segment(x,z,u,v,w,y,end=y,row){
    const dx=u-x,dz=v-z,len=hypot(dx,dz)
    if(len<.01)return
    const rail={x,z,len,w,y,end,row,tx:dx/len,tz:dz/len}
    for(let i=cell(min(x,x+dx));i<=cell(max(x,x+dx));i++)
      for(let j=cell(min(z,z+dz));j<=cell(max(z,z+dz));j++){
        const k=key(i,j)
        if(!bins.has(k))bins.set(k,[])
        bins.get(k).push(rail)
      }
  }
  function hit(p,ux,uz,reach,current){
    let best
    for(let i=cell(p.x-reach-.2);i<=cell(p.x+reach+.2);i++)
      for(let j=cell(p.z-reach-.2);j<=cell(p.z+reach+.2);j++){
        for(const {x,z,tx,tz,len,w,y,end,row} of bins.get(key(i,j))||[]){
          if(row!==current)continue
          const dot=ux*tz-uz*tx
          if(abs(dot)<.56)continue
          const d=((x-p.x)*tz-(z-p.z)*tx)/dot
          if(d<.02||d>reach+w/2)continue
          const u=p.x+d*ux,v=p.z+d*uz,s=(u-x)*tx+(v-z)*tz
          if(s<-.008||s>len+.008)continue
          const level=y+(end-y)*s/len
          if(level<=p.level+.21||level>p.level+3.001)continue
          if(best&&(d>best.d+.12||d>=best.d-.12&&level<=best.level))continue
          best={x:u,z:v,d,level,nx:dot>0?tz:-tz,nz:dot>0?-tx:tx}
        }
      }
    return best
  }
  return {cap,segment,hit,clear:()=>bins.clear()}
}
