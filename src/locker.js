import * as T from 'three'
import {actor,pose} from './people.js'

const palette={mint:0x50e2bb,amber:0xffae41,blue:0x57aeff,rose:0xef7286}
const find=id=>document.getElementById(id)

// The traveller's daypack shares a single vertex-coloured draw with the
// jacket. Leave brass, seams and webbing alone. Always tint from source.
export function packTint(p){
 const mesh=p.trunk.children.find(o=>o.isMesh)
 const {position:v,color:c}=mesh.geometry.attributes
 const fabric=[]
 for(let i=0;i<v.count;i++){
  if(v.getZ(i)>-.139||v.getY(i)<.012||v.getY(i)>.421)continue
  const r=c.getX(i),g=c.getY(i),b=c.getZ(i)
  if(b<.043||b>.12||r>=g||g>=b)continue
  fabric.push([i,Math.min(.94,Math.max(.3,b*8.6))])
 }
 return name=>{
  const color=new T.Color(palette[name]||palette.mint)
  for(const [i,t] of fabric)c.setXYZ(i,t*color.r,t*color.g,t*color.b)
  c.needsUpdate=true
  return fabric.length
 }
}
function portrait(){
 const scene=new T.Scene(),hero=actor(scene,0,0,0,.26),tint=packTint(hero)
 const camera=new T.OrthographicCamera(-.73,.73,.92,-.92,.1,10)
 camera.position.set(.56,1.56,-3.3);camera.lookAt(0,1.02,0)
 const key=new T.DirectionalLight(0xffefd4,2.4),edge=new T.DirectionalLight(0x9de8ff,3.2)
 key.position.set(-2,3,-4);edge.position.set(1,2,2)
 scene.add(key,edge,new T.HemisphereLight(0xe4f6ff,0xd1cdc9,1.75))
 const canvas=find('portrait'),renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true})
 let angle=.26,drag
 function draw(){hero.angle=angle;pose(hero);renderer.render(scene,camera)}
 canvas.onpointerdown=e=>{drag=e.clientX;canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{if(drag!=null){angle-=(e.clientX-drag)*.025;drag=e.clientX;draw()}}
 canvas.onlostpointercapture=()=>drag=null
 canvas.addEventListener('webglcontextrestored',draw)
 return name=>{tint(name);angle=.26;draw()}
}
export function locker(player){
 const apply=packTint(player),buttons=[],field=find('badgeColor')
 let render
 function select(name,show){
  field.value=name
  for(const b of buttons)b.setAttribute('aria-pressed',String(b.value===name))
  if(show){
    try{render??=portrait();render(name)}
    catch{find('portrait').hidden=true}
  }
 }
 for(const [name,color] of Object.entries(palette)){
  const b=document.createElement('button')
  b.type='button';b.title=name;b.value=name;b.setAttribute('aria-label',name+' backpack')
  b.style.setProperty('--swatch','#'+color.toString(16).padStart(6,'0'))
  b.onclick=()=>select(name,true)
  buttons.push(b);find('packColors').append(b)
 }
 return (profile,show)=>{
   if(profile)apply(profile.color)
   select(profile?.color||'mint',show)
 }
}
