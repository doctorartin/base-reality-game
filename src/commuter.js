import {dyeGarment,outfitProfile} from './human/identity.js'
import {handShape} from './human/grip.js'
import {piping,jacketShape,trouserTop,trouserLeg,shoulder,sleeve,trainer,relaxedHand} from './central/fitting.js'
import {groom} from './human/groom.js'
import {panels,details,oxford} from './human/wardrobe.js'
import {collar} from './central/avatar.js'
import { looks, jacket, guestHair } from './cameos.js'
import { locals, tailored, forearm } from './station-locals.js'
import {dress,closeCut,skinTone} from './commuter-finish.js'
import * as T from 'three'
import { strideMeters, footTarget, solveLeg } from './pedestrian-study.js'

const {sin,cos,PI,abs,min,max,atan2} = Math
const {clamp,smoothstep}=T.MathUtils
const tau=2*PI
const wrap=a=>atan2(sin(a),cos(a))

// Mesh tools: taper a garment or a sculpted profile across horizontal
// sections. Width, depth and offset are local half-extents in metres.
// All trim merges into the bone mesh; no per-button/finger draw calls.
function atelier(b,fit=false,hand=false){
  function loft(color,rows,low=[0,1,rows.length-2,rows.length-1],sides=12,shape=null){
    // The hand's palm already has a reduced profile. Sample the other
    // curves at the fingertip, middle joint and knuckle for street view.
    const finger=hand&&!low
    if(finger)low=[0,3,rows.length-1]
    for(const far of [false,true]){
      if((far&&!low)||(!far&&!sides))continue
      const n=far?(finger?4:9):sides, v=[],tri=[],rgb=[]
      const source=far?low.map(i=>rows[i]):rows
      source.forEach(([y,w,d,z=0,x=0,c=color],i)=>{
        const tint=new T.Color(c)
        for(let j=0;j<n;j++){
          const a=tau*j/n,k=i*n+j,l=i*n+(j+1)%n
          const p=[x+w*sin(a),y,z+d*cos(a)]
          if((!far||fit)&&shape)shape(p,a,far?low[i]:i,tint.set(c))
          v.push(...p)
          rgb.push(tint.r,tint.g,tint.b)
          if(i)tri.push(k-n,l-n,k,l-n,l,k)
        }
      })
      const mesh=new T.BufferGeometry()
      mesh.setAttribute('position',new T.Float32BufferAttribute(v,3))
      mesh.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
      mesh.setIndex(tri)
      mesh.computeVertexNormals()
      b.geometry(mesh,far)
    }
  }
  function dot(color,x,y,z,w,h,d,angle=0,yaw=0){
    const g=new T.SphereGeometry(1,8,5).scale(w,h,d).rotateZ(angle).rotateY(yaw).translate(x,y,z)
    b.geometry(g,false,color)
    return g.attributes.position.count
  }
  function line(color,points,r){
    let count=0
    for(let i=1;i<points.length;i++)count+=b.tapered(color,points[i-1],points[i],r,r)
    return count
  }
  // Fold a ribbon through a sequence of tapered cross-sections. Trim
  // follows the garment/face instead of floating above it as a rigid box.
  function ribbon(color,rows,far=false){
    const v=[],idx=[]
    rows.forEach(([x,y,z,h,depth=0],i)=>{
      const k=i*3
      v.push(x,y-h,z,x,y,z+depth,x,y+h,z)
      if(i)for(let l=k;l<k+2;l++)idx.push(l-3,l,l-2,l-2,l,l+1)
    })
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(v,3))
    g.setIndex(idx)
    g.computeVertexNormals()
    b.geometry(g,far,color)
  }
  return {loft,dot,line,ribbon}
}

// In millimetres. Each row specifies elevation, half breadth, facial plane,
// centre of the transverse arc and occiput. The mandible has its own pitch.
// Keep 64 samples per ring so the street portrait can share this buffer.
const skull=[
 [-26,0,78,78,78],[-24,22,90,75,53],[-19,39,95,51,23],[-13,50,96,30,1],
 [-6,57,96,18,-20],[2,60,94,10,-43],[8,61,93,7,-54],[13,62,94,4,-63],
 [17,63,94,3,-70],[21,64,95,2,-75],[26,65,95,1,-78],[33,66,95,0,-81],
 [39,67,95,0,-84],[43,68,95,0,-87],[47,69,96,0,-89],[52,70,97,0,-91],
 [58,72,97,0,-94],[65,74,96,0,-96],[73,75,95,-1,-97],
 [78,75,94,-1,-98],[83,75,94,-1,-99],[88,75,95,-1,-99],[94,75,96,-1,-99],
 [101,75,97,-2,-99],[113,75,96,-3,-98],[129,73,92,-4,-94],[144,69,85,-6,-88],
 [157,62,74,-7,-80],[171,51,60,-8,-68],[184,36,39,-8,-51],[193,19,17,-8,-32],[196,0,-8,-8,-8],
]
const profile=skull.map(([y,w,f,c,b])=>[y*.001,w*.001,(f-b)*.0005,(f+b)*.0005])
const bell=(v,s)=>Math.exp(-((v/s)**2))
function features(id,short){
  const familiar=locals[id]
  const jaw=(short?1.035:.971)+(familiar?.jaw??0)*.64+(id===1||id===11?.061:0)
  const width=short?1:.962,depth=id===0?.81:id===5?.18:.88*sin(id*3)
  const alar=id===5||id===3||id===9||id===14?1.14:id===0?1.02:1
  const brow=(familiar?.brow||0)*500+(short?.8:-.6)
  return (p,a,i)=>{
    const [y,w,f,c,b]=skull[i]
    const theta=a-.48*sin(a),v=cos(theta),s=sin(theta)
    const front=max(0,v),side=s*s,low=1-smoothstep(y,0,69)
    // Broader masseter behind the mouth, cheekbones above, a rising
    // ramus in front of the ear. Width at the eyes stays registered.
    const build=width+(jaw-width)*low+.025*bell(y-68,13)-.018*bell(y-89,12)
    const x=s*w*build,u=abs(x)
    const chin=bell(y+11,16)
    const plane=c+(v<0?c-b:f-c)*v
    const contour=side*front*(12+10*low+7*chin)
    let z=plane+contour
    if(front>0){
      const gauss=(center,w)=>bell(u-center,w)
      const nose=bell(y-53,16)
      const pinched=bell(y-77,17)*gauss(13,5)
      const tip=gauss(0,11.3*alar)*bell(y-51,9.3)
      const ridge=gauss(0,10.1)*(8*nose+9*bell(y-66,24))
      const wing=gauss(11*alar,5.9)*bell(y-47,5.7)
      const lip=gauss(0,18)*bell(y-16,11)
      const crease=gauss(22,4)*bell(y-20,6)
      const eye=(y-83)-.07*(u-31)
      const socket=gauss(31,19)*bell(eye,11)
      const lid=gauss(31,13)
      // Build the bridge and alae separately so a three-quarter view
      // occludes the far inner eye. The globe sits below the brow ridge.
      z+=front*front*(
        ridge+tip*(9.6+depth)+wing*9.4-1.4*pinched
        -3.2*gauss(9*alar,3.8)*bell(y-43,2.4)
        -2.2*gauss(18*alar,3.5)*bell(y-47,6)
        +2.6*gauss(0,5)*bell(y-42,5)
        +1.4*gauss(4,2.1)*bell(y-31,7)
        +4.6*lip+2.7*gauss(5,14)*bell(y-21,3.1)
        +2.9*gauss(0,15)*bell(y-13,3.3)-1.9*gauss(0,20)*bell(y-17,1.9)
        -2.4*crease-1.8*gauss(0,20)*bell(y-4,4)+depth*chin*gauss(0,21)
        -5.7*socket+lid*(5.2*bell(eye,4.7)-1.7*bell(eye-6,2.7))
        +(3.1+brow)*gauss(30,21)*bell(y-98,9.7)
        +4.3*gauss(43,19)*bell(y-66,12)-2.4*gauss(46,14)*bell(y-32,15)
        -1.7*gauss(18+.42*(43-y),3.7)*bell(y-35,12))
    }
    const lift=(1-front)*low*(6+5*bell(y+8,18))+2.7*side*low
    p[0]=x*.001
    p[1]=(y+lift+(short?0:3.1)*low+sin(id*1.7+1)*s*.92*bell(y-65,50))*.001
    p[2]=z*.001
  }
}

// Ear lobule, folded helix and recessed concha in a single connected shell.
// The softly shaded rim replaces the stacked spheres and tube segments.
function pinna(b,s,skin,short){
  const v=[],idx=[],tints=[],n=16
  const base=(short?72:69),colour=new T.Color(skin)
  const rings=[[.92,-4,.71],[1,4,.77],[.89,7.3,.96],[.72,6,.64],[.56,7.5,.87],[.37,4,.49],[0,2,.31]]
  for(const [i,[r,k,shade]] of rings.entries())for(let j=0;j<n;j++){
    const a=tau*j/n,t=sin(a)*r,u=cos(a)*r
    const tragus=bell(u-.46,.22)*bell(t+.19,.19)
    const fold=bell(u+.27-.41*t,.19)*bell(t-.31,.42)
    const x=base+k-5.8*u+2.6*t-1.6*t*t+4.4*tragus+1.6*fold
    const y=68+27.1*t+1.6*u
    const z=2+15*u*(1+.27*t)-5.8*t
    v.push(s*x*.001,y*.001,z*.001)
    const m=shade*(.78+.12*t+.091*u+.33*tragus+.14*fold-.3*bell(u+.46,.19)*bell(t-.33,.29))
    tints.push(colour.r*m*1.07,colour.g*m*.88,colour.b*m*.84)
    if(i){
      const a=i*n+j,l=i*n+(j+1)%n
      idx.push(a-n,l-n,a,l-n,l,a)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  geo.setIndex(idx);geo.computeVertexNormals();b.geometry(geo,false)
  return v.length/3
}

function portrait(b,skin,short,index,guest,identity){
  const {loft,dot,line,ribbon}=atelier(b)
  const hair=({huang:0xd3dadf,trump:0xe9d2a3,musk:0x442d22})[guest]??locals[index]?.hair??(index===3?0x695a4c:index===2?0x281e1b:short?0x352420:0x613b2b), shine=({huang:0xf3f4f4,trump:0xfff2d4,musk:0x725441})[guest]??locals[index]?.gloss??(index===2?0x382622:short?0x4c322a:0x84523a)
  const blush=short?0x995944:0xcc8d70,shade=short?0x814939:0xab6d56
  // The guest models retain the original rings, profile and UVs.
  const face=guest?[
    [-.021,0,0,.053,0,shade],[-.016,.031,.039,.045,0,blush],
    [-.008,.043,.059,.034],[.001,short?.057:.049,.071,.021],
    [.009,.062,.077,.014],[.017,.066,.081,.013],
    [.021,.067,.083,.012],[.025,.068,.084,.012],[.029,.07,.086,.009],
    [.038,.072,.089,.006],[.043,.073,.09,.005],[.047,.075,.091,.005],
    [.052,.076,.092,.005],[.056,.077,.094,.004],[.061,.079,.096,.002],
    [.067,.079,.095,.001],[.073,.078,.094,.001],[.078,.078,.093,.001,0,blush],
    [.084,.078,.095,.001],[.092,.079,.098,.001],[.101,.079,.098,.001],
    [.117,.079,.098,-.001],[.154,.075,.088,-.005],
    [.171,.064,.073,-.006],[.185,.047,.055,-.007],[.193,.029,.035,-.007],[.197,0,0],
  ]:profile
  const sections=64
  const bridge=[0,0,0,0,0,0,0,0,0,1,7,17,20,16,12,10,8,7,5,2,0]
  const socket=[0,0,0,0,0,0,0,0,0,0,0,.7,1.3,1.8,1.6,-.6,-2.8,-3.2,-1.7,1.2,.9]

  loft(skin,face,guest?[0,3,14,21,face.length-1]:[0,4,18,26,31],sections,!guest?features(index,short):(p,a,i)=>{
    const theta=a-.56*sin(a), front=max(0,cos(theta)),[y,w,d,z=0]=face[i]
    p[0]=w*sin(theta)
    p[2]=z+d*cos(theta)
    if(i===0){
      if(index!==0){p[1]-=.006;p[2]+=.006}
      return
    }
    if(index!==0&&index!==5){
      const chin=1-smoothstep(y,.018,.065)
      const cheek=Math.exp(-(((y-.055)/.015)**2))
      const temple=Math.exp(-(((y-.088)/.013)**2))
      p[0]*=1+chin*(guest==='musk'?.076:guest==='trump'?.084:guest==='huang'?-.028:0)+cheek*.023-temple*.014
      p[2]+=front*(.003*cheek*sin(theta)**2+.002*temple+(guest==='trump'?.003*chin:0))
    }
    const x=abs(p[0])*1000
    const gauss=(center,width)=>Math.exp(-(((x-center)/width)**2))
    const nose=(bridge[i]||0)*gauss(0,i===12?9:8)
    const wing=(i===11||i===12?7:i===10||i===13?3:0)*gauss(11,5)
    const mouth=(i===5?4:i===7?3:i===4?-2:i===6?1:0)*gauss(0,17)
    const orbital=(socket[i]||0)*gauss(32,19)
    p[2]+=smoothstep(front,0,.4)*.001*(nose+wing+mouth+orbital)+.012*front*sin(theta)**2
    const jaw=1-smoothstep(y,.018,.05)
    p[0]*=1+(short?.03:-.042)*jaw
    p[1]+=.008*jaw*(1-front)**2
    {
      // Sculpt in anatomical coordinates. The jaw rises toward the ear,
      // with the lower lip and chin well forward of the neck.
      const narrow=short?.977:.96
      const temple=smoothstep(y,.078,.134)
      const lower=1-smoothstep(y,-.012,.076)
      p[0]*=1-(1-narrow)*(1-temple)-.024*jaw
      if(guest){
        // Keep the eye spacing while varying the brow, jowls, chin and nasal bridge.
        const ridge=gauss(0,13)*Math.exp(-(((y-.055)/.022)**2))
        const jowl=Math.exp(-(((y-.025)/.023)**2))
        if(guest==='trump'){
          p[0]*=1+.017*jowl
          p[1]-=.003*jowl*(1-front)
          p[2]+=front*(.006*ridge+.004*gauss(26,22)*Math.exp(-(((y-.089)/.012)**2)))
        }else if(guest==='huang'){
          p[0]*=1+.028*Math.exp(-(((y-.058)/.018)**2))-.028*jaw
          p[2]-=.005*front*ridge
        }else{
          p[2]+=front*(.005*lower+.003*ridge)
          p[1]-=.004*lower
        }
      }
      if(index!==0){
        p[1]-=lower*(index===5?.004:.01)
        p[1]+=.009*(1-front)*jaw
        if(i===1){p[1]-=.0025;p[0]*=1.08}
        // Smooth the transition from the cheekbone into the masseter.
        p[0]*=1-.03*Math.exp(-(((y-.063)/.017)**2))+.033*Math.exp(-(((y-.018)/.02)**2))
      }
      const lid=gauss(31,14),light=gauss(40,23)
      const yy=(y-.075)*1000
      const arc=yy-.0018*(x-31)**2
      const plane=front*front
      p[2]+=plane*(
        .006*lower+.003*gauss(0,19)*Math.exp(-(((y-.002)/.011)**2))
        +.004*light*Math.exp(-(((y-.056)/.012)**2))
        +.002*lid*Math.exp(-((arc/4.5)**2))
        -.0018*lid*Math.exp(-(((arc-6)/3)**2))
        +.0019*lid*Math.exp(-(((arc-12)/4)**2))
        +.003*gauss(0,10)*Math.exp(-(((y-.048)/.009)**2))
        -.002*gauss(0,9)*Math.exp(-(((y-.034)/.005)**2)))
      // Taper the lower rear cranium into the neck.
      if(y<.066&&p[2]<0)p[2]*=1-.28*(1-smoothstep(y,.012,.066))
    }
  })
  let locksStart=face.length*sections
  for(const s of [-1,1]){
    if(!guest){
      locksStart+=pinna(b,s,skin,short)
      if(!short)locksStart+=dot(0xe4c88c,s*.073,.043,.006,.0033,.004,.0033)
    }else{
      // Ear with a recessed concha and curved rim.
      const ear=index===5?.01:index===0?.001:.002
      locksStart+=dot(skin,s*(.073+ear),.065,-.004,.012,.029,.016,-s*.17)
      const helix=new T.TorusGeometry(1,.21,5,14,4.84)
        .rotateZ(-.32).scale(.011,.02,.012).rotateY(-s*1.25)
        .rotateZ(-s*.18).translate(s*(.0805+ear),.067,-.004)
      b.geometry(helix,false,new T.Color(skin).multiplyScalar(.86))
      locksStart+=helix.attributes.position.count
      locksStart+=dot(new T.Color(skin).multiplyScalar(.46),s*(.081+ear),.067,-.002,.0033,.015,.008,-s*.16)
      locksStart+=dot(skin,s*(.084+ear),.061,.005,.003,.006,.005)
      locksStart+=line(new T.Color(skin).multiplyScalar(.64),[[s*(.084+ear),.049,-.004],[s*(.086+ear),.055,-.008],[s*(.087+ear),.069,-.01],[s*(.088+ear),.077,-.002],[s*(.087+ear),.075,.005]],.00155)
      if(!short&&index!==0)locksStart+=dot(0xe4c88c,s*.081,.041,.004,.004,.005,.004)
    }
  }
  // Spectacles are baked into the near face. The clear pair is open
  // inside the rim, so the portrait can blink without transparent sorting.
  if(index===1||index===2){
    const dark=index===1,frame=dark?0x29231f:0x5b3931
    const points=[],indices=[],rgb=[]
    function vertex(x,y,z,c){
      points.push(x,y,z)
      rgb.push(...new T.Color(c).toArray())
    }
    for(const side of [-1,1]){
      const start=points.length/3
      for(let j=0;j<20;j++){
        const a=tau*j/20,x=.033+.028*cos(a),y=.083+.018*sin(a)+.0016*cos(a)
        for(const t of [1,.922]){
          vertex(side*(.033+(x-.033)*t),.083+(y-.083)*t,.114-.31*x,
            j===2||j===3?0x917456:frame)
        }
        const k=start+j*2,l=start+(j+1)%20*2
        indices.push(k,l,k+1,k+1,l,l+1)
        if(dark&&j>0&&j<19)indices.push(start+1,k+1,l+1)
        if(dark){
          const c=new T.Color(y>.082?0x40525c:y>.073?0x303d42:0x2a2926)
          c.toArray(rgb,rgb.length-3)
        }
      }
      locksStart+=line(frame,[[side*.061,.086,.095],[side*.077,.089,.056],[side*.078,.093,-.012]],.00135)
    }
    locksStart+=line(frame,[[-.007,.085,.112],[0,.087,.113],[.007,.085,.112]],.00135)
    const glasses=new T.BufferGeometry()
    glasses.setAttribute('position',new T.Float32BufferAttribute(points,3))
    glasses.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    glasses.setIndex(indices)
    glasses.computeVertexNormals()
    b.geometry(glasses,false)
    locksStart+=points.length/3
  }
  if(index===7||index===12){
    // Cropped hair with a visible nape and temples below a close-fitting cap.
    loft(hair,[[.005,.047,.044,-.05],[.033,.079,.062,-.045],[.07,.086,.073,-.032],
      [.119,.089,.092,-.018],[.153,.069,.069,-.01]],[0,2,4],22,
      (p,a,i,tone)=>{
        p[1]+=.032*max(0,cos(a))
        tone.multiplyScalar(.87+.22*sin(8*a+.6*i))
      })
    const cap=index===7?0x99512f:0x594634
    loft(cap,[[.096,.088,.106,-.006],[.101,.093,.11,-.006],[.128,.096,.112,-.007],
      [.163,.093,.109,-.008],[.194,.077,.089,-.011],[.215,.041,.045,-.009],[.219,0,0,-.009]],
      [0,2,4,6],26,(p,a,i,tone)=>{
        p[1]+=(i<4?.021:0)*cos(a)
        tone.multiplyScalar((i===1?.74:1)*(.94+.1*cos(6*a)))
      })
    loft(cap,[[.099,.091,.111,-.006],[.105,.097,.116,-.005],[.138,.096,.115,-.004],[.141,.089,.109,-.004]],
      null,32,(p,a,i,tone)=>{p[1]+=.014*cos(a);tone.multiplyScalar(.83+.17*cos(16*a))})
  }else if(index===3){
    loft(0x52575a,[[.116,.086,.102,-.006],[.123,.094,.108,-.008],[.142,.1,.115,.005],[.177,.095,.102,.002],[.207,.065,.076,-.023],[.214,0,0,-.026]],[0,2,4,5],20,
      (p,a,i,tone)=>{p[1]-=i<4?.012*Math.cos(a):0;tone.multiplyScalar(.87+.12*Math.sin(6*a))})
    dot(0x383c3a,0,.112,.105,.095,.009,.052)
    loft(hair,[[.008,.054,.04,-.055],[.058,.083,.061,-.049],[.127,.084,.066,-.04]],[0,1,2],16)
  }else if(guest){
    guestHair({line,loft},guest,hair,shine)
  }else groom(b,loft,identity.style,hair,shine,identity.skinAge,skull,short,skin)
  return [face.length*sections,locksStart]
}

function hand(b,skin,s,carry){
  const {loft,line}=atelier(b)
  // Palm faces the leg. Knuckles are distributed along the depth axis,
  // with the thumb angled across them and fingers curled around the grip.
  loft(skin,[[-.342,0,0,.005],[-.333,.016,.035,.005],[-.302,.023,.041,.006],[-.272,.022,.029,.003],[-.246,.02,.026]], [0,2,4],12,(p,a,i,tone)=>{
    p[0]+=s*.004*sin(a)*cos(a)
    if(i===1)p[1]-=.006*cos(a)
    if(i===1||i===4)tone.multiplyScalar(.74)
  })
  for(let f=0;f<4;f++){
    const z=.032-f*.018, len=[.065,.071,.066,.052][f],curl=carry?.031:.015+f*.005
    const base=[0,-.321,z], knuckle=[s*.004,-.322-len*.41,z],mid=[-s*curl*.37,-.321-len*(carry?.64:.84),z-.002]
    const tip=[-s*curl,-.321-len*(carry?.38:1),z-.003]
    b.tapered(skin,base,knuckle,.009,.008)
    b.tapered(skin,knuckle,mid,.008,.007)
    b.tapered(skin,mid,tip,.007,.005)
  }
  b.tapered(skin,[-s*.008,-.286,.021],[-s*.027,-.316,.043],.014,.01)
  b.tapered(skin,[-s*.027,-.316,.043],[-s*.033,-.342,.03],.01,.008)
  if(carry){
    const c=0x774832
    loft(c,[[-.673,0,0],[-.67,.068,.168],[-.605,.071,.17],[-.465,.056,.144,0,0,0x956445],[-.456,.042,.137,0,0,0x583524],[-.457,0,0]], [0,1,4,5],12)
    for(const side of [-1,1]){
      line(0x502f23,[[side*.037,-.47,-.073],[-.014,-.344,-.045],[-.014,-.344,.045],[side*.037,-.47,.073]],.007)
    }
    b.band(0xb68f55,.062,-.505,0,.005,.021,.042)
  }
}

// A few irregular tension lines in the near mesh suggest cloth bunching
// near flexion points. Baked once at rig assembly, never on a frame tick.
function folds(p,a,i,tone,s,amount){
  const fold=sin(4*a+i*1.4+s)+.45*sin(5*a-i*.8)
  const amountM=amount*fold
  p[0]+=amountM*sin(a)
  p[2]+=amountM*cos(a)
  p[1]+=amount*(1.9*sin(a+i*.6)+cos(2*a+s))
  tone.multiplyScalar(1+amountM*36)
}

export function commuterRig(bone,body,index,guest,tailor=false,identity=outfitProfile(index,guest)){
  const stitched=bone=>({...atelier(bone,!guest),line:piping(bone)})
  const local=guest?looks[guest]:locals[index],short=!!guest||closeCut(index)
  const skin=guest?local.skin:skinTone[identity.face]
  const coat=local?.coat??(short?0x475850:0x785348),shade=local?.shade??(short?0x303935:0x56372e)
  const cloth=local?.cloth??(short?0x364253:0x292a34)
  const seam=short?0x556359:0x90614b
  const boot=short?0x393336:0x49332b,sole=short?0xbfb5a2:0x251e23
  const hem=local?.hem??(short?-.066:-.108)
  body.scale.set(short?1.035:.89,short?1.054:.999,short?1:.946)
  if(local)body.scale.set(...local.scale)
  if(index===11)body.scale.set(1.13,.983,1.17)
  const torso=bone(body,0,.91),{loft,line,ribbon}=atelier(torso)
  if(tailor)jacketShape({loft,line:piping(torso),ribbon},coat,shade,index)
  else panels(torso,stitched(torso),index,!short,coat,shade,hem,!guest)
  if(!guest)details(torso,stitched(torso),index)
  if(!guest){
    const from=torso.vertexCount(),streetFrom=torso.vertexCount(true)
    // Sternomastoid bands run back towards the ear, diverging from the
    // collar notch. Let the nape overlap the skull during head turns.
    loft(skin,[[.438,.104,.076,-.013],[.472,.082,.07,-.009],[.494,.069,.061,-.006],
      [.511,.057,.055,-.002],[.528,.054,.054,.001],[.541,.053,.055,.003],
      [.557,.052,.056,.005],[.574,.053,.056,.006],[.592,.056,.058,.007],[.612,.058,.061,.01]],
      [0,2,4,7,9],22,(p,a,i,tone)=>{
        const front=max(0,cos(a)),t=(p[1]-.49)/.1
        const tendon=bell(abs(Math.atan2(sin(a),cos(a)))-.31-1.10*t,.16)
        const throat=front**8*bell(t-.5,.16)
        const radial=.0048*tendon+.0036*throat
        p[0]=(p[0]+sin(a)*radial)*(short?1.043:.91)
        p[2]+=cos(a)*radial-.003*max(0,t-.65)
        tone.multiplyScalar((.84+.24*tendon+.092*throat)*(1-.44*front*smoothstep(t,.22,.78)))
      })
    torso.node.skinSpan=[from,torso.vertexCount()]
    torso.node.streetSkin=[streetFrom,torso.vertexCount(true)]
  }else loft(skin,[[.447,.099,.074,-.012],[.475,.081,.069,-.009],[.497,.062,.059,-.004],[.533,.051,.056,.001],[.568,.058,.059,.006],[.607,.063,.067,.012]],
    [0,2,4,5],20,(p,a,i,tone)=>{
      const tendon=Math.exp(-(((abs(sin(a))-.56-.074*i)/.135)**2))*max(0,cos(a))
      p[2]+=.005*tendon+.0039*max(0,cos(a))**4*max(0,1-abs(i-3))
      tone.multiplyScalar((.86-.48*max(0,cos(a))*smoothstep(i,1,4))*(.87+.37*tendon))
    })
  if(guest)jacket(torso,atelier(torso),guest)
  else if(local){
     if(index===5)oxford(torso,stitched(torso),coat,shade)
     else tailored(torso,atelier(torso),index)
     if(index===0)collar(atelier(torso),torso)
  }
  else if(short){
    // Work jacket over rib-knit jumper with patch pockets and raised collar.
    loft(0xd2c4a4,[[.34,.016,.031,.107],[.436,.062,.047,.085],[.491,.082,.083,.018],[.507,.076,.076,.008],[.51,0,0]], [0,2,4],24,(p,a,i,tone)=>{
      if(i===2||i===3){
        p[1]+=.005*sin(a*2)
        tone.multiplyScalar(.88+.1*cos(12*a))
      }
    })
    line(0xa69878,[[0,hem+.01,.17],[0,-.013,.155],[0,.068,.124],[0,.14,.12],[0,.312,.144],[0,.37,.139]],.0035)
    for(const s of [-1,1]){
      const side=rows=>rows.map(([x,...row])=>[s*x,...row])
      ribbon(shade,side([[.04,.251,.139,.054],[.096,.25,.124,.05,.003],[.141,.249,.1,.047]]))
      ribbon(0x56655c,side([[.037,.29,.145,.013],[.096,.286,.131,.021,.005],[.145,.29,.105,.013]]))
      // Slanted collar meets the zipper and wraps toward the shoulder.
      ribbon(seam,side([[.008,.364,.144,0],[.054,.423,.133,.056,.005],[.076,.465,.104,.051,.016],[.132,.434,.084,0]]))
      torso.band(0xa8895d,s*.091,.286,.137,.009,.009,.004)
      // Preserve the single simple collar tab only on the far mesh.
      torso.geometry(new T.BoxGeometry(.054,.133,.018).rotateZ(-s*.52).translate(s*.076,.447,.113),true,coat)
      line(shade,[[s*.094,.05,.106],[s*.132,-.021,.12]],.006)
      line(0x617469,[[s*.099,.05,.106],[s*.137,-.021,.12]],.002)
      line(0x37493f,[[s*.060,.37,.132],[s*.127,.383,.108],[s*.189,.369,.068]],.003)
    }
  }else{
    // Shaped peacoat, double row of horn buttons and wrapped wool scarf.
    for(const s of [-1,1]){
      ribbon(seam,[[s*.031,.26,.14,0],[s*.07,.351,.138,.081,.009],[s*.123,.413,.107,.041,.008],[s*.159,.389,.087,0]])
      ribbon(0x865947,[[s*.074,.424,.13,0],[s*.116,.45,.109,.037,.006],[s*.151,.471,.075,0]])
      for(const [y,z] of [[.186,.161],[.089,.16],[-.008,.178],[-.11,.204]])
        torso.band(0x33262a,s*.053,y,z-.004,.015,.015,.023)
      line(shade,[[s*.089,.048,.145],[s*.136,-.042,.159]],.006)
      // Piped welt and coat opening.
      line(0x9a6e57,[[s*.094,.049,.147],[s*.141,-.042,.157]],.002)
      if(s===1)line(shade,[[.066,.29,.164],[.067,.142,.155],[.07,.049,.159],[.077,-.036,.182],[.086,-.128,.195]],.003)
    }
    loft(0x223946,[[.405,.076,.086,.047],[.44,.107,.116,.023],[.47,.137,.125,.01,0,0x354e60],[.498,.139,.126,.003],[.51,.128,.109,.004,0,0x425d6a],[.55,.103,.099],[.555,0,0]], [0,2,5,6],18,(p,a,i,tone)=>{
      if(i<6)p[1]+=.018*sin(a+.45*i)
      if(i===3)tone.multiplyScalar(.72)
    })
    // A folded scarf tail tucked under the wrap.
    torso.geometry(new T.BoxGeometry(.085,.273,.022).rotateZ(-.19).translate(-.046,.33,.15),true,0x354e60)
    loft(0x354e60,[[.18,0,0,.142,-.068],[.182,.043,.01,.142,-.068],[.265,.046,.017,.147,-.053],[.391,.044,.019,.15,-.034],[.466,.033,.016,.12,-.029],[.467,0,0,.12,-.029]],null,16,(p,a,i,tone)=>{
      if(i<4)p[2]+=.029
      if(i>0&&i<5){
        p[2]+=.004*sin(6*a)
        p[1]-=sin(a)*.01
        tone.multiplyScalar(.9+.22*sin(6*a))
      }
    })
    for(const y of [.208,.221])ribbon(0xb98756,[[-.107,y+.01,.174,.002],[-.086,y+.005,.188,.002],[-.062,y,.192,.002],[-.037,y-.005,.187,.002],[-.023,y-.009,.175,.002]])
  }
  const trunk=torso.finish(),head=bone(trunk,0,guest?.554:.56,guest?.026:.025)
  const areas=portrait(head,skin,guest||closeCut(identity.face),guest?4:identity.face,guest,identity)
  if(guest){
    const w=guest==='trump'?1.105:guest==='huang'?1.005:1.04
    head.node.scale.set(w/local.scale[0],1.075/local.scale[1],1.045/local.scale[2])
  }
  else if(local){
    head.node.scale.set((index===1?1.05:1)/local.scale[0],(index===3?1.06:1)/local.scale[1],1/local.scale[2])
    if(index===3)head.node.position.y-=.013
    if(index===5){head.node.position.y+=.007;head.node.scale.y*=.95}
  }
  if(!guest&&index!==0){
    head.node.scale.x*=1.034
    head.node.scale.y*=1.035
    head.node.scale.z*=1.023
  }
  const limbs=[-1,1].map(s=>{
    const thigh=bone(body,s*(tailor?.093:index===11?.098:.089),.91)
    trouserTop(stitched(thigh),cloth,s,index)
    const knee=bone(thigh.finish(),0,-.418)
    trouserLeg(stitched(knee),cloth,s,index)
    const foot=bone(knee.finish(),0,-.412)
    atelier(foot).loft(boot,[[-.074,0,0,.048,0,sole],[-.073,.056,.128,.048,0,sole],[-.052,.059,.132,.048,0,sole],[-.051,.059,.132,.048],[-.033,.059,.123,.048],[-.016,.057,.098,.024],[.011,.052,.072],[.065,.047,.057],[.066,0,0]], [0,1,4,7,8],16,(p,a,i,tone)=>{
      // Broader, asymmetrical toe box, narrower heel and raised toe tip.
      if(i>0&&i<7){
        const toe=max(0,cos(a))
        p[0]=p[0]*(.93+.37*toe)-s*.008*toe
        p[1]+=.009*toe**8*(i>4?.12:1)
        if(i===4)tone.multiplyScalar(1.37)
        if(i===6)p[2]*=cos(a)<0?.83:1
      }
    })
    if(short)trainer(stitched(foot),s,index)
    else for(let k=0;k<3;k++){
      const y=.01-.007*k,z=.084+k*.013
      atelier(foot).ribbon(0xb9ae9d,[[-.038,y-.003,z-.02,.002],[0,y,z,.0025],[.038,y-.003,z-.02,.002]])
    }
    const arm=bone(trunk,s*(tailor?.189:index===11?.206:.187),tailor?.407:.42)
    if(![1,5].includes(index))shoulder(stitched(arm),coat,shade,s,index)
    else atelier(arm).loft(coat,[[-.338,0,0],[-.321,.047,.048],[-.294,.056,.063],[-.264,.062,.066],[-.25,.06,.062],[-.131,.067,.077],[-.031,.076,.086],[.022,.069,.074,0,-s*.01],[.052,.046,.051,0,-s*.033],[.066,0,0,0,-s*.052]], [0,1,6,8,9],14,(p,a,i,tone)=>{
      if(index===0){
        p[0]*=.978
        p[2]*=1.014
        tone.multiplyScalar((.97+.1*sin(a*5+i)+.09*cos(2*a-i*.74))*(i===4?.811:1))
      }
      if(index===5){
        p[0]*=i>=5?.902:.85;p[2]*=i>=5?.936:.85
        if(i>=6){p[0]-=s*.006;p[1]-=.011*s*sin(a)}
      }
      if(index===1&&i<=2)tone.set(skin)
      if(index===1&&i===3)tone.set(shade)
      // Blend the deltoid into the fabric yoke rather than a ball cap.
      if(i>=5){
        p[0]-=s*(short?.003:.017)
        if(i<=8)p[1]-=s*sin(a)*(i===8?.011:.019)
        if(i>=8)p[1]-=.011
        p[0]*=short?.988:.91
      }
      if(i>0&&i<=7){
        folds(p,a,i,tone,s,i<5?.005:.003)
        if(i<=4)p[1]+=.016*sin(a+s*.3)
        if(i===5)p[1]+=.036*sin(a-.7)
      }
      if(i===3||i===1)tone.multiplyScalar(.86)
      if(i===2){p[0]*=1.04;p[2]*=1.04}
    })
    const elbow=bone(arm.finish(),0,-.294)
    if(index===5){
      forearm(atelier(elbow),skin,s,.78)
      if(!guest){elbow.node.bareCount=elbow.vertexCount();elbow.node.streetBareCount=elbow.vertexCount(true)}
      atelier(elbow).loft(coat,[[-.142,.052,.054,0,0,shade],[-.135,.059,.059],[-.104,.061,.064],[-.092,.057,.063,0,0,shade],[-.067,.064,.071],[.041,.061,.069]], [0,2,5],12,(p,a,i,tone)=>{
        p[1]+=.006*sin(3*a+i*.57);p[0]*=.94;p[2]*=.96
        if(i===1||i===4)tone.multiplyScalar(.94)
      })
    }else if(index===1)forearm(atelier(elbow),skin,s)
    else sleeve(stitched(elbow),coat,shade,s,index)
    if(index===0){
       const {line,ribbon}=atelier(elbow)
       line(0x1d343c,[[.046*s,-.199,.015],[.055*s,-.13,.019],[.054*s,-.081,.026],[.057*s,-.036,.022]],.0024)
       for(let j=0;j<3;j++)ribbon(0x46656b,[[-.038,-.189+j*.015,.029,.001],[0,-.183+j*.014,.054,.0018],[.039,-.161+j*.012,.029,.001]])
       if(s<0)elbow.band(0x9a8358,-.045,-.234,.002,.009,.017,.024)
    }
    const sleeveCount=index===0&&s>0?elbow.indexCount():0
    const handStart=elbow.vertexCount()
    if(!guest)elbow.node.streetHand=index===1?0:elbow.vertexCount(true)
    if(index!==11||s<0)relaxedHand(atelier(elbow,false,!guest&&index!==0),skin,s)
    else hand(elbow,skin,s,index===11&&s===1)
    if(!guest)elbow.node.skinSpan=[index===1?0:handStart,elbow.vertexCount()]
    const joints={s,sleeveCount,hip:thigh.node,knee:knee.node,foot:foot.finish(),arm:arm.node,elbow:elbow.finish()}
    if(!guest&&(index!==11||s<0))handShape(joints,handStart)
    return joints
  })
  const face=head.finish()
  if(!guest){
    // Ease shirt and sleeve widths independently. The elbow, wrist and
    // bag anchors keep the same length and the same inspection hand range.
    const build=index===5?1.008:!short?.826:index===1?.966:.938
    for(const l of limbs){
      // Shape the sleeve itself. Scaling the shoulder joint also scales
      // its children, which breaks the visor, grip and reach solvers.
      const sleeve=l.arm.children.find(m=>m.isMesh)
      for(const far of [true,false]){
        l.arm.detail(far)
        sleeve.geometry.scale(build,1,build)
      }
      l.arm.position.x*=index===5?.965:!short?.961:1
      l.arm.position.y-=index===5?.019:!short?.022:index===0?.009:.014
      l.hip.scale.x=index===11?1.12:index===5?1.073:1
    }
    if(index===5){body.scale.x=.949;face.scale.x*=.844/.949}
  }
  if(!local)face.scale.set(short?1:.964,1.035,short?1.02:.96)
  if(identity.dye){
    body.scale.x*=identity.breadth
    body.scale.y*=identity.height
    face.scale.x/=identity.breadth
    face.scale.y/=identity.height
    dyeGarment(trunk,identity.dye)
    for(const l of limbs){
      dyeGarment(l.arm,identity.dye,true)
      if(![1,5].includes(index))dyeGarment(l.elbow,identity.dye,true)
    }
  }
  dress(trunk,limbs,face,short,...areas,guest||index,identity)
  return {trunk,limbs,head:face,skin}
}

// Decelerate on approach; rotate in place before walking away. Do not
// modify game headings during actions, or any of the player's controls.
export function sidewalk(p,player,d,dt,advance,boxes){
  const at=x=>p.direction*((p.walkZ?p.z:x)-p.home[p.walkZ?1:0])
  if(at(p.x)>=p.route-.02)p.direction*=-1
  const sees=p.guest||!p.mind||p.mind.noticed
  const stop=d<(sees?2.16:1.04)
  const desired=stop?atan2(player.x-p.x,player.z-p.z):p.walkZ?(p.direction>0?0:PI):p.direction*PI/2
  const delta=wrap(desired-p.angle)
  const turn=clamp(delta,-3.65*dt,3.65*dt)
  p.angle+=turn
  p.pivot+=abs(turn)
  const s=1-Math.exp(-dt*12)
  p.turn+=(clamp(delta*1.25,-1,1)-p.turn)*s
  const speed=stop?0:(p.walkSpeed||1.12+.18*cos(p.home[0]))*smoothstep(d,sees?2.08:1.01,sees?2.76:1.34)*(1-smoothstep(abs(delta),.08,.85))
  const dx=p.direction*min(speed*dt,max(0,p.route-at(p.x)))
  const oldX=p.walkZ?p.z:p.x,heading=p.angle
  advance(p,p.walkZ?0:dx,p.walkZ?dx:0,boxes,dt)
  p.angle=heading
  if(abs(dx)>.0001&&oldX===(p.walkZ?p.z:p.x))p.direction*=-1
}

export function weigh(p){
  const gait=p.studyBlend
  const phase=p.stride*tau/(3.25*strideMeters)
  const turn=abs(p.turn)
  const drop=.009+(.072+.012*cos(phase*2))*gait+.015*turn
  p.body.position.y=-drop*p.body.scale.y
  // Small lateral transfer over the support leg; avoid rotating the
  // pelvis out from under a grounded shoe.
  p.trunk.position.x=.018*gait*sin(phase)+.008*(1-gait)*p.stance
  p.trunk.rotation.y+=.06*p.turn
  p.trunk.rotation.z+=.015*gait*sin(phase)
  for(const {s,hip,knee,foot} of p.limbs){
    const target=footTarget(p.stride/3.25,s)
    const shift=.032*s*(1-gait)
    const ahead=target.ahead*gait/p.body.scale.z+shift
    const lift=gait*target.lift + turn*.047*max(0,s*sin(4*p.pivot))
    const leg=solveLeg(ahead,.91-drop-.074-lift,target.pitch*gait)
    hip.rotation.x=leg.hip
    hip.rotation.y*=1-gait
    knee.rotation.x=leg.knee
    foot.rotation.x=leg.ankle
  }
}

