// Original car bodies in the game’s existing local convention: +X is forward.
// Draw meshes are decorative. The caller still owns steering, proxy and seat.
import * as T from 'three'

const pi = Math.PI
const tyreGeometry = new T.CylinderGeometry(1,1,1,20).rotateX(pi/2)
const metal = 0xa2adb0, graphite = 0x252b30, rubber = 0x181b1e, black = 0x12171d
const paintCache = new Map()
const glass = new T.MeshPhongMaterial({color:0x172b3a,specular:0x788e9d,shininess:30})
glass.userData.vehicleGlass=true
function enamel(color) {
  if (!paintCache.has(color))
    paintCache.set(color,new T.MeshPhongMaterial({color,specular:0x666d74,shininess:26}))
  return paintCache.get(color)
}

// x, sill, shoulder height, shoulder width, bonnet corner taper
const hatchBody = [
  [-2.16,.30,.67,.73,.78],[-2.08,.24,.89,.81,.81],[-1.85,.20,.95,.85,.86],
  [-1.52,.18,.96,.885,.90],[-.65,.18,.945,.88,.92],[.42,.18,.91,.86,.93],
  [1.01,.18,.876,.87,.94],[1.56,.19,.80,.874,.91],[1.97,.23,.69,.829,.85],[2.16,.29,.57,.75,.80]
]
const evBody = [
  [-2.17,.29,.68,.74,.72],[-2.08,.22,.85,.83,.80],[-1.76,.18,.98,.89,.86],
  [-1.26,.17,.989,.902,.92],[-.47,.16,.946,.888,.94],[.55,.16,.902,.896,.94],
  [1.21,.17,.87,.913,.93],[1.66,.19,.79,.904,.90],[2.01,.23,.663,.837,.83],[2.17,.30,.54,.734,.80]
]
const hatchGlass = [
  [-1.87,.853,.956,.758,.90],[-1.62,.874,1.255,.779,.78],[-1.40,.879,1.424,.79,.76],
  [-1.17,.87,1.493,.789,.77],[-.41,.84,1.489,.78,.79],[.14,.825,1.437,.765,.78],
  [.55,.804,1.271,.754,.84],[1.15,.774,.895,.766,.96]
]
const evGlass = [
  [-1.96,.882,.966,.743,.86],[-1.60,.899,1.115,.765,.81],[-1.12,.864,1.329,.784,.765],
  [-.60,.841,1.448,.783,.750],[.03,.821,1.458,.773,.752],[.47,.800,1.351,.765,.804],
  [1.11,.762,.888,.773,.94]
]
const hatchRoof = [[-1.42,1.394,1.437,.608,.89],[-1.17,1.445,1.512,.633,.915],
  [-.44,1.445,1.511,.632,.920],[.14,1.406,1.461,.608,.90]]
const evRoof = [[-1.07,1.295,1.357,.588,.88],[-.60,1.407,1.464,.604,.92],
  [.02,1.420,1.475,.602,.925],[.46,1.325,1.389,.590,.89]]
const axles = [-1.39,1.412]
const tyreR = .328, archR = .386

function sample(profiles,x) {
  const i = profiles.findIndex(p=>p[0]>=x)
  if (i<=0) return profiles[i<0?profiles.length-1:0].slice(1)
  const a=profiles[i-1], b=profiles[i], t=(x-a[0])/(b[0]-a[0])
  return a.slice(1).map((v,j)=>v+(b[j+1]-v)*t)
}
function loft(kit,a,m,profiles,arches=false) {
  const stations = [...new Set(profiles.map(p=>p[0]).concat(arches?
    axles.flatMap(c=>Array.from({length:11},(_,i)=>c+archR*Math.cos(pi*i/10))):[]))].sort((a,b)=>a-b)
  const points=[], indices=[]
  const n=10
  stations.forEach((x,i)=>{
    const [ground,top,w,q]=sample(profiles,x)
    let base=ground
    if(arches)for(const c of axles){
      const f=1-((x-c)/archR)**2
      if(f>1e-8)base=Math.max(base,tyreR+archR*Math.sqrt(f))
    }
    base=Math.min(base,top-.014)
    const h=top-base, mid=base+Math.min(.058,h*.27)
    const cheek=top-Math.min(.133,h*.38), edge=top-Math.min(.041,h*.16)
    for(const [y,z] of [[base,-.85],[mid,-.981],[cheek,-1],[edge,-q-.040],[top,-q],
      [top,q],[edge,q+.04],[cheek,1],[mid,.981],[base,.85]])
      points.push(x,y,w*z)
    if(i>0)for(let k=0;k<n;k++){
      const p=i*n+k,r=i*n+(k+1)%n
      indices.push(p-n,r-n,p,r-n,r,p)
    }
  })
  const end=(stations.length-1)*n
  for(let i=1;i<n-1;i++)indices.push(0,i+1,i,end,end+i,end+i+1)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  kit.mesh(a,geo,m,0,0,0)
}

export function streetCarLook(a,kit,colour,kind) {
  const {box,mesh}=kit
  const ev=kind==='ev'
  const body=ev?evBody:hatchBody
  loft(kit,a,enamel(colour),body,true)
  loft(kit,a,glass,ev?evGlass:hatchGlass)
  loft(kit,a,enamel(colour),ev?evRoof:hatchRoof)
  const lamp=ev?0xd9f4f4:0xf2eee3, tail=ev?0xb51230:0x8e2228
  for(const s of [-1,1]){
    const pillar=box(a,black,ev?-.25:-.29,1.127,s*.670,.055,.52,.021)
    pillar.rotation.x=s*.29
    box(a,graphite,.055,.277,s*.863,2.01,.05,.024)
    box(a,graphite,.83,ev?.882:.925,s*.876,.224,.072,.135)
    box(a,colour,.85,ev?.928:.971,s*.943,.23,.079,.153)
    box(a,metal,.87,ev?.924:.97,s*.997,.160,.057,.007)
    for (const x of [-.983,.155]){
      box(a,graphite,x,.817,s*.888,.153,.045,.022)
      box(a,ev?colour:metal,x,.823,s*.9,.115,.024,.021)
    }
    for (const x of axles) {
      mesh(a,tyreGeometry,rubber,x,tyreR,s*.780,tyreR,tyreR,.231)
      mesh(a,tyreGeometry,graphite,x,tyreR,s*.9,.243,.243,.026)
      mesh(a,tyreGeometry,ev?graphite:metal,x,tyreR,s*.917,ev?.185:.167,ev?.185:.167,.014)
      if (ev) for(let j=0;j<5;j++){
        const angle=j*pi*2/5
        box(a,metal,x+Math.cos(angle)*.116,tyreR+Math.sin(angle)*.116,s*.93,.22,.041,.016).rotation.z=angle
      }
      mesh(a,tyreGeometry,ev?metal:graphite,x,tyreR,s*.94,.077,.077,.02)
    }
    const lensY=ev?.612:.603, width=ev?.43:.345
    const lensX=ev?2.105:2.124
    box(a,black,lensX,lensY,s*.535,.095,ev?.12:.177,width)
    box(a,lamp,lensX+.049,lensY+.016,s*.541,.014,ev?.035:.105,width-.058)
    if(!ev)box(a,0xc17e44,lensX+.05,lensY-.046,s*.659,.014,.028,.052)
    box(a,black,-2.119,ev?.743:.736,s*.544,.081,ev?.096:.178,.435)
    box(a,tail,-2.169,ev?.754:.752,s*.548,.029,ev?.036:.096,.399)
    if(!ev)box(a,0xd4cdc6,-2.166,.682,s*.526,.024,.029,.21)
  }
  box(a,black,2.174,.371,0,.026,.153,ev?1.102:.97)
  box(a,graphite,2.189,.321,0,.015,.037,ev?1.2:1.04)
  if(ev)box(a,tail,-2.187,.754,0,.028,.026,.811)
  else box(a,black,2.164,.544,0,.038,.12,.721)
  box(a,ev?0xe2e1d8:0xe9e9dc,2.192,.43,0,.024,.100,.348)
  box(a,0xe9e9dc,-2.192,.553,0,.024,.112,.348)
}
