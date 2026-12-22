import {Batch,from,tau,oval,tint} from './geometry.js'
import {M} from './surfaces.js'

const {sin,cos,PI}=Math
const block=0xe0ded4,shadow=0x9d9a8b,light=0xece9df
// Low recumbent concrete lions. The larger castings measure about a
// metre at the shoulder. Weld the courses to round the edges of the cast.
function lion(b,x,z,a,k,nav){
  const pt=(u,h,v)=>{
    const [X,Z]=from(x,z,a,k*u,k*v)
    return [X,k*h,Z]
  }
  function cast(cx,cz,sections,n=10,c=block,groove=0){
    const g=b.buffer(M.concrete)
    const start=g.p.length/3
    for(const [j,[height,width,depth,shift=0]] of sections.entries()){
      for(let i=0;i<n;i++){
        const theta=i*tau/n,delta=groove*(i%2?.36:-.24)
        const p=pt(cx+width*sin(theta)*(1+delta),height,cz+shift+depth*cos(theta)*(1+delta))
        g.vertex(...p,tint(c,(j===0?.73:1)*(1+delta*.54)),M.concrete,i/n+.08,j/sections.length)
        if(!j)continue
        const base=start+(j-1)*n,u=base+i,v=base+(i+1)%n
        g.idx.push(u,v,v+n,u,v+n,u+n)
      }
    }
    const last=start+(sections.length-1)*n
    for(let i=1;i<n-1;i++)g.idx.push(last,last+i,last+i+1)
  }
  cast(0,0,[[.008,.468,1.08],[.106,.544,1.159],[.291,.537,1.146],[.354,.487,1.116],[.362,.22,.959]],16,shadow)
  cast(0,-.077,[[.19,.47,.962],[.41,.481,1.002],[.69,.448,.93],[.823,.405,.847],[.894,.28,.723],[.928,.103,.656]],12)
  cast(0,.553,[[.35,.355,.331],[.83,.483,.397],[1.179,.483,.38],[1.325,.357,.328],[1.385,.141,.129]],16,block,.211)
  cast(0,.786,[[.646,.122,.11],[.74,.243,.217],[.929,.317,.243],[1.147,.318,.202],[1.283,.228,.143],[1.319,.113,.063]],10,light)
  for(const s of [-1,1]){
    cast(s*.355,-.55,[[.25,.164,.342],[.501,.166,.359],[.733,.124,.289],[.839,.076,.184]],8)
    cast(s*.221,.884,[[.259,.161,.293],[.414,.182,.317],[.52,.144,.233,-.06],[.732,.152,.174,-.218]],8)
    cast(s*.309,.664,[[1.131,.096,.061],[1.317,.107,.075],[1.373,.081,.068],[1.395,.039,.034]],8)
    cast(s*.117,1.014,[[.82,.05,.062],[.88,.113,.115],[.96,.141,.121],[1.02,.087,.086]],8)
    b.link(pt(s*.076,1.132,1.001),pt(s*.228,1.16,.959),.034*k,0xc0bfb4,6)
    b.link(pt(s*.088,1.086,1.014),pt(s*.178,1.101,.996),.017*k,0x64625c,5)
    for(const u of [.173,.266])b.link(pt(s*u,.357,1.184),pt(s*u,.437,1.16),.009*k,shadow,4)
  }
  cast(0,1.097,[[.939,.027,.039],[1.02,.098,.054],[1.061,.088,.054],[1.111,.062,.015,-.069]],8,0xb9b5a7)
  b.link(pt(-.1,.818,1.082),pt(.1,.818,1.082),.014*k,shadow,4)
  nav.box(x,z,1.02*k,2.29*k,a,0,1.37*k)
}
// Suspended luminaires, flags and a paving seam lead up the pedestrian
// street. Leave the continuous walking axis, cycle docks and tram wires clear.
export function shoppingStreet(group,mats,nav){
  const b=new Batch(mats)
  for(const [x,z,a,k] of [
    [-128.1,-48.3,0,.91],[-122.68,-47.7,0,.91],
    [-128.94,-87.96,PI,1],[-123.67,-88.17,PI,1],
    [-129.42,-117.83,0,.81],[-124.99,-117.83,0,.81],
    [-127.27,-15.71,PI,1],[-121.64,-15.71,PI,1],
    [-126,45,0,.84],[-121,45,0,.84],
    [-122,189,PI,.75],[-118,189,PI,.75],
    [-125.12,76.26,0,.93],[-119.86,76.26,0,.93],
    [-123.15,148.72,PI,.818],[-118.53,148.72,PI,.818]
  ])lion(b,x,z,a,k,nav)
  b.finish(group,'Drottninggatan · betonglejon',true,true,90)
  for(const [l,r,z,h] of [
    [-132,-119,-71.2,6.17],[-134,-121,-119,6.63],[-134,-121.4,-142,6.62],
    [-130,-115.67,-6,6.29],[-129,-115.92,53.42,6.93],
    [-129,-116.92,82.3,6.96],[-129,-117.29,114.52,6.96],
    [-127,-114.94,157.5,6.87],[-126,-115.2,179.6,6.85],
    [-125,-114.15,214.2,6.76],[-124,-113.43,242.63,6.72]
  ]){
    const mid=(l+r)/2
    const anchors=[]
    for(const s of [-1,1]){
      for(let d=3.73;d<9.5;d+=.062){
        if(!nav.solid(mid+d*s,z,h+.64,h+.49,.025))continue
        anchors.push(mid+d*s)
        break
      }
    }
    if(anchors.length!==2)continue
    for(const end of anchors){
      b.link([end,h+.58,z],[mid,h,z],.019,0x444543,4)
      b.box(end,h+.593,z,.167,.205,.28,0x2a2a27)
    }
    b.post(mid,h-.228,z,.227,.28,0x1e2022,10,.085)
    b.post(mid,h-.271,z,.04,.22,0xffebce,10,.278)
  }
  // Aggregate pots with a recessed inner rim, small leaf blades and flowers.
  for(const [x,z] of [[-127.61,-61.34],[-127.2,-79.2],[-121.77,-51.8],[-127.57,13.2],[-120.62,36.73],[-124.67,58.4],[-126.78,81.79],[-124.3,111.49],[-118.4,162.28],[-118.07,207.61]]){
    if(!nav.clear(x,z,0,.714))continue
    nav.register([oval(x,z,.614,.614,10)],0,.91)
    b.post(x,0,z,.677,.404,0x676863,10,.621)
    b.post(x,.66,z,.084,.646,0xa19c93,10,.654,true)
    b.post(x,.739,z,.014,.586,0x3f432e,10,.592,true)
    for(let j=0;j<25;j++){
      const a=j*2.39,d=.46*Math.sqrt(j/25),H=.814+.28*absWave(a)*(1-d)
      const u=x+sin(a)*d,v=z+cos(a)*d
      b.face([u-.09,.751,v-.118],[u+.104,.755,v+.119],[u+.16*sin(a),H+.135,v+.21*cos(a)],null,j%3?0x50703d:0x859d49)
      if(j%3)b.post(u,H,v,.082,.036,j%2?0xa6335b:0xf9cb72,5,.089,true)
    }
  }
  b.finish(group,'Street lighting and pots',true,true,92)
}
function absWave(a){return .5+cos(a*.94)*.5}
