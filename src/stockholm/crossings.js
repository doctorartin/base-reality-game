import {Batch,from,length} from './geometry.js'
import {gold,goldPoint,gradeAt,span} from './streets.js'
import {M} from './surfaces.js'
import {elevation,lantern,iron,granite,sill,coal,brass} from './streetscape.js'
const {cos,sin,PI}=Math
const paint=0xe6e1d0,ochre=0xe6bf6c,edge=0xefd692
// The two carriageways run along the two lines in the street data. The
// shoulders, deck, lanes, girders and handrails follow the same grade.
function slussbron(b,d,nav){
  const a=gold[2],f=elevation(b,...gold),g=elevation(d,...gold)
  const n=40,len=span/n
  const p=(u,v,h=0)=>f.pt(u,gradeAt(u)+h,v)
  for(let j=0;j<n;j++){
    const u=j*len,U=u+len,m=u+len*.5,y=gradeAt(m)
    const deck=(z,Z,h,c,t=-1,scale=4)=>{
      b.face(p(u,Z,h),p(U,Z,h),p(U,z,h),p(u,z,h),c,t,[u/scale,z/scale,U/scale,Z/scale])
    }
    deck(-22.5,22.5,.036,0xe5ded2,M.granite)
    deck(-13.74,13.74,.06,0xe2dfd8,M.road)
    deck(-1.59,1.59,.082,0xaaa79c,M.stone)
    for(const k of [-1,1]){
      const v=k*22.357
      deck(k*14.14,k*17.73,.049,0xb96e59,M.road)
      for(const z of [1.71,13.52,17.74,...(j%2?[5.77,9.575,15.954]:[])])deck(k*z,k*(z+.146),.091,paint)
      // Tapered amber edge and continuous brushed top rail.
      b.face(f.pt(u,-1.621,v),f.pt(U,-1.621,v),p(U,v,.044),p(u,v,.044),ochre,M.concrete,[0,0,len/3,.78],.63)
      b.face(p(u,v,-.438),p(U,v,-.438),p(U,k*22.51,.167),p(u,k*22.51,.167),ochre)
      b.face(p(u,k*22.51,.167),p(U,k*22.51,.167),p(U,k*22.096,.167),p(u,k*22.096,.167),edge)
      b.link(p(u,v,1.274),p(U,v,1.274),.063,coal)
      for(let q=1;q<=4;q++)d.link(p(u,v,q*.232+.13),p(U,v,q*.232+.13),.017,iron,3)
      for(const x of [u,m])g.block(x,gradeAt(x)+.73,v,.081,1.144,.093,iron)
      nav.box(...f.at(m,v),len+.013,.256,a,-.12,y+1.273)
      if(j%6===1){
        const [x,z]=goldPoint(m,13.92*k)
        b.post(x,y,z,8.52,.118,0x676863,9,.087)
        g.block(m,y+7.976,12.814*k,.146,.119,2.38,coal)
        g.block(m,y+7.94,11.67*k,.51,.189,1.422,iron)
        g.block(m,y+7.826,11.67*k,.405,.056,1.21,0xeae3d1)
        g.block(m,y+1.07,13.92*k,.292,2.16,.291,0x64645b)
        nav.box(x,z,.292,.292,a,0,y+8.52)
      }
    }
  }
  for(const [u,k,label] of [[4,-1,'Slussbron'],[136,1,'Slussbron']]){
    const v=k*21.84,y=gradeAt(u)
    g.block(u,1.29+y,v,.119,2.58,.119,iron)
    for(const s of [-1,1]){
      const t=elevation(d,...goldPoint(u,v),a+s*PI/2)
      t.block(0,2.375+y,0,2.17,.476,.066,iron)
      t.sign(0,2.18+y,.041,2.095,.395,label,'#274f71','#ffffff')
    }
    nav.box(...goldPoint(u,v),.142,.142,a,0,2.59)
  }
  // Mooring dolphins, gates, wheelstops and walkways on the western side
  // of the four lock channels at Vattentorget.
  for(const [A,B] of [[[-214,1327.75],[-191.5,1309.75]],[[-189.5,1299.25],[-180,1292]],[[-169.75,1292],[-145.75,1272.5]]]){
    const L=length(A,B),t=-Math.atan2(B[1]-A[1],B[0]-A[0])
    const q=elevation(d,...A,t)
    for(const u of [-.61,L+.61]){
      const [x,z]=q.at(u)
      b.post(x,-1.7,z,3.713,.644,0x3d4a47,12,.57)
      b.post(x,2.013,z,.25,.59,0xffe992,12)
      nav.box(x,z,1.15,1.18,t,0,2.26)
    }
    q.block(L*.5,-.51,0,L,1.752,.945,0x656e6f,M.concrete)
    q.block(L*.5,.402,0,L,.14,1.036,ochre)
    for(let i=1;i<L;i+=1.46)q.block(i,-.451,-.47,.26,1.526,.22,iron)
  }
  for(const [A,B] of [[[-232.3,1312.3],[-162.1,1256]],[[-179.5,1371.9],[-213.5,1329.6]],
    [[-157.8,1354.5],[-193,1310.2]],[[-135.8,1336.3],[-171.3,1292.2]]]){
    ironwork(b,d,nav,A,B,true,false)
  }
}
// Bridges over Strömmen. Keep every traffic lane and pedestrian entrance
// open, adding thin rail proxies only along the quayside edge.
function ironwork(b,d,nav,A,B,thin=false,lamps=true){
  const t=-Math.atan2(B[1]-A[1],B[0]-A[0]),L=length(A,B)
  const at=u=>from(...A,t,u,0)
  const n=Math.ceil(L/2.426)
  b.rail(A,B,.218,.32,.412,thin?0xadada5:0xb8a792,M.granite)
  b.rail(A,B,1.118,.113,.163,iron)
  d.rail(A,B,.462,.056,.084,iron)
  if(thin)d.rail(A,B,.752,.041,.046,iron)
  nav.box(...at(L*.5),L,.41,t,0,1.18)
  for(let j=0;j<=n;j++){
    const [x,z]=at(L*j/n)
    if(lamps&&(j===0||j===n||j%9===0&&j<n-3)){
      const f=elevation(b,x,z,t)
      f.block(0,.616,0,.865,1.23,.86,granite,M.granite)
      f.block(0,1.283,0,.962,.155,.96,sill)
      lantern(d,x,z,5.51)
      nav.box(x,z,.841,.84,t,0,5.7)
    }else{
      d.box(x,.716,z,.106,.855,.127,iron,t)
      d.post(x,1.177,z,.092,.063,brass,5)
    }
    if(j===0||thin)continue
    for(const k of [1,-1]){
      const [u,v]=at(L*(j-1)/n)
      d.link([u,.762+k*.316,v],[x,.762-k*.316,z],.024,iron,3)
    }
  }
}
export function crossings(parent,mats,nav){
  const b=new Batch(mats),d=new Batch(mats)
  slussbron(b,d,nav)
  b.finish(parent,'Slussbron · Vattentorget')
  d.finish(parent,'Golden bridge · detail',true,true,188)
  const waterways=[
    [[18.25,452],[23,507]],[[38.25,450.5],[43.25,505.5]],
    [[33.5,619.75],[35,639]],[[53.25,618.25],[55,637.25]],
    [[-122.5,458.5],[-121,510.5]],[[-107,457.75],[-105.5,510]],
    [[-333,398.5],[-285.75,592.25]],[[-312.75,398.5],[-267.75,587.75]]]
  for(const [i,[a,c]] of waterways.entries()){
    ironwork(b,d,nav,a,c)
    if(i===5||i===7){
      b.finish(parent,i===5?'Norrbro and Riksbron':'Vasabron')
      d.finish(parent,'Cast iron and gaslights',true,true,182)
    }
  }
}
