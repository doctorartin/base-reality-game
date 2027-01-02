// Quayside silhouettes, Slussen, Skeppsholmen and Djurgården. Boat
// positions are static dressing on water, outside the bridge corridors.
import {subway} from './plattan.js'
import {Batch,from,tau,oval,loops,length} from './geometry.js'
import {M} from './surfaces.js'
import {ridge} from './landmarks.js'
import {elevation,localProp,flag,lantern,cafe,cream,granite,sill,coal,iron,copper,gold,brass} from './streetscape.js'
import {liftTop,spans,deck,shaft} from './skywalk.js'
const {cos,sin,PI}=Math
// The long section is an exposed footbridge. Offset intersections of the
// centre line give it continuous mitred handrails around the rooftop turns.
function skyBridge(b,d,nav){
  const Y=liftTop
  const path=spans.slice(1)
  const edge=(i,k)=>{
    const l=path[Math.max(0,i-1)],r=path[Math.min(i,path.length-1)]
    const a=(l.a+r.a)*.5,t=k*r.r/cos((r.a-l.a)*.5)
    return from(...deck[i+1],a,t,0)
  }
  function rail(u,v){
    const len=Math.hypot(u[0]-v[0],u[1]-v[1])
    const a=Math.atan2(u[1]-v[1],v[0]-u[0])
    nav.box((u[0]+v[0])*.5,(u[1]+v[1])*.5,len,.085,a,Y-.04,Y+1.12)
    d.rail(u,v,Y+.086,.172,.12,coal)
    d.rail(u,v,Y+1.13,.089,.092,iron)
    for(const dy of [.4,.64,.887])d.rail(u,v,Y+dy,.023,.024,0x697171)
    const n=Math.ceil(len/1.76)
    for(let i=0;i<n;i++)d.box(u[0]+(v[0]-u[0])*i/n,Y+.55,u[1]+(v[1]-u[1])*i/n,.073,1.1,.073,iron,a)
  }
  const main=elevation(b,...shaft)
  for(const k of [-1,1]){
    rail(main.at(k*3.84,3.35),main.at(k*3.84,41.91))
    rail(main.at(k*3.84,41.91),edge(0,k))
    rail(main.at(k*3.84,3.35),main.at(k*2.35,3.35))
  }
  for(const [i,{x,z,a,length:L}] of path.entries()){
    const s=elevation(b,x,z,a),t=elevation(d,x,z,a)
    const corners=[edge(i,-1),edge(i,1),edge(i+1,1),edge(i+1,-1)]
    b.surface([corners],Y+.006,0xd4cdc1,M.granite,4)
    s.block(0,Y-.42,L/2,3.765,.801,L+.3,0x566367,-1,1,true)
    nav.box(...s.at(0,L/2),3.81,L+.3,a,Y-.85,Y-.01)
    for(const k of [-1,1]){
      const u=edge(i,k),v=edge(i+1,k)
      rail(u,v)
      b.rail(u,v,Y-.342,.71,.192,0x8e9b9b,M.concrete,true)
      t.block(k*1.903,Y-.54,L/2,.085,.075,L,iron)
      t.block(k*1.304,Y+.012,L/2,.102,.016,L,0xe8c586)
    }
    const n=Math.ceil(L/2.5)
    for(let j=0;j<n;j++)t.block(0,Y+.008,(j+.5)*L/n,3.612,.011,.036,0x88847e)
    if(i===path.length-1){
      // A simple landing represents the change in street height on the
      // Södermalm side. The surrounding district uses a level ground plane.
      for(let j=8;j<L-9;j+=19.6){
        const [u,v]=s.at(0,j)
        s.block(0,17.1,j,1.04,34.2,1.21,0xaaada5,M.concrete)
        s.block(0,Y-1.11,j,3.287,.72,1.39,coal)
        nav.box(u,v,1.04,1.21,a,0,Y-.4)
        for(const k of [-1,1])d.link(s.pt(0,Y-5.73,j),s.pt(k*1.577,Y-1.29,j),.15,iron)
      }
      const [u,v]=s.at(0,L+.88)
      s.block(0,18.922,L+.88,4.31,37.844,3.582,0xb5a798,M.granite)
      s.block(0,37.931,L+.88,4.727,.183,4.055,copper)
      nav.box(u,v,4.31,3.582,a,0,38)
      for(let j=1;j<10;j++)s.block(0,j*3.42,L+.88,4.377,.168,3.65,0x816958)
      entrance(d,u,v,a,0,1.81,'MOSEBACKE')
      entrance(d,u,v,a+PI,Y,1.81,'MOSEBACKE')
    }
  }
}
function entrance(d,x,z,a,y,v,name){
  const t=elevation(d,x,z,a)
  t.block(0,y+1.12,v,2.447,2.24,.146,iron)
  for(const k of [-1,1]){
    t.panel(k*.504,y+.022,v+.083,.98,2.074,0x88a0a8,M.room,[.02,0,.24,.46])
    t.panel(k*.504,y+.031,v+.113,.984,.28,0x989d99)
    t.panel(k*.504,y+1.13,v+.113,.984,.059,0xe9d891)
  }
  t.panel(1.122,y+1.033,v+.108,.129,.312,brass)
  t.panel(1.122,y+1.103,v+.127,.065,.065,0xe1eecd)
  t.sign(0,y+2.18,v+.139,3.596,.473,name,'#273537','#f9e3ac','bold')
}

function lift(b,d,nav){
  const [x,z,a]=shaft
  const p=elevation(b,x,z,a),q=elevation(d,x,z,a)
  const frame=0x535f5b,panel=0xa7aea7
  p.block(0,17.92,0,3.83,35.84,4.76,panel, M.granite)
  p.block(0,1.88,0,6.53,3.76,6.71,0xe3dccf)
  nav.box(x,z,6.53,6.71,a,0,37.49)
  entrance(d,x,z,a-PI/2,0,3.287,'KATARINAHISSEN')
  entrance(d,x,z,a,liftTop,2.889,'SLUSSEN')
  skyBridge(b,d,nav)
  for(const s of [-1,1]){
    for(const k of [-1,1])p.block(s*2.15,17.74,k*2.57,.412,35.48,.413,frame)
    for(let i=0;i<8;i++){
      q.block(s*2.11,4.14+i*3.97,0,.43,.324,5.291,frame)
      d.link(p.pt(s*2.18,4.33+i*3.97,-2.61),p.pt(s*2.18,8.05+i*3.97,2.61),.106,frame,5)
      d.link(p.pt(s*2.18,8.05+i*3.97,-2.61),p.pt(s*2.18,4.33+i*3.97,2.61),.106,frame,5)
    }
    const A=a+PI*s/2,m=elevation(b,x,z,A)
    m.panel(-s*21.81,30.23,3.862,37.57,3.6,0xe7d2ab,M.room,[0,0,5,.5])
    m.sign(-s*24.57,28.28,3.901,13.89,1.917,'G O N D O L E N','#2c3435','#efebde','bold',47)
    m.sign(0,20.36,2.481,4.94,1.21,'SLUSSEN','#364349','#fbf7da')
    for(let k=0;k<23;k++){
      q.block(s*3.823,32.01,3.52+k*1.65,.112,3.71,.095,frame)
    }
  }
  p.block(0,36.32,0,5.18,2.98,5.75,frame)
  p.block(0,37.93,0,5.79,.24,6.21,iron)
  p.block(0,31.66,22.64,7.674,6.836,41.06,coal,-1,1,true)
  p.block(0,34.94,22.64,8.15,.42,41.46,0xd4cdc1,M.granite,4,true)
  p.block(0,28.39,22.64,7.944,.3,41.18,panel)
  p.block(0,10.81,-2.42,3.53,11.56,.026,0x293d45,M.tower)
  elevation(b,...p.at(0,-2.51),a+PI).sign(0,6.73,.02,3.66,1.32,'1935','#363d3e','#d4cbae')
  nav.box(...p.at(0,22.64),7.8,41.06,a,28.24,35.14)
  flag(b,x,37.49,z,6.49,-.69,3.28)
  for(const k of [-1,1]){
    const [u,v]=p.at(k*5.25,-3.85)
    lantern(d,u,v,4.18,nav)
  }
  const f=elevation(b,-473.33,2007.02,1.365)
  f.block(0,9.52,-2.49,45.67,19.04,5.65,0xe5c995,M.stone)
  for(let i=-5;i<=5;i++)f.panel(i*3.911,4.56,.493,2.833,12.784,0xc3c0bc,M.room,[0,0,.25,1])
  f.sign(0,18.16,.52,26.83,1.32,'M E D B O R G A R H U S E T','#d9c198','#453e38')
}
function galleries(b,d,nav){
  const pale=0xf5dfbe
  const m=elevation(b,436.7,739.23,-1.342),q=elevation(d,436.7,739.23,-1.342)
  m.block(0,15.08,-2.51,67.26,30.16,4.96,0xdbc0a0,M.stone,22)
  for(const y of [1.73,9.06,17.77,27.83,29.9])m.block(0,y,.84,68.52,.62,3.42,sill)
  for(let i=-6;i<=6;i++){
    q.archway(i*4.77,1.85,1.54,3.08,6.047,iron,sill)
    q.frame(i*4.77,10.282,1.54,2.6,5.34,sill,iron)
    q.archway(i*4.77,19.17,1.54,2.975,7.59,iron,sill)
  }
  m.block(0,15.764,2.14,20.08,31.53,.81,pale,M.granite)
  for(const k of [-1,0,1]){
    q.archway(k*5.582,1.35,2.7,4.22,7.19,iron,granite)
    q.frame(k*5.582,10.148,2.7,3.19,5.93)
    q.archway(k*5.582,19.252,2.7,4.29,7.54)
  }
  for(const k of [-1,1]){
    for(const i of [1,3])q.column(k*i*2.791,17.872,2.97,.545,10.25,sill)
    const [X,Z]=m.at(k*14,8.341)
    lantern(d,X,Z,5.3,nav)
  }
  for(let i=0;i<9;i++)q.block(0,(9-i)*.077,3.1+i*.552,21.23,(9-i)*.154,.57,granite,M.granite)
  m.sign(0,28.69,2.691,17.5,1.785,'NATIONALMUSEUM','#e2c7a6','#413728')
  m.block(0,31.424,2.12,22.56,.805,3.02,cream)
  nav.box(...m.at(0,4.86),21.25,5.92,-1.342,0,1.43)
  nav.box(...m.at(0,.69),67.36,2.41,-1.342,0,29.9)
  const f=elevation(b,377.55,556.28,-1.062)
  for(const y of [5.53,13.41,23.32,25.79])f.block(0,y,2.677,74.146,.453,1.64,cream)
  f.block(0,12.15,1.93,74.052,24.3,1.688,0xf5dca9,M.granite)
  for(let k=-8;k<=8;k++){
    const u=k*4.3
    f.archway(u,.91,2.95,2.91,4.15,iron,cream)
    for(let j=0;j<5;j++)f.panel(u,6.654+j*3.489,2.83,2.035,2.475,0xe0d4c9,M.room,[0,0,.242,.493])
  }
  f.block(0,4.332,5.121,19.437,.409,6.391,iron,-1,4,true)
  f.sign(0,26.29,2.065,23.69,2.304,'G R A N D   H Ô T E L','#303136','#ffd39c','bold',48)
  nav.box(...f.at(0,1.32),74,2.82,-1.062,0,25)
  for(let k=-3;k<=3;k++){
    const [u,v]=f.at(k*4.678,1.95)
    flag(d,u,25.87,v,5.9,-1.065,2.82)
  }
}
function vasa(b,d,nav){
  const x=1116.2,z=1104.1,a=.21
  const p=elevation(b,x,z,a),q=elevation(d,x,z,a)
  const skin=0x9e3728,deck=0x44796c
  p.block(0,7.45,0,64.77,14.89,91,skin,M.roof,3.474)
  p.block(-15.53,8.38,4,43.672,16.76,62,0x74302d,M.roof,4.23)
  nav.box(x,z,64.72,91,a,0,15)
  nav.box(...p.at(-15.53,4),43.72,62,a,0,16.8)
  for(const side of [-1,1]){
    const [u,v]=p.at(side*28,-46.4)
    b.box(u,7.61,v,8.512,15.22,16.25,0x8e3223,a,M.roof)
    nav.box(u,v,8.512,16.25,a,0,15.22)
  }
  for(const [u,v,w,l,H,h,c] of [[0,0,65.3,92,14.9,8.58,deck],[-12.6,2.57,51.83,67.43,16.9,10.82,0x789786],
    [4.23,7.45,27.86,66.35,21.01,8.49,0x4f7064],[19.85,-31.37,23.76,48.15,16.31,7.07,0x516f65]]){
    const L=u-w*.5,R=u+w*.5,B=v+l*.5,F=v-l*.5
    b.face(p.pt(L,H,F),p.pt(L,H,B),p.pt(R,H+h,B),p.pt(R,H+h,F),c,M.roof,[0,0,w/4,l/9])
    p.block(R-.31,H-.26+h*.5,v,.621,h+.54,l,0xa54b3c,M.roof)
    for(const s of [-1,1]){
      const z=v+s*l*.5
      b.face(p.pt(L,H,z),p.pt(R,H,z),p.pt(R,H+h,z),null,skin,M.roof,[0,0,w/4,h/5])
      p.block(u,H-.494,z,w,1.012,.12,iron)
    }
  }
  // Tall slatted west elevation, the ochre service tower and the shed
  // roof glazing sit forward of the long hall along the water.
  const west=elevation(b,...p.at(-37.45,3.99),a-PI/2)
  for(const s of [-1,1]){
    west.block(s*23.9,8,.27,12.65,16.12,1.29,0xa54a39,M.roof,3.12)
    west.panel(s*23.9,7.44,1.04,12.61,1.71,0x939377,M.room,[0,0,1.45,.5])
    west.block(s*23.9,15.9,1.61,12.91,.54,3.24,0x50876f,M.roof)
  }
  west.block(5.24,8.83,.961,4.76,17.74,2.4,0xb9863c,M.roof)
  west.block(5.24,18.1,.95,5.04,.96,2.83,0x467c72)
  west.panel(-8.1,13.43,.831,21.02,3.12,0x7d9198,M.tower,[0,0,2,.25])
  west.block(-7.74,.44,.47,66,.89,2.24,0x96948b,M.concrete)
  nav.box(...p.at(-37.79,4),2.55,66.1,a,0,16.9)
  for(let i=-8;i<=8;i++)west.block(i*3.771,6.73,1.01,.231,13.56,.337,0x57352b)
  const entrance=elevation(b,...p.at(0,-45.54),a+PI)
  b.flat(...p.pt(0,.009,-55.53),41.02,14.18,a,0xd7d1c5,M.stone,[0,0,9.21,3.825])
  b.flat(...p.pt(0,.008,-68.05),8.04,12,a,0xccc6c1,M.pavement,[0,0,1.52,2.1])
  for(const s of [-1,1])for(let i=0;i<5;i++){
    const [u,v]=p.at(s*(4.4+i*3.48),-61.37)
    b.post(u,.01,v,.94,.18,0x515a58,7,.161)
    b.post(u,.756,v,.081,.171,0xeeeecc,7)
    nav.box(u,v,.34,.34)
  }
  entrance.block(0,6.05,1,44.36,12.11,5.038,0xa74032,M.roof)
  entrance.block(0,3.81,5.48,33,.52,6.45,iron,-1,4,true)
  entrance.panel(0,.11,3.61,31.45,3.47,0x88afba,M.shop,[0,0,2.52,1])
  entrance.sign(0,6.49,3.64,19.36,2.67,'VASAMUSEET','#953426','#fff5dc','bold',62)
  nav.box(...p.at(0,-46.54),44.38,5.06,a,0,12.2)
  for(const [v,H,r] of [[-21,47.55,.707],[0,52.5,.84],[21,39.89,.629]]){
    const [u,z]=p.at(0,v)
    b.post(u,19,z,H-19,r,0x8b542e,9,.174)
    for(const f of [.643,.839,.967]){
      const w=(1.174-f)*H*.433
      q.block(0,f*H,v,2*w,.22,.242,oakColour)
      for(const k of [-1,1]){
        d.link(p.pt(k*w,f*H,v),p.pt(0,H,v),.048,coal,3)
        d.link(p.pt(k*w,f*H,v),p.pt(0,17,v),.038,coal,3)
      }
    }
    for(const k of [-1,1])d.link(p.pt(0,H*.94,v),p.pt(k*19,19,v),.076,iron,4)
  }
}
const oakColour=0x755136
function ship(b,data,x,z,a,kind){
  data.moorings.push({x,z,angle:a,length:28.7,width:6.9})
  const p=elevation(b,x,z,a),red=kind===1,steamer=kind===2
  const hull=red?0xb5392d:steamer?0x292f32:0xf9f6e8
  const shape=[[-14,-.2],[-12.4,-2.31],[-6,-3.32],[8,-3.32],[12,-1.97],[14,0],[12,1.97],[8,3.32],[-6,3.32],[-12.4,2.31]]
  b.extrude(shape.map(([u,v])=>p.at(u,v)),-1.97,2.471,hull)
  b.extrude(shape.map(([u,v])=>p.at(u*1.021,v*1.021)),-.62,.224,iron)
  p.block(-1,1.584,0,18.3,2.22,5.38,cream)
  p.block(-1,2.82,0,19.1,.32,6.02,red?iron:cream)
  p.block(4.265,3.863,0,6.887,1.83,4.55,cream)
  p.block(4.265,4.86,0,7.24,.27,4.78,coal)
  for(const k of [-1,1])for(let i=-4;i<=4;i++){
    p.block(i*1.93-.81,1.773,k*2.7,1.27,1.03,.095,0x203b49)
    if(i>0)p.block(i*1.44+.647,3.891,k*2.278,1.04,1.03,.093,0x254557)
    p.block(i*2.24-.81,.061,k*3.31,.463,.422,.073,iron)
  }
  if(red)for(const k of [-1,1])elevation(b,x,z,a+(k===1?0:PI)).sign(0,-.28,3.36,9.31,.63,'F I N N G R U N D E T','#b5392d','#ffeac6')
  const [m,n]=p.at(-2.586)
  b.post(m,2.98,n,red?7.34:3.568,.722,red?0xac3e2e:0xf3b12b,10,.695)
  b.post(m,red?10.32:6.548,n,.703,.8,iron,10)
  if(red)b.post(m,11.02,n,.84,.64,0xfffcdd)
  p.block(6.375,6.971,0,.124,4,.119,iron)
  p.block(6.375,8.59,0,.112,.156,3.51,iron)
  const [u,v]=p.at(-11.56)
  flag(b,u,.59,v,3.241,a,1.32)
}
export function waterfront(parent,mats,nav,data){
  const b=new Batch(mats),d=new Batch(mats)
  data.moorings=[]
  lift(b,d,nav)
  b.finish(parent,'Slussen · Katarinahissen')
  d.finish(parent,'Slussen · ironwork',true,true,221)
  slussen(b,d,nav,data)
  b.finish(parent,'Slussplan · the lock and the square')
  d.finish(parent,'Slussen · shops and roof terrace',true,true,169)
  galleries(b,d,nav)
  for(const [x,z,a] of [[316,573,-1.06],[337,606,-1.05],[576,361,-.16]])ship(b,data,x,z,a,0)
  b.finish(parent,'Strömkajen · Nationalmuseum and Grand Hôtel')
  d.finish(parent,'Blasieholmen · sculpture',true,true,257)
  vasa(b,d,nav)
  ship(b,data,1033,1143,.18,1)
  ship(b,data,1050,1181,.46,2)
  b.finish(parent,'Djurgården · Vasamuseet')
  d.finish(parent,'Vasa · rigging',true,true,261)
  ship(b,data,-742,367,-.35,0)
  ship(b,data,-637,344,-.35,0)
  b.finish(parent,'Stadshuskajen')
}

// Preserve the mapped serrated frontage of Katarinahuset. Glazing, deep
// bay reveals, roof deck and lift overrun are seen from the footbridge.
function slussen(b,d,nav,data){
  const concrete=0xcbc4b8,lead=0x5c655f,lime=0xdedbcf
  const side=(batch,a,c)=>elevation(batch,...c,Math.atan2(c[1]-a[1],a[0]-c[0]))
  const footprint=id=>data.buildings.find(o=>o.id===id).poly[0]
  const facade=footprint(5222)
  b.surface([facade],30,0x676661,M.roof)
  loops(facade,(a,c,j)=>{
    const L=length(a,c),p=side(b,a,c),q=side(d,a,c),n=Math.max(1,Math.round(L/2.146))
    p.panel(L*.5,-.06,0,L,30.06,concrete,M.stone,[0,0,L/11,2])
    if(L>1.3){
      p.panel(L*.5,.37,.056,L-.32,3.586,0xb8c1ba,M.shop,[0,0,n/4,1])
      p.panel(L*.5,4.59,.033,L-.21,24.45,0xf5ebd9,M.office,[0,0,n/6,1.75])
      for(let i=0;i<8;i++)q.block(L*.5,4.54+3.475*i,.088,L,.206,.246,lime)
      for(let i=0;i<=n;i++)q.block(i*L/n,16.91,.127,.148,25.25,.285,concrete)
      q.block(L*.5,4.122,.427,L,.32,1.448,lead)
      for(let i=0;i<=n;i+=2)q.block(i*L/n,2.035,.312,.362,4.07,.728,granite)
    }
    p.block(L*.5,29.638,.156,L+.14,.29,.69,lime)
    p.block(L*.5,30.106,.084,L+.04,.236,.35,lead)
    if(j>=2&&j<=18){
      q.block(L*.5,30.64,0,L,1.03,.044,0xb1c3c0,'glass')
      q.block(L*.5,31.183,.008,L,.062,.083,iron)
      for(let i=0;i<n;i++)q.block(L*i/n,30.603,0,.071,1.15,.058,iron)
    }
    if(j===2||j===18)q.sign(L/2,3.42,.451,L-.6,.603,'KATARINAHUSET','#273c3e','#fbecbc')
  })
  const a=-.664,rooftop=elevation(d,-190.42,1530.9,a)
  rooftop.block(0,30.066,0,66.1,.121,11.02,0xc58b60,M.stone)
  rooftop.block(5.8,31.547,3.012,19.5,2.94,4.26,lead,M.room)
  rooftop.block(5.8,33.08,3.012,20.56,.236,5.25,iron)
  elevation(d,...rooftop.at(5.8,0),a+PI).sign(0,32.021,-.846,4.63,.772,'P E L A G O','#23332d','#ebdcaa')
  for(let i=-6;i<=6;i++){
    const [x,z]=rooftop.at(i*4.9,-2.16)
    cafe(d,x,z,30.13,a,i%2?0xa9a476:0xe9b17c,i%4!==1)
  }
  // Twin glass pavilions & granite bands beside Vattentorget.
  for(const id of [4428,4429,4359]){
    const r=footprint(id),sub=id===4359,H=sub?4.1:5.86
    b.surface([r],H,sub?lead:0x9a8f80,M.roof)
    loops(r,(u,v)=>{
      const p=side(b,u,v),q=side(d,u,v)
      const L=length(u,v),n=Math.ceil(L/2.24)
      p.panel(L*.5,-.051,0,L,H+.051,sub?0xc2dddd:0xa6c5cc,M.room,[0,0,n/4,.5])
      p.block(L*.5,H-.17,.13,L+.31,.401,sub?1.218:.716,sub?iron:concrete)
      p.block(L*.5,.152,.04,L,.304,.327,granite,M.granite)
      q.block(L*.5,2.81,.062,L,.119,.172,iron)
      if(!sub)q.block(L*.5,4.7,.095,L,.122,.217,iron)
      for(let j=0;j<=n;j++){
        q.block(j*L/n,H*.5,.093,.132,H,.185,sub?iron:lead)
        if(!sub&&j%4===0)q.block(j*L/n,H*.5,.115,.39,H,.41,lime)
      }
    })
  }
  const station=elevation(d,-277,1439.65,-.209)
  station.sign(3.256,2.75,.266,7.36,.891,'SLUSSEN     ↓','#114892','#fffeea')
  station.sign(-5.23,2.75,.298,5.663,.86,'Pressbyrån','#154296','#ffce21')
  station.block(3.256,1.392,.171,5.003,2.784,.219,0x8a9d94,M.room)
  for(const u of [.86,3.26,5.67])station.block(u,1.31,.352,.084,2.682,.165,0xe0ded2)
  subway(d,...station.pt(3.25,4.11,.029),-.209,2.16)
  const terrace=elevation(d,-218.2,1393.08,-.212)
  terrace.sign(-7.91,3.54,.166,11.34,.677,'M Ä L A R T E R R A S S E N','#4b473d','#f6e5bb')
  for(const j of [0,1,2,3,4]){
    const [x,z]=terrace.at(-20+4.23*j,4.16)
    const seat=localProp(d,nav,'table',x,z)
    cafe(d,x,z,0,-.212,j%2?0x873829:0x44503b)
    seat(2.46,1.22,2.3,-.212)
  }
  // Munkbrokajen stepped stone seats, looking back across the lock.
  const quay=elevation(d,-184,1240,.678)
  for(let i=-3;i<=3;i++){
    const [x,z]=quay.at(4.076*i,0)
    if(!nav.clear(x,z,0,3.06))continue
    for(let j=0;j<4;j++){
      quay.block(i*4.076,.224+.2*j,1.5-j,4.07,.445+.401*j,1,0xd5c8b7,M.granite)
      if(i%3!==0)quay.block(i*4.076,.473+.401*j,1.5-j,3.53,.061,.783,0xb0784b)
    }
    nav.box(x,z,4.076,4,.678,0,1.74)
  }
  // Ferries along Skeppsbron and Stadsgårdskajen.
  ship(b,data,46,1279,.665,0)
  ship(b,data,-122,1426,-.896,2)
  ship(b,data,-47,1516,-.893,0)
  ship(b,data,-285,1196,.233,2)
}
