import * as T from 'three'

// Keep the panels in the existing static material draws. Collapse only
// their triangles and restore the original immutable positions on reset.
export function paneState(b,broken){
  b.broken=broken
  for(const {src,offset,attr} of b.pane){
    if(broken)for(let i=0;i<src.length/3;i++)attr.setXYZ(offset+i,b.x,.02,b.z)
    else attr.array.set(src,offset*3)
    attr.addUpdateRange(offset*3,src.length)
    attr.needsUpdate=true
  }
}
export function glassPool(scene){
  const pool=new T.InstancedMesh(new T.OctahedronGeometry(.13),
    new T.MeshBasicMaterial({color:0xa4f1ff,transparent:true,opacity:.82,depthWrite:false}),24)
  pool.frustumCulled=false
  pool.name='Shelter sparkle'
  pool.visible=false
  scene.add(pool)
  const piece=new T.Object3D(),slots=[{time:1},{time:1}]
  let cursor=0
  return {
    splinters(point,m,floor){
      const b={x:point.x,z:point.z,floor,w:.49,d:.49}
      Object.assign(slots[cursor++%2],{time:0,b,vx:m.vx*.12,vz:m.vz*.12})
    },
    hit(b,m){
      if(b.broken||!b.pane||Math.abs(b.w>b.d?m.vz:m.vx)<4.4)return false
      paneState(b,true)
      const slot=slots[cursor++%2]
      Object.assign(slot,{time:0,b,vx:m.vx*.17,vz:m.vz*.17})
      return true
    },
    update(dt){
      let count=0
      for(const slot of slots){
        if(slot.time>=.64)continue
        const t=slot.time+=dt,{b,vx,vz}=slot
        for(let i=0;i<12;i++){
          const f=(i/11-.5)*.9
          piece.position.set(b.x+f*b.w+t*(vx+Math.sin(i*7)),(b.floor||0)+Math.max(.04,.45+(i*5%12)*.19+t*1.5-t*t*9),
            b.z+f*b.d+t*(vz+Math.cos(i*7)))
          piece.rotation.set(i+5*t,3*t-i,i+7*t)
          const size=Math.max(0,1-t/.64)
          piece.scale.set(size,.48*size,.13*size)
          piece.updateMatrix()
          pool.setMatrixAt(count++,piece.matrix)
        }
      }
      pool.visible=count>0
      pool.count=count
      if(count)pool.instanceMatrix.needsUpdate=true
    },
    reset(){for(const slot of slots)slot.time=1;pool.visible=false},
    get active(){return pool.visible||slots[0].time<.64||slots[1].time<.64}
  }
}

// Two authored roofs at most. Reuse static geometry spans, including the
// fascia, benches, posts and timetable. Detached glass uses the same pool.
export function foldStop(stop,t){
  const k=t*t*(3-2*t)
  for(const {src,attr,offset,cut} of stop.parts){
    if(cut)cut.boundingSphere=cut.boundingBox=null
    if(!t)attr.array.set(src,offset*3)
    else for(let j=0;j<src.length;j+=3){
      const y=src[j+1]
      attr.setXYZ(offset+j/3,src[j]+k*y*stop.dx,
        y*(1-.972*k)+.018*k,src[j+2]+k*y*stop.dz)
    }
    attr.addUpdateRange(offset*3,src.length)
    attr.needsUpdate=true
  }
}
export function collapse(stop,m,glass){
  if(stop.down)return
  stop.down=true
  stop.time=0
  stop.dx=m.vx*.032
  stop.dz=m.vz*.032
  for(const b of stop.members){
    if(b.pane&&!b.broken){
      if(!glass.hit(b,m))paneState(b,true)
    }
    b.broken=true
  }
}
