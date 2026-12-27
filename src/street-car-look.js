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
const cityGlass=[[-1.95,.832,.924,.758,.91],[-1.82,.85,1.312,.747,.86],
  [-1.492,.843,1.465,.762,.82],[-.317,.821,1.498,.761,.83],
  [.238,.837,1.409,.765,.8],[.816,.8,1.02,.755,.91],[1.046,.776,.877,.755,.97]]
const cityRoof=[[-1.827,1.316,1.375,.598,.89],[-1.473,1.415,1.511,.632,.91],
  [-.334,1.437,1.54,.634,.91],[.264,1.367,1.454,.598,.93]]
// Police and civilian variants share the same high-roof estate body.
const estateGlass=[[-2.08,.825,.91,.76,.9],[-1.95,.85,1.325,.78,.85],
  [-1.76,.86,1.491,.786,.81],[-.7,.85,1.507,.79,.78],[-.02,.826,1.487,.777,.8],
  [.31,.828,1.418,.762,.82],[1.18,.79,.892,.772,.95]]
const estateRoof=[[-1.975,1.394,1.44,.655,.96],[-1.767,1.453,1.528,.663,.93],
  [-.73,1.46,1.548,.668,.93],[.04,1.424,1.511,.639,.92],[.347,1.375,1.444,.606,.91]]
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


// Visible at roll-over. Recess the floor above the tyre contact patches.
// All of this is folded into the existing opaque trim draw at load time.
export function undercarriage(group,box,petrol){
  const rail=0x5c6366,steel=0x9ca5a5,pan=0x252a30
  box(group,pan,0,.206,0,3.98,.09,1.28)
  for(const s of [-1,1]){
    box(group,rail,.01,.167,.579*s,3.42,.091,.077)
    box(group,graphite,0,.165,.72*s,2.1,.084,.144)
    for(const x of axles){
      box(group,rail,x,.145,s*.53,.104,.05,.472).rotation.y=s*.48
      box(group,steel,x,.216,s*.717,.1,.049,.366)
    }
  }
  for(const x of axles){
    box(group,black,x,.162,0,.556,.071,1.04)
    box(group,rail,x,.121,0,.21,.076,1.34)
    box(group,graphite,x,.113,0,.31,.093,.37)
    for(const d of [-.23,.23])box(group,steel,x+d,.129,0,.035,.032,.95)
  }
  if(petrol){
    box(group,graphite,-.49,.135,-.24,.71,.081,.43)
    box(group,steel,-.06,.104,.175,3.63,.068,.074)
    box(group,rail,-1.77,.112,.175,.42,.13,.495)
  }else{
    box(group,0x353c44,0,.142,0,2.07,.082,1.007)
    for(let i=-3;i<=3;i++)box(group,rail,i*.282,.101,0,.035,.034,.986)
    box(group,0x9c5e33,1.06,.105,.32,.271,.039,.043)
  }
}

export function streetCarLook(a,kit,colour,kind) {
  const {box,mesh}=kit
  const sport=kind==='sport',ev=kind==='ev'||sport
  const estate=kind==='estate'||kind==='police',compact=kind==='compact'
  const body=ev?evBody:hatchBody
  const lower=(rows,scale)=>rows.map(([x,y,h,w,q])=>[x-.098,.82+(y-.82)*scale,.82+(h-.82)*scale,w*.976,q])
  loft(kit,a,enamel(colour),body,true)
  loft(kit,a,glass,compact?cityGlass:estate?estateGlass:sport?lower(evGlass,.78):ev?evGlass:hatchGlass)
  loft(kit,a,enamel(compact?graphite:colour),compact?cityRoof:estate?estateRoof:sport?lower(evRoof,.78):ev?evRoof:hatchRoof)
  if(compact){
    box(a,graphite,-1.815,1.384,0,.26,.061,1.247)
    box(a,0xab1735,-1.931,1.374,0,.046,.039,.693)
    for(const s of [-1,1]){
      box(a,colour,-1.654,1.17,s*.622,.166,.538,.097).rotation.z=-.49
      box(a,graphite,-1.153,1.143,s*.69,.086,.546,.069).rotation.x=.219*s
      box(a,colour,-.081,.72,s*.87,1.82,.024,.027)
    }
  }
  if(estate){
    box(a,colour,-1.939,1.433,0,.291,.045,1.31)
    box(a,0xad1630,-2.085,1.426,0,.022,.023,.82)
    // Rear wiper and demister follow the rake of the tailgate.
    for(let i=0;i<5;i++)box(a,0x495663,-2.073+.021*i,.963+.064*i,0,.008,.006,1.236)
    box(a,graphite,-2.087,.987,.127,.039,.023,.667).rotation.x=.099
    box(a,black,-2.091,.946,-.178,.046,.064,.061)
    box(a,black,-2.176,.593,0,.021,.036,.332)
    for(const s of [-1,1]){
      box(a,graphite,-.83,1.558,s*.552,1.976,.043,.053)
      // Follow both facets of the glazing. A single tilted column
      // disappears inside the broad side pane at shoulder height.
      for(const x of [-1.12,-.32]){
        box(a,black,x,1.142,s*.787,.083,.466,.033)
        box(a,black,x,1.433,s*.724,.083,.187,.041).rotation.x=-s*.912
      }
      box(a,graphite,-.61,.912,s*.793,2.34,.029,.05)
      box(a,metal,-.61,.928,s*.807,2.34,.012,.02)
      box(a,black,-1.881,1.179,s*.709,.069,.521,.063).rotation.z=-.29
      box(a,colour,-1.887,1.19,s*.695,.155,.61,.112).rotation.z=-.29
      box(a,0xa3172b,-2.031,1.107,s*.684,.086,.451,.114).rotation.z=-.28
      box(a,0xf2f9f4,-2.078,.965,s*.681,.052,.054,.107)
    }
  }
  if(sport){
    // Fastback and low rear spoiler distinguish the sports EV in traffic.
    box(a,graphite,-1.933,.973,0,.157,.041,1.54)
    box(a,graphite,-2.14,.296,0,.105,.115,1.36)
    for(let i=-3;i<=3;i++)box(a,black,-2.139,.249,i*.19,.14,.132,.029).rotation.z=.21
    for(const s of [-1,1]){
      box(a,black,-1.912,.913,s*.52,.085,.118,.053)
      box(a,graphite,.055,.189,s*.88,2.04,.062,.07)
      box(a,metal,.116,.221,s*.917,1.82,.017,.024)
      box(a,black,1.995,.307,s*.682,.38,.069,.272)
      box(a,graphite,1.862,.48,s*.835,.105,.18,.072).rotation.z=.35
    }
  }
  const lamp=ev?0xd9f4f4:0xf2eee3, tail=ev?0xb51230:0x8e2228
  for(const s of [-1,1]){
    if(!estate){
      const pillar=box(a,black,sport?-.31:ev?-.25:-.29,sport?1.061:1.127,s*.67,.055,sport?.405:.52,.021)
      pillar.rotation.x=s*.29
    }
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
