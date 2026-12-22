import {BoxGeometry,BufferAttribute,Color,Mesh,MeshLambertMaterial} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Only the bundled, checksum-matched quay gets this visual replacement.
// The old annex already occupies X [-10,46], Z [73,78]. Its collision,
// landing, all street furniture and the uninterrupted promenade stay put.
export function quayWinterGardens(){
  const parts=[]
  function part(x,y,z,w,h,d,paint,pitch=0){
    const g=new BoxGeometry(w,h,d).rotateX(pitch).translate(x,y,z)
    const rgb=new Color(paint),tints=new Float32Array(24*3)
    for(let i=0;i<24;i++)rgb.toArray(tints,i*3)
    g.setAttribute('color',new BufferAttribute(tints,3))
    parts.push(g)
  }
  const sill=0x938c7f, steel=0xd0d5ce, iron=0x454e56
  function glazed(a,b,h,bays,rows,rise){
    const w=b-a,x=(a+b)/2
    part(x,.175,75.5,w,.36,5,sill)
    part(x,h/2,75.44,w,h,4.82,0x354956)
    for(let i=0;i<bays;i++){
      const u=a+(i+.5)*w/bays
      for(let j=0;j<rows;j++){
        const step=(h-.36)/rows
        const pane=[0x3f596b,0x546e7b,0x628699,0x7d99a4][Math.floor(4*j/rows)]
        part(u,.36+(j+.5)*step,77.88,w/bays-.065,step-.065,.07,pane)
      }
    }
    for(let i=0;i<=bays;i++)part(a+w*i/bays,h/2,77.96,.105,h,.12,steel)
    for(let j=0;j<=rows;j++)part(x,.36+(h-.36)*j/rows,77.96,w,.092,.09,steel)
    for(const sign of [-1,1]){
      const u=x+sign*(w/2-.025)
      for(let k=0;k<=4;k++)part(u,h/2,73.08+k*1.2,.09,h,.096,steel)
      for(let j=1;j<=rows;j++)part(u,.36+(h-.36)*j/rows,75.5,.09,.08,4.88,steel)
    }
    const pitch=Math.atan2(rise,2.4),len=Math.hypot(rise,2.4)
    for(const sign of [-1,1]){
      const z=75.5+sign*1.2,y=h+rise/2
      part(x,y,z,w,.12,len,sign>0?0x7e9cad:0x566976,pitch*sign)
      for(let k=0;k<=bays;k++)part(a+w*k/bays,y+.084,z,.087,.07,len,steel,pitch*sign)
      part(x,y+.094,z,w,.055,.061,steel)
    }
    part(x,h+rise+.08,75.5,w,.16,.17,iron)
    part(x,h,77.91,w,.18,.18,steel)
    for(const u of [a+.03,b-.03])for(let i=0;i<12;i++){
      const d=(i+.5)*.4-2.4,up=rise*(1-Math.abs(d)/2.4)
      part(u,h+up/2,75.5+d,.08,up,.4,0x728a94)
    }
  }
  // Taller northern glass volume, lower southern conservatory and a
  // recessed light-coloured middle link. Dimensions fit the old proxy.
  glazed(-10,6.8,6.65,10,6,1.04)
  glazed(29.8,46,3.83,9,3,1.24)
  part(18.3,2.87,75.46,23,5.75,4.91,0xdfd2b8)
  part(18.3,.27,77.94,23,.54,.11,sill)
  part(18.3,5.94,75.5,23,.4,5,0x5c6367)
  part(18.3,5.58,77.99,23,.26,.17,steel)
  for(let i=0;i<7;i++){
    const u=8.67+i*3.21
    part(u,2.7,77.963,1.94,3.02,.12,0x445767)
    part(u,2.7,78.03,.069,3.02,.055,steel)
    part(u,3.48,78.03,1.97,.087,.065,steel)
    for(const y of [1.12,4.29])part(u,y,78,2.26,.15,.23,0xe7e2d2)
    for(const s of [-1,1])part(u+s,2.69,78,.11,3.1,.12,steel)
  }
  const geometry=mergeGeometries(parts)
  for(const g of parts)g.dispose()
  const mesh=new Mesh(geometry,new MeshLambertMaterial({vertexColors:true}))
  mesh.name='Börshuset · west winter gardens'
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}
