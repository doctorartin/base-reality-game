// SPDX-License-Identifier: MIT
// Garment construction relative to the original 0.91 m pelvis. All detail is
// merged before the normal palette pass. No separate accessory draw calls.
import {Color} from 'three'
const {cos,sin,abs,exp,max,min,PI}=Math
const falloff=(t,w)=>exp(-((t/w)**2))
export function panels(b,{loft,line,ribbon},id,long,coat,shade,hem,fit){
 const oxford=id===5,canvas=id===2
 const fabric=new Color(coat),thread=fabric.clone().multiplyScalar(1.33)
 const deep=new Color(shade).multiplyScalar(.60)
 const W=oxford?.182:long?.181:.194
 const width=y=>W+(.016*falloff(y-.335,.11)-.015*falloff(y-.153,.11)+.017*falloff(y-hem,.14))
 const rows=[]
 for(let i=0;i<26;i++){
   const h=i/25,y=hem+(.427-hem)*h
   const depth=.122+.034*falloff(y-hem,.115)+.019*falloff(y-.305,.116)
   rows.push([y,width(y),depth])
 }
 const cs=.164+(oxford?-.012:0)
 rows.push([.448,cs+.021,.113,-.003],[.468,cs,.098,-.009],[.488,.127,.087,-.01],[.498,.081,.081,-.009],[.503,0,0])
 rows.unshift([hem-.004,0,0],[hem-.002,width(hem)*.964,.145,.004,0,shade])
 loft(coat,rows,fit?[0,2,6,9,14,20,25,27,30,32]:[0,2,9,20,27,30,32],32,(p,a,i,tint)=>{
    if(!i||i===32)return
    const y=p[1],x=abs(sin(a)),f=cos(a),near=1-max(0,f)**22
    const yoke=falloff(y-.428,.072)
    const close=1-.91*max(0,f)**14
    const seam=falloff(x-1,.014)
    const gather=y+.028*cos(3*a+id)+.016*sin(5*a+2.7*y)
    const fold=sin(5*a+y*4+id)*.39+cos(7*a-9*y)*.32+.34*sin(a*12-y*8)
    const tension=falloff(y-.05,.109)*sin(gather*83)*.83+falloff(y-.273,.11)*sin(67*y-4*f+id)*seam*.68
    // Cloth bunches at the waist, and pulls diagonally toward each
    // armhole. Keep the centre line flat for the button strip.
    const tuck=falloff(y-.158,.108)*sin(54*y+3.16*sin(2*a)-2*x+id)
    const seamFold=falloff(y-.33,.063)*sin(106*y-13*x+id)*x
    const stretch=.012*tuck+.007*seamFold
    const amp=(.007*fold+.009*tension+stretch*(oxford?1:.56))*close
    p[0]+=sin(a)*amp
    p[2]+=f*amp+.014*(f<0?-1:1)*x*x*f*f
    if(i<=27){
      p[1]+=.008*fold+.009*x*x*falloff(y-hem,.086)
      if(long&&y>.11)p[2]+=.009*falloff(y-.31,.065)*max(0,f)*x
    }
    p[1]-=yoke*x*x*(oxford?.024:.019)
    tint.multiplyScalar(1+close*(.175*tuck+.11*seamFold))
    const gatherShadow=.32*falloff(gather-.06,.011)*near+.23*falloff(gather-.102,.009)
    tint.multiplyScalar((.976+.21*fold+.125*tension-gatherShadow)*(.99-.43*x**8-.34*falloff(y-.435,.039)*max(0,f)**5))
 })
 // Preserve the main closure and collar on the inexpensive street body.
 // The coat still uses one draw, including in the rigid palette.
 if(fit){
   const lapel=[2,6,9,13,15].includes(id)
   for(const s of [-1,1]){
     if(id===2){
       // Retain the same dark knit and crossbody as the near jacket.
       ribbon(0x28272a,[[0,.443,.139,.043],[s*.037,.454,.131,.035],
         [s*.064,.469,.107,.013]],true)
       if(s>0)ribbon(0x482c25,[[-.12,.025,.18,.018],[-.06,.139,.157,.019],
         [.041,.31,.162,.019],[.123,.441,.112,.017]],true)
     }else if(lapel){
       ribbon(shade,[[s*.003,.271,.155,.029],[s*.055,.356,.152,.073,.006],
         [s*.11,.423,.127,.039],[s*.144,.413,.104,0]],true)
       ribbon(id===6?0x5c4232:0xb2aaa0,[[0,.384,.153,.107],[s*.036,.429,.147,.045],
         [s*.059,.461,.125,0]],true)
     }else if(oxford){
       ribbon(0xc2d5dd,[[s*.004,.43,.144,.012],[s*.048,.442,.14,.05],
         [s*.073,.43,.136,.041],[s*.099,.436,.118,0]],true)
     }else{
       ribbon(shade,[[0,.338,.15,.009],[s*.091,.349,.14,.01],[s*.164,.38,.093,.009]],true)
     }
     if(!oxford)ribbon(shade,[[s*.086,.062,.141,.007],[s*.12,.024,.14,.009],
       [s*.148,-.013,.129,.006]],true)
   }
   for(const [y,z,h] of [[.301,.155,.102],[.14,.139,.069],[.008,.158,.058]]){
     if(lapel&&y>.2)continue
     const w=oxford?.007:.003
     ribbon(oxford?shade:deep,[[-w,y,z,h],[w,y,z,h]],true)
   }
 }
 // Set-in waist and turned hem with an edge catching the sky.
 for(const s of [-1,1]){
   const seam=[],lip=[]
   for(let j=0;j<=12;j++){
     const a=PI*j/12,y=hem+.008+.009*sin(a)**2
     lip.push([s*(width(y)+.002)*sin(a),y,.161*cos(a)])
     const h=hem+.015+(.392-hem)*j/12
     seam.push([s*width(h),h,-.012+.012*sin(6*h)])
   }
   line(deep,seam,.0027);line(shade,lip,.0023)
   line(thread,lip.map(([x,y,z])=>[x,y+.004,z]),.0009)
   const top=[[.013,.405,-.13],[.066,.411,-.125],[.125,.415,-.102],[.168,.41,-.073]]
   line(shade,top.map(([x,y,z])=>[s*x,y,z]),.0024)
   if(oxford){
     // Cuff pleats and a fitted breast pocket on the existing shirt.
     if(s>0){
       const pocket=[[.035,.328,.141],[.075,.325,.135],[.116,.332,.116]]
       ribbon(new Color(coat).multiplyScalar(.87),pocket.map(([x,y,z])=>[x,y-.035,z,.043,.005]))
       line(shade,pocket,.0014)
       line(thread,[[.035,.33,.143],[.04,.253,.139],[.083,.235,.128],[.116,.254,.117],[.116,.329,.118]],.0012)
     }
   }else if(!canvas&&id!==1){
     const path=[[s*.096,.067,.117],[s*.121,.028,.116],[s*.149,-.005,.101]]
     line(deep,path,.0052);line(thread,path.map(([x,y,z])=>[x,y+.006,z+.002]),.0015)
   }
 }
}
// An open Oxford collar. Roll the two leaves down toward the placket and
// give each a narrow return underneath, all in the original torso draw.
export function oxford(b,{loft,line,ribbon},coat,shade){
  loft(coat,[[.436,.108,.107,.015],[.483,.088,.093,.011],
    [.509,.072,.077,.008],[.515,.064,.071,.007],[.509,.052,.059,.006,0,shade]],
    [0,2,4],24,(p,a,i,c)=>{
      const front=max(0,cos(a))
      p[1]-=.076*front**6
      c.multiplyScalar((i===3?1.13:.96)*(1-.29*front**6))
    })
  ribbon(0x48555c,[[-.037,.459,.113,.016],[0,.422,.14,.044,.008],[.037,.459,.113,.016]])
  for(const s of [-1,1]){
    const lapel=[[.009,.423,.14,.006],[.026,.439,.138,.027,.005],
      [.048,.449,.135,.043,.005],[.069,.431,.129,.054,.007],
      [.081,.444,.12,.028,.004],[.104,.445,.1,0]]
    ribbon(shade,lapel.map(([x,y,z,h,d])=>[s*x,y-.006,z-.001,h,d]))
    ribbon(0xb7cdd7,lapel.map(([x,...t])=>[s*x,...t]))
    line(0x819cae,[[s*.069,.381,.13],[s*.08,.42,.122],[s*.104,.444,.101]],.0015)
    line(0x8ba7b6,[[s*.011,.422,.141],[s*.011,.36,.146],[s*.011,.30,.146],
      [s*.011,.225,.134],[s*.011,.145,.122],[s*.011,.09,.121],[s*.011,.018,.137]],.0015)
  }
  for(const [y,z] of [[.391,.143],[.302,.146],[.21,.134],[.11,.124],[.019,.138]])
    b.band(0xe4e3df,0,y,z,.008,.008,.003)
}

export function details(b,{loft,line,ribbon},index){
 if(index===0){
   // Folded front opening behind the teeth, quilt seams and load straps.
   for(const s of [-1,1]){
     const tape=[[.009,-.058,.173],[.009,.008,.155],[.009,.075,.133],[.009,.166,.133],
       [.009,.246,.151],[.009,.335,.149],[.009,.425,.135],[.009,.457,.12]]
     line(0x1b2b30,tape.map(([x,y,z])=>[x*s,y,z]),.005)
     line(0x819091,tape.map(([x,y,z])=>[x*.49*s,y,z+.003]),.0013)
     const pocket=[[s*.094,.071,.119],[s*.134,.024,.113],[s*.158,-.01,.108],[s*.166,-.044,.118]]
     line(0x162632,pocket,.0065)
     line(0x597574,pocket.map(([x,y,z])=>[x,y-.006,z+.003]),.0018)
     b.band(0x989389,s*.094,.063,.13,.009,.023,.006,.21*s)
     // Leather binding around the outer pocket and a zip slider.
     line(0x151f29,[[s*.113,.09,-.244],[s*.138,.198,-.224],[s*.127,.31,-.224],[s*.09,.368,-.223]],.005)
     line(0x455557,[[s*.121,.086,-.24],[s*.144,.195,-.217],[s*.13,.305,-.22]],.0019)
     b.band(0xb8a674,s*.125,.26,-.234,.009,.021,.009,-.24*s)
   }
   line(0x28363b,[[-.072,.194,-.293],[0,.195,-.31],[.072,.194,-.294]],.0053)
   for(let i=-6;i<=6;i++){
     b.band(0x7d8171,i*.01,.194,-.311+i*i*.00029,.004,.004,.003)
   }
 }
 if(index===2){
   // Folded leather gusset, actual curved flap, topstitching and brass clasp.
   loft(0x774832,[[-.101,0,0,.137,-.124],[-.098,.091,.031,.151,-.122],
    [-.084,.108,.044,.154,-.122],[-.025,.112,.049,.153,-.122],[.019,.111,.046,.15,-.122],
    [.047,.103,.038,.15,-.122],[.057,.086,.029,.151,-.122],[.058,0,0,.139,-.122]],
    [0,2,5,7],20,(p,a,i,c)=>{
      p[1]-=.12*(p[0]+.12)
      p[2]+=.005*sin(a*3+i*.3)
      c.multiplyScalar(.81+.16*cos(a*3)+.12*sin(i*3-a))
    })
   ribbon(0x653a27,[[-.23,.024,.176,.025],[-.201,.025,.201,.039,.005],
      [-.131,.015,.208,.039,.005],[-.057,.003,.195,.037,.004],[-.012,.003,.168,.026]])
   line(0xc19463,[[-.225,-.004,.182],[-.204,-.015,.204],[-.13,-.025,.211],[-.055,-.036,.198],[-.019,-.034,.177]],.0017)
   b.band(0xbd9052,-.129,-.022,.216,.03,.024,.004,-.11)
   b.band(0x684730,-.128,-.022,.22,.012,.007,.004,-.11)
   const strap=[[.146,.453,.023],[.129,.454,.079],[.102,.404,.139],[.047,.317,.164],
     [-.009,.231,.157],[-.062,.129,.151],[-.12,.025,.167]]
   line(0x482c25,strap,.014)
   for(const s of [-1,1])line(s===1?0x946549:0xa87855,strap.map(([x,y,z])=>[x+s*.008,y,z+.011]),.0015)
   b.band(0xbd9052,.071,.36,.169,.035,.01,.004,-.51)
 }
}
// The remaining 1152 × 128 strip of the existing atlas holds six sets of
// small-scale folds. Sample once per material, with the same draw and shader.
// Coordinates are local to the joint rather than a world-space noise field.
export function textiles(page){
  const image=page.getImageData(768,768,1152,128),data=image.data
  let seed=414
  function noise(){seed=Math.imul(seed,1664525)+1013904223>>>0;return seed/4294967296-.5}
  // A crease is narrow on the compressed side, broad on the lit face.
  const tuck=(d,w)=>.7*falloff(d-w*1.41,1.36*w)-falloff(d,w)
  for(let swatch=0;swatch<6;swatch++){
    const torso=swatch<2,pants=swatch>3
    for(let j=0;j<128;j++)for(let i=0;i<192;i++){
      const n=(j*1152+swatch*192+i)*4
      const u=(i-96)/91,v=(j-4)/120,x=abs(u)
      let shade=0
      if(torso){
        const armhole=falloff(x-.71,.26)
        const gathers=.015*sin(u*8.6)+.012*sin(u*14+v*4)+.007*cos(u*18-1.6)
        const tension=.009*sin(u*11+v*7)+v
        shade+=armhole*(31*tuck(tension-.286-.23*(1-x),.011)
          +22*tuck(tension-.367-.14*(1-x),.014))
        shade+=falloff(x-.54,.39)*(26*tuck(v-.619+gathers-.083*u,.013)
          +15*tuck(v-.679-gathers+.038*u,.011)
          +32*tuck(v-.79-gathers-.03*sin(5*u),.012))
        shade+=falloff(v-.57,.38)*(18*tuck(x-.65+.034*sin(v*13),.04)
          +11*tuck(x-.29+.06*v+.044*sin(v*7),.027))
        shade+=12*tuck(x-.034,.012)
        if(swatch===1)shade*=1.24
      }else if(pants){
        const bend=swatch===4?v:1-v
        const rise=.113*u+.045*u*u
        shade+=30*tuck(bend-.878+rise,.019)*falloff(u+.22,.77)
          +21*tuck(bend-.79-.13*u,.014)*falloff(u-.31,.58)
          +20*tuck(bend-.924-.03*sin(5*u),.012)
        if(swatch===5)shade+=30*tuck(v-.853-.083*u,.017)
          +19*tuck(v-.918+.027*u,.015)+18*tuck(v-.802-.023*sin(4*u),.019)
        shade+=17*tuck(u+.05+.07*sin(8*v),.065)*falloff(v-.4,.44)
          +23*tuck(x-.82,.028)-12*x**4
      }else{
        const elbow=swatch===2?v:1-v
        shade+=27*tuck(elbow-.794+.069*sin(3*u),.022)
          +19*tuck(elbow-.689-.091*u,.015)*falloff(u-.17,.59)
          +16*tuck(elbow-.896+.072*u,.013)*falloff(u+.33,.72)
          +12*tuck(u-.39+.063*sin(v*9),.056)*falloff(v-.45,.47)
          +20*tuck(u-.77,.022)
        if(swatch===3)shade+=17*tuck(v-.716-.034*cos(4*u),.025)
      }
      const grain=19*noise()+4*sin(.84*i+1.9*j)+3*cos(1.7*i-.14*j)
      const val=max(142,min(255,221+shade+grain))
      data[n]=data[n+1]=data[n+2]=val;data[n+3]=255
    }
  }
  page.putImageData(image,768,768)
}
const bolts={
  trunk:[0,.224,.539,.727],arm:[2,.091,.081,.43],elbow:[3,.081,.052,.326],
  hip:[4,.1,.036,.499],knee:[5,.081,.036,.443]
}
export function garmentUV(uv,i,part,side,index,x,y,z){
  const [tile,radius,top,span]=bolts[part]
  const band=part==='trunk'&&index===5?1:tile
  const u=max(-1,min(1,(x+.16*z)*(side||1)/radius))
  const v=max(0,min(1,(top-y)/span))
  uv.setXY(i,(768+192*band+96+91*u)/1920,(772+120*v)/896)
}

// Shape the cloth in joint space, before either palette is assembled.
// All wrist vertices, every joint, attachment and sole height stay fixed.
// The coarse path needs the same silhouette and blocked-in shading when a
// crowd pushes a nearby jacket out of the expensive detail tier.
export function fitShape(draw,part,side,index,far){
  const g=draw.geometry,{position:p,color:c}=g.attributes
  const jacket=index!==1&&index!==5
  const loose=index===8||index===14
  const fitted=index===2||index===6||index===15
  const sideX=side||1
  for(let i=0;i<p.count;i++){
    let x=p.getX(i),y=p.getY(i),z=p.getZ(i),tone=1
    const radius=Math.hypot(x,z)||1,a=sideX*x/radius,f=z/radius
    const seam=falloff(a-.94,.062)
    if(part==='trunk'){
      if(y>.467)continue
      const waist=falloff(y-.156,.173),hips=falloff(y+.042,.13)
      const depth=falloff(y-.18,.242)
      const soft=falloff(y-.126,.141)
      const fold=falloff(y-.09-.036*a-.017*sin(6*a),.019)
        -.72*falloff(y-.112-.035*a-.018*sin(6*a),.012)
      const stress=falloff(y-.324+.118*abs(a),.024)*falloff(abs(a)-.61,.26)
      const pack=index===0&&z<-.15
      x*=1-(fitted?.086:index===1?.018:.051)*waist-.027*hips
      z*=1-(jacket?.035:.067)*depth-(loose?.022:.039)*hips
      if(!pack){
        z+=f*(.0054*fold+.005*stress)*min(1,abs(x)*19)
        tone*=1+.174*fold+.087*stress
        tone*=1-(.035+.078*soft)*abs(a)**4
      }
      if(far){
        // A nine-sided cross section cuts inside the two cylindrical
        // thighs when turned. Round out the lower coat over the hips.
        const lower=falloff(y+.079,.128)
        x*=1+.112*lower
        z*=1+.148*lower
        tone*=1-.32*falloff(y-.425,.051)-.35*falloff(abs(x)-.176,.053)*falloff(y-.29,.153)
        tone*=.91+.12*sin(2*a+y*14)-.13*falloff(y+.039,.043)
      }
    }else if(part==='arm'){
      const cap=falloff(y-.014,.084),bicep=falloff(y+.128,.107)
      const elbow=falloff(y+.285,.069)
      x*=.929+.038*bicep-.028*elbow+.021*cap
      z*=.936+.023*cap-.052*elbow
      x+=side*.003*cap-side*.008*bicep
      y+=cap*(.009-.005*a)
      z-=.008*elbow-.005*bicep
      tone*=1-.18*seam-.25*falloff(y+.24-.046*f,.017)
        -.23*falloff(y-.032+.044*a,.017)*cap
      if(far)tone*=.93-.29*max(0,-a)
    }else if(part==='elbow'){
      if(y<-.249)continue
      const cuff=falloff(y+.188,.069),elbow=falloff(y,.05)
      const bare=index===1||index===5&&y<-.144
      const ease=bare?1:(fitted?.81:loose?.95:.879)
      x*=ease+.033*elbow
      z*=(bare?1:.905-.061*cuff)
      if(index===5&&!bare)tone*=.92-.22*falloff(y+.114,.009)
      if(!bare)tone*=1-.14*seam-.2*falloff(y+.157-.03*a,.009)
        -.22*falloff(y+.042+.016*f,.015)
      if(far)tone*=.93-.18*max(0,-a)
    }else if(part==='hip'){
      const thigh=falloff(y+.158,.136),knee=falloff(y+.409,.101)
      x*=1+.049*thigh-.086*knee
      z*=1+.049*thigh-.07*knee
      z-=.008*falloff(y+.096,.097)-.004*thigh
      tone*=1-.14*seam+.126*thigh*max(0,f)-.13*falloff(y+.28+.044*a,.028)
      if(!far&&a>.91&&c.getX(i)>.1)tone*=.58
      if(far){
        x*=1-.089*falloff(y+.052,.106)
        tone*=.92-.29*falloff(y+.05,.098)
      }
    }else if(part==='knee'){
      const calf=falloff(y+.127,.068),ankle=falloff(y+.309,.097)
      x*=.924+.045*calf-.047*ankle
      z*=.94+.031*calf-.044*ankle
      z-=.005*calf
      tone*=1-.17*seam-.23*falloff(y+.351+.031*a,.015)
        +.095*calf-.15*falloff(y+.082-.042*f,.009)
      if(far)tone*=.91-.28*falloff(y+.02,.057)
    }else if(part==='foot'){
      x*=.949
      if(far)tone*=.91-.32*falloff(y+.066,.018)
    }
    p.setXYZ(i,x,y,z)
    if(tone!==1)c.setXYZ(i,c.getX(i)*tone,c.getY(i)*tone,c.getZ(i)*tone)
  }
  g.computeVertexNormals()
}

// Bake soft interreflection and contact shadows onto the cloth. Both the
// unbatched selection and the 11-joint palette use these same vertex colours.
export function finishFit(draw,part,side,index){
 const {position:p,color:c}=draw.geometry.attributes
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   const sideX=abs(x),axis=side*x
   let ao=1
   if(part==='trunk'){
     ao-=.5*falloff(sideX-.19,.052)*falloff(y-.31,.137)
     ao-=.49*falloff(y-.454,.052)*falloff(x,.12)
     if(y>.48&&Math.hypot(x,z)<.085){
       const beneath=max(0,1.14-abs(x)*16)
       if(typeof index==='string')ao*=.53+.32*falloff(y-.497,.029)-.225*beneath*falloff(y-.554,.025)+.1*cos(72*x-.5)
       else ao*=.68-.24*falloff(y-.566,.043)-.135*beneath*falloff(y-.541,.024)
         +.09*falloff(y-.511,.016)
     }
     if(index===0){
       if(z>.05)ao*=1-.38*falloff(sideX-.125,.031)*falloff(y-.28,.184)
       else if(z<-.12)ao*=1-.24*falloff(y-.202,.018)
     }
   }else if(part==='hip'){
     ao-=.37*falloff(y+.048,.09)+.31*falloff(axis+.082,.034)
     ao-=.22*falloff(y+.354+.14*x,.019)
   }else if(part==='knee'){
     ao-=.38*falloff(y+.009,.05)+.26*falloff(y+.361,.03)
   }else if(part==='foot'){
     ao-=.48*falloff(y+.07,.019)
     ao-=.42*falloff(y-.025,.019)*falloff(z,.067)
   }else if(part==='arm'){
     ao-=.54*falloff(axis+.055,.042)*falloff(y+.129,.149)
     if(index===5)ao-=.21*falloff(y-.033,.024)*falloff(x,.065)
     ao-=.21*falloff(y+.271,.009)
   }else{
     const cuff=typeof index==='string'||![1,5].includes(index)
     ao-=.29*falloff(y+.015,.04)+(cuff?.31:.04)*falloff(y+.257,.021)
     if(y<-.26&&y>-.4)ao*=.82+.13*sin(side*61*x+2)
   }
   ao=max(.188,ao)
   c.setXYZ(i,c.getX(i)*ao,c.getY(i)*ao,c.getZ(i)*ao)
 }
}
