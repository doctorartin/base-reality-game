import * as T from 'three'
import {sample} from '../street.js'
import {atlas,M,random} from '../stockholm/surfaces.js'
import {stationMaps} from '../central/render-station.js'
import {shoreline,facadeLight} from './reflection.js'
import {pieces} from './paint-wall.js'
import {displays} from './showcase.js'
import {printRoom,printWidth,printHeight} from './lettering.js'
import marquees from './marquees.json' with {type:'json'}

export const A={...M, bond:17, pantile:18, copper:19, reflection:20,
  plaster:21, dressed:22, cobble:23, oxidized:24,
  lintel:25, oak:26, arch:27, retail:28, frame:29, sash:30, curtain:31, cast:32,
  street:33, jet:34, wind:51, sleeper:52, quay:53, screen:54, rotating:55, marble:56}
const {sin,cos,PI,floor,min,max}=Math
function canvas(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d',{willReadFrequently:true})
}

let facadeAtlas
export function secondAtlas(){
  if(facadeAtlas)return facadeAtlas
  const dst=canvas(1536,1536)
  const source=stationMaps()
  const rnd=random(19530723)
  for(let id=0;id<16;id++){
    const c=canvas(352,352),n=id+17
    function fill(color,x=0,y=0,w=352,h=352){
      c.fillStyle=color;c.fillRect(x,y,w,h)
    }
    function gradient(x,y,w,h,colors,horiz=false){
      const gr=c.createLinearGradient(x,y,x+(horiz?w:0),y+(horiz?0:h))
      colors.forEach((v,i)=>gr.addColorStop(i/(colors.length-1),v))
      fill(gr,x,y,w,h)
    }
    function speck(grain){
      const pixels=c.getImageData(0,0,352,352),bytes=pixels.data
      for(let j=0;j<bytes.length;j+=4){
        const k=(rnd()+rnd()-1)*grain
        bytes[j]+=k;bytes[j+1]+=k;bytes[j+2]+=k
      }
      c.putImageData(pixels,0,0)
    }
    function mottling(grain,scale=1){
      for(let j=0;j<2200;j++){
        const w=rnd()**3*37*scale+1,h=(.15+rnd()**2)*w
        fill(rnd()<.48?'#3e2d2109':'#fff7e90e',rnd()*390-28,rnd()*380-22,w,h)
      }
      speck(grain)
    }
    if(id<4){
      const tex=source[['brick','tile','copper','glass'][id]]
      if(tex)c.drawImage(tex.image,0,0,352,352)
      else fill(['#bb6f55','#bc8064','#76aa9d','#475c66'][id])
    }else if(n===A.plaster){
      fill('#f7f4ed')
      for(let j=0;j<85;j++){
        const x=rnd()*352,y=rnd()*352,w=8*rnd()+1
        gradient(x,y,w,42*rnd()+4,['#3d36260d','#c4bcb400'])
      }
      mottling(13,1.3)
    }else if(n===A.dressed||n===A.cobble||n===A.lintel){
      const cols=n===A.dressed?4:n===A.lintel?10:17
      const rows=n===A.dressed?8:n===A.lintel?24:19
      const w=352/cols,h=352/rows
      fill('#716b5f')
      for(let j=0;j<rows;j++)for(let i=-1;i<cols;i++){
        const x=w*(i+(j%2)*.5),y=h*j
        const base=(n===A.cobble?145:190)+rnd()*(n===A.cobble?54:51)
        fill('rgb('+base+','+(base-rnd()*8)+','+(base-rnd()*17)+')',x+.6,y+.8,w-1.3,h-1.35)
        fill('#fffaec89',x+1,y+1,w-2,1.2)
        fill('#25252138',x+1,y+h-1.9,w-1,1.34)
        fill('#342e291c',x+1,y+1,1,h-2)
      }
      mottling(n===A.cobble?52:31,.65)
    }else if(n===A.oxidized){
      fill('#b4b2a1')
      for(let i=0;i<24;i++){
        const x=rnd()*352
        gradient(x,0,2+rnd()*17,352,['#322b2522','#e1e2df18','#43362517'],true)
      }
      mottling(26,.7)
    }else if(n===A.oak){
      fill('#bd8d66')
      for(let i=0;i<260;i++)fill(rnd()<.5?'#281a1842':'#fbdaae1a',rnd()*352,rnd()*440-100,.3+rnd()*2,14+rnd()*280)
      for(let i=0;i<8;i++){
        fill('#463328',44*i,0,2,352)
        fill('#eeba7f',44*i+2,0,1.5,352)
      }
      speck(19)
    }else if(n===A.cast){
      gradient(0,0,352,352,['#acb8bb','#8e9694','#a8aba7','#b8bdbd'],true)
      for(let i=0;i<16;i++){
        const x=22*i
        fill('#ffffff3d',x+2,0,1,352)
        fill('#38363a56',x,0,2,352)
      }
      mottling(16,.45)
    }else{
      // Four distinct floors of rooms per tile. The reveal stays solid under
      // oblique viewing. The glass itself gets a separate reflected horizon.
      const cols=n===A.retail?2:4,rows=n===A.retail?1:n===A.curtain?4:3
      const w=352/cols,h=352/rows
      const warm=['#cb9566','#9c7854','#7b8d89','#bead8f','#5b686a']
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        c.save();c.translate(w*i,h*j)
        c.beginPath();c.rect(0,0,w,h);c.clip()
        const shop=n===A.retail, metal=n===A.curtain,arch=n===A.arch
        if(arch){
          fill('#281d1a',0,0,w,h)
          c.beginPath();c.moveTo(2,h);c.lineTo(2,w*.5)
          c.arc(w*.5,w*.5,w*.5-2,PI,2*PI)
          c.lineTo(w-2,h);c.closePath();c.clip()
        }
        const lit=rnd()<.23 || shop
        gradient(0,0,w,h,lit?['#736454','#4b4438','#1f2828']:['#23353b','#0e222a','#1c282b'])
        if(shop){
          for(let k=0;k<4;k++){
            const l=h*(.41+.13*k)
            for(let u=0;u<8;u++){
              const ht=h*(.038+rnd()*.071)
              fill(warm[floor(rnd()*5)],w*(.04+u*.121),l-ht,w*.102,ht)
            }
            fill('#c19d72',0,l,w,h*.008)
            fill('#231f1e',0,l+h*.008,w,h*.019)
          }
          for(let u=0;u<3;u++){
            const x=w*(.16+.34*u),y=h*.125
            fill('#ffe1ac',x-11,y,22,6)
            const a=c.createRadialGradient(x,y,0,x,y,45)
            a.addColorStop(0,'#ffecb78c');a.addColorStop(1,'#ffab5e00')
            fill(a,x-48,y-48,96,96)
          }
          fill('#20201b',0,h*.91,w,h*.1)
        }else if(metal){
          // Sixteen independent bays. Partial blinds, floor slabs,
          // warm light and silhouettes give the returning sky context.
          const index=i+4*j
          if(lit||index===13){
            gradient(0,0,w,h,['#44372c','#8f7457','#806453','#302d29'])
            fill('#f4d8a4',w*.146,9,w*.393,1.9)
            fill('#f8dfba9a',w*.52,6,w*.301,1.7)
            gradient(w*.71,12,w*.29,h-12,['#352e2878','#625540b3'],true)
          }
          if(index%3===0||index===5){
            const stop=(.296+.093*((index+3)%5))*h
            gradient(0,2,w,stop,['#ced2cbcb','#c2b9a3b1'])
            for(let k=3;k<stop;k+=4)fill('#473e346b',0,k,w,1.13)
            fill('#1d232555',0,stop,w,2)
          }else if(index%5!==1){
            const width=w*(.148+.078*(index%4))
            const x=index%2===1?w-width:0
            gradient(x,0,width,h,['#79776be8','#deded2c3','#8d8879df','#c4b397ce','#827f7ccc'],true)
          }
          if(index%2===1)fill('#19232391',11,h*.88,w-15,h*.12)
          if(index%4===2||index%5===1){
            fill('#393632e7',w*.189,h*.664,w*.593,5)
            fill('#22282bd1',w*.672,h*.688,4,h*.322)
            fill('#152629c8',w*.483,h*.519,w*.207,h*.138)
          }
          fill('#171e24b1',0,0,w,5)
          fill('#151f277a',0,5,w,2)
        }else{
          const blinds=rnd()<.33
          if(blinds){
            const q=rnd()*.62+.16
            for(let k=0;k<q*h;k+=3)fill('#d1c9b9ae',1,k,w-2,2)
          }else if(rnd()<.77){
            const side=w*(.14+rnd()*.26)
            for(const x of [0,w-side])gradient(x,0,side,h,
              ['#bbb7a8a2','#f8f6e2b4','#b1a99c98','#ece3ccb0','#beb6a36f'],true)
          }
          if(rnd()<.25)fill('#ffaa68a2',w*.44,h*.25,8,7)
        }
        gradient(0,0,w,h,metal?['#8db6ce64','#46668056','#27516e71']:['#728d9fc6','#40586283','#2038434a'])
        fill('#11131565',0,0,w,shop?7:4)
        fill('#11131557',0,0,3,h)
        fill('#edf4f76b',w-3,1,1.5,h)
        if(!metal&&!shop){
          const sash=n===A.sash?'#d8d1b9':'#302f2b'
          for(const x of [0,w*.5-1.7,w-3])fill(sash,x,0,3.3,h)
          for(const y of [0,h*.33,h-3])fill(sash,0,y,w,3.1)
          if(n===A.sash)fill('#e1d8ce',0,h*.66,w,1.6)
          if(arch){
            c.strokeStyle='#584738';c.lineWidth=3
            c.beginPath();c.arc(w*.5,w*.5,w*.5-3,PI,2*PI);c.stroke()
          }
        }else{
          fill('#242d2f',0,0,3,h)
          fill('#30383b',0,h-4,w,4)
        }
        c.restore()
      }
      speck(6)
    }
    dst.save()
    dst.translate(id%4*384,floor(id/4)*384)
    dst.beginPath();dst.rect(0,0,384,384);dst.clip()
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)dst.drawImage(c.canvas,16+352*i,16+352*j)
    dst.restore()
  }
  return facadeAtlas=sample(dst)
}

function marquee(c,x,y,w,h){
  c.save()
  c.translate(x+w/2,y+h-.082*h)
  c.font='900 '+Math.round(.657*h)+'px sans-serif'
  c.textAlign='center';c.textBaseline='bottom';c.lineJoin='round'
  const name='PALLADIUM'
  const unit=w/9.41
  for(let i=0;i<9;i++){
    const dx=(i-4)*unit,r=dx/w
    c.save()
    c.translate(dx,(r*r*1.339-.273)*h)
    c.rotate(.253*r)
    c.lineWidth=.039*h;c.strokeStyle='#ffdad2'
    c.strokeText(name[i],0,0,unit*.889)
    c.fillStyle='#bc222d'
    c.fillText(name[i],0,0,unit*.889)
    c.restore()
  }
  c.restore()
}
function planet(c,x,y,w,h){
  const fg='#ffd725',bg='#171818'
  c.save()
  c.translate(x+w/2,y+h/2);c.rotate(-.366)
  c.fillStyle=fg;c.beginPath();c.arc(0,0,h*.379,0,2*PI);c.fill()
  c.strokeStyle=bg;c.lineWidth=h*.144
  c.beginPath();c.ellipse(0,0,w*.382,h*.105,0,0,2*PI);c.stroke()
  c.strokeStyle=fg;c.lineWidth=h*.057;c.stroke()
  c.restore()
}

// White separately mounted letters follow the station's two masonry arcs.
// Keep the backing transparent so the coursing is visible between letters.
function stationLetters(g,x,y,w,h){
  const narrow=w/h<3.52
  const txt=narrow?'CENTRAL STATION':'CENTRALSTATION'
  const step=narrow?.115:.078
  const radius=(w*.5-.037*w)/Math.sin(step*(txt.length-1)*.5)
  const span=radius*(1-Math.cos(step*(txt.length-1)*.5))
  const size=Math.min(h-span,step*radius*1.14)
  g.save()
  g.translate(x+w/2,y+(h-span)/2)
  g.font='800 '+Math.ceil(size)+'px sans-serif'
  g.textAlign='center';g.textBaseline='middle'
  for(let i=0;i<txt.length;i++){
    const t=(i-(txt.length-1)*.5)*step
    g.save()
    g.translate(radius*Math.sin(t),radius*(1-Math.cos(t)))
    g.rotate(t)
    g.lineWidth=size*.14;g.strokeStyle='#382522';g.strokeText(txt[i],0,1.3,step*radius*.948)
    g.fillStyle='#fffbec';g.fillText(txt[i],0,.25,step*radius*.948)
    g.restore()
  }
  g.restore()
}
// Thin sports netting shares the alpha-tested letter sheet. A single
// diamond panel repeats along the fence, with the posts built in 3D.
// A mip that loses the threads shows the grass behind, never an opaque wall.
function wire(c,x,y,W,H){
  c.clearRect(x-2,y-2,W+4,H+4)
  c.beginPath();c.rect(x,y,W,H);c.clip()
  c.strokeStyle='#4b5953';c.lineWidth=1.42
  c.beginPath()
  for(let i=-22;i<45;i++){
    const u=x+i*W/22
    c.moveTo(u,y);c.lineTo(u+W,y+H)
    c.moveTo(u,y);c.lineTo(u-W,y+H)
  }
  c.stroke()
}
const symbols={...pieces,'@marquee':marquee,'@planet':planet,'@station':stationLetters,'@wire':wire}
function signs(local){
  const w=local?768:printWidth,h=local?256:printHeight
  const c=canvas(w,h)
  const map=new T.CanvasTexture(c.canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=3
  const label=new T.MeshBasicMaterial({map,vertexColors:true,
    side:T.DoubleSide,alphaTest:.49})
  let dirty=false
  const room=printRoom(({args:[text,bg,fg,ratio,style],W,H,width},x,y)=>{
    c.save()
    c.fillStyle=bg;c.fillRect(x-2,y-2,W+4,H+4)
    const sketch=typeof style==='function'?style:symbols[style]
    if(sketch)sketch(c,x,y,W,H)
    else{
      c.textBaseline='middle';c.textAlign='center'
      c.font=style+' '+Math.round(H*.76)+'px sans-serif';c.fillStyle=fg
      c.translate(x+W*.5,y+H*.54);c.scale(W/width,1)
      c.fillText(text,0,0,width*.929)
    }
    c.restore()
    dirty=true
  },w,h)
  const lock=room.lock
  room.lock=()=>lock(local?[]:marquees)
  room.seal=()=>{
    if(!dirty)return
    map.needsUpdate=true
    dirty=false
  }
  room.label=label
  return room
}


function contacts(data){
  // The footprint bake is independent of the camera and its draw distance.
  // Reserve middle greys for tree crowns and keep the streets sunlit.
  const c=canvas(2048,2048)
  c.fillStyle='#fff';c.fillRect(0,0,2048,2048)
  c.translate(1120,700);c.scale(.593,.593);c.lineJoin='round'
  for(const q of data.houses){
    if(q.base>2||q.old)continue
    c.beginPath()
    for(const ring of q.poly){
      c.moveTo(...ring[0])
      for(let i=1;i<ring.length;i++)c.lineTo(...ring[i])
      c.closePath()
    }
    for(const [width,col] of [[11,'#21191418'],[5.4,'#1c1a143a'],[2.2,'#14192077']]){
      c.lineWidth=width;c.strokeStyle=col;c.stroke()
    }
    c.fillStyle='#636363';c.fill('evenodd')
  }
  for(const p of data.props)if(p.kind==='tree'){
    c.fillStyle='#12203149';c.beginPath();c.arc(p.x,p.z,2.1,0,PI*2);c.fill()
  }
  // Reserve zero for open water. The same compact field can then
  // cut the tree contact decals at a bank, without another texture.
  // Bridge and pier surfaces remain in the receiving area.
  c.fillStyle='#000'
  for(const p of data.ground.closed){
    c.beginPath()
    for(const ring of p){
      c.moveTo(...ring[0])
      for(let j=1;j<ring.length;j++)c.lineTo(...ring[j])
      c.closePath()
    }
    c.fill('evenodd')
  }
  const bytes=c.getImageData(0,0,2048,2048).data
  const pixels=new Uint8Array(2048*2048)
  for(let i=0;i<pixels.length;i++)pixels[i]=bytes[4*i]
  const map=new T.DataTexture(pixels,2048,2048,T.RedFormat)
  map.minFilter=T.LinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true
  return map
}

export function paint(skyMap,data,local=null){
  const bank={value:null}
  const secondary=secondAtlas(),ao=local?.light||contacts(data),letters=signs(local),clock={value:0}
  const street=local?.atlases?(local.atlases.display??=displays()):displays()
  const ink=new T.MeshLambertMaterial({vertexColors:true,map:atlas(),side:T.DoubleSide})
  ink.onBeforeCompile=shader=>{
    shader.uniforms.mmBank=bank
    shader.uniforms.mmTime=clock
    shader.uniforms.mmBake={value:local?new T.Vector3(1/local.size,.5-local.x/local.size,.5-local.z/local.size):new T.Vector3(.593/2048,1120/2048,700/2048)}
    shader.uniforms.mmFace={value:street}
    shader.uniforms.mmSky={value:skyMap};shader.uniforms.mmDetail={value:secondary};shader.uniforms.mmAO={value:ao}
    shader.vertexShader='attribute float tileId; varying float mmCell; varying vec3 mmWorld; varying vec2 mmLocal;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      mmCell=tileId; mmLocal=position.xz;
      mmWorld=(modelMatrix*vec4(position,1.)).xyz;`)
    shader.fragmentShader='uniform sampler2D mmSky,mmAO,mmDetail,mmFace,mmBank; uniform float mmTime; uniform vec3 mmBake; varying float mmCell; varying vec3 mmWorld; varying vec2 mmLocal;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',`
      float cell=floor(mmCell+.5);
      vec2 uv0=vMapUv;
      vec2 dx=dFdx(uv0),dy=dFdy(uv0);
      vec3 sheen=vec3(0.);
      float shaded=1.;
      vec2 wearUV=mmLocal*vec2(.0331,.0383)+vec2(.004,.045)*mmWorld.y;
      vec2 ax=dFdx(wearUV)*.21875,ay=dFdy(wearUV)*.21875;
      if(mmWorld.y<2.8 && mmWorld.y>-.6){
        float falloff=smoothstep(.03,2.8,mmWorld.y);
        float mask=texture2D(mmAO,mmLocal*mmBake.x+mmBake.yz).r;
        shaded=mix(max(.38,mask),1.,falloff);
      }
      if(cell==3.){
        // Fine blades and wide patches of wear at independent scales.
        // Keep the Stockholm surface atlas unmodified.
        vec2 turf=mat2(.517,.217,-.227,.554)*mmLocal;
        float coarse=textureGrad(mmFace,vec2(.265625,.015625)+fract(wearUV)*.21875,ax,ay).r;
        vec2 fibre=textureGrad(mmFace,vec2(.265625,.015625)+fract(turf)*.21875,dFdx(turf)*.21875,dFdy(turf)*.21875).gb;
        float grass=smoothstep(.096,.817,coarse);
        vec3 pigment=mix(vec3(.109,.174,.061),vec3(.243,.318,.106),grass);
        pigment*=.823+.918*fibre.x;
        pigment+=vec3(.073,.042,.022)*(fibre.y-.329);
        diffuseColor.rgb*=pigment;
      }else if(cell==54.){
        // Folded orange-red sheet at the museum. Resolve the small bores
        // locally, blend to the average pigment before they start to crawl.
        vec2 mesh=uv0*20.8;
        mesh.x+=.5*mod(floor(mesh.y),2.);
        float hole=length(fract(mesh)-.5);
        float aperture=max(length(dx),length(dy))*20.8;
        float falloff=smoothstep(.072,.61,aperture);
        float edge=min(.246,max(.019,.54*aperture));
        float closed=smoothstep(.287-edge,.287+edge,hole);
        diffuseColor.rgb*=mix(.109+.891*closed,.771,falloff);
        vec3 rim=diffuseColor.r>diffuseColor.b*1.7?vec3(.158,.033,.011):vec3(.056,.067,.078);
        sheen=rim*(1.-falloff)*closed*(1.-smoothstep(.283,.371,hole));
      }else if(cell==55.){
        // Three axes on the square, each spinning around its own centreline.
        float angle=uv0.y*1.83+uv0.x*2.+mmTime*.278;
        float soft=min(.242,max(.013,abs(dx.y)+abs(dy.y)+abs(dx.x)+abs(dy.x)));
        float band=smoothstep(.25-soft,.25+soft,abs(fract(angle)-.5));
        diffuseColor.rgb*=mix(vec3(.015,.033,.077),vec3(.936,.93,.893),band);
      }else if(cell==56.){
        // Honed grey marble slabs on Stadshuset. Use the existing grain
        // samples to interrupt the veins and bevel joints at street scale.
        vec2 st=uv0*vec2(.914,.769);
        vec2 grit=textureGrad(mmFace,vec2(.515625,.015625)+fract(st)*.21875,dx*.186,dy*.186).rg;
        vec2 tone=textureGrad(mmFace,vec2(.265625,.015625)+fract(uv0*.568)*.21875,dx*.124,dy*.124).rg;
        vec2 slab=uv0*vec2(2.36,3.54);
        float seed=fract(dot(floor(slab),vec2(.627,.397)));
        vec2 d=(.5-abs(fract(slab)-.5))*vec2(1.48,.986);
        float joint=min(d.x,d.y);
        float focus=1.-smoothstep(.007,.026,max(length(dx),length(dy)));
        float vein=abs(fract(.911*slab.x+.329*slab.y+seed+.392*tone.y+.125*grit.y)-.5);
        float stone=(.741+.165*seed+.182*tone.x+.241*grit.x)*mix(.861,1.,smoothstep(.012,.065,vein));
        stone*=mix(.53,1.,smoothstep(.002,.012,joint));
        diffuseColor.rgb*=mix(.96,stone,focus);
      }else if(cell==53.){
        // Rough granite quay courses. Each row has a different block length
        // and joint offset, with chiselled margins and a stained tide line.
        vec2 st=uv0*vec2(.493,.454);
        vec2 grit=textureGrad(mmFace,vec2(.515625,.015625)+fract(st)*.21875,dx*.102,dy*.102).rg;
        vec2 tone=textureGrad(mmFace,vec2(.265625,.015625)+fract(uv0*.137)*.21875,dx*.03,dy*.03).rg;
        vec2 p=uv0+.036*(grit-.42)+.074*(tone-.42);
        float y=p.y*2.56;
        float offset=fract(floor(y)*.4141+.12);
        vec2 ash=vec2(p.x/(.624+offset*.375)+offset,y);
        vec2 seed=fract(floor(ash)*vec2(.737,.276)+vec2(.41,.21));
        vec2 face=fract(ash);
        vec2 bevel=(.5-abs(face-.5))*vec2(.723,.382);
        float joint=min(bevel.x,bevel.y)-.022*max(0.,1.-length(bevel)/.055);
        float focus=1.-smoothstep(.017,.087,max(length(dx),length(dy)));
        float light=mix(.89,1.24,fract(seed.x+.832*seed.y));
        vec3 granite=mix(vec3(.146,.136,.128),vec3(.236,.192,.163),seed.x)*light;
        granite*=.73+.624*grit.y;
        vec3 chisel=granite*(face.y>.5?1.31:.591);
        granite=mix(chisel,granite,smoothstep(.011,.026,joint));
        granite=mix(vec3(.31,.296,.26),granite,smoothstep(.002,.012,joint));
        granite=mix(vec3(.188,.163,.147),granite,focus);
        granite*=.61+.717*tone.x+.243*grit.x;
        float tide=smoothstep(.34,.941,p.y+.131*grit.x+.39*tone.x);
        diffuseColor.rgb*=granite*mix(vec3(.34,.438,.404),vec3(1.),tide);
        sheen=vec3(.015,.021,.022)*(1.-tide);
      }else if(cell==52.){
        // A 62 cm sleeper pitch on the same line as the mapped rails.
        // Resolve clips at ground level without a draw or a box per tie.
        float d=abs(fract(uv0.x+.5)-.5);
        float fit=1.-smoothstep(.15,.83,max(abs(dx.x),abs(dy.x)));
        float rail=abs(abs(uv0.y)-.718);
        float k=1.-smoothstep(.186,.247,d);
        vec2 st=mmLocal*.36;
        float grit=textureGrad(mmFace,vec2(.515625,.015625)+fract(st)*.21875,dFdx(st)*.21875,dFdy(st)*.21875).r;
        vec3 ballast=vec3(.154,.127,.106)*(.37+.96*grit*grit);
        vec3 tie=vec3(.235,.208,.184)*mix(.786,1.08,grit);
        tie*=.42+.58*smoothstep(.03,.207,rail);
        vec3 bed=mix(ballast,tie,k);
        if(rail<.136&&d<.105)bed=mix(vec3(.067,.041,.018),vec3(.23,.193,.173),step(.087,rail));
        diffuseColor.rgb*=mix(vec3(.141,.122,.11),bed,fit);
      }else if(cell==51.){
        // The small flaps are resolved only close to the Wind Wall. The
        // average tends to a uniform panel at distance to avoid aliasing.
        vec2 flap=floor(uv0);
        vec2 blade=fract(uv0);
        float close=1.-smoothstep(.41,1.3,max(length(dx),length(dy)));
        float a=sin(dot(flap,vec2(.284,.24))+mmTime*2.36);
        float b=sin(dot(flap,vec2(.086,-.48))-mmTime*3.13);
        float curl=.5+.3*a+.2*b;
        float crack=step(blade.y,.088+.219*curl)+step(blade.x,.047);
        float drop=mix(1.,.181,min(1.,crack));
        diffuseColor.rgb*=mix(.852,drop*(.52+.58*curl),close);
        sheen=vec3(close*drop*pow(curl,8.)*.284);
      }else if(cell>=35.){
        // A shallow display case. The stock and back wall sit behind the
        // opening as the player walks past. Keep the glass on the jamb.
        vec3 ray=normalize(mmWorld-cameraPosition);
        vec3 n=normalize(vNormal*mat3(viewMatrix));
        vec3 tangent=vec3(n.z,0.,-n.x);
        vec2 shift=vec2(dot(tangent,ray),ray.y)*vec2(.137,.112);
        vec2 tile=vec2(mod(cell-35.,4.),3.-floor((cell-35.)*.25));
        vec2 uv=clamp(uv0*.7+.15+shift,.006,.994);
        vec3 display=textureGrad(mmFace,tile*.25+.015625+uv*.21875,dx*.1531,dy*.1531).rgb;
        vec3 refl=reflect(ray,n);
        float glancing=pow(1.-clamp(abs(dot(ray,n)),0.,1.),3.);
        vec2 room=vec2(dot(mmWorld,tangent)*.058+dot(refl,tangent)*.42,clamp(.24+.78*refl.y,.03,.982));
        vec3 street=textureLod(mmFace,vec2(.015625)+fract(room)*.21875,1.1).rgb;
        float glassAmount=.13+.63*glancing;
        diffuseColor.rgb*=display*(.58-.38*glancing);
        sheen=display*(.59-.31*glancing)+street*glassAmount+vec3(.003,.007,.012);
      }else if(cell==33.){
        diffuseColor.rgb*=textureGrad(mmFace,vec2(.765625,.015625)+uv0*.21875,dx*.21875,dy*.21875).rgb;
      }else if(cell==34.){
        // Narrow fountain ribbons carry their own flow coordinate. No
        // per-fountain update, render target, particles or extra draw.
        float t=uv0.y-mmTime*1.1;
        float foam=.52+.32*sin(t*39.)+.16*sin(t*103.);
        diffuseColor.rgb*=.72+.24*foam;
        sheen=vec3(.27,.29,.31)*foam;
      }else if(cell>=0.){
        bool wet=cell==13.;
        bool nearSheet=cell>16.;
        float id=nearSheet?cell-17.:cell==16.?12.:cell;
        if(wet) uv0+=vec2(.031*sin(uv0.y*12.+mmTime*1.17),.018*cos(uv0.x*18.-mmTime*.95));
        vec2 tile=vec2(mod(id,4.),3.-floor(id*.25));
        float padding=nearSheet?.041666667:.03125;
        float rate=.25-.5*padding;
        vec2 u=(tile+padding)*.25+fract(uv0)*rate;
        vec3 pigment=nearSheet?textureGrad(mmDetail,u,dx*rate,dy*rate).rgb:textureGrad(map,u,dx*rate,dy*rate).rgb;
        if(cell==10.||cell==11.||cell==12.||wet||cell==16.||cell==20.||cell>=27.&&cell<=31.){
          vec3 ray=normalize(mmWorld-cameraPosition);
          vec3 n=normalize(vNormal*mat3(viewMatrix));
          // At the west coast a single texel can cover hundreds of
          // metres. Avoid sampling adjacent atlas colours at this angle.
          // Keep the sheltered city canals independent of the sea swell.
          bool strait=wet && (mmLocal.x < -1655. || mmWorld.y < -4.7);
          float seaDist=strait?length(mmWorld.xz-cameraPosition.xz):0.;
          if(strait){
            vec2 windUV=mat2(.041,.009,-.0085,.023)*mmLocal.xy+vec2(.007,-.009)*mmTime;
            float level=clamp(log2(max(seaDist,1.))-2.3,.24,3.8);
            float rough=textureLod(map,(tile+padding)*.25+fract(windUV)*rate,level).g-.071;
            vec2 waveUV=mat2(.0067,-.034,.0092,.0079)*mmLocal.xy+vec2(.004,.006)*mmTime;
            waveUV.x+=rough*.32;
            float swell=textureLod(map,(tile+padding)*.25+fract(waveUV)*rate,level).r-.028;
            float chop=(pigment.g-.082)*(1.-smoothstep(13.,47.,seaDist));
            n=normalize(n+vec3(.24*chop+rough,0.,swell-.34*chop)*.839);
            pigment=vec3(.024,.088,.131)*(.81+.91*swell+1.28*chop+rough);
          }else if(wet)n=normalize(n+vec3(pigment.r-.065,0.,pigment.g-.083)*.62);
          vec3 refl=reflect(ray,n);
          vec2 sunuv=vec2(atan(refl.z,-refl.x)/6.2831853,.5+asin(clamp(refl.y,-1.,1.))/3.14159265);
          vec3 bright=textureLod(mmSky,sunuv,.5).rgb;
          float grazing=pow(1.-clamp(abs(dot(ray,n)),0.,1.),3.);
          if(strait)sheen=bright*vec3(.241,.337,.385)*(.23+.62*grazing)+pigment*.29;
          else if(wet){
            ${shoreline}
            sheen=bright*(.08+.5*grazing)+pigment*.22;
          }
          else if(cell==16.)sheen=bright*(.38+.45*grazing)+vec3(.006,.038,.06);
          else{
            float frame=cell==28.?1.:.67;
            if(cell>=27.&&vViewPosition.z<66.){
              vec3 tangent=vec3(n.z,0.,-n.x);
              vec2 room=vec2(dot(mmWorld,tangent)*.047+dot(refl,tangent)*.38,clamp(.24+.66*refl.y,.02,.99));
              vec3 street=textureLod(mmFace,vec2(.015625)+fract(room)*.21875,1.6).rgb;
              vec3 sky=bright;
              bright=mix(street,bright,smoothstep(.15,.83,refl.y));
              ${facadeLight}
            }
            if(cell==31.){
              // Fresnel fades the view into the room at glancing angles.
              pigment*=.943-.51*grazing;
              sheen=bright*vec3(.158,.187,.212)*(.864+2.55*grazing)+pigment*.146;
            }else sheen=bright*(.148+.271*grazing)*frame+pigment*(cell==28.?.47:.19);
          }
        }
        if(vViewPosition.z<89.&& !wet && ((cell<8.)||(cell>16. && cell<27.))){
          // Larger stains break the repeat of the fine stone or brick.
          // Reuse the same atlas and the actual metric street coordinates.
          float fade=1.-smoothstep(44.,89.,vViewPosition.z);
          float ground=mmWorld.y<.063?1.:0.;
          float haze=textureGrad(mmFace,vec2(.265625,.015625)+fract(wearUV)*.21875,ax,ay).r;
          pigment*=1.+(haze-.45)*fade*(.49+ground*.23);
          if(ground>.5){
            float grit=textureGrad(mmFace,vec2(.515625,.015625)+fract(wearUV*4.68)*.21875,ax*4.68,ay*4.68).r;
            pigment*=1.+(grit-.439)*.43*fade;
          }
        }
        diffuseColor.rgb*=pigment;
      }`).replace('#include <opaque_fragment>',`
      outgoingLight=(outgoingLight+sheen)*shaded;
      #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', `
      #ifdef USE_FOG
        float depth=vFogDepth*mix(1.,.232,smoothstep(29.,136.,mmWorld.y));
        if(floor(mmCell+.5)==13. && (mmLocal.x < -1655. || mmWorld.y < -4.7)){
          // Preserve a blue horizon behind the true-angle bridge at sea.
          // Only the open strait has this longer sightline.
          depth=246.*(1.-exp(-depth/198.));
        }
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,1.-exp(-fogDensity*fogDensity*depth*depth));
      #endif`)
  }
  const glass=new T.MeshPhongMaterial({color:0x8dbebe,vertexColors:true,transparent:true,
      opacity:.31,side:T.DoubleSide,depthWrite:false,shininess:85,specular:0xa8c6e4})
  glass.forceSinglePass=true
  glass.onBeforeCompile=shader=>{
    shader.uniforms.mmSky={value:skyMap}
    shader.fragmentShader='uniform sampler2D mmSky;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 nDir=normalize(vNormal);
      vec3 vDir=normalize(-vViewPosition);
      vec3 rr=reflect(vDir,nDir)*mat3(viewMatrix);
      vec2 domeUV=vec2(atan(rr.z,-rr.x)/6.2831853,.5+asin(clamp(rr.y,-1.,1.))/3.14159265);
      vec3 beam=textureLod(mmSky,domeUV,1.2).rgb;
      float edge=pow(1.-abs(dot(vDir,nDir)),3.);
      outgoingLight=outgoingLight*.22+vec3(.012,.036,.042)+beam*(.49+.42*edge);
      diffuseColor.a=.36+.51*edge;
      #include <opaque_fragment>`)
  }
  return {city:'Malmö',ink,glass,ao,bank,label:letters.label,letter:letters.letter,letters,clock,seal:letters.seal}
}
