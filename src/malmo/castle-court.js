// The crossing and exhibition court of Slottsholmen. Static pieces here
// use the same local datum and solids as the houses on Malmöhusvägen.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,lathe,ellipse,sphere} from './detail.js'
import {front} from './heritage.js'
import {fixture,table,blooms} from './streetcraft.js'

const {cos,sin,PI}=Math
const black=0x1e2523,brass=0xb08848,paint=0xd4d3c4,edge=0xa7aaa3,steel=0x4d5656,
  plinth=0x8c8276,stone=0xb5aa9a,bronze=0x627462,aged=0x3e5649,inner=0x342f2b,
  dark=0x111618,grey=0x576361,leaf=0x506539

// Small, stationary exhibition object behind a glazed case. The real street
// buses retain their own interactive actors and doors.
function exhibitionBus(b,q,near){
  const f=front(b,q,6)
  const U=5.265,V=2.28
  f.box(U,.121,9.97,.201,3.54,plinth,V,A.granite)
  f.box(U,3.858,10.049,.101,3.641,steel,V,A.cast)
  f.box(U,3.943,9.953,.083,3.539,edge,V,A.roof)
  for(const s of [-1,1]){
    for(let i=0;i<=5;i++){
      f.box(.347+1.966*i,2,.07,3.646,.064,steel,V+s*1.704)
    }
    f.box(U,1.976,.037,3.626,.067,grey,V+s*1.664)
    f.panel(.392,.224,9.746,3.577,0xc0d9d4,V+s*1.69,'glass')
    b.wall(f.pt(U+s*4.912,V-1.696),f.pt(U+s*4.912,V+1.696),.224,3.577,0xcfe3de,'glass')
  }
  f.box(U,.741,8.52,.244,1.938,black,V)
  f.box(U+.44,1.364,7.672,1.094,2.273,paint,V)
  f.box(U-3.59,1.235,1.183,.827,1.187,paint,V)
  // Scalloped roof, overhang and two windscreens.
  const crown=[[1.155,2.726],[1.061,2.948],[.894,3.041],[.513,3.141],[0,3.158]]
  for(const s of [-1,1]){
    for(let i=1;i<crown.length;i++){
      const [x,y]=crown[i-1],[X,Y]=crown[i]
      b.face(f.at(1.831,y,V+s*x),f.at(9.598,y,V+s*x),f.at(9.592,Y,V+s*X),f.at(1.836,Y,V+s*X),paint)
    }
    const v=V+s*1.137
    f.box(5.701,1.866,7.601,.121,.043,edge,v)
    f.box(5.701,1.737,7.602,.038,.045,0x67605d,v)
    f.box(5.701,2.697,7.738,.081,.067,paint,v)
    // Individual panes, pull-down vents, ivory frames and dark sills.
    for(let j=0;j<9;j++){
      const x=1.938+j*.846
      f.box(x,2.246,.077,1.026,.091,paint,v)
      f.panel(x+.027,1.904,.801,.77,j%2?0x4d6265:0x42565a,v,A.reflection)
      if(near){
        f.box(x+.414,2.48,.873,.035,.05,edge,v)
        f.box(x+.078,2.308,.028,.692,.051,black,v)
      }
    }
    f.box(9.497,2.268,.115,1.067,.141,paint,v)
    for(const u of [2.002,7.981]){
      f.line(u,.737,V+s*1.028,u,.737,V+s*1.201,.514,black,near?16:8)
      if(near){
        f.line(u,.737,V+s*1.198,u,.737,V+s*1.249,.303,steel,14)
        f.line(u,.737,V+s*1.242,u,.737,V+s*1.298,.169,edge,10)
        for(let i=0;i<16;i++){
          const d=i*PI/8,t=d+PI/8
          const p=(a,r,v)=>f.at(u+r*cos(a),.737+r*sin(a),V+s*v)
          b.face(p(d,.514,1.201),p(t,.514,1.201),p(t,.299,1.201),p(d,.299,1.201),black)
          b.face(p(d,.304,1.249),p(t,.304,1.249),p(t,.167,1.249),p(d,.167,1.249),steel)
          b.face(p(d,.167,1.298),p(t,.167,1.298),p(d,0,1.298),null,edge)
        }
        for(let i=0;i<9;i++){
          const a=i/9*PI,A=(i+1)/9*PI
          f.line(u+.573*cos(a),.737+.573*sin(a),v+s*.047,u+.573*cos(A),.737+.573*sin(A),v+s*.047,.071,paint)
        }
      }
    }
    const w=V+s*.998
    b.wall(f.pt(1.935,V),f.pt(2.003,w),1.724,.953,0x606f70,A.reflection)
    f.line(1.935,2.712,V,2.003,2.712,w,.068,paint)
    f.line(1.92,1.764,V,2.003,1.764,w,.09,paint)
    f.line(1.092,1.242,V+.762*s,.877,1.242,V+.762*s,.169,edge,9)
    f.line(.911,1.242,V+.762*s,.833,1.242,V+.762*s,.128,0xe1dab0,9)
    f.box(1.427,1.66,1.133,.06,.054,edge,V+.526*s)
    f.box(1.572,1.26,.924,.147,.468,paint,V+.819*s)
  }
  f.box(1.934,2.23,.066,.973,.068,paint,V)
  f.box(1.069,1.108,.039,.717,.893,black,V)
  if(near){
    for(let i=-6;i<=6;i++)f.box(1.024,1.127,.045,.663,.026,edge,V+i*.064)
    f.box(9.5,2.224,.134,1.341,2.094,paint,V)
    f.box(9.581,2.297,.083,.614,1.284,grey,V)
    f.box(.855,.767,.143,.152,2.304,edge,V)
    f.box(3.21,1.303,.811,1.792,.049,edge,V+1.166)
    f.box(3.21,2.198,.709,.814,.049,0x43545a,V+1.193)
    f.box(3.346,1.291,.048,1.764,.067,steel,V+1.202)
    f.box(1.868,2.977,.163,.362,1.517,paint,V)
  }
  f.box(2.238,.7,3.124,.685,.082,black,V+1.832)
  f.sign(2.238,.745,2.986,.415,'VITA BUSSARNA 1945','#202828','#f3eee1',V+1.879,'bold',27)
}

// The little city model is a raised bronze relief. The moat and street
// grid are geometry so the grazing sun still picks them up in profile.
function relief(b,x,z,a,near){
  const f=elevation(b,from(x,z,a,-.944),from(x,z,a,.944))
  f.box(.944,.065,1.529,.103,.971,aged)
  for(const u of [.441,1.447]){
    f.box(u,.456,.241,.791,.377,aged)
    f.line(u,.228,0,u,.859,.517,.077,aged)
    f.line(u,.228,0,u,.859,-.512,.073,aged)
  }
  f.box(.944,.868,1.879,.164,1.328,aged)
  f.box(.944,.962,1.813,.024,1.246,0x3b584e)
  const center=from(x,z,a,0,-.055)
  const at=t=>from(...center,a,.779*cos(t),.447*sin(t))
  const ring=[]
  for(let i=0;i<10;i++){
    const t=i*.2*PI
    ring.push(at(t-.142),from(...center,a,.893*cos(t),.524*sin(t)),at(t+.142))
  }
  b.extrude(ring,.974,.055,bronze)
  if(near){
    for(let j=-2;j<=2;j++)for(let i=-4;i<=4;i++){
      if(i*i+j*j*2.7>17.72)continue
      const u=.944+i*.164
      if(i<=-3&&j===0)continue
      f.box(u,1.045,.133,.035,.118,0x897d5c,j*.157-.057)
      if(i===1&&j===-1){
        f.box(u,1.116,.052,.154,.073,brass,j*.157-.057)
      }
    }
    f.box(.362,1.064,.203,.119,.122,0xb69765,-.069)
    for(let i=0;i<4;i++){
      const [e,s]=f.pt(.362+(i%2?.084:-.084),-.069+(i>1?.061:-.061))
      b.post(e,1.031,s,.15,.029,brass,7)
    }
  }
  f.sign(.944,.885,1.706,.124,'MALMÖ • 1600-TAL','#3e5449','#e3c488',.681,'bold',21)
}

// Bronze silhouettes at the recorded locations of Sten Ericson's
// Gycklaren and Yoshio Nakajima's Frihetsfågeln. Small-scale studies
// with simplified profiles and patina rather than photo textures.
function bronzes(b,x,z,a,near,juggler){
  const c=juggler?0x536750:0x586d61,w=juggler?1.13:.906
  const side=(u,y,v)=>{const [e,s]=from(x,z,a,u,v);return [e,y,s]}
  const rod=(u,y,v,U,Y,V,r,C=c)=>b.link(side(u,y,v),side(U,Y,V),r,C,near?7:4)
  const ball=(u,y,v,R,C=c)=>sphere(b,...side(u,y,v),R,R,R,C,near?6:3)
  b.box(x,.104,z,w,.195,w,plinth,a,A.granite)
  b.box(x,.284,z,w-.129,.196,w-.129,stone,a,A.dressed)
  b.box(x,.413,z,w-.062,.074,w-.104,aged,a)
  const h=juggler?.228:-.048
  for(const s of [-1,1]){
    const L=s*(juggler?.33:.132),Y=juggler&&s===1?.637:.515
    const l=from(x,z,a,L,.042*s)
    if(juggler&&s===1)b.post(l[0],.422,l[1],.167,.135,c)
    b.box(l[0],Y,l[1],.141,.135,.272,c,a)
    rod(L,Y,.05*s,L*.697,.768+h,.123,.064)
    rod(L*.697,.768+h,.123,.102*s,1.076+h,0,.084)
  }
  lathe(b,x,z,[[.878+h,juggler?.145:.346],[1.078+h,.183],[1.281+h,.128],
    [1.459+h,.214],[1.517+h,.148],[1.531+h,.066],[1.642+h,.056]],c,-1,near?11:6,.716,a)
  const y=1.723+h
  sphere(b,...side(0,y,-.021),.126,.165,.135,c,near?7:4)
  ball(-.022,y+.087,-.043,.133,aged)
  if(near){
    rod(0,y+.038,.101,0,y+.003,.142,.023)
    for(const s of [-1,1])ball(.047*s,y+.034,.107,.013,black)
  }
  if(juggler){
    for(const s of [-1,1]){
      rod(.163*s,1.679,0,.461*s,1.48,.071,.061)
      rod(.461*s,1.48,.071,.657*s,1.847,.017,.05)
      ball(.657*s,1.844,.017,.064)
      if(near)for(let i=0;i<4;i++){
        const l=(i+.5)*.045
        rod(s*l,1.77-l*.36,.086-l*.14,s*(l+.044),1.777-l*.36,.086-l*.14,.028,0xa6966b)
      }
    }
    const pos=i=>[.658*cos(PI*i/18),1.832+.748*sin(PI*i/18),.018]
    for(let i=0;i<18;i++)rod(...pos(i),...pos(i+1),.024,bronze)
    for(const t of [3,9,15])ball(...pos(t),.086,t===9?0xa99869:0x7f9480)
    if(near)for(let i=-1;i<=1;i++)for(let j=0;j<3;j++){
      const u=i*.077,Y=1.381+j*.113,v=(j===1?.117:.132)-.018*Math.abs(i)
      b.face(side(u-.042,Y,v),side(u,Y+.056,v),side(u+.041,Y,v),side(u,Y-.056,v),(i+j)%2?brass:aged)
    }
    b.sign(x+sin(a)*.509,.301,z+cos(a)*.509,.807,.118,a,'GYCKLAREN','#666053','#ecd4a7','bold',19)
  }else{
    for(const s of [-1,1]){
      rod(.163*s,1.387,0,.324*s,1.763,.208,.057)
      rod(.324*s,1.763,.208,.129*s,2.053,.346,.042)
      ball(.129*s,2.076,.346,.051)
      b.face(side(.07*s,2.106,.371),side(.488*s,2.367,.176),side(.236*s,2.29,.542),null,c)
      if(near){
        for(let i=0;i<7;i++){
          const t=i/7
          rod(s*(.19-.11*t),2.136,.376,s*(.528-.253*t),2.368-.082*t,.163+.394*t,.019,c)
        }
        rod(.094*s,y+.104,-.109,.13*s,1.334,-.15,.049,aged)
      }
    }
    sphere(b,...side(0,2.139,.34),.091,.074,.213,c,5)
    ball(.022,2.226,.491,.063)
    rod(.021,2.227,.516,.043,2.237,.642,.022,0x84917d)
  }
}

function well(b,x,z,near){
  lathe(b,x,z,[[.014,1.165],[.174,1.154],[.213,.918],[.747,.841],[.749,1.034],
    [.907,1.026],[.972,.926],[.961,.7],[.091,.666,0x4c4947]],stone,A.dressed,near?20:11,1,0,2)
  ellipse(b,x,.109,z,.674,.674,0,0x2a2d2e)
  if(near){
    for(let k=0;k<8;k++){
      const t=k*PI*.25
      const pt=r=>[x+cos(t)*r,.963,z+sin(t)*r]
      b.link(pt(.708),pt(.988),.011,inner,4)
    }
    for(let i=-3;i<=3;i++){
      const d=Math.sqrt(.696*.696-(i*.194)**2)
      b.rail([x-d,z+i*.194],[x+d,z+i*.194],.891,.022,.023,steel)
    }
  }
}

function wega(b,court,near){
  const f=elevation(b,court[1],court[0])
  for(const t of [2.474,5.51,9.81,12.776]){
    table(b,...f.pt(t,2.106),f.angle,0,near,0xa98a5b,.029)
  }
  for(const u of [1.079,6.834,8.374,14.066]){
    f.box(u,1.692,.121,3.396,.182,0x6d4830,3.178,A.oak)
    f.box(u,3.251,.146,.204,3.292,0x784c35,1.645,A.oak)
    if(near){
      for(let j=0;j<3;j++){
        const [e,s]=f.pt(u+.112*(j%2?1:-1),3.147)
        sphere(b,e,2.621+j*.308,s,.244,.269,.291,j===1?0x688349:leaf,4)
      }
    }
  }
  f.box(f.w*.5,3.278,13.512,.243,.185,0x583f30,3.173,A.oak)
  for(let i=0;i<19;i++){
    const u=1.061+i*.722
    f.box(u,3.423,.134,.131,3.386,0x774e34,1.733,A.oak)
    if(near&&i%3!==1){
      const [x,z]=f.pt(u,3.246)
      sphere(b,x,3.407,z,.685,.274,.416,i%2?leaf:0x6a8146,5)
    }
  }
  if(near){
    for(const u of [2.263,5.112,9.921,12.714]){
      blooms(b,...f.pt(u,.453),f.angle,1.761,.029,0xe5c1a8,0x68503b)
    }
  }
}

export function castleCourt(data,nav,add,claim){
  const q=data.houses.find(q=>q.id===270431),court=q.poly[1]
  const f=front(null,q,6)
  const cafe=elevation(null,court[1],court[0])
  const door=elevation(null,court[2],court[1])
  const [X,Z]=door.pt(0),center=(-754.2-X)*cos(door.angle)-(454.92-Z)*sin(door.angle)
  const block=(...args)=>fixture(data,nav,q,...args)
  block(...f.pt(5.265,2.28),f.angle,9.97,3.54,3.91)
  for(const u of [2.474,5.51,9.81,12.776]){
    block(...cafe.pt(u,2.106),cafe.angle,2.214,.942,1.022)
    block(...cafe.pt(u,.453),cafe.angle,1.79,.641,.797)
  }
  for(const u of [1.079,6.834,8.374,14.066])block(...cafe.pt(u,3.178),cafe.angle,.189,.19,3.34)
  for(const s of [-1,1])block(...door.pt(center+s*4.667,1.528),door.angle,.565,.587,3.556)
  block(-726.01,461.83,.24,1.853,1.822,.972)
  block(-751.1,440.34,.353,1.86,1.327,1.112)
  block(-724.57,434.59,.357,1.121,1.12,2.59)
  block(-746.87,449.61,2.531,.916,.898,2.335)
  for(const u of [18.27,21.18])add('bicycle_parking',...door.pt(u,1.212),door.angle,1.679,1.698,1.141)
  add('bench',-733.205,467.37,-2.698,1.94,.546,.921)
  add('bench',-729,465.8,-2.698,1.94,.546,.921)
  add('bench',-715.84,453.287,-2.751,1.94,.546,.921)
  add('bench',-713.49,454.27,2.301,1.94,.546,.921)
  add('waste_basket',-758.644,439.971,.353,.441,.441,.841)
  add('waste_basket',-763.65,441.419,.353,.441,.441,.841)
  claim({name:'Borggården',x:-735,z:448,l:-785,r:-679,t:414,d:474},(b,_,near)=>{
    b.surface([court],.019,0xaea698,A.cobble,2.89)
    const paving=[[-771.8,444.5],[-763.9,441.6],[-764.6,439.7],[-759,437.5],[-758.3,439.2],
      [-748.5,435.6],[-746.8,440.6],[-742.9,450.4],[-754.2,454.9],[-765.8,459.6]]
    b.surface([paving],.025,0xd4cdc1,A.pavement,3.26)
    b.strip([-745.903,445.617],[-693.742,425.83],.031,2.526,0xb8afa0,A.pavement,3.277)
    b.strip([-762.271,437.611],[-755.183,453.939],.032,2.739,0xcac0b4,A.pavement,3.261)
    exhibitionBus(b,q,near)
    wega(b,court,near)
    relief(b,-751.1,440.34,.353,near)
    bronzes(b,-724.57,434.59,.357,near,true)
    bronzes(b,-746.87,449.61,2.531,near,false)
    well(b,-726.01,461.83,near)
    ellipse(b,-715.9,.037,456.4,2.337,2.337,0,0x655440,A.gravel)
    if(near)for(let i=0;i<28;i++){
      const p=from(-715.9,456.4,i*PI/14,0,2.232)
      b.box(p[0],.094,p[1],.493,.126,.202,tint(stone,i%2?.87:1),i*PI/14,A.granite)
    }
  },222,56)
}

