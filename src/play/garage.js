// Original low-poly coachwork. Local +X is the bow/front, +Z the right.
// Cache immutable, vertex-colour batches. Wheels and collision damage
// continue to detach private geometry in the installed game controller.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {streetCarLook,undercarriage} from '../street-car-look.js'

const {cos,sin,PI,hypot}=Math
const black=0x141b20,rubber=0x242931,iron=0x48525c,chrome=0xc7d1d1,white=0xf8f8ed
const ochre=0xf4ac16,red=0xc41526,blue=0x0052a3,lemon=0xdbf021,marine=0x163850
const cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(1,1,1,12)
const enamel=new T.MeshPhongMaterial({vertexColors:true,specular:0x404549,shininess:27})
const castMetal=new T.MeshLambertMaterial({vertexColors:true})
const glass=new T.MeshPhongMaterial({vertexColors:true,specular:0x91a7b3,shininess:36})
glass.userData.vehicleGlass=true
const simple=new Map()
function mesh(parent,geometry,finish,x,y,z,w=1,h=1,d=1){
  let mat=finish
  if(typeof finish==='number'){
    if(!simple.has(finish))simple.set(finish,new T.MeshLambertMaterial({color:finish}))
    mat=simple.get(finish)
  }
  const m=new T.Mesh(geometry,mat)
  m.position.set(x,y,z);m.scale.set(w,h,d)
  parent.add(m)
  return m
}
const box=(g,color,x,y,z,w,h,d)=>mesh(g,cube,color,x,y,z,w,h,d)
function bar(g,color,r,x,y,z,u,v,w){
  const m=mesh(g,cylinder,color,(x+u)*.5,(y+v)*.5,(z+w)*.5,r,hypot(u-x,v-y,w-z),r)
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(u-x,v-y,w-z).normalize())
  return m
}
const distant=new Map()
function cast(g,key){
  const bins=new Map(),large=[]
  for(const m of g.children){
    if(!m.isMesh)continue
    m.updateMatrix()
    const src=m.material,geo=m.geometry.clone().applyMatrix4(m.matrix)
    const mat=src.map?src:src.userData.vehicleGlass?glass:enamel
    if(!src.map)geo.deleteAttribute('uv')
    if(mat===glass){
      // A baked horizon across each cabin. No reflection pass or extra
      // material per car. Keep the glass tag for the shared damage model.
      geo.computeBoundingBox()
      const a=geo.boundingBox.min.y,h=geo.boundingBox.max.y-a||1
      const p=geo.attributes.position,tint=new Float32Array(p.count*3)
      const tintLow=new T.Color(0x10212e),sky=new T.Color(0x7294a5),c=new T.Color()
      for(let j=0;j<p.count;j++){
        const f=(p.getY(j)-a)/h
        const rise=.7+.22*cos(p.getX(j)*2.1+p.getZ(j))
        c.copy(tintLow).lerp(sky,f*f*rise).toArray(tint,j*3)
      }
      geo.setAttribute('color',new T.BufferAttribute(tint,3))
    }
    if(mat===enamel){
      const tint=new Float32Array(geo.attributes.position.count*3)
      const p=geo.attributes.position,tone=new T.Color()
      for(let j=0;j<tint.length;j+=3){
        const y=p.getY(j/3),x=p.getX(j/3),z=p.getZ(j/3)
        // Keep lights, badges and tires intact. A soft shoulder highlight
        // and road dust use existing body vertices and no extra textures.
        tone.copy(src.color)
        if(key&&y>.21&&y<1.6&&Math.abs(z)>.2&&tone.g<.88&&tone.r+tone.g+tone.b>.1){
          const shoulder=Math.max(0,1-Math.abs(y-.83)*3.2)
          tone.multiplyScalar(.82+.23*Math.min(1,y)+.095*shoulder)
          tone.r+=.013*shoulder;tone.g+=.021*shoulder;tone.b+=.032*shoulder
          if(y<.48)tone.addScalar((.48-y)*(.035+.009*Math.cos(x*7)))
        }
        tone.toArray(tint,j)
      }
      geo.setAttribute('color',new T.BufferAttribute(tint,3))
    }
    if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
    // Keep the real silhouette and glass tint. At distance leave out
    // lettering, trim, handles, lamp details, wheel hubs and tiny faces.
    if(key&&!src.map){
      const size=new T.Vector3()
      if(!geo.boundingBox)geo.computeBoundingBox()
      geo.boundingBox.getSize(size)
      if(size.x*size.y+size.y*size.z+size.x*size.z>.43)large.push(geo)
    }
    if(!bins.has(mat))bins.set(mat,[])
    bins.get(mat).push(geo)
  }
  if(large.length){
    distant.set(key,mergeGeometries(large))
    g.userData.fleetKey=key
    g.userData.shellCount=bins.size
  }
  g.clear()
  for(const [mat,parts] of bins){
    const m=mesh(g,mergeGeometries(parts),mat,0,0,0)
    m.receiveShadow=true
  }
  return g
}

// One small atlas for the entire fleet. The reserved fictional letter Q
// keeps the Swedish-style plate numbers distinct from real registrations.
const badges=new Map()
function decals(mark){
  if(badges.has(mark))return badges.get(mark)
  const chart=document.createElement('canvas')
  chart.width=512;chart.height=512
  const c=chart.getContext('2d')
  for(let i=0;i<7;i++){
    const y=64*i
    c.fillStyle='#222930';c.fillRect(0,y,320,64)
    c.fillStyle='#fcfcf5';c.fillRect(5,y+5,310,54)
    if(mark==='SE'){
      c.fillStyle='#004796';c.fillRect(5,y+5,31,54)
      c.fillStyle='#ffe449'
      for(let n=0;n<10;n++)c.fillRect(19+8*cos(n*PI/5),y+18+8*sin(n*PI/5),2,2)
      c.fillStyle='#ffffff';c.font='bold 22px sans-serif';c.fillText('S',12,y+52)
    }else if(mark==='US'){
      c.fillStyle='#164561';c.fillRect(5,y+5,310,10)
      c.fillStyle='#efb645';c.fillRect(277,y+6,31,10)
    }
    c.fillStyle=mark==='US'?'#173956':'#161c21'
    c.font='bold '+(mark==='US'?46:53)+'px monospace'
    c.fillText(['BRQ 52K','TQF 39M','QEB 16A','VKQ 68L','QJL 49Z','SQH 62W','LQK 07D'][i],mark==='SE'?57:46,y+51)
  }
  c.save();c.translate(324,0);c.rotate(PI/2);c.translate(0,-183)
  c.fillStyle='#fafaf4';c.fillRect(0,0,512,180)
  c.fillStyle='#003e85';c.font='900 154px sans-serif';c.textAlign='center'
  if(mark!=='symbol')c.fillText(mark==='SE'?'POLIS':'POLICE',256,146,487)
  c.restore()
  const t=new T.CanvasTexture(chart)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  const material=new T.MeshLambertMaterial({map:t})
  badges.set(mark,material)
  return material
}
function badge(g,x,y,z,angle,w,h,row,mark){
  const p=new T.PlaneGeometry(w,h),uv=p.attributes.uv
  for(let i=0;i<4;i++){
    const u=uv.getX(i),v=uv.getY(i)
    if(row===null)uv.setXY(i,(326+v*176)/512,1-(6+u*500)/512)
    else uv.setXY(i,(2+u*316)/512,1-(row*64+62-60*v)/512)
  }
  const o=mesh(g,p,decals(mark),x,y,z)
  o.rotation.y=angle
  return o
}
const marks=new Map()
export function plates(g,row,nose=2.21,rear=-2.208,h=.55,mark='SE'){
  const key=[row,nose,rear,h,mark].join()
  if(!marks.has(key)){
    const parts=new T.Group()
    const [w,d]=mark==='US'?[.312,.155]:[.521,.112]
    badge(parts,nose,.435,0,PI/2,w,d,row,mark)
    badge(parts,rear,h,0,-PI/2,w,d,row,mark)
    marks.set(key,cast(parts).children[0])
  }
  const copy=marks.get(key).clone()
  g.add(copy)
  return copy
}

// Change only the render layers. Collision, damage and pickup queries
// always see the full local model, even on the first frame after a cut.
export function fleetDetail(m,far){
  if(m.plates)m.plates.layers.mask=far?0:1
  const root=m.mesh,key=root.userData?.fleetKey
  if(!key)return
  const use=!!(far&&!m.shell&&!m.wrecked&&!m.tyres?.size)
  if(use===!!m.distantBody?.visible)return
  if(!m.distantBody){
    const body=new T.Mesh(distant.get(key),castMetal)
    body.receiveShadow=true
    body.userData.distantBody=true
    m.distantBody=new T.Group()
    m.distantBody.add(body)
    root.add(m.distantBody)
  }
  for(let i=0;i<root.userData.shellCount;i++)root.children[i].layers.mask=use?0:1
  m.distantBody.visible=use
}

function patrol(g,mark){
  const stripe=mark==='US'?0x183450:lemon
  // The accent bands wrap the door sills and back
  // corners. Keep the tailgate, roof rails and light bar legible from chase.
  for(const side of [-1,1]){
    const a=side>0?0:PI
    box(g,white,-.016,.677,side*.894,1.982,.398,.028)
    box(g,iron,-.29,.677,side*.915,.009,.396,.006)
    box(g,blue,-.02,.882,side*.898,2.1,.017,.024)
    for(const x of [-.89,.205]){
      box(g,black,x,.871,side*.922,.143,.029,.019)
      box(g,chrome,x,.879,side*.934,.107,.013,.012)
    }
    badge(g,0,.68,side*.914,a,1.062,.364,null,mark)
    for(const dir of [-1,1]){
      box(g,blue,.789*dir,.669,.915*side,.486,.375,.026)
      box(g,stripe,.81*dir,.324,.902*side,.446,.238,.024)
      box(g,stripe,1.39*dir,dir>0?.77:.81,.879*side,.656,.119,.039).rotation.z=dir>0?-.103:.02
      box(g,blue,1.892*dir,.49,.845*side,.245,.31,.045).rotation.y=side*dir*.186
    }
    for(let i=-1;i<=1;i++)box(g,i?blue:stripe,i*.38,.323,side*.908,.376,.243,.027)
    box(g,stripe,-1.884,.802,side*.844,.335,.16,.039).rotation.y=-side*.151
    box(g,blue,-2.163,.742,side*.292,.065,.201,.452)
    box(g,blue,-2.109,.486,side*.583,.081,.195,.386)
    for(let j=0;j<4;j++)box(g,j%2?lemon:blue,-2.19,.347,(j+.51)*.182*side,.043,.194,.179)
    box(g,black,-.36,1.593,.46*side,.16,.098,.079)
    box(g,0x0878f1,-.36,1.677,.457*side,.218,.088,.503)
    box(g,0x52baff,-.36,1.729,.457*side,.198,.018,.455)
    for(const x of [-.47,-.25])for(const z of [.29,.409,.528,.647])
      box(g,0x89dcff,x,1.68,z*side,.013,.04,.056)
    box(g,0x204c77,-.368,1.676,.701*side,.214,.088,.069)
    box(g,blue,1.568,.785,.474*side,.59,.021,.113).rotation.z=-.167
  }
  box(g,black,-.36,1.618,0,.231,.031,1.479)
  box(g,chrome,-.36,1.678,0,.199,.073,.42)
  badge(g,-2.205,.773,0,-PI/2,.686,.227,null,mark)
  badge(g,1.525,.817,0,-PI/2,.79,.263,null,mark).rotation.set(-1.4,PI/2,0,'YXZ')
}

function wheel(g,x,z,r,width,motor=false){
  const disk=(finish,offset,size,w)=>mesh(g,cylinder,finish,x,r,z+offset,size,w,size).rotation.x=PI/2
  disk(rubber,0,r,width)
  for(const k of motor?[-1,1]:[Math.sign(z)]){
    const d=k*width*.5
    disk(iron,d,r*.681,.022)
    disk(chrome,d*1.08,r*.58,.017)
    disk(black,d*1.17,r*.31,.018)
    disk(iron,d*1.26,r*.224,.026)
    for(let i=0;i<6;i++)box(g,iron,x+.43*r*cos(PI*i/3),r+.43*r*sin(PI*i/3),
      z+d*1.16,r*.176,r*.096,.02).rotation.z=PI*i/3
  }
}
function commercial(g,truck,paint){
  const top=truck?2.16:2.08,nose=truck?2.729:2.37,tail=truck?-2.731:-2.36
  const cx=truck?1.54:1.28,left=truck?.385:.088
  // Sloping windscreen with a short European cab, backed by either a
  // pressed steel van body or a taller, separate ribbed box body.
  box(g,iron,0,.315,0,nose-tail-.1,.214,1.43)
  box(g,paint,(left+nose)*.5,.815,0,nose-left,.586,1.875)
  box(g,paint,(left+nose-.38)*.5,top-.084,0,nose-left-.365,.127,1.819)
  box(g,glass,(left+nose-.56)*.5,1.493,0,nose-left-.57,.847,1.793)
  box(g,glass,nose-.348,1.478,0,.118,1.013,1.764).rotation.z=.517
  box(g,paint,nose-.308,1.046,0,.61,.151,1.792).rotation.z=-.178
  box(g,black,nose,.66,0,.046,.428,.876)
  box(g,iron,nose-.042,.401,0,.121,.156,1.871)
  for(let j=0;j<3;j++)box(g,chrome,nose+.032,.646+j*.081,0,.029,.026,.841)
  const width=truck?2.079:1.923,h=truck?2.68:top,span=left-tail
  box(g,truck?white:paint,tail+span/2,(h+.633)/2,0,span-.032,h-.65,width)
  for(const side of [-1,1]){
    const v=side*width*.5
    for(const x of [-1.39,1.412])wheel(g,x,side*.816,.328,.232)
    box(g,black,-.013,.448,side*.845,1.95,.162,.092)
    box(g,paint,nose-.378,1.504,side*.885,.087,1.078,.076).rotation.z=.516
    box(g,paint,left+.101,1.522,side*.88,.131,.938,.102)
    box(g,paint,cx-.23,1.53,side*.9,.061,.935,.032)
    box(g,black,cx-.549,.972,side*.943,.193,.055,.049)
    box(g,black,cx+.35,1.303,side*.955,.162,.274,.098)
    box(g,chrome,cx+.276,1.319,side*.96,.026,.219,.087)
    box(g,black,nose,.837,side*.705,.062,.167,.387)
    box(g,white,nose+.036,.851,side*.702,.021,.085,.337)
    box(g,ochre,nose+.039,.754,side*.803,.026,.044,.138)
    box(g,truck?iron:0x8c979b,tail+span/2,h-.078,v,span,.049,.036)
    box(g,iron,tail+span/2,.686,v,span,.093,.048)
    for(let i=0;i<(truck?9:4);i++){
      const u=tail+span*(i+.48)/(truck?9:4)
      box(g,truck?0xe4e3df:paint,u,(h+.871)*.5,v,.043,h-.983,.044)
    }
    // A continuous teal band identifies the fictional freight fleet.
    box(g,truck?0x167877:iron,tail+span/2,.989,side*(width*.5+.021),span-.056,.109,.024)
    box(g,iron,tail,1.403,side*.82,.061,1.452,.041)
    box(g,black,tail+.009,.698,side*.772,.062,.497,.176)
    box(g,red,tail-.025,.751,side*.772,.018,.277,.15)
    box(g,white,tail-.029,.566,side*.772,.016,.06,.133)
    box(g,chrome,tail,(h+.73)*.5,side*.118,.034,h-.93,.021)
    for(const k of [.926,h-.297])box(g,iron,tail-.013,k,side*.777,.036,.089,.235)
    if(!truck)box(g,glass,tail-.014,1.536,.409*side,.042,.555,.666)
  }
  box(g,black,tail,.397,0,.122,.147,width-.012)
}

function twoWheels(g,motor,paint){
  if(!motor){
    for(const x of [-.488,.473])wheel(g,x,0,.112,.072,true)
    box(g,black,-.08,.121,0,.885,.076,.183)
    box(g,paint,-.08,.142,0,.869,.042,.19)
    box(g,iron,-.098,.177,0,.686,.028,.157)
    bar(g,paint,.044,.271,.129,0,.464,.353,0)
    bar(g,black,.038,.473,.112,0,.446,.37,0)
    bar(g,paint,.032,.446,.35,0,.323,1.136,0)
    bar(g,black,.023,.323,1.136,-.274,.323,1.136,.274)
    box(g,black,.32,1.163,0,.113,.055,.108)
    box(g,white,.378,1.141,0,.017,.041,.086)
    box(g,black,-.471,.243,0,.241,.043,.112)
    box(g,red,-.589,.242,0,.012,.032,.097)
    return
  }
  for(const x of [-.741,.746])wheel(g,x,0,.316,.171,true)
  for(const k of [-1,1]){
    const z=k*.111
    bar(g,iron,.045,-.744,.326,z,.223,.397,z)
    bar(g,black,.043,-.742,.34,z,-.483,.731,z)
    bar(g,chrome,.033,.746,.315,z,.404,1.036,z)
    bar(g,black,.026,.394,.991,z,.273,1.054,k*.332)
    bar(g,rubber,.03,.273,1.054,k*.249,.273,1.054,k*.393)
    bar(g,iron,.042,.372,.825,z,-.128,.412,z)
    bar(g,iron,.029,-.148,.459,z,-.729,.892,z)
    bar(g,black,.017,.302,1.026,z,.34,1.208,k*.333)
    box(g,iron,.352,1.21,.334*k,.107,.079,.077)
    box(g,ochre,.527,.978,k*.186,.05,.058,.081)
    bar(g,chrome,.024,-.085,.377,z,-.048,.377,k*.265)
  }
  box(g,black,.01,.552,0,.553,.403,.388)
  for(let j=0;j<5;j++)box(g,iron,.076,.461+j*.049,0,.389,.022,.406)
  bar(g,chrome,.059,-.731,.478,.222,-.121,.294,.215)
  bar(g,black,.042,.252,.573,.157,.128,.296,.206)
  box(g,paint,.222,.82,0,.371,.36,.392).rotation.z=.38
  box(g,rubber,-.236,.811,0,.496,.147,.378).rotation.z=-.071
  box(g,paint,-.616,.839,0,.374,.108,.32).rotation.z=-.218
  box(g,rubber,-.637,.903,0,.339,.067,.264).rotation.z=-.118
  box(g,red,-.812,.83,0,.052,.091,.253)
  box(g,paint,.533,1.014,0,.189,.247,.324).rotation.z=.322
  box(g,white,.632,.998,0,.049,.119,.248).rotation.z=.322
  box(g,glass,.477,1.162,0,.065,.251,.292).rotation.z=.345
}

function liftTruck(g){
  box(g,iron,-.496,.385,0,2.38,.447,1.181)
  box(g,ochre,-.518,.756,0,2.577,.373,1.271)
  box(g,ochre,-1.437,1.026,0,.779,.411,1.19).rotation.z=.1
  box(g,black,-1.852,.725,0,.034,.23,.694)
  for(const k of [-1,1]){
    wheel(g,-1.39,k*.493,.296,.245)
    wheel(g,.325,k*.493,.328,.245)
    box(g,black,-1.035,1.476,k*.515,.09,1.387,.089)
    box(g,black,.293,1.479,k*.512,.09,1.397,.084).rotation.z=.105
    box(g,ochre,-.355,2.133,k*.513,1.611,.115,.095)
    box(g,red,-1.851,.818,k*.467,.055,.102,.164)
    box(g,black,-.538,.584,k*.639,.683,.064,.037)
    box(g,iron,.702,1.106,k*.477,.133,2.173,.096)
    box(g,chrome,.788,1.166,k*.429,.056,1.943,.045)
    box(g,black,.511,2.08,k*.485,.161,.141,.201)
    box(g,white,.602,2.08,k*.485,.02,.092,.146)
  }
  for(let i=-3;i<=3;i++)box(g,black,-.358,2.136,i*.144,1.41,.054,.053)
  box(g,black,.702,2.173,0,.119,.088,1.015)
  bar(g,chrome,.044,.754,.132,0,.754,2.064,0)
  box(g,black,-.456,1.021,0,.657,.139,.579)
  box(g,rubber,-.724,1.345,0,.124,.64,.553).rotation.z=.101
  bar(g,iron,.061,.215,.955,0,.024,1.37,0)
  bar(g,black,.041,.035,1.381,-.243,.035,1.381,.243)
  bar(g,ochre,.079,-.969,2.156,.335,-.969,2.302,.335)
}
function carriage(){
  const g=new T.Group()
  box(g,iron,.859,.378,0,.107,.646,1.124)
  for(const k of [-1,1]){
    box(g,chrome,.944,.374,.312*k,.079,.668,.136)
    box(g,iron,1.389,.063,.312*k,.921,.068,.142)
    box(g,chrome,1.811,.046,.312*k,.099,.044,.141).rotation.z=-.121
    box(g,ochre,.914,.505,.473*k,.025,.089,.086)
  }
  g.name='Hydraulic carriage'
  return cast(g)
}

// Taper the keel, chines and gunwales independently at each station. A
// cockpit is recessed between raised coamings instead of a solid box.
function hull(g,jet,paint){
  const stations=jet?[[-1.445,.383,.119],[-1.212,.534,.223],[.128,.546,.324],
    [.75,.477,.438],[1.226,.298,.508],[1.452,.037,.507]]:
    [[-2.133,.83,.563],[-1.621,.935,.57],[.295,.952,.642],[1.267,.832,.721],
      [1.971,.503,.806],[2.375,.034,.844]]
  const points=[],colors=[],index=[]
  for(let i=0;i<stations.length;i++){
    const [x,w,h]=stations[i]
    const y=x>1.17?h*.56:-.172
    const row=[[0,y-.123],[.77,y+.024],[1,h-.166],[.994,h-.136],[.995,h-.077],[.975,h],[0,h]]
    for(const side of [-1,1]){
      const k=points.length/3
      for(const [j,[z,t]] of row.entries()){
        points.push(x,t,w*z*side)
        const tint=[marine,marine,paint,black,black,jet?paint:white,jet?black:0xd9cbb2][j]
        colors.push(...new T.Color(tint).toArray())
        if(i>0&&j){
          const n=k+j,p=n-row.length*2
          index.push(n-1,p-1,n,n,p-1,p)
        }
      }
      if(i===0)for(let j=1;j<row.length-1;j++)index.push(k,k+j,k+j+1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(index);geo.computeVertexNormals()
  const mat=castMetal.clone();mat.side=T.DoubleSide
  const shell=new T.Mesh(geo,mat)
  if(jet){
    box(g,black,-.17,.395,0,1.37,.269,.488)
    box(g,rubber,-.31,.581,0,.887,.197,.457)
    box(g,paint,.442,.608,0,.621,.466,.547).rotation.z=.17
    box(g,glass,.635,.835,0,.149,.233,.45).rotation.z=.39
    for(const k of [-1,1]){
      bar(g,black,.035,.444,.716,k*.138,.275,.94,k*.341)
      bar(g,rubber,.031,.275,.94,k*.235,.275,.94,k*.423)
      box(g,black,-.56,.312,k*.404,1.262,.048,.212)
      box(g,ochre,-.371,.358,k*.522,.398,.032,.03)
    }
  }else{
    for(const k of [-1,1]){
      box(g,white,-.716,.643,.862*k,2.677,.199,.144)
      box(g,marine,-.715,.736,.86*k,2.579,.052,.129)
      box(g,white,-.147,.709,k*.393,.491,.126,.47)
      box(g,0xd89562,-.354,.849,k*.389,.125,.391,.481).rotation.z=.169
      box(g,0xc57844,-.146,.773,k*.386,.46,.046,.424)
      bar(g,chrome,.022,.589,.673,.688*k,.734,1.178,.679*k)
      bar(g,chrome,.021,.715,1.197,.666*k,1.654,1.001,.509*k)
      bar(g,chrome,.023,1.654,1.001,.509*k,2.079,.823,.303*k)
      box(g,marine,.57,.843,.374*k,.361,.283,.693)
      box(g,glass,.677,1.111,.326*k,.061,.279,.659).rotation.z=.37
      box(g,white,-1.691,.713,.412*k,.362,.215,.689)
      box(g,white,-1.907,.843,.412*k,.137,.4,.692)
      box(g,k>0?0x088960:red,.885,.788,.886*k,.094,.069,.059)
    }
    box(g,chrome,.641,1.244,0,.058,.055,1.359)
    box(g,black,.352,1.014,-.379,.083,.167,.25)
    box(g,iron,-2.242,.388,0,.279,.719,.493)
    box(g,black,-2.266,.68,0,.253,.251,.486)
    box(g,red,-2.399,.594,0,.018,.053,.488)
  }
  return shell
}

const templates=new Map()
// These share the controller's existing 4.5 × 1.93 m lane envelope.
// The original scripted departures keep their own models and drivers.
export const streetFleet=['compact','estate','ev','petrol','estate','police','compact','ev']

export function fleetMesh(kind,index=0,mark='SE'){
  if(kind==='forklift'||kind==='scooter'||kind==='motorcycle'||kind==='jetski'||kind==='speedboat')index=0
  const paintwork=[0x769899,0xd8d6cb,0x853331,0x345278,0xafbcc5,0x373f4a,0x6a7c61]
  const row=Math.abs(index)%paintwork.length,key=kind+'-'+row+'-'+mark
  if(!templates.has(key)){
    const g=new T.Group(),paint=paintwork[row]
    const colour=kind==='police'?white:kind==='sport'?0xb81f31:kind==='truck'?0x1b645f:paint
    g.userData.panelColor=colour
    let extra
    switch(kind){
      case 'motorcycle':case 'scooter':twoWheels(g,kind==='motorcycle',kind==='scooter'?0x22b995:0xb33526);break
      case 'forklift':liftTruck(g);extra=carriage();break
      case 'jetski':case 'speedboat':extra=hull(g,kind==='jetski',kind==='jetski'?0xeda62d:0x205087);break
      case 'truck':case 'van':
        commercial(g,kind==='truck',colour)
        plates(g,row,kind==='truck'?2.767:2.411,kind==='truck'?-2.799:-2.422,.425,mark)
        break
      default:
        streetCarLook(g,{mesh,box},colour,kind)
        // Keep the folded mirrors inside the shared controller's envelope.
        for(const m of g.children)if(m.position.x>.79&&m.position.x<.9&&Math.abs(m.position.z)>.84)
          m.position.z-=Math.sign(m.position.z)*.056
        undercarriage(g,box,!['sport','ev'].includes(kind))
        if(kind==='police')patrol(g,mark)
        plates(g,row,2.21,-2.208,.55,mark)
    }
    cast(g,!extra&&kind!=='scooter'&&kind!=='motorcycle'?key:null)
    if(extra)g.add(extra)
    templates.set(key,g)
  }
  return templates.get(key).clone()
}

export function boardingSteps(surface){
  const g=new T.Group(),height=.3-surface
  // Ladder runs down the waterfront face, with a bright recovery ring.
  for(const s of [-1,1]){
    bar(g,chrome,.036,s*.297,surface-.2,.121,s*.297,.523,.121)
    bar(g,iron,.038,s*.297,.523,.121,s*.297,.523,-.172)
    bar(g,iron,.038,s*.297,.523,-.172,s*.297,.031,-.172)
  }
  for(let t=0;t<=Math.ceil(height/.326);t++)
    bar(g,t%2?chrome:ochre,.037,-.294,.158-.326*t,.12,.294,.158-.326*t,.12)
  bar(g,iron,.037,.687,.015,-.086,.687,1.171,-.086)
  mesh(g,new T.TorusGeometry(.244,.061,6,20),0xe86229,.687,.831,-.031)
  for(let j=0;j<4;j++){
    const a=PI*.5*j
    box(g,white,.687+.241*cos(a),.831+.241*sin(a),-.021,.13,.087,.113).rotation.z=a
  }
  return cast(g)
}
