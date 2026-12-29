import {followSurface} from './human/surface.js'
import * as T from 'three'
import { eligible, reach, dist } from './motion.js'

// Convert projected coordinates to angles so a portrait/landscape switch
// does not rescale selection bias. Allow the centre to fall anywhere on
// the vertical extent of a frame or torso before penalizing elevation.
export function focusAngle(point,camera,halfHeight,aim){
  const projection=camera.projectionMatrix.elements
  const horizontal=Math.abs((point.x-(aim?.x||0))/projection[0])
  const vertical=Math.max(0,Math.abs((point.y-(aim?.y||0))/projection[5])-halfHeight/Math.max(.1,point.w))
  return Math.atan(Math.hypot(horizontal,vertical*.42))
}

// Only choose legal actions. Use camera alignment to let a turn select another
// visible pursuer. Small hysteresis avoids flicker on nearly equal distances.
export function chooseContact(people,player,previous,chasing,projection,focus,range=reach,tracking=false){
  let best=null,score=Infinity
  for(const p of people){
    if(!eligible(p,chasing))continue
    const distance=dist(p,player)
    if(distance>=range)continue
    let value=distance
    if(chasing||focus){
      const x=projection(p)
      if(x===null)continue
      // When looking back with a weapon, a pursuer lined up with the
      // view beats a closer one off to the side. Retain a small tie break.
      if(focus)value=distance*(tracking?.00025:.0015)+Math.abs(x)
      if(focus&&p===previous)value-=tracking?.002:.004
    }
    if(value<score){score=value;best=p}
  }
  return best
}

// Frame only the actor already selected by gameplay. Project two points on
// the rig, never traverse its animated meshes or raycast a second time.
export function targetCorners(box){
  const feet=new T.Vector4(),head=new T.Vector4()
  let left,top,w,h
  function hide(){if(!box.hidden)box.hidden=true}
  return (actor,camera,width,height)=>{
    if(!actor?.g.visible)return hide()
    const {x,z,level=0}=actor
    const scale=actor.body.scale
    feet.set(x,level,z,1).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix)
    head.set(x,level+1.93*scale.y,z,1).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix)
    if(Math.min(head.w,feet.w)<=camera.near)return hide()
    const px=width*.5,py=height*.5
    const ax=(1+head.x/head.w)*px,bx=(1+feet.x/feet.w)*px
    const ay=(1-head.y/head.w)*py,by=(1-feet.y/feet.w)*py
    const radius=Math.max(14,.40*scale.x*px*camera.projectionMatrix.elements[0]/Math.min(head.w,feet.w)+4)
    const l=Math.max(3,Math.round(Math.min(ax,bx)-radius)),r=Math.min(width-3,Math.round(Math.max(ax,bx)+radius))
    const t=Math.max(3,Math.round(Math.min(ay,by)-6)),b=Math.min(height-3,Math.round(Math.max(ay,by)+6))
    if(r-l<14||b-t<14)return hide()
    if(left!==l||top!==t){
      left=l;top=t
      box.style.transform='translate3d('+l+'px,'+t+'px,0)'
    }
    if(w!==r-l){w=r-l;box.style.width=w+'px'}
    if(h!==b-t){h=b-t;box.style.height=h+'px'}
    if(box.hidden)box.hidden=false
  }
}

// Stencil marks the visible target itself. Eight two-pixel offsets in a
// single instanced draw per part give a contour even along flat car panels.
// Keep scene depth testing, skip the vehicle's ground shadow and never copy rigs.
export function outline(scene,renderer,hostile=false){
  // Frame thickness is in screen pixels even on tall entrances. Keep the
  // centre translucent so details on the real door are still readable.
  const door=new T.Mesh(new T.PlaneGeometry(1,1).translate(0,.5,0),new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;
      void main(){
        vec2 d=min(v,1.-v)/max(fwidth(v),vec2(.00001));
        float e=min(d.x,d.y),w=max(d.x,d.y)<18.?6.:3.;
        vec3 c=mix(vec3(.37,1.,.82),vec3(.02,.23,.21),smoothstep(w-1.,w,e));
        gl_FragColor=vec4(c,mix(.97,.14,smoothstep(w+.5,w+2.,e)));
      }`
  }))
  door.name='Entry frame'
  door.visible=false
  scene.add(door)
  const tint=new T.ShaderMaterial({
    uniforms:{offset:{value:new T.Vector2()}},
    transparent:true,depthTest:true,depthWrite:false,side:T.FrontSide,
    stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc,stencilWriteMask:0,
    vertexShader:`uniform vec2 offset;
      #ifdef LEAF_MASK
        varying vec2 tex;
      #endif
      void main(){
        #ifdef LEAF_MASK
          tex=uv;
        #endif
        float a=float(gl_InstanceID)*.78539816;
        vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
        p.xy+=p.w*vec2(cos(a),sin(a))*offset;
        gl_Position=p;
      }`,
    fragmentShader:`
      #ifdef LEAF_MASK
        varying vec2 tex;
        uniform sampler2D leaf;
      #endif
      void main(){
        #ifdef LEAF_MASK
          if(texture2D(leaf,tex).a<.42) discard;
        #endif
        gl_FragColor=vec4(${hostile?'1.,.09,.12,1.':'.54,1.,.84,.93'});
      }`
  })
  // A single colourless stencil pass isolates a selected static prop
  // from its shared world batch. Foliage uses the original leaf opacity.
  const mask=new T.Mesh(),plain=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false,depthWrite:false})
  plain.polygonOffset=true;plain.polygonOffsetFactor=-1
  const cutout=plain.clone()
  cutout.alphaTest=.42
  const leafTint=tint.clone()
  leafTint.side=T.DoubleSide
  leafTint.forceSinglePass=true
  leafTint.uniforms.offset=tint.uniforms.offset
  leafTint.uniforms.leaf={value:null}
  leafTint.defines={LEAF_MASK:1}
  let current
  const pool=[],materials=new WeakMap()
  return (target,canBuild)=>{
    door.visible=!!canBuild
    if(canBuild){
      const d=canBuild
      door.position.set(d.x+d.nx*.06,d.sill,d.z+d.nz*.06)
      door.rotation.y=Math.atan2(d.nx,d.nz)
      door.scale.set(d.width,d.height,1)
    }
    if(target)tint.uniforms.offset.value.set(4/innerWidth,4/innerHeight)
    // A detail switch replaces geometry and material on the same actor.
    // Rebind the outline without restoring an old, untextured material.
    if(target===current&&!pool.some(s=>s.owner&&(s.owner.geometry!==s.draw.geometry||s.owner.material!==s.marked)))return
    current=target
    for(const span of pool)if(span.owner){
      if(span.owner.material===span.marked)span.owner.material=span.normal
      span.owner.renderOrder=span.order
      span.owner.remove(span.draw)
      span.owner=null
    }
    mask.removeFromParent()
    if(!current)return
    const part=current.searchMask
    if(part){
      mask.geometry=part.geometry
      mask.material=part.map?cutout:plain
      if(part.map)cutout.map=leafTint.uniforms.leaf.value=part.map
      scene.add(mask)
    }
    const root=part?mask:current
    let count=0
    root.traverse(o=>{
      if(!o.isMesh||o.isInstancedMesh||!o.visible||o.material.transparent&&o!==root||o.geometry.attributes.position.count===0)return
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
      if(o.geometry.boundingBox.max.y<.06&&o===root.children[0]&&root.userData.vehicle)return
      let marked=materials.get(o.material)
      if(marked&&part?.map)marked.map=part.map
      if(!marked){
        marked=followSurface(o.material.clone(),o.material)
        marked.stencilWrite=true;marked.stencilRef=1;marked.stencilZPass=T.ReplaceStencilOp
        materials.set(o.material,marked)
      }
      const span=pool[count]??={draw:new T.InstancedMesh(o.geometry,tint,8)}
      const draw=span.draw
      draw.name='Focus contour';draw.renderOrder=900;draw.frustumCulled=false
      draw.geometry=o.geometry
      draw.material=part?.map?leafTint:tint
      span.owner=o;span.normal=o.material;span.marked=marked;span.order=o.renderOrder
      o.material=marked;o.renderOrder=8
      count++
    })
    for(let i=0;i<count;i++)pool[i].owner.add(pool[i].draw)
  }
}
