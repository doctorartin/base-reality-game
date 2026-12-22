// The former park restaurant sits on a bend in the canal. Its east
// portico faces the turning circle, the original round dining room
// faces the park. Do not depict a functioning casino or an open museum.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,lathe,ridge,frustum,sphere,ellipse} from './detail.js'
import {front,casement,pane} from './heritage.js'
import {fixture,stream,sconce} from './streetcraft.js'
import {perennial} from './herbarium.js'
import {leaves} from './lund.js'

const {PI,sin,cos,min,max,round}=Math
const TAU=2*PI
const yellow=0xf0cd88,wheat=0xe7be76,ochre=0xc39a5d,lintel=0xf5ebca,
  arch=0xefe1bf,stone=0xaf9e88,lead=0x5d6765,slate=0x465052,coal=0x2b322e,
  roof=0xb15b3b,glass=0x7d9692,wood=0x6a4836,brass=0xc1ac68,
  zinc=0x677e73,bronze=0x446457,patina=0x699184,iron=0x273432

function gallery(b,f,near,level){
  f.lip(f.w/2,.287,f.w+.038,.584,.119,stone)
  f.lip(f.w/2,.613,f.w+.15,.153,.245,arch)
  f.lip(f.w/2,level-.112,f.w+.314,.192,.398,arch,.018,true)
  f.lip(f.w/2,level+.058,f.w+.41,.182,.455,lead)
  const n=Math.max(1,round(f.w/2.947))
  const d=f.w/n
  for(let i=0;i<n;i++){
    const u=d*(i+.5),w=min(d-.685,2.634)
    const h=level-1.534,r=min(1.364,w*.44)
    casement(f,u,.861,w,h,near,lintel,r,.061,i,1)
    if(!near)continue
    for(const s of [-1,0,1])f.beam(u+s*w*.25,.876,u+s*w*.25,level-.928-s*s*.159,.047,arch,.103)
    f.box(u,level-r-.711,w,.075,.126,lintel,.094)
    f.box(u,2.841,w,.07,.084,lintel,.093)
    f.box(i*d+.025,level*.48,.176,level-.469,.211,wheat,.058,A.plaster)
  }
}

function door(b,f,u,near){
  f.arch(u,.058,3.575,4.489,1.654,coal,.235)
  f.voussoirs(u,2.893,1.788,1.656,.37,arch,.387,13,A.dressed)
  f.box(u,4.799,.544,.58,.366,lintel,.396)
  for(const s of [-1,1]){
    f.box(u+s*1.953,1.456,.381,2.913,.396,lintel,.174,A.dressed)
    f.box(u+s*1.952,2.857,.606,.292,.599,arch,.211,A.dressed)
    f.box(u+s*.766,1.385,1.452,2.641,.222,wood,.294,A.oak)
    f.panel(u+s*.766-.61,.603,1.226,1.891,glass,.414,A.reflection)
    if(!near)continue
    f.box(u+s*.766,.381,1.242,.293,.059,tint(wood,.811),.41,A.oak)
    for(const h of [.601,1.767,2.505])f.box(u+s*.768,h,1.37,.056,.084,brass,.422)
    f.box(u+s*.771,1.557,.055,1.896,.037,wood,.42)
    f.box(u+s*.197,1.18,.049,.766,.066,brass,.535)
    for(const h of [.846,1.505])f.line(u+s*.198,h,.394,u+s*.198,h,.554,.029,brass)
    sconce(b,f,u+s*2.589,2.988,.787,.211)
  }
  if(near){
    for(let i=1;i<8;i++){
      const a=i*PI/8
      f.beam(u,2.887,u+cos(a)*1.753,2.887+sin(a)*1.573,.057,brass,.344)
    }
    f.box(u,2.785,3.612,.145,.296,lintel,.234)
    f.box(u,.083,4.846,.17,.566,stone,.278,A.dressed)
  }
}

// East lantern with its shallow roof terrace. The paired volutes and
// panelled portal stay legible from the other end of the drive.
function towerRoom(b,f,near){
  const u=f.w*.5,W=9.317
  f.box(u,8.514,W,6.835,8.183,yellow,-3.992,A.plaster)
  f.lip(u,5.575,W+.33,.211,.292,lintel,.042,true)
  for(let j=-1;j<=1;j++){
    const v=u+j*2.873
    casement(f,v,6.241,1.819,3.698,near,lintel,.786,.169,j+2,1)
    if(near){
      f.box(v,8.913,1.86,.11,.142,lintel,.185)
      f.box(v,7.743,.071,2.867,.123,lintel,.189)
      f.box(v,5.963,2.258,.19,.228,ochre,.243)
    }
  }
  for(const s of [-1,1]){
    f.box(u+s*4.477,8.57,.425,5.896,.31,lintel,.175,A.plaster)
    f.box(u+s*4.477,10.948,.596,.334,.543,arch,.147,A.dressed)
    if(near)f.box(u+s*4.615,11.63,.399,.435,.399,wheat,.049)
  }
  f.lip(u,10.974,9.672,.32,.399,arch,.062,true)
  f.lip(u,11.361,10.126,.336,.565,lintel,.059,true)
  f.lip(u,11.624,10.387,.168,.653,lead,.06)
  frustum(b,...f.pt(u,-3.945),10.53,9.647,f.angle,11.696,3.43,6.643,5.398,roof,A.pantile)
  f.box(u,15.162,6.837,.207,5.733,lead,-3.963)
  // Low balustrade on the roof, with four corner pedestals.
  for(const s of [-1,1]){
    f.box(u,16.19,6.626,.109,.133,lintel,-3.962+2.641*s)
    f.box(u+3.238*s,16.19,.133,.107,5.418,lintel,-3.959)
    for(const p of [-1,1]){
      const [x,z]=f.pt(u+3.226*s,-3.962+2.628*p)
      b.box(x,15.721,z,.401,1.245,.401,arch,f.angle)
      b.box(x,16.399,z,.556,.188,.556,lintel,f.angle)
      if(near)sphere(b,x,16.691,z,.207,.231,.207,stone,4)
    }
    if(near){
      for(let j=1;j<16;j++)f.box(u+(j-8)*.403,15.684,.086,.964,.086,arch,-3.961+s*2.64)
      for(let j=1;j<13;j++)f.box(u+3.238*s,15.684,.083,.964,.083,arch,-3.958+(j-7)*.422)
    }
  }
}

export function restaurant(b,q,near){
  const H=5.554
  b.extrude(q.ring,-.041,H+.041,yellow,A.plaster,4.22,lead)
  const east=front(b,q,20)
  ridge(b,-414.67,692.483,58.45,27.946,PI*.5-.007,H,6.274,roof,wheat,A.pantile,8.312)
  ridge(b,-433.516,675.832,28.28,17.41,.138,H,3.77,roof,wheat,A.pantile,8.362)
  ridge(b,-435.112,706.133,28.8,11.977,.006,H,3.088,roof,wheat,A.pantile,4.307)
  ridge(b,-427.055,673.528,34.853,16.406,PI*.5-.029,H,4.48,roof,wheat,A.pantile,6.389)
  // Two round bays face the old formal gardens.
  for(const [x,z,r,h] of [[-437.809,673.429,13.512,4.132],[-403.588,672.675,7.352,3.312],[-429.177,658.743,4.785,2.894]]){
    lathe(b,x,z,[[H-.055,r],[H+.101,r,lead],[H+h,1.181],[H+h+.31,0,lead]],roof,A.pantile,near?27:13,.941)
    b.post(x,H+h,z,1.584,.059,coal,6,.034)
    sphere(b,x,H+h+1.605,z,.162,.213,.162,brass,4)
  }
  // Servants' wing and the taller gabled volume on the canal side.
  const south=front(b,q,25)
  south.box(south.w*.5,7.114,south.w,3.639,23.613,wheat,-11.8065,A.plaster)
  ridge(b,...south.pt(south.w*.5,-11.807),31.617,24.316,south.angle,8.824,5.122,roof,wheat,A.pantile,6.873)
  south.lip(south.w/2,8.749,30.618,.209,.601,arch,.018,true)
  for(let i=0;i<8;i++)casement(south,1.933+i*3.818,6.071,1.383,2.04,near,lintel,0,.066,i,1)
  for(const [i,p] of q.ring.entries()){
    if(i===20)continue
    const f=front(b,q,i)
    if(f.w>2.07)gallery(b,f,near,H)
    else f.lip(f.w/2,H-.054,f.w+.353,.171,.29,lead)
  }
  east.lip(east.w/2,.294,east.w,.529,.146,stone)
  east.lip(east.w/2,H-.122,east.w+.33,.294,.429,lintel)
  const u=east.w/2
  for(const s of [-1,1]){
    east.box(u+s*2.944,2.733,.621,5.216,.348,arch,.083,A.plaster)
    east.box(u+s*2.944,.409,.897,.785,.562,stone,.121,A.dressed)
    east.box(u+s*2.944,4.992,.813,.375,.561,lintel,.143)
    for(let j=0;j<2;j++)casement(east,u+s*(4.622+j*2.96),.96,1.869,3.289,near,arch,.915,.082,2-j,1)
  }
  door(b,east,u,near)
  towerRoom(b,east,near)
  if(near)for(const p of [[-429.26,686.173],[-410.092,703.373]]){
    b.box(p[0],11.838,p[1],1.807,3.885,1.316,ochre,0,A.plaster)
    b.box(p[0],13.829,p[1],2.113,.378,1.58,stone)
  }
}

const spray=0xaacccd,red=0x9f4e3a
function fontan(b,{x,z},near){
  // The park's original iron fountain, the 13.5 m pool from the
  // survey. Fixed water surface remains just below the granite lip.
  const steps=near?64:28
  lathe(b,x,z,[[-.752,7.052],[.144,7.068],[.189,6.835],[.189,6.418],[-.103,6.349]],stone,A.dressed,steps)
  ellipse(b,x,.046,z,6.455,6.455,0,spray,A.water,steps)
  const base=[[.048,1.351],[.193,1.351],[.432,.944],[.443,.689],[.66,.657],[1.489,.484],[1.63,.346],[3.883,.118],[4.19,.067]]
  lathe(b,x,z,base,iron,-1,near?16:9)
  for(const [h,r,n] of [[1.855,1.851,14],[2.903,1.061,11],[3.836,.524,6]]){
    const l=near?24:12
    lathe(b,x,z,[[h-.482,min(r*.42,.414)],[h-.211,r*.869],[h-.078,r*.988],[h,r],[h+.041,r+.042,zinc],[h+.078,r-.023],[h+.073,r-.147]],iron,-1,l)
    ellipse(b,x,h+.037,z,r-.039,r-.039,0,spray,A.water,l)
    if(!near)continue
    for(let i=0;i<l;i++){
      const a=i*TAU/l,p=from(x,z,a,r*.941)
      const [u,v]=from(x,z,a,.233)
      b.link([u,h-.451,v],[p[0],h-.149,p[1]],.03,bronze,4)
      b.post(p[0],h-.174,p[1],.265,.051,bronze,5,.029)
    }
    const land=h<2?.048:h<3.1?1.918:2.965
    for(let j=0;j<n;j++){
      const a=(j+.21)*TAU/n
      stream(b,x+cos(a)*(r+.013),z+sin(a)*(r+.013),a,h+.069,land,.023,h<2?.46:.363,.02,4)
    }
    b.post(x,h+.063,z,.329,r*.215,zinc,l,r*.163)
  }
  for(let i=0;i<(near?16:8);i++){
    const a=TAU*i/(near?16:8)
    // The jets spring inwards from the bath and out from the finial.
    stream(b,x+.951*cos(a),z+.951*sin(a),a,.459,.048,i%2?1.651:2.239,i%2?3.594:4.304,.027,near?11:6)
    if(!near)continue
    b.post(x+cos(a)*.937,.137,z+sin(a)*.937,.371,.078,bronze,6,.053)
    if(i%2)stream(b,x,z,a,4.081,3.887,.639,.386,.017,7)
  }
  if(!near)return
  for(let i=0;i<48;i++){
    const a=i*TAU/48
    const [u,v]=from(x,z,a,0,7.393)
    perennial(b,u,v,a,1.249,.778,.422+.078*sin(i*38.69),0,false,-.041,i,0xffb875)
    const [e,s]=from(x,z,a,.209,7.576)
    perennial(b,e,s,a-.391,.898,.48,.385,0,false,-.052,i+2,i%5?0xffbe71:0xff9a5d)
  }
}

function grotta(b,{x,z},near){
  const a=1.77
  const p=(u,v)=>from(x,z,a,u,v)
  const f=elevation(b,p(-2.74,-.155),p(2.74,-.155))
  const colors=[0x807e71,0x6f7062,0xa38e79,0x97866e,0x796f63,0x6f7560]
  // Separate jagged courses. The dark recess in front of the granite
  // backs a trickle of water at the mapped bronze spring.
  f.box(2.74,1.196,4.107,2.476,2.151,0x524e41,-1.744,A.dressed)
  f.arch(2.74,-.01,2.81,2.921,1.72,0x2d3025,-.609)
  f.arch(2.74,-.01,1.93,2.13,1.38,0x21221f,-.591)
  for(let j=0;j<4;j++){
    const n=near?17:9
    for(let i=0;i<n;i++){
      const u=(i+.5)*PI/n
      const r=1.721+.251*cos(i*27+j)-j*.137
      const d=cos(u)*r,v=sin(u)*3.121+.233*cos(i*21.403*j)+.031
      const [X,Z]=p(d,-j*.702-.191)
      const k=(i+j)%colors.length,h=near?.571:.889
      sphere(b,X,v*.923,Z,h+.134*sin(6.571*i),h+.211,.611,colors[k],near?4:3)
      if(!near||j>0)continue
      const cls=p(d,.12)
      if(i%2)sphere(b,cls[0],v*.981,cls[1],.496,.359,.291,tint(colors[k],.821),3)
      if(i%3===0){
        const [E,S]=p(d,-.33)
        b.panel(E,v+.067,S,1.281,1.167,a,0xb5c783,'leaf',leaves(0,i%2))
      }
    }
  }
  const [X,Z]=p(.015,.149)
  lathe(b,X,Z,[[-.039,.836],[.269,.798],[.321,.651],[.038,.613]],stone,A.dressed,16,.806,a)
  ellipse(b,X,.257,Z,.672,.54,a,spray,A.water,16)
  if(!near)return
  let last
  for(let j=0;j<13;j++){
    const t=j/12,p=f.at(2.74+.241*sin(t*PI*2),.34+t*1.065,-.124+t*t*.409)
    if(last)b.link(last,p,.083+.016*sin(t*PI),bronze,7)
    last=p
  }
  sphere(b,...last,.142,.135,.151,patina,6)
  const [e,s]=f.pt(2.74,.476)
  b.box(e,1.389,s,.221,.111,.166,bronze,a)
  for(const side of [-1,1]){
    const u=2.74+side*.086
    f.line(u,1.481,.277,u+.123*side,1.631,.254,.038,bronze)
  }
  stream(b,e,s,PI*.5-a,1.341,.251,.04,.205,.014,7)
}

export function parkFocalPoints(data,nav,claim,add){
  function focal(name,x,z,r,build,limit,detail){
    claim({name,x,z,l:x-r,t:z-r,r:x+r,d:z+r},build,limit,detail)
  }
  focal('Kungsparkens fontän',-419.55,623.75,7.65,fontan,206,52)
  focal('Grottan · Ormet',-409.71,564.68,3.23,grotta,137,38)
  fixture(data,nav,null,-411.237,564.927,1.77,4.496,3.269,3.177)
  fixture(data,nav,null,-409.71,564.68,1.77,1.404,.824,.598)
}
