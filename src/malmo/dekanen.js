// Rådmansgatan and the four school wings. The two yards and the granite
// skate strip occupy the small pitch polygons on the southern overlay.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,awningDoor,pane} from './heritage.js'
import {roof} from './facades.js'
import {elevation} from './detail.js'
import {fixture} from './streetcraft.js'

const {sin,cos,PI,round,max,min,abs}=Math
const black=0x32383b,iron=0x606462,lead=0x68746f,oak=0x926339,
  stone=0xb9afa1,white=0xe6e1d3
function institution(b,q,near){
  const first=q.id===774840,second=q.id===969509
  const hall=q.id===94900
  const surface=first?0xeedcd6:second?0xf0dec5:hall?0xddccc3:0xf7eed4
  b.extrude(q.ring,-.066,q.h+.066,surface,A.bond,3.98,lead)
  roof(b,q,{cover:hall?lead:0x493830,roofTile:hall?A.cast:A.pantile},near)
  // Classroom banks and slightly proud stair halls face both yards.
  const entrance=first?18:second?1:hall?10:3
  const inc=second?1.392:1.55
  const h=(q.h-.903)/q.floors
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),w=f.w
    if(w<.88)continue
    const frontRow=first?[14,22,18].includes(i):second?[1,3].includes(i):i===0
    const narrow=w<4.2
    const n=max(1,round(w/(frontRow?3.558:3.98))),gap=w/n
    f.panel(0,-.017,w,.794,0x928b81,.026,A.dressed,[0,0,w/3,.342])
    f.lip(w*.5,q.h-.103,w,.204,.328,lead,.018,true)
    if(first){
      f.panel(0,q.h-.804,w,.567,0x8e5142,.031,A.bond,[0,.1,w/3.5,.243])
      f.lip(w*.5,q.h-.699,w,.14,.192,stone,.01,true)
    }
    if(narrow)continue
    const door=i===entrance,cx=w*.5,mid=second?Math.floor(n/2)+.5:n*.5
    const x=door?mid*gap:cx
    if(door){
      // A pair of timber leaves and a suspended glass-and-metal porch.
      const W=min(4.594,gap*1.526)
      f.panel(x-W*.5,.014,W,4.027,0xccbfa9,.069,A.dressed)
      const g=elevation(b,f.pt(x-W*.5,.12),f.pt(x+W*.5,.12))
      awningDoor(g,W/2,min(2.627,W-.813),.076,2.822,null,near,oak)
      if(first||second){
        f.box(x,3.281,3.961,.529,.083,black,.092)
        f.sign(x,3.048,3.918,.454,'Rådmansvångens skola','#313f46','#fffaf0',.156,'bold',31)
      }
      f.lip(x,3.683,W,.124,1.599,black,.03,true)
      if(near){
        for(const s of [-1,1]){
          const l=x+s*(W*.475)
          f.line(l,3.735,1.596,l,4.747,.024,.021,iron,5)
          f.box(l,3.692,.071,.168,1.591,iron,.818)
        }
        f.panel(x-W*.485,3.678,W*.97,.063,0x75b4b1,1.65)
      }
    }
    for(let k=0;k<n;k++){
      const u=(k+.5)*gap,W=min(gap*.63,2.493)
      for(let j=0;j<q.floors;j++){
        if(j===0&&door&&abs(u-x)<=gap*.76)continue
        const base=inc+h*j,height=h*.619
        if(near)f.panel(u-W/2-.078,base-.046,W+.156,height+.131,0x503839,.038)
        f.panel(u-W/2,base,W,height,0xefe9dc,.073,A.frame,pane(k+3*j,j))
        if(near){
          f.lip(u,base-.068,W+.269,.129,.251,stone,.014,true)
          if(frontRow&&j>0&&!(door&&abs(u-x)<gap)&&((k+j)%5||second)){
            f.awning(u,base+height+.124,W+.254,1.29,.544,0xd1bb93)
          }else if(first&&j===2)f.panel(u-W/2,base+height*.648,W,.052,white,.146)
        }
      }
    }
    if(near&&w>9.11){
      f.line(.284,.26,.136,.284,q.h,.136,.072,lead)
      f.line(.284,.319,.136,.284,.121,.394,.071,lead)
    }
  }
}

function love(data,nav,claim,add){
  const strip=elevation(null,[147.53,1676.1],[216.31,1680.49])
  const a=strip.angle
  // Seat pairs share a 4.14 m slab and are exactly 45 cm above grade.
  const pairs=[9.27,25.17,43.72,59.374]
  for(const u of pairs){
    for(const delta of [-1.037,1.037]){
      const [x,z]=strip.pt(u+delta,-4.032)
      add('bench',x,z,a,2.073,.695,.451,{ledge:true,pad:[2.689,1.221,.275]})
    }
    const [x,z]=strip.pt(u,-5.151)
    fixture(data,nav,null,x,z,a,4.144,1.507,.407)
    add('tree',...strip.pt(u,-7.815),a,.374,.374,7.44+u%3)
  }
  claim({name:'LOVE Malmö',x:182.21,z:1675.29,l:147,r:217,t:1669,d:1681},(b,q,near)=>{
    const f=elevation(b,strip.pt(0),strip.pt(strip.w))
    const [x,z]=strip.pt(strip.w*.5,-3.04)
    b.flat(x,.038,z,strip.w,6.081,a,0xbfb5ac,A.granite,[0,0,20,1.96])
    for(const u of pairs){
      f.box(u,.224,4.127,.358,1.512,0x836560,-5.149,A.granite)
      f.box(u,.419,3.932,.126,1.32,0x79854c,-5.122,A.lawn)
      if(!near)continue
      for(const d of [-3.393,0]){
        const [u0,v0]=strip.pt(u,d-.143)
        b.flat(u0,.044,v0,7.853,.229,a,0xa46d55,A.lintel,[0,0,2.833,.324])
      }
      for(const s of [-1,1]){
        const c=strip.pt(u+s*3.818,-3.597),d=strip.pt(u+s*3.818)
        b.strip(c,d,.047,.224,0x985e46,A.lintel)
      }
    }
    if(near)for(let i=0;i<73;i++){
      const u=strip.w*i/72
      b.strip(strip.pt(u,-5.989),strip.pt(u),.044,.017,0x70685f)
    }
  },194,61)
}

const courts=[
  // east, south, yaw, width, length. Two smaller hard courts and one
  // longer pitch, aligned to the OSM corner points instead of the street.
  [214.103,1790.49,-.04,21.8,29.24],
  [222.04,1725.06,-.044,16.09,18.21],
  [125.99,1842.117,1.534,11.832,22.17]
]
export function court(b,c,near){
  const [x,z,a,w,d]=c
  const p=(u,v)=>from(x,z,a,u,v),pitch=w>19
  b.flat(x,.025,z,w,d,a,pitch?0x566d50:0x80776f,pitch?A.lawn:A.road,[0,0,w/3.6,d/3.6])
  if(!near)return
  const line=(u,v,t,y)=>b.strip(p(u,v),p(t,y),.043,.082,white)
  const l=w*.5-.891,t=d*.5-1.144
  line(-l,0,l,0)
  for(const s of [-1,1]){
    line(s*l,-t,s*l,t)
    line(-l,s*t,l,s*t)
    const U=p(0,s*(d*.5-.23))
    if(pitch){
      for(const k of [-1,1]){
        const [u,v]=p(k*1.632,s*t)
        b.post(u,0,v,2.088,.056,white,6)
        const lo=p(k*1.632,s*(t+.816))
        b.link([u,2.027,v],[lo[0],.089,lo[1]],.031,iron,4)
        line(k*3.761,s*t,k*3.761,s*(t-4.522))
      }
      line(3.761,s*(t-4.522),-3.761,s*(t-4.522))
      b.rail(p(-1.658,s*t),p(1.658,s*t),2.011,.089,.092,white)
    }else{
      const k=a+(s===1?PI:0)
      const g=elevation(b,from(...U,k,-1.2),from(...U,k,1.2))
      b.post(U[0],0,U[1],3.748,.089,lead,6)
      g.box(1.2,3.456,1.78,1.157,.081,white,.924)
      g.box(1.2,3.245,.108,.122,.982,lead,.46)
      g.panel(.899,3.079,.602,.487,red,.987)
      g.panel(.934,3.105,.532,.428,white,.991)
      for(let j=0;j<10;j++){
        const point=(k,y,r)=>g.at(1.2+r*cos(k*.2*PI),y,1.337+r*sin(k*.2*PI))
        b.link(point(j,3.055,.231),point(j+1,3.055,.231),.023,red,4)
        b.link(point(j,3.034,.23),point(j+.25,2.735,.129),.009,white,3)
      }
    }
  }
  for(let i=0;i<24;i++){
    const at=i=>p(1.89*cos(i*PI/12),1.89*sin(i*PI/12))
    b.strip(at(i),at(i+1),.048,.080,white)
  }
}
const red=0xb03727
export function schoolgrounds(data,nav,claim,add){
  love(data,nav,claim,add)
  for(const [x,z,a,w,d] of courts){
    for(const s of [-1,1]){
      if(w>19){
        for(const k of [-1,1])fixture(data,nav,null,...from(x,z,a,1.632*k,s*(d/2-1.137)),a,.137,.147,2.088)
      }else fixture(data,nav,null,...from(x,z,a,0,s*(d/2-.23)),a,.191,.191,3.748)
    }
  }
  for(const [u,v] of [
    [103.77,1764.84],[98.03,1797.1],[107.035,1803.3],[104.15,1833.573],
    [168.783,1714.142],[177.864,1717.981],[156.969,1714.064],
    [190.211,1761.23],[198.678,1768.754],[186.729,1783.921],[197.151,1791.059],
    [148.911,1803.289],[159.921,1799.67],[173.243,1803.539],[186.548,1800.36],
    [117.459,1722.498],[214.235,1743.395],[226.921,1754.412],[92.606,1732.634],
    [139.945,1774.122],[141.441,1753.638],[138.954,1798.55],[137.821,1821.867]
  ])add('tree',u,v,0,.465,.465,8.88+u%4)
  for(let i=0;i<6;i++)add('bicycle_parking',96.22+i*1.99,1681.122+i*.117,-.049,1.698,1.688,1.133)
  for(const [u,v,a] of [[169.785,1711.69,0],[165.81,1711.546,0],[157.381,1796.776,3.174],
    [170.486,1797.331,3.174],[191.447,1764.77,1.535],[146.162,1782.131,1.535],[108.27,1768.86,3.129]]){
    add('bench',u,v,a,1.943,.547,1.008)
  }
  claim({name:'Källängen',x:166,z:1763,l:103,r:231,t:1690,d:1851},(b,q,near)=>{
    for(const c of courts)court(b,c,near)
    for(const [x,z,w,d,a] of [[101.82,1783.75,16.889,48.687,-.061],
      [172.461,1718.32,31.265,12.771,-.058],[172.77,1802.359,37.08,7.237,-.051],
      [195.478,1768.682,7.72,29.06,-.069],[116.991,1726.7,21.257,8.006,-.03]]){
      b.flat(x,.031,z,w,d,a,0x89995b,A.lawn,[0,0,w/5,d/5])
      if(!near)continue
      for(const k of [-1,1]){
        b.rail(from(x,z,a,k*w*.5,-d*.5),from(x,z,a,k*w*.5,d*.5),.033,.061,.126,stone)
        b.rail(from(x,z,a,-w*.5,k*d*.5),from(x,z,a,w*.5,k*d*.5),.033,.061,.126,stone)
      }
    }
  },249,55)
}
export const classrooms={774840:institution,969509:institution,94900:institution,1770161:institution}

