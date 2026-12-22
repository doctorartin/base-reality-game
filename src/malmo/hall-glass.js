// Reflections for the connected city. A static strip of original artwork
// stands in for three opposing elevations. Intersect the actual reflected
// view ray with each plane in station coordinates, so a moving camera sees
// the image slide across the stained glass and the trusses behind it.
// No scene capture, second camera, download or per-frame CPU update.
import * as T from 'three'
import {sample} from '../street.js'
import {random} from '../stockholm/surfaces.js'

function reflectedStreet(){
  const rng=random(921571)
  const canvas=document.createElement('canvas')
  canvas.width=1536;canvas.height=256
  const g=canvas.getContext('2d')
  g.translate(0,256);g.scale(5.12,-6.4)
  function box(x,y,w,h,t){
    g.fillStyle=t
    g.fillRect(x,y,w,h)
  }
  function street(left,w,height,levels,bays,brick,frame){
    const dx=w/bays,dy=height/levels
    box(left,0,w,height,brick)
    box(left,height-.087,w,.31,frame)
    for(let i=0;i<bays;i++){
      const x=left+dx*(i+.48)+.09*rng()
      for(let j=0;j<levels;j++){
        const y=j*dy+.21*dy+.049
        const pane=['#283a43','#364b52','#172326','#4a686b','#63716c','#aa9071'][Math.floor(rng()*6)]
        box(x-dx*.29,y-.104,dx*.578,dy*.709,frame)
        box(x-dx*.246,y,dx*.495,dy*.642,pane)
        box(x-.083,y,.141,dy*.621,frame)
        box(x-dx*.24,y+dy*.424,dx*.481,.107,frame)
      }
    }
  }
  // Opposite the end wall: the segmented green and black fins of
  // Glasvasen, the mouth of Neptunigatan and the postal building.
  street(0,14.4,22,6,6,'#9b694c','#c6946e')
  box(14.4,0,45,23.72,'#274349')
  for(let i=0;i<35;i++){
    const x=14.42+1.285*i
    box(x,0,.104,23.74,'#84aa57')
    for(let j=0;j<6;j++){
      box(x+.097,j*3.94+.179,1.076,3.519,rng()>.57?'#46826d':'#3c6472')
      box(x,j*3.94,1.144,.269+rng()*1.55,['#38836b','#7bb753','#aece66'][i%3])
    }
  }
  street(59.3,19.5,9.3,3,7,'#c7af88','#d8cbb1')
  street(79.2,20.8,17.4,4,6,'#b0593b','#dbac7e')
  // Carlsgatan and the stepped city-facing office front.
  street(100,31.9,24.3,7,10,'#8e5d48','#bd8a71')
  street(132,41.7,30.7,8,14,'#885445','#bb8167')
  street(173.7,16.3,15.2,4,5,'#c5b7a5','#c6bdab')
  street(190,10,37,11,3,'#776d58','#bfaf79')
  // Brick and metal across the west plaza. Leave a break between
  // the structures so the same sky as outside can show through.
  street(200,24.4,17.6,4,7,'#ae533c','#d49a74')
  street(225,14,9.11,2,4,'#e1cfb1','#fff1d2')
  street(248,32,12.41,3,11,'#aa6549','#ae8d70')
  street(280,20,20.4,4,6,'#9a4936','#b97557')
  for(let i=0;i<30;i++){
    const x=rng()*299.5,y=3.41+rng()*1.37
    box(x,0,.136,y,'#2d312f')
    box(x-.25,y,.697,.41,'#fed79a')
    box(x-.319,y+.41,.827,.217,'#33373a')
  }
  const map=sample(g)
  map.wrapS=map.wrapT=T.ClampToEdgeWrapping
  map.anisotropy=1
  return map
}

export function glaze(block,sky){
  const shell=block.getObjectByName('Glashallen parking entrance')
  if(!shell||!sky||shell.userData.connectedPanes)return
  const g=shell.geometry
  const pane=g.attributes.pane
  if(!pane||g.index||g.groups.length)return
  // All gaskets, caps, hinges and toe walls stay in the opaque pass.
  // Sort their triangles once; use the existing sloped vertices verbatim.
  const metal=[],panes=[]
  for(let i=0;i<pane.count;i+=3){
    const stream=pane.getX(i)===0?metal:panes
    stream.push(i,i+1,i+2)
  }
  g.setIndex([...metal,...panes])
  g.addGroup(0,metal.length,0);g.addGroup(metal.length,panes.length,1)
  const frames=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const map=reflectedStreet()
  const clear=new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,depthWrite:false})
  clear.forceSinglePass=true
  clear.addEventListener('dispose',()=>map.dispose())
  clear.onBeforeCompile=shader=>{
    shader.uniforms.neighbours={value:map}
    shader.uniforms.dome={value:sky}
    const vars='varying vec3 hallPos; varying vec3 hallNormal; varying float zone;\n'
    shader.vertexShader=vars+'attribute float pane;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',String.raw`#include <begin_vertex>
      hallNormal=mat3(modelMatrix)*normal;
      hallPos=(modelMatrix*vec4(position,1.)).xyz;
      zone=pane;`)
    shader.fragmentShader=vars+'uniform sampler2D neighbours; uniform sampler2D dome;\n'+
      shader.fragmentShader.replace('#include <opaque_fragment>',String.raw`
        vec3 n=normalize(hallNormal);
        vec3 incident=normalize(hallPos-cameraPosition);
        vec3 r=reflect(incident,n);
        vec2 face=vec2(zone>1.5&&zone<3.5?hallPos.x+97.:hallPos.z+73.,hallPos.y);
        vec2 edge=abs(fract(face/vec2(1.,1.62)+.5)-.5);
        vec2 u=abs(fwidth(face));
        vec2 seam=1.-smoothstep(vec2(.012),vec2(.024)+u*.6,edge);
        float steel=max(seam.x,seam.y);
        vec2 tap=vec2(atan(r.z,-r.x)/6.2831853,.5+asin(clamp(r.y,-1.,1.))/3.14159265);
        vec3 reflection=textureLod(dome,tap,1.7).rgb;
        float tx=(hallPos.x+123.)/max(-r.x,.0001);
        float tz=r.z<0.?(hallPos.z+109.)/max(-r.z,.0001):(-22.-hallPos.z)/max(r.z,.0001);
        vec3 hit=hallPos+r*min(tx,tz);
        float offset=tx<tz?clamp(hit.z+109.,.51,99.):clamp(hit.x+123.,.51,99.)+(r.z<0.?100.:200.);
        vec4 street=textureLod(neighbours,vec2(offset/300.,clamp(hit.y/40.,.01,.99)),.45);
        reflection=mix(reflection,street.rgb*.84,street.a);
        reflection=mix(vec3(.172,.199,.208),reflection,smoothstep(-1.,.092,hit.y));
        float angle=1.-abs(dot(incident,n));
        float shine=.57*angle*angle;
        vec3 colour=reflection*vec3(.55,.771,.792)+vec3(.006,.026,.031);
        float cassette=fract(dot(floor(face/vec2(1.,1.62)),vec2(.4124,.8427)));
        outgoingLight=mix(colour*(.91+.114*cassette),vec3(.01,.023,.024),.862*steel);
        diffuseColor.a=min(.871,.306+.107*cassette+shine+(zone>2.5?.156:.0)+.439*steel);
        #include <opaque_fragment>`)
  }
  shell.material.dispose()
  shell.material=[frames,clear]
  shell.userData.connectedPanes=true
}
