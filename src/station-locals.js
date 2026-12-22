// Different cuts for the regulars in front of the station. Their
// accessories belong to the same body meshes in both detail levels.
export const locals={
  1:{scale:[1.16,.997,1.14],skin:0xc0896b,coat:0x517495,shade:0x405e79,cloth:0x34383b},
  2:{scale:[.963,.972,.978],skin:0xb67e62,coat:0x733d42,shade:0x553237,cloth:0x435467},
  5:{scale:[.844,1.034,.862],skin:0xbd8660,coat:0xadc4cd,shade:0x758e9b,cloth:0x354151},
  3:{scale:[.925,1.062,.936],skin:0x754530,coat:0x5e554d,shade:0x393834,cloth:0x394550},
  // The added walkers keep their route IDs, so social and reset ownership
  // are stable. Silhouette and surface colours are character-specific.
  0:{scale:[1.005,1.035,1],skin:0xbc8366,coat:0x32565a,shade:0x21393c,cloth:0x2d3e51,
    hair:0x19191f,jaw:.057,brow:.003,hem:-.081},
  6:{scale:[.912,1.036,.955],skin:0xebb994,coat:0xc2a082,shade:0x745640,cloth:0x364055,
    hair:0xaa7941,gloss:0xc89658,jaw:-.025,brow:-.002,hem:-.139},
  7:{scale:[1.074,1.07,1.055],skin:0xad7556,coat:0x425263,shade:0x273440,cloth:0x333733,
    hair:0x312922,jaw:-.015,brow:.002},
  8:{scale:[1.018,.963,1.036],skin:0xce9278,coat:0xb53f31,shade:0x692f2b,cloth:0x394857,
    hair:0x523e36,gloss:0x664c42,jaw:.06,brow:-.001,hem:-.087},
  9:{scale:[.931,1.11,.979],skin:0x744632,coat:0x6b796e,shade:0x48544d,cloth:0x433832,
    hair:0x261e1d,gloss:0x302523,jaw:.053,brow:.004},
  10:{scale:[1.11,1.018,1.073],skin:0xda9a7e,coat:0x78504f,shade:0x4a2d2c,cloth:0x3e4b54,
    hair:0x725542,gloss:0x805a46,jaw:.084,brow:.001},
  12:{scale:[.955,.97,.972],skin:0x94654a,coat:0x7b6b42,shade:0x443b2d,cloth:0x344452,
    hair:0x3f261c,jaw:.0,brow:.002,hem:-.061},
  13:{scale:[1.027,1.057,1.037],skin:0xc89a7b,coat:0x455b67,shade:0x233541,cloth:0x2f3035,
    hair:0x756459,gloss:0x938776,jaw:-.032,brow:.004,hem:-.127},
  14:{scale:[.986,1.012,.979],skin:0x754732,coat:0xd8742f,shade:0x764024,cloth:0x334a60,
    hair:0x281e1a,gloss:0x302426,jaw:.033,brow:0,hem:-.074},
  15:{scale:[.937,.951,.985],skin:0xedb499,coat:0x576777,shade:0x33404e,cloth:0x434d5b,
    hair:0x763f28,gloss:0x84452e,jaw:-.022,brow:.003,hem:-.125},
}

export function tailored(torso,work,index){
  const {loft,line,ribbon}=work,{coat,shade}=locals[index]
  if(index===0)return traveller(torso,work)
  if([6,7,8,9,10,12,13,14,15].includes(index))return outerwear(torso,work,index)
  if(index===5){
    // Closed blue Oxford. The collar wraps the base of the neck,
    // with folded leaves over the button tape. No exposed chest insert.
    loft(0x9ab4c2,[[.436,.112,.105,.017],[.485,.099,.098,.014],
      [.516,.085,.081,.009],[.521,.072,.076,.008],[.518,.055,.062,.007]],
      [0,2,4],24,(p,a)=>{p[1]-=.018*Math.max(0,Math.cos(a))**3})
    for(const s of [-1,1]){
      ribbon(0x859eac,[[.005*s,.47,.12,.02,-.004],[s*.049,.449,.115,.043,.009],[s*.085,.475,.071,.023,.004],[s*.072,.501,.02,.009]])
      ribbon(0xc9dce3,[[.005*s,.473,.123,.02],[s*.049,.454,.118,.043,.009],[s*.085,.478,.074,.023,.004],[s*.072,.502,.024,.01]])
      line(0x8ba7b6,[[s*.012,.457,.129],[s*.012,.398,.14],[s*.012,.298,.145],
        [s*.012,.225,.134],[s*.012,.145,.122],[s*.012,.09,.121],[s*.012,.018,.137]],.0016)
      torso.band(0xe4ded3,.049*s,.431,.135,.006,.006,.003)
    }
    for(const [y,z] of [[.466,.134],[.386,.142],[.296,.146],[.206,.134],[.109,.124],[.019,.138]])
      torso.band(0xf4efe6,0,y,z,.009,.009,.004)
  }else if(index===1){
    // Navy-tipped knit polo. Narrow placket follows the drape at the clavicle.
    loft(shade,[[.445,.061,.061,.021],[.479,.106,.096,.003],
      [.518,.08,.073,.006],[.521,.062,.058,.005]], [0,1,3],18,
      (p,a)=>{p[1]-=.033*Math.max(0,Math.cos(a))**4})
    for(const s of [-1,1]){
      ribbon(0x394c5d,[[s*.006,.405,.143,0],[s*.049,.422,.133,.05,.01],[s*.101,.471,.075,.016],[s*.12,.469,.056,0]])
      ribbon(0x6a8aa8,[[s*.008,.408,.144,0],[s*.048,.427,.135,.046,.01],[s*.101,.476,.077,.014],[s*.121,.469,.056,0]])
    }
    line(shade,[[0,.326,.139],[0,.398,.132],[0,.46,.116]],.009)
    for(const y of [.342,.38])torso.band(0xbdc1bb,0,y,.148,.009,.009,.006)
  }else if(index===2){
    // Fitted short jacket with a webbing crossbody and a rounded satchel.
    loft(0x28272a,[[.385,.029,.03,.107],[.469,.081,.068,.035],[.514,.069,.073,.003],[.527,.055,.06,.003]],[0,2,3],16)
    for(const s of [-1,1]){
      ribbon(0x834951,[[s*.014,.299,.147,0],[s*.064,.396,.13,.084,.013],[s*.113,.452,.092,.03],[s*.154,.401,.089,0]])
      line(shade,[[s*.098,.037,.106],[s*.145,-.028,.116]],.004)
    }
    line(0x543b28,[[.107,.479,.07],[.087,.39,.123],[.041,.31,.149],[-.046,.134,.127],[-.12,.016,.133]],.012)
    torso.band(0x936545,-.128,-.012,.15,.197,.139,.065,-.14,true)
    torso.band(0x724b34,-.124,.016,.185,.199,.073,.018,-.14,true)
    torso.band(0xad8a57,-.128,-.019,.194,.028,.022,.007,-.14)
  }else{
    // Ribbed crew neckline, hem and cuffs.
    loft(shade,[[.45,.107,.081,.027],[.485,.087,.082,.017],[.502,.064,.069,.008]],[0,1,2],20,
      (p,a)=>{p[1]-=.024*Math.cos(a)})
    loft(coat,[[-.081,.186,.139],[-.076,.204,.163,.006],[-.051,.207,.167,.006]],null,24,
      (p,a,i,tone)=>tone.multiplyScalar(.84+.12*Math.cos(12*a)))
    ribbon(0x756558,[[-.15,.269,.093,.003],[-.076,.269,.131,.003],[0,.269,.144,.003],[.076,.269,.131,.003],[.15,.269,.093,.003]])
  }
}

export function forearm(work,skin,s,fit=1){
  work.loft(skin,[[-.257,.033,.031],[-.23,.033,.034],[-.17,.039,.043],
    [-.09,.05,.051,-.006],[-.04,.053,.055,-.008],[.024,.045,.045],[.03,0,0]],
    [0,3,5,6],12,(p,a,i,tone)=>{
      p[0]=(p[0]+s*.008*Math.sin(i*.68))*fit
      p[2]*=fit
      tone.multiplyScalar(.93+.15*s*Math.sin(a)-.12*Math.cos(a))
    })
}

// Profiled daypack and storm shell. The rear is seen through most of a walk,
// so the seams, zipper pulls and webbing are modelled on both sides.
function traveller(torso,{loft,line,ribbon}){
  const fabric=0x293848,web=0x1c2834,trim=0x617381,cork=0xb4814b
  loft(fabric,[[.018,0,0,-.17],[.022,.114,.071,-.175,0,web],[.048,.15,.097,-.177,0,web],
    [.112,.158,.104,-.172],[.314,.156,.095,-.162],[.387,.131,.086,-.152],
    [.419,.078,.05,-.147],[.42,0,0,-.145]], [0,2,5,7],20,(p,a,i,tone)=>{
      if(i>0&&i<7){
        p[2]-=.016*Math.cos(a)**2
        tone.multiplyScalar(.92+.11*Math.cos(4*a))
      }
    })
  loft(0x40525e,[[.062,0,0,-.249],[.069,.093,.041,-.26,0,web],[.092,.116,.049,-.26],
    [.179,.123,.048,-.255],[.202,.112,.045,-.25,0,web],[.215,.103,.042,-.249],[.219,0,0,-.245]],
    [0,2,4,6],16)
  line(trim,[[-.117,.18,-.266],[-.086,.194,-.29],[0,.195,-.306],[.085,.194,-.29],[.117,.18,-.266]],.003)
  line(web,[[-.044,.399,-.146],[-.04,.446,-.143],[.04,.446,-.143],[.044,.399,-.146]],.01)
  torso.band(cork,0,.286,-.282,.065,.037,.008)
  torso.band(0x815532,0,.286,-.287,.048,.009,.002)
  torso.band(cork,-.075,.174,-.3,.011,.036,.007,.21)
  line(0x172b32,[[0,-.07,.172],[0,-.017,.155],[0,.067,.124],[0,.134,.125],[0,.31,.148],[0,.46,.136]],.005)
  for(const s of [-1,1]){
    // Padded curved straps, compression tapes and a side pocket.
    line(web,[[s*.113,.344,-.187],[s*.131,.437,-.097],[s*.131,.475,.008],
      [s*.137,.405,.1],[s*.132,.273,.115],[s*.164,.15,.062],[s*.18,.099,-.033],[s*.131,.114,-.168]],.019)
    line(0x53676f,[[s*.133,.444,.073],[s*.137,.405,.117],[s*.132,.273,.133]],.004)
    line(trim,[[s*.119,.075,-.255],[s*.133,.229,-.232],[s*.125,.342,-.221],
      [s*.089,.393,-.218],[0,.403,-.217]],.0032)
    loft(web,[[.05,.018,.046,-.161,s*.13],[.066,.033,.062,-.164,s*.133],
      [.153,.035,.064,-.167,s*.139],[.165,.033,.059,-.167,s*.139,trim]],null,10)
    torso.band(0x778588,s*.134,.265,.133,.036,.018,.007,-s*.13)
    ribbon(0x233c40,[[s*.03,.302,.145,.001],[s*.095,.305,.132,.007],[s*.13,.305,.106,.002]])
    line(0x1e3338,[[s*.079,.095,.114],[s*.135,-.008,.122]],.006)
    line(0x507578,[[s*.089,.091,.11],[s*.144,-.008,.118]],.002)
  }
}

function outerwear(torso,{loft,line,ribbon},index){
  const {shade,coat}=locals[index]
  if(index===8||index===14){
    // Down baffles with recessed seams, standing collar and zip tape.
    const rows=[],zip=[]
    for(let j=0;j<7;j++){
      const y=-.086+j*.076,w=[.226,.216,.204,.20,.21,.227,.221][j],d=[.192,.18,.146,.14,.152,.162,.148][j]
      rows.push([y,w,d],[y+.033,w+.012,d+.009],[y+.067,w,d],[y+.071,w-.006,d-.005,0,0,shade])
      zip.push([0,y+.031,d+.012])
    }
    loft(coat,rows,[0,9,18,27],18,(p,a,i,tone)=>{
      p[1]-=.012*Math.sin(a)**2+.004*Math.cos(a*3+i*.2)
      tone.multiplyScalar([.79,1.11,.88,.68][i%4])
    })
    line(0x282e31,zip,.006)
    loft(shade,[[.419,.149,.119],[.477,.121,.121],[.525,.101,.103],[.52,.066,.065]],[0,2,3],16)
    for(const s of [-1,1])line(shade,[[s*.116,.11,.128],[s*.165,-.026,.146]],.006)
    torso.band(0x92979a,0,.379,.165,.014,.032,.008)
    return
  }
  if([6,9,13,15].includes(index)){
    // Tailored overcoat with notched lapels and leather welt pockets.
    loft(index===6?0x5c4232:0xb2aaa0,[[.283,.009,.009,.137],[.414,.056,.041,.093],
      [.494,.082,.081,.017],[.506,.065,.067,.009],[.503,.052,.054,.007]],[0,2,4],14)
    for(const s of [-1,1]){
      ribbon(shade,[[s*.008,.217,.138,0],[s*.067,.34,.142,.08,.008],[s*.131,.408,.107,.041],[s*.144,.391,.099,0]])
      ribbon(coat,[[s*.035,.437,.131,.012],[s*.093,.454,.118,.043,.005],[s*.142,.463,.07,0]])
      line(shade,[[s*.088,.059,.114],[s*.131,-.011,.127]],.006)
    }
    for(const [y,z] of [[.183,.126],[.074,.12],[-.035,.166]])torso.band(0x392c28,0,y,z,.014,.014,.006)
  }else{
    // Ribbed high collar, angled yoke and a short weatherproof zip.
    loft(shade,[[.431,.091,.098,.028],[.483,.098,.1,.011],[.526,.087,.09,.003],
      [.53,.058,.061,.005]],[0,2,3],16)
    line(0x282e2d,[[0,.54,.092],[0,.455,.132],[0,.32,.145],[0,.21,.138],[0,.144,.123]],.004)
    for(const s of [-1,1]){
      ribbon(shade,[[0,.342,.142,.014],[s*.104,.36,.128,.018,.007],[s*.172,.383,.082,.014]])
      line(shade,[[s*.074,.081,.117],[s*.147,-.008,.112]],.005)
    }
    if(index===7||index===12){
      line(0x503b2b,[[-.111,.459,.093],[-.044,.375,.145],[.036,.276,.145],[.13,.061,.122]],.012)
      torso.band(0x886141,.136,.04,.126,.144,.112,.063,.17,true)
      torso.band(0x6d4c37,.137,.071,.164,.148,.053,.013,.17,true)
    }
  }
}
