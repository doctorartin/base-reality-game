import {detailUV} from './exterior-finishes.js'

// Cut the wall into strips around selected features. Reveal faces taper
// inward so their full depth stays on the building side of the footprint.
export function recessedWall({face,features,details,edge,point,normal,length,height,finish,maps,reverse}){
  const selected=[]
  for(const spec of details.openings||[]){
    const f=features[spec.feature]
    if(f.edge===edge)selected.push({...f,finish:spec.finish})
  }
  function rect(x,y,w,h,depth=0){
    return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([u,v])=>{
      const p=point(u,v)
      return p.map((n,i)=>n-depth*normal[i])
    })
  }
  function cover(a,b,lo,hi){
    if(b<=a||hi<=lo)return
    const u=x=>maps.plaster?x/length:x/3
    const v=y=>maps.plaster?y/height:y/3
    face('wall',rect(a,lo,b-a,hi-lo),maps.plaster||finish,
      [[u(a),v(lo)],[u(b),v(lo)],[u(b),v(hi)],[u(a),v(hi)]],normal)
  }
  const cuts=[0,length,...selected.flatMap(f=>[f.offset,f.offset+f.width])].sort((a,b)=>a-b)
  for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],b=cuts[i]
    let lo=0
    const holes=selected.filter(f=>f.offset<b&&f.offset+f.width>a)
    for(const hole of holes.sort((p,q)=>p.bottom-q.bottom)){
      cover(a,b,lo,hole.bottom)
      lo=hole.bottom+hole.height
    }
    cover(a,b,lo,height)
  }
  for(const f of selected){
    const {offset:x,bottom:y,width:w,height:h}=f
    const outer=rect(x,y,w,h)
    const inner=rect(x+.035,y+.045,w-.07,h-.08,.09)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      face('joinery',[outer[i],outer[j],inner[j],inner[i]],maps.atlas,
        detailUV(i===0?'sill':'shade'),normal)
    }
    const uv=detailUV(f.finish)
    face('joinery',inner,maps.atlas,reverse?[uv[1],uv[0],uv[3],uv[2]]:uv,normal)
  }
  for(const [i,mark] of (details.marks||[]).entries()){
    if(mark.edge!==edge)continue
    const uv=detailUV(i),number=mark.type==='number'
    face('wall plates',rect(mark.offset,mark.bottom,number?.18:.16,number?.13:.22),
      maps.atlas,reverse?[uv[1],uv[0],uv[3],uv[2]]:uv,normal,3)
  }
}

// All four corners stay inside the primary shell. Keep the shaft below
// the roof at its base and cap it within the validated height allowance.
export function chimney(face,ridge,position,brick,cap){
  const [right,left]=ridge
  const x=right[0]+(left[0]-right[0])*position
  const z=right[2]+(left[2]-right[2])*position
  const y=right[1],dx=left[0]-right[0],dz=left[2]-right[2],len=Math.hypot(dx,dz)
  function loop(half,h){
    return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>
      [x+half*(dx*u-dz*v)/len,y+h,z+half*(dz*u+dx*v)/len])
  }
  function course(name,lo,hi,material){
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      face(name,[lo[i],lo[j],hi[j],hi[i]],material,
        [[0,0],[.2,0],[.2,.35],[0,.35]],[lo[i][0]-x,0,lo[i][2]-z])
    }
  }
  const shaft=loop(.20,.64),rim=loop(.245,.66),top=loop(.245,.77)
  course('chimney',loop(.20,-.34),shaft,brick)
  course('chimney cap',shaft,rim,cap)
  course('chimney cap',rim,top,cap)
  face('chimney cap',top,cap,[[0,0],[1,0],[1,1],[0,1]],[0,1,0])
}
