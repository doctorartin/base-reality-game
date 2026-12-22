import {localEntrance} from './entrances.js'
// Bundled Snapperupsgatan only. No package can opt itself into local set dressing.
// u runs down the street from the red house, v toward the museum facade.
import {ShapeUtils,Vector2} from 'three'
import {streetEdge,frontageCollision} from './snapperupsgatan-edge.js'
import * as art from './snapperupsgatan-art.js'
import {ebbaFleet} from './ebba-vehicles.js'
import {park} from './snapperupsgatan-park.js'

export function snapperupsgatan(unit,scene,face,owned,barriers){
  const {world,project,ux,uz,hedge,lane,walls,stop,pavers,setts}=streetEdge(unit)
  const block=frontageCollision(world,barriers)
  const texture=(...args)=>{
    const map=art.paint(...args)
    owned.add(map)
    return map
  }
  // Draw elevations in fixed design coordinates. Distant fronts need fewer
  // texels, and the shared street textures must fit alongside the house atlas.
  const facade=(w,h,draw,grain,scale=.75)=>texture(w*scale,h*scale,(c,r)=>{
    c.scale(scale,scale)
    draw(c,r,w,h)
  },grain)
  const pave=texture(512,512,art.pave,32),fans=texture(512,512,art.fans,48)
  const border=texture(256,128,art.setts,46)
  const up=[0,1,0]
  const quad=[[0,0],[1,0],[1,1],[0,1]]
  function surface(points,cobble=false){
    const tile=cobble?2.16:1.92
    face(cobble?'granite fans':'locking pavers',points.map(([u,v])=>world(u,v)),cobble?fans:pave,
      points.map(([u,v])=>[v/tile,u/tile]),up)
  }
  function band(a,b,width=.324){
    const du=b[0]-a[0],dv=b[1]-a[1],length=Math.hypot(du,dv)
    const side=([u,v],s)=>world(u-s*dv/length,v+s*du/length,.004)
    const d=width/2
    const mesh=face('sett edging',[side(a,-d),side(b,-d),side(b,d),side(a,d)],border,
      [[0,0],[length/.864,0],[length/.864,width/.432],[0,width/.432]],up,1)
    mesh.castShadow=false
  }
  // Use the same cross-section at the bend for both the walkway and road.
  const turn=unit.context[1].road[1],line=project(turn)[0]
  function ground(points){
    const local=points.map(project)
    surface(local,local.reduce((sum,p)=>sum+p[0],0)/local.length>line)
  }
  for(const {road} of [unit.ground,...unit.context]){
    const [a,b,c,d]=road.map(project)
    band(a,b)
    band(c,d)
  }
  const [a,b,,d]=unit.context.map(part=>part.road.map(project))
  band(b[1],b[2])
  const outerCorner=(i,u)=>unit.context[i].walk.flat().map(project)
    .find(([s,v])=>Math.abs(s-u)<.01&&v>3.1)
  band(b[2],outerCorner(1,line))
  // The paved verge, selection and walkable area share one edge. Keep
  // triangles behind it separate so they can never expand the play area.
  const south=a[1],north=d[1]
  surface(pavers)
  for(const indices of ShapeUtils.triangulateShape(setts.map(p=>new Vector2(...p)),[])){
    surface(indices.map(i=>setts[i]),true)
  }
  const [mouth]=walls
  const sideLane=[lane[0],mouth,[22,-36.1],[line+3.7,-36.1]]
  surface(sideLane,true)
  band(hedge[1],b[1])
  band(...hedge,.432)
  band(...lane,.54)
  for(let i=1;i<walls.length;i++){
    if(!unit.cityFronts)block(walls[i-1],walls[i],.055,13)
    band(walls[i-1],walls[i],.216)
  }
  // The nearest bumper is now the moving car itself.
  if(!unit.cityFronts)block(mouth,[22,-36.1],.055,13)
  // Continue the two approach sightlines as scenery. These are neither new
  // spawn areas nor selectable blocks and have no install/ownership state.
  const apron=outerCorner(0,south[0])
  const southLane=[[south[0],-6.8],apron,[-28.9,10.3],[-28.9,-3]]
  surface(southLane)
  surface([[-28.9,-3],[-28.9,10.3],[-50.5,24],[-50.5,8.6]])
  surface([[-28.9,-3],[-50.5,8.6],[-59,-12],[-19,-8]])
  band(south,[-28.9,.06])
  band(a[2],[-28.9,6.07])
  band([north[0],north[1]],[55.2,4.4])
  band(d[2],[55.2,10.4])
  surface([north,d[2],[55.2,1.7],stop],true)
  surface([d[2],[35.09,12.78],[51.2,16.9],[55.2,1.7]],true)
  surface([[55.2,1.7],[51.2,16.9],[66.2,20.2],[69.2,5.6]],true)
  function elevation(name,start,end,height,source,repeats=1,y=0){
    const [x,z]=start,[u,v]=end
    const pos=(t,h)=>[x+t*(u-x),h,z+t*(v-z)]
    face(name,[pos(0,y),pos(1,y),pos(1,height),pos(0,height)],source,
      [[0,0],[repeats,0],[repeats,1],[0,1]],[z-v,0,u-x])
  }
  // Keep the 16 door slots in their original order. In the full map
  // the city places both door leaves and touch targets on the real walls.
  // The standalone Kit still supplies its own short background returns.
  if(unit.cityFronts){
    for(const door of unit.cityFronts)localEntrance(scene,...door)
  }else{
    const xz=(u,v)=>{const [x,,z]=world(u,v);return [x,z]}
    function backing(a,b,farA,farB,h,source,repeats,peaked=false){
      const outline=[a,b,farB,farA]
      for(let i=1;i<4;i++){
        const p=outline[i],q=outline[(i+1)%4]
        elevation('return windows',xz(...p),xz(...q),h,source,i===2?repeats:1)
        block(p,q,.17,h)
      }
      block(a,b,.12,h)
      if(!peaked)face('backdrop slate',outline.map(p=>world(...p,h)),0x514f50,quad,up)
      else{
        const ridge=p=>world(p[0],p[1]+4,h+3.3)
        face('roastery slate',[ridge(a),ridge(b),world(...farB,h),world(...farA,h)],0x4e4844,quad,up)
        for(const [p,q] of [[a,farA],[b,farB]])
          face('gable end',[world(...p,h),ridge(p),world(...q,h)],0x8e5846,quad.slice(0,3),[ux,0,uz])
      }
    }
    const pale=facade(512,512,art.distant,15,.5)
    for(const [from,to,h,repeat] of [
      [[19.4,-4.9],[22,-36.1],13,3],[[33.6,-3.2],[19.4,-4.9],13,1],
      [[55.2,1.7],[33.6,-3.2],14.5,2],[[32.86,12.21],[51.2,16.9],13,2],
      [[69.2,5.6],[55.2,1.7],14,1],[[51.2,16.9],[66.2,20.2],13,1],
      [[-63,-17.8],[-48.7,8.6],14,2],[[-48.7,8.6],[-64.2,16.7],14,1],
      [[-60.3,29.6],[-28.9,10.3],12,3]
    ]){
      const start=xz(...from),end=xz(...to)
      elevation('Rundelen windows',start,end,h,pale,repeat)
      // Each repeat of art.distant has one ground-floor double door.
      const dx=end[0]-start[0],dz=end[1]-start[1],length=Math.hypot(dx,dz)
      const nx=-dz/length,nz=dx/length
      const shift=([u,v])=>[u-7*(nx*ux+nz*uz),v-7*(nx*uz-nz*ux)]
      backing(from,to,shift(from),shift(to),h,pale,repeat)
      for(let i=0;i<repeat;i++){
        const t=(i+250.5/512)/repeat
        localEntrance(scene,'Rundelen',start[0]+dx*t+nx*.08,start[1]+dz*t+nz*.08,
          nx,nz,length*91/(512*repeat),h*114/512,.4)
      }
    }
    const roastA=[-28.9,10.3],roastB=project(unit.neighbors[1].footprint[5])
    elevation('party wall',xz(...roastB),xz(roastB[0]+1,roastB[1]+8),13,0x814e3a,1,10.5)
    face('roastery slate',[world(...roastB,13),world(roastB[0],roastB[1]+4,16.3),
      world(roastB[0],roastB[1]+4,13)],0x4e4844,quad.slice(0,3),[ux,0,uz])
    backing(roastA,roastB,[-28.9,18.3],[roastB[0],roastB[1]+8],13,pale,2,true)
    elevation('roastery',xz(...roastA),xz(...roastB),13,facade(1024,768,art.roast,21,.5))
    face('roastery slate',[world(...roastA,13),world(...roastB,13),
      world(roastB[0],roastB[1]+4,16.3),world(roastA[0],roastA[1]+4,16.3)],
      0x4e4844,quad,up)
    for(let i=0;i<5;i++){
      const u=roastA[0]+(roastB[0]-roastA[0])*(i+.5)/5
      const v=roastA[1]+(roastB[1]-roastA[1])*(i+.5)/5+.35
      elevation('dormer trim',xz(u-.73,v),xz(u+.73,v),14.9,0xc7bdaf,1,13.25)
      elevation('dormer glass',xz(u-.59,v-.03),xz(u+.59,v-.03),14.75,0x34414b,1,13.38)
      for(const side of [-1,1]){
        const x=u+side*.73
        face('dormer trim',[world(x,v,13.25),world(x,v,14.9),world(x,v+2.28,14.9)],0xc7bdaf,quad.slice(0,3),[ux*side,0,uz*side])
        face('dormer cap',[world(x,v-.08,14.9),world(u,v-.08,15.47),world(u,v+2.65,15.47),world(x,v+2.28,14.9)],0x665b50,quad,up)
      }
      face('dormer cap',[world(u-.9,v-.08,14.9),world(u+.9,v-.08,14.9),world(u,v,15.47)],
        0x665b50,quad.slice(0,3),[-uz,0,ux])
    }
  }
  const localFleet=scene.userData.localFleet=ebbaFleet(project,ux,uz,[sideLane,southLane])
  park({world,texture,face,scene,block,hedgeLine:hedge,quad,localFleet})
  const shadow=texture(4,64,c=>{
    const g=c.createLinearGradient(0,0,0,64)
    g.addColorStop(0,'#211e1900')
    g.addColorStop(.85,'#31231736')
    g.addColorStop(1,'#211e1999')
    c.fillStyle=g
    c.fillRect(0,0,4,64)
  })
  function wall({neighbor,edge,points,height}){
    const brick=neighbor===0
    if(brick&&edge===2){
      const cladding=texture(128,128,c=>{
        for(let i=0;i<128;i+=16){
          c.fillStyle='#d8cfb9';c.fillRect(i,0,16,128)
          c.fillStyle='#908978';c.fillRect(i,0,2,128)
          c.fillStyle='#f8edd8';c.fillRect(i+2,0,2,128)
        }
      },8)
      elevation('cream siding',...points,height,cladding,9)
      return true
    }
    if(edge!==(brick?3:5))return false
    const source=brick?facade(2048,512,art.modern,19,.625):facade(768,1024,art.red,16)
    elevation(brick?'ribbon windows':'arched portal',...points,height,source)
    const [p,q]=points.map(project)
    const length=Math.hypot(q[0]-p[0],q[1]-p[1])
    const point=(s,h,offset)=>world(p[0]+((q[0]-p[0])*s+(q[1]-p[1])*offset)/length,
      p[1]+((q[1]-p[1])*s-(q[0]-p[0])*offset)/length,h)
    function moulding(start,end,y,size,depth,color){
      const l=point(start,y,depth),r=point(end,y,depth)
      const lt=point(start,y+size,depth),rt=point(end,y+size,depth)
      face(color,[l,r,rt,lt],color,quad,[-uz,0,ux])
      face(color,[lt,rt,point(end,y+size,0),point(start,y+size,0)],color,quad,up)
      face(color,[l,r,point(end,y,0),point(start,y,0)],color,quad,[0,-1,0])
    }
    band(p,q,.216)
    const contact=face('wall shade',[point(0,.01,0),point(length,.01,0),point(length,.01,.88),point(0,.01,.88)],
      shadow,quad,up)
    contact.castShadow=false
    contact.material.transparent=true
    contact.material.depthWrite=false
    if(brick){
      moulding(.56,4.5,height*.356,.14,.24,0xc0ae94)
      for(const x of [.6,4.28])moulding(x,x+.12,0,3.1,.19,0xc0ae94)
      for(const y of [height*.397,height*.712])for(let i=0;i<4;i++){
        const x=length*(35+i*505)/2048
        moulding(x,x+length*458/2048,y,.06,.11,0x51483f)
      }
      moulding(0,length,height-.15,.15,.18,0x51483f)
    }else{
      for(const y of [.46,.94])moulding(0,length,height*y,.11,.13,0xe4d8bf)
      moulding(2.45,4.84,height*.292,.1,.22,0xdfd2bd)
      for(const x of [.62,5.4])moulding(x,x+1.34,2.205,.056,.13,0xe4d8bf)
      for(const x of [.62,3.0,5.4])moulding(x,x+1.34,6.32,.056,.13,0xe4d8bf)
    }
    const [[a,b],[u,v]]=points
    const nx=(b-v)/length,nz=(u-a)/length
    const door=(f,w,h)=>localEntrance(scene,'Snapperupsgatan',a+(u-a)*f+nx*.1,b+(v-b)*f+nz*.1,nx,nz,w,h,.4)
    if(brick){
      door(164/2048,238*length/2048,3.05)
      for(const i of [0,2,4])door((593.5+i*341)/2048,73*length/2048,height*.27)
    }else door(349/768,160*length/768,height*.25)
    const pipe=brick?.29:length-.24
    const drains=scene.userData.downpipes??=[]
    drains.push({x:a+(u-a)*pipe/length,z:b+(v-b)*pipe/length,nx,nz,h:height,museum:brick})
    return true
  }
  // Reuse the small gray stone bake on the rear window trims.
  return {ground,wall,reveal:border}
}
