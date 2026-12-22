import {piping,jacketShape,trouserTop,trouserLeg,shoulder,sleeve,trainer,relaxedHand} from './central/fitting.js'
import {curls,collar,neck} from './central/avatar.js'
import { looks, jacket, guestHair } from './cameos.js'
import { locals, tailored, forearm } from './station-locals.js'
import {dress,closeCut} from './commuter-finish.js'
import * as T from 'three'
import { strideMeters, footTarget, solveLeg } from './pedestrian-study.js'

const {sin,cos,PI,abs,min,max,atan2} = Math
const {clamp,smoothstep}=T.MathUtils
const tau=2*PI
const wrap=a=>atan2(sin(a),cos(a))

// Mesh tools: taper a garment or a sculpted profile across horizontal
// sections. Width, depth and offset are local half-extents in metres.
// All trim merges into the bone mesh; no per-button/finger draw calls.
function atelier(b){
  function loft(color,rows,low=[0,1,rows.length-2,rows.length-1],sides=12,shape=null){
    for(const far of [false,true]){
      if((far&&!low)||(!far&&!sides))continue
      const n=far?6:sides, v=[],tri=[],rgb=[]
      const source=far?low.map(i=>rows[i]):rows
      source.forEach(([y,w,d,z=0,x=0,c=color],i)=>{
        const tint=new T.Color(c)
        for(let j=0;j<n;j++){
          const a=tau*j/n,k=i*n+j,l=i*n+(j+1)%n
          const p=[x+w*sin(a),y,z+d*cos(a)]
          if(!far&&shape)shape(p,a,i,tint.set(c))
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
  function ribbon(color,rows){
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
    b.geometry(g,false,color)
  }
  return {loft,dot,line,ribbon}
}

function avatarLift(y){
  return .011*smoothstep(y,-.018,.085)*(1-smoothstep(y,.085,.155))
}

function portrait(b,skin,short,index,guest){
  const {loft,dot,line,ribbon}=atelier(b)
  const hair=({huang:0xd3dadf,trump:0xe9d2a3,musk:0x442d22})[guest]??locals[index]?.hair??(index===3?0x695a4c:index===2?0x281e1b:short?0x352420:0x613b2b), shine=({huang:0xf3f4f4,trump:0xfff2d4,musk:0x725441})[guest]??locals[index]?.gloss??(index===2?0x382622:short?0x4c322a:0x84523a)
  const blush=short?0x995944:0xcc8d70,shade=short?0x814939:0xab6d56
  // Single skin surface. The nose crest, philtrum, lips and cheek planes
  // share vertices with the surrounding face. Allocate more arcs to the front.
  const face=[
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
  ]
  if(index===5)face.splice(22,0,[.13,.078,.096,-.003],[.143,.077,.093,-.004],[.149,.076,.091,-.005])
  function arvinProfile(y){
    return -.013+.032*smoothstep(y,-.02,.08)-.015*smoothstep(y,.098,.194)
  }
  const sections=64
  const bridge=[0,0,0,0,0,0,0,0,0,1,7,17,20,16,12,10,8,7,5,2,0]
  const socket=[0,0,0,0,0,0,0,0,0,0,0,.7,1.3,1.8,1.6,-.6,-2.8,-3.2,-1.7,1.2,.9]

  loft(skin,face,[0,3,14,21,face.length-1],sections,(p,a,i)=>{
    const theta=a-.56*sin(a), front=max(0,cos(theta)),[y,w,d,z=0]=face[i]
    p[0]=w*sin(theta)
    p[2]=z+d*cos(theta)
    if(index===5){
      // Lengthen the lower face, leave room for the eyes below the brow.
      p[0]*=1.055+.028*(1-smoothstep(y,.018,.062))+.018*Math.exp(-(((y-.06)/.018)**2))
      p[1]+=arvinProfile(y)
      p[2]+=.004*front+.002*front*Math.exp(-(((y-.021)/.02)**2))
    }
    if(index===1)p[0]*=1+.07*(1-smoothstep(y,.018,.062))
    if(index===2)p[0]*=1+.035*Math.exp(-(((y-.055)/.023)**2))
    if(!guest&&index===4&&i<14)p[0]*=1+.065*(1-smoothstep(y,.03,.067))
    if(index===11)p[0]*=1+.093*(1-smoothstep(y,.025,.095))
    if(index===0||index>=6&&index!==11){
      const shape=locals[index]
      p[0]*=1+shape.jaw*(1-smoothstep(y,.018,.083))
      p[2]+=shape.brow*front*Math.exp(-(((y-.093)/.024)**2))
    }
    if(index===0){
      // A longer nose bridge and lower face. Keep the
      // chin and neck rings fixed for the avatar's head-follow shader.
      p[0]*=.947-.038*smoothstep(y,.028,.06)*(1-smoothstep(y,.06,.092))
      p[1]+=avatarLift(y)
      p[2]+=front*(.003*Math.exp(-(((y-.002)/.018)**2))-.002)
    }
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
    if(!guest&&index>0){
      const chin=1-smoothstep(y,.008,.063)
      const cheek=Math.exp(-(((y-.056)/.019)**2))
      p[0]*=1+.048*cos(index*2.7)*chin+.029*sin(index*1.7)*cheek
      p[2]+=front*front*(.0038*sin(index*2.3)*chin+.0025*cos(index)*cheek)
    }
    const x=abs(p[0])*1000
    const gauss=(center,width)=>Math.exp(-(((x-center)/width)**2))
    const nose=(bridge[i]||0)*gauss(0,i===12?9:8)
    const wing=(i===11||i===12?7:i===10||i===13?3:0)*gauss(11,5)
    const mouth=(i===5?4:i===7?3:i===4?-2:i===6?1:0)*gauss(0,17)
    const orbital=(socket[i]||0)*gauss(32,19)
    if(index===0){
      const ridge=(bridge[i]||0)*.89*gauss(0,11.5)
      const brow=gauss(29,17)*Math.exp(-(((y-.087)/.009)**2))
      const cheek=gauss(42,19)*Math.exp(-(((y-.056)/.014)**2))
      const lip=gauss(0,24)*Math.exp(-(((y-.023)/.012)**2))
      p[2]+=.001*smoothstep(front,0,.4)*(ridge+.74*wing+.37*mouth+4.2*lip+.72*orbital+1.6*brow+1.4*cheek)
      p[2]+=.014*front*sin(theta)**2
    }else p[2]+=smoothstep(front,0,.4)*.001*(index===5?
      (bridge[i]||0)*gauss(0,13)+wing+mouth*.55+orbital*.38:nose+wing+mouth+orbital)+.012*front*sin(theta)**2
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
    if(index!==5){
      // Ear with a recessed concha and curved rim.
      locksStart+=dot(skin,s*.072,.065,-.004,.012,.029,.016,-s*.17)
      const helix=new T.TorusGeometry(1,.21,5,14,4.84)
        .rotateZ(-.32).scale(.011,.02,.012).rotateY(-s*1.25)
        .rotateZ(-s*.18).translate(s*.0795,.067,-.004)
      b.geometry(helix,false,new T.Color(skin).multiplyScalar(.86))
      locksStart+=helix.attributes.position.count
      locksStart+=dot(new T.Color(skin).multiplyScalar(.46),s*.079,.067,-.002,.0033,.015,.008,-s*.16)
      locksStart+=dot(skin,s*.081,.061,.005,.003,.006,.005)
      if(!short&&index!==0)locksStart+=dot(0xe4c88c,s*.081,.041,.004,.004,.005,.004)
      continue
    }
    locksStart+=dot(skin,s*(index===5?.081:.078),index===5?.067:.058,-.003,.013,.028,.017,-s*.13)
    locksStart+=dot(shade,s*(index===5?.088:.086),index===5?.069:.06,.003,index===5?.004:.006,.016,.009)
    if(!short)locksStart+=dot(0xe4c88c,s*.087,.036,.004,.004,.005,.004)
  }
  if(index===5){
    // The buzz cut is shaded directly on the skull at close range.
    // Keep a dark crown on the untextured distant silhouette.
    loft(0x48392f,[[.15,.079,.094,-.004],[.175,.068,.078,-.006],
      [.19,.05,.058,-.007],[.201,0,0,-.007]],[0,1,2,3],0)
    return [face.length*sections,locksStart]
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
        const a=tau*j/20,x=.036+.029*cos(a),y=.074+.0205*sin(a)+.002*cos(a)
        for(const t of [1,.891]){
          vertex(side*(.036+(x-.036)*t),.074+(y-.074)*t,.116-.28*x,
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
      locksStart+=line(frame,[[side*.064,.079,.098],[side*.08,.079,.065],[side*.085,.077,-.003]],.0018)
    }
    locksStart+=line(frame,[[-.009,.078,.115],[0,.081,.119],[.009,.078,.115]],.0018)
    const glasses=new T.BufferGeometry()
    glasses.setAttribute('position',new T.Float32BufferAttribute(points,3))
    glasses.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    glasses.setIndex(indices)
    glasses.computeVertexNormals()
    b.geometry(glasses,false)
    locksStart+=points.length/3
  }
  // Swept hairline cut around the ears, low at the nape, high over forehead.
  if(index===1){
    // Receding hairline, with a warmer scalp and stubble towards the nape.
    loft(0x57483c,[[.019,.061,.05,-.055],[.062,.082,.071,-.035],[.126,.081,.099,-.005],[.163,.07,.081,-.008]], [0,2,3],22,(p,a,i,tone)=>{
      const front=Math.max(0,Math.cos(a))
      if(front>0){p[2]-=.08*front;p[1]+=.02*front}
      if(i===3)tone.lerp(new T.Color(skin),.55)
    })
    return [face.length*sections,locksStart]
  }
  const length=short?.012:index===6?.026:.097
  if(!guest&&![0,3,7,12].includes(index))loft(hair,[
    [.041-length,.059,.046,-.06],[.065-length,.08,.063,-.052],
    [.092,.086,.089,-.024],[.137,.087,.104,-.005],
    [.167,.083,.101,-.008,-.004,shine],[.194,.058,.075,-.016,-.009],
    [.206,.018,.021,-.021,-.013],[.207,0,0,-.021,-.013],
  ],[0,1,3,5,7],40,(p,a,i,tone)=>{
    const sweep=sin(9*a+i*.77)+.55*cos(16*a+i*.83)
    const front=max(0,cos(a))
    if(i===2)p[1]+=.046*front
    if(!short&&i<2){
      p[0]*=.82
      p[1]+=.039
      p[2]-=.005
    }
    if(i===3)p[1]+=.009*sin(a*2)-.011*front+.003*sweep
    if(i>=2&&i<=5){
      p[0]+=.002*sweep*sin(a)
      p[2]+=front*(.003*sweep+.007)
      p[1]+=short?.006*front:.003*front
      tone.multiplyScalar(.92+.26*sweep)
    }
  })
  if(index===0){
    const scalp=new T.Color(skin)
    // Cropped temples and nape, then a soft mass of curls. Each lock is
    // baked into the existing head draw. Keep the texture below the hairline.
    loft(hair,[[.024,.048,.045,-.033],[.056,.073,.07,-.033],
      [.105,.081,.099,-.005],[.15,.082,.102,-.003],
      [.169,.087,.104,-.003],[.19,.079,.095,-.004],[.213,.053,.056],[.221,0,0]],
      [0,2,4,6,7],48,(p,a,i,tone)=>{
        const front=max(0,cos(a)),wave=sin(17*a+i*1.7)+.62*cos(23*a-i*2.35)
        if(i<3){
          p[1]+=(.094-.023*i)*front+.035*abs(sin(a))**4
          if(i<2){
            p[1]+=.008*abs(sin(a))
            tone.lerp(scalp,i===0?.47:.19)
          }
        }
        if(i>2){
          p[1]+=.006*wave
          p[0]+=.003*wave*sin(a);p[2]+=.004*wave*cos(a)
        }
        tone.multiplyScalar((i<3?1.48:1.19)+.39*wave)
      })
    curls(b)
  }else if(index===7||index===12){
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
  }else if(short){
    // Swept forelock silhouettes break up the hairline, following the crown.
    for(let i=0;i<23;i++){
      const x=-.063+i*.005
      const y=.138+.003*sin(2.5*i)+.006*sin(i*.36+index)+.01*abs(x/.063)
      const depth=.101-6.1*x*x
      ribbon(i%4===0?shine:hair,[[x,y,depth-.001,0],[x+.005,y+.01,depth+.003,.005,.002],[x+.015,y+.024,depth,.008,.003],[x+.019,y+.039,depth-.034,0]])
    }
  }else{
    if(index===2||index===15){
      for(const s of [-1,1])loft(hair,[
        [-.142,0,0,.03,.096*s],[-.111,.021,.039,.008,.092*s],
        [-.035,.03,.067,-.017,.082*s],[.064,.026,.067,-.03,.076*s],
        [.123,.023,.052,-.014,.068*s],[.167,.013,.046,-.017,.06*s],[.183,0,0,-.021,.038*s]
      ],[0,2,4,6],12,(p,a,i,tone)=>tone.multiplyScalar(.94+.3*sin(6*a+.45*i)))
    }
    if(index===8||index===14){
      // A low ponytail tapering into separate ends at the shoulder blades.
      loft(hair,[[-.166,0,0,-.205],[-.124,.037,.023,-.194],[-.058,.044,.04,-.167],
        [.018,.037,.042,-.144],[.065,.024,.024,-.124]], [0,2,4],16,
        (p,a,i,tone)=>{p[0]+=.009*sin(i);tone.multiplyScalar(.92+.26*sin(6*a+i*.7))})
    }
    // A low bun, asymmetric fringe and loose strands over the ears.
    loft(hair,[[.014,0,0,-.116],[.025,.042,.032,-.114],[.056,.061,.054,-.113],[.09,.056,.046,-.104],[.105,.028,.03,-.103],[.109,0,0,-.102]],null,20,(p,a,i,tone)=>{
      if(i>0&&i<5)tone.multiplyScalar(.9+.38*sin(7*a+.9*i))
    })
    for(const s of [-1,1]){
      if(index===6){
        for(let i=0;i<8;i++){
          const x=s*(.069+.0016*i)
          ribbon(i%3?hair:shine,[[x,.126,.055,.006],[x*1.04,.105,.032,.009,.002],[x*1.08,.085,.001,.005],[x,.062,-.026,0]])
        }
        continue
      }
      dot(hair,s*.076,.094,.028,.012,.055,.028,s*.06)
      line(shine,[[s*.073,.128,.057],[s*.083,.084,.04],[s*.079,.05,.028]],.003)
    }
    for(let i=0;i<2;i++){
      const y=.126+i*.006
      ribbon(hair,[[-.079,y-.026,.043,0],[-.062,y-.018,.081,.008,.003],[-.03,y-.007,.106,.011,.003],[.008,y+.008,.112,.009,.002],[.031,y+.027,.094,0]])
    }
  }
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

const stitched=bone=>({...atelier(bone),line:piping(bone)})
export function commuterRig(bone,body,index,guest,tailor=false){
  const local=guest?looks[guest]:locals[index],short=!!guest||closeCut(index),skin=local?.skin??(short?0xc68a67:0xe3ad92)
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
  else loft(coat,[
    [hem,0,0],[hem+.001,short?.204:.214,short?.165:.179,.006,0,shade],
    [hem+.023,short?.203:.213,short?.163:.177,.006],[-.015,.198,.151,.002],
    [.055,.179,.122],[.115,short?.179:.157,.115],
    [.132,short?.181:.158,.117],[.147,short?.178:.159,.116],
    [.28,.197,.139],[.34,.208,.137],[.427,.207,.12],
    [.468,.173,.108,-.009],[.502,.09,.083,-.008],[.506,0,0],
  ],[0,1,5,9,11,13],24,(p,a,i,tone)=>{
    if(index===0&&i>0&&i<12){
        p[0]*=1-.036*sin(i*.27)
        p[2]+=cos(a)*(.0038*sin(4.2*a+i*.68)+.0023*cos(6*a-i*.51))
        tone.multiplyScalar((.89+.084*cos(4*a+i*.8)+.06*sin(8*a-i*.3))*(i===6?.79:1))
    }
    if(index===5&&i>0&&i<11){
      p[0]*=.956
      if(i>=8)p[1]-=.011*abs(sin(a))
    }
    if(index===1&&i>0&&i<10){p[2]+=.055*Math.sin(i*.26)*Math.max(0,Math.cos(a))**3;p[0]*=1.043}
    if(index===11&&i>0&&i<11){
      const waist=Math.exp(-(((i-5)/3.6)**2))
      p[0]*=1+.22*waist
      p[2]+=Math.cos(a)*(.01+.031*waist)
    }
    // Soft shoulder slope and side seams, drape carried from yoke to waist.
    if(i>0&&i<13){
      const side=abs(sin(a))
      if(i>=9)p[1]-=.02*side**3
      if(short&&i>=4&&i<10)p[0]*=1.054
      if(!short&&i<=3){
        const tail=i===3?.008:index===11?.033:local?.hem?.014:.067
        p[1]-=tail
        p[0]*=1.042
        p[2]+=tail*.28*cos(a)
      }
      if(i>=7&&i<=10)p[0]*=short?1:.965
      if(i>=2&&i<=10)folds(p,a,i,tone,short?1:-1,.004*side)
      if(i>=5&&i<=7){
        p[1]+=.034*sin(2*a-.52)+.013*sin(3*a)
        p[2]+=(i===6?-.006:.004)*cos(a)
      }
      if(i===9)p[1]+=.03*cos(2*a)
      if(i===8)p[1]-=.025*cos(2*a)
      tone.multiplyScalar((1-.32*side**6)*(i===6?.82:i===11?.77:1))
    }
  })
  if(index===0){
    neck(skin,loft)
  }else loft(skin,[[.447,.099,.074,-.012],[.475,.081,.069,-.009],[.497,.062,.059,-.004],[.533,.052,.054,.001],[.568,.054,.057,.008],[.607,.058,.063,.013]],
    [0,2,4,5],20,(p,a,i,tone)=>{
      const tendon=Math.exp(-(((abs(sin(a))-.56-.074*i)/.135)**2))*max(0,cos(a))
      p[2]+=.005*tendon
      tone.multiplyScalar((.81-.4*max(0,cos(a))*smoothstep(i,1,4))*(.92+.19*tendon))
    })
  if(guest)jacket(torso,atelier(torso),guest)
  else if(local){
     tailored(torso,atelier(torso),index)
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
  const areas=portrait(head,skin,short,guest?4:index,guest)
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
    if(tailor)trouserTop(stitched(thigh),cloth,s,index)
    else atelier(thigh).loft(cloth,[[-.455,0,0],[-.435,.056,.055],[-.396,.065,.074],[-.238,.078,.085],[-.112,.083,.086],[.017,.079,.077],[.02,0,0]], [0,1,4,6],14,(p,a,i,tone)=>{
      if(i>=1&&i<=5){
        p[0]*=i>=3?(index===11?1.23:1.09):1.04
        folds(p,a,i,tone,s,i<3?.004:.002)
        tone.multiplyScalar(i===4?.72:1)
      }
    })
    const knee=bone(thigh.finish(),0,-.418)
    if(tailor)trouserLeg(stitched(knee),cloth,s,index)
    else atelier(knee).loft(cloth,[[-.409,.049,.055],[-.398,.053,.058],[-.37,.054,.058],[-.348,.056,.063,.004],[-.26,.056,.06],[-.145,.066,.076,-.013],[-.046,.061,.071],[-.014,.066,.071],[.026,.061,.064]], [0,5,8],14,(p,a,i,tone)=>{
      folds(p,a,i,tone,s,i===4||i===5?.002:.0045)
      if(i<3){
        p[0]*=1.16;p[2]*=1.16
        p[1]+=.011
        if(i===0){p[0]*=.81;p[2]*=.84}
      }
      if(i===1||i===6)tone.multiplyScalar(.77)
      if(i===8)tone.multiplyScalar(.68)
    })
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
    if(tailor)trainer(stitched(foot),s,index)
    else if(short)for(let k=0;k<3;k++){
      const y=.01-.007*k,z=.084+k*.013
      atelier(foot).ribbon(0xb9ae9d,[[-.038,y-.003,z-.02,.002],[0,y,z,.0025],[.038,y-.003,z-.02,.002]])
    }
    const arm=bone(trunk,s*(tailor?.189:index===11?.206:.187),tailor?.407:.42)
    if(tailor)shoulder(stitched(arm),coat,shade,s,index)
    else atelier(arm).loft(coat,[[-.338,0,0],[-.321,.047,.048],[-.294,.056,.063],[-.264,.062,.066],[-.25,.06,.062],[-.131,.067,.077],[-.031,.076,.086],[.022,.069,.074,0,-s*.01],[.052,.046,.051,0,-s*.033],[.066,0,0,0,-s*.052]], [0,1,6,8,9],14,(p,a,i,tone)=>{
      if(index===0){
        p[0]*=.978
        p[2]*=1.014
        tone.multiplyScalar((.97+.1*sin(a*5+i)+.09*cos(2*a-i*.74))*(i===4?.811:1))
      }
      if(index===5){p[0]*=.86;p[2]*=.84}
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
      atelier(elbow).loft(coat,[[-.142,.052,.054,0,0,shade],[-.135,.059,.059],[-.104,.061,.064],[-.092,.057,.063,0,0,shade],[-.067,.064,.071],[.041,.061,.069]], [0,2,5],12,(p,a,i,tone)=>{
        p[1]+=.006*sin(3*a+i*.57);p[0]*=.94;p[2]*=.96
        if(i===1||i===4)tone.multiplyScalar(.94)
      })
    }else if(index===1)forearm(atelier(elbow),skin,s)
    else if(tailor)sleeve(stitched(elbow),coat,shade,s,index)
    else atelier(elbow).loft(coat,[[-.26,0,0],[-.257,.042,.046,0,0,shade],[-.219,.045,.049,0,0,shade],[-.214,.051,.054],[-.192,.048,.052],[-.113,.055,.06,-.005],[-.044,.056,.06],[-.016,.058,.063],[.04,.048,.046]], [0,1,6,8],14,(p,a,i,tone)=>{
      if(i>1)folds(p,a,i,tone,s,i===5?.002:.003)
      if(i>=4&&i<=7)p[1]+=.018*cos(a+.5)
      if(i===8){p[0]*=.76;p[2]*=.74}
      if(i===4||i===7)tone.multiplyScalar(.87)
    })
    if(index===0){
       const {line,ribbon}=atelier(elbow)
       line(0x1d343c,[[.046*s,-.199,.015],[.055*s,-.13,.019],[.054*s,-.081,.026],[.057*s,-.036,.022]],.0024)
       for(let j=0;j<3;j++)ribbon(0x46656b,[[-.038,-.189+j*.015,.029,.001],[0,-.183+j*.014,.054,.0018],[.039,-.161+j*.012,.029,.001]])
       if(s<0)elbow.band(0x9a8358,-.045,-.234,.002,.009,.017,.024)
    }
    const sleeveCount=index===0&&s>0?elbow.indexCount():0
    if(tailor)relaxedHand(atelier(elbow),skin,s)
    else hand(elbow,skin,s,index===11&&s===1)
    return {s,sleeveCount,hip:thigh.node,knee:knee.node,foot:foot.finish(),arm:arm.node,elbow:elbow.finish()}
  })
  const face=head.finish()
  if(!local)face.scale.set(short?1:.964,1.035,short?1.02:.96)
  dress(trunk,limbs,face,short,...areas,guest||index,index===0?avatarLift:null)
  return {trunk,limbs,head:face,skin}
}

// Decelerate on approach; rotate in place before walking away. Do not
// modify game headings during actions, or any of the player's controls.
export function sidewalk(p,player,d,dt,advance,boxes){
  const at=x=>p.direction*((p.walkZ?p.z:x)-p.home[p.walkZ?1:0])
  if(at(p.x)>=p.route-.02)p.direction*=-1
  const stop=d<2.73
  const desired=stop?atan2(player.x-p.x,player.z-p.z):p.walkZ?(p.direction>0?0:PI):p.direction*PI/2
  const delta=wrap(desired-p.angle)
  const turn=clamp(delta,-3.65*dt,3.65*dt)
  p.angle+=turn
  p.pivot+=abs(turn)
  const s=1-Math.exp(-dt*12)
  p.turn+=(clamp(delta*1.25,-1,1)-p.turn)*s
  const speed=stop?0:(p.walkSpeed||1.12+.18*cos(p.home[0]))*smoothstep(d,2.65,3.14)*(1-smoothstep(abs(delta),.08,.85))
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

