// Shared by the portable checker, the exterior and room panels. Coordinates
// always start at the submitted vertex, including clockwise footprints.
// Atlas columns, rows, jamb, top, height and optional arch spring line.
// Hit tests invert the renderer's cropped rectangle back to metres.
export const panePrints={
  27:[4,3,.04,.05,.91,.34],29:[4,3,.043,.045,.91],
  30:[4,3,.035,.038,.924],31:[4,4,.013,.024,.952]
}
const {hypot,min,max,abs}=Math
function at(ring,[i,t]){
  const [x,z]=ring[i],[a,b]=ring[(i+1)%ring.length]
  return [x+t*(a-x),z+t*(b-z)]
}

// Match the paired glass leaves in contract.glazedWidth, including the
// width limits at corners and near another entrance. Never narrow the
// ordinary 2.1 m reservation for a timber door or an off-bay opening.
function reserved(home,edge,length){
  const doors=home.doors||(home.entry?[home.entry]:[])
  return doors.filter(p=>p[0]===edge).map(p=>{
    const u=p[1]*length
    let radius=1.05
    if(home.skin==='glass'||home.skin==='curtain'){
      const [x,z]=at(home.ring,p)
      let span=min(3.18,2*min(u,length-u)-.37)
      for(const q of doors)if(q!==p){
        const [a,b]=at(home.ring,q)
        span=min(span,hypot(x-a,z-b)-.36)
      }
      radius=max(radius,span/2+.27) // .10 m door lintel plus .162 m arch trim
    }
    return {u,radius}
  })
}

export function windowRow(home,edge,k){
  const row=home.construction?.windows?.find(r=>r.edge===edge&&r.from<=k&&r.to>=k)
  if(!row)return null
  const {pattern,count,width:w,height:h,sill,balconies}=row,panes=[]
  if(pattern==='solid')return {pattern,panes}
  const [a,b]=home.ring[edge],[c,d]=home.ring[(edge+1)%home.ring.length]
  const length=hypot(a-c,b-d),doors=k===0?reserved(home,edge,length):[]
  for(let j=0;j<count;j++){
    const u=(j+.5)*length/count
    if(doors.some(p=>abs(u-p.u)<p.radius+w/2))continue
    const balcony=k>0&&(balconies==='each'||balconies==='alternate'&&j%2===0)
    panes.push({u,w,h,sill,balcony})
  }
  return {pattern,panes}
}
