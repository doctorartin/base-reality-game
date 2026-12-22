import { BoxGeometry, BufferGeometry, Color, Vector3, Float32BufferAttribute, Mesh, MeshLambertMaterial } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Batched roof and facade details in the existing station frame.
export function attachStationDetails(group){
  const prior=group.getObjectByName('Station shed finishes')
  if(prior)return prior
  const surfaces=[]
  function add(geometry,color){
    geometry.deleteAttribute('uv')
    const rgb=new Color(color)
    const count=geometry.attributes.position.count,colors=new Float32Array(count*3)
    for(let i=0;i<count;i++)rgb.toArray(colors,i*3)
    geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
    surfaces.push(geometry)
  }
  function box(x,y,z,w,h,d,color){
    add(new BoxGeometry(w,h,d).translate(x,y,z),color)
  }
  // The secondary vault runs parallel to Centralhallen.
  for(let i=0;i<16;i++){
    const section=j=>[8+2.73*Math.sin(j*Math.PI/16),-35.65-6*Math.cos(j*Math.PI/16)]
    const [y,z]=section(i),[h,v]=section(i+1)
    add(new BoxGeometry(73,.14,Math.hypot(h-y,v-z)).rotateX(Math.atan2(y-h,v-z))
      .translate(-16.5,(y+h)/2,(v+z)/2),i===7||i===8?0xb9c2c2:0x55595b)
  }
  for(const side of [-1,1]){
    add(new BoxGeometry(5.96,.14,59).rotateZ(-side*.215).translate(25.69+side*2.83,8.68,-43.48),0x575958)
  }
  // Seal the two ends of the smaller vault.
  for(const x of [-53,20]){
    const fan=new BufferGeometry(),vertices=[x,8,-35.65],indices=[]
    for(let n=0;n<=16;n++){
      vertices.push(x,8+2.73*Math.sin(n*Math.PI/16),-35.65-6*Math.cos(n*Math.PI/16))
      if(n)indices.push(...(x<0?[0,n+1,n]:[0,n,n+1]))
    }
    fan.setAttribute('position',new Float32BufferAttribute(vertices,3))
    fan.setIndex(indices);fan.computeVertexNormals();add(fan,0x735444)
  }
  for(let j=0;j<6;j++){
    const z=-15-6*j
    box(-32.45,3.97,z,.16,7.94,.39,0x92533e)
    box(-32.49,7.69,z,.21,.25,.57,0x713b2e)
  }
  box(-32.45,.33,-30,.14,.66,36,0x888982)
  box(-32.48,7.98,-30,.2,.16,36,0x426e69)
  // Follow the two existing pavilion hips, using their original cone
  // transform. Keep every clay cap inside the established eave footprint.
  function clayCap(a,b,width,height,color){
    const start=new Vector3(...a),end=new Vector3(...b)
    const direction=end.clone().sub(start)
    const strip=new BoxGeometry(width,height,direction.length())
    strip.lookAt(direction.normalize())
    const mid=start.lerp(end,.5)
    add(strip.translate(mid.x,mid.y,mid.z),color)
  }
  const halfWidth=5.14/Math.sqrt(2),halfDepth=halfWidth*1.87
  for(const center of [-24.65,24.65]){
    function tilePoint(tx,tz,f){
      return [center+tx*halfWidth*f,22.105-3.17*f+.018,-6+tz*halfDepth*f]
    }
    for(const sx of [-1,1])for(const sz of [-1,1])
      clayCap(tilePoint(sx,sz,.035),tilePoint(sx,sz,.985),.095,.075,0x985c43)
    // Eave-side course lips convey the tile module on the otherwise
    // uniformly shaded roof. These sit above the original roof faces.
    for(let j=1;j<=8;j++){
      const f=j/9
      for(const side of [-1,1]){
        clayCap(tilePoint(-.985,side,f),tilePoint(.985,side,f),.052,.044,0x96553c)
        clayCap(tilePoint(side,-.985,f),tilePoint(side,.985,f),.042,.036,0x82452f)
      }
    }
  }
  const merged=mergeGeometries(surfaces)
  for(const geometry of surfaces)geometry.dispose()
  const detail=new Mesh(merged,new MeshLambertMaterial({vertexColors:true}))
  detail.name='Station shed finishes'
  detail.castShadow=detail.receiveShadow=true
  group.add(detail)
  return detail
}
