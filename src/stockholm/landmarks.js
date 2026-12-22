// Landmark silhouettes remain visible in the next district. More delicate
// parts (market tables, urns, entrance lamps) are in a second, local pass.
import {Batch,from,quad,length,tau,oval,trim} from './geometry.js'
import {M,random} from './surfaces.js'
import {timepiece} from './city-front.js'
import {subway} from './plattan.js'
const {min,max,sin,cos,PI,atan2,round,abs,floor}=Math
const black=0x202827,stone=0xccc6bc,cream=0xffefcf,metal=0x434945,gold=0xe4b252,brick=0xa84331,
  copper=0x467c72,green=0x507063,slate=0x4b514c,coal=0x313a3c
export function ridge(b,x,z,a,w,d,y,H,col){
  const pt=(u,v,h)=>{const [X,Z]=from(x,z,a,u,v);return [X,y+h,Z]}
  const A=pt(-w/2,-d/2,0),B=pt(w/2,-d/2,0),C=pt(w/2,d/2,0),D=pt(-w/2,d/2,0)
  const E=pt(-w*.5+d*.19,0,H),F=pt(w*.5-d*.19,0,H)
  b.face(D,C,F,E,col,M.roof,[0,0,w/5,H/6])
  b.face(B,A,E,F,col,M.roof,[0,0,w/5,H/6])
  b.face(A,D,E,null,col,M.roof,[0,0,d/5,H/6])
  b.face(C,B,F,null,col,M.roof,[0,0,d/5,H/6])
}
export function arch(b,x,y,z,w,h,a,col=0x20333b,stoneColor=0xd4cabe,pointed=false){
  const point=(u,v)=>{const [X,Z]=from(x,z,a,u,.004);return [X,v,Z]}
  const rise=Math.min(h*.42,w*(pointed?1.06:.5))
  const base=y+h-rise
  b.panel(x,y,z,w,h-rise,a,0xb7c4c6,M.room,[0,0,.24,.498])
  const archAt=(k,r)=>point(.5*(w+2*r)*cos(k),base+(rise+r)*(sin(k)**(pointed?2.36:1)))
  for(let i=0;i<10;i++){
    const s=i*PI/10,t=s+PI/10
    b.face(point(0,base),archAt(s,0),archAt(t,0),null,col)
    b.face(archAt(s,0),archAt(s,.16),archAt(t,.16),archAt(t,0),stoneColor)
  }
  for(const s of [-1,1]){
    const [u,v]=from(x,z,a,s*(w/2+.074),.02)
    b.box(u,(y+base)/2,v,.153,base-y,.18,stoneColor,a)
  }
  const [u,v]=from(x,z,a,0,.05)
  b.box(u,y+h/2,v,.103,h,.081,stoneColor,a)
  b.box(u,base,v,w,.118,.074,stoneColor,a)
}
function concert(b,d,nav){
  // West-facing ten-column portico, pale blue body and the market steps.
  const blue=0x76a0bf,face=-9.2,z=-302.2
  b.box(20.3,11,z,59,22,50.4,blue,0,M.granite,4)
  nav.box(20.3,z,59,50.4,0,0,22)
  b.box(20.3,22.17,z,60.1,.47,51.25,stone)
  b.box(20.3,23.27,z,46,2.1,43,0x737574,0,M.roof)
  b.box(21,24.49,z,36,.57,35,0x414951)
  b.box(-11.1,20.36,z,4.9,1.9,40.5,blue,0,M.granite,4,true)
  b.box(-11,21.39,z,5.51,.22,40.94,cream)
  for(const s of [-1,1]){
    b.panel(20.31,1.1,z+s*25.26,58.74,16.3,s===1?0:PI,0x89b0ca,M.stucco,[0,0,4,1.47])
    b.box(20.3,19.05,z+s*25.18,59.7,.32,.6,stone)
    b.box(20.3,.57,z+s*25.18,59.7,1.12,.6,stone)
  }
  for(let i=0;i<10;i++){
    const Z=z-18.2+i*4.045
    for(const [y,h,r,R,c] of [[1.52,.47,.86,.86,0xb3b4ad],[1.99,.23,.786,.72,stone],[2.22,15.79,.65,.545,0xb5b3ac],[18.01,.75,.68,.89,stone],[18.76,.69,.97,.97,0xd3cfc5]])
      b.post(-12.2,y,Z,h,r,c,12,R)
    b.box(-12.2,19.24,Z,1.88,.27,1.88,stone)
    nav.box(-12.2,Z,1.44,1.44,0,0,20)
    if(i===9)continue
    for(const y of [2.26,8.35,14])b.panel(face-.06,y,Z+2,2.53,y===2.26?4.06:3.58,-PI/2,y<3?0x765741:0x9cadbd,M.room,[0,0,.26,.49])
  }
  for(let j=0;j<10;j++)b.box(-13.45-.34*j,(10-j)*.079,z,.37,(10-j)*.158,41.2,stone,0,M.granite)
  b.box(-10.5,.755,z,5.82,1.51,41.09,0xbfb8ab)
  nav.box(-12.95,z,7.44,41.3,0,-.08,1.58)
  b.sign(-13.64,19.89,z,21,.93,-PI/2,'K O N S E R T H U S E T','#6689a3','#ede6cf','bold',42)
  // Central bronze composition and raised pool at the foot of the stairs.
  b.post(-21.05,.02,z,.62,3.8,0x787675,24)
  b.post(-21.05,.64,z,.06,3.49,0x476c78,24)
  b.post(-21.05,.7,z,1.39,1.65,green,12,1.28)
  b.post(-21.05,2.09,z,1.34,.57,0x346356,9,.49)
  b.post(-21.05,3.43,z,1.48,.39,0x346356,8,.67)
  b.post(-21.05,4.91,z,.62,.283,green,8,.32)
  for(let i=0;i<7;i++){
    const a=tau*i/7
    d.link([-21+1.55*cos(a),1.2,z+1.55*sin(a)],[-21+2.18*cos(a),3.12,z+2.18*sin(a)],.24,green)
  }
  nav.box(-21.05,z,7.5,7.5,0,-.05,3)
  // Flower and fruit stalls retain a broad pedestrian route to the steps.
  const r=random(3355)
  for(let j=0;j<12;j++){
    const x=-34.3-7.5*(j%4),Z=-312.6+floor(j/4)*11.8
    if(j===11)continue
    const fabric=[0xbd3b2e,0xf5ebca,0x33654b,0xd99436][j%4]
    for(const s of [-1,1])for(const v of [-1,1])d.box(x+s*2.15,1.18,Z+v*1.35,.067,2.36,.067,metal)
    ridge(d,x,Z,0,5.71,4.31,2.3,.87,fabric)
    d.box(x,2.23,Z,5.72,.23,4.3,fabric)
    d.box(x,.45,Z,4.74,.9,2.72,0x655244,0,M.roof)
    for(let i=0;i<5;i++){
      const c=[0xc3a239,0xbf4f32,0xc58244,0x638445,0xcb5c74][floor(5*r())]
      d.box(x+(i-2)*.91,.98,Z,.82,.22,2.61,c)
      for(let v=-1;v<2;v++)d.post(x+(i-2)*.91,1.09,Z+.74*v,.23,.378,c,6,.21)
    }
    nav.box(x,Z,4.8,2.88)
  }
  subway(d,-27,3.38,-326,PI/2,1.8)
  d.post(-27,0,-326,3.5,.08,metal)
}
export function church(b,nav,x,z,a,L,w,h,top,color,spire,kind){
  const center=from(x,z,a,L/2-4)
  const pos=(u,v)=>from(x,z,a,u,v)
  b.box(center[0],h/2,center[1],L,h,w,color,a,M.brick,6)
  ridge(b,...center,a,L+.4,w+.7,h,7.7,spire)
  const [u,v]=pos(L*.55,0)
  b.box(u,h*.44,v,11,h*.88,w*1.6,color,a,M.brick,6)
  ridge(b,u,v,a+PI/2,w*1.6+.5,11.38,h*.88,6.6,spire)
  for(let i=0;i<6;i++)for(const s of [-1,1]){
    const [p,q]=pos(8+i*(L-15)/5,s*(w/2+.08))
    arch(b,p,3.1,q,3.05,h-4.9,s>0?a:a+PI,0x36464e,0xb5b1a3,true)
    const [r,t]=pos(5.3+i*(L-15)/5,s*(w/2+.22))
    b.box(r,h*.43,t,.91,h*.86,.64,color,a,M.brick)
  }
  // Three narrow lights in the choir, including a stepped stone sill.
  for(const s of [-1,0,1]){
    const [X,Z]=pos(L-3.89,s*w*.285)
    arch(b,X,2.7,Z,w*.174,h*(s===0?.81:.7),a+PI/2,coal,0xc3b194,true)
    const [u,v]=pos(L-3.82,(s+.42)*w*.36)
    b.box(u,h*.385,v,.69,h*.77,.82,color,a,M.brick,5)
  }
  for(const s of [-1,1]){
    const [X,Z]=pos(L*.55,s*(w*.8+.13))
    arch(b,X,2.83,Z,4.52,h*.68,a+(s<0?PI:0),coal,0xc3b194,true)
  }
  for(const y of [.48,1.27,h-.29])b.box(center[0],y,center[1],L+.37,.36,w+.37,0x897b6d,a)
  const shaft=top*.345
  b.box(x,shaft/2,z,12.5,shaft,12.5,color,a,M.brick)
  nav.box(x,z,12.5,12.5,a,0,shaft)
  nav.box(...center,L,w,a,0,h)
  for(const dy of [shaft*.59,shaft-.9,shaft])b.box(x,dy,z,13,.44,13,stone,a)
  for(let j=0;j<4;j++){
    const ang=a+j*PI/2
    for(const k of [-1,1]){
      const [m,n]=from(x,z,ang,k*1.98,6.38)
      arch(b,m,shaft*.64,n,2.94,shaft*.241,ang,black,0xb9977d,true)
    }
    const [X,Z]=from(x,z,ang,0,6.47)
    timepiece(b,X,shaft*.42,Z,4.64,ang)
  }
  const R=top-shaft
  for(const [y,Y,r,R1] of [[0,.09,8.91,5],[.09,.176,5,4.45],[.176,.264,5.74,4.26],[.264,.305,4.28,5.16],[.305,.387,5.3,3.21],[.387,.93,3.52,.22]]){
    b.post(x,shaft+y*R,z,(Y-y)*R,r,spire,8,R1)
    if(kind==='lattice'&&y>.35)for(let k=0;k<8;k++){
      const a=k*PI/4
      b.link([x+r*cos(a),shaft+y*R,z+r*sin(a)],[x,shaft+.945*R,z],.085,0x978064)
    }
  }
  b.post(x,top-.084*R,z,.084*R,.147,gold,6,.035)
  b.box(x,top-1.6,z,.11,.14,1.51,gold)
  b.box(x,top-1.6,z,1.51,.14,.11,gold)
}
function townHall(b,nav){
  const x=-726.86,z=304.04,a=-.323
  b.box(x,32.45,z,16.49,64.9,16.49,0x944332,a,M.brick,6)
  nav.box(x,z,16.53,16.53,a,-.05,65)
  for(let j=0;j<4;j++){
    const A=a+j*PI/2
    const at=(u,d)=>from(x,z,A,u,d)
    for(const s of [-1,0,1]){
      const [u,v]=at(s*4.3,8.29)
      arch(b,u,50,v,3.28,10.48,A,0x272429,0xaa654e)
      for(const y of [14.5,24.1,33.7,43.3])b.panel(u,y,v,1.39,2.29,A,0x272c2a)
      const [p,q]=at(s*5,6.9)
      b.box(p,70.42,q,1.51,10.88,1.51,0xa3523b,A,M.brick)
    }
    const [m,n]=at(0,8.53)
    timepiece(b,m,6.34,n,5.96,A,'#654430')
  }
  for(const y of [4.1,48,62,64.99,76.1])b.box(x,y,z,17.19,.67,17.19,y<62?0xa35d49:green,a)
  b.post(x,76.32,z,6.3,11.1,green,8,6.04)
  b.post(x,82.58,z,4.48,6.29,copper,8,4.21)
  b.post(x,86.96,z,5.44,4.6,green,8,3.89)
  b.post(x,92.4,z,6.52,4.54,green,8,.14)
  b.post(x,98.92,z,7,.13,gold,7)
  for(const [dy,off] of [[99.27,-1.34],[99.27,1.34],[102.38,0]]){
    const u=x+off
    b.post(u,dy,z,1.17,.77,gold,10,1.08)
    for(let k=0;k<5;k++)b.post(u+cos(k*tau/5)*.8,dy+.99,z+sin(k*tau/5)*.8,1.05,.27,gold,5,.075)
  }
  // The east wing overlooks the canal opposite Tegelbacken.
  for(let k=0;k<8;k++){
    const [u,v]=from(-706.12,245.9,a,-.25,4.28+6.01*k)
    arch(b,u,1.38,v,3.8,7.88,PI/2+a,0x24333a,0xac644f)
    for(const y of [12,22.34]){
      const [x,z]=from(u,v,a,.12)
      b.panel(x,y,z,3.01,4.48,PI/2+a,0xbdcca9,M.room,[0,0,.25,.5])
      b.box(x,y-.15,z,.55,.31,3.5,0xb8937a,a)
      b.box(x,y+4.49,z,.55,.21,3.4,0xbfb099,a)
    }
  }
  // The waterfront arcade terminates at the tower.
  for(let i=0;i<12;i++){
    const [m,n]=from(-735.28,305.8,a,-3.15-i*5.87)
    arch(b,m,.35,n,4.52,8.77,a,0x35312b,0xa65540)
  }
}
function terminal(b,nav){
  const a=PI*.5-.062,X=-432.6,Z=60
  const at=(t,v=0)=>from(X,Z,a,t,v)
  const box=(u,y,v,w,h,d,c)=>{const [x,z]=at(u,v);b.box(x,y,z,w,h,d,c,a,M.granite)}
  const plaster=0xe9ce9e
  for(const s of [-1,1]){
    box(s*40,6.18,-4.89,49,12.39,5.71,plaster)
    const [x,z]=at(s*40,-4.84)
    nav.box(x,z,49,5.71,a,0,12.4)
    ridge(b,x,z,a,49.34,6.38,12.35,2.8,green)
    for(let j=0;j<10;j++){
      const [m,n]=at(s*(17+j*4.82),-1.94)
      arch(b,m,1.24,n,2.11,4.37,a,0x4a5353,cream)
      b.panel(m,7.69,n,2.26,3.05,a,0x47535d,M.room,[0,0,.25,.5])
    }
  }
  box(0,8.86,-2.16,31,17.72,5.64,plaster)
  nav.box(...at(0,-2.16),31,5.64,a,0,17.72)
  ridge(b,...at(0,-3.11),a,31.8,9.19,17.72,4.84,green)
  for(const y of [5.26,15.15,17.72])box(0,y,.42,32.32,.42,1.23,cream)
  for(let j=-2;j<=2;j++){
    const [x,z]=at(j*5.5,.75)
    arch(b,x,6.01,z,4.38,8.83,a,0x2d3f43,cream)
    const [u,v]=at(j*5.5,.82)
    b.panel(u,.06,v,4.28,4.87,a,0x754c2f,M.shop,[.25,0,.5,1])
  }
  const [x,z]=at(0,1.13)
  b.sign(x,15.6,z,22.25,1.82,a,'C E N T R A L S T A T I O N','#d2b686','#3d3630','bold',54)
  b.post(-422,.05,46,5.2,.126,metal)
  timepiece(b,-421.92,4.35,46,1.85,PI/2)
  b.post(-421.4,0,58,2.11,1.59,0x8c8271,8,1.24)
  b.post(-421.4,2.11,58,2.63,.65,green,8,.45)
  b.post(-421.4,4.74,58,.69,.31,green,8,.32)
  for(const s of [-1,1])b.link([-421.4,4.39,58+s*.47],[-421.26,3.11,58+s*.65],.125,green,5)
  b.post(-421.4,5.27,58,.12,.485,green)
  nav.box(-421.4,58,2.96,2.96)
}
function eastern(b,nav){
  // NK on Hamngatan. The drum with the roof clock reads down the avenue.
  const x=212.25,z=70.99,a=-.359
  const at=(u,v)=>from(x,z,a,u,v)
  const box=(u,y,v,w,h,d,c)=>{const [p,q]=at(u,v);b.box(p,y,q,w,h,d,c,a,M.granite)}
  const sandstone=0xc6b49b
  box(0,13,.21,94.6,26,.36,sandstone)
  for(let i=-7;i<=7;i++){
    const [u,v]=at(i*6.02,.58)
    arch(b,u,4.91,v,4.11,17.43,a,0x34444b,0xe3ceb2)
    b.panel(u,.12,v,4.97,4.35,a,0xf6e8cd,M.shop,[0,0,.5,1])
    for(const y of [9.5,13.63,17.96])box(i*6.02,y,.67,4.24,.57,.23,metal)
  }
  for(const y of [4.45,22.82,25.83])box(0,y,.64,94.92,.47,1.09,0xdac6a9)
  box(0,4.17,1.36,21.34,.25,3.65,black)
  const [u,v]=at(0,1.05)
  b.sign(u,22.99,v,22.85,2.53,a,'NORDISKA KOMPANIET','#ceb99a','#322a21')
  box(0,28.27,0,1.4,6.5,1.15,black)
  const [p,q]=at(0,1.16)
  timepiece(b,p,29,q,6.6,a)
  b.sign(p,30.77,q+.06,3.8,2.81,a,'NK','#242724','#f5eede','bold',64)
  // Opera house looking back towards Gustav Adolfs torg.
  const wall=0xe6bf97
  for(let i=-3;i<=3;i++){
    const Z=414.28+i*4.02
    arch(b,77.82,1.19,Z,2.73,5.73,-PI/2,0x414845,cream)
    arch(b,77.84,8.24,Z,3.18,8.56,-PI/2,0x536060,cream)
    const t=Z-2.02
    b.post(77.39,7.58,t,10.76,.48,wall,8,.446)
  }
  for(const y of [7.28,18.44,21.62])b.box(78.13,y,414.25,2.89,.63,31.61,cream)
  ridge(b,106.24,414.25,PI/2,50,45,24,8.36,green)
  b.sign(76.59,18.91,414.3,21.8,2.27,-PI/2,'KUNGLIGA OPERAN','#d1ab85','#524237')
}
export function landmarks(parent,mats,nav){
  const b=new Batch(mats),d=new Batch(mats)
  concert(b,d,nav)
  b.finish(parent,'Konserthuset · Hötorget')
  d.finish(parent,'Hötorget stalls',true,true,158)
  church(b,nav,-270,35,-.561,51,17,20,116,brick,copper)
  b.finish(parent,'Klara kyrka')
  church(b,nav,157,332,-.536,42,16,15,51,0xbd503f,green)
  b.finish(parent,'Sankt Jacobs kyrka')
  church(b,nav,-90,805,-.135,59,22,18,66,0xe2ba77,copper)
  church(b,nav,-439,772,-.246,58,17,18,87,0x994638,coal,'lattice')
  church(b,nav,-90,1008,-.25,32,14,15,96,0xab5544,copper)
  b.finish(parent,'Gamla stan and Riddarholmen')
  townHall(b,nav)
  b.finish(parent,'Stadshuset')
  terminal(b,nav)
  b.finish(parent,'Stockholm Central')
  eastern(b,nav)
  b.finish(parent,'Hamngatan · Norrström')
}
