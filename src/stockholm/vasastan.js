// The last section north on Sveavägen. Keep the two orange volumes of
// Asplund's library legible from a distance, and the rotunda's clerestory,
// dark entrance, steps and dedication close up.
import {Batch,from,tau,oval} from './geometry.js'
import {M} from './surfaces.js'
import {ridge,church} from './landmarks.js'
import {subway} from './plattan.js'
import {elevation,grass,lantern,cream,granite,sill,coal,iron,copper,gold,brass} from './streetscape.js'
const {cos,sin,PI}=Math
function library(b,d,nav){
  const x=-9.93,z=-1338,a=-.0764,orange=0xe9954c,shade=0xd0793a
  const p=(u,v)=>from(x,z,a,u,v)
  b.box(x,6.21,z,49.05,12.42,48.55,orange,a,M.granite,6.7)
  b.box(x,12.85,z,49.01,.92,48.52,shade,a,M.granite)
  b.box(x,13.43,z,49.62,.24,48.99,iron,a,M.roof)
  b.post(x,13.55,z,10.68,15.01,0xda7e38,52)
  b.post(x,24.21,z,.29,15.18,coal,52)
  b.post(x,24.5,z,.23,15.17,0x535748,52,14.4)
  for(let i=0;i<52;i++){
    const A=i*tau/52,U=x+15*sin(A),V=z+15*cos(A)
    const {panel}=elevation(b,U,V,A)
    panel(0,19.87,.045,1.049,2.945,0x7d4928)
    panel(0,19.98,.058,.918,2.77,0xf5edd6,M.room,[0,0,.24,.498])
    for(const y of [20.85,21.8])panel(0,y,.07,.921,.056,coal)
  }
  for(let j=0;j<4;j++){
    const A=a+j*PI/2,{block,panel,frame}=elevation(d,x,z,A)
    const D=j%2?24.555:24.319
    block(0,.633,D,48.52,1.29,.178,0x837765,M.granite)
    block(0,3.8,D,48.44,.204,.188,0xc3763c)
    for(let i=-6;i<=6;i++){
      if(j===1&&Math.abs(i)<=1)continue
      const u=i*3.149
      frame(u,8.314,D,1.2,2.14,shade,coal,2)
      frame(u,4.837,D,1.2,2.33,shade,coal,2)
      panel(u,1.38,D+.02,1.28,1.648,0xddb675,M.room,[0,0,.227,.5])
    }
    block(0,11.44,D,48.46,.1,.132,shade)
  }
  const {block,sign,panel,pt}=elevation(d,x,z,a+PI/2)
  block(0,7.489,24.733,7.316,7.18,.52,iron)
  block(0,10.966,24.901,8.04,.443,.993,coal)
  for(let i=-2;i<=2;i++)panel(i*1.168,4.2,25.01,1.084,4.69,0x95653b,M.room,[.5,0,.748,.5])
  sign(0,9.12,25.026,6.49,.574,'STADSBIBLIOTEKET','#242827','#f4e3bf','bold',42)
  for(let i=0;i<23;i++){
    const h=(23-i)*.171
    block(0,h/2,25.14+i*.364,12.27,h,.385,granite,M.granite)
  }
  for(const s of [-1,1]){
    d.link(pt(s*4.25,4.862,25),pt(s*4.25,1.154,33.15),.049,coal)
    for(let i=0;i<5;i++){
      const [u,v]=from(x,z,a+PI/2,s*4.25,25.24+i*1.899)
      d.post(u,3.724-i*.869,v,1.025,.044,coal,5)
    }
  }
  nav.box(...p(28.73,0),9.24,12.42,a,0,3.92)
}
function dome(b,x,y,z,r,h,c){
  // Ring radii follow a low copper dome, lantern and finial.
  const profile=[[0,1.01],[.059,1.034],[.158,.973],[.27,.837],[.346,.687],[.426,.484],[.462,.328],[.498,.307],[.516,.35],[.574,.264],[.715,.243],[.747,.287],[.836,.131],[.881,.071]]
  for(let j=1;j<profile.length;j++){
    const [v,s]=profile[j-1],[u,k]=profile[j]
    b.post(x,y+h*v,z,h*(u-v),s*r,j===10?sill:c,16,k*r,false)
  }
  b.post(x,y+.879*h,z,.123*h,.085,gold,6,.053)
  b.box(x,y+.964*h,z,.134,.116,1.259,gold)
  b.box(x,y+.964*h,z,1.259,.116,.134,gold)
}
function baroque(b,d,nav,x,z,a,width,L,wall,top,col,outer,hipped=false){
  const R=width*.48
  for(let j=0;j<2;j++){
    const angle=a+j*PI/2
    const l=L-j*3
    b.box(x,wall/2,z,l,wall,width,col,angle,M.granite,5)
    b.box(x,.83,z,l+.5,1.7,width+.5,granite,angle,M.granite)
    ridge(b,x,z,angle,l+.73,width+.93,wall,5.72,outer)
    nav.box(x,z,l,width,angle,0,wall)
    for(const k of [-1,1]){
      const A=angle+k*PI/2,{block,archway,column}=elevation(d,x,z,A)
      const D=l*.5
      for(const i of [-1,0,1]){
        archway(i*width*.254,i?3.34:.71,D+.11,width*.148,i?wall*.61:wall*.781,iron,sill)
      }
      for(const i of [-3,-1,1,3])column(i*width*.13,1.336,D+.25,.642,wall-1.42,cream)
      const {pt}=elevation(b,x,z,A)
      block(0,wall,D,width+1.6,.59,1.62,cream)
      b.face(pt(-width*.532,wall,D+.43),pt(width*.532,wall,D+.43),pt(0,wall+4.99,D+.43),null,col)
      for(const s of [-1,1]){
        b.link(pt(s*width*.532,wall,D+.72),pt(0,wall+5.23,D+.72),.367,cream)
        const [u,v]=from(x,z,A,s*(width*.5+.71),D+2.12)
        lantern(d,u,v,3.76,nav)
      }
      for(const s of [-1,1])for(let i=0;i<2;i++){
        const [u,v]=from(x,z,A,width*.5+3.1+i*4.47,s*(width/2+.24))
        const f=elevation(d,u,v,A+(s<0?PI:0))
        f.archway(0,3.39,0,2.45,wall-4.383,coal,cream)
      }
    }
  }
  const Y=top*.549
  b.post(x,wall,z,Y-wall,R,col,16)
  for(const dy of [wall+.56,wall+4.6,Y-.43])b.post(x,dy,z,.513,R+.513,sill,16)
  for(let i=0;i<8;i++){
    const A=a+i*PI/4,[u,v]=from(x,z,A,0,R)
    const {archway,clock}=elevation(d,u,v,A)
    if(i%2===0)clock(0,Y-3.092,.143,3.544,'#313b37')
    else archway(0,Y-6.107,.145,2.076,4.864,coal,cream)
  }
  dome(b,x,Y,z,R+.35,top-Y,outer)
  if(hipped)for(const s of [-1,1])for(const k of [-1,1]){
    const [u,v]=from(x,z,a,k*14.343,s*14.379)
    b.box(u,10.66,v,6.827,21.32,6.827,col,a,M.granite)
    dome(b,u,21.32,v,4.387,12.37,outer)
    nav.box(u,v,6.85,6.85,a,0,22)
  }
}
function station(b,d,nav){
  const x=-283.2,z=-1418.23,a=-.393
  const {pt,block,panel,sign}=elevation(b,x,z,a)
  block(0,1.78,0,38.52,3.56,7.44,iron)
  for(let i=-10;i<=10;i++){
    panel(i*1.802,.174,3.77,1.69,3.21,0xc4dde4,M.room,[.25,0,.499,.5])
  }
  for(let i=0;i<19;i++){
    const u=i*2.087-19.83
    const y=k=>4.64+1.078*cos(k*.112)
    b.face(pt(u,y(u),-4.21),pt(u,3.52,4.43),pt(u+2.09,3.52,4.43),pt(u+2.09,y(u+2.09),-4.21),cream,M.granite)
    b.face(pt(u,y(u),-4.21),pt(u+2.09,y(u+2.09),-4.21),pt(u+2.09,3.37,-4.21),pt(u,3.37,-4.21),cream)
  }
  sign(8,2.61,3.872,7,.71,'Odenplan','#174779','#fff')
  subway(d,...pt(12,3.778,3.78),a,1.78)
  nav.box(x,z,38.65,7.83,a,0,4.5)
}
export function vasastan(parent,mats,nav){
  const b=new Batch(mats),d=new Batch(mats)
  function save(name){
    b.finish(parent,name)
    d.finish(parent,name+' · details',true,true,221)
  }
  station(b,d,nav)
  baroque(b,d,nav,-417.9,-1430.1,0,21.16,51,18.43,60,0xf9eedc,0x52847a,true)
  save('Odenplan · Gustaf Vasa kyrka')
  library(b,d,nav)
  save('Stockholms stadsbibliotek')
  grass(b,-.7,-658.8,87,86)
  baroque(b,d,nav,-.54,-658.95,.0152,17.4,50.86,14.287,54,0xfffcf4,0x465b55)
  save('Adolf Fredriks kyrka')
  church(b,nav,285,-670,.852,51,18,19.87,70,0xb85237,0x496b62)
  save('Sankt Johannes kyrka')
  grass(b,-1016,-41,91,96,-.463)
  baroque(b,d,nav,-1016.4,-40.7,-.466,17,46.17,15.14,49,0xf9e3ac,0x526862)
  save('Kungsholms kyrka')
  grass(b,-89,1874.4,94,98,-.207)
  baroque(b,d,nav,-89,1874.4,-.207,20.68,50.155,15.87,58,0xffedae,0x303d3a,true)
  save('Katarina kyrka')
}
