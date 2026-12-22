import * as T from 'three'
import {orbit} from './motion.js'

// The Atlas pauses drawing during a file selection. Stage on the real scene
// but don't change ownership, spawn, input or accepted state until it draws.
// Two tiny readbacks per import only. Include land beyond the candidate.
export function stageStreet(renderer,outside,map,camera,unit,mesh){
  const {block,sky,canal,scene,boxes}=outside
  const [x,z]=unit.center
  const gl=renderer.getContext()
  const target=new T.WebGLRenderTarget(64,64,{stencilBuffer:true})
  target.texture.colorSpace=T.SRGBColorSpace
  const data=new Uint8Array(64*64*4)
  const prior=renderer.getRenderTarget(),oldSky=sky.position.clone()
  const visible=block.visible,wet=canal.visible
  function check(view){
    sky.position.copy(view.position)
    renderer.setRenderTarget(target)
    renderer.render(scene,view)
    data.fill(0)
    renderer.readRenderTargetPixels(target,0,0,64,64,data)
    // Sky or ground can fail independently and the imported slab may be fine.
    for(let band=0;band<4;band++){
      let black=0
      for(let i=band*4096;i<(band+1)*4096;i+=4)
        if(Math.max(data[i],data[i+1],data[i+2])<24)black++
      if(black>160||gl.isContextLost())throw Error('render')
    }
  }
  try{
    if(gl.isContextLost())throw Error('render')
    block.add(mesh)
    block.visible=canal.visible=true
    map.invalidate()
    map.update(x,z,0)
    const view=camera.clone()
    const yaw=unit.viewYaw??-2.65
    const cam=orbit({x,z},yaw,.12,false,boxes,view.aspect>1,0)
    view.position.set(cam.x,cam.y,cam.z)
    view.rotation.set(cam.pitch,yaw,0,'YXZ')
    check(view)
    const plan=new T.OrthographicCamera(-32,32,32,-32,.1,90)
    plan.position.set(x,58,z)
    plan.rotation.x=-Math.PI/2
    check(plan)
  }catch{
    block.remove(mesh)
    mesh.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})
    throw Error('render')
  }finally{
    renderer.setRenderTarget(prior)
    target.dispose()
    sky.position.copy(oldSky)
    block.visible=visible
    canal.visible=wet
    map.invalidate()
  }
}
