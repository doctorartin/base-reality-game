import {painted} from './paint-texture.js'
import streets from "./neptuni.json" with {type:"json"}
import {SRGBColorSpace,BoxGeometry,BufferGeometry,Color,Float32BufferAttribute,Mesh,MeshLambertMaterial,Vector2,ShapeUtils} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Neptunigatan ends at Z -47 and turns along X -105. Centralplan paving
// begins at X 32. These approach polygons end at the existing ownership lines.
const plazaFace=z=>31-(z+46)/122
export const pickup=[[-105,-47],[-105,-73],[-97,-73],[-97,-47]]
const westEnd=-2.250215323300486
export const returnCourt=[[-57,westEnd],[-57,-8],[-35,-8],[-34,-10],[-28.4,-10],[-28.4,-3],[-53.5,-3],[-53.5,westEnd]]
export const apron=[[32,-45],[31,-46],[plazaFace(-73),-73],[32,-73]]
export function atStation(x,z){
  const west=x>=-57 && x<=-28.4 && z<=(x< -53.5?westEnd:-3) &&
    z>=(x<=-35?-8:Math.max(-10,-8-2*(x+35)))
  return west || (x>=-105&&x<=-97&&z>=-73&&z<=-47)||
    (x<=32&&z>=-73&&z<=-45&&x>=(z>-46?z+77:plazaFace(z)))
}

export function attachApproaches(owner,palette,connected=false){
  const positions=[],uv=[]
  function pave(ring,y=-.005){
    const points=ring.map(([x,z])=>new Vector2(Math.fround(x),Math.fround(z)))
    for(const triangle of ShapeUtils.triangulateShape(points,[])){
      const [a,b,c]=triangle.map(i=>points[i])
      const cross=(b.y-a.y)*(c.x-a.x)-(b.x-a.x)*(c.y-a.y)
      if(!cross)continue // Sub-millimetre street seam points collapse in float32.
      for(const i of cross<0?triangle.reverse():triangle){
        const {x,y:z}=points[i]
        positions.push(x,y,z)
        uv.push((x+53.5)/4.8,(36.9-z)/4.8)
      }
    }
  }
  pave(returnCourt)
  pave(pickup)
  pave(apron)
  // The pickup court and the return between the hall and the shop.
  // Additional hardscape is low-detail context, not a new walkable claim.
  pave([[-97,-47],[-57,-47],[-57,-55],[-95,-55],[-97,-56]])
  pave([[-105,-84.7],[-53,-84.7],[-53,-73],[-105,-73]])
  pave([[-105,-103],[-53,-103],[-53,-94],[-105,-94]])
  // Below the actual street if installed. Use the same public-space mesh
  // as the build contract and never change its grade or its eligibility.
  for(const tri of streets.geometry.publicSpace)pave(tri,-.014)
  // Visual continuation, below the locked Centralplan deck when loaded.
  // Leave the actual roadway widths and the two seams unchanged.
  // The merged city paints from here to the surveyed bank (X≈64).
  // Standalone Kit previews retain the old return out to X=71.
  const quay=connected?60.5:71
  const breaks=[32,37.62,40.62,53.98,56.98,quay]
  for(const i of [0,2,4]){
    const a=breaks[i],b=breaks[i+1]
    pave([[a,-43],[b,-43],[b,-122],[a,-122]],-.012)
  }
  pave([[32,-122],[quay,-122],[quay,-200],[21,-200],[21,-180],[32,-180]],-.012)
  const floor=new BufferGeometry()
  floor.setAttribute('position',new Float32BufferAttribute(positions,3))
  floor.setAttribute('uv',new Float32BufferAttribute(uv,2))
  floor.computeVertexNormals()
  const paving=new Mesh(floor,new MeshLambertMaterial({map:palette.pavement}))
  paving.name='Station entrance paving'
  // Narrow bands of small setts and staggered pale slab joints at the
  // road edge. Reuse the pavement grain instead of layering decals.
  paving.material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 court;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncourt=position.xz;')
    shader.fragmentShader='varying vec2 court;\n'+shader.fragmentShader.replace('#include <color_fragment>',
      `#include <color_fragment>
      if(court.x< -57. && court.x> -105. && court.y< -6. && court.y> -82.){
        float band=abs(length((court-vec2(-107.,-10.))*vec2(.895,1.))-37.);
        bool setts=band<.7 || abs(court.y+14.)<.48 || abs(court.y+47.)<.42;
        vec2 p=court/(setts?vec2(.16,.15):vec2(.94,.47));
        p.x+=.5*mod(floor(p.y),2.);
        vec2 d=min(fract(p),1.-fract(p));
        float fade=1.-smoothstep(.2,.8,max(fwidth(p.x),fwidth(p.y)));
        float base=fract(dot(floor(p),vec2(.3911,.7739)));
        float joint=smoothstep(.01,.06,min(d.x,d.y));
        diffuseColor.rgb*=mix(vec3(1.16,1.09,1.03),vec3(.76,.80,.85),float(setts))
          *mix(1.,(.94+.14*base)*(.59+.41*joint),fade);
      }`)
  }
  paving.receiveShadow=true
  owner.add(paving)

  const road=[],roadUV=[]
  for(const [x,z] of [[-105,-84.7],[-53,-84.7],[-53,-94],[-105,-84.7],[-53,-94],[-105,-94]]){
    road.push(x,-.005,z);roadUV.push((x+53)/7.2,(z-13.69)/7.2)
  }
  for(const i of [1,3]){
    const a=breaks[i],b=breaks[i+1]
    for(const [x,z] of [[a,-43],[b,-43],[b,-122],[a,-43],[b,-122],[a,-122]]){
      road.push(x,-.014,z);roadUV.push((x+53)/7.2,(z-13.69)/7.2)
    }
  }
  for(const tri of streets.geometry.road){
    for(const [x,z] of tri){road.push(x,-.014,z);roadUV.push((x+53)/7.2,(z-13.69)/7.2)}
  }
  const asphalt=new BufferGeometry()
  asphalt.setAttribute('position',new Float32BufferAttribute(road,3))
  asphalt.setAttribute('uv',new Float32BufferAttribute(roadUV,2))
  asphalt.computeVertexNormals()
  const tarmac=new Mesh(asphalt,new MeshLambertMaterial({map:palette.roadMap??null}))
  tarmac.name='Neptunigatan approach underlay'
  tarmac.receiveShadow=true
  owner.add(tarmac)
  const parts=[],walls=[]
  function stone(x,y,z,w,h,d,tint,angle=0){
    const g=new BoxGeometry(w,h,d).rotateY(angle).translate(x,y,z)
    const rgb=new Color(tint),color=[]
    for(let i=0;i<g.attributes.position.count;i++)color.push(rgb.r,rgb.g,rgb.b)
    g.setAttribute('color',new Float32BufferAttribute(color,3))
    parts.push(g)
  }
  // Same curb lines as the road. Keep underlay paint below the real
  // imported surface. These shallow strips carry no collision.
  for(const key of ['curbs','paint'])for(const [[a,b],[u,v]] of streets.geometry[key]){
    if(a< -125||b> -3)continue
    stone((a+u)/2,-.011,(b+v)/2,Math.hypot(u-a,v-b),.0025,key==='paint'?.13:.26,
      key==='paint'?0xeae4d7:0x9a9689,Math.atan2(b-v,u-a))
  }
  // Segmented, gently curved concrete berms follow the inside bend of the
  // two-lane approach. Approximate furniture offsets, never across a lane.
  const path=[[-102,-47.6],[-94,-45.1],[-87.6,-43],[-82.5,-39.9],[-78.1,-35.5],[-73.8,-28.3],[-71.6,-21.5]]
  for(let i=1;i<path.length;i++){
    const [a,b]=path[i-1],[u,v]=path[i],e=path[i-2]||[a,b],f=path[i+1]||[u,v]
    function point(t){
      return [a,b].map((p,j)=>{
        const q=path[i][j]
        return p+(q-p)*t*t*(3-2*t)+.5*t*(1-t)*((q-e[j])*(1-t)-(f[j]-p)*t)
      })
    }
    const vertices=[],colors=[],indices=[]
    const section=[[-.42,-.07],[-.42,.0],[-.36,.055],[.36,.055],[.42,.0],[.42,-.07]]
    for(let k=0;k<=12;k++){
      const t=.1+k/15,[x,z]=point(t),[u,v]=point(t+.001)
      const len=Math.hypot(u-x,v-z),h=.44+.24*Math.sin(Math.PI*k/12)
      for(const [j,[w,y]] of section.entries()){
        vertices.push(x+(z-v)*w/len,j===0||j===5?y:h+y,z+(u-x)*w/len)
        const tone=new Color([0x74736f,0xaaa79f,0xd1cfc7,0xd3d1ca,0xafada6,0x777671][j])
        colors.push(tone.r,tone.g,tone.b)
        if(k&&j){
          const n=k*6+j
          indices.push(n-7,n-6,n,n-7,n,n-1)
        }
      }
      if(k===0||k===12)for(let j=1;j<5;j++){
        const n=k*6
        indices.push(...(k?[n,n+j+1,n+j]:[n,n+j,n+j+1]))
      }
      if(k%2===1){
        const [a,b]=point(t-1/15),[u,v]=point(t+1/15)
        walls.push({x,z,w:Math.abs(u-a)+.56,d:Math.abs(v-b)+.56,h})
      }
    }
    const arc=new BufferGeometry()
    arc.setAttribute('position',new Float32BufferAttribute(vertices,3))
    arc.setAttribute('uv',new Float32BufferAttribute(new Float32Array(vertices.length/3*2),2))
    arc.setAttribute('color',new Float32BufferAttribute(colors,3))
    arc.setIndex(indices);arc.computeVertexNormals();parts.push(arc)
  }
  // Alternate slab bands and a setted margin. The accessibility guide
  // leads to the north entrance, with a clear 3.6 m corridor.
  for(const sign of [-1,1]){
    stone(-101,.001,-64.5+sign*1.88,7.98,.01,.23,0x5c6061)
    stone(-101,.001,-64.5+sign*7.95,7.98,.01,.25,0x67665e)
  }
  for(let i=0;i<15;i++){
    const x=-104.69+i*.6
    stone(x,.003,-64.5,.592,.016,.39,0xb0a897)
    for(let j=-2;j<=2;j++)stone(x,.015,-64.5+j*.069,.558,.012,.023,0xd8ccab)
  }
  // Parking side of Glashallen, looking west past the two east entrances.
  for(const z of [-85,-89,-93])stone(-74,.004,z,37,.015,.12,0xe1e0cf)
  for(let i=0;i<8;i++)stone(-92+i*2.7,.004,-90.95,.11,.015,3.8,0xe1e0cf)
  for(let i=0;i<8;i++)stone(-94,.005,-83-i*1.12,3.32,.018,.49,0xeee9d9)
  for(const z of [-82.3,-84.7])stone(-75,.007,z,31,.014,.21,0x676867)
  for(let i=0;i<8;i++){
    const x=-90.65+i*2.7
    stone(x,.082,-92.31,1.57,.158,.185,0xaba8a0)
    stone(x,.162,-92.31,1.56,.024,.182,0xcdc6b5)
    walls.push({x,z:-92.31,w:1.57,d:.185,h:.17})
  }
  // Continuous pedestrian forecourt. Crossings belong to the carriageway.
  // Low red shop range with tall windows and a setback metal parapet.
  const iron=0x2a373b
  stone(-57.06,6.12,-25.5,.23,.44,34.9,iron)
  stone(-51,6.89,-27,6.8,1.08,24,0x39454a)
  stone(-57.055,.33,-25.5,.124,.66,34.9,0x857c72)
  for(let i=0;i<9;i++){
    const z=-10.15-3.85*i,door=i===1||i===5,y=door?2.45:2.86,h=door?4.88:4.08
    stone(-57.07,y,z,.13,h,2.38,0x532e23)
    stone(-57.14,y,z,.035,h-.18,2.16,i%2?0x405463:0x516464)
    for(const dz of [-1.06,0,1.06])stone(-57.18,y,z+dz,.052,h,.068,iron)
    for(const level of [y-h/2+.03,3.9,4.84])stone(-57.18,level,z,.07,.092,2.24,iron)
    stone(-57.18,5.13,z,.19,.32,2.56,0xc0b29e)
    stone(-57.21,4.11,z-1.6,.38,.32,.27,iron)
    stone(-57.34,4.03,z-1.6,.19,.22,.21,0xffdfa7)
    if(door){
      stone(-57.62,3.72,z,1.2,.135,2.85,iron)
      stone(-57.22,1.31,z+.19,.096,.68,.054,0xe4ddc8)
    }
  }
  if(typeof document!=='undefined')shopfront(owner)
  // Canal side continues in brick below the glass roof, then changes to
  // white render beyond the clock tower. No doors into the playable world.
  for(let i=0;i<7;i++){
    const z=-47.96-3.87*i,x=plazaFace(z)
    const w=i===4?3.44:2.44
    stone(x+.05,2.9,z,.095,5.1,w+.19,0x743c30)
    stone(x+.106,2.88,z,.04,4.79,w,0x354956)
    for(const offset of [-.48,0,.48])stone(x+.145,2.89,z+offset*w,.062,4.79,.084,iron)
    for(const y of [.57,2.48,4.16,5.23])stone(x+.14,y,z,.062,.088,w,iron)
    stone(x+.122,5.56,z,.195,.19,w+.36,0xc99372)
    if(i>0&&i<4){
      stone(x+.42,3.63,z,.82,.16,w+.05,0x306252)
      stone(x+.805,3.48,z,.06,.22,w+.05,0x204b40)
    }
  }
  stone(31.3,7.77,-59.5,.38,.29,27,0x874737)
  stone(31.20,.26,-59.5,.34,.52,27,0xb9a893)
  stone(31.52,4,-93,.26,8,30,0xe3d9c6)
  // The connected annex owns this row, including its upper storey.
  if(!connected)for(let i=0;i<8;i++){
    const z=-80-3.72*i
    stone(31.68,2.24,z,.095,4.28,1.9,0x766f61)
    stone(31.74,2.24,z,.05,4.06,1.7,0x353c3e)
    stone(31.79,3.16,z,.048,.12,1.83,0x877b66)
    stone(31.79,2.2,z,.05,4.1,.089,0x877b66)
  }
  // Close the pedestrian return between the original west pavilion and
  // the station-facing public edge of the Neptunigatan reach.
  walls.push({x:-56.92,z:-31.5,w:.16,d:47,h:8},
    {x:-46,z:-8.07,w:22,d:.14,h:8},{x:-31.2,z:-10.08,w:5.6,d:.16,h:8},
    {x:-34.73,z:-8.54,w:.54,d:1.08,h:8},{x:-34.23,z:-9.5,w:.55,d:1,h:8})
  for(let i=0;i<6;i++){
    const x=-55.15+i*3.66
    stone(x,3.48,-7.975,2.4,4.7,.048,0x67392b)
    stone(x,3.5,-7.94,2.15,4.35,.05,0x405364)
    for(const dx of [-1,0,1])stone(x+dx,3.5,-7.90,.065,4.36,.075,0x292d2d)
    for(const y of [1.35,3.43,4.53,5.63])stone(x,y,-7.90,2.08,.074,.067,0x282c2b)
    stone(x,1.1,-7.89,2.52,.17,.22,0x8f7963)
    stone(x,5.94,-7.93,2.58,.18,.14,0xb4a38a)
    stone(x-1.64,3.12,-7.935,.26,6.24,.13,0x784130)
  }
  stone(-46,.29,-7.93,21.95,.58,.14,0x807770)
  stone(-46,6.12,-7.9,21.95,.34,.19,0x713829)
  // Lantern and doorway reveals at the foot of the white tower.
  for(const z of [-76.42,-74.68]){
    stone(31.37,2.4,z,.15,4,1.51,0xb7ae9f)
    stone(31.46,2.4,z,.055,3.7,1.26,0x344459)
    stone(31.5,2.4,z,.04,3.7,.06,0x1d2b37)
  }
  // The old linking range ends at Z -34. The mapped wall restarts at -45.
  // Close the reveal along the clipped cap, behind the locked pavement.
  stone(28.99,7.43,-34.1,3.02,1.14,.20,0xa49581)
  stone(30.37,4,-38.5,.25,8,9,0x98513d)
  stone(30.45,.36,-38.5,.10,.72,9,0x857766)
  for(const z of [-35.45,-38.5,-41.55]){
    stone(30.505,3.46,z,.041,4.63,2.18,0x594737)
    stone(30.535,3.46,z,.027,4.32,1.91,0x3e5662)
    for(const offset of [-.9,0,.9])stone(30.56,3.46,z+offset,.06,4.32,.055,0x282e2d)
    for(const h of [1.36,2.63,4.41,5.55])stone(30.56,h,z,.06,.07,1.86,0x282e2d)
    for(const h of [1.06,5.93])stone(30.55,h,z,.16,.19,2.39,0xd3bea2)
  }
  stone(31.25,4,-43.07,1.5,8,.14,0x864532)
  stone(30.44,7.84,-38.5,.12,.25,9,0x6a5647)
  walls.push({x:30.44,z:-38.5,w:.38,d:9,h:8},{x:31.25,z:-43.07,w:1.5,d:.14,h:8},
    {x:31.88,z:-44.07,w:.24,d:1.86,h:8})
  const mesh=new Mesh(mergeGeometries(parts),new MeshLambertMaterial({vertexColors:true}))
  for(const part of parts)part.dispose()
  mesh.name='Station granite seating, tactile path and glazed threshold'
  mesh.receiveShadow=true
  mesh.castShadow=true
  owner.add(mesh)
  walls.push({x:30.97,z:-58.95,w:.26,d:28.08,h:9},
    {x:31.2,z:-64,w:.18,d:4,h:3.1},{x:31.54,z:-93,w:.24,d:30,h:8})
  // Match the four sliding openings in station-parking-glass. The leaves
  // have live proxies so the street, camera and traffic see the same state.
  function wall(across,at,start,end,opens){
    const mid=(start+end)/2,span=end-start
    const box=across?{x:mid,z:at,w:span,d:.2}:{x:at,z:mid,w:.2,d:span}
    const walkThrough=opens?{nx:across?0:-1,nz:across?Math.sign(at+64):0}:null
    walls.push({...box,h:opens?2.85:10.9,...(opens?{hallDoor:true,walkThrough}:{})})
  }
  wall(false,-96.91,-73,-67.7)
  wall(false,-96.91,-67.7,-65.7,connected)
  wall(false,-96.91,-65.7,-63.3)
  wall(false,-96.91,-63.3,-61.3,connected)
  wall(false,-96.91,-61.3,-56)
  for(const [z,l,r] of [[-55.1,-95,-57],[-72.9,-97,-53]]){
    wall(true,z,l,-83.3)
    wall(true,z,-83.3,-80.7,connected)
    wall(true,z,-80.7,r)
  }
  // Returns and the projected glass toes share the visible plans.
  for(const [x,z,w,d] of [[-69,-77.25,6,8.5],[-91,-76.5,6,7],[-92,-51.5,6,7],[-69.5,-51.25,7,7.5]])
    walls.push({x,z,w,d,h:3})
  return walls
}

// One original shop-window and wayfinding atlas. The generic shop name
// stands in for a commercial tenant. No copied images or opening hours.
function shopfront(owner){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=512
  const c=canvas.getContext('2d',{willReadFrequently:true})
  function rect(x,y,w,h,tint){c.fillStyle=tint;c.fillRect(x,y,w,h)}
  rect(0,0,512,512,'#152e3b')
  for(let i=0;i<4;i++){
    const x=i*128
    const sky=c.createLinearGradient(0,0,0,380)
    sky.addColorStop(0,'#698696');sky.addColorStop(.51,'#495961');sky.addColorStop(1,'#243033')
    rect(x,0,128,379,sky)
    for(let j=0;j<4;j++){
      rect(x+10+25*j,135-i*8,18,56,'#24343d75')
      rect(x+11+25*j,135-i*8,2,56,'#bbcbce56')
      rect(x+6,218+35*j,115,3,'#93785d')
      for(let k=0;k<8;k++)rect(x+9+13*k,195+35*j,9,23,['#be995942','#b95c3550','#99966760'][(i+j+k)%3])
    }
    rect(x+18,57,94,4,'#e1cf9f')
    rect(x+10,64,3,308,'#a8b8b933')
    rect(x,348,127,30,'#1d292d')
  }
  c.textAlign='center';c.textBaseline='middle'
  rect(0,382,512,76,'#17372f')
  c.fillStyle='#92dc82';c.font='bold 69px sans-serif';c.fillText('L I V S',256,422)
  rect(0,460,512,52,'#143653')
  c.fillStyle='#fff';c.font='bold 44px sans-serif';c.fillText('Malmöhus  →',256,487)
  const map=painted(c);map.colorSpace=SRGBColorSpace
  const xyz=[],uv=[]
  function panel(x,z,y,w,h,left,top,right,bottom,axis=false){
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      const offset=w*(u-.5)
      xyz.push(x+(axis?offset:0),y+v*h,z+(axis?0:offset))
      uv.push((left+(right-left)*u)/512,1-(bottom+(top-bottom)*v)/512)
    }
  }
  for(let i=0;i<9;i++){
    const start=(i%4)*128
    panel(-57.164,-10.15-3.85*i,i===1||i===5?.12:.92,2.1,i===1||i===5?4.7:3.88,start+2,2,start+126,376)
  }
  panel(-57.21,-14,5.37,3.8,.66,1,385,511,456)
  panel(-61.58,-14.45,3.09,2.22,.45,3,461,509,510,true)
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  const mesh=new Mesh(geo,new MeshLambertMaterial({map}))
  mesh.name='North shops and cycle direction'
  mesh.receiveShadow=true
  owner.add(mesh)
}
