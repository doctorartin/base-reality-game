// Upgrade only coarse, positively identified tree crowns. Keep the
// submitted grate, trunk, authored branches, maximum extent and planting
// position. Uncertain or detailed meshes pass through byte-for-byte.
import {leaves} from '../malmo/lund.js'
import {from} from '../stockholm/geometry.js'

const {min,max,PI}=Math
function foliage(tint){
  if(typeof tint!=='string'||!/^#[a-f0-9]{6}$/i.test(tint))return false
  const k=parseInt(tint.slice(1),16),r=k>>16,g=(k>>8)&255,b=k&255
  return g>r*1.03&&g>b*1.089
}
export function treeProfile(def,o,h){
  const scale=o.scale||1
  if(!def||h<2.78||h>18||o.primary||def.vertices?.length>280||def.parts?.length>32)return
  const bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]
  function note(x,y,z){
    bounds[0]=min(x,bounds[0]);bounds[1]=min(y,bounds[1]);bounds[2]=min(z,bounds[2])
    bounds[3]=max(x,bounds[3]);bounds[4]=max(y,bounds[4]);bounds[5]=max(z,bounds[5])
  }
  let stem
  if(def.vertices){
    const v=def.vertices
    const faces=def.faces.filter(([i,j,k,finish,c])=>{
      if(finish!=='lawn'&&!foliage(o.color||c))return true
      if(min(v[i][1],v[j][1],v[k][1])*scale<.21*h)return true
      note(...v[i]);note(...v[j]);note(...v[k])
      return false
    })
    if(faces.length<4||def.faces.length-faces.length<4)return
    stem={...def,faces}
  }else{
    const parts=def.parts.filter(({center:[x,y,z],size:[w,r,d],color})=>{
      if((y-r/2)*scale<h*.21||!foliage(o.color||color))return true
      note(x-w/2,y-r/2,z-d/2);note(x+w/2,y+r/2,z+d/2)
      return false
    })
    if(!parts.length||parts.length===def.parts.length)return
    stem={...def,parts}
  }
  const [x,y,z,r,t,d]=bounds.map(p=>p*scale)
  const height=t-y,width=min(r-x,d-z)
  if(!(width>.84&&height>1.17&&t>h*.78&&width<h*1.39&&x<0&&z<0&&r>0&&d>0))return
  const [u,v]=from(o.x,o.z,o.turn*PI/180,(x+r)*.5,(z+d)*.5)
  return {stem,u,v,y,height,width}
}

// The foliage reuses the city's alpha-cut leaves. No new materials, draw
// loop or dependency on external assets. Two spans move with the trunk.
export function crown(b,o,{u,v,y,width:w,height:h}){
  const seed=Math.abs(Math.floor(113*o.x+67*o.z))
  const style=w<h*.57?2:seed%2
  const start=b.buffer(-1).p.length,leavesAt=b.buffer('leaf').p.length
  const tone=[0xb4ca87,0x8fb16b,0xbeca8a,0x92ae74][seed%4]
  const trunk=0x534539
  b.link([o.x,y*.63,o.z],[u,y+h*.44,v],min(.088,w*.036),trunk,6)
  for(let i=0;i<3;i++){
    const a=seed*.613+i*PI/3,side=i%2?1:-1
    b.panel(u,y+h*.032*i,v,w*(.997-.033*i),h*(1-.039*i),a,tone,'leaf',leaves(style,i===1),.66)
    const [x,z]=from(u,v,a,w*.238*side)
    const [X,Z]=from(u,v,a,w*.143*side)
    b.link([o.x,y*.835,o.z],[X,y+h*(.16+i*.047),Z],min(.057,w*.025),trunk,4)
    b.link([X,y+h*(.16+i*.047),Z],[x,y+h*.47,z],min(.034,w*.016),trunk,4)
    b.panel(x,y+h*(.16+i*.054),z,w*.451,h*.491,a+1.456,tone,'leaf',leaves(style,i!==1),.72)
  }
  const range=(key,start)=>({key,offset:start/3,length:b.bins.get(key).p.length-start})
  return [range('ink',start),range('leaf',leavesAt)]
}
