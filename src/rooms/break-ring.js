// A broken rim is a union of small convex sectors. Keep the same undulations
// for the street, the inside lining, debris, collision and camera. Each seed
// comes from the contact, so re-streaming never changes a hole's outline.
const {sin,cos,abs,PI,floor}=Math
export function breakRing(x,y,rx,ry,seed,{car=false,glass=false,skew=0,rough=1}={}){
  let state=(floor(1e4*seed)^0xa510bf47)>>>0
  const rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)>>>8)/16777216
  const n=rx+ry<1.6?8:glass?15:car?12:14
  const phi=rnd()*PI*2,turn=PI*2/n
  const point=(a,k)=>{
    const shape=v=>car?Math.sign(v)*abs(v)**.74:v
    return [x+rx*k*shape(cos(a))+skew*sin(a)*.48,y+ry*k*shape(sin(a))]
  }
  const dents=[]
  for(let i=0;i<n;i++){
    const a=phi+(i+.39*(rnd()-.5))*turn
    const radius=1-rough*(.022+.071*rnd()+.03*cos(3*a+seed))
    dents.push({a,p:point(a,radius)})
  }
  const rim=[],pieces=[]
  for(let i=0;i<n;i++){
    const {p:first,a}=dents[i],{p:last,a:angle}=dents[(i+1)%n]
    const b=angle+(i===n-1?2*PI:0)
    const t=.14+.72*rnd(),k=1+rough*(.132*rnd()-.005)
    const apex=point(a+t*(b-a),k)
    const arc=[first,apex,last]
    // Some breaks have a squared shoulder, others lose one long shard.
    if(!glass&&rnd()<.44){
      const blend=(a,b,k)=>a.map((v,j)=>v+(b[j]-v)*k)
      const l=blend(apex,first,.21+.27*rnd()),r=blend(apex,last,.11+.22*rnd())
      arc.splice(1,1,l,r)
    }
    rim.push(...arc.slice(0,-1))
    // At square corners a shoulder can turn inwards. Split it there so
    // every physical mask stays convex, with no cracks at sector seams.
    const orient=([u,v],[p,q],[s,t])=>(p-u)*(t-v)-(q-v)*(s-u)
    const c=[x,y],poly=[c,...arc]
    if(poly.every((q,i)=>orient(poly.at(i-1),q,poly[(i+1)%poly.length])>1e-8))pieces.push(poly)
    else for(let j=1;j<arc.length;j++)pieces.push([c,arc[j-1],arc[j]])
  }
  return {rim,pieces}
}
