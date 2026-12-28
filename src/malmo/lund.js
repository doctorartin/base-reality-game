// Four crowns share one cutout atlas. Dense, open, narrow and drooping
// silhouettes keep a grove legible at walking height. Each trunk, crown
// and offshoot is in the existing block batch. No tree-specific draw,
// camera-facing update or additional depth map.
import * as T from 'three'
import {sample} from '../street.js'
import {random} from '../stockholm/surfaces.js'
import {tint,from,bounds} from '../stockholm/geometry.js'
import {inside,along} from '../stockholm/streets.js'
import {A} from './materials.js'
import {perennial,herbarium} from './herbarium.js'
const {cos,sin,PI,sqrt,floor,min,max}=Math
const TAU=2*PI
function paintCrown(c,index){
  const rnd=random(667621+index*3354),droop=index===3,fine=index===1
  const spread=fine?46:droop?35:53
  const sprigs=[]
  for(let i=0;i<80;i++){
    const a=TAU*rnd(),r=sqrt(rnd())
    const x=256+cos(a)*r*(droop?187:189)
    const y=243+sin(a)*r*(droop?149:fine?177:179)
    const hue=[78,87,84,76][index]+rnd()*19-7
    const l=18+15*rnd()+(252-y)*.051
    if(!droop&&r>.76&&i%7===1)continue
    const wood=rnd()<.48?'#524929':'#423825'
    c.strokeStyle=wood
    c.lineWidth=1.14+rnd()*2.68
    c.beginPath()
    c.moveTo(249+14*rnd(),391)
    c.bezierCurveTo(243+26*rnd(),306,256+(x-256)*.648,y+80,x,y)
    c.stroke()
    sprigs.push({x,y,hue,l})
  }
  sprigs.sort((a,b)=>b.y-a.y)
  for(const {x,y,hue,l} of sprigs){
    const R=spread*(.77+.28*rnd())
    const n=droop?79:fine?63:85
    for(let i=0;i<n;i++){
      const a=TAU*rnd(),r=sqrt(rnd())
      const px=x+cos(a)*r*R,py=y+sin(a)*r*R+(droop?65*rnd():0)
      const direction=droop?(cos(a)*.333):a+rnd()
      const light=l+17*(rnd()-.55)-.172*(py-y)
      c.fillStyle='hsl('+floor(hue+rnd()*4)+','+floor(26+rnd()*19)+'%,'+max(8,floor(light))+'%)'
      c.beginPath()
      c.ellipse(px,py,fine?1.18+3.06*rnd():2.348+3.23*rnd(),(droop?8.02:4.108)+rnd()*6.552,direction,0,TAU)
      c.fill()
    }
  }
}
export function foliage(){
  const source=document.createElement('canvas')
  source.width=1024;source.height=1280
  const ctx=source.getContext('2d',{willReadFrequently:true})
  for(let i=0;i<4;i++){
    ctx.save()
    ctx.translate(512*(i%2),512*floor(i/2))
    ctx.beginPath()
    ctx.rect(5,5,502,502)
    ctx.clip()
    paintCrown(ctx,i)
    ctx.restore()
  }
  herbarium(ctx)
  const m=new T.MeshLambertMaterial({
    map:sample(ctx),alphaTest:.395,side:T.DoubleSide,vertexColors:true,emissive:0x101607
  })
  m.map.anisotropy=1
  // Clear a short corridor between lens and walker inside the existing
  // cutout pass. Leaves behind the subject keep their ordinary opacity.
  m.userData.walkDepth={value:0}
  m.onBeforeCompile=shader=>{
    shader.uniforms.walkDepth=m.userData.walkDepth
    shader.fragmentShader='uniform float walkDepth;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
      if (vViewPosition.z < walkDepth) {
        float edge = dot(vViewPosition.xy, vViewPosition.xy);
        diffuseColor.a *= smoothstep(.49, 1.65, edge + max(0., vViewPosition.z - walkDepth + .45) * 3.);
      }
      #include <alphatest_fragment>`)
    shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',
      'vec3 objectNormal=normalize(vec3(normal.x*.33,.78,normal.z*.33));')
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal*=faceDirection;')
  }
  return m
}
const green=[0xaabe92,0xbad28b,0xc0cf85,0xc3ca98,0xe7d693,0xdbe0bf,0xaccdae,0x9aca9b]
export function leaves(i,flip=false){
  const a=(i%2)*.5,b=floor(i*.5)*.4
  return [a+(flip?.497:.003),.603-b,a+(flip?.003:.497),.997-b]
}
export function tree(b,{x,z,h,i:index,tone,garden,variety,woodland,corten},near){
  const a=index*2.391
  const t=variety??(garden?index%4:index%7===0?2:index%2)
  const narrow=t===2,birch=t===1
  const trunk=birch&&garden?0x988875:index%2===0?0x5b4835:0x5a4d3e
  const R=min(.338,h*(garden?.0235:.0212))
  const col=tone||green[(index*13)%8]
  const sway=woodland?sin(a*1.173):0
  const width=h*(narrow?.471:t===3?.851:garden?.836:.71)*(1+sway*.121)
  const under=t===3?.091:garden?.156:min(.348,max(.199,2.214/h))
  const height=h*(1.053-under+sway*.047)
  b.post(x,-.063,z,h*(near?.404:.502),R,trunk,near?(woodland?6:7):4,h*.011,false)
  for(let j=0;j<3;j++){
    const angle=a+j*PI/3
    b.panel(x+sin(angle)*.235,h*under,z+cos(angle)*.235,width*(1+j*.029),height,angle,col,'leaf',leaves(t,(j+index)%2===0),.643)
    if(!near||woodland&&j===1)continue
    const [u,v]=from(x,z,angle,width*(narrow?.18:.214),h*.066)
    const [m,n]=from(x,z,angle,width*.126,h*.02)
    const y=h*(.386+j*.044)
    b.link([x,h*(.252+j*.053),z],[m,y,n],h*.009,trunk,4)
    b.link([m,y,n],[u,y+h*.192,v],h*.006,tint(trunk,.853),4)
    b.panel(u,h*(under+.105+j*.067),v,width*.487,height*.546,angle+1.433,col,'leaf',leaves(t,index%2===0),.778)
    if(garden&&(index+j)%2===0){
      const [x0,z0]=from(x,z,a+j*1.83,R*2.6,.083)
      b.link([x,h*.05,z],[x0,-.013,z0],R*.369,trunk,4)
    }
  }
  if(!near)return
  b.post(x,-.025,z,.121,R*1.419,tint(trunk,.854),7,R)
  if(corten){
    const c=index%2?0xa35b3a:0x9b5435
    b.box(x,.446,z,1.583,.937,1.583,c,.217,A.oxidized,1.491)
    b.flat(x,.921,z,1.456,1.456,.217,0x443423)
    for(const side of [-.518,.518]){
      const [x0,z0]=from(x,z,.217,side,.156)
      b.post(x0,.902,z0,1.712,.044,0xb7a075,6)
      perennial(b,x0,z0,.217,.527,1.318,.407,index%3,true,.92,index)
    }
    const [u,v]=from(x,z,.217,0,.156)
    b.box(u,2.452,v,1.219,.109,.073,0xc0ad86,.217)
    for(let k=0;k<4;k++){
      const [X,Z]=from(x,z,.217+PI*k*.5,0,.733)
      b.box(X,.926,Z,1.598,.064,.128,c,.217+PI*k*.5, A.oxidized,1.474)
    }
  }else if(woodland){
    // Leave low sight lines clear between stands and vary the understorey.
    const n=index%4===0?4:2
    for(let i=0;i<n;i++){
      const [u,v]=from(x,z,a+i*2.169,R*.68+.27*i,.463)
      const lo=.356+.226*sin(i*1.132+index)
      const w=lo*1.91+.49
      const H=lo*(index%5===3?2.16:1.415)
      b.panel(u,-.102,v,w,H,a+i*2.183,0xd1df98,'leaf',leaves((index+i)%3,i%2===0))
      if(index%5===3)b.panel(u,-.075,v,w*.955,H*.91,a+i*2.183+1.663,0xd7e9bc,'leaf',leaves((index+i)%3,i%2!==0))
      else if(index%4===0)perennial(b,u,v,a+i*2.414,w*.902,.32,.467,2,false,-.061,i)
    }
  }else if(garden){
    // Soft grass reaches the roots in parks. A metal grate belongs on
    // the pavement only. Low leaves also mark the edges of a grove.
    if(index%6!==0)for(let k=0;k<4;k++){
      const [u,v]=from(x,z,a+k*1.68,R+1.03*k*.201)
      b.panel(u,-.055,v,.816,.315+.112*(k%2),a+k*1.882,0xdde8a1,'leaf',leaves(1,k%2!==0))
    }
  }else b.flat(x,.018,z,1.52,1.52,a,0xf5ebdf,A.street,[.505,.006,.996,.493])
}

// Concentrations on the wet bank, then separate alder, beech and oak
// groves. This is a stand model, not an inventory of individual trees.
// Keep the full width of every mapped pedestrian path and bridge free.
export function groves(data,roads,props,put){
  const rng=random(2738115)
  const parks=data.ground.lawn.map(([ring,...holes])=>{
    const [l,t,r,d]=bounds(ring)
    return (x,z)=>l<=x&&x<r&&t<=z&&z<d&&inside(ring,x,z)&&!holes.some(p=>inside(p,x,z))
  })
  const garden=(x,z)=>parks.some(has=>has(x,z))
  for(const p of props)if(p.kind==='tree'&&garden(p.x,p.z))p.garden=true
  function group(x,z,W,D,count,type,height){
    for(let k=0;k<count;k++){
      const a=rng()*TAU,r=sqrt(rng())
      const u=x+W*r*cos(a),v=z+D*r*sin(a)
      if(!garden(u,v))continue
      const road=roads.road(u,v)
      if(road&&along(u,v,road.a,road.b)<(road.w*.5+.692)**2)continue
      const h=height*(.73+rng()*.445),w=.043*h
      put('tree',u,v,a,w,w,h,{garden:true,variety:type})
    }
  }
  group(-1507,-672,9,38,38,2,8.85)
  group(-1494,-581,13,39,47,3,7.44)
  group(-1479.7,-528.98,14.4,28,21,0,9.95)
  group(-1465.5,-463.04,18,14,24,1,7.6)
  group(-1452,-382,19,29,39,0,11.67)
  group(-1451.8,-316.4,16,24,23,1,10.6)
  group(-1422,-284,12,25,24,2,9.883)
  group(-1432,-243,21,20,20,0,13.16)
  group(-1415,-185,17,29,22,3,9.396)
}
