import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {litterBin} from '../litter-bin.js'
import {EQUIPMENT,PROPS} from './catalog.js'

const {sin,cos,PI}=Math
const black=0x202732,dark=0x363f48,steel=0x62707d,rim=0xb3bebe,oak=0xab6d3e,birch=0xd19756,
  red=0xca3932,orange=0xff7038,yellow=0xffb534,cream=0xffedc2,teal=0x2d9c9b,blue=0x25659d

// Local exit points for the shared hand pose. The ray is still selected
// through the reticle. Only the visible emission follows the moving model.
const tips={
  puff:[0,.075,.918],vista:[0,.086,.59],pop:[0,.074,.142],burst:[0,.086,.59],shotgun:[0,.103,.649],
  paintball:[0,.06,.275],bow:[.039,.0,.394],hose:[0,.037,.41],extinguisher:[.146,-.07,.417]
}
export function muzzle(player,item,out){
  if(!item||!player.festival?.active||player.heldArcade!==item.id)return null
  const {id,mesh}=item
  if(id==='vista'&&player.aimZoom&&!player.g.visible)return null
  if(id==='minigun'){
    const angle=mesh.children[0].rotation.z
    out.set(.088*cos(angle),.045+.088*sin(angle),.806)
  }else if(tips[id])out.set(...tips[id])
  else return null
  const pose=player.festival
  // The actual held mesh is parented at the end of the frame. Use the
  // current pose even on the first frame after cycling slots.
  return player.trunk.localToWorld(out.multiplyScalar(.92).applyQuaternion(pose.quaternion).add(pose.position))
}

// Every placement, shop display and handheld object shares the same geometry.
// +Z is the actor's forward axis. Only the spinner is a second draw.
function build(id){
  const parts=[]
  function part(g,c,x=0,y=0,z=0){
    g.translate(x,y,z)
    const rgb=new T.Color(c),v=g.attributes.position
    const a=new T.BufferAttribute(new Float32Array(v.count*3),3)
    for(let i=0;i<v.count;i++)a.setXYZ(i,rgb.r,rgb.g,rgb.b)
    g.setAttribute('color',a)
    g.deleteAttribute('uv')
    parts.push(g)
  }
  function finish(name){
    const geometry=mergeGeometries(parts)
    parts.length=0
    const mesh=new T.Mesh(geometry,new T.MeshPhongMaterial({vertexColors:true,shininess:25,specular:0x383c3d}))
    mesh.name=name;mesh.receiveShadow=true
    return mesh
  }
  function box(c,x,y,z,w,h,d,pitch=0,roll=0){
    part(new T.BoxGeometry(w,h,d).rotateX(pitch).rotateZ(roll),c,x,y,z)
  }
  function rod(c,x,y,z,r,length,axis='z',top=r,sides=10,open=false){
    const g=new T.CylinderGeometry(top,r,length,sides,1,open)
    if(axis==='z')g.rotateX(PI/2)
    if(axis==='x')g.rotateZ(PI/2)
    part(g,c,x,y,z)
  }
  function bend(c,r,...p){
    const path=new T.CatmullRomCurve3(p.map(v=>new T.Vector3(...v)))
    part(new T.TubeGeometry(path,Math.max(4,p.length*2),r,6),c)
  }
  let spin
  switch(id){
    case 'shotgun':
      box(oak,0,.001,-.234,.09,.135,.316,-.19)
      box(black,0,-.031,-.396,.096,.142,.016,-.19)
      box(dark,0,.061,.006,.104,.128,.26)
      box(oak,0,-.054,-.082,.071,.156,.096,.42)
      for(const s of [-1,1]){
        rod(black,s*.025,.103,.371,.025,.562)
        rod(rim,s*.025,.103,.642,.026,.008)
        box(steel,s*.054,.063,.046,.006,.055,.15)
        box(birch,s*.046,.009,-.255,.003,.013,.21,-.19)
      }
      rod(oak,0,.044,.274,.048,.265)
      for(let z=.159;z<.402;z+=.038)rod(birch,0,.044,z,.05,.009)
      break
    case 'paintball':
      box(0x5d4186,0,-.04,-.037,.057,.168,.085,.29)
      rod(teal,0,.06,.008,.051,.23)
      rod(black,0,.06,.186,.028,.156)
      rod(orange,0,.06,.254,.033,.039)
      box(steel,0,.119,.022,.036,.087,.033)
      part(new T.SphereGeometry(1,10,7).scale(.087,.057,.103),yellow,0,.182,.014)
      rod(black,0,.219,-.015,.046,.018,'y')
      break
    case 'minigun':
      // Barrel shadows, bright lips and a single contrasting index stripe
      // keep the spinning axis legible even at reduced phone resolution.
      for(let i=0;i<6;i++){
        const a=i*PI/3,x=.088*cos(a),y=.088*sin(a)
        rod(i%2?steel:dark,x,y,.462,.03,.64,'z',.026,8,true)
        rod(i===0?orange:rim,x,y,.758,.033,.074,'z',.031,8)
        rod(0x0d1118,x,y,.795,.022,.006,'z',.022,8)
      }
      rod(black,0,0,.423,.04,.57,'z',.04,8,true)
      for(const z of [.208,.461,.68]){
        rod(black,0,0,z,.129,.054,'z',.129,12,true)
        rod(steel,0,0,z+.022,.134,.011,'z',.134,12)
        box(yellow,.131,0,z,.014,.062,.047)
      }
      box(orange,.12,0,.446,.016,.026,.434)
      spin=finish('Arcade rotor')
      spin.position.y=.045
      rod(dark,0,.045,-.065,.153,.434,'z',.153,14,true)
      rod(steel,0,.045,-.254,.166,.046,'z',.166,14,true)
      rod(black,0,.045,-.287,.139,.043)
      rod(steel,0,.045,-.311,.092,.012)
      rod(black,0,.045,-.32,.052,.017)
      rod(orange,0,.045,-.33,.028,.011)
      for(let i=0;i<8;i++){
        const a=i*PI/4
        rod(rim,.111*cos(a),.045+.111*sin(a),-.31,.012,.013,'z',.012,5)
        box(black,.151*cos(a),.045+.151*sin(a),-.072,.018,.036,.217,0,a)
      }
      rod(black,0,.045,.086,.164,.063,'z',.164,10,true)
      rod(steel,0,.045,.129,.151,.023)
      for(const z of [-.161,.043])box(steel,0,.238,z,.052,.086,.049)
      rod(black,0,.273,-.06,.032,.272)
      for(const s of [-1,1]){
        box(black,s*.111,-.098,-.2,.063,.198,.076,.25)
        rod(steel,s*.151,-.069,-.041,.106,.207,'z',.106,8,true)
        for(const z of [-.142,.054])rod(black,s*.151,-.069,z,.112,.02)
        rod(0x847345,s*.151,-.069,-.159,.083,.019)
        box(dark,s*.186,.104,-.066,.084,.085,.204)
        for(let i=0;i<4;i++)box(i===0?orange:black,s*.23,.105,-.134+.045*i,.006,.054,.023,.24)
      }
      for(let i=0;i<7;i++)rod(i%2?yellow:0xb38a4a,-.25-.023*cos(i*.61),-.152+.032*i,-.058,.019,.106,'z',.016,6)
      break
    case 'bow':
      for(const s of [-1,1]){
        bend(birch,.023,[0,0,0],[0,.25*s,-.031],[0,.48*s,-.165],[0,.64*s,-.286],[0,.73*s,-.269])
        bend(cream,.004,[0,.73*s,-.269],[0,.31*s,-.315],[0,0,-.336])
        rod(orange,0,.13*s,-.008,.029,.035,'y')
      }
      rod(oak,0,0,0,.03,.192,'y')
      rod(cream,.039,0,.024,.009,.719)
      rod(orange,.039,0,.382,.025,.084,'z',.003)
      break
    case 'crowbar':
      bend(red,.023,[0,-.015,-.36],[0,0,-.251],[0,0,.322],[0,-.026,.394],[0,-.105,.393])
      box(steel,0,-.017,-.37,.047,.021,.061,.16)
      for(const s of [-1,1])box(rim,.018*s,-.12,.374,.024,.064,.03,.6)
      rod(black,0,0,-.118,.026,.258)
      break
    case 'extinguisher':
      rod(red,0,-.222,.003,.118,.398,'y',.111,16)
      rod(red,0,-.009,.003,.111,.063,'y',.05)
      rod(black,0,-.423,.003,.12,.038,'y')
      rod(black,0,.044,.003,.035,.075,'y')
      box(red,0,.085,-.067,.03,.025,.199)
      box(steel,0,.043,-.055,.042,.022,.172,-.25)
      bend(black,.016,[0,.055,.026],[.073,.022,.13],[.142,-.045,.173],[.146,-.073,.285])
      rod(black,.146,-.07,.343,.023,.144,'z',.058)
      for(const s of [-1,1]){
        box(cream,.114*s,-.195,.003,.012,.191,.132)
        for(let i=0;i<4;i++)box(i===0?red:dark,.121*s,-.135-.029*i,.003,.003,.012,.092)
      }
      break
    case 'hose':
      for(let i=0;i<4;i++)part(new T.TorusGeometry(.181,.027,6,16).rotateY(PI/2),i%2?yellow:orange,-.082+.052*i,-.168,-.066)
      rod(blue,0,-.158,-.064,.126,.23,'x')
      bend(orange,.028,[.074,-.241,-.213],[.117,-.351,.09],[.096,-.128,.168],[0,.026,.14])
      rod(steel,0,.037,.185,.054,.299)
      rod(blue,0,.037,.356,.062,.105,'z',.029)
      for(const s of [-1,1])rod(yellow,0,.037,.215+s*.051,.06,.022)
      break
    case 'grapple':
      rod(black,0,.037,.065,.044,.4)
      rod(steel,0,.037,.256,.068,.074)
      for(const s of [-1,1]){
        bend(rim,.018,[0,.037,.256],[s*.085,.037,.357],[s*.167,.037,.321],[s*.179,.037,.225])
        rod(orange,s*.179,.037,.201,.026,.083,'z',.003)
        rod(orange,s*.071,-.042,-.064,.118,.029,'x')
      }
      rod(cream,0,-.042,-.064,.096,.122,'x')
      break
    case 'toolkit':
      box(red,0,-.133,0,.161,.132,.297)
      box(dark,0,-.084,0,.171,.025,.304)
      box(black,0,-.003,0,.035,.026,.142)
      for(const s of [-1,1]){
        box(steel,0,-.04,s*.064,.032,.066,.013)
        box(rim,s*.088,-.086,0,.007,.051,.046)
      }
      break
    case 'bottle':
      rod(0x277260,0,-.045,0,.049,.18,'y')
      rod(0x277260,0,.076,0,.049,.062,'y',.023)
      rod(0x234c43,0,.139,0,.023,.067,'y')
      rod(cream,0,-.026,0,.05,.083,'y')
      rod(red,0,.17,0,.026,.019,'y')
      break
    case 'brick':
      box(0xb55237,0,0,0,.122,.082,.226)
      for(const s of [-1,1])for(const z of [-.066,0,.066])rod(0x763825,0,s*.041,z,.022,.003,'y')
      break
    case 'arrow':
      rod(birch,0,0,-.394,.014,.739)
      rod(rim,0,0,-.012,.025,.071,'z',.002)
      for(const s of [-1,1])box(orange,0,.023*s,-.714,.01,.044,.124,-s*.13)
      break
    case 'football': {
      const ball=new T.SphereGeometry(.134,18,14)
      part(ball,0xf5ebca,0,.135,0)
      for(const [x,y,z] of [[0,1,0],[0,-1,0],...Array.from({length:10},(_,i)=>[.87*sin(i*.2*PI),i%2?.46:-.46,.87*cos(i*.2*PI)])]){
        const v=new T.Vector3(x,y,z).normalize()
        const g=new T.CircleGeometry(.052,5)
        g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),v))
        part(g,black,v.x*.134,.135+v.y*.134,v.z*.134)
      }
      break
    }
    case 'cart':
      for(const s of [-1,1]){
        for(const z of [-.393,.388]){
          rod(black,s*.217,.074,z,.073,.052,'x')
          rod(rim,s*.217,.074,z,.044,.055,'x')
          box(steel,s*.217,.14,z,.031,.146,.039)
        }
        rod(steel,s*.217,.207,0,.022,.942)
        box(rim,s*.251,.596,-.412,.041,.846,.039,-.188)
        for(let i=0;i<5;i++)rod(rim,s*.259,.41+i*.116,.008,.013,.888,'z',.013,5)
        for(let i=0;i<9;i++)rod(rim,s*.259,.64,-.39+.099*i,.008,.459,'y',.008,5)
        for(let i=0;i<5;i++)rod(steel,0,.41+i*.116,s*.435+.008,.012,.515,'x',.012,5)
        rod(steel,s*.19,.304,-.136,.019,.21,'y')
      }
      for(let i=0;i<8;i++)rod(steel,0,.404,i*.12-.42,.012,.52,'x',.012,5)
      rod(red,0,1.005,-.488,.031,.587,'x')
      box(red,0,.641,-.412,.362,.223,.022)
      break
    case 'chair':case 'table':case 'bench': {
      const {w,d}=PROPS[id],table=id==='table',h=table?.72:.43
      for(const s of [-1,1]){
        for(const t of [-1,1])box(dark,s*(w/2-.055),h/2,t*(d/2-.063),.049,h,.048)
        box(steel,s*(w/2-.055),h-.042,0,.046,.047,d-.023)
        if(!table)box(dark,s*(w/2-.054),.621,-d*.43,.045,.49,.038,-.12)
      }
      for(let i=0;i<6;i++)box(i%2?oak:birch,0,h,(i-2.5)*d/6,w,.06,d/6-.009)
      if(!table)for(let i=0;i<3;i++)box(i%2?oak:birch,0,.62+.099*i,-d*.39-.012*i,w,.085,.038,-.12)
      break
    }
    case 'crate':
      box(0x734634,0,.408,0,.82,.778,.82)
      for(const s of [-1,1]){
        for(let i=0;i<6;i++){
          const y=.083+.129*i
          box(i%2?oak:birch,s*.409,y,0,.016,.119,.79)
          box(i%2?birch:oak,0,y,s*.409,.79,.119,.016)
          box(i%2?oak:birch,0,s>0?.801:.012,y-.404,.78,.027,.118)
        }
        for(const t of [-1,1])box(dark,s*.396,.407,t*.396,.063,.812,.062)
        box(0xe4b974,0,.413,s*.421,.069,.936,.015,0,s*.786)
      }
      break
    case 'barrier':
      for(const s of [-1,1]){
        box(black,s*.55,.059,0,.169,.118,.472)
        box(rim,s*.55,.441,0,.065,.751,.079)
      }
      for(const y of [.343,.719]){
        box(cream,0,y,0,1.38,.19,.076)
        for(let i=-2;i<=2;i++)box(orange,i*.264,y,0,.124,.198,.081,0,.35)
      }
      break
    case 'sign':
      rod(steel,0,1,0,.038,2,'y')
      rod(blue,0,1.79,0,.288,.061,'z',.288,18)
      rod(cream,0,1.79,0,.248,.067,'z',.248,18)
      rod(blue,0,1.79,0,.225,.071,'z',.225,18)
      box(cream,0,1.788,0,.245,.042,.078)
      for(const s of [-1,1])box(cream,.094,1.788+s*.037,0,.119,.049,.081,0,-s*.77)
      break
    case 'vending':
      box(dark,0,.93,0,.858,1.85,.728)
      box(blue,0,.936,.357,.821,1.787,.048)
      box(black,-.089,1.127,.37,.571,1.122,.023)
      box(black,-.089,.324,.37,.526,.206,.055)
      box(orange,.302,1.418,.377,.155,.082,.04)
      for(let i=0;i<4;i++){
        const y=.756+.248*i
        for(let j=0;j<4;j++)rod([teal,cream,red,yellow][(j+i)%4],-.287+.13*j,y,.377,.042,.133,'y',.04)
        box(steel,-.089,y-.076,.377,.546,.024,.061)
        box(cream,.304,y,.388,.092,.043,.039)
      }
      break
    default:throw new TypeError('Unknown play model')
  }
  const mesh=finish(EQUIPMENT[id]?.label||PROPS[id]?.label||'Arrow')
  if(id==='football')mesh.geometry.translate(0,-.135,0)
  if(spin)mesh.add(spin)
  return mesh
}

const prototypes=new Map()
export function gearModel(id){
  if(id==='bin'){
    const bin=litterBin()
    bin.scale.set(.91,.88,.91)
    return bin
  }
  if(!prototypes.has(id))prototypes.set(id,build(id))
  const mesh=prototypes.get(id).clone()
  mesh.material=mesh.material.clone()
  return mesh
}
