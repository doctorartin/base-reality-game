// From the south-east corner of Stortorget to the BCF / Palladium block.
// Separate ground planes follow the store plots and the old brick house
// turns the corner onto Skomakaregatan without closing off the side street.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {ridge,lathe,frustum,sphere,elevation} from './detail.js'
import {front,mansion,casement,pane,awningDoor} from './heritage.js'
import {storefront,frontage,blade} from './retail.js'
import {sconce,table,blooms,chalk,crowdRail} from './streetcraft.js'

const {cos,sin,PI,min,max,abs,round}=Math
const black=0x29302c,ebony=0x2c2320,ash=0x80776d,stone=0xbeb3a4,dark=0x524c44,
  ivory=0xefe1c9,plaster=0xf2e5d3,cream=0xe6c79e,red=0x902823,wood=0x664332,
  lead=0x525451,ink=0x39464b,copper=0x9dad9e,gilt=0xc6a067,green=0x2c443a,
  brick=0xd7b5a2,white=0xf8f5ed

function merchant(b,q,near){
  const h=10.607
  const f=front(b,q,1)
  const d=9.372
  mansion(b,q,near,h,0xf5c1a8,A.bond,3,[1,2],0xcc8d6a,3.151)
  ridge(b,...f.pt(f.w*.5,-d*.514),f.w+.092,d+.328,f.angle,h,5.575,0xe79976,0xe4b08a,A.pantile)
  // The cut limestone bands pass between the windows, never across them.
  function stripe(g,wide=true){
    const W=g.w,n=wide?5:3
    for(const y of [.873,1.467,2.973,3.782,4.248,4.773,6.163,7.011,7.417,8.107,9.483,10.06]){
      g.panel(0,y,W,.123,ivory,.027,A.dressed,[0,0,W/4,.05])
    }
    g.panel(0,0,W,.721,ash,.035,A.dressed,[0,0,W/4,.27])
    for(const y of [4.077,7.186,10.31])g.lip(W*.5,y,W,.133,.17,0xe2b49a,.074,true)
    for(let i=0;i<n;i++){
      const u=(i+.52)*W/n
      for(let j=0;j<3;j++){
        const s=j===0&&wide
        if(s&&i===2){
          awningDoor(g,u,1.588,.027,2.996,'',near,0x684732)
          g.sign(u,3.379,2.059,.279,'Peak Performance','#222728','#f8f2de',.194)
          continue
        }
        const y=[1.075,4.993,8.081][j]
        const w=s?1.831:j===0?1.323:j===1?1.203:.953
        const height=[2.45,1.886,1.582][j]
        g.arch(u,y-.096,w+.16,height+.197,.365,ebony,.067)
        g.arch(u,y,w,height,.272,white,.089,s?A.retail:A.frame,7,s?pane(i,0,2,1):pane(i,j))
        g.lip(u,y-.104,w+.331,.174,.213,ivory,.054)
        if(near){
          g.voussoirs(u,y+height-.273,w/2+.065,.357,.174,0xe5ad8d,.213,11,A.bond)
          g.box(u,y+height+.154,.193,.263,.178,ivory,.192)
          g.panel(u-.032,y,.065,height,black,.135)
          g.panel(u-w*.5,y+height-.441,w,.065,black,.135)
          if(!s)for(const d of [-1,1])g.panel(u+d*w*.281-.018,y,.036,height-.444,wood,.129)
        }
      }
      if(near&&wide&&i<4){
        const x=u+W/n*.472
        for(const y of [3.721,7.509]){
          g.beam(x-.162,y-.141,x+.168,y+.141,.04,black,.079)
          g.beam(x+.162,y-.141,x-.168,y+.141,.04,black,.079)
        }
      }
    }
  }
  stripe(f)
  // A projecting stepped end gable, independent of the two small
  // cadastral edges underneath on the Skomakaregatan side.
  const g=elevation(b,[130.04,475.359],[139.875,475.354]),u=g.w*.5
  g.panel(0,-.024,g.w,h+.041,0xe9b99a,.011,A.bond,[0,0,g.w/3.15,h/3.15])
  stripe(g,false)
  for(let i=0;i<8;i++){
    const w=g.w-i*1.221,y=h+i*.751
    g.box(u,y+.257,w,.818,.261,0xf6c29d,.154,A.bond,3.076)
    g.lip(u,y+.681,w+.131,.146,.325,ivory,.017,true)
  }
  for(const [x,y,w,h] of [[-1.355,10.926,1.023,1.662],[1.355,10.926,1.023,1.662],[0,13.114,.794,1.302]]){
    g.arch(u+x,y,w,h,.29,black,.371,A.frame,8,pane(2,1))
    g.voussoirs(u+x,y+h-.29,w*.5+.054,.336,.145,0xe79972,.454,7,A.bond)
    g.lip(u+x,y-.036,w+.151,.109,.177,ivory,.291)
  }
  g.sign(u,3.46,2.873,.292,'Skomakaregatan','#213644','#fff8e9',.247,'bold',31)
  f.sign(.967,3.391,1.751,.264,'Södergatan','#213644','#fff8e9',.241,'bold',31)
  if(near){
    for(const x of [.256,f.w-.25])f.line(x,.151,.239,x,h-.1,.239,.062,lead,6)
    for(const x of [f.w*.393,f.w*.607])sconce(b,f,x,2.726)
  }
}

function bank(b,q,near){
  const h=16.171
  const w=front(b,q,8),u=w.w*.5,W=w.w
  mansion(b,q,near,h,0xe0b198,A.bond,4,[8],stone)
  frustum(b,...w.pt(u,-20.347),W+.245,41.178,w.angle,h,4.788,W-5.77,34.184,0x67696b,A.roof)
  w.panel(0,.01,W,5.72,0x928576,.049,A.dressed,[0,0,W/3.524,1.78])
  for(const y of [.583,5.5,6.053,9.45,15.567,15.99]){
    w.lip(u,y,W+.241,y===5.5?.401:.214,.396,stone,.043,true)
  }
  const step=W/7
  for(let i=0;i<7;i++){
    const x=(i+.5)*step
    const light=i===3
    w.arch(x,.375,2.62,4.644,1.308,ebony,.132)
    w.arch(x,.565,2.318,4.301,1.149,0xddd8c9,.167,A.reflection)
    w.voussoirs(x,3.769,1.41,1.382,.29,stone,.364,14,A.dressed)
    w.panel(x-1.212,3.59,2.421,.159,black,.226)
    if(near){
      for(const d of [-1,0,1])w.panel(x+d*.562-.037,.59,.074,3.129,black,.215)
      w.box(x,5.073,.416,.461,.292,ivory,.331)
    }
    if(light){
      w.box(x,1.83,2.571,3.538,.411,black,.132)
      for(const s of [-1,1]){
        w.panel(x+s*.511-.474,.177,.933,2.665,0x8c9495,.352,A.reflection)
        w.box(x+s*.144,1.173,.055,.738,.14,gilt,.406)
      }
      w.sign(x,3.075,2.497,.471,'Handelsbanken','#103b65','#f5f8ee',.391,'bold',32)
      w.lip(x,3.629,3.551,.224,1.114,0x373635,.215,true)
    }
    for(let j=0;j<3;j++){
      const y=6.453+3.031*j
      casement(w,x,y,j===2?1.326:1.689,j===2?2.061:2.387,near,stone,j===0?.37:0,.076,i,1)
      if(!near)continue
      w.lip(x,y-.399,2.015,.212,.181,0xae6d4f,.02,true)
      if(j===0)for(const k of [-1,1])w.box(x+1.174*k,7.666,.226,2.95,.295,ivory,.211,A.dressed)
    }
    if(i%2===1){
      w.box(x,h+1.06,2.438,2.178,2.017,0x674a3d,-.836,A.bond)
      casement(w,x,h+.298,1.404,1.656,near,stone,.299,.203,i)
      ridge(b,...w.pt(x,-1.056),2.846,2.817,w.angle,h+2.106,1.112,0xa8b4ab,stone,A.copper)
    }
    if(near&&i<6){
      w.box(x+step*.5,10.871,.326,9.48,.221,0xe4b390,.119,A.bond,3)
      if(i===2||i===3)sconce(b,w,x+step*.5,3.065,.651,.214)
    }
  }
  w.sign(u,5.241,7.48,.739,'Handelsbanken','#173458','#fffbec',.481,'bold',39)
  for(const side of [-1,1])w.line(u+side*2.868,6.122,.451,u+side*2.866,7.297,2.997,.035,0xbfb8ab)
}
function palladium(b,q,near){
  const H=16.192,f=front(b,q,2),W=f.w,x=W*.627
  mansion(b,q,near,H,0xe6d6c6,A.plaster,4,[2],ivory)
  frustum(b,...f.pt(W*.5,-9.613),W+.322,19.785,f.angle,H,4.427,W-4.953,15.834,0x534e49,A.roof)
  f.panel(0,.01,W,5.194,0xb7ad9e,.056,A.dressed,[0,0,W/3.798,1.44])
  for(const y of [5.351,9.247,15.266,15.985])f.lip(W*.5,y,W+.221,.243,.355,cream,.081,true)
  const dx=W/8
  for(let i=0;i<8;i++){
    const u=(i+.5)*dx
    for(let k=0;k<3;k++){
      const y=6.101+k*3.267
      casement(f,u,y,1.233,2.174,near,plaster,k===0?.393:0,.085,i,1)
      if(near&&k===1){
        f.box(u,y-.268,1.815,.138,.584,stone,.337)
        crowdRail(b,...f.pt(u,.548),f.angle,1.759,metalGate,y-.155,.674)
      }
    }
    if(i&&i%2===0){
      f.box(u,H+.883,2.335,1.929,2.308,0x786357,-1.066,A.roof)
      casement(f,u,H+.153,1.25,1.39,near,stone,.117,.127,i)
      ridge(b,...f.pt(u,-1.211),2.657,2.597,f.angle,H+1.844,.881,0x564f45,cream,A.roof)
    }
  }
  frontage(f,.11,W*.404,4.89,'Din Sko',near,{step:3.64,bg:'#694139',entry:.486,stock:'footwear'})
  f.arch(x,.032,5.463,4.734,1.219,ebony,.16)
  f.voussoirs(x,3.555,2.759,1.25,.331,ivory,.42,17,A.dressed)
  for(const s of [-1,0,1])storefront(f,x+s*1.554,1.529,3.212,null,near,{door:true,back:.184,frame:wood})
  f.lip(x,3.576,6.13,.281,1.595,0x65463a,.151,true)
  f.sign(x,3.848,6.641,1.247,'PALLADIUM','#00000000','#c8192d',1.656,'@marquee',66)
  for(const s of [-1,1]){
    const u=x+s*3.743
    f.box(u,1.612,1.267,1.831,.167,gilt,.213)
    f.panel(u-.583,.765,1.166,1.722,s===-1?red:ink,.304)
    f.sign(u,2.122,.975,.202,s===-1?'MUSIK':'DANS',s===-1?'#902823':'#39464b','#fff5dc',.328)
    if(near){
      f.panel(u-.356,.976,.714,.086,white,.332)
      for(let j=0;j<5;j++)f.panel(u-.206,1.36+j*.111,.411-.036*j,.021,cream,.333)
      sconce(b,f,u,2.781,.469,.174)
    }
  }
  if(near)for(let i=0;i<8;i++){
    const [X,Z]=f.pt(x+(i-3.5)*.737,1.532)
    b.post(X,3.387,Z,.065,.09,0xffe6a4,6)
  }
}
const metalGate=0x414242
export const southFronts={432453:merchant,27302:bank,131152:palladium}

// Optimistorkestern. These small independent bronzes face south, the drum
// major in front. Their narrow bases leave room to step in between them.
const band=Array.from({length:5},(_,i)=>[146.73+i*.074,380.578-1.773*i,-.023+.085*sin(i*1.651)])
const inked=0x3f4a42,brass=0xb18a54,patina=0x65746b
function bandMember(b,near,i,x,z,a){
  const pt=(u,y,v)=>{const [U,V]=from(x,z,a,u,v);return [U,y,V]}
  const bar=(p,q,r,c=inked)=>b.link(pt(...p),pt(...q),r,c,5)
  const orb=(x,y,z,r,c=patina)=>sphere(b,...pt(x,y,z),r,r,r,c,4)
  const h=[1.695,1.446,1.535,1.49,1.392][i]
  const foot=i%2?-1:1
  const hips=h*.459
  const shoulders=h-.293
  for(const s of [-1,1]){
    const f=s*foot
    const knee=[s*.067,hips*.583,f*.18+.14]
    const ankle=[s*.078,f<0?.132:.068,f*.347]
    bar([s*.096,hips+.077,-.033],knee,.071)
    bar(knee,ankle,.055)
    const [u,v]=from(x,z,a,ankle[0],ankle[2]+.066)
    b.box(u,ankle[1]-.018,v,.127,.099,.272,inked,a)
    if(f<0)bar([s*.074,.081,-.231],[s*.078,.025,-.206],.042,patina)
    else b.box(u,.027,v,.146,.039,.273,patina,a)
  }
  // Faceted flared tunic and the flat, crested caps have the geometry of
  // cast-metal figures, intentionally different from passing pedestrians.
  lathe(b,x,z,[[hips-.137,.19],[hips-.06,.198],[hips+.21,.143],[shoulders,.232],[shoulders+.054,.073]],
    inked,-1,7,.735,a)
  b.post(x,hips-.153,z,.033,.193,inked,7)
  const [u,v]=from(x,z,a,0,.065)
  b.post(u,shoulders+.036,v,.115,.062,inked,5)
  const y=h-.123
  sphere(b,u,y,v,.107,.136,.105,patina,5)
  b.post(u,y+.105,v,.037,.164,inked,7)
  b.post(u,y+.133,v,i===0?.178:.091,.099,inked,7,.13)
  if(near){
    bar([0,y,.134],[0,y-.061,.223],.041,brass)
    for(const k of [-1,1])bar([.076*k,y+.025,.154],[.021*k,y+.019,.167],.013,black)
    for(const y of [hips+.254,hips+.354,hips+.454])orb(0,y,.139,.021,gilt)
  }
  function arm(s,elbow,wrist){
    bar([s*.181,shoulders-.022,0],elbow,.058)
    bar(elbow,wrist,.048)
    orb(...wrist,.054)
  }
  const mouth=[0,y-.058,.179]
  function bell(o,h,r){
    // Bell mouth and the darker interior face of a brass instrument.
    function p(i,k,t){
      const theta=PI*i/5
      return pt(o[0]+k*cos(theta),o[1]+k*sin(theta),o[2]+t)
    }
    for(let i=0;i<10;i++){
      b.face(p(i,.041,0),p(i+1,.041,0),p(i+1,r,h),p(i,r,h),brass)
      b.face(p(i,r,h),p(i+1,r,h),p(0,0,h-.069),null,ebony)
    }
  }
  if(i===0){
    arm(-1,[-.246,y-.134,.273],[-.278,y+.175,.343])
    arm(1,[.257,shoulders-.246,-.21],[.185,hips+.216,-.136])
    bar([-.283,y-.217,.31],[-.241,y+.481,.37],.019,brass)
    orb(-.241,y+.502,.372,.059,brass)
    bar([.145,hips-.182,.161],[-.153,shoulders,.139],.027,brass)
  }else if(i===3){
    arm(-1,[-.268,shoulders-.231,.163],[-.178,hips+.331,.331])
    arm(1,[.267,shoulders-.231,.161],[.187,hips+.374,.363])
    const [x,z]=from(u,v,a,0,.267)
    b.post(x,hips+.073,z,.242,.233,patina,11)
    b.post(x,hips+.302,z,.022,.241,brass,11)
    for(const s of [-1,1])bar([s*.172,hips+.368,.343],[s*.026,hips+.626,.415],.017,brass)
  }else if(i===4){
    arm(-1,[-.231,shoulders-.249,.101],[-.054,y-.374,.31])
    arm(1,[.194,shoulders-.218,.15],[.056,y-.289,.274])
    bar(mouth,[.011,y-.339,.236],.032,brass)
    bar([.011,y-.349,.238],[.024,y-.592,.431],.061,brass)
    bar([.024,y-.59,.429],[.015,y-.446,.524],.072,patina)
    bell([.015,y-.416,.535],.095,.128)
  }else{
    arm(-1,[-.268,shoulders-.084,.169],[-.063,y-.083,.38])
    arm(1,[.253,shoulders-.112,.124],[.037,y-.125,.301])
    const d=i===1?.604:.522
    bar(mouth,[0,y-.053,d],.037,brass)
    bar([-.027,y-.156,.209],[0,y-.156,d-.11],.024,brass)
    for(const k of [.336,.378,.428])bar([.014,y-.179,k],[.014,y-.005,k],.012,patina)
    bell([0,y-.053,d],.165,i===1?.142:.178)
    if(i===2){
      bar([.085,y-.082,.221],[.085,y-.079,.871],.015,brass)
      bar([.085,y-.079,.871],[.069,y-.146,.861],.018,brass)
      bar([.069,y-.146,.861],[.058,y-.149,.244],.016,brass)
    }
  }
}

const stands=[
  [142.69,396.828,.027],[154.859,405.124,.016],[156.86,443.627,-.095],
  [143.19,456.01,.016],[141.21,494.219,-.054],[141.655,519.924,-.078],
  [155.25,551.654,-.118],[152.621,600.66,.067]
]
const line=[
  [149.756,368.28],[149.441,390.245],[149.731,415.94],[149.531,463.642],
  [147.519,475.716],[146.881,485.12],[147.298,508.716],[148.867,545.301],
  [150.43,570.247],[150.613,590.271],[151.398,616.398]
]
export function promenade(b,q,near){
  for(const [i,p] of band.entries())bandMember(b,near,i,...p)
  // Narrow, differently sized stone bands carry the alignment of the
  // former carriageway across the main pedestrian street.
  for(let i=1;i<line.length;i++){
    const [x,z]=line[i-1],[u,v]=line[i],w=Math.hypot(u-x,v-z)
    const a=Math.atan2(z-v,u-x)
    if(i===5||i===6||i===9)continue
    for(const d of [-1,1]){
      const at=t=>from(x,z,a,w*.5,t*d)
      const [m,n]=at(4.34)
      b.flat(m,.009,n,w+.042,1.063,a,0xd3cfc6,A.cobble,[0,0,w/2.5,.4])
      for(const p of [3.694,4.963]){
        const [U,V]=at(p)
        b.flat(U,.011,V,w+.051,.193,a,0xcac8bf,A.dressed,[0,0,w/3.2,.072])
      }
      if(near)for(let f=4.68;f<w-1;f+=11.371){
        const [X,Z]=from(x,z,a,f,4.341*d)
        b.flat(X,.021,Z,.398,.342,a,0x444342)
        for(let j=0;j<6;j++){
          const [l,k]=from(X,Z,a,.054*j-.131)
          b.flat(l,.028,k,.016,.276,a,ash)
        }
      }
    }
  }
  for(const [x,z,a] of stands){
    if(near)blooms(b,x,z,a,1.716,.013,0xb34c5b,0x514b43)
    else b.box(x,.361,z,1.704,.72,.554,0x526045,a)
  }
  if(near){
    chalk(b,141.41,529.854,1.353,'PALLADIUM',0xb1312d)
    chalk(b,140.689,520.364,1.672,'MENY')
  }
}
export function southItems(nav,add){
  for(const [x,z,a] of band)nav.block(x,z,.519,.886,a,1.736)
  for(const [x,z,a] of stands)nav.block(x,z,1.681,.557,a,.831)
  nav.block(141.41,529.854,.704,.531,1.353,1.108)
  nav.block(140.689,520.364,.707,.536,1.672,1.09)
  for(const [x,z] of [[152.16,377.91],[143.231,409.43],[153.416,421.736],[142.61,442.871],
    [155.478,468.843],[141.663,490.152],[151.471,512.16],[142.382,543.796],[154.281,560.714]]){
    add('lamp',x,z,.02,.168,.168,4.864,{old:true})
  }
  for(const [x,z] of [[154.101,386.044],[153.418,423.511],[141.935,446.133],
    [143.64,514.683],[141.996,548.643],[143.144,550.711],[143.485,552.567],[154.363,558.933]]){
    add('bicycle_parking',x,z,1.534,1.862,1.423,1.11)
  }
}

