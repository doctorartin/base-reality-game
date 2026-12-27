import {finishFit,fitShape,textiles,garmentUV} from './human/wardrobe.js'
import {finishSurface,cutFor} from './human/surface.js'
import {finishResidents,faceX,faceY,faceOrigin} from './resident-skin.js'
export {skinTone} from './resident-skin.js'
import {painted} from './paint-texture.js'
import * as T from 'three'

// Nineteen portraits share one 1920 × 896 sheet, bounded below WebGL2's
// minimum texture limit. Fictional portraits use the full 192 × 384 cell.
// The bottom strip holds cloth and hair. Preserve the six original slots.
// Painted fallback before the original resident sheet is decoded.
const cast=[
  // Tint, iris, lash height, brow position, gaze, mouth corners
  [1,'#c38b6e','#66422c',1.09,2,-.44,-.7],
  [2,'#b27b59','#52392a',1.04,1,.42,1.5],
  [3,'#754530','#49332b',1.03,1.2,-.22,.7],
  [4,'#c9906b','#44352c',1.02,1.6,.48,1.2],
  [5,'#c28b61','#382b21',.87,1.4,-.78,.5],
  [11,'#e1ae94','#516968',1.1,2.4,-.23,1.9],
  [0,'#bc8366','#5b3825',.97,.45,-.08,.64],
  [6,'#ebb994','#51716b',.92,1.9,-.6,.8],
  [7,'#ad7556','#644426',1.06,2.1,.24,1.3],
  [8,'#ce9278','#535645',1.08,-.9,.55,-.35],
  [9,'#744632','#342820',.88,.5,-.51,1.3],
  [10,'#da9a7e','#618495',.97,1.5,.4,-.78],
  [12,'#94654a','#513928',1.02,1.1,-.28,1.22],
  [13,'#c89a7b','#575e42',.97,1.7,-.14,.36],
  [14,'#754732','#382b22',1.12,-.32,.62,1.26],
  [15,'#edb499','#655447',1.06,2.2,-.12,1.46],
  ['trump','#da936b','#436172',.68,-2,-.37,-1.7],
  ['huang','#cd9874','#453529',.76,1.2,.3,1.75],
  ['musk','#dfb099','#637279',.84,-1,-.36,1.22],
]
export const closeCut=id=>[0,1,3,4,5,7,9,10,13].includes(id)
const width=1920,height=896
let finish,streetCloth
function sheet(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const c=canvas.getContext('2d',{willReadFrequently:true})
  let seed=84649
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function spot(x,y,w,h,color,angle=0){
    c.save()
    c.translate(x,y)
    c.rotate(angle)
    c.scale(w,h)
    const grad=c.createRadialGradient(0,0,0,0,0,1)
    grad.addColorStop(0,color)
    grad.addColorStop(1,color.slice(0,7)+'00')
    c.fillStyle=grad
    c.fillRect(-1,-1,2,2)
    c.restore()
  }
  function stroke(col,weight,x,y,...p){
    c.beginPath()
    c.moveTo(x,y)
    c.bezierCurveTo(...p)
    c.lineWidth=weight
    c.strokeStyle=col
    c.stroke()
  }
  function ellipse(col,x,y,w,h){
    c.fillStyle=col
    c.beginPath()
    c.ellipse(x,y,w,h,0,0,Math.PI*2)
    c.fill()
  }
  const atlas=document.createElement('canvas')
  atlas.width=width;atlas.height=height
  const page=atlas.getContext('2d',{willReadFrequently:true})
  let fabricSeed
  for(const [slot,[id,tint,iris,lift,brow,glance,smile]] of cast.entries()){
    if(slot===6)fabricSeed=seed
    const short=typeof id==='string'||closeCut(id)
    const initialSeed=seed
    for(const blink of slot<16?[false]:[false,true]){
    seed=initialSeed
    c.save()
    const offset=short?0:256
    c.fillStyle=tint
    c.fillRect(offset,0,256,256)
    c.translate(offset+128,213)
    c.scale(1.25,-1.25)
    spot(0,116,68,31,'#ffdea952')
    spot(0,29,25,18,'#ffddba38')
    spot(0,8,16,6,'#562d274b')
    spot(0,0,20,10,'#ffd9b138')
    if(short&&![4,7,13,'trump','huang','musk'].includes(id)){
      spot(0,0,81,33,'#46413eb4')
      spot(0,28,30,10,id===5?'#4e393185':'#4e3931b9')
    }
    for(const s of [-1,1]){
      c.save()
      c.scale(s,1)
      spot(46,50,26,21,'#b559434c',.4)
      spot(47,59,25,8,'#ffd09d58',.38)
      spot(59,29,24,20,'#622e284d',.5)
      spot(16,54,6,21,'#77342b63',.22)
      spot(19,34,2,16,'#702e242e',.48)
      spot(10,44,8,4,'#62271db2')
      spot(8,44,4,1.9,'#301a14ee',.3)
      spot(11,49,6,4,'#ffc69c78')
      spot(3,34,1.8,5,'#ffcfaa76')
      spot(22,20,4,3,'#65332f99')
      if(short&&![4,7,13,'trump','huang','musk'].includes(id)){
        spot(50,17,29,36,id===5?'#4137336b':'#413733a3',-.38)
        for(let i=0;i<1450;i++){
          const x=random()*66,y=random()*67-17
          if(y>Math.max(31-.3*x,x*.91-9)||Math.hypot((x-3)*.4,y-20)<8)continue
          ellipse('#2a19155a',x,y,.29,.7)
        }
      }else{
        for(let i=0;i<65;i++)ellipse('#9649304d',random()*45+10,random()*14+50,.23+random()*.6,.44)
      }
      // Orbit, under-eye crease and the fold over the upper eyelid.
      c.translate(0,s===1?.4:-.4)
      if(id===5){
        spot(39,60,24,17,'#ffc39935')
        stroke('#572c201b',1,21,48,30,44,31,37,35,29)
        stroke('#48271b3c',.85,43,72,48,73,52,75,56,78)
        stroke('#48271b3c',.85,43,70,48,70,52,71,55,72)
      }
      // Narrowed, slightly offset lids and a softer, lower brow. Scale
      // around the pupil, keeping the open and closed portraits registered.
      if(id===0){
        spot(28,92,55,26,'#441e1d54')
        spot(26,74,28,12,'#60352b56')
        spot(19,60,8,19,'#773d2a55',.42)
        spot(28,67,13,3,'#ecb08c66')
        spot(47,45,19,10,'#b0462e47')
        for(let i=0;i<3;i++)stroke('#48271b3c',.66,44,74-i,46,74-i,51,75-i*2,53,76-i*3)
        c.save()
        c.translate(2.4,s===1?17.15:19.2)
        c.scale(.92,s===1?.775:.746)
      }
      // Form shadow and reflected light around the tear trough, cheek
      // and nostril. Vary the creases without moving the blink masks.
      spot(39,53,24,12,'#ffc39938',.22)
      spot(47,30,18,24,'#63362828',-.46)
      spot(14,44,5,3,'#562d2465')
      stroke('#7746374a',.9,19,66,33,61,40,64,47,70)
      if(id==='trump'||id==='huang'){
        spot(30,64,17,5,'#723b3054')
        stroke('#6335286b',1.25,15,45,24,41,32,28,32,16)
        stroke('#f9c9a76b',1,17,45,27,41,34,28,34,16)
        for(let i=0;i<3;i++){
          stroke('#66302450',.8,43,73,49,73,55,72-i*3,59,71-i*4)
          stroke('#61372b49',.9,0,105+i*7,16,104+i*7,30,109+i*7,43,105+i*7)
        }
      }
      spot(30,81,29,18,'#4e2a2470',-.06)
      spot(31,68,21,6,'#69352a55')
      spot(32,64,19,3,'#ffd4ad59')
      spot(31,85,18,3,'#e5a98470')
      stroke('#49252093',.72,16,77,21,86,36,89,46,79)
      stroke('#4925205c',.65,19,70,25,65,41,68,45,73)
      if(id===5){
        c.translate(0,10.5)
        c.scale(1,.87)
      }
      if(blink){
        spot(31,77,18,6,'#ffd9b35a')
        stroke('#301e19',1.38,16,74,25,70,37,70,46,75)
      }else{
      c.beginPath()
      c.moveTo(16.5,73.6)
      c.bezierCurveTo(23,77+5.1*lift,35,77+5.1*lift,46,76)
      c.bezierCurveTo(40,70,29,67.5,16.5,73.6)
      c.save()
      c.clip()
      c.fillStyle=id===0?'#ab9788':'#c8bcaf'
      c.fillRect(15,66,34,22)
      const pupil=31.35+s*glance-(id===0 ? .85 : 0)
      ellipse('#251f1b',pupil,75.3,6.3,6.17)
      ellipse(iris,pupil,75.3,5.38,5.46)
      ellipse('#161516',pupil,75.4,3,3.3)
      spot(31,81,21,4,'#2f2020b0')
      ellipse('#f7ecd9',pupil+s*1.6,77.2,1.06,1.07)
      if(id===0){
        spot(31,81,24,7,'#311b12e3')
        spot(42,72,8,9,'#864e3c9a')
        spot(18,73,7,5,'#8e51408c')
      }
      c.restore()
      stroke('#39211e',1.22,16.5,73.6,23,77+5.1*lift,35,77+5.1*lift,47,76)
      stroke('#5d322993',.75,46,76,40,70,29,67.5,17,73.6)
      }
      for(let j=0;j<20;j++){
        const x=34+random()*12,y=(blink?72:81)-.32*(x-34)
        stroke('#271b1860',.45,x,y,x+1,y,x+1,y+1,x+1.6,y+1.5)
      }
      if(id===5){
        c.scale(1,1/.87)
        c.translate(0,-10.5)
      }
      if(id===0){
        c.restore()
        c.translate(-2.2,s===1?-6.4:-6.3)
        c.transform(1,-.027,0,1.016,0,0)
      }
      c.translate(0,brow)
      spot(29,94,22,6,'#492d24ba')
      for(let j=0;j<145;j++){
        const t=random(),x=13+t*38,u=random()-.5
        const y=90+Math.sin(t*3)*(id===0?2.45:4)-t**5*5+u*(short?8:5)*(1-t*.58)
        stroke(id==='huang'?'#655b54aa':id==='trump'?'#89644298':short?'#261d1ab0':'#442c2598',.59,x,y,x+1,y+1,x+4,y+2-t*3,x+5,y+2-t*5)
      }
      c.restore()
    }
    spot(0,65,6,24,'#ffe0ba75')
    spot(0,51,7,5,'#ffe2c08d')
    spot(0,41,14,4,'#491e1d6a')
    if(id===0){
      // Warm reflected light over the cheekbones, close-cropped beard
      // darkening towards the jaw. Keep other atlas tiles deterministic.
      const saved=seed
      spot(0,119,96,19,'#432d271e')
      spot(0,29,25,8,'#412721bb')
      spot(0,7,18,5,'#64372b6d')
      spot(-.4,13,15,4,'#40272083')
      spot(0,19,26,6,'#a85e50e3')
      spot(0,23,25,5,'#793e35ed')
      stroke('#583129',1.45,-26,22,-12,21,4,18,26,23.5)
      stroke('#ffd5b772',.95,-11,18,-7,16,6,16,10,18)
      for(const side of [-1,1]){
        spot(48*side,57,20,7,'#ffb28e4b',side*.29)
        spot(side*25,22,6,3,'#4e2c22aa')
        spot(side*58,19,27,42,'#392c26b0',-side*.41)
        spot(side*76,47,17,35,'#31201cac',-side*.19)
        spot(side*84,26,13,39,'#412d26bc',-side*.14)
        stroke('#65372479',.75,16*side,42,21*side,40,28*side,28,30*side,23)
        stroke('#ffd19c48',.8,17*side,42,21*side,40,30*side,28,31*side,22)
      }
      spot(0,-6,77,24,'#34251fc9')
      for(let j=0;j<12500;j++){
        const x=random()*180-90,y=random()*140-22,a=Math.abs(x)
        if(y>66&&y<81&&a<46)continue
        const beard=y<Math.max(34-a*.2,Math.min(74,a*.89-6))&&Math.hypot(x*.35,y-20)>8.5
        if(beard)stroke(j%6?'#251d1a81':'#eec7a643',.56,x,y,x,y-1,x-.012*x,y-1.6,x-.017*x,y-2.1)
        else ellipse(j%2?'#592b201e':'#ffeba922',x,y,.39,.45)
      }
      seed=saved
    }else if(id===5){
      // Relaxed lips, faint asymmetry in the corners and tapered stubble.
      spot(0,29,25,10,'#44332e57')
      spot(-2,12,23,5,'#5c322d86')
      for(let j=0;j<1250;j++){
        const x=random()*72-36,y=random()*53-18
        if(y>32-Math.abs(x)*.13||Math.hypot(x*.35,y-20)<9)continue
        ellipse('#37251b6e',x,y,.29,.62)
      }
      spot(0,22,34,8,'#98442fce')
      spot(-8,24,17,5,'#8c4c3dde')
      spot(8,24,17,5,'#905140de')
      spot(-1,18,27,6,'#e78a72ff')
      stroke('#47231cee',1.5,-29,22,-7,22,7,19,29,25.5)
      stroke('#fec1a595',1,-13,18,-4,17,4,17,9,18)
      spot(29,25,5,3,'#46221882')
      spot(-29,22,5,3,'#46221895')
      spot(3,10,14,4,'#43221a78')
      for(let j=0;j<9000;j++){
        const x=random()*149-74,y=random()*183-16
        if(y>64&&y<83&&Math.abs(x)<44)continue
        ellipse(j%2?'#592b2016':'#fff1c116',x,y,.35,.37)
      }
    }else{
    if(id===8||id===13){
      for(const side of [-1,1]){
        spot(42*side,46,16,27,'#80372132',side*.2)
        stroke('#55291f42',.68,22*side,44,23*side,42,30*side,30,30*side,26)
        stroke('#572c204a',.6,45*side,74,50*side,74,54*side,75,56*side,77)
      }
      stroke('#7749343e',.87,-28,116,-6,111,12,116,29,115)
      spot(4,96,7,14,'#82362130')
    }
    spot(0,20,26,8,short?'#622e2bb4':'#973935d0')
    stroke(short?'#864739':'#af5850',3,-18,20,-7,26,7,25,18,21)
    stroke('#eea08b8c',2,-14,19,-7,15,7,15,14,19)
    stroke('#51221ebf',1.3,-22,20+smile,-9,22,9,19,22,21.5+smile)
    }
    // Deterministic pore grain. Reuse coordinates between expressions.
    const saveSeed=seed
    seed=2743+slot
    for(let i=0;i<1700;i++){
      c.fillStyle=i%2?'#46271b18':'#ffe6c922'
      c.fillRect(random()*136-68,random()*140,.68,.78)
    }
    seed=saveSeed
    c.restore()
    const x0=slot%10*192,y0=Math.floor(slot/10)*384
    if(slot>=16)page.drawImage(canvas,offset,0,256,256,x0,y0+(blink?192:0),192,192)
    else{
      // Keep the procedural fallback and the decoded face registered.
      page.fillStyle=tint
      page.fillRect(x0,y0,192,384)
      page.drawImage(canvas,offset+128-120/faceX,213-1.25*faceOrigin/faceY,
        240/faceX,256-213+1.25*faceOrigin/faceY,x0,y0,192,faceOrigin+43*faceY/1.25)
    }
    }
  }
  seed=fabricSeed
  c.fillStyle='#ffffff'
  c.fillRect(0,256,512,256)
  // Vary the width and direction of neighbouring locks, then lay in fibres.
  for(let i=0;i<2400;i++){
    const x=256+random()*300
    const light=random()>.58
    stroke(light?'#ffffff66':'#25170e33',.38+random()*.87,x,256,x-56,356,x+30,412,x-48,512)
  }
  const pixels=c.getImageData(0,0,512,512)
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
    const i=4*(y*512+x)
    const weave=y>=256&&x<256
    const bias=weave?-39+6*Math.sin((x+y)*2)+4*Math.cos(y*2):0
    const grain=(random()-.5)*(weave?27:13)+bias
    for(let n=0;n<3;n++)pixels.data[i+n]+=grain
  }
  c.putImageData(pixels,0,0)
  c.fillStyle='#fff'
  c.fillRect(0,256,22,22) // untextured swatch for skin and metal

  page.drawImage(canvas,0,256,512,256,0,768,512,128)
  // Keep the original fibre swatch intact for the guest materials.
  page.drawImage(canvas,256,256,256,256,512,768,256,128)
  textiles(page)
  const map=painted(page,false)
  finishResidents(map)
  map.colorSpace=T.SRGBColorSpace
  map.flipY=false
  return finishSurface(new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide}))
}

// Reduced close silhouette with the original painted face. Reuse the near
// vertex buffers and a shorter index. No new texture, draw or shader.
// Keep details that change identity (jaw, nose, ears, frames and hairline).
function middlePortrait(near,portraitCount,locksStart,hairIndex){
 const rows=portraitCount/64
 const body=new T.BufferGeometry(),indices=[]
 for(const [name,attribute] of Object.entries(near.attributes))body.setAttribute(name,attribute)
 // The face is a lathe, denser at the front. Preserve both ends of a
 // band and sample every fourth longitude across the portrait.
 for(let i=2;i<rows+1;i+=2){
   const lower=(i-2)*64,upper=Math.min(i,rows-1)*64
   if(upper===lower)continue
   for(let j=0;j<64;j+=4){
     const n=(j+4)%64
     indices.push(lower+j,lower+n,upper+j,lower+n,upper+n,upper+j)
   }
 }
 const ix=near.index.array
 for(let i=0;i<ix.length;i+=3){
   const k=ix[i]
   if(k<portraitCount)continue
   if(!hairIndex||k<locksStart)indices.push(k,ix[i+1],ix[i+2])
 }
 if(hairIndex)for(const k of hairIndex)indices.push(k+locksStart)
 body.setIndex(indices)
 return body
}

export function dress(trunk,limbs,head,short,portraitCount,locksStart,index,identity){
  if(typeof document==='undefined')return
  finish??=sheet()
  // Keep the 11-joint street batch and the existing weave map. The
  // lightweight palette needs neither the portrait nor expression shader.
  streetCloth??=new T.MeshLambertMaterial({map:finish.map,vertexColors:true,side:T.DoubleSide})
  const guest=typeof index==='string'
  const faceId=guest?index:identity?.face??index
  const slot=cast.findIndex(([id])=>id===faceId)
  if(slot<0)throw Error('Missing resident portrait for '+index)
  const hide=index==='huang'?new T.MeshPhongMaterial({
    map:finish.map,vertexColors:true,side:T.DoubleSide,specular:0x48484c,shininess:27
  }):null
  function apply(node,isHead=false){
    const cut=node===trunk&&[2,3,6,9,13,15].includes(index)
    const material=isHead?finishSurface(finish.clone()):cut?cutFor(finish,limbs,trunk):hide&&(node===trunk||limbs.some(l=>l.arm===node||l.elbow===node))?hide:finish
    const draw=node.children.find(o=>o.isMesh)
    const {position:p,color}=draw.geometry.attributes
    let part='trunk',side=0
    if(!isHead){
      for(const l of limbs)for(const kind of ['arm','elbow','hip','knee','foot'])if(node===l[kind]){part=kind;side=l.s}
      if(!guest){
        node.detail(true)
        fitShape(draw,part,side,index,true)
        if(index!==0){
          finishFit(draw,part,side,index)
          const {position:p,color:c}=draw.geometry.attributes
          const uv=new T.BufferAttribute(new Float32Array(p.count*2),2)
          for(let i=0;i<p.count;i++){
            const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
            // Use whole mesh spans, so a sleeve triangle never samples
            // across the intervening atlas tiles on the way to the hand.
            const bare=i<node.streetBareCount||i>=node.streetHand||
              node.streetSkin&&i>=node.streetSkin[0]&&i<node.streetSkin[1]
            if(bare||part==='foot')uv.setXY(i,10/width,773/height)
            else{
              garmentUV(uv,i,part,side,index,x,y,z)
              c.setXYZ(i,1.31*c.getX(i),1.31*c.getY(i),1.31*c.getZ(i))
            }
          }
          draw.geometry.setAttribute('uv',uv)
        }
        node.detail(false)
        fitShape(draw,part,side,index,false)
      }
      finishFit(draw,part,side,index)
    }
    const uv=new T.BufferAttribute(new Float32Array(p.count*2),2)
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i)
      if(isHead&&i<portraitCount&&!guest){
        const edge=T.MathUtils.smoothstep(z,-.011,.052)
        const u=x*edge+(1-edge)*(x<0?-.078:.078)
        const v=z<-.051?.134:.043+.8*(y-.043)
        uv.setXY(i,(slot%10*192+96+faceX*u*1000)/width,
          ((slot/10|0)*384+Math.max(6,faceOrigin-faceY*v*1000))/height)
        // Shadow the temples, the underside of the jaw and the transition
        // into the nape, independent of the direction of the street sun.
        const side=T.MathUtils.smoothstep(Math.abs(u),.043,.077)
        const chin=1-T.MathUtils.smoothstep(y,-.029,.009)
        const hairline=T.MathUtils.smoothstep(y,.099-.024*side,.152-.039*side)
        const volume=(1-.31*hairline)*(1-.26*side)*(1-.46*chin)*(1-.18*(1-edge))
        const beard=faceId===0?1-T.MathUtils.smoothstep(y,.007+.047*side,.018+.058*side):0
        const value=volume*(1-.38*beard*side)
        color.setXYZ(i,value,value*(1-.037*side),value*(1-.054*side))
      }else if(isHead&&i<portraitCount){
        // No eye or lip projection on the back of the skull.
        const plane=T.MathUtils.smoothstep(z,-.009,.052)
        const lateral=x*1.035*plane+(1-plane)*Math.sign(x)*.088
        const mappedY=y+.01*(1-T.MathUtils.smoothstep(y,-.025,.076))
        const v=z<-.058?30:Math.max(7,Math.min(250,213-mappedY*1250))
        uv.setXY(i,(slot%10*192+.75*(128+lateral*1250))/width,(Math.floor(slot/10)*384+.75*v)/height)
        const shade=.958-.42*(1-T.MathUtils.smoothstep(y,-.031,.003))-.23*(1-T.MathUtils.smoothstep(z,-.02,.067))
        const temple=1-.22*T.MathUtils.smoothstep(y,.102,.164)
        const tint=shade*temple
        color.setXYZ(i,tint,tint,tint)
      }else if(isHead&&i>=locksStart){
        if(index==='huang'||index==='trump'){
          // Horizontal comb direction on the fringe, using the existing fibre swatch.
          const grain=(y-.136)-.28*z+(index==='trump'?.31:-.39)*x+.005*Math.cos(x*59+y*44)
          if(y>.1)color.setXYZ(i,color.getX(i)*1.13,color.getY(i)*1.13,color.getZ(i)*1.13)
          uv.setXY(i,(386+819*grain)/512,(381+810*x)/512)
        }
        else if(faceId===3||faceId===7||faceId===12)uv.setXY(i,(122+357*x+133*z)/512,(349+234*y)/512)
        else uv.setXY(i,(386+(guest?0:256)+731*x+206*z-121*y)/512,(366+440*(y-.073))/512)
      }else if(!guest&&(isHead||i<node.bareCount||node.skinSpan&&i>=node.skinSpan[0]&&i<node.skinSpan[1])){
        uv.setXY(i,10/512,266/512)
      }else if(!guest&&part!=='foot'){
        garmentUV(uv,i,part,side,index,x,y,z)
        color.setXYZ(i,color.getX(i)*1.24,color.getY(i)*1.24,color.getZ(i)*1.24)
        continue
      }else if(isHead||(index===1&&limbs.some(l=>l.elbow===node))||(node===trunk&&y>.45&&Math.hypot(x,z)<.075)
        ||(node!==trunk&&y<-.26&&y>-.4&&color.getX(i)>.32)){
        uv.setXY(i,10/512,266/512)
      }else{
        uv.setXY(i,(128+285*(x+.56*z))/512,(382+174*(y+.047)+50*z)/512)
        color.setXYZ(i,color.getX(i)*1.21,color.getY(i)*1.21,color.getZ(i)*1.21)
      }
      if(!isHead||i>=portraitCount)uv.setXY(i,uv.getX(i)*512/width,(640+256*uv.getY(i))/height)
    }
    draw.geometry.setAttribute('uv',uv)
    if(isHead){
      const state=node.expression=material.brFinish
      const high=draw.geometry
      let middle
      node.streetPortrait=()=>{
        // Only a live, articulated rig requests this level. The single-draw
        // silhouette and any legacy actor still use the original low mesh.
        middle??=middlePortrait(high,portraitCount,locksStart,node.hairIndex)
        draw.geometry=middle
      }
      state.age.value=identity?.skinAge||0
      node.blink=(t,down)=>{
        const cycle=3.1+(slot%6)*.41
        const u=(t+slot*.59+.37)%cycle
        state.lid.value=down?1:u<.065?T.MathUtils.smoothstep(u,0,.065):1-T.MathUtils.smoothstep(u,.084,.173)
      }
    }
    const basic=guest||isHead||index===0?draw.material:streetCloth,detail=node.detail
    node.detail=far=>{
      detail(far)
      draw.material=far?basic:material
    }
    node.detail(false)
  }
  apply(head,true)
  apply(trunk)
  for(const {hip,knee,foot,arm,elbow} of limbs)for(const node of [hip,knee,foot,arm,elbow])apply(node)
}
