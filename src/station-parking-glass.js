import {BufferGeometry,Color,DataTexture,DoubleSide,Float32BufferAttribute,LinearFilter,
  LinearMipmapLinearFilter,Mesh,MeshLambertMaterial,RepeatWrapping} from 'three'
import {glassHallHeight,leanHall} from './station-glass.js'

// One packed tile in metres. R is the steel-and-gasket grid on the outer
// pane, G the recessed truss pattern, B a soft sky and roofline reflection.
// Independently sample each depth plane within the same opaque draw.
function curtainWall(){
  const size=384
  const bytes=new Uint8Array(size*size*4)
  const distance=(x,period)=>Math.abs(x-period*Math.round(x/period))
  for(let j=0;j<size;j++){
    const y=(j+.5)*12/size
    for(let i=0;i<size;i++){
      const x=(i+.5)*8/size
      const edge=Math.min(distance(x,1),distance(y,1.5))
      const grid=edge<.022?25:edge<.047?158:255
      const bay=distance(x,4)
      const web=distance(x,2)
      const diagonal=Math.abs(y-5.45-web*1.35)
      const chord=Math.min(Math.abs(y-5.45),Math.abs(y-6.8))
      let steel=125+Math.min(y,8)*10+16*Math.cos(x*3.14)
      if(y>6.8)steel=distance(x,.5)<.052?68:218
      if(bay<.09||chord<.09||diagonal<.088)steel=26
      else if(bay<.13||chord<.14||diagonal<.135)steel=232
      if(y<3)steel*=.53
      const roof=2.3+.35*Math.sin(Math.floor(x*1.5)*27)
      const cloud=Math.sin(3.14*x+.8*y)+Math.cos(1.57*x-2*y)+.4*Math.sin(4.71*x+4*y)
      let sky=115+6*y+19*cloud
      if(y<roof)sky=32+14*Math.cos(x*1.57)+((distance(x,.55)<.13&&y>1.15&&y<1.77)?54:0)
      const at=4*(j*size+i)
      bytes[at]=grid
      bytes[at+1]=steel
      bytes[at+2]=sky
      bytes[at+3]=255
    }
  }
  const map=new DataTexture(bytes,size,size)
  map.wrapS=RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=LinearMipmapLinearFilter
  map.magFilter=LinearFilter
  map.needsUpdate=true
  return map
}

function pickupMaterial(){
  const material=new MeshLambertMaterial({vertexColors:true,side:DoubleSide})
  const curtain=curtainWall()
  material.addEventListener('dispose',()=>curtain.dispose())
  material.onBeforeCompile=shader=>{
    shader.uniforms.curtain={value:curtain}
    shader.vertexShader='attribute float pane; varying vec3 vPane; varying vec3 vSight;\n'+
      shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vPane=vec3(pane>1.5&&pane<3.5?position.x+97.:position.z+64.5,
          pane>2.5&&pane<3.5?abs(position.z+64.)-9.:position.y,pane);
        vSight=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;`)
    shader.fragmentShader='uniform sampler2D curtain; varying vec3 vPane; varying vec3 vSight;\n'+
      shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        if(vPane.z>.5){
          vec3 sight=normalize(vSight);
          vec2 face=vPane.xy/vec2(8.,12.);
          float grid=texture2D(curtain,face).r;
          vec3 localView=vPane.z>1.5&&vPane.z<3.5?sight.zyx:sight;
          float truss=texture2D(curtain,face-localView.zy*vec2(.21,.13)).g;
          float sky=texture2D(curtain,face+localView.zy*vec2(.30,.19)).b;
          float fresnel=1.-abs(localView.x);
          vec3 frame=vec3(.019,.029,.035);
          vec3 depth=mix(frame,vec3(.26,.35,.37),truss*truss);
          vec3 reflection=vec3(.34,.57,.76)*sky*sky;
          vec3 glass=depth*vec3(.31,.40,.55)+reflection*(.41+fresnel*.8);
          if(vPane.z>2.5)glass+=vec3(.05,.12,.19);
          if(vPane.z>3.5)glass+=vec3(.012,.036,.067);
          diffuseColor.rgb=mix(frame,glass,grid)*(.87+diffuseColor.g);
        }`)
  }
  return material
}

// Short flush north end. The sloping structures use the side wings of
// the station footprint, with estimated sill and head heights.
export function attachParkingGlass(owner,line,projections){
  const [[x,lo],[,hi]]=line
  const points=[],colors=[],panes=[],color=new Color()
  function quad(a,b,c,d,tint,pane=0){
    color.setHex(tint)
    for(const p of [a,b,d,b,c,d]){
      points.push(...leanHall(...p))
      panes.push(pane)
      colors.push(color.r,color.g,color.b)
    }
  }
  function panel(at,a,b,bottom,topA,topB,tint,pane=0){
    quad([at,bottom,a],[at,bottom,b],[at,topB,b],[at,topA,a],tint,pane)
  }
  const steel=0x20323b,glass=0x4c7085,H=glassHallHeight
  const side=(a,b,z,h,k,tint,pane=0)=>quad([a,h,z],[b,h,z],[b,k,z],[a,k,z],tint,pane)
  // Cut the glazing itself, including its steel grid. Sliding leaves are
  // separate from the baked shell so an open door has no terrain triangles.
  const gate=2.86/1.165
  panel(x+.025,lo,hi,gate,H(lo),H(hi),glass,1)
  for(const [a,b] of [[lo,-67.7],[-65.7,-63.3],[-61.3,hi]]){
    panel(x+.025,a,b,.01,gate,gate,glass,1)
    panel(x,a,b,.08,.17,.17,steel)
  }
  for(let z=lo;z<=hi;z+=1){
    const w=(z-lo)%4===0?.077:.023
    const door=Math.abs(z+66.7)<1||Math.abs(z+62.3)<1
    panel(x,Math.max(lo,z-w),Math.min(hi,z+w),door?gate:.01,H(z)-.02,H(z)-.02,steel)
  }
  for(const y of [gate,3,6,9])panel(x,lo,hi,y,y+.09,y+.09,steel)
  panel(x,lo,hi,10.76,H(lo),H(hi),steel)
  quad([x,.01,hi],[-95,.01,-55],[-95,H(-55),-55],[x,H(hi),hi],glass,2)
  for(const z of [-55,-73]){
    const sign=Math.sign(z+64),a=sign>0?-95:x,b=sign>0?-57:-53,h=H(z)
    const sill=2.86/(1+.165*29/42)
    side(a,b,z,sill,h,glass,2)
    for(const [l,r] of [[a,-83.3],[-80.7,b]]){
      side(l,r,z,.01,sill,glass,2)
      side(l,r,z+sign*.03,.02,.19,steel)
    }
    for(let i=a;i<b;i+=2)side(i,i+.096,z+sign*.025,Math.abs(i+82)<1.4?sill:.01,h,steel)
    for(const y of [sill,3,h-.18])side(a,b,z+sign*.03,y,y+.17,steel)
    // Shallow curved canopy over the gap between each pair.
    for(let i=0;i<10;i++){
      const point=(j,y)=>[-82+2.55*Math.cos(j*Math.PI/10),y,z+sign*(.09+1.68*Math.sin(j*Math.PI/10))]
      quad([-82,3.15,z],point(i,3.15),point(i+1,3.15),[-82,3.15,z],0x758790)
      quad(point(i,3.15),point(i+1,3.15),point(i+1,3.36),point(i,3.36),0x445861)
    }
  }
  for(const [[a,outerA],[,z],[b],[,outerB]] of projections){
    const upper=4.85,low=.88,base=.38
    for(const [u,v] of [[a,outerA],[b,outerB]]){
      panel(u,z,v,.01,base,base,0x97928a)
      panel(u,z,v,base,upper,low,glass,4)
      panel(u,z,v,base,base+.14,base+.14,steel)
    }
    const toe=(u,h)=>[u,h,outerA+(outerB-outerA)*(u-a)/(b-a)]
    quad(toe(a,.01),toe(b,.01),toe(b,base),toe(a,base),0x978e84)
    quad(toe(a,base),toe(b,base),toe(b,low),toe(a,low),glass,2)
    const roof=[[a,upper,z],[b,upper,z],toe(b,low),toe(a,low)]
    if(outerA>z)roof.reverse()
    quad(...roof,0x9eb7ce,3)
    for(let i=0;i<=6;i++){
      const u=a+(b-a)*i/6,l=Math.max(a,u-.055),r=Math.min(b,u+.055)
      quad([l,upper+.03,z],[r,upper+.03,z],toe(r,low+.03),toe(l,low+.03),0x526778)
      const top=u=>[u,low+.02,outerA+(outerB-outerA)*(u-a)/(b-a)]
      quad(toe(l,base),toe(r,base),top(r),top(l),steel)
    }
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(points,3))
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
  geometry.setAttribute('pane',new Float32BufferAttribute(panes,1))
  geometry.computeVertexNormals()
  const mesh=new Mesh(geometry,pickupMaterial())
  mesh.name='Glashallen parking entrance'
  mesh.receiveShadow=true
  owner.add(mesh)
  return mesh
}
