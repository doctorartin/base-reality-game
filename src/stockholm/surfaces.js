// Original seamless materials. Each cell has copies of its opposite edge in
// the gutter. Sample the unwrapped UV derivatives so the mip choice stays
// continuous over long walls, the track bed and the triangles on Plattan.
import * as T from 'three'
import {sample} from '../street.js'
import {S} from './places.js'

export const M={
  solid:-1, granite:0, pavement:1, road:2, lawn:3, tiles:4, stone:5, brick:6,
  concrete:7, stucco:8, office:9, tower:10, shop:11, room:12, water:13, roof:14, gravel:15, crystal:16
}
export function random(seed){
  return ()=>((seed=seed*16807%2147483647)/2147483647)
}
function surface(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d',{willReadFrequently:true})
}
function makeCell(slot){
  const c=surface(480,480), rnd=random(34631+slot*757)
  const pick=a=>a[Math.floor(rnd()*a.length)]
  const fill=(color,x=0,y=0,w=480,h=480)=>{
    c.fillStyle=color;c.fillRect(x,y,w,h)
  }
  function grad(x,y,w,h,colors,horiz=false){
    const g=c.createLinearGradient(x,y,horiz?x+w:x,horiz?y:y+h)
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
    fill(g,x,y,w,h)
  }
  function line(color,w,...pts){
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(...pts[0])
    for(const p of pts.slice(1))c.lineTo(...p)
    c.stroke()
  }
  function fleck(amount){
    const pixels=c.getImageData(0,0,480,480),p=pixels.data
    for(let i=0;i<p.length;i+=4){
      const d=(rnd()+rnd()-1)*amount
      for(let j=0;j<3;j++)p[i+j]+=d
    }
    c.putImageData(pixels,0,0)
  }
  // Aggregate in concrete, granite, grass and asphalt. Draw coloured chips
  // at three spatial frequencies, then add a small amount of film grain.
  if(slot<=7 || slot===15){
    const tiles=slot===4,brick=slot===6
    fill(['#dedbd6','#b9b8b2','#535557','#70824c','#d6d5cb','#bdbbb5','#ded3c7','#c6c2b9'][slot]||'#665e54')
    if(tiles){
      c.fillStyle='#35383b'
      for(let row=0;row<2;row++)for(let k=-1;k<2;k++){
        const x=480*k+240*row,y=row*240
        c.beginPath();c.moveTo(x,y+240);c.lineTo(x+240,y);c.lineTo(x+480,y+240);c.fill()
      }
    }
    if([1,4,5,6,7].includes(slot)){
      const [w,h]=({1:[60,40],4:[60,15],5:[30,30],6:[48,15],7:[160,240]})[slot]
      for(let i=0;i<480/h;i++)for(let j=-1;j<480/w;j++){
        const x=w*(j+((slot!==7&&i%2)?.5:0)),y=i*h
        fill(rnd()<.46?'rgba(26,23,19,'+rnd()*(brick?.37:.115)+')':'rgba(255,255,255,'+rnd()*(tiles?.05:.18)+')',x,y,w,h)
        fill(brick?'#161c2548':'#17191b60',x,y,w,tiles?.65:1.35)
        fill('#1c222549',x,y,tiles?.65:1.1,h)
        fill('#fff8e83f',x+1,y+1.35,w-1,1)
        if(slot===7)for(let k=0;k<4;k++){
          fill('#45454866',x+12+(k%2)*(w-24),y+11+(k>>1)*(h-22),3,3)
        }
      }
    }
    for(let j=0;j<3;j++){
      const n=[38,7,1.8][j]
      for(let i=0;i<[230,3300,10500][j];i++){
        const x=rnd()*480,y=rnd()*480
        const shade=slot===3?pick(['#29351a','#aeae64','#394424','#839c56']):pick(['#14130e','#4d4536','#ebe9dc','#ded7bc'])
        c.globalAlpha=rnd()*(slot===3?.68:[.055,.122,.52][j])
        fill(shade,x,y,n*rnd(),n*rnd())
      }
    }
    c.globalAlpha=1
    fleck([46,26,54,49,32,28,21,32][slot]||62)
  }
  function glass(x,y,w,h,detail,lobby=false){
    const lit=rnd()<.23 || lobby
    const sky=pick(['#899fac','#758e96','#75929d','#9eb4c3','#667f8b'])
    grad(x,y,w,h,[lit?'#76674f':'#283339',lit?'#504534':'#25333a','#142528'])
    const light=lit?'#fff6bd':'#eaf6ff87'
    if(detail){
      // Interior ceilings, strip lights, brows, shelves and curtains.
      for(let a=0;a<3;a++){
        line('#00030a60',1.8,[x+w*a/3,y],[x+w*(.23+a/6),y+h*.31])
        fill(light,x+w*(.04+a/3),y+h*.095,w*.23,2)
      }
      fill('#0d171f',x+w*.05,y+h*.34,w*.86,h*.035)
      if(lobby){
        for(let l=0;l<3;l++){
          const top=y+h*(.46+l*.12)
          fill('#96866e',x+w*.08,top,w*.84,2)
          for(let k=0;k<10;k++){
            const H=h*(.037+.072*rnd())
            fill(pick(['#e4d7b8','#655950','#1a2c39','#9c5841','#457271','#ddd6c9']),x+w*(.08+k*.082),top-H,w*.069,H)
          }
        }
        fill('#272624',x+w*.22,y+h*.77,w*.56,h*.17)
      }else if(rnd()<.48){
        const bottom=y+h*(.16+rnd()*.48)
        for(let py=y;py<bottom;py+=3.8)fill('#bac8c6b0',x,py,w,2.4)
      }else{
        fill('#8a7b65',x+w*.12,y+h*.72,w*.8,2.2)
        fill('#101718',x+w*.35,y+h*.58,w*.25,h*.13)
      }
    }
    grad(x,y,w,h,[sky+(lobby?'68':'bc'),sky+'6e','#142a3b23','#66838d6b'])
    if(detail){
      // Reflected block profiles and vertical window reveals.
      for(let k=0;k<3;k++){
        const top=y+h*(.32+rnd()*.18),u=x+k*w/3
        fill('#1a2d3349',u,top,w/3,y+h*.95-top)
        for(let v=0;v<4;v++)fill('#cadde632',u+w*.065,top+h*(.04+v*.085),w*.19,h*.037)
      }
    }
    fill('#d6effb3e',x+w-2,y,1.1,h)
    fill('#090d154c',x,y,w,h*.042)
    fill('#0a19274d',x,y,w*.052,h)
  }
  if(slot>=8&&slot<=12){
    const old=slot===8,high=slot===10,shop=slot===11,deep=slot===12
    const cols=[4,6,8,4,4][slot-8],rows=[3,4,4,1,2][slot-8]
    fill(old?'#f2eada':high?'#6a7276':shop?'#252831':deep?'#273338':'#c6c1b6')
    const W=480/cols,H=480/rows
    for(let b=0;b<rows;b++)for(let a=0;a<cols;a++){
      const X=a*W,Y=b*H
      const x=X+W*(old?.255:deep?.008:shop?.043:.036),y=Y+H*(old?.22:high?.053:.047)
      const w=W-2*(x-X),h=H*(old?.595:high?.68:shop||deep?.926:.626)
      if(old){
        fill('#766b5d46',X,Y,W,3);fill('#fffaef88',X,Y+3,W,3)
        fill('#b4a998',x-6,y-7,w+12,h+12)
        fill('#fff6de',x-6,y-6,w+12,h+10)
        fill('#383933',x-2,y-2,w+4,h+4)
      }else if(!deep&&!shop){
        grad(X,Y+h,W,H-h,high?['#3a4850','#607583','#738995','#41505c']:['#7c756d','#b6b0a7','#ddd9ce','#c5c0b9'])
        fill('#d5dad8',X,Y,W,2)
        fill('#282f35b5',X,Y,2,H);fill('#fff6dc7d',X+2,Y,1.4,H)
      }
      // Shopfronts have separate doors, display lights and kick plates.
      if(shop){
        for(let j=0;j<2;j++)glass(x+w*j/2,y,w/2,h*.33,true)
        glass(x,y+.34*h,w,.64*h,true,true)
        fill('#21272b',x,y+h*.308,w,h*.045)
        fill('#d0e0df',x+4,y+h*.325,w-8,3)
        if(a%2===0){
          fill('#142027',x+5,y+h*.368,w-10,h*.629)
          glass(x+10,y+h*.39,w-20,h*.585,true)
          fill('#c9c1ac',x+w*.75,y+h*.64,3,h*.158)
        }
        fill('#b1b1a6',x,y+.975*h,w,4)
        continue
      }
      glass(x,y,w,h,!high)
      if(old||slot===9||deep){
        const metal=old?'#f5f0e2':deep?'#283235':'#9ea29d'
        fill(metal,x+w*.495,y,old?4:2.5,h)
        fill(metal,x,y+h*(deep?.73:.315),w,old?3:2)
        if(old){
          fill('#4b423784',x-8,y+h+5,w+16,6)
          fill('#fffaef',x-9,y+h+2,w+18,5)
        }
      }
    }
    fleck(8)
  }
  if(slot===13){
    fill('#284858')
    for(let i=0;i<2300;i++){
      const x=rnd()*480,y=rnd()*480
      line(pick(['#0b292d92','#90b3b853','#a2d0cb6e','#d4e6ec49']),1+rnd()*2,[x,y],[x+7,y-1],[x+10+rnd()*20,y])
    }
    fleck(10)
  }
  if(slot===14){
    fill('#c3c4c2')
    for(let i=0;i<480;i+=48){
      grad(i,0,48,480,['#717574','#a3a29d','#989b99','#abaeab','#727371','#e4e6e2'],true)
      fill('#3d4244',i,0,1.6,480)
      fill('#676b6c',i,90+90*(i/48%3),48,2)
    }
    fleck(14)
  }
  return c.canvas
}
let common
export function atlas(){
  if(common)return common
  const c=surface(2048,2048)
  for(let i=0;i<16;i++){
    const image=makeCell(i)
    c.save()
    c.translate(i%4*512,Math.floor(i/4)*512)
    c.beginPath();c.rect(0,0,512,512);c.clip()
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)c.drawImage(image,16+x*480,16+y*480)
    c.restore()
  }
  return common=sample(c)
}
// A single two-channel ground bake, generated when the player first
// enters Stockholm. R stores the immediate contacts of buildings, pillars,
// furniture and trees. G holds the submerged forecourt under the decks.
function shadeMap(cut){
  const W=1024,extent=384,scale=W/extent
  const road=surface(W,W),lower=surface(W,W)
  for(const c of [road,lower]){
    c.fillStyle='#fff'
    c.fillRect(0,0,W,W)
    c.translate(W/2,W/2)
    c.scale(scale,scale)
    c.lineJoin='round'
  }
  function ring(c,poly){
    c.beginPath()
    for(const shape of poly){
      c.moveTo(...shape[0])
      for(let j=1;j<shape.length;j++)c.lineTo(...shape[j])
      c.closePath()
    }
  }
  ring(lower,[cut])
  lower.fillStyle='#b9b9b9'
  lower.fillRect(-120,-30,95,71)
  lower.fillStyle='#fff';lower.fill()
  function contact(poly,lo,h){
    const c=lo< -2?lower:road
    if(lo>.25||h< -4.46||h<=.07&&c===road)return
    const [x,z]=poly[0][0]
    if(Math.abs(x)>252||Math.abs(z)>252)return
    ring(c,poly)
    const size=h-lo>6?1.52:h-lo>2.42?.596:.41
    c.fillStyle='#666'
    c.fill('evenodd')
    c.strokeStyle='#00000039';c.lineWidth=size;c.stroke()
    c.strokeStyle='#0000000f';c.lineWidth=size*3.1;c.stroke()
  }
  function bake(objects){
    for(const q of objects)if(q.seat!=null){
      const ctx=q.floor<0?lower:road
      ctx.fillStyle='#888'
      ctx.fillRect(q.x-S-q.w*.5,q.z-S-q.d*.5,q.w,q.d)
    }
    const a=surface(W,W)
    const bytes=new Uint8Array(W*W*2)
    for(const [k,ctx] of [road,lower].entries()){
      // Separate soft contact from broad occlusion. Keeping the map as RG
      // data avoids colour transforms, transparency sorting or light loops.
      a.filter='none'
      a.globalAlpha=1
      a.drawImage(ctx.canvas,0,0)
      for(const [w,alpha] of [[2,.76],[7,.31]]){
        a.filter='blur('+w+'px)'
        a.globalAlpha=alpha
        a.drawImage(ctx.canvas,0,0)
      }
      const buf=a.getImageData(0,0,W,W).data
      for(let j=0;j<W*W;j++)bytes[j*2+k]=buf[j*4]
      ctx.canvas.width=1
    }
    a.canvas.width=1
    const map=new T.DataTexture(bytes,W,W,T.RGFormat)
    map.generateMipmaps=true
    map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
    map.needsUpdate=true
    return map
  }
  return {contact,bake}
}

export function surfaces(skyMap,cut){
  const ink=new T.MeshLambertMaterial({vertexColors:true,map:atlas(),side:T.DoubleSide})
  const clock={value:0},shade=shadeMap(cut),mask={value:null}
  ink.onBeforeCompile=s=>{
    s.uniforms.sTime=clock
    s.uniforms.sContact=mask
    s.uniforms.sHorizon={value:skyMap||ink.map}
    s.vertexShader='attribute float tileId; varying float cell; varying vec3 sWorld;\n'+s.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      cell=tileId;
      sWorld=(modelMatrix * vec4(position,1.)).xyz;`)
    s.fragmentShader='uniform sampler2D sContact; uniform sampler2D sHorizon; uniform float sTime; varying float cell; varying vec3 sWorld;\n'+s.fragmentShader.replace(
      '#include <map_fragment>',`
      vec2 uv0=vMapUv;
      vec2 dx=dFdx(uv0)*.234375,dy=dFdy(uv0)*.234375;
      vec3 glow=vec3(0.);
      vec2 localXZ=sWorld.xz-vec2(8000.);
      float radiusS=max(abs(localXZ.x),abs(localXZ.y));
      float ao=1.;
      if(radiusS<192. && sWorld.y<3.){
        vec2 contacts=textureLod(sContact,localXZ/384.+.5,.5).rg;
        float contact=sWorld.y<-.85?contacts.g:contacts.r;
        float m=sWorld.y<-.85?smoothstep(-4.3,-1.02,sWorld.y):smoothstep(.2,2.77,sWorld.y);
        ao=mix(contact,1.,max(m,smoothstep(164.,192.,radiusS)));
      }
      if(cell>-.5){
        float id=floor(cell+.5);
        vec2 tile=id==16.?vec2(0.,3.):vec2(mod(id,4.),3.-floor(id*.25));
        if(id==13.)uv0+=vec2(.036*sin(uv0.y*12.+sTime*1.7),.018*cos(uv0.x*18.-sTime*.95));
        vec3 pigment=textureGrad(map,(tile+.03125+fract(uv0)*.9375)*.25,dx,dy).rgb;
        if(id==13. || id==12. || id==10. || id==11. || id==16.){
          vec3 eye=normalize(sWorld-cameraPosition);
          vec3 n=normalize(vNormal*mat3(viewMatrix));
          if(id==13.)n=normalize(n+vec3(pigment.r-.065,0.,pigment.g-.083)*.52);
          vec3 reflected=reflect(eye,n);
          vec2 uvR=vec2(atan(reflected.z,-reflected.x)/6.2831853,.5+asin(clamp(reflected.y,-1.,1.))/3.14159265);
          vec3 sky=textureLod(sHorizon,uvR,.38).rgb;
          // Project reflections into the envelope of the square. Above
          // the roofline use the game sky alone. Passers-by can still see
          // the real shelves, louvres and stair detail through the panes.
          if(localXZ.x> -130. && localXZ.x<52. && localXZ.y> -55. && localXZ.y<46.){
            vec2 wall=mix(vec2(-133.,-58.),vec2(55.,49.),step(vec2(0.),reflected.xz));
            vec2 t=abs(wall-localXZ)/max(abs(reflected.xz),vec2(.0001));
            float depth=min(t.x,t.y);
            vec2 p=localXZ+reflected.xz*depth;
            float y=sWorld.y+reflected.y*depth;
            float u=t.x<t.y?p.y:p.x;
            float roof=22.+5.*cos(floor(u*.028)*2.617);
            vec2 windows=fract(vec2(u*.061,y*.066));
            vec3 facade=textureLod(map,(vec2(1.,1.)+.03125+windows*.9375)*.25,2.15).rgb;
            sky=mix(sky,facade*.87+vec3(.048,.068,.094),.88*(1.-smoothstep(roof-.3,roof+.35,y))*smoothstep(-2.,1.,y));
          }
          float fresnel=pow(1.-clamp(abs(dot(n,eye)),0.,1.),3.);
          if(id==16.){
            float line=step(.944,fract(uv0.y*11.))*.17;
            pigment*=vec3(.84,.966,1.);
            glow=sky*(.365+.52*fresnel)+line+vec3(.009,.051,.07);
          }
          else if(id==13.)glow=sky*(.12+.44*fresnel)+pigment*.13;
          else {
            float pane= (id==10.)?step(.26,fract(uv0.y*4.)):1.;
            glow=(sky*(.052+.29*fresnel+.091*smoothstep(.04,.44,eye.y))+pigment*.247)*pane;
          }
        }
        diffuseColor.rgb*=pigment;
      }`).replace('#include <opaque_fragment>',`outgoingLight=(outgoingLight+glow)*ao;
      #include <opaque_fragment>`)
  }
  const signs=surface(2048,2048), keys=new Map()
  // Four-pixel rows of a skyline allocator. Short shop signs can occupy
  // gaps beside the tall posters, clocks and the individual red letters.
  const skyline=new Uint16Array(512).fill(2)
  function reserve(w,h){
    const slots=Math.ceil((w+4)/4)
    let X=-1,Y=2048
    for(let i=0;i<=512-slots;i++){
      let level=2
      for(let j=0;j<slots&&level<Y;j++)level=Math.max(level,skyline[i+j])
      if(level<Y){X=i;Y=level}
    }
    if(X<0||Y+h+2>2048)return null
    skyline.fill(Y+h+4,X,X+slots)
    return [X*4+2,Y]
  }
  function metrics(text,ratio,style,size){
    const art=typeof style==='function'
    const h=art?size:Math.min(size,size>65?(ratio>5?77:92):size<32?20:37)
    return [Math.min(824,Math.ceil(h*ratio)),h]
  }
  const label=new T.MeshBasicMaterial({alphaTest:.47,map:new T.CanvasTexture(signs.canvas),vertexColors:true,side:T.DoubleSide})
  label.map.colorSpace=T.SRGBColorSpace;label.map.anisotropy=4
  // Size the letters for their physical sign, without sharing one material
  // per shop. Build the atlas once and retain the pixels on context restore.
  let missed=0
  function letter(text,bg,fg,ratio,style='bold',size=56){
    const key=[text,bg,fg,style].join('|')
    if(keys.has(key))return keys.get(key)
    let [w,h]=metrics(text,ratio,style,size)
    let slot=reserve(w,h)
    // Sign sizes vary with the mapped POIs. Keep a reduced label for an
    // unusually long shop name rather than dropping the whole frontage.
    if(!slot && typeof style!=='function'){
      h=Math.min(h,16)
      w=Math.min(168,Math.ceil(h*ratio))
      slot=reserve(w,h)
    }
    if(!slot){missed++;return null}
    const [x,y]=slot
    signs.fillStyle=bg;signs.fillRect(x-2,y-2,w+4,h+4)
    if(typeof style==='function')style(signs,x,y,w,h)
    else{
      signs.save();signs.fillStyle=fg;signs.font=style+' '+Math.round(h*.72)+'px sans-serif'
      signs.textAlign='center';signs.textBaseline='middle'
      signs.fillText(text,x+w*.5,y+h*.525,w*.93)
      signs.restore()
    }
    const rect=[x/2048,1-(y+h)/2048,(x+w)/2048,1-y/2048]
    keys.set(key,rect)
    return rect
  }
  const glass=new T.MeshPhongMaterial({color:0x7ababf,vertexColors:true,transparent:true,opacity:.31,side:T.DoubleSide,depthWrite:false,shininess:85,specular:0x92acba})
  glass.forceSinglePass=true
  return {ink,label,glass,letter,clock,contact:shade.contact,
    get signs(){return {drawn:keys.size,missed}},
    seal(objects){
    mask.value=shade.bake(objects)
    label.map.dispose()
    label.map=sample(signs);label.map.anisotropy=3
  }}
}

// Preserve the game cloud photograph and blend only the painted strip
// at the horizon into the same aerial haze as Stockholm's far geometry.
// Otherwise the much nearer Malmö backdrop overtops Gamla stan.
export function citySky(original){
  const mat=original.clone()
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float horizon=.085+.915*smoothstep(.524,.568,vMapUv.y);
      diffuseColor.rgb=mix(vec3(.462,.624,.768),diffuseColor.rgb,horizon);
    `)
  }
  return mat
}
