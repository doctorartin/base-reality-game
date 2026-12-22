// From Hamngatan to Nybroviken and north to Stureplan and Humlegården.
// These trim passes sit on the same address-level volumes as the atlas.
import {Batch,from,tau,oval} from './geometry.js'
import {M,random} from './surfaces.js'
import {mist} from './plattan.js'
import {ridge} from './landmarks.js'
import {elevation,flag,cafe,lantern,cream,granite,sill,coal,iron,copper,gold,brass} from './streetscape.js'
const {cos,sin,abs,PI}=Math
function mushroom(b,d,nav){
  const x=558.14,z=-170.19
  b.post(x,-.025,z,.085,6.17,0xab9f90,42)
  for(const [y,h,r,R,c,n] of [[.06,.21,.92,.78,granite,16],[.27,2.77,.714,.772,0x897e6d,22],
    [3.04,.46,.772,1.27,granite,32],[3.5,.345,1.27,5.63,0xe3e3da,44],
    [3.845,.23,5.63,5.63,0x646e6a,44],[4.075,.18,5.616,3.717,0xacb7bb,44],
    [4.255,.24,3.717,.75,0x737d80,44]])b.post(x,y,z,h,r,c,n,R)
  for(let i=0;i<36;i++){
    const a=i*tau/36
    const p=(r,y)=>[x+cos(a)*r,y,z+sin(a)*r]
    d.link(p(1,3.47),p(5.58,3.825),.032,iron,4)
    if(i%3===0)d.link(p(2.94,3.597),p(4.79,3.753),.061,0xffecc4,5)
  }
  nav.box(x,z,1.53,1.53,0,0,4)
  nav.register([oval(x,z,5.64,5.64)],3.49,4.2)
  for(const [m,n] of [[548,-163],[565,-181],[572,-171],[551,-181]]){
    d.post(m,.008,n,4.69,.081,iron,7)
    d.post(m,4.523,n,.23,.47,0xffe6ba,9,.631)
    d.post(m,4.753,n,.26,.671,coal,9,.173)
    nav.box(m,n,.219,.219)
  }
  const {block,frame,archway,sign,pt}=elevation(d,585.2,-162,-1.47)
  // Sturegallerian's street edge.
  block(0,8.7,-1.1,26.8,17.4,2.52,0xe8c599,M.granite)
  for(let i=-3;i<=3;i++){
    if(i===0)archway(0,.1,.325,3.49,7.27,iron,sill)
    else archway(i*3.713,.1,.325,2.692,4.8,iron,sill)
    for(const y of [5.733,9.862,13.835])if(i||y>6)frame(i*3.713,y,.341,1.83,2.739,sill,coal,2)
  }
  for(const y of [5.235,9.416,16.996])block(0,y,.451,27.2,.312,.62,sill)
  sign(0,7.865,.453,10.06,.964,'STUREGALLERIAN','#392d27','#ffebac')
  const [u,,v]=pt(0,0,-.8)
  nav.box(u,v,26.82,2.53,-1.47,0,17.52)
}
function nationalLibrary(b,d,nav){
  const x=617.72,z=-382.28,a=-.817
  const p=elevation(b,x,z,a),q=elevation(d,x,z,a)
  const yellow=0xf5dfaa
  p.block(0,8.35,-1.18,23.3,16.7,4.33,yellow,M.granite)
  p.block(0,16.94,-1.2,24.07,.62,5.19,cream)
  for(const h of [1.73,6.43,14.4])p.block(0,h,1.21,23.78,.59,.65,sill)
  for(let k=-2;k<=2;k++){
    const u=k*4.29
    q.archway(u,1.63,1.18,2.94,4.47)
    q.archway(u,7.49,1.18,2.863,5.178)
    q.column(u+2.139,1.54,1.375,.355,12.88,cream)
  }
  q.column(-10.699,1.54,1.375,.355,12.88,cream)
  p.panel(0,1.61,1.242,2.45,3.41,0x21584b)
  p.sign(0,14.885,1.285,16.77,1.799,'KUNGL. BIBLIOTEKET','#82342b','#ffdb83','bold',47)
  for(let i=0;i<10;i++)q.block(0,(10-i)*.084,1.44+i*.378,20.23,(10-i)*.168,.391,granite,M.granite)
  for(const k of [-1,1]){
    const [u,v]=p.at(k*27,-10.93)
    ridge(b,u,v,a,33,18.86,11.31,4.21,copper)
    const [m,n]=p.at(k*10,5.99)
    lantern(d,m,n)
  }
  nav.box(...p.at(0,2.15),23.62,6.25,a,0,1.797)
  const [u,v]=p.at(0,-11)
  ridge(b,u,v,a,25.58,23.24,15.77,4.16,coal)
  flag(b,u,19.94,v,6.2,.33,3)
}
function theatre(b,d,nav){
  const x=619.83,z=243.79,a=-.9384
  const p=elevation(b,x,z,a),q=elevation(d,x,z,a)
  const pale=0xffefcf,white=0xfff9ee
  p.block(0,11.19,-1.671,36.98,22.38,4.385,pale,M.granite)
  p.block(0,17.7,-10.2,29.52,12.65,17.094,pale,M.granite)
  for(const y of [7.28,18.53,20.88,22.21])p.block(0,y,.83,37.633,.56,1.77,white)
  for(let i=-3;i<=3;i++){
    const u=i*4.526
    q.archway(u,2.32,.624,3.21,4.61,0x273b3b,sill)
    q.archway(u,8.1,.633,3.243,9.356,0x424642,white)
    q.block(u,11.43,.883,3.33,.415,.586,sill)
  }
  for(let i=0;i<8;i++){
    const u=(i-3.5)*4.536
    q.column(u,7.352,1.5,.586,11.19,white,11)
    q.block(u,4.71,.89,1.201,5.1,1.27,sill)
    q.block(u,17.98,1.59,1.58,.398,1.41,gold)
    const [m,n]=p.at(u,2.31)
    d.post(m,18.962,n,1.23,.266,gold,5,.505)
    d.post(m,20.191,n,.47,.288,gold,5,.045)
  }
  for(let i=-1;i<=1;i++)q.block(i*10.88,19.71,1.12,9.99,1.89,.36,0xa28752)
  p.sign(0,21.02,1.793,24.379,1.051,'KUNGLIGA DRAMATISKA TEATERN','#f6e8cd','#73501c','bold',53)
  for(let i=0;i<14;i++)q.block(0,(14-i)*.0828,2.61+i*.404,27.27,(14-i)*.1656,.42,granite,M.granite)
  p.block(0,1.14,1.37,36.875,2.28,2.54,granite,M.granite)
  for(const s of [-1,1]){
    q.block(s*14.19,1.607,3.41,1.11,3.21,6.42,pale,M.granite)
    q.block(s*14.19,3.23,3.41,1.312,.29,6.71,cream)
    const [m,n]=p.at(s*14.19,5.75)
    d.post(m,3.31,n,.86,.54,gold,8,.453)
    d.post(m,4.17,n,.43,.42,brass,8,.74)
    d.post(m,4.6,n,.796,.611,0x7d7054,10,.189)
    const [u,v]=p.at(s*16.71,4.71)
    lantern(d,u,v,3.46)
    const [k,l]=p.at(s*16.57,-1.5)
    b.post(k,22.44,l,2.06,2.1,sill,8,2.01)
    b.post(k,24.5,l,3.09,2.27,copper,8,.193)
    b.post(k,27.59,l,.78,.104,gold,6,.026)
  }
  nav.box(...p.at(0,-.699),37.04,5.9,a,0,22.43)
  nav.box(...p.at(0,4.991),28.79,6.01,a,0,2.37)
  const [u,v]=p.at(0,-14.92)
  for(const [y,h,r,R,c] of [[22.59,1.64,13.65,13.52,coal],[24.23,2.198,13.52,11.155,copper],[26.428,2.61,11.155,5.022,copper],[29.038,.62,5.022,1.13,copper]])
    b.post(u,y,v,h,r,c,28,R)
  flag(b,u,29.618,v,6.8,-1.117,3.59)
}
function karlaplan(b,d,nav,group,mats){
  const jets=[],rnd=random(1564)
  // The mapped round basin is already a water obstacle. Raise the water to
  // its masonry lip, keep the same precise centre and preserve the walks.
  const x=1520.54,z=103.32
  b.post(x,-1.88,z,2.322,19.96,granite,72)
  b.surface([oval(x,z,19.15,19.15,72)],.463,0xa9d2d7,M.water,6)
  nav.register([oval(x,z,19.94,19.94)],-.33,.44)
  for(let j=0;j<20;j++){
    const a=j*tau/20
    const r=sin(a*5)*.51+2.31
    d.post(x+cos(a)*r,.48,z+sin(a)*r,3.154+2.38*sin(a*3)**2,.155,0xc3e3ef,6,.024)
    const pt=(t)=>[x+(2.33+t*8.01)*cos(a),.51+8.32*t*(1-t),z+(2.33+t*8.01)*sin(a)]
    for(let i=0;i<6;i++)d.link(pt(i/6),pt((i+1)/6),.036,0xe3f6ff,3)
    if(j%2===0){
      const X=x+cos(a)*24.13,Z=z+sin(a)*24.13
      lantern(d,X,Z,3.69);nav.box(X,Z,.33,.33)
    }
  }
  for(let i=0;i<620;i++){
    const a=i*tau/20,r=i%3?.18:2.24
    jets.push(x+r*cos(a),z+r*sin(a),i%3?6.25+rnd()*3.26:2.8+rnd()*2.13,rnd(),rnd(),rnd())
  }
  mist(group,mats,jets,'Karlaplan')
  b.post(x,.46,z,7.722,.52,0xe7f7ff,11,.05)
  b.post(x,.456,z,1.98,2.43,0xcddfdf,12,.886)
}
export function ostermalm(parent,mats,nav){
  const b=new Batch(mats),d=new Batch(mats)
  function save(name){
    b.finish(parent,name)
    d.finish(parent,name+' · detail',true,true,183)
  }
  mushroom(b,d,nav);save('Svampen · Stureplan')
  theatre(b,d,nav);save('Dramaten · Nybroplan')
  nationalLibrary(b,d,nav);save('Humlegården · Kungliga biblioteket')
  karlaplan(b,d,nav,parent,mats);save('Karlaplan')
}
