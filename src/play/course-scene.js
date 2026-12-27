import * as T from 'three'
import {heading} from './contestants.js'
import {driving} from './rules.js'

const {cos,sin,PI}=Math
const teal=0x5bffd5,ink=0x103246,gold=0xffce56,white=0xf5ffff

// A small, reusable set of batched wayfinding props. At most the current
// gate and its successor are drawn. No Sprite text refreshes or map scans.
function shape(draw){
  const pos=[],rgb=[]
  function face(col,a,b,c,d){
    const color=new T.Color(col)
    for(const p of d?[a,b,c,a,c,d]:[a,b,c]){
      pos.push(...p);rgb.push(color.r,color.g,color.b)
    }
  }
  function box(color,x,y,z,w,h,d){
    const p=(u,v,t)=>[x+w*u*.5,y+h*v*.5,z+d*t*.5]
    for(const s of [-1,1]){
      face(color,p(s,-1,-1),p(s,-1,1),p(s,1,1),p(s,1,-1))
      face(color,p(-1,s,-1),p(1,s,-1),p(1,s,1),p(-1,s,1))
      face(color,p(-1,-1,s),p(-1,1,s),p(1,1,s),p(1,-1,s))
    }
  }
  function ring(color,r,w,h=.076,vertical=false){
    const p=(a,d)=>vertical?[0,h+d*cos(a),d*sin(a)]:[d*cos(a),h,d*sin(a)]
    for(let i=0;i<36;i++){
      const a=i*PI/18,b=(i+1)*PI/18
      face(color,p(a,r),p(a,r-w),p(b,r-w),p(b,r))
    }
  }
  draw({box,ring,face})
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  return new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}))
}
function checkpoint(width,color){
  return shape(({box,face})=>{
    for(const side of [-1,1]){
      const z=side*width
      box(ink,0,1.3,z,.095,2.6,.095)
      box(color,0,1.48,z,.116,1.82,.11)
      for(let j=0;j<2;j++){
        const d=z+side*(.21+j*.54)
        box(j?color:white,0,2.63,d,.07,.63,.54)
        face(ink,[-.04,2.43,d+side*.12],[-.04,2.83,d+side*.12],[-.04,2.63,d-side*.13])
      }
    }
    box(color,0,.063,0,.22,.025,width*2)
    for(let i=0;i<10;i+=2)box(ink,0,.08,(i-4.5)*width/5,.22,.01,width/5)
  })
}
function parcel(){
  return shape(({box})=>{
    box(0xc28549,0,.2,0,.65,.38,.52)
    box(0xffe6bc,0,.2,0,.08,.39,.53)
    box(white,.13,.397,.044,.18,.012,.16)
    box(0x754630,-.325,.175,0,.01,.095,.34)
  })
}
export function courseScene(scene){
  let group,active,time=0
  function pieces(){
    const items={
      start:shape(({ring,box,face})=>{
        ring(teal,1.67,.132);ring(ink,1.5,.056);ring(white,1.42,.032)
        box(ink,0,1.58,-.85,.068,3.16,.068)
        box(white,0,3.15,-.85,.095,.105,.095)
        box(ink,0,.11,-.85,.38,.085,.38)
        box(teal,0,.24,-.85,.098,.14,.098)
        // One folded cloth, batched with the mast and ground rings.
        const cloth=(u,v)=>[.13*sin(1.37*u),1.96+v*.266+.081*sin(u*1.35)-u*.018,-.85+.291*u]
        for(let i=-1;i<=6;i++)for(let j=-1;j<=4;j++){
          const a=i===-1?-.06:i,b=i===6?6.07:i+1,c=j===-1?-.095:j,d=j===4?4.095:j+1
          const color=i<0||i>5||j<0||j>3?ink:(i+j)%2?[white,0xd1deeb,0xe5f1fb]:[0x31599f,0x244588,0x294f94]
          face(Array.isArray(color)?color[i%3]:color,cloth(a,c),cloth(a,d),cloth(b,d),cloth(b,c))
        }
      }),
      wide:checkpoint(3.35,teal),gate:checkpoint(1.48,teal),next:checkpoint(3.35,white),
      hook:shape(({ring,box})=>{
        ring(teal,1.06,.12)
        for(const z of [-1.23,1.23]){
          box(ink,0,1.89,z,.08,3.8,.08)
          for(const y of [.48,1.75,3.21])box(teal,0,y,z,.114,.34,.113)
        }
        ring(teal,.52,.085,3.45,true)
        box(ink,0,3.79,0,.092,.084,2.52)
      }),
      ramp:shape(({box,face})=>{
        face(ink,[-3,.07,-2.14],[-3,.07,2.14],[0,.24,2.14],[0,.24,-2.14])
        for(let i=0;i<3;i++)for(const s of [-1,1]){
          const x=-2.82+i*.83,y=.105+i*.047
          face(gold,[x,y,1.6*s],[x+.48,y+.03,0],[x+.72,y+.045,0],[x+.24,y+.015,1.6*s])
        }
        for(const s of [-1,1]){
          box(ink,0,1.1,s*2.15,.1,2.2,.1)
          for(const y of [.35,1.25,2.15])box(gold,0,y,s*2.15,.115,.47,.115)
        }
      }),
      drop:shape(({ring})=>{ring(gold,3.65,.21);ring(ink,3.42,.09)}),
      coin:shape(({ring,face})=>{
        ring(ink,.52,.13,0,true);ring(gold,.46,.085,0,true)
        for(let i=0;i<5;i++){
          const a=i*PI*.4
          const p=(d,u)=>[0,d*cos(a+u),d*sin(a+u)]
          face(gold,[0,0,0],p(.15,-.628),p(.33,0),p(.15,.628))
        }
      }),
      cargo:parcel(),crate:parcel(),
      marker:shape(({face})=>{
        for(let i=0;i<5;i++){
          const a=i*PI*.4,b=a+PI*.4
          face(gold,[0,-.17,0],[.16*sin(a),.12,.16*cos(a)],[.16*sin(b),.12,.16*cos(b)])
        }
      })
    }
    const root=new T.Group()
    root.name='Activity markers'
    for(const p of Object.values(items)){p.visible=false;root.add(p)}
    scene.add(root)
    return items
  }
  function clear(){
    if(group)for(const p of Object.values(group))p.visible=false
    active=null
  }
  function show(mesh,q,a,y=0){
    mesh.visible=true;mesh.rotation.y=a;mesh.position.set(q.x,y,q.z)
  }
  function nearby(q,p){
    if(q&&q===active&&p){
      if(Math.hypot(p.x-q.x,p.z-q.z)>.66)group.start.rotation.y=Math.atan2(q.z-p.z,p.x-q.x)
      return
    }
    if(q===active)return
    clear()
    if(!q)return
    group??=pieces()
    show(group.start,q,p?Math.atan2(q.z-p.z,p.x-q.x):heading(q,q.points[1]))
    active=q
  }
  function live(run,goal,car,other,distance,dt){
    group??=pieces()
    time+=dt
    const {index,world:route}=run
    if(active!==goal){
      clear();active=goal
      const {points,kind}=route,a=heading(points[index-1],goal)
      switch(goal.action){
        case 'gate':
          show(driving(kind)?group.wide:group.gate,goal,a)
          if(driving(kind)&&points[index+1]?.action==='gate')
            show(group.next,points[index+1],heading(goal,points[index+1]))
          break
        case 'ramp':show(group.ramp,goal,a);break
        case 'hook':show(group.hook,goal,a);break
        case 'drop':
          show(group.drop,goal,a)
          show(group.crate,{x:goal.x+sin(a)*3.29,z:goal.z+cos(a)*3.29},a)
      }
    }
    if(goal.action==='token'){
      if(distance<18)show(group.coin,goal,time*2.3,1.04+.084*sin(time*3.1))
      else group.coin.visible=false
    }
    if(route.kind==='delivery'&&car)show(group.cargo,car,car.angle,1.61+(car.alt||0))
    if(other)show(group.marker,other,time*2,2.52+.08*sin(time*3.2))
  }
  return {clear,nearby,live}
}
