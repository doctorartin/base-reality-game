import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// One open, articulated left hand for the inspection pose. Local X runs
// from wrist to fingertips, Y is the back of the hand, Z points out to sea.
export function lookoutHand(player,limb){
  const {arm,elbow}=limb
  const forearm=elbow.children.find(m=>m.isMesh)
  const rest=forearm.geometry,parts=[]
  const skin=new T.Color(player.skin)
  function section(rows,sides=12){
    const xyz=[],rgb=[],idx=[]
    for(const [i,[x,y,z,ry,rz,shade=1]] of rows.entries()){
      for(let j=0;j<sides;j++){
        const a=j*2*Math.PI/sides,c=Math.cos(a),s=Math.sin(a)
        xyz.push(x,y+ry*c,z+rz*s)
        const light=shade*(.91+.09*c)
        rgb.push(skin.r*light,skin.g*light,skin.b*light)
        if(i){
          const k=i*sides+j,l=i*sides+(j+1)%sides
          idx.push(k-sides,l-sides,k,l-sides,l,k)
        }
      }
    }
    const g=new T.BufferGeometry().setIndex(idx)
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.computeVertexNormals()
    parts.push(g)
  }
  section([[-.018,-.003,0,.017,.021],[0,0,0,.021,.027],[.032,.002,.001,.02,.036],
    [.067,.004,.002,.016,.039],[.081,.003,.001,.012,.035],[.086,.002,0,.002,.028]])
  for(let i=0;i<4;i++){
    const z=(i-1.5)*.0185,l=[.076,.082,.077,.062][i],r=.0098-.0004*i
    section([[.069,.003,z,r,r],[.083,.004,z,r,r,.93],[.08+l*.43,.004,z,r*.89,r*.91],
      [.08+l*.56,.004,z,r*.91,r*.9,.91],[.08+l*.86,.002,z,r*.76,r*.78],
      [.08+l*.96,0,z,r*.65,r*.67],[.08+l,-.001,z,0,0]],10)
  }
  section([[.005,-.004,-.012,.013,.013],[.032,-.006,-.025,.016,.017],[.047,-.006,-.039,.014,.013],
    [.062,-.004,-.05,.011,.011],[.076,-.004,-.055,.009,.009],[.081,-.004,-.055,0,0]])
  const palm=new T.Mesh(mergeGeometries(parts),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  palm.name='Lookout hand'
  palm.scale.x=-1
  palm.visible=false
  palm.receiveShadow=true
  elbow.add(palm)

  const down=new T.Vector3(0,-1,0),wrist=new T.Vector3(),axis=new T.Vector3(),bend=new T.Vector3()
  const pivot=new T.Vector3(0,.61,0),qa=new T.Quaternion(),qb=new T.Quaternion(),q=new T.Quaternion()
  const identity=new T.Matrix4(),neutral=new T.Quaternion().setFromUnitVectors(new T.Vector3(-1,0,0),down)
  return function pose(weight,look=identity){
    if(!weight&&!palm.visible)return
    palm.visible=weight>0
    rest.setDrawRange(0,weight?limb.sleeveCount:Infinity)
    if(!weight)return
    // Follow the same pivot as the head shader. Index against the brow,
    // thumb at the temple, knuckles above the eye. Push the elbow out.
    wrist.set(.119,.703,.141).sub(pivot).applyMatrix4(look).add(pivot)
    axis.copy(wrist).sub(arm.position)
    const a=-elbow.position.y,b=.254,d=T.MathUtils.clamp(axis.length(),.085,a+b-.001)
    axis.normalize()
    const along=(a*a+d*d-b*b)/(2*d)
    bend.set(.87,-.46,.60)
    bend.addScaledVector(axis,-bend.dot(axis)).normalize().multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(axis,along)
    qb.setFromUnitVectors(down,axis.multiplyScalar(d).sub(bend).normalize())
    qa.setFromUnitVectors(down,bend.normalize())
    arm.quaternion.slerp(qa,weight)
    elbow.quaternion.slerp(q.copy(qa).invert().multiply(qb),weight)
    palm.position.set(0,-b,0)
    q.setFromRotationMatrix(look)
    palm.quaternion.copy(neutral).slerp(qb.invert().multiply(q),weight)
  }
}
