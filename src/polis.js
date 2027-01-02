import {officerWord} from './play/markings.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const navy=0x192a40, shirt=0x284465, flap=0x304d70, trim=0x233852
const webbing=0x151c24, rubber=0x101419, steel=0x76828b, gold=0xefd074, piping=0xd6ac53

// Build all trim in the local space of its joint, then batch it with the cloth.
// The badge and lettering use solid colour so they don't need a texture atlas.
function sewing(far,mark='SE'){
  const pieces=[]
  function part(geometry,colour){
    geometry.deleteAttribute('uv')
    const rgb=new T.Color(colour),data=new Float32Array(geometry.attributes.position.count*3)
    for(let i=0;i<data.length;i+=3)rgb.toArray(data,i)
    geometry.setAttribute('color',new T.BufferAttribute(data,3))
    pieces.push(geometry)
  }
  function box(c,x,y,z,w,h,d,turn=0,roll=0){
    part(new T.BoxGeometry(w,h,d).rotateY(turn).rotateZ(roll).translate(x,y,z),c)
  }
  function surface(c,vertices,indices){
    const g=new T.BufferGeometry().setIndex(indices)
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.computeVertexNormals()
    part(g,c)
  }
  function cord(c,points,width){
    const path=new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...point)))
    part(new T.TubeGeometry(path,points.length*2,width,6,false),c)
  }
  // Horizontal sections in metres, with offsets for shoulders and forearms.
  function cut(c,rows,flat=1){
    const v=[],idx=[],n=far?10:28
    const curve=x=>Math.sign(x)*Math.abs(x)**flat
    rows.forEach(([y,w,d,z=0,slope=0,x=0,tilt=0],i)=>{
      for(let j=0;j<n;j++){
        const a=2*Math.PI*j/n,k=i*n+j,l=i*n+(j+1)%n
        v.push(x+w*curve(Math.sin(a)),y+slope*Math.cos(a)+tilt*Math.sin(a),z+d*curve(Math.cos(a)))
        if(i)idx.push(k-n,l-n,k,l-n,l,k)
      }
    })
    surface(c,v,idx)
  }
  // Condensed POLIS lettering, in strokes on a local patch coordinate frame.
  function label(map,width,thread=gold){
    const v=[],idx=[]
    function ink(x,y,w,h){
      const k=v.length/3
      for(const [a,b] of [[x,y],[x+w,y],[x+w,y+h],[x,y+h]])v.push(...map((a-14)*width/28,(b-4)*width/28))
      idx.push(k,k+1,k+2,k,k+2,k+3)
    }
    if(mark!=='SE'){
      officerWord(mark,ink,28)
      if(idx.length)surface(thread,v,idx)
      return
    }
    ink(0,0,1.55,8);ink(1.55,6.6,3.8,1.4);ink(1.55,3.2,3.8,1.4);ink(3.8,4.6,1.55,2)
    ink(6.6,0,1.55,8);ink(8.15,6.6,2.4,1.4);ink(8.15,0,2.4,1.4);ink(10.55,0,1.55,8)
    ink(13.45,0,1.55,8);ink(15,0,3.2,1.45);ink(19.45,0,1.55,8)
    ink(22.5,6.6,5.5,1.4);ink(22.5,4.7,1.55,1.9);ink(22.5,3.3,5.5,1.4)
    ink(26.45,1.4,1.55,1.9);ink(22.5,0,5.5,1.4)
    surface(thread,v,idx)
  }
  function crest(map,size){
    if(mark!=='SE')return
    function patch(c,coords,depth){
      const v=[],idx=[]
      coords.forEach(([x,y],j)=>{
        v.push(...map(x*size,y*size,depth))
        if(j>=2)idx.push(0,j-1,j)
      })
      surface(c,v,idx)
    }
    const shield=[[-.5,.48],[-.5,-.05],[-.36,-.37],[0,-.61],[.36,-.37],[.5,-.05],[.5,.48]]
    patch(gold,shield,0)
    patch(0x144b88,shield.map(([x,y])=>[.88*x,.88*y]),.0007)
    for(const [x,y] of [[-.19,.11],[.19,.11],[0,-.18]]){
      const crown=[[0,-.09],[.11,-.09],[.15,.095],[.053,.014],[0,.12],[-.053,.014],[-.15,.095],[-.11,-.09]]
      patch(gold,crown.map(([dx,dy])=>[x+dx,y+dy]),.0014)
    }
  }
  return {box,cut,cord,surface,label,crest,finish:base=>mergeGeometries(base?[base,...pieces]:pieces)}
}

// The cut follows the tucked waist and the shoulder slope on each commuter rig.
function uniform(skin,far,male,mark){
  const {box,cut,cord,surface,label,finish}=sewing(far,mark)
  const waist=male?.178:.166, chest=male?.136:.146
  const rows=[[.044,.172,.12],[.079,.187,.128],[.102,.181,.126],[.138,waist,.119],
    [.19,waist+.004,.123],[.278,.189,chest],[.355,.197,.138],[.417,.209,.118],
    [.45,.193,.109],[.472,.126,.089],[.489,.083,.073],[.492,0,0]]
  cut(skin,[[.456,.09,.078,-.011],[.489,.067,.068,-.006],[.511,.057,.058,-.004],[.542,.051,.056],[.591,.056,.058,.01]])
  // Stand collar and overlapping front tabs around the base of the neck.
  cut(navy,[[.468,.093,.092],[.488,.079,.077],[.497,.07,.07],[.5,.062,.066]])
  for(const s of [-1,1]){
    surface(trim, [s*.016,.489,.083, s*.07,.509,.014, s*.119,.447,.113, s*.059,.411,.138], [0,1,2,0,2,3])
    if(!far)cord(flap,[[s*.016,.49,.084],[s*.059,.412,.14],[s*.119,.45,.114]],.002)
  }
  cut(shirt,rows,.73)
  cut(webbing,[[.438,.066,.038,.074],[.461,.084,.085,.014],[.489,.082,.08],[.493,.051,.056]])
  cut(navy,[[-.067,0,0],[-.065,.194,.113],[-.014,.193,.123],[.081,.161,.112]],.85)
  cut(rubber,[[.017,.165,.118],[.02,.191,.132],[.074,.179,.127],[.078,.155,.113]],.8)
  box(steel,0,.048,.132,.068,.046,.014)
  box(rubber,0,.048,.14,.054,.033,.004)

  // Tailored panels conform to the curved shirt instead of hovering at the edges.
  function depth(x,y){
    const i=rows.findIndex(r=>r[0]>=y),[a,w,d]=rows[i-1],[b,v,e]=rows[i]
    const t=(y-a)/(b-a),f=2/.73
    return (d+(e-d)*t)*Math.max(0,1-(Math.abs(x)/(w+(v-w)*t))**f)**(1/f)
  }
  function panel(c,x,y,width,h,layer,dip=0){
    const v=[],idx=[]
    for(let i=0;i<=8;i++){
      const u=i/4-1,k=i*2,a=x+u*width/2
      for(const b of [y-h/2-dip*(1-Math.abs(u)),y+h/2])v.push(a,b,depth(a,b)+layer)
      if(i)idx.push(k-2,k,k+1,k-2,k+1,k-1)
    }
    surface(c,v,idx)
  }
  // Woven name tape on the back remains readable across the road.
  box(navy,0,.358,-.13,.205,.068,.024)
  label((x,y)=>[-x,.358+y,-.143],.18)
  for(const s of [-1,1]){
    const x=s*.089
    panel(trim,x,.299,.112,.102,.004,.014)
    panel(shirt,x,.299,.106,.099,.006,.012)
    panel(flap,x,.337,.114,.032,.009,.012)
    // Open collar and black undershirt.
    surface(flap,[0,.419,.122, s*.07,.394,.131, s*.107,.463,.083,
      s*.075,.501,.04, s*.051,.494,.069], [0,1,2,0,2,3,0,3,4])
    box(webbing,s*.102,.032,.115,.065,.108,.053,s*.42)
    box(trim,s*.107,.056,.136,.065,.039,.017,s*.42)
    if(far)continue
    box(steel,s*.113,.046,.145,.009,.009,.004,s*.42)
    box(webbing,s*.141,.039,-.085,.084,.093,.069,-s*.8)
    box(0x282f38,s*.154,.067,-.1,.084,.03,.069,-s*.8)
    // Folded navy epaulettes, brass stud and paired rank bars.
    box(navy,s*.143,.47,0,.109,.013,.052,0,-s*.27)
    box(gold,s*.106,.487,0,.01,.004,.01)
    for(const offset of [0,.013])box(piping,s*(.155+offset),.475-offset*.27,0,.007,.004,.044,0,-s*.27)
  }
  panel(navy,.089,.29,.097,.033,.013)
  label((x,y)=>[.089+x,.29+y,depth(.089+x,.29+y)+.015],.077)
  if(!far){
    // Button placket and pen tucked behind the flap on the left chest.
    for(const y of [.11,.18,.25,.32,.39]){
      panel(trim,.001,y,.023,.071,.003)
      box(navy,0,y,depth(0,y)+.006,.012,.012,.005)
    }
    cord(0x42c8d1,[[.048,.348,depth(.048,.348)+.012],[.057,.37,.148],[.063,.386,.144]],.0048)
    cord(steel,[[.056,.353,.152],[.065,.377,.151],[.06,.379,.148]],.0016)
    // Shoulder speaker with coiled lead, black leather holster and belt cases.
    box(webbing,-.123,.384,.119,.06,.083,.047,-.36,-.09)
    box(rubber,-.145,.446,.113,.008,.075,.008)
    for(let j=0;j<4;j++)box(steel,-.13,.373+j*.009,.143,.042,.002,.003,-.36,-.09)
    cord(rubber,[[-.118,.411,.13],[-.134,.45,.088],[-.165,.474,.037],[-.17,.449,-.064],[-.145,.363,-.11]],.004)
    box(webbing,-.181,.007,-.009,.055,.142,.077,0,-.085)
    box(rubber,-.187,.085,-.026,.041,.05,.072)
    box(webbing,0,.044,-.131,.148,.073,.035)
    box(0x282f38,0,.063,-.149,.15,.028,.007)
    for(const s of [-1,1])box(steel,s*.054,.063,-.154,.009,.009,.004)
  }
  return finish()
}

// Båtmössa. The sides meet in a recessed fore-aft fold. A second band
// sweeps down at the front, edged with continuous narrow gold piping.
function sideCap(far,mark){
  const {surface,crest,finish}=sewing(far,mark)
  const n=far?16:40
  function strip(c,fn){
    const v=[],idx=[]
    for(let j=0;j<n;j++){
      const a=2*Math.PI*j/n,points=fn(Math.sin(a),Math.cos(a)),m=points.length
      for(let i=0;i<m;i++){
        v.push(...points[i])
        const k=j*m+i,l=(j+1)%n*m+i
        if(i)idx.push(k-1,l-1,k,l-1,l,k)
      }
    }
    surface(c,v,idx)
  }
  strip(navy,(s,c)=>[
    [.092*s,.108+.014*c,.113*c-.005],[.096*s,.159+.014*c,.12*c-.004],
    [.084*s,.199+.014*c,.118*c-.004],[.038*s,.224+.012*c,.116*c-.005],
    [.018*s,.232+.013*c,.116*c-.005],[0,.222+.013*c,.116*c-.005]
  ])
  const edge=c=>.187-.047*Math.max(c,0)**8-.018*Math.max(-c,0)**3
  strip(trim,(s,c)=>[
    [.098*s,.105+.014*c,.119*c-.005],[.1*s,.116+.014*c,.122*c-.005],
    [.098*s,edge(c),.123*c-.005],[.083*s,edge(c)-.004,.116*c-.005]
  ])
  strip(piping,(s,c)=>[
    [.099*s,edge(c)-.004,.124*c-.005],[.099*s,edge(c)+.0005,.124*c-.005]
  ])
  if(!far){
    crest((x,y,d)=>[x,.181+y,.117-.052*y+d],.038)
    surface(gold,[-.018,.203,.118, -.02,.215,.118, -.009,.21,.118, 0,.222,.118,
      .009,.21,.118, .02,.215,.118, .018,.203,.118],[0,6,2,2,6,4,0,2,1,2,4,3,4,6,5])
  }
  return finish()
}

// Keep connected triangles together when replacing a garment. Preserve UV
// indices, including the portrait's independent open and closed expressions.
function retain(g,keep){
  const idx=[],a=g.index.array
  for(let i=0;i<a.length;i+=3)if(keep(a[i])||keep(a[i+1])||keep(a[i+2]))idx.push(a[i],a[i+1],a[i+2])
  g.setIndex(idx)
}

function sleeve(skin,s,far,male,mark){
  const {cut,box,crest,label,finish}=sewing(far,mark)
  const fit=male?1:.92
  cut(skin,[[-.341,0,0],[-.324,.035*fit,.034],[-.304,.046*fit,.045],
    [-.265,.046*fit,.048],[-.215,.052*fit,.056],[-.17,.055*fit,.055]])
  cut(shirt,[[-.22,.047,.046],[-.217,.063,.065],[-.178,.064,.067],[-.098,.069,.074],
    [-.02,.075,.08,0,0,-s*.006,-s*.017],[.026,.064,.069,0,0,-s*.013,-s*.018],
    [.047,.045,.047,0,0,-s*.028,-s*.009],[.055,0,0,0,0,-s*.05]])
  cut(trim,[[-.217,.064,.066],[-.206,.065,.067]])
  if(!far){
    box(navy,s*.064,-.108,0,.014,.108,.076)
    crest((x,y,d)=>[s*(.072+d),-.12+y,-s*x],.06)
    label((x,y)=>[s*.072,-.073+y,-s*x],.057)
  }
  return finish()
}

function forearm(skin,s,far,male,hand){
  const {cut,box,finish}=sewing(far),fit=male?1:.9
  retain(hand,i=>hand.attributes.position.getY(i)<-.266)
  hand.deleteAttribute('uv')
  cut(skin,[[-.264,.025,.03],[-.241,.03*fit,.032],[-.2,.032*fit,.034],
    [-.154,.039*fit,.04,-.003,0,s*.002],[-.105,.047*fit,.048,-.006,0,s*.005],
    [-.065,.052*fit,.051,-.007,0,s*.005],[-.025,.049*fit,.046,-.005],
    [.019,.044*fit,.044],[.042,0,0]])
  if(!far&&s>0){
    cut(rubber,[[-.23,.032*fit,.034],[-.207,.034*fit,.037]])
    box(webbing,.032*fit,-.218,0,.012,.034,.036)
    box(steel,.039*fit,-.218,0,.004,.027,.028)
    box(trim,.042*fit,-.218,0,.003,.022,.023)
  }
  return finish(hand)
}

export function dressOfficer(p,male=false,mark='SE'){
  p.g.name=mark==='SE'?'Polis':'Officer'
  const material=p.distant.material
  const jacket=p.trunk.children.find(o=>o.isMesh).material
  const fabric=jacket.undercoat||jacket
  function tailor(joint,make,hand=null){
    const draw=joint.children.find(o=>o.isMesh)
    function fit(far){
      joint.detail(far)
      return make(far,draw.geometry)
    }
    const high=fit(false),low=fit(true)
    if(fabric.brFinish){
      const {position,color}=high.attributes
      const uv=new T.BufferAttribute(new Float32Array(position.count*2),2)
      for(let j=0;j<position.count;j++){
        const x=position.getX(j),y=position.getY(j),z=position.getZ(j)
        if(color.getX(j)>.25||color.getX(j)>color.getZ(j)*1.24){
          uv.setXY(j,10/1920,773/896)
        }else uv.setXY(j,(128+285*(x+.56*z))/1920,(831+87*y+25*z)/896)
      }
      high.setAttribute('uv',uv)
    }
    hand?.rebindHand?.(high)
    joint.detail=far=>{
      draw.material=far?material:fabric
      draw.geometry=far?low:high
    }
    joint.detail(false)
  }
  tailor(p.trunk,far=>uniform(p.skin,far,male,mark))
  for(const {s,arm,elbow,hip,knee,foot} of p.limbs){
    tailor(arm,far=>sleeve(p.skin,s,far,male,mark))
    tailor(elbow,(far,g)=>forearm(p.skin,s,far,male,g),p.limbs.find(l=>l.elbow===elbow))
    for(const joint of [hip,knee,foot])tailor(joint,(far,g)=>{
      const {color,position}=g.attributes
      const tint=new T.Color()
      for(let i=0;i<position.count;i++){
        const y=position.getY(i)
        const base=joint===foot||joint===knee&&y<-.27?webbing:navy
        const fold=joint===foot?y<-.051?.46:1:T.MathUtils.clamp(color.getY(i)/.052,.57,1.24)
        tint.setHex(base).multiplyScalar(fold)
        color.setXYZ(i,tint.r,tint.g,tint.b)
      }
      g.deleteAttribute('uv')
      if(far||joint!==hip)return g
      const {box,finish}=sewing(far)
      box(navy,s*.079,-.219,0,.034,.147,.117)
      box(trim,s*.093,-.17,0,.014,.047,.124)
      box(webbing,s*.102,-.179,0,.004,.017,.024)
      return finish(g)
    })
  }
  const face=p.head.children.find(o=>o.isMesh)
  for(const far of [true,false]){
    p.head.detail(far)
    const {position:pos,color}=face.geometry.attributes
    // Actor 7's rust beanie is baked into the portrait. Its dyed yarn
    // has a distinct red-to-green ratio at both mesh detail levels.
    if(male)retain(face.geometry,i=>color.getX(i)<3.7*color.getY(i))
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
      if(male){
        if(z<.024||y>.043)continue
        const jaw=1-T.MathUtils.smoothstep(y,.001,.02+Math.abs(x)*.34)
        const lip=1-T.MathUtils.smoothstep(Math.hypot(x*.42,y-.021),.008,.014)
        const tint=1-(.24+.12*Math.sin(i*12.98))*jaw*(1-lip)
        color.setXYZ(i,color.getX(i)*tint,color.getY(i)*tint,color.getZ(i)*(tint+.035*jaw))
      }else if(y<-.025){
        // Tuck the long civilian locks behind her ears, under the bun.
        const tied=T.MathUtils.smoothstep(-y,.025,.11)
        pos.setXYZ(i,x*(1-.58*tied),-.025+.75*(y+.025),z*(1-.65*tied)-.105*tied)
      }else if(z>.09&&y>.115){
        pos.setZ(i,z-.012*T.MathUtils.smoothstep(y,.115,.132))
      }
    }
    face.geometry.computeVertexNormals()
  }
  const cap=new T.Mesh(sideCap(false,mark),material),lowCap=sideCap(true,mark),highCap=cap.geometry
  const headDetail=p.head.detail
  p.head.add(cap)
  cap.receiveShadow=true
  cap.scale.set(.926,.85,.951);cap.position.set(0,.019,-.003)
  p.head.detail=far=>{headDetail(far);cap.geometry=far?lowCap:highCap}

  // The actor caches a single rigid mesh for distant pedestrians at creation.
  // Refresh it before the patrol controller adds its concealed weapon.
  p.detail(true)
  p.g.updateMatrixWorld(true)
  const inverse=p.g.matrixWorld.clone().invert(),parts=[]
  p.body.traverse(o=>{
    if(o.isMesh)parts.push(o.geometry.clone().applyMatrix4(inverse.clone().multiply(o.matrixWorld)))
  })
  p.distant.geometry.dispose()
  p.distant.geometry=mergeGeometries(parts)
  p.detail(false)
}
