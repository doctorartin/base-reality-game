// The former hussar riding hall, later a market and now Boulebar.
// The mapped square is a separate surface from the two crossing roads.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,clock,pane} from './heritage.js'
import {lathe,ridge,sphere} from './detail.js'
import {fixture,table,blooms,stream,sconce} from './streetcraft.js'

const {cos,sin,PI}=Math
const lead=0x46443d,black=0x343632,green=0x344c3a,slate=0x57595b,ochre=0xffcf56,shadow=0xd59731
const sand=0xeed6aa,iron=0x383c3c,plinth=0x897972,white=0xede6d7
const metal=0x837065,cream=0xfff0d7

function arch(f,u,near,door,k){
  const w=door?3.356:2.238,head=door?2.914:3.978,rise=door?1.755:1.027
  const y=door?.116:1.717
  f.arch(u,y-.081,w+.261,head+rise-y+.227,rise+.079,black,.064,-1,12)
  f.arch(u,y,w,head+rise-y,rise,door?0x72787a:0xbfc4c1,.073,A.curtain,12,pane(k,2,4,4))
  f.voussoirs(u,head,w*.5+.123,rise+.125,.261,sand,.251,near?15:9)
  f.lip(u,head,w+.083,.131,.111,green,.081,true)
  f.lip(u,y-.047,w+.661,.181,.335,plinth,.026,true)
  for(const d of [-1,1]){
    const x=u+d*(w*.5+.196)
    f.lip(x,head*.5+y*.5,.249,head-y,.134,sand,.053)
    f.lip(x,head,.438,.194,.287,sand,.013,true)
    f.lip(x,.288+y*.5,.325,y+.122,.147,plinth,.054,true)
  }
  if(!near)return
  if(door){
    for(const d of [-1,1]){
      const x=u+d*w*.25
      f.panel(x-w*.249,y,w*.492,.639,green,.106,A.oak,[0,0,.81,.436])
      f.panel(x-w*.248,y+.66,w*.495,.078,green,.115)
      for(let j=-1;j<2;j+=2){
        const l=x+j*w*.234
        f.lip(l,head/2,.081,head,.084,green,.112)
      }
      f.line(u+.228*d,.99,.263,u+.228*d,1.816,.263,.039,0xbfb59a)
    }
  }else{
    for(let j=1;j<4;j++)f.panel(u-w*.5,y+(head-y)*j*.25,w,.053,green,.124)
  }
  for(let i=0;i<5;i++){
    const a=PI*(i+1)/6
    f.beam(u,head,u+w*.489*cos(a),head+rise*sin(a),.058,green,.115)
    if(i<3&&!door)f.beam(u+(i-1)*w*.25,y,u+(i-1)*w*.25,head,.076,green,.122)
  }
}
function lantern(b,x,z,h,a,near){
  b.box(x,h+.655,z,1.797,1.387,1.794,slate,a,A.cast,2.1)
  b.box(x,h+1.411,z,2.213,.094,2.232,black,a)
  if(near)for(const d of [-1,1])for(let i=0;i<6;i++){
    const [e,s]=from(x,z,a,0,d*.906)
    b.panel(e,h+.585+i*.119,s,1.516,.066,a,0x35312e)
  }
  lathe(b,x,z,[[h+1.46,1.59],[h+2.251,.239],[h+2.299,0]],slate,A.cast,4,1,a+PI/4)
  b.post(x,h+2.167,z,.962,.037,black,4,.015)
}
export function riding(b,q,near){
  const f=front(b,q,2),w=f.w,H=q.h,l=w/2,peak=H+q.rise
  b.extrude(q.ring,-.08,H+.08,ochre,A.plaster,4.657)
  ridge(b,...f.pt(l,-9.331),w+.912,19.238,f.angle,H,q.rise,slate,0xbba581,A.roof,5.664)
  for(const side of [-1,1])lantern(b,...f.pt(l+side*19.722,-9.332),peak-.213,f.angle,near)
  for(const i of [0,1,2,3]){
    const g=front(b,q,i),v=g.w,N=i%2?4:13,step=(v-1.11)/N
    g.panel(0,0,v,.856,plinth,.016,A.dressed,[0,0,v/3.764,.331])
    g.lip(v*.5,H-.085,v+.072,.143,.538,iron,.028,true)
    g.lip(v*.5,H-.309,v+.052,.234,.368,sand,.026,true)
    g.lip(v*.5,H-.536,v+.048,.142,.258,tint(sand,.775),.024,true)
    g.lip(v*.5,1.014,v+.021,.122,.129,shadow,.026,true)
    for(const e of [.297,v-.297]){
      g.lip(e,H*.5,.53,H-.239,.196,0xf1b944,.028,true)
      if(near)g.line(e,.146,.265,e,H-.063,.395,.073,iron)
    }
    for(let k=0;k<N;k++){
      const u=.555+step*(k+.5)
      const door=!(i%2)&&(k===6||k===1||k===11)
      arch(g,u,near&&(i===2||i%2),door,k)
      if(door&&near&&i===2)for(const d of [-2.143,2.143])sconce(b,g,u+d,2.656,.612)
      if(near&&i===2&&k!==N-1)g.lip(u+step/2,4.021,.319,6.021,.09,0xefaf3f,.011,true)
    }
  }
  // The clock is set into the raised central gable, with the tall
  // inscription below. Give the pediment its own short transverse ridge.
  const C=6.441,h=10.787
  b.face(f.at(l-C,H-.294,.212),f.at(l+C,H-.294,.212),f.at(l,h,.212),null,ochre,A.plaster,[0,0,3.126,.985])
  for(const s of [-1,1]){
    f.line(l+C*s,H-.112,.481,l,h+.053,.481,.147,sand,4)
    b.face(f.at(l,H+.03,.115),f.at(l+s*C,H+.03,.115),f.at(l,h,-4.511),null,slate,A.roof)
    b.face(f.at(l,h,-4.518),f.at(l+s*C,H+.03,.115),f.at(l,h,.152),null,slate,A.roof)
  }
  clock(f,l,8.561,1.044,.362,0x4c4940,0xf1e3be,black)
  f.sign(l,5.623,8.429,.906,'BOULEBAR','#00000000','#29291f',.383,'bold',41)
  f.sign(l,5.201,5.922,.304,'DROTTNINGTORGET  •  MALMÖ','#00000000','#322b25',.384,'bold',21)
  if(near){
    f.sign(l-2.147,2.059,.29,.221,'8','#203033','#f2e9db',.323,'bold',21)
    f.box(l,.083,3.967,.134,.695,plinth,.602,A.dressed,1.693)
    for(let k=0;k<4;k++)f.box(l+(k-1.5)*.844,.164,.811,.082,.48,0xb5a795,.418,A.dressed,1.557)
  }
}

// Low timber kickboards around the outdoor pistes. Their height is less
// than a kerb, so a pedestrian may step onto the gravel.
function terrains(b,f,near){
  for(const side of [-1,1]){
    const u=f.w*.5+side*13.837
    const W=12.89,H=13.942,v=18.394
    b.flat(...f.at(u,.028,v),W,H,f.angle,0xe6d6ad,A.concrete,[0,0,5,4])
    for(const t of [-1,1])f.box(u,.094,W,.132,.132,0x9d7c58,v+H*.5*t,A.oak)
    for(let j=0;j<=4;j++)f.box(u+W*(j/4-.5),.086,.096,.117,H,0x765838,v,A.oak)
    if(near)for(let k=0;k<4;k++){
      const t=u+((k+.5)/4-.5)*W,seed=k+side*11
      const mark=v+(k%2?1:-1)*3.764
      for(let i=0;i<6;i++){
        const X=t+.94*cos(i*7.7+seed),Y=mark+1.862*sin(seed*208+i*7)
        sphere(b,...f.at(X,.072,Y),.045,.045,.045,i===5?0xc43924:i%2?0xa5aaa0:0xc2bbb2,4)
      }
      const ring=j=>f.at(t+cos(PI*j/6)*.278,.036,v-(k%2?1:-1)*5.803+sin(PI*j/6)*.278)
      for(let j=0;j<12;j++)b.link(ring(j),ring(j+1),.012,0xa44942,4)
    }
  }
}
function lampLine(b,f,l,r,v,h,near){
  const point=t=>f.at(l+(r-l)*t,h-.474*sin(PI*t),v)
  for(const u of [l,r])f.line(u,0,v,u,h+.164,v,.059,green,5)
  for(let i=0;i<13;i++){
    const A=point(i/13),B=point((i+1)/13)
    b.link(A,B,.013,black,4)
    if(near&&i>0){
      b.post(A[0],A[1]-.161,A[2],.171,.018,green,4)
      sphere(b,A[0],A[1]-.197,A[2],.052,.08,.052,0xfbe9c1,4)
    }
  }
}
// Pink granite horse trough, black standpipe and projecting rounded tap.
// FGKVA 192 in the city's catalogue of drinking-water stations.
function stoneWater(b,f,near){
  const u=f.w*.5,v=33.787,w=3.831,d=1.896,stone=0xc8afa2
  f.box(u,.184,w+.065,.327,d+.065,0xaa9082,v,A.dressed,1.93)
  b.flat(...f.at(u,.418,v),w-.234,d-.227,f.angle,0x598489,A.water,[.1,0,.84,.628])
  for(const k of [-1,1]){
    f.box(u+k*w*.469,.481,.271,.314,d,stone,v,A.dressed,1.728)
    f.box(u,.481,w-.501,.314,.271,stone,v+d*k*.431,A.dressed,1.728)
    f.line(u-(w-.251)*.5,.616,v+d*k*.431,u+(w-.251)*.5,.616,v+d*k*.431,.138,0xba9e92,9)
    f.line(u+k*w*.469,.616,v-(d-.27)*.5,u+k*w*.469,.616,v+(d-.27)*.5,.131,0xba9e92,9)
  }
  for(const i of [-1,1])for(const j of [-1,1]){
    const [x,z]=f.pt(u+i*2.568,v+j*1.632)
    lathe(b,x,z,[[.012,.179],[.638,.165],[.731,.134],[.764,0]],stone,A.dressed,9)
  }
  const [x,z]=f.pt(u+1.787,v)
  lathe(b,x,z,[[.651,.132],[.796,.143],[.857,.086],[1.271,.073],[1.37,.104],[1.412,.061],[1.458,0]],iron,-1,9)
  f.line(u+1.791,1.275,v,u+1.301,1.275,v,.084,iron,9)
  f.line(u+1.321,1.273,v,u+1.261,1.158,v,.068,iron,8)
  const [X,Z]=f.pt(u+1.268,v)
  stream(b,X,Z,PI-f.angle,1.168,.421,.003,.29,.021)
  if(near){
    for(const k of [1.476,1.732])f.line(u+k-.034,1.275,v,u+k+.029,1.275,v,.117,metal,9)
    for(const r of [.134,.223,.326]){
      const circle=j=>f.at(u+.972+r*cos(j*PI/6),.425,v+r*sin(j*PI/6))
      for(let j=0;j<12;j++)b.link(circle(j),circle(j+1),.005,0xa9d0c8,4)
    }
  }
}

export function ridingSquare(data,nav,claim,q){
  const f=front(null,q,2),l=f.w*.5,a=f.angle
  const place=(u,v,w,d,h)=>fixture(data,nav,q,...f.pt(u,v),a,w,d,h)
  const tables=[],buds=[],frames=[]
  for(const side of [-1,1]){
    const c=l+side*13.837
    for(const row of [4.556,8.084])for(let i=-2;i<=2;i++){
      const u=c+i*3.077
      tables.push([u,row,i%2===0&&row>5])
      place(u,row,2.255,1.188,.979)
    }
    const a=c-7.33,d=c+7.33
    for(const u of [a,d]){
      place(u,6,.162,.162,3.966)
      for(const row of [4.28,8.142,12.611,16.393,20.081,23.91]){
        buds.push([u,row])
        place(u,row,.608,2.213,.59)
      }
    }
    frames.push([a,d])
    const z=l+side*2.961
    place(z,1.011,.715,.922,.716)
  }
  place(l,33.787,3.945,1.936,1.145)
  for(const i of [-1,1])for(const j of [-1,1])place(l+i*2.568,33.787+j*1.632,.32,.32,.76)
  claim({name:'Drottningtorget',x:696,z:74,l:655,r:734,t:37,d:111,get covered(){return q.covered}},
  (b,_,near)=>{
    const g=front(b,q,2)
    terrains(b,g,near)
    stoneWater(b,g,near)
    for(const [u,v,cover] of tables)table(b,...g.pt(u,v),a,cover?0xf6edd9:0,near,green)
    for(const [u,v] of buds){
      if(near)blooms(b,...g.pt(u,v),a+PI/2,2.211,.022,0xd78e58,0x88704d)
      else g.box(u,.328,.605,.617,2.211,0x71583b,v,A.oak)
    }
    for(const [l,r] of frames)lampLine(b,g,l,r,6,3.928,near)
    for(const sign of [-1,1]){
      const [x,z]=g.pt(l+sign*2.961,1.011)
      lathe(b,x,z,[[.021,.319],[.355,.412],[.712,.371],[.758,.378],[.774,.304]],0x907045,A.oak,10)
      if(near)for(const y of [.137,.624])b.post(x,y,z,.073,.397,lead,11,.406)
      sphere(b,x,1.042,z,.504,.494,.506,0x527138,5)
    }
  },254,79)
}

