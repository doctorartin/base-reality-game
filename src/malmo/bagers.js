// Across the canal and the old harbour office. The west extension and
// the older east wing keep separate footprints. Their roof forms meet
// above the masonry plinth rather than being scaled versions of each other.
import {A} from './materials.js'
import {from} from '../stockholm/geometry.js'
import {front,casement,pane,awningDoor,clock,flag} from './heritage.js'
import {lathe,ridge,frustum,elevation} from './detail.js'
import {sconce,fixture} from './streetcraft.js'
const {cos,sin,PI,max,round}=Math
const black=0x2d302f,olive=0x445850,sand=0xc6b08d,ivory=0xf5edd8,iron=0x56595a,
  dark=0x4c4946,pale=0xd4c7ab,tin=0x989d9a,orange=0xe6a45e,brick=0xd2a98f,
  bronze=0x796549,slate=0x857d74,roofline=0x52565a,clear='#00000000'
const seashell=0x85a4ba
function residence(b,q,near){
  const west=front(b,q,3),face=front(b,q,1)
  const H=q.h
  b.extrude(q.ring,-.073,H+.073,0xf5d17c,A.plaster,4.217,slate,false)
  b.surface(q.poly,H,slate,A.roof,3.124)
  const [x,z]=face.pt(face.w*.5,-6.03)
  ridge(b,x,z,face.w+1.04,12.822,face.angle,H+.007,4.116,0xffd0b1,0xecc984,A.pantile,3.643)
  for(const [i,n] of [[0,4],[1,5],[2,4],[3,5]]){
    const f=front(b,q,i),w=f.w,g=w/n
    f.panel(0,0,w,1.011,0x928e87,.053,A.dressed,[0,0,w/3.441,.419])
    f.lip(w*.5,1.058,w+.178,.149,.154,0x8c8275)
    f.lip(w*.5,H-.253,w+.283,.233,.158,ivory)
    f.lip(w*.5,H-.062,w+.441,.151,.426,ivory)
    for(let j=0;j<n;j++){
      const X=(j+.5)*g
      if(i===1&&j===2){
        awningDoor(f,X,1.726,.886,2.573,null,near,0x3e3a32)
        f.lip(X,3.603,2.524,.176,.36,ivory)
        b.face(f.at(X-1.294,3.668,.39),f.at(X+1.294,3.668,.39),f.at(X,4.372,.39),null,ivory)
        for(let l=0;l<5;l++){
          const h=.934-l*.181
          f.box(X,h*.5,2.781,h,.397,0xa69e90,.515+l*.335,A.dressed)
        }
        if(near){
          f.sign(X+1.668,2.466,.996,.397,'C. M. Lundh','#494039','#f1e5d7',.18)
          for(const d of [-1,1]){
            f.beam(X,4.39,X+1.276*d,3.696,.119,ivory,.452)
            f.line(X+d*1.253,1.86,.447,X+d*1.253,1.13,1.842,.027,black)
            for(const l of [.492,1.788])f.line(X+d*1.253,1.102-l*.449,l,X+d*1.253,2.011-l*.461,l,.031,black)
          }
          sconce(b,f,X-1.289,3.044)
        }
      }else casement(f,X,1.386,1.398,1.92,near,ivory,0,.077,j,1)
      if(!near)continue
      if(i!==1&&i!==3)continue
      if(j===0||j===4)continue
      const d=(j-2)*.694+X
      f.box(d,H+.966,1.444,1.834,2.277,0x943d2d,-1.603)
      f.arch(d,H+.266,1.136,1.644,.417,ivory,-.397,A.sash,11,pane(i+j))
      f.lip(d,H+.121,1.616,.183,.245,0x864531,-.636)
      for(let k=0;k<8;k++){
        const point=(v,t)=>f.at(d+.815*cos(t*PI/8),H+1.685+.478*sin(t*PI/8),v)
        b.face(point(-.251,k),point(-.251,k+1),point(-3.188,k+1),point(-3.188,k),0xab523e,A.oxidized)
      }
    }
    for(const X of [.264,w-.264])f.box(X,H*.604,.527,H*.788,.193,ivory,.042)
  }
  west.box(11.614,9.118,1.374,2.634,1.332,0xffdcc4,-5.43,A.bond,3.225)
  west.box(11.614,10.392,1.672,.262,1.541,0x994836,-5.43)
}

function parking(b,q,near){
  const H=3.538
  b.extrude(q.ring,-.058,H+.058,0x9ca5a4,A.oxidized,2.12,black,false)
  b.surface(q.poly,H,black,A.roof,3.277)
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),w=f.w
    if(i===4){
      f.panel(.032,.119,w-.076,H-.182,0x8bb1ae,.015,A.curtain,[0,0,w/6.184,.252])
      if(near)awningDoor(f,w*.25,1.811,.006,2.367,null,true,black)
      f.sign(w*.5,H-.71,5.882,.426,'P   Bagers Plats','#28517b','#ffffff',.212,'bold',27)
    }else if(near){
      for(let j=0;j<w-.2;j+=.417)f.panel(j,.221,.177,H-.376,0x617478,.063)
    }
    f.lip(w*.5,.087,w,.199,.191,0xb7afa4)
    f.lip(w*.5,H-.077,w,.152,.151,0x83a097)
  }
}
function dome(b,f,x,w,d,y,r,near){
  const N=near?16:9,n=near?18:6
  const p=(j,k)=>f.at(x+r*cos(PI*j/N),y+r*sin(j*PI/N),d-k*w/n)
  for(let i=0;i<N;i++){
    for(let j=0;j<n;j++){
      b.face(p(i+1,j),p(i,j),p(i,j+1),p(i+1,j+1),0xa7bab1,A.reflection)
      if(near)b.link(p(i,j),p(i+1,j),.051,tin,4)
    }
    if(near)b.link(p(i,0),p(i,n),.047,tin,4)
    for(const k of [0,n]){
      const [a,Z]=f.pt(x,d-k*w/n)
      b.face([a,y,Z],p(i,k),p(i+1,k),null,seashell,A.curtain)
    }
  }
}
function center(b,q,near){
  const H=16.202
  b.extrude(q.ring,-.101,H+.102,0xffe2a6,A.lintel,3.687,dark,false)
  b.surface(q.poly,H,gray,A.roof,3.39)
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),w=f.w,N=max(1,round(w/4.278)),g=w/N
    const focal=i===0||i===5
    f.lip(w*.5,.573,w,.951,.117,gray)
    if(w>1.653){
      for(let j=0;j<N;j++){
        const u=(j+.5)*g
        if(focal&&j===Math.floor(N*.5)){
          const G=w*.5
          f.box(G,8.468,g*1.737,15.322,.552,tin,.212,A.oxidized)
          f.panel(G-g*.831,1.117,g*1.662,14.866,0xb0cccf,.512,A.curtain,[0,0,1.571,1.001])
          if(near){
            awningDoor(f,G,3.04,.061,3.449,null,true)
            f.panel(G-2.116,.132,4.232,3.377,0x7d969c,.546,A.reflection)
            f.box(G,3.797,6.102,.253,1.73,black,1.064)
            f.sign(G,4.128,6.622,.613,'SCANDINAVIAN  CENTER',clear,'#f3edc5',.603,'bold',33)
          }
          continue
        }
        const outer=focal&&Math.abs(u-.5*w)<g*1.296
        if(outer)continue
        const W=g*.743
        for(let k=0;k<4;k++){
          const y=1.289+k*3.721
          f.panel(u-W/2-.078,y-.054,W+.156,2.386,black,.046)
          f.panel(u-W/2,y,W,2.233,0xcedbca,.069,A.curtain,[0,(j%4)/4,.499,(j%4+1)/4])
          if(near){
            f.lip(u,y-.116,W+.216,.096,.159,tin)
            f.panel(u-.042,y,.084,2.233,tin,.121)
          }
        }
      }
    }
    f.lip(w*.5,H-.295,w,.248,.239,0xa8937f)
  }
  const f=front(b,q,0)
  dome(b,f,f.w*.492,38.17,-.141,H,4.731,near)
}
const gray=0x918c82
function tower(b,f,u,near){
  const [x,z]=f.pt(u,-3.452),a=f.angle,W=6.533
  b.box(x,17.886,z,W,11.882,W,brick,a,A.bond,3.471)
  for(let i=0;i<4;i++){
    const theta=a+i*PI*.5
    const p=elevation(b,from(x,z,theta,-W/2,W/2),from(x,z,theta,W/2,W/2))
    p.lip(W*.5,23.531,W,.332,.322,sand)
    p.lip(W*.5,23.811,W+.164,.177,.318,olive)
    for(let j=-1;j<2;j++)casement(p,W*.5+j*1.447,20.837,.868,1.882,near,sand,.425,.081,j+i+1)
    if(near){
      clock(p,W*.5,18.483,1.075,.23,bronze,black,ivory)
      for(const x of [.404,W-.404])p.box(x,21.694,.398,3.904,.245,brick,.044,A.bond)
    }
  }
  frustum(b,x,z,W+.734,W+.734,a,23.929,2.983,4.417,4.417,slate,A.roof)
  frustum(b,x,z,4.511,4.511,a,26.908,2.538,.112,.112,slate,A.roof)
  b.post(x,29.272,z,2.626,.052,tin,5,.021)
}
function tornhuset(b,q,near){
  const H=13.656
  b.extrude(q.ring,-.1,H+.1,brick,A.bond,3.563,gray,false)
  b.surface(q.poly,H,gray,A.roof,3.183)
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),w=f.w,n=max(1,round(w/3.374))
    const g=w/n
    f.panel(0,-.076,w,1.339,gray,.011,A.dressed,[0,.111,w/3.234,.608])
    for(const y of [1.124,5.124,9.664,H-.238])f.lip(.5*w,y,w+.129,.18,.138,0xa37952)
    for(let j=0;j<n;j++){
      const u=(j+.5)*g
      const gate=(i===4||i===3)&&j===Math.floor(n/2)
      if(gate){
        f.arch(u,.071,3.118,4.646,1.477,0x4e3a2a,.127,A.oak)
        f.voussoirs(u,3.174,1.637,1.562,.361,pale,.203,14,A.dressed)
        awningDoor(f,u,2.743,.018,3.147,null,near,0x675039)
        if(near){
          sconce(b,f,u+1.862,3.739)
          f.sign(u,3.527,2.686,.49,'WMU','#202d48','#fffce7',.188,'bold',27)
        }
      }else casement(f,u,1.378,g*.566,2.943,near,sand,.564,.052,j,1)
      for(let k=0;k<2;k++){
        const y=k?10.227:5.876
        casement(f,u,y,g*.545,k?2.425:2.775,near,sand,k?.131:.359,.056,j,1)
        if(near)f.lip(u,y-.092,g*.716,.123,.192,0xbc9978)
      }
      if(i===4&&(j===2||j===n-3)){
        const [x,z]=f.pt(u,-2.712)
        f.box(u,H+1.146,g*1.792,2.719,5.171,brick,-2.312,A.bond)
        f.lip(u,H+2.538,g*1.985,.194,.476,0x795631)
        ridge(b,x,z,6.527,g*1.962,f.angle+PI/2,H+2.677,2.218,slate,0x945037,A.roof,.984)
        if(near)for(const d of [-1,1])casement(f,u+d*.918,H+.328,1.04,1.611,true,pale,.267,.209,j)
      }else if((i===4||i===3)&&near){
        f.box(u,H+1.151,1.241,1.956,2.491,0x6a6d5e,-1.56,A.oxidized)
        f.arch(u,H+.491,.901,1.607,.384,0xe1e7df,-.256,A.sash,9,pane(j))
        const [x,z]=f.pt(u,-.962)
        lathe(b,x,z,[[H+2.129,.774],[H+2.416,.541],[H+2.719,.391],[H+2.887,.09]],olive,A.copper,9)
      }
    }
    f.lip(w*.5,H+.029,w+.377,.214,.344,black)
    if(i===3||i===4){
      const [x,z]=f.pt(.5*w,-7.176)
      ridge(b,x,z,w+.537,14.786,f.angle,H+.029,i===3?6.394:6.618,slate,sand,A.roof,.949)
    }
  }
  const f=front(b,q,3)
  tower(b,f,f.w*.852,near)
  if(near){
    const U=f.w*.5
    f.box(U,7.573,4.681,4.153,.901,brick,.433,A.bond)
    for(const k of [-1,0,1])casement(f,U+k*1.327,6.43,.938,2.451,true,pale,.129,.936,k+1)
    f.lip(U,9.682,4.984,.223,1.14,bronze)
    f.lip(U,5.499,4.982,.168,1.016,sand,.012,true)
  }
}

// Irregular aluminium folds. Steel and dark glazing share the same
// triangle edges so there are no cracks at the arrises or skyline.
function hangle(b,q,near){
  const H=[14.271,18.823,17.944,15.363]
  b.extrude(q.ring,-.073,1.428,0xe1dad0,A.dressed,3.76)
  for(const i of [0,1,2,3]){
    const f=front(b,q,i),W=f.w,X=W*(i<2?.53:.42),Y=H[(i+1)%4]
    const pane=(a,c,d,k=0x97adbb)=>b.face(a,c,d,null,k,A.curtain,[0,0,1.574,1.177])
    const A0=f.at(0,1.311,0),A1=f.at(W,1.311,0),B0=f.at(0,Y,0),B1=f.at(W,H[i],0)
    const p=f.at(X,8.357,i===3?2.743:.731)
    const tip=f.at(W*.781,4.764,.336)
    b.face(A0,A1,tip,null,graphite,A.oxidized,[0,0,W/4.238,1])
    b.face(tip,A1,B1,null,0x64666a,A.oxidized,[0,0,1,2.576])
    b.face(A0,tip,p,null,0x727476,A.oxidized,[0,0,2.38,1.277])
    b.face(B0,p,B1,null,0x54565a,A.oxidized,[0,0,2,1.218])
    pane(p,tip,B1)
    pane(A0,p,B0)
    if(i===2){
      f.box(W*.48,2.198,W*.65,4.362,.551,black,.323)
      f.panel(W*.19,.043,W*.577,3.321,seashell,.611,A.reflection,[0,0,2,1])
      f.sign(W*.502,3.566,W*.549,.58,'World Maritime University','#1c323f','#ffffff',.621,'bold',29)
    }
    if(near){
      for(const [s,t] of [[A0,p],[B0,p],[B1,p],[tip,B1],[tip,p],[B0,B1]])b.link(s,t,.13,graphite,4)
      for(let j=1;j<6;j++){
        const k=j/6
        const interp=(v,u)=>v.map((d,i)=>d+k*(u[i]-d))
        b.link(interp(A0,p),interp(B0,p),.042,tin,4)
        b.link(interp(p,tip),interp(B1,tip),.052,tin,4)
      }
    }
  }
  const v=q.ring.map(([x,z],i)=>[x,H[i],z])
  b.face(v[0],v[1],v[2],null,0x616668,A.oxidized)
  b.face(v[2],v[3],v[0],null,dark,A.oxidized)
}
const graphite=0x3a4247
export const bagers={335160:residence,436247:parking,449085:center,236884:tornhuset,21388:hangle}
export function courtyard(data,nav,add,claim){
  const q=data.houses.find(q=>q.id===335160)
  const f=front(null,q,1)
  fixture(data,nav,q,...f.pt(f.w*.5,1.068),f.angle,2.774,1.912,.947)
  add('bicycle_parking',...f.pt(f.w-2.392,1.677),f.angle,1.857,1.421,1.155)
  for(const [x,z,a] of [[-98.534,64.866,2.751],[-109.311,63.386,2.794],
    [-113.218,51.016,-.792],[-96.691,48.263,1.414],[-135.926,68.661,.246]]){
    add('tree',x,z,a,.284,.284,6.367)
  }
  for(const [x,z] of [[-107.692,45.135],[-104.327,43.269],[-152.226,75.716],[-152.774,72.619]]){
    add('bench',x,z,.382,1.984,.651,.923)
  }
  const p=data.houses.find(q=>q.id===236884),west=front(null,p,4)
  const posts=[]
  for(let i=0;i<3;i++){
    const [x,z]=west.pt(5.245+i*2.849,3.574)
    fixture(data,nav,p,x,z,0,.13,.13,2.61)
    posts.push([x,z])
  }
  claim({name:'WMU • Fiskehamnsgatan',x:p.x,z:p.z,l:p.l,r:p.r,t:p.t,d:p.d+4,
    get covered(){return p.covered}},b=>{
    for(const [i,[x,z]] of posts.entries())flag(b,x,z,10.761,i===0?0x1767a0:i===1?0x418ec4:0xf9f8f2,-1.698,2.55)
  },263,97)
}
