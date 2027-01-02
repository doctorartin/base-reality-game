// SPDX-License-Identifier: MIT
// Original procedural response fleet. Vehicles face +X, people face +Z.
// All dimensions are local metres. Batch fixed fittings into their moving part.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {alignWeapon} from '../people.js'
import {officerWord} from './markings.js'
import {dressOfficer} from '../polis.js'

const {sin,cos,PI,abs,max,min}=Math,tau=2*PI,sides=[-1,1]
const black=0x10151a,rubber=0x24292c,steel=0x4c565a,rim=0xb3bfc1,silver=0xd9e1df
const ink=0x142126,pine=0x253d33,olive=0x506545,lichen=0x89906b,web=0x374837
const white=0xf5f8ee,blue=0x0052ab,navy=0x003675,lime=0xd7f643,amber=0xffbb33,red=0xdf2534
const camo=-1,cache=new Map()
let cloth

// A single repeat of hand-cut, angular M90-style shapes. The first texel is
// white for plain trim, so a flag, metalwork and fabric can share one draw.
function splinter(){
  if(cloth)return cloth
  const n=128,pixels=new Uint8Array(n*n*4)
  function paint(c,points){
    for(let y=0;y<n;y++){
      const crossings=[]
      for(let i=0,j=points.length-2;i<points.length;j=i,i+=2){
        const a=points[i+1],b=points[j+1]
        if((a>y)!==(b>y))crossings.push(Math.round(points[i]+(points[j]-points[i])*(y-a)/(b-a)))
      }
      crossings.sort((a,b)=>a-b)
      for(let k=0;k<crossings.length;k+=2)for(let x=crossings[k];x<crossings[k+1];x++){
        const i=4*(n*y+x)
        pixels[i]=c>>16;pixels[i+1]=c>>8;pixels[i+2]=c;pixels[i+3]=255
      }
    }
  }
  const fir=0x325540,leaf=0x668347,straw=0xb1b374,charcoal=0x192926
  paint(fir,[0,0,128,0,128,128,0,128])
  paint(leaf,[0,0,31,0,17,14,53,22,44,32,63,52,47,51,28,40,0,46])
  paint(leaf,[75,0,114,0,128,21,128,46,99,36,101,21,73,30,58,18])
  paint(leaf,[0,62,15,66,8,79,47,84,37,96,55,119,31,128,0,128])
  paint(leaf,[128,62,128,113,114,128,75,128,80,100,55,97,76,80,71,55,86,74,114,85])
  paint(straw,[3,35,25,24,46,26,38,33,49,49,31,44,23,36])
  paint(straw,[53,77,69,67,89,85,81,91,112,107,79,103,71,90])
  paint(straw,[83,9,112,2,106,11,117,25,98,19])
  paint(charcoal,[4,71,16,48,29,59,57,62,47,70,30,66,15,79])
  paint(charcoal,[57,40,89,23,82,42,101,46,112,63,91,55,75,62])
  paint(charcoal,[12,98,32,88,30,102,58,107,44,113,27,110,24,121])
  pixels.fill(255,0,4)
  const map=new T.DataTexture(pixels,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true
  map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true
  return cloth=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map})
}

// Indexed section lofts give fabric smooth normals. Flat armour panels,
// lettering and trim keep their sharp edges. No DOM, image or font loads.
function kit(repeat=3.45){
  const pos=[],rgb=[],uv=[],ix=[],colour=new T.Color()
  function vertex(c,x,y,z,u,v){
    const i=pos.length/3
    pos.push(x,y,z)
    colour.setHex(c===camo?white:c).toArray(rgb,3*i)
    if(c===camo)uv.push(u??(x+.68*z)/repeat,v??(y-.83*z+.14*x)/repeat)
    else uv.push(1/256,1/256)
    return i
  }
  function face(c,...points){
    const k=pos.length/3
    if(Array.isArray(c))points.forEach((p,i)=>vertex(c[i],...p))
    else for(const p of points)vertex(c,...p)
    for(let i=2;i<points.length;i++)ix.push(k,k+i-1,k+i)
  }
  function box(c,x,y,z,w,h,d,roll=0,tilt=0,turn=0){
    const a=cos(roll),b=sin(roll),e=cos(tilt),f=sin(tilt),g=cos(turn),j=sin(turn)
    const p=[]
    for(const k of sides)for(const l of sides)for(const m of sides){
      const X=m*w/2,Y=l*h/2,Z=k*d/2
      const u=X*a-Y*b,v=X*b+Y*a,t=v*f+Z*e
      p.push([x+u*g+t*j,y+v*e-Z*f,z+t*g-u*j])
    }
    for(const [a,b,e,f] of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3]])
      face(c,p[a],p[b],p[e],p[f])
  }
  function rod(c,A,B,r,end=r,n=8){
    const axis=new T.Vector3().subVectors(new T.Vector3(...B),new T.Vector3(...A)).normalize()
    const u=new T.Vector3(0,abs(axis.y)<.9?1:0,abs(axis.y)<.9?0:1).cross(axis).normalize()
    const v=new T.Vector3().crossVectors(axis,u),a=[],b=[]
    for(let i=0;i<n;i++){
      const q=cos(tau*i/n),t=sin(tau*i/n),x=q*u.x+t*v.x,y=q*u.y+t*v.y,z=q*u.z+t*v.z
      a.push([A[0]+r*x,A[1]+r*y,A[2]+r*z])
      b.push([B[0]+end*x,B[1]+end*y,B[2]+end*z])
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      face(c,a[i],a[j],b[j],b[i])
    }
    face(c,...a.reverse());face(c,...b)
  }
  function rings(c,rows){
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i]
      for(let j=0;j<a.length;j++){
        const k=(j+1)%a.length
        face(c,a[j],a[k],b[k],b[j])
      }
    }
    face(c,...rows[0].slice().reverse());face(c,...rows.at(-1))
  }
  // Section = height, aft, nose, half breadth, aft and front corner cuts.
  function hull(c,rows){
    rings(c,rows.map(([y,a,b,w,f=.1,h=f])=>[
      [a,y,w-f],[a+f,y,w],[b-h,y,w],[b,y,w-h],
      [b,y,-w+h],[b-h,y,-w],[a+f,y,-w],[a,y,-w+f]
    ]))
  }
  function cut(c,rows,n=12,offset=0){
    for(const [i,[y,w,d,z=0,x=0,slope=0]] of rows.entries())for(let j=0;j<=n;j++){
      const a=tau*j/n,h=y+slope*cos(a)
      const k=vertex(c,x+w*sin(a),h,z+d*cos(a),j/n+offset,h/repeat)
      if(i&&j)ix.push(k-n-2,k-n-1,k-1,k-1,k-n-1,k)
    }
  }
  function finish(){
    const geo=new T.BufferGeometry()
    geo.setIndex(ix)
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.computeVertexNormals()
    return geo
  }
  return {face,box,rod,rings,hull,cut,finish}
}

function batch(key,draw,repeat){
  if(!cache.has(key)){
    const b=kit(repeat)
    draw(b)
    cache.set(key,b.finish())
  }
  return cache.get(key)
}
function attach(parent,part,name,x=0,y=0,z=0){
  part.name=name;part.position.set(x,y,z);parent.add(part)
  if(part.isMesh)part.receiveShadow=!part.material.isMeshBasicMaterial
  return part
}
function flag({face,mark},map,w){
  if(mark&&mark!=='SE')return
  function stripe(c,x,y,a,b,h){
    const p=(u,v)=>map(u*w,v*w,h)
    face(c,p(x,y),p(a,y),p(a,b),p(x,b))
  }
  stripe(0x065ea8,-.5,-.3125,.5,.3125,0)
  stripe(0xffce36,-.5,-.0625,.5,.0625,.001)
  stripe(0xffce36,-.1875,-.3125,-.0625,.3125,.0012)
}
function polis({face,mark},map,w,c=navy){
  // Condensed block letters on either a door, the bonnet or a barrier.
  const stroke=(x,y,a,b)=>{
    const p=(u,v)=>map(w*(u-15)/30,w*(v-4)/30)
    face(c,p(x,y),p(a,y),p(a,b),p(x,b))
  }
  if(mark&&mark!=='SE')return officerWord(mark,(x,y,w,h)=>stroke(x,y,x+w,y+h),30)
  for(const s of [[0,0,1.8,8],[1.8,6.4,5.6,8],[4,3.3,5.6,6.4],[1.8,3,4,4.6],
    [7,0,8.8,8],[8.8,0,11.3,1.6],[8.8,6.4,11.3,8],[11.3,0,13,8],
    [14.5,0,16.3,8],[16.3,0,19.5,1.6],[21,0,22.8,8],
    [24.2,6.4,30,8],[24.2,4.8,26,6.4],[24.2,3.2,30,4.8],[28.2,1.6,30,3.2],[24.2,0,30,1.6]])stroke(...s)
}

// Strv 122 proportions. Seven large road wheels, elevated end wheels,
// a low glacis, ribbed engine deck and a separate wedge-armoured turret.
function tankBody(b){
  const {hull,box,rod,face}=b
  hull(web,[[.34,-3.18,2.77,1.08],[.85,-3.68,3.54,1.24],[1.2,-3.69,3.7,1.24]])
  hull(camo,[[.87,-3.68,3.6,1.43],[1.12,-3.77,3.8,1.69,.13,.31],
    [1.37,-3.73,2.25,1.65,.12,.19],[1.4,-3.54,1.16,1.56]])
  rod(pine,[0,1.39,0],[0,1.51,0],1.3,1.29,20)
  box(black,-3.775,.982,0,.03,.21,2.54)
  for(const s of sides){
    const z=s*1.41
    box(black,0,1.075,z,7.23,.22,.64)
    box(olive,-.07,1.25,z,7.25,.134,.679)
    for(let i=0;i<10;i++){
      const x=-3.246+.714*i,y=i>4?.91:.973
      box(camo,x,y,s*1.687,.701,2*(1.304-y),.155)
      box(pine,x,1.238,s*1.765,.686,.028,.016)
      for(const d of sides)box(lichen,x+d*.241,1.183,s*1.773,.05,.038,.009)
    }
    box(rubber,-3.631,.881,z,.073,.813,.681,-.125)
    box(rubber,3.622,.939,z,.076,.596,.68,.17)
    box(ink,-3.765,1.105,z,.106,.141,.327)
    box(red,-3.824,1.105,z,.018,.081,.188)
    box(ink,3.536,1.27,z,.238,.224,.4)
    for(const k of sides){
      const offset=z+.091*k
      rod(steel,[3.64,1.276,offset],[3.686,1.276,offset],.083)
      rod(k>0?white:amber,[3.686,1.276,offset],[3.695,1.276,offset],.063)
    }
    box(web,3.604,1.39,z,.285,.037,.486)
    rod(steel,[3.442,.856,s*.88],[3.628,.746,s*.88],.067)
    rod(pine,[3.612,.757,s*.88],[3.612,.633,s*.88],.042)
    rod(steel,[3.612,.633,s*.88],[3.24,.757,s*.88],.038)
    const p=s*.709
    box(black,-3.024,1.404,p,1.028,.026,1.077)
    for(let i=0;i<11;i++)box(web,-3.476+.09*i,1.422,p,.042,.026,1.049)
    for(let i=0;i<8;i++)box(olive,-3.796,.976,s*(.12+i*.156),.025,.182,.056)
    // Raised tread strips on the sloping nose.
    for(let j=0;j<3;j++)box(web,3.083,1.253,s*(.68+j*.212),1.113,.027,.039,-.159)
    face(rubber,[3.64,.976,z-.31],[3.684,.89,z-.31],[3.684,.89,z+.31],[3.64,.976,z+.31])
  }
  box(black,3.78,1.045,0,.034,.127,.434)
  for(let i=-2;i<=2;i++)box(amber,3.802,1.044,i*.066,.01,.067,i===1?.021:.033)
}
function tankTurret(b){
  const {hull,box,rod,face}=b
  hull(camo,[[.027,-2.16,1.63,1.183,.17,.28],[.226,-2.54,2.31,1.483,.17,.737],
    [.485,-2.536,2.38,1.483,.17,.83],[.82,-2.43,1.508,1.301,.21,.56]])
  hull(olive,[[.82,-1.677,1.37,1.115,.21],[.878,-1.61,1.273,1.039,.26]])
  box(black,2.164,.415,0,.454,.462,.719)
  for(const s of sides){
    // Flared side cheeks and recessed rangefinder.
    const z=s*1.51
    face(camo,[1.45,.477,z],[2.407,.477,s*.643],[1.687,.81,s*.57],[.748,.812,s*1.319])
    face(pine,[1.45,.477,z],[2.407,.477,s*.643],[2.31,.405,s*.627],[1.391,.409,z])
    face(olive,[1.45,.477,z],[.748,.812,s*1.319],[.683,.79,s*1.413],[1.375,.45,z])
    for(let j=0;j<3;j++){
      const x=-2.095+.58*j
      box(pine,x,.437,z,.55,.473,.111)
      box(camo,x,.457,z+s*.068,.51,.396,.061)
      box(web,x,.642,z+s*.111,.55,.049,.03)
      box(lichen,x,.539,z+s*.115,.105,.054,.038)
    }
    box(pine,.226,.399,z,.536,.309,.047)
    flag(b,(x,y,d)=>[.226+s*x,.399+y,z+s*(.026+d)],.397)
    for(let i=0;i<4;i++){
      const x=.744+.152*i
      rod(ink,[x,.452,s*1.411],[x+.065,.659,s*1.598],.057)
      rod(olive,[x+.065,.659,s*1.598],[x+.079,.703,s*1.639],.062)
    }
    // Hatch, periscope strip, stowage rail and aerial base.
    const h=s>0?-.63:-.12
    rod(pine,[h,.86,s*.587],[h,.953,s*.587],.373,.367,14)
    rod(olive,[h,.953,s*.587],[h,.99,s*.587],.314,.311,14)
    box(web,h,.997,s*.587,.239,.038,.052)
    for(let i=0;i<5;i++){
      const a=i*.57-1.14
      box(ink,h+.342*cos(a),.932,s*.587+.342*sin(a),.076,.05,.118,0,0,-a)
    }
    rod(steel,[-2.438,.891,s*1.134],[-1.402,.891,s*1.134],.016)
    for(const x of [-2.423,-1.428])box(ink,x,.81,s*1.134,.038,.195,.037)
    rod(web,[-1.355,.812,s*.927],[-1.355,1.036,s*.927],.064,.049)
    rod(black,[-1.355,1.036,s*.927],[-1.558,1.86,s*.983],.011,.005,5)
    box(ink,-2.523,.494,s*.584,.112,.476,1.086)
    for(let i=0;i<5;i++)box(olive,-2.593,.328+i*.085,s*.584,.051,.033,1.019)
  }
  for(const [x,y,z,w] of [[.822,.921,.68,.413],[.493,.949,-.733,.375],[-.575,1.09,-.761,.24]]){
    box(web,x,y,z,.308,.304,w)
    box(ink,x+.158,y,z,.018,.204,w*.806)
    box(0x51819a,x+.17,y+.021,z,.012,.124,w*.61)
    box(olive,x,y+.166,z,.37,.036,w+.027)
  }
}
function tankGun({box,rod}){
  box(web,.21,0,0,.665,.487,.648)
  rod(pine,[.42,0,0],[.73,0,0],.262,.193,12)
  for(const [x,u,c,r,t] of [[.702,4.432,olive,.149,.095],[.728,.822,pine,.188,.181],
    [1.617,1.704,web,.162,.162],[1.88,2.072,web,.14,.181],[2.072,2.758,camo,.181,.17],
    [2.758,2.87,web,.17,.121],[3.644,3.719,pine,.126,.126],[4.351,4.547,web,.124,.119],
    [4.547,4.569,steel,.119,.119],[4.569,4.574,black,.084,.084]])
    rod(c,[x,0,0],[u,0,0],r,t,12)
  box(ink,4.439,.132,0,.164,.081,.103)
}

// Cab-over 6×6. The open rear platform has folding gates and a raised
// circular pedestal. The cab roof sits below the traversing weapon.
function truckBody(b){
  const {hull,rod,box,face}=b
  box(ink,0,.809,0,6.567,.342,1.51)
  for(const x of [-2.336,-1.052,2.218])rod(black,[x,.521,-1.029],[x,.521,1.029],.113)
  hull(camo,[[1.133,1.18,3.349,1.139],[1.849,1.153,3.377,1.195],
    [2.499,1.17,3.199,1.162],[2.65,1.22,3.094,1.104,.153]])
  hull(olive,[[2.6,1.13,3.235,1.211],[2.719,1.195,3.102,1.134,.189]])
  box(web,3.237,.752,0,.367,.404,2.39)
  box(black,3.386,1.365,0,.04,.759,1.884)
  for(let i=0;i<6;i++)box(steel,3.41,1.076+i*.106,0,.026,.047,1.814)
  box(pine,3.415,1.716,0,.024,.126,1.91)
  box(olive,3.419,.763,0,.021,.259,.897)
  box(black,3.436,.808,0,.015,.118,.446)
  for(let i=-2;i<=2;i++)box(amber,3.446,.806,i*.066,.01,.067,i===1?.021:.033)
  box(web,-1.213,1.192,0,4.382,.195,2.439)
  box(camo,-3.315,1.581,0,.107,.639,2.378)
  box(ink,-3.306,.592,0,.148,.176,2.314)
  rod(pine,[-.5,1.287,0],[-.5,2.472,0],.603,.513,12)
  rod(olive,[-.5,2.27,0],[-.5,2.482,0],.674,.714,16)
  box(camo,-2.445,1.642,0,1.373,.731,1.83)
  for(const s of sides){
    const z=s*1.188
    // Recessed, split windscreen with twin wipers.
    face(ink,[3.389,1.859,0],[3.389,1.859,s*1.069],[3.21,2.51,s*.99],[3.21,2.51,0])
    face([0x172b33,0x1e3646,0x75939d,0x627c8d],[3.387,1.91,s*.038],[3.387,1.91,s*1.011],
      [3.232,2.465,s*.944],[3.232,2.465,s*.038])
    rod(black,[3.406,1.861,s*.421],[3.373,1.981,s*.691],.017)
    rod(black,[3.379,1.986,s*.171],[3.365,2.033,s*.894],.014)
    box(black,3.418,.805,s*.901,.035,.211,.49)
    box(silver,3.439,.81,s*.844,.024,.152,.285)
    box(amber,3.443,.81,s*1.055,.026,.15,.107)
    box(amber,3.165,2.627,s*.883,.063,.068,.142)
    box(ink,2.272,1.78,z,1.59,1.281,.049)
    box(camo,2.272,1.507,z+s*.023,1.556,.604,.042)
    face([0x19303d,0x234151,0x698c9b,0x4e6d80],[1.539,1.857,z+s*.03],[3.01,1.857,z+s*.03],
      [2.874,2.42,z+s*.03],[1.539,2.42,z+s*.03])
    box(steel,1.887,2.147,z+s*.04,.042,.589,.018)
    box(black,1.683,1.726,z+s*.048,.185,.049,.042)
    flag(b,(x,y,d)=>[2.455+s*x,1.569+y,z+s*(.047+d)],.338)
    for(const y of [2.413,1.727])rod(web,[3.017,y,z],[3.085,y,z+s*.166],.022)
    box(ink,3.085,2.079,z+s*.166,.149,.521,.098)
    box(steel,3.004,2.079,z+s*.166,.02,.459,.091)
    box(camo,2.196,1.122,s*1.019,1.439,.137,.472)
    for(const x of [1.525,2.889])box(pine,x,.888,s*1.019,.119,.69,.444,(x<2?-.31:.31))
    for(const x of [1.052,1.409])box(web,x,.823,s*.922,.049,.731,.051)
    for(const y of [.48,.739,1.01])box(steel,1.229,y,s*1.043,.467,.078,.371)
    box(olive,.343,.803,s*.976,1.032,.593,.478)
    for(const x of [.003,.676])box(web,x,.802,s*1.218,.066,.583,.027)
    box(web,-1.683,1.096,s*.99,2.624,.078,.537)
    box(rubber,-3.041,.686,s*.955,.068,.812,.544)
    box(ink,-3.272,.803,s*.849,.192,.25,.496)
    box(steel,-3.258,.678,s*.849,.083,.32,.073)
    box(red,-3.394,.794,s*.849,.098,.144,.423)
    box(amber,-3.447,.796,s*.978,.016,.111,.109)
    box(pine,-1.199,1.647,z,4.272,.68,.069)
    for(let i=0;i<6;i++){
      const x=-2.971+i*.708
      box(camo,x,1.648,z+s*.044,.655,.597,.049)
      box(web,x-.31,1.61,z+s*.061,.052,.749,.049)
      box(lichen,x-.31,1.799,z+s*.091,.052,.076,.027)
      box(steel,x,1.296,z+s*.046,.145,.076,.08)
    }
    box(black,-1.207,1.991,z,4.36,.063,.129)
    box(web,-2.42,2.016,s*.541,1.402,.051,.098)
    for(const y of [1.431,1.698])box(olive,-3.38,y,s*.593,.047,.063,1.123)
  }
  rod(steel,[.914,1.678,-.83],[.914,2.929,-.83],.092)
  rod(black,[.914,2.929,-.83],[.914,2.97,-.83],.084)
}
function mount({box,rod}){
  rod(ink,[0,-.766,0],[0,-.656,0],.71,.7,16)
  rod(olive,[-.337,-.667,0],[-.337,-.605,0],.339,.326,14)
  rod(black,[-.337,-.606,0],[-.337,-.59,0],.293,.293,14)
  rod(web,[.435,-.656,0],[.435,-.056,0],.114,.072)
  for(const s of sides){
    box(olive,.421,-.106,s*.123,.166,.359,.062)
    rod(pine,[.42,0,s*.14],[.42,0,s*.164],.081)
    box(web,.45,-.034,s*.356,.066,.489,.355)
    box(camo,.49,-.034,s*.356,.032,.46,.332)
    box(web,.423,.244,s*.433,.061,.118,.201)
    rod(steel,[-.493,-.63,s*.32],[-.493,-.392,s*.32],.024)
    rod(web,[-.493,-.392,s*.32],[-.093,-.655,s*.32],.028)
  }
}
function machineGun({rod,box}){
  box(black,-.033,0,0,.562,.171,.154)
  box(steel,-.042,.087,0,.436,.04,.135)
  box(ink,-.166,.139,0,.098,.077,.055)
  rod(steel,[.232,0,0],[.827,0,0],.071,.058,10)
  rod(black,[.726,0,0],[1.198,0,0],.036,.025)
  rod(ink,[1.106,0,0],[1.252,0,0],.04,.05)
  rod(black,[1.252,0,0],[1.258,0,0],.04)
  box(web,.073,-.098,.214,.304,.241,.205)
  box(olive,.073,.018,.214,.318,.041,.219)
  for(let i=0;i<6;i++)box(0xb3944b,.043,.059,.084+.026*i,.109,.024,.019)
  for(const s of sides){
    box(black,-.328,-.012,s*.089,.059,.187,.055)
    for(let i=0;i<8;i++)box(black,.289+.06*i,0,s*.063,.03,.044,.014)
  }
}
// High-roof patrol estate. The body sections terminate on the wheel arches,
// leaving a real opening rather than drawing a wheel on top of a door.
function patrolBody(b){
  const {face,box,rod,hull,rings}=b
  const stations=[-2.418,-2.337,-2.115,-1.993,-.982,.963,1.976,2.184,2.413]
  const centres=[-1.482,1.46]
  for(const x of centres)for(let i=0;i<=12;i++)stations.push(x+.412*cos(PI*i/12))
  rings(white,stations.sort((a,b)=>a-b).map(x=>{
    const f=max(0,x-1.087),h=.986-.112*f-.055*max(0,-x-1.925)
    const w=.937-.238*max(0,abs(x)-2.006)
    let y=.239
    for(const a of centres)if(abs(a-x)<.4119)y=.362+Math.sqrt(.412**2-(a-x)**2)
    return [[x,y,-.934*w],[x,y+.042,-w],[x,h-.092,-w],[x,h-.021,-w*.921],
      [x,h,-w*.786],[x,h,w*.786],[x,h-.021,w*.921],[x,h-.092,w],
      [x,y+.042,w],[x,y,.934*w]]
  }))
  box(ink,0,.225,0,4.259,.118,1.363)
  hull(0x243b4c,[[.942,-2.284,1.193,.86,.164,.063],[1.032,-2.226,1.102,.848,.139,.061],
    [1.451,-1.955,.429,.716,.117,.045],[1.514,-1.836,.239,.651,.133,.071]])
  // Baked horizon colours are shared by both sides of the tinted glass.
  const reflection=[0x21384a,0x243c4c,0x7796a7,0x678497]
  face(reflection,[1.128,1.026,-.781],[1.128,1.026,.781],[.442,1.454,.654],[.442,1.454,-.654])
  face(reflection,[-2.25,1.019,-.694],[-2.25,1.019,.694],[-1.956,1.458,.59],[-1.956,1.458,-.59])
  rod(ink,[-2.26,1.024,-.085],[-2.222,1.09,.529],.012)
  hull(white,[[1.46,-2.044,.389,.72,.066,.132],[1.531,-1.933,.261,.687,.095],
    [1.564,-1.684,.066,.594,.138]])
  box(white,-1.964,1.491,0,.278,.066,1.454)
  box(red,-2.107,1.497,0,.027,.039,.885)
  for(const s of sides){
    const z=s*.942
    for(const x of centres){
      rod(black,[x,.36,s*.61],[x,.36,s*.766],.364,.363,16)
      let prior
      for(let j=0;j<=12;j++){
        const a=PI*j/12,u=cos(a),v=sin(a)
        const pair=[[x+.443*u,.356+.443*v,s*.949],[x+.404*u,.356+.404*v,s*.956]]
        if(prior)face(rubber,...prior,pair[1],pair[0])
        prior=pair
      }
    }
    // Side glass, rear quarter-light, A/B pillars and raked D pillar.
    const glass=(u,v,offset=.008)=>[u,v,s*(.856-.301*(v-1.032)+offset)]
    face(reflection,glass(-1.92,1.013,0),glass(1.021,1.013,0),glass(.344,1.451,0),glass(-1.737,1.451,0))
    face(white,glass(-2.146,.978),glass(-1.859,.978),glass(-1.679,1.47),glass(-1.874,1.47))
    face(white,glass(1.026,.978),glass(1.157,.978),glass(.428,1.47),glass(.316,1.47))
    face(white,glass(1.157,.978),[1.166,.989,s*.784],[.441,1.46,s*.66],glass(.428,1.47))
    face(rubber,glass(-2.145,.978),[-2.266,.979,s*.72],[-1.944,1.466,s*.61],glass(-1.874,1.47))
    for(const x of [-1.204,-.122]){
      const w=x<-1?.071:.123
      face(black,glass(x,1),glass(x+w,1),glass(x+w-.061,1.477),glass(x-.061,1.477))
    }
    box(ink,-.438,.999,s*.875,3.124,.043,.039)
    box(steel,-.438,.977,s*.893,3.124,.014,.017)
    rod(ink,[1.144,1.019,s*.064],[1.13,1.037,s*.721],.012)
    box(black,-.844,1.576,s*.566,2.047,.042,.058)
    box(silver,-.844,1.596,s*.566,1.987,.024,.041)
    box(ink,.777,1.01,s*.923,.203,.081,.217)
    box(white,.781,1.068,s*1.014,.183,.092,.183,0,0,-s*.209)
    box(black,.686,1.06,s*1.001,.041,.086,.181,0,0,-s*.209)
    box(0x91a6b0,.662,1.066,s*1.003,.013,.055,.148,0,0,-s*.209)
    box(ink,-.017,.222,z,2.149,.066,.073)
    // Reflective blue and lime blocks wrap around both ends.
    box(white,-.016,.583,z,2.109,.625,.018)
    for(let i=0;i<5;i++){
      const x=-.848+i*.416
      box(i%2?lime:blue,x,.367,s*.957,.414,.207,.012)
    }
    for(const t of sides){
      box(blue,t*.845,.667,s*.957,.407,.39,.014)
      box(lime,t*1.491,.839,s*.94,.737,.073,.017,t>0?-.078:.019)
      box(blue,t*1.958,.569,s*.941,.154,.574,.021)
      box(lime,t*2.15,.473,s*.908,.263,.335,.021,0,0,t*s*.222)
      box(blue,t*2.325,.433,s*.855,.149,.271,.027,0,0,t*s*.315)
      const handle=t>0?.09:-.873
      box(ink,handle,.862,s*.963,.16,.031,.019)
      box(rim,handle,.876,s*.979,.137,.018,.01)
    }
    box(steel,-.046,.586,s*.966,.008,.639,.004)
    polis(b,(x,y)=>[x*s,.661+y,s*.96],1.107)
    box(blue,-.42,.923,s*.896,3.124,.029,.035)
    box(black,2.422,.694,s*.596,.023,.163,.425)
    box(0xc9f0ff,2.435,.722,s*.594,.015,.039,.406)
    box(white,2.437,.68,s*.568,.015,.077,.037)
    box(ink,2.411,.389,s*.627,.048,.161,.329)
    box(silver,2.438,.414,s*.628,.013,.028,.218)
    box(red,-2.421,.791,s*.729,.048,.276,.171)
    face(red,[-2.402,.899,s*.721],[-2.259,.978,s*.829],[-1.881,1.47,s*.722],[-2.011,1.462,s*.632])
    rod(red,[-2.389,.903,s*.776],[-2.009,1.441,s*.673],.045,.04)
    box(0xff9065,-2.453,.831,s*.717,.012,.043,.134)
    box(blue,-2.418,.601,s*.587,.039,.163,.454)
    for(let i=0;i<4;i++)box(i%2?lime:blue,-2.428,.367,(i+.5)*.198*s,.022,.205,.195)
    box(blue,1.653,.927,s*.55,.919,.014,.09,-.111)
  }
  box(black,2.426,.642,0,.04,.32,.782)
  for(let i=-5;i<=5;i++)box(steel,2.451,.638,i*.065,.014,.254,.023)
  box(silver,2.453,.78,0,.016,.024,.808)
  rod(silver,[2.46,.771,-.365],[2.46,.496,.366],.013)
  rod(silver,[2.459,.638,0],[2.474,.638,0],.085,.085,14)
  rod(navy,[2.474,.638,0],[2.481,.638,0],.065,.065,14)
  flag(b,(x,y,d)=>[2.484+d,.638+y,-x],.091)
  box(black,2.425,.352,0,.024,.103,.794)
  box(black,-2.421,.235,0,.039,.078,1.52)
  box(white,-2.439,.765,0,.036,.236,.934)
  polis(b,(x,y)=>[-2.462,.768+y,x],.756)
  polis(b,(x,y)=>[1.65-y,.93+.112*y,-x],.941)
  for(const s of sides){
    const x=s*2.46,y=s>0?.491:.543
    box(ink,x,y,0,.038,.131,.552)
    box(white,x+s*.021,y,0,.01,.111,.535)
    box(blue,x+s*.028,y,s*.236,.006,.104,.049)
    for(let i=-2;i<=3;i++)box(black,x+s*.028,y,s*(.068*i-.059),.009,.061,i===2?.014:.032)
    box(ink,-.223,1.62,s*.452,.19,.113,.083)
    box(0x075eb9,-.223,1.708,s*.499,.23,.093,.435)
    box(0x44b7ff,-.223,1.758,s*.505,.183,.017,.399)
  }
  box(steel,-.223,1.654,0,.24,.033,1.473)
  box(silver,-.223,1.71,0,.207,.076,.563)
  box(black,-1.489,1.593,0,.151,.078,.073,.347)
}
function beacons({box},s){
  box(0x469fff,-.223,1.716,s*.492,.25,.109,.463)
  for(let i=0;i<4;i++)box(0xc9ffff,-.223,1.716,s*(.32+.112*i),.256,.065,.067)
  box(0x82e0ff,2.466,.692,s*.248,.027,.053,.141)
  box(0x73ddff,-2.221,1.117,s*.514,.085,.081,.23)
}
function barrier(b){
  const {box,face}=b
  for(const s of sides){
    const z=s*1.33
    box(rubber,0,.064,z,.72,.128,.362)
    box(steel,0,.176,z,.301,.104,.228)
    box(white,0,.623,z,.11,1.076,.12)
    box(blue,0,1.137,z,.156,.087,.165)
    box(amber,0,1.21,z,.129,.058,.127)
  }
  for(const y of [.394,.9]){
    box(navy,0,y,0,.126,.223,3.3)
    for(const s of sides)for(let i=-5;i<=5;i++){
      const z=i*.288,x=s*.064
      face(lime,[x,y-.108,z-.144],[x,y-.108,z],[x,y+.108,z+.144],[x,y+.108,z])
    }
  }
  box(navy,0,.861,0,.18,.427,1.356)
  box(white,0,.861,0,.188,.389,1.31)
  for(const s of sides)polis(b,(x,y)=>[s*.096,.861+y,-x*s],1.137)
}

// One instanced draw per axle type, including both faces. Keep the centre
// highlights eccentric so rotation is visible even on dark wheels.
function axle({rod,box,face},kind){
  const tank=kind==='tank',truck=kind==='truck'
  const r=tank?.364:truck?.517:.352,d=tank?.481:truck?.415:.242
  for(const s of sides){
    const z=s*(tank?1.392:truck?.962:.819)
    const disk=(c,radius,a,b,n=14)=>rod(c,[0,0,z+s*a],[0,0,z+s*b],r*radius,r*radius,n)
    const edge=d/2
    disk(rubber,1,-edge,edge,18)
    disk(black,.84,edge,edge+.014)
    disk(tank?olive:truck?web:rim,.72,edge+.014,edge+.028)
    disk(tank?pine:truck?ink:steel,.546,edge+.028,edge+.033)
    disk(tank?web:truck?olive:rubber,.276,edge+.033,edge+.053,10)
    const n=tank?6:truck?8:5
    for(let i=0;i<n;i++){
      const a=i*tau/n,t=z+s*(edge+.035)
      const point=(u,v)=>[r*(u*cos(a)-v*sin(a)),r*(u*sin(a)+v*cos(a)),t]
      if(tank||truck)face(tank?lichen:steel,point(.364,-.051),point(.474,-.051),point(.474,.051),point(.364,.051))
      else face(silver,point(.24,-.107),point(.677,-.038),point(.672,.065),point(.24,.076))
    }
    if(truck)for(let i=0;i<18;i++){
      const a=tau*i/18
      box(black,.503*cos(a),.503*sin(a),z,.037,.103,d+.012,a)
    }
  }
}
function runningGear(mesh,mat,kind){
  const tank=kind==='tank',truck=kind==='truck'
  const positions=tank?[-3.281,-2.445,-1.63,-.815,0,.815,1.63,2.445,3.281]:
    truck?[-2.336,-1.052,2.218]:[-1.482,1.46]
  const radius=tank?.364:truck?.517:.352
  function instances(key,n,draw){
    const m=attach(mesh,new T.InstancedMesh(batch(key,draw),mat,n),key)
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.boundingSphere=new T.Sphere(new T.Vector3(),5)
    return m
  }
  const wheels=instances(kind+' wheels',positions.length,b=>axle(b,kind))
  const matrix=new T.Matrix4(),scale=new T.Vector3()
  let travel=0,slip=0
  const tracks=tank?trackRun(instances):null
  return (distance,extra=0)=>{
    if(!distance&&!extra&&wheels.instanceMatrix.version)return
    travel+=distance
    slip+=extra
    for(let i=0;i<positions.length;i++){
      const x=positions[i],end=tank&&abs(x)>3,f=end?.84:1
      matrix.makeRotationZ(-(travel+(x<0?slip:0))/(radius*f)).scale(scale.set(f,f,1))
      wheels.setMatrixAt(i,matrix.setPosition(x,end?.73:tank?.46:radius,0))
    }
    wheels.instanceMatrix.needsUpdate=true
    if(tracks)tracks(travel)
  }
}
function trackRun(instances){
  // Closed track centreline, running aft along the ground at road speed.
  const path=[[2.519,.056],[-2.519,.056],[-3.455,.421],[-3.619,.609],[-3.623,.827],
    [-3.491,1.008],[-3.264,1.095],[3.264,1.095],[3.491,1.008],[3.623,.827],
    [3.619,.609],[3.455,.421],[2.519,.056]]
  const edges=[]
  let length=0
  for(let i=1;i<path.length;i++){
    const [x,y]=path[i-1],[u,v]=path[i],d=Math.hypot(u-x,v-y)
    edges.push({x,y,dx:(u-x)/d,dy:(v-y)/d,start:length,end:length+d})
    length+=d
  }
  const n=76,pitch=length/n,matrix=new T.Matrix4()
  const tread=instances('Track shoes',n,({box,face})=>{
    for(const s of sides){
      const z=1.396*s
      box(steel,0,0,z,pitch*.996,.08,.644)
      // Local +Y is the outer surface of a shoe.
      box(black,0,.038,z,pitch*.737,.031,.54)
      face(ink,[-.061,-.034,z+s*.323],[.06,-.034,z+s*.323],[.081,.018,z+s*.323],[-.046,.018,z+s*.323])
    }
  })
  return travel=>{
    const start=((travel%pitch)+pitch)%pitch
    let j=0
    for(let i=0;i<n;i++){
      const d=start+i*pitch
      while(d>=edges[j].end&&j<edges.length-1)j++
      const {x,y,dx,dy,start:a}=edges[j]
      matrix.set(dx,-dy,0,x+dx*(d-a),dy,dx,0,y+dy*(d-a),0,0,1,0,0,0,0,1)
      tread.setMatrixAt(i,matrix)
    }
    tread.instanceMatrix.needsUpdate=true
  }
}

const contact=new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,side:T.DoubleSide})
function shade(){
  const p=[],t=[],ix=[],n=24
  for(const [j,[size,alpha]] of [[.001,.7],[.74,.61],[.9,.38],[1,0]].entries()){
    for(let i=0;i<n;i++){
      const a=tau*i/n,shape=v=>.5*size*Math.sign(v)*Math.sqrt(abs(v))
      p.push(shape(cos(a)),.026,shape(sin(a)))
      t.push(.011,.013,.024,alpha)
      const k=j*n+i,l=j*n+(i+1)%n
      if(j)ix.push(k-n,l-n,k,k,l-n,l)
    }
  }
  const geo=new T.BufferGeometry().setIndex(ix)
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(t,4))
  return geo
}
const light=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
function flash(b){
  const {rod,face}=b
  rod(0xffcc48,[0,0,0],[.118,0,0],.024,.048,6)
  rod(0xffecad,[.118,0,0],[.297,0,0],.048,.001,6)
  for(let i=0;i<5;i++){
    const a=tau*i/5
    face(0xff9f33,[.045,0,0],[.181,.119*cos(a),.119*sin(a)],[.16,0,0])
  }
}

// The field jacket, carrier and helmet are also worn by the truck gunner.
function jacket(b,far,skin){
  const {cut,box,rod}=b,n=far?7:14
  cut(skin,[[.457,.074,.061],[.566,.054,.06,.008],[.597,.062,.063,.015]],n)
  cut(camo,[[-.073,0,0],[-.069,.191,.132],[.029,.19,.128],[.109,.184,.128],
    [.329,.198,.136],[.413,.218,.122],[.467,.161,.11],[.49,.088,.077],[.495,0,0]],n)
  cut(pine,[[.461,.114,.092],[.485,.097,.083],[.529,.079,.077],[.521,.062,.066]],n)
  cut(ink,[[.001,.172,.12],[.006,.198,.14],[.068,.193,.139],[.073,.164,.123]],n)
  cut(web,[[.106,.163,.125],[.113,.202,.152],[.352,.203,.157],[.412,.152,.135],[.44,.103,.119]],n)
  box(olive,0,.269,.135,.269,.28,.071)
  box(pine,0,.248,-.153,.291,.345,.098)
  box(camo,0,.259,-.202,.266,.316,.104)
  box(web,0,.225,-.262,.237,.151,.047)
  for(const s of sides){
    box(olive,s*.109,.406,.113,.063,.171,.035,-s*.198)
    box(olive,s*.124,.412,-.089,.061,.16,.052,-s*.119)
    box(olive,s*.121,.469,0,.068,.035,.203,-s*.11)
    box(web,s*.168,.047,-.064,.098,.125,.11)
    if(!far){
      box(ink,s*.109,.399,.142,.065,.037,.019)
      box(lichen,s*.109,.394,.156,.041,.009,.009)
      box(olive,s*.174,.069,-.064,.102,.049,.112)
      box(ink,s*.08,.232,-.288,.018,.137,.012)
      box(olive,s*.08,.256,-.297,.03,.039,.013)
    }
  }
  for(let i=-1;i<=1;i++){
    box(pine,i*.082,.198,.187,.075,.156,.066)
    box(olive,i*.082,.23,.222,.08,.063,.019)
    if(!far)box(lichen,i*.082,.206,.233,.021,.033,.009)
  }
  if(far)return
  for(let i=0;i<3;i++)box(web,0,.29+i*.034,.175,.25,.016,.012)
  box(ink,0,.037,.143,.078,.051,.021)
  box(steel,0,.039,.157,.051,.033,.011)
  box(ink,-.113,.356,.173,.066,.094,.035)
  for(let i=0;i<3;i++)box(steel,-.113,.346+i*.011,.193,.044,.004,.005)
  rod(ink,[-.14,.381,.13],[-.146,.529,.026],.006)
  box(pine,.053,.359,.186,.114,.074,.01)
  flag(b,(x,y,d)=>[.053+x,.359+y,.192+d],.093)
}
function helmet(b,far){
  const {cut,box,rod}=b,n=far?10:20
  cut(camo,[[.082,.103,.129,-.009,0,.034],[.095,.114,.138,-.008,0,.032],
    [.14,.113,.137,-.009,0,.012],[.183,.098,.117,-.009],
    [.215,.073,.088,-.011],[.233,.041,.047,-.013],[.237,0,0,-.013]],n,.19)
  cut(web,[[.079,.106,.133,-.009,0,.034],[.098,.116,.14,-.008,0,.031]],n)
  box(pine,0,.158,.127,.065,.061,.025)
  box(olive,0,.156,.143,.043,.039,.019)
  for(const s of sides){
    box(ink,s*.092,.069,-.005,.047,.093,.076)
    box(olive,s*.111,.073,-.005,.025,.073,.067)
    if(far)continue
    box(web,s*.112,.129,-.009,.017,.027,.118)
    box(lichen,s*.122,.129,-.009,.006,.013,.067)
    rod(web,[s*.088,.094,.032],[s*.048,-.008,.076],.008)
    rod(ink,[s*.048,-.008,.076],[0,-.025,.082],.008)
  }
  if(!far){
    rod(ink,[-.102,.062,.004],[-.089,.027,.108],.004)
    rod(ink,[-.089,.027,.108],[-.039,.021,.124],.004)
    box(black,-.041,.021,.124,.03,.015,.013)
    box(web,0,.136,-.146,.096,.057,.032)
  }
}
function gunner(mark){
  const torso=kit(.491),head=kit(.427),skin=0xb88b72
  torso.mark=head.mark=mark
  jacket(torso,true,skin)
  torso.cut(camo,[[-.215,.185,.126],[-.065,.194,.135],[.03,.185,.122]],10)
  for(const s of sides){
    torso.rod(camo,[s*.181,.399,0],[s*.227,.257,.213],.087,.067,10)
    torso.rod(camo,[s*.227,.257,.213],[s*.088,.446,.423],.068,.042,10)
    torso.rod(ink,[s*.092,.443,.418],[s*.076,.495,.493],.049,.045)
    torso.box(web,s*.249,.369,.073,.026,.097,.103)
    flag(torso,(x,y,d)=>[s*(.263+d),.369+y,.073-s*x],.083)
  }
  head.cut(skin,[[-.027,.023,.042,.054],[.023,.074,.097,.01],[.136,.081,.101],[.173,0,0]],12)
  head.box(black,0,.082,.084,.162,.042,.037)
  head.box(0x415964,0,.086,.106,.138,.016,.011)
  head.box(0x794e36,0,.018,.11,.057,.006,.004)
  head.box(skin,0,.052,.109,.024,.021,.024)
  helmet(head,false)
  return mergeGeometries([torso.finish(),head.finish().translate(0,.558,.043)])
}
function sleeve(b,s,far){
  b.cut(camo,[[-.344,.017,.025],[-.307,.06,.062],[-.187,.067,.068],[-.048,.081,.085],
    [.017,.079,.081,0,-s*.008],[.062,.054,.061,0,-s*.026],[.073,0,0,0,-s*.068]],far?7:14,s*.14)
  b.box(web,s*.072,-.112,0,.023,.143,.115)
  b.box(olive,s*.085,-.124,0,.014,.081,.1)
  flag(b,(x,y,d)=>[s*(.095+d),-.09+y,-s*x],.088)
  if(!far)b.box(lichen,s*.092,-.152,0,.006,.008,.072)
}
function forearm(b,far){
  b.cut(camo,[[-.265,.028,.03],[-.248,.053,.05],[-.198,.055,.057],
    [-.097,.065,.063],[-.03,.068,.065],[.025,.056,.054],[.053,0,0]],far?7:14)
  b.cut(pine,[[-.265,.038,.041],[-.238,.057,.054]],far?7:14)
  if(!far)b.box(olive,0,-.024,-.056,.089,.126,.023)
}
function trousers(b,s,part,far){
  const {cut,box}=b,n=far?7:14
  if(part==='hip'){
    cut(camo,[[-.451,.041,.039],[-.413,.067,.07],[-.321,.076,.079],
      [-.189,.085,.098],[-.065,.096,.114],[.008,.094,.11],[.037,0,0]],n,s*.21)
    box(camo,s*.084,-.215,0,.041,.156,.137)
    box(olive,s*.102,-.165,0,.017,.043,.141)
    if(!far)box(web,s*.113,-.18,0,.009,.031,.023)
  }else if(part==='knee'){
    cut(camo,[[-.39,.056,.062],[-.28,.071,.074],[-.197,.073,.082,-.009],
      [-.084,.078,.079,-.004],[.021,.067,.069],[.053,0,0]],n,-s*.08)
    cut(ink,[[-.41,.054,.068],[-.284,.062,.077],[-.271,.073,.079]],n)
    box(pine,0,-.036,.068,.117,.141,.04)
    box(web,0,-.033,.091,.087,.11,.019)
  }else{
    cut(ink,[[-.075,0,0,.052],[-.074,.065,.137,.052],[-.045,.066,.139,.051],
      [-.022,.066,.132,.049],[.008,.063,.094,.019],[.059,.061,.072],[.072,0,0]],n)
    cut(black,[[-.074,.067,.14,.052],[-.048,.068,.143,.052]],n)
    if(!far)for(let i=0;i<3;i++)box(steel,0,.011+i*.01,.103-.011*i,.072,.005,.009)
  }
}
function fieldUniform(p,mark){
  const material=splinter()
  function tailor(joint,key,draw,hand){
    const mesh=joint.children.find(m=>m.isMesh)
    function fit(far){
      const shape=batch(key+Number(far)+(mark==='SE'?'':'-neutral'),b=>{b.mark=mark;draw(b,far)},.491)
      if(!hand)return shape
      // Keep the original palm and finger indices first, including the
      // exact offsets owned by handShape's live grip interpolation.
      joint.detail(far)
      const g=mesh.geometry,ids=g.index.array,kept=[]
      const start=far?joint.streetHand:joint.skinSpan[0]
      for(let i=0;i<ids.length;i+=3)if(ids[i]>=start)kept.push(ids[i],ids[i+1],ids[i+2])
      g.setIndex(kept)
      const uv=new Float32Array(2*g.attributes.position.count).fill(1/256)
      g.setAttribute('uv',new T.BufferAttribute(uv,2))
      return mergeGeometries([g,shape])
    }
    const high=fit(false),low=fit(true)
    hand?.rebindHand?.(high)
    joint.detail=far=>{mesh.geometry=far?low:high;mesh.material=material}
    joint.detail(false)
  }
  p.g.name=mark==='SE'?'Swedish field uniform':'Field uniform'
  tailor(p.trunk,'jacket'+p.skin,(b,far)=>jacket(b,far,p.skin))
  for(const l of p.limbs){
    tailor(l.arm,'sleeve'+l.s,(b,far)=>sleeve(b,l.s,far))
    tailor(l.elbow,'cuff',forearm,l)
    for(const part of ['hip','knee','foot'])tailor(l[part],part+l.s,(b,far)=>trousers(b,l.s,part,far))
  }
  const hatShape=far=>batch('helmet'+(far?' far':'')+(mark==='SE'?'':'-neutral'),b=>{
    b.mark=mark;helmet(b,far)
  },.417)
  const hi=hatShape(false),lo=hatShape(true)
  const hat=attach(p.head,new T.Mesh(hi,material),'Field helmet'),detail=p.head.detail
  p.head.detail=far=>{detail(far);hat.geometry=far?lo:hi}
  // The simplified pedestrian silhouette is baked before uniform fitting.
  // Refresh it without changing the resident's face UVs or expression.
  p.detail(true)
  p.g.updateMatrixWorld(true)
  const inverse=p.g.matrixWorld.clone().invert(),parts=[]
  p.body.traverse(o=>{
    if(!o.isMesh)return
    const g=o.geometry.clone().applyMatrix4(inverse.clone().multiply(o.matrixWorld))
    if(o.material!==material)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(g.attributes.position.count*2).fill(1/256),2))
    parts.push(g)
  })
  p.distant.geometry.dispose()
  p.distant.geometry=mergeGeometries(parts)
  p.distant.material=material
  p.detail(false)
}

function serviceArm({box,rod},long){
  if(long){
    // Olive service carbine. The rear grip and forward handguard follow
    // the existing long-gun palm targets from the commuter rig.
    box(web,0,.043,-.248,.053,.072,.247)
    box(ink,0,.026,-.368,.062,.131,.028)
    box(ink,0,-.055,-.092,.042,.137,.061,0,.261)
    box(ink,0,-.049,-.031,.02,.012,.087)
    box(steel,0,-.024,-.056,.012,.044,.014,0,-.225)
    box(black,0,.044,-.029,.073,.106,.236)
    box(olive,0,.024,-.032,.076,.056,.216)
    box(ink,0,-.067,.051,.05,.176,.079,0,-.206)
    box(olive,0,.059,.203,.073,.074,.266)
    rod(black,[0,.064,.305],[0,.064,.495],.018)
    rod(ink,[0,.064,.473],[0,.064,.536],.023)
    box(black,0,.105,.068,.043,.018,.373)
    box(ink,0,.099,.321,.019,.071,.02)
    box(ink,0,.132,.321,.036,.014,.02)
    box(black,0,.124,-.031,.057,.044,.072)
    rod(ink,[0,.156,-.087],[0,.156,.036],.037)
    rod(0x417b8d,[0,.156,.036],[0,.156,.039],.029)
    for(const s of sides)for(let i=0;i<6;i++)box(ink,s*.038,.069,.112+i*.035,.004,.014,.017)
  }else{
    box(ink,0,-.042,-.067,.044,.134,.061,0,.253)
    box(black,0,.032,.006,.047,.049,.218)
    box(steel,0,.052,.009,.048,.016,.208)
    box(black,0,.066,.094,.014,.016,.018)
    box(ink,0,-.03,-.007,.013,.012,.072)
    box(ink,0,-.014,.026,.014,.041,.013)
    rod(ink,[0,.036,.113],[0,.036,.12],.015)
    for(const s of sides)for(let i=0;i<4;i++)box(steel,s*.024,.029,-.084+.012*i,.004,.027,.005,0,.202)
  }
}
function flare(parent,x,y,z,size){
  const muzzle=attach(parent,new T.Object3D(),'Muzzle',x,y,z)
  const spark=attach(muzzle,new T.Mesh(batch('flash',flash),light),'Flash')
  spark.scale.setScalar(size);spark.visible=false
  return {muzzle,spark}
}

// Call aim after pose / fieldPose on an active responder. Reuse the game's
// existing two-hand solution, without giving a pedestrian the player state.
export function uniform(p,military=false,mark='SE'){
  if(military)fieldUniform(p,mark)
  else dressOfficer(p,p.identity.face===7,mark)
  const gun=attach(p.trunk,new T.Mesh(batch(military?'carbine':'sidearm',b=>serviceArm(b,military)),splinter()),
    military?'Service carbine':'Police sidearm')
  gun.scale.setScalar(.92)
  const {muzzle,spark}=flare(gun,0,military?.064:.036,military?.536:.12,military?.91:.58)
  spark.rotation.y=-PI/2
  Object.assign(gun,{active:true,tracking:true,raise:1,travel:0,turn:0,bob:military?.073:.035})
  const pose={festival:gun,trunk:p.trunk,limbs:p.limbs,heldArcade:military?'shotgun':'pop',
    weaponAim:{sighted:true}}
  function aim(pitch=0){
    gun.beat=spark.visible?1:0
    pose.weaponAim.yaw=p.angle;pose.weaponAim.pitch=-pitch
    alignWeapon(pose)
    for(const l of p.limbs)l.grip?.(.85)
  }
  aim()
  return p.armed={gun,spark,muzzle,wait:0,police:true,military,aim}
}

const models={
  tank:[7.6,3.55,2.7,tankBody],truck:[6.85,2.5,3.68,truckBody],
  patrol:[4.85,1.94,1.77,patrolBody],barrier:[.72,3.3,1.24,barrier],
}
export function responseVehicle(kind,mark='SE'){
  const [length,width,height,draw]=models[kind]
  const tank=kind==='tank',truck=kind==='truck',mesh=new T.Group()
  mesh.name=kind
  const mat=tank||truck?splinter().clone():
    new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:27,specular:0x363f44})
  const variant=mark==='SE'?'':tank||truck?'-neutral':'-'+mark
  const body=(parent,key,make,...pos)=>attach(parent,new T.Mesh(batch(key+variant,b=>{
    b.mark=mark
    make(b)
  }),mat),key,...pos)
  body(mesh,kind+' body',draw)
  if(!cache.has('contact'))cache.set('contact',shade())
  attach(mesh,new T.Mesh(cache.get('contact'),contact),'Ground contact').scale.set(length*1.14,1,width*1.31)
  const roll=kind==='barrier'?null:runningGear(mesh,mat,kind)
  const lamps=kind==='patrol'?sides.map(s=>attach(mesh,
    new T.Mesh(batch('Lightbar '+s,b=>beacons(b,s)),light),'Emergency blue')):null
  let turret,barrel,crew,spark,muzzle=null,phase=0,elevation=0,dead=false
  if(tank||truck){
    turret=body(mesh,kind+' turret',tank?tankTurret:mount,tank?0:-.5,tank?1.453:3.244,0)
    barrel=body(turret,kind+' barrel',tank?tankGun:machineGun,tank?1.94:.42,tank?.414:0,0)
    const fx=flare(barrel,tank?4.574:1.258,0,0,tank?3.5:1.45)
    muzzle=fx.muzzle;spark=fx.spark
    if(truck){
      if(!cache.has('gunner'+variant))cache.set('gunner'+variant,gunner(mark))
      crew=attach(turret,new T.Mesh(cache.get('gunner'+variant),mat),'Gunner',-.377,-.479,0)
      crew.rotation.set(0,PI/2,0,'YXZ')
    }
  }
  function aim(yaw=0,pitch=0){
    if(!turret||dead)return
    turret.rotation.y=yaw
    barrel.rotation.z=elevation=pitch
    // Let the gunner lean into the grips as their rear pivot drops.
    if(crew){
      crew.rotation.x=.52*pitch
      crew.position.x=-.377-.22*sin(pitch)
    }
  }
  // Damage is a fraction. Each vehicle owns its finish and transforms,
  // while all copies share the immutable geometry and one M90 tile.
  function step(dt,speed=0,flashSeconds=0,damage=0,wheelSlip=0){
    const wear=T.MathUtils.clamp(Number(damage),0,1)
    dead=wear>=.999
    mat.color.setRGB(1-.8*wear,1-.84*wear,1-.85*wear)
    if(!dead)roll?.(dt*speed,dt*wheelSlip)
    if(lamps){
      phase=(phase+dt)%.64
      for(let i=0;i<2;i++)lamps[i].visible=!dead&&phase>=i*.32&&phase<(i+1)*.32&&phase%.16<.104
    }
    if(turret){
      if(crew)crew.visible=!dead
      spark.visible=!dead&&flashSeconds>0
      barrel.rotation.z=dead?-.112:elevation
      const recoil=spark.visible?min(1,flashSeconds*14):0
      barrel.position.x=tank?1.94-recoil*.148:.42-recoil*.021
    }
  }
  step(0)
  return {mesh,length,width,height,aim,step,muzzle}
}
