// Public sports ground beside the stadium. Court centres, dimensions
// and rotations follow the four mapped playing surfaces. The dance
// platform and the timber detailing of the service block are estimates.
import {from} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,pane,awningDoor} from './heritage.js'
import {elevation,ellipse} from './detail.js'
import {fixture} from './streetcraft.js'
import {tree} from './lund.js'

const {PI,round,max,cos,sin}=Math
const white=0xe7ebdf,red=0xb5351b,black=0x343936,slate=0x4f5656,
  iron=0x59645f,silver=0x9ca5a3,ash=0xb59168,pine=0xe2c887
const seven=[-140.396,1656.973,.1436]
const long=[-136.19,1710.58,.1318]
const half=[-147.24,1695.62,.1517]
const sand=[-132.552,1738.614,.015]
const wood=[-162.36,1710.87,.133]
const tables=[[-126.217,1692.041],[-122.351,1695.693],[-125.463,1698.963],[-129.56,1695.778]]
const picnicAngle=.733
const p=(at,u,v)=>from(...at,u,v)
const line=(b,at,col=white,d=.077,y=.041)=>(x,z,l,h)=>b.strip(p(at,x,z),p(at,l,h),y,d,col)
function arc(mark,x,z,r,start=0,end=2*PI,n=32){
  let a=start
  for(let i=1;i<=n;i++){
    const c=start+(end-start)*i/n
    mark(x+r*cos(a),z+r*sin(a),x+r*cos(c),z+r*sin(c))
    a=c
  }
}
function rect(mark,x,z,w,d){
  mark(x,z,x+w,z);mark(x+w,z,x+w,z+d)
  mark(x+w,z+d,x,z+d);mark(x,z+d,x,z)
}
function atFace(b,a,u,v,turn,w){
  const [x,z]=p(a,u,v)
  return elevation(b,from(x,z,a[2]+turn,-w/2),from(x,z,a[2]+turn,w/2))
}
function football(b,near){
  const [x,z,a]=seven
  b.flat(x,.018,z,40.076,58.138,a,0x53885f,A.lawn,[0,0,9,13])
  const mark=line(b,seven,white,.101)
  for(let j=0;j<12;j++){
    const [u,v]=p(seven,0,(j-5.5)*4.579)
    b.flat(u,.024,v,36.16,4.578,a,j%2?0x8dbf79:0x84b778,A.lawn,[0,0,8.35,1.197])
  }
  rect(mark,-18,-27,36,54)
  mark(-18,0,18,0)
  arc(mark,0,0,5.732)
  ellipse(b,x,.048,z,.176,.176,a,white,-1,9)
  for(const s of [-1,1]){
    rect(mark,-10.618,s*27,21.236,-7.263*s)
    const f=atFace(b,seven,0,s*27,s>0?PI:0,5.078)
    f.line(0,2.067,0,5.078,2.067,0,.052,white,6)
    for(const u of [0,5.078]){
      f.line(u,.027,0,u,2.066,0,.055,white,6)
      f.line(u,2.078,0,u,.077,-1.469,.041,silver,4)
      f.line(u,.077,0,u,.077,-1.469,.038,silver,4)
    }
    if(near){
      for(let j=1;j<15;j++){
        const d=5.078*j/15
        f.line(d,2.069,0,d,.073,-1.469,.016,white,3)
      }
      for(let j=1;j<=6;j++)f.line(0,2.067-.333*j,-.245*j,5.078,2.067-.333*j,-.245*j,.014,white,3)
    }
  }
}
function hoops(b,near){
  for(const at of [long,half]){
    const [x,z,a]=at,both=at===long
    const l=both?14:4.991,w=both?7.063:6.989
    b.flat(x,.024,z,both?29.71:10.899,both?14.685:14.471,a,both?0x787777:0x4e5053,A.road,[0,0,l*.5,w*.5])
    const mark=line(b,at,white,.081)
    rect(mark,-l,-w,l*2,w*2)
    if(both){
      mark(0,-w,0,w)
      arc(mark,0,0,1.771)
    }
    for(const s of both?[-1,1]:[-1]){
      const U=s*l
      const u=U-s*5.648
      const [x0,z0]=p(at,(U+u)*.5,0)
      b.flat(x0,.029,z0,5.642,4.86,a,both?0x737f86:0x985e43,A.road,[0,0,1.31,1.12])
      rect(mark,U,-2.445,u-U,4.89)
      arc(mark,u,0,1.79,-.5*PI,.5*PI*s+(s>0?0:-PI),17)
      const theta=s<0?0:PI
      arc(mark,U-s*1.714,0,6.389,theta-PI*.5,theta+PI*.5,25)
      for(const k of [-1,1])mark(U,k*6.389,U-s*1.714,k*6.389)
      const f=atFace(b,at,U+.332*s,0,-s*PI/2,2)
      f.box(1,1.787,.168,3.588,.222,iron)
      f.box(1,3.46,.136,.126,1.421,iron,.709)
      f.box(1,3.458,1.846,1.088,.115,white,1.421)
      f.panel(.687,3.079,.626,.472,red,1.486)
      f.panel(.741,3.119,.518,.392,white,1.506)
      f.line(1,2.16,.093,1,3.406,1.274,.048,slate,5)
      const point=(k,y,r)=>f.at(1+r*cos(k*PI/6),y,1.762+r*sin(k*PI/6))
      for(let j=0;j<12;j++){
        b.link(point(j,3.055,.231),point(j+1,3.055,.231),.023,red,4)
        if(near)b.link(point(j,3.034,.23),point(j+.25,2.711,.134),.011,white,3)
      }
    }
  }
}
function volleyball(b,near){
  const [x,z,a]=sand
  b.flat(x,.023,z,22.026,12.227,a,0xe8cda2,A.gravel,[0,0,5.79,3.04])
  rect(line(b,sand,0x26527d,.079),-8,-4,16,8)
  const f=atFace(b,sand,0,0,PI/2,9.731)
  for(const u of [0,f.w]){
    f.box(u,1.251,.182,2.481,.181,0xe6a638)
    f.box(u,2.646,.091,.341,.096,silver)
  }
  for(const y of [1.579,2.447])f.panel(0,y,f.w,.094,0xe3b533)
  if(near){
    for(let i=1;i<6;i++)f.panel(0,1.627+i*.135,f.w,.017,black)
    for(let i=0;i<60;i++)f.panel(i*f.w/60,1.642,.017,.823,black)
  }
}
export function service(b,q,near){
  b.extrude(q.ring,-.034,q.h+.014,pine,A.cast,3.43,slate)
  for(const i of q.ring.keys()){
    const f=front(b,q,i),w=f.w,n=max(1,round(w/3.184))
    f.panel(0,.019,w,.661,0x696b64,.023,A.concrete)
    f.lip(w*.5,q.h-.135,w,.288,.311,slate,.012,true)
    if(w<2.8)continue
    for(let k=0;k<n;k++){
      const u=w*(k+.5)/n
      if(k===1&&i%3===0)awningDoor(f,u,1.875,.071,2.374,null,near,0x334c3e)
      else{
        const y=w<10?1.961:1.482
        f.panel(u-.984,y,1.968,3.574-y,0xece9d9,.069,A.frame,pane(k,i))
        if(near){
          f.lip(u,y,2.11,.102,.164,0x495348,.036)
          f.panel(u-.043,y,.086,3.565-y,slate,.116)
        }
      }
    }
  }
  const f=front(b,q,20)
  f.box(f.w*.49,4.521,f.w*.821,.418,7.63,slate,-7.115,A.roof)
}

// Carry the tree line behind Carl Gustafs väg. It is the view into
// Pildammsparken, beyond the fixed edge, with no collision or entry.
function trees(b){
  let j=0
  for(let i=0;i<31;i++){
    const x=-381.9+i*9.39,z=1779.817+(x+193.4)*.97
    for(let k=0;k<4;k++){
      const u=x-6.953*k+sin(i+5*k)*3.215
      const v=z+6.721*k+cos(i*.321+7*k)*4.153
      tree(b,{x:u,z:v,h:11.42+(j*13%9),i:j++,woodland:true,garden:true},false)
    }
  }
  for(let i=0;i<14;i++){
    const x=-137.26+i*7.351,z=1871.246+(x+137.26)*.63
    tree(b,{x,z,h:9.33+(j*13%6),i:j++,woodland:true,garden:true},false)
  }
}
function picnic(b,near){
  for(const [x,z] of tables){
    const a=picnicAngle
    b.box(x,.794,z,1.854,.089,.852,ash,a,A.oak,1.514,true)
    for(const k of [-1,1]){
      const [u,v]=from(x,z,a,k*.657)
      b.box(u,.417,v,.1,.701,.612,iron,a)
    }
    if(!near)continue
    for(let j=1;j<5;j++){
      const [u,v]=from(x,z,a,0,(j-2.5)*.167)
      b.box(u,.837,v,1.826,.014,.017,slate,a)
    }
  }
  // Low flush platform. The timber surface remains a traversable part
  // of the plaza, with contrasting board joints and seats along one edge.
  const [x,z,a]=wood
  b.box(x,.014,z,9.671,.118,9.848,0x806344,a,A.oak,1.927)
  if(near){
    for(let j=0;j<52;j++){
      const [u,v]=p(wood,(j-25.5)*.185,0)
      b.flat(u,.079,v,.182,9.828,a,[0xb88e65,0xaf8460,0xbe9776][j%3],A.oak,[0,0,.074,2.184])
    }
  }
}

export function youthGrounds(data,nav,claim,add){
  const fence=[]
  const block=(...a)=>fixture(data,nav,null,...a)
  function guard(at,u,v,l,d,h){
    const f=elevation(null,p(at,u,v),p(at,l,d))
    fence.push([f.pt(0),f.pt(f.w),h])
    nav.block(...f.pt(f.w/2),f.w,.13,f.angle,h)
  }
  for(const s of [-1,1]){
    guard(seven,-20.061,s*29.066,20.061,s*29.066,4.173)
    for(const k of [-1,1])guard(seven,s*20.061,k*29.041,s*20.061,k*1.801,3.126)
    // The goals are open from the pitch. Restrict only the frames.
    block(...p(seven,0,s*28.415),seven[2],5.146,.146,2.093)
    for(const k of [-1,1])block(...p(seven,k*2.539,s*27.722),seven[2],.109,1.511,2.093)
    guard(long,s*15.026,-7.41,s*15.026,7.41,3.083)
    guard(long,s*15.026,7.41,s*11.638,7.41,3.083)
    guard(long,s*15.026,-7.41,s*11.638,-7.41,3.083)
    block(...p(long,s*14.332,0),long[2],.219,.204,3.744)
    block(...p(sand,0,s*4.866),sand[2],.186,.186,2.842)
  }
  block(...p(half,-5.323,0),half[2],.211,.219,3.748)
  guard(half,-5.547,-7.34,-5.547,7.34,3.083)
  guard(half,-5.547,7.34,-1.544,7.34,3.083)
  // Although the mesh is only chest-to-head height, it catches the
  // upper body. Keep the two exits beyond the posts unobstructed.
  nav.block(...p(sand,0,0),9.759,.037,sand[2]+PI/2,2.539)
  for(const [x,z] of tables){
    block(x,z,picnicAngle,1.869,.855,.846)
    for(const s of [-1,1]){
      // Sit on either side to watch the game. The approach is
      // from the outside so the player never stands in the table.
      add('bench',...from(x,z,picnicAngle,0,s*.967),s>0?picnicAngle:picnicAngle+PI,
        1.923,.441,.509,{picnic:true})
    }
  }
  for(const [x,z,a] of [[-169.41,1708.423,1.71],[-168.77,1713.811,1.71],
    [-144.33,1725.92,0],[-132.836,1725.445,PI],[-114.32,1704.168,-1.388],
    [-114.29,1710.124,-1.39],[-143.773,1751.41,PI],[-135.252,1751.187,PI]]){
    add('bench',x,z,a,1.91,.533,.95)
    add('waste_basket',...from(x,z,a,-1.871,-.08),a,.53,.526,.895)
  }
  for(const [x,z] of [[-116.42,1625.64],[-104.76,1684.447],[-105.326,1745.23],
    [-162.709,1691.556],[-168.271,1645.283],[-169.244,1681.776],
    [-119.108,1656.42],[-174.828,1701.628],[-153.173,1725.31],[-118.226,1721.466]]){
    add('lamp',x,z,0,.231,.231,6.11)
  }
  for(let j=0;j<13;j++){
    const x=-105.883+sin(j*3.1)*.84,z=1616.332+j*12.138
    add('tree',x,z,0,.381,.381,7.78+j%4,{garden:true,variety:1})
    if(j<5)add('bicycle_parking',x+2.704,z+4.315,.17,1.68,1.819,1.355)
  }
  for(let i=0;i<10;i++){
    const x=-232.941+i*11.743,z=1679.215+i*11.173
    add('tree',x,z,0,.846,.846,10.64+i%5,{garden:true})
    if(i>2)add('tree',x+10.31,z-8.38,0,.614,.614,9.4+i%4,{garden:true,variety:1})
  }
  for(const [x,z] of [[-171.126,1665.826],[-174.331,1679.35],[-183.492,1671.302],
    [-115.395,1672.85],[-117.728,1754.163],[-172.89,1694.721],[-121.279,1763.66],
    [-152.378,1737.113],[-111.483,1729.083],[-194.479,1687.557],[-207.378,1694.768]]){
    add('tree',x,z,0,.441,.441,9.627+((x+231)%4),{garden:true})
  }
  claim({name:'Lilla Malmö IP',x:-139.56,z:1689.043,l:-172.48,r:-111.74,t:1623.63,d:1753.33},(b,q,near)=>{
    football(b,near)
    hoops(b,near)
    volleyball(b,near)
    picnic(b,near)
    for(const [a,d,h] of fence){
      const f=elevation(b,a,d),w=f.w,n=max(1,round(w/3.176))
      const gap=w/n
      f.box(w*.5,h,w,.067,.067,iron)
      f.box(w*.5,.221,w,.089,.068,iron)
      for(let j=0;j<=n;j++){
        f.box(gap*j,h*.5,.087,h+.112,.08,iron)
        if(near&&j<n)f.sign(gap*(j+.5),.154,gap+.006,h-.154,'Galler','#00000000','#465852',.001,'@wire',216)
      }
    }
  },276,65)
  claim({name:'Pildammsparken',x:-251.57,z:1747.22,l:-406,r:-38,t:1591,d:1947},trees,471,0)
}

