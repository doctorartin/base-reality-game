import {painted} from './paint-texture.js'
import {SRGBColorSpace} from 'three'

// The lettered barrel end faces the north court beside the glass hall.
function paintGable(){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=768
  const c=canvas.getContext('2d',{willReadFrequently:true})
  c.scale(512/9,768/13)
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  rect(0,0,9,13,'#97533c')
  const tones=['#a45a40','#9c523b','#ad6149','#a25841','#aa5b41']
  for(let j=0;j<109;j++)for(let i=-1;i<24;i++)
    rect((i+(j%2)*.5)*.42,j*.12,.408,.108,tones[((i+3)*13+j*7)%tones.length])
  function arch(x,base,w,h,color){
    const r=w/2,spring=base-h+r
    c.beginPath();c.moveTo(x-r,base);c.lineTo(x-r,spring)
    c.arc(x,spring,r,Math.PI,2*Math.PI);c.lineTo(x+r,base);c.closePath()
    c.fillStyle=color;c.fill()
  }
  for(let tier=0;tier<2;tier++){
    const n=tier?5:7,w=tier?.58:.74,base=tier?4.0:6.37
    for(let i=0;i<n;i++){
      const x=4.5+(i-(n-1)/2)*(w+.18)
      arch(x,base,w+.13,1.47,'#c68260')
      arch(x,base-.06,w,1.29,'#723f31')
      arch(x+.02,base-.08,w-.12,1.10,'#95513d')
    }
  }
  for(const x of [1.72,4.5,7.28]){
    const base=12.86
    arch(x,base,2.56,5.15,'#bf7654');arch(x,base,2.32,4.97,'#694032')
    arch(x,base,2.10,4.78,'#3a4544')
    arch(x,base-.11,1.92,4.62,'#577172')
    rect(x-.05,8.44,.10,4.39,'#283938')
    for(const y of [9.43,10.22,11.52])rect(x-.95,y,1.90,.085,'#2a3b3a')
    for(const s of [-1,1])rect(x+s*.42-.035,9.47,.07,3.33,'#344543')
  }
  rect(.5,7.48,8,.13,'#834533')
  c.fillStyle='#dfc6a0';c.textAlign='center';c.textBaseline='middle'
  c.font='bold .55px Georgia, serif'
  const letters='CENTRALSTATION'
  for(let i=0;i<letters.length;i++){
    const angle=(i-(letters.length-1)/2)*.068
    c.save()
    c.translate(4.5+7*Math.sin(angle),7.03+7*(1-Math.cos(angle)))
    c.rotate(angle)
    c.fillText(letters[i],0,0)
    c.restore()
  }
  const map=painted(c)
  map.colorSpace=SRGBColorSpace
  return map
}

export function attachPlazaEnd(owner,makeTexture=paintGable){
  const targets=['Centralhallen dark barrel','Station mapped exterior walls'].map(n=>owner.getObjectByName(n))
  if(targets.some(m=>!m)||targets.every(m=>m.userData.historicPlazaEnd))return
  const map=makeTexture()
  for(const mesh of targets){
    const material=mesh.material, previous=material.onBeforeCompile,key=material.customProgramCacheKey()
    material.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer)
      shader.uniforms.plazaEnd={value:map}
      shader.vertexShader='varying vec3 vPlazaPos;\nvarying float vPlazaNormal;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nvPlazaPos=position; vPlazaNormal=abs(normal.x);')
      shader.fragmentShader='varying vec3 vPlazaPos;\nvarying float vPlazaNormal;\nuniform sampler2D plazaEnd;\n'+shader.fragmentShader.replace(
        '#include <alphamap_fragment>',`#include <alphamap_fragment>
        if(vPlazaNormal>.999 && vPlazaPos.z>=-55.001 && vPlazaPos.z<=-42.999 &&
          abs(vPlazaPos.x+57.)<.006){
          diffuseColor.rgb=texture2D(plazaEnd,vec2((vPlazaPos.z+55.)/12.,vPlazaPos.y/13.)).rgb;
        }`)
    }
    material.customProgramCacheKey=()=>key+'-historic-plaza-end'
    material.needsUpdate=true
    mesh.userData.historicPlazaEnd=true
  }
}
