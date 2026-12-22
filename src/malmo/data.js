import packed from './neighbourhood.gz'
import {bounds} from '../stockholm/geometry.js'
import plan from './plan.json' with {type:'json'}

export function unpack(line){
  const r=[]
  for(let i=0;i<line.length;i+=2)r.push([line[i]*.1,line[i+1]*.1])
  return r
}
export function decode(raw){
  if(raw.version!==plan.version)throw Error('Malmö outline and scene versions differ')
  const ground={}
  for(const [k,v] of Object.entries(raw.ground))ground[k]=v.map(r=>r.map(unpack))
  const houses=raw.houses.map(([p,name,floors,h,style,rise,id,base,open,front,shops,old,hip,upper=[],plates=[]])=>{
    const poly=p.map(unpack),ring=poly[0]
    const [l,t,r,d]=bounds(ring)
    const info=raw.passages?.[id]
    const pass=info&&{...info,walls:info.walls.map(p=>p.map(unpack)),deck:info.deck.map(p=>p.map(unpack)),
      ways:info.ways.map(([i,n,line])=>[i,n,unpack(line)])}
    const towers=raw.skyline?.[id]?.map(([key,height,levels,outline])=>({key,height,levels,ring:unpack(outline)}))
    return {poly,ring,towers,name,floors,h,style,rise,id,base,open,front,shops,old,pass,upper:Object.fromEntries(upper),plates:Object.fromEntries(plates),
      hip:hip.map(r=>r.map(unpack)),x:(l+r)*.5,z:(t+d)*.5,l,t,r,d}
  })
  const roads=raw.ways.map(([line,w,kind,name,span])=>({line:unpack(line),w,kind,name,span}))
  const beds=(raw.beds||[]).map(([id,name,hedge,r,rows])=>({id,name,hedge,poly:r.map(unpack),rows:rows.map(unpack)}))
  return {houses,roads,ground,beds,woods:raw.woods||[],shores:raw.shores||{},levels:raw.levels||{},shelters:raw.shelters,rails:raw.lines.map(unpack),banks:raw.edges.map(unpack),abutments:raw.abutments.map(unpack),
    parapets:raw.parapets.map(unpack),curbs:raw.curbs.map(unpack),bridges:raw.bridges.map(([name,r])=>({name,r:r.map(unpack)})),
    props:raw.props.map(([kind,x,z,size,direction])=>({kind,x:x*.1,z:z*.1,size,direction})),
    crossings:raw.crossings.map(([x,z,a,w,lights])=>({x:x*.1,z:z*.1,a,w,lights}))}
}

let city
export function load(){
  return city??=(async()=>{
    const read=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
    return decode(await new Response(read).json())
  })()
}
