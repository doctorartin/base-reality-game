// Johannesskolan, Nikolaigatan. A red-brick courtyard school, a tall clock
// belfry and shorter, stepped wings. The long wall is 71 m, not a row of
// terraced housing. No entrance to the school is provided.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,frustum,lathe} from './detail.js'
import {front,awningDoor,pane,clock,casement} from './heritage.js'
import {roof} from './facades.js'
import {fixture} from './streetcraft.js'
import {court} from './dekanen.js'

const {cos,sin,PI,min,max,abs,round}=Math
const black=0x302728,brick=0xf0e1d5,sand=0xcfbb99,stone=0xaf9e85,blue=0x324548,
  chrome=0x858f90,patina=0x608073,clay=0x75463b,rich=0xe7d2ae

function stepped(b,f,u,y,w,h,near){
  const n=7,dx=w/(2*n+1),H=h/(n+1)
  for(let i=0;i<=n;i++){
    const l=w-2*dx*i
    f.box(u,y+(i+.5)*H,l,H,.674,brick,-.053,A.bond,3.54,true)
    for(const s of [-1,1]){
      const x=u+s*(l-dx)*.5
      f.box(x,y+(i+1)*H,dx+.114,.134,.94,sand,.003,A.dressed)
    }
  }
  for(const k of [-1,0,1]){
    const x=u+k*w*.17
    f.arch(x,y+.258,w*.11,h*(.587-.26*abs(k)),.36,0x44332c,.322,A.arch,near?9:5,pane(k+2))
    if(near)f.lip(x,y+.197,w*.137,.11,.17,stone,.29,true)
  }
}
function portal(b,f,u,near){
  f.box(u,2.77,5.87,5.416,.27,brick,.141,A.bond)
  f.arch(u,.036,4.14,5.042,1.58,0x393631,.29,A.cast,13)
  f.voussoirs(u,3.493,2.119,1.643,.418,stone,.513,13,A.dressed)
  f.arch(u,.025,3.736,4.301,1.316,0x777e70,.339,A.reflection)
  const inset=elevation(b,f.pt(u-2,.333),f.pt(u+2,.333))
  awningDoor(inset,2,3.385,.062,2.994,null,near,0x784633)
  f.sign(u,4.183,2.334,.427,'FOLKSKOLA','#676457','#f9e9c2',.362,'600',28)
  for(const s of [-1,1]){
    const l=u+2.38*s
    f.box(l,1.747,.798,3.484,.713,0x9e8e7a,.339,A.granite)
    f.box(l,3.32,1.176,.333,.949,stone,.393,A.dressed)
    f.box(l,.208,1.162,.418,.953,0x857162,.407,A.dressed)
    if(near){
      f.panel(l-.229,.576,.458,2.517,0x736658,.702,A.granite)
      f.panel(l-.196,.618,.392,2.442,0x978572,.711,A.granite)
    }
  }
}
function tower(b,f,u,q,near){
  const [x,z]=f.pt(u,-6.037),a=f.angle,W=6.874
  b.box(x,23.142,z,W,11.316,W,brick,a,A.bond,3.491)
  for(const y of [23.841,28.687])b.box(x,y,z,W+.671,.304,W+.671,rich,a,A.dressed)
  for(let i=0;i<4;i++){
    const side=a+PI*i/2
    const g=elevation(b,from(x,z,side,-W*.5,W*.5),from(x,z,side,W*.5,W*.5))
    g.panel(.061,24.076,W-.122,4.364,tint(0x935039,.972),.043,A.bond,[0,0,W/3.5,1.233])
    clock(g,W*.5,26.091,1.538,.132,0x8c7450,0xd4cab0,0x332c28)
    if(!near)continue
    for(const v of [.289,W-.289]){
      g.box(v,25.951,.473,4.998,.397,brick,.074,A.bond)
      for(let j=0;j<4;j++)g.box(v,24.421+j*1.231,.528,.132,.434,rich,.083)
    }
    for(let k=0;k<8;k++)g.panel(k*.851+.111,28.193,.507,.342,0x764637,.045)
  }
  frustum(b,x,z,W+1.068,W+1.068,a,28.846,1.679,5.238,5.238,patina,A.copper)
  frustum(b,x,z,5.238,5.238,a,30.512,3.94,1.86,1.86,patina,A.copper)
  lathe(b,x,z,[[34.452,.91],[34.871,.81],[35.32,1.008],[35.979,.625],[36.61,.12]],patina,A.copper,near?14:7)
  b.post(x,36.57,z,2.437,.072,black,5,.04)
  b.post(x,37.454,z,.398,.34,0xbc914c,7,.124)
}

export function school(b,q,near){
  const H=q.h
  b.extrude(q.ring,-.073,H+.073,brick,A.bond,3.721,black)
  roof(b,q,{cover:clay,roofTile:A.pantile},near)
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),w=f.w
    if(w<.954)continue
    const corner=i===15||i===21,primary=i===16||i===12
    const n=max(1,round(w/(primary?3.734:3.446))),gap=w/n
    f.panel(0,-.013,w,1.046,0x94897e,.023,A.granite,[0,0,w/3.41,.4])
    f.lip(w*.5,H-.189,w,.245,.391,rich,.016,true)
    for(const y of [1.328,5.209,13.368]){
      f.panel(.02,y,w-.04,.227,0x583937,.055)
      if(near)f.panel(.047,y+.071,w-.094,.098,0x49584d,.067)
    }
    if(w<2.8)continue
    const mid=w*.5,entry=corner||primary
    if(entry)portal(b,f,mid,near)
    if(i===12)tower(b,f,mid,q,near)
    if(corner)stepped(b,f,mid,H-.093,min(13.357,w-.02),6.621,near)
    if(primary){
      for(const u of [w*.093,w*.907]){
        stepped(b,f,u,H-.112,8.07,5.542,near)
        for(const s of [-1,1]){
          f.box(u+s*3.771,H*.562,.443,H*.873,.386,brick,.166,A.bond)
          f.box(u+s*3.771,H-.493,.517,.433,.488,sand,.192,A.dressed)
        }
      }
      f.sign(mid,5.809,6.167,.756,'JOHANNESSKOLAN','#612e23','#e9d8b8',.113,'bold',31)
    }
    for(let k=0;k<n;k++){
      const u=(k+.5)*gap,W=min(gap*.627,2.103)
      const focus=abs(mid-u)<3.12
      for(let j=0;j<4;j++){
        if(j===0&&entry&&focus)continue
        const base=(j===1&&focus&&primary?6.739:1.817+j*4.058)
        const h=4.293+j*4.058-base
        if(near&&(primary||corner)&&(j===0||j===3)){
          casement(f,u,base,W,h+.257,true,0xc38d71,.471,.075,k+5)
          continue
        }
        f.panel(u-W/2,base,W,h,0xeee3d2,.077,A.frame,pane(k+2,j+4))
        if(near){
          f.lip(u,base-.067,W+.253,.132,.215,stone)
          for(const d of [-.167,.167])f.panel(u+W*d-.034,base,.068,h,0x9f8464,.157)
        }
      }
    }
    if(near&&w>9.551){
      for(const u of [.379,w-.379]){
        f.line(u,.251,.116,u,H-.088,.116,.074,patina)
        f.line(u,.313,.116,u,.106,.436,.075,patina)
      }
    }
  }
}

const courts=[[235.96,1962.8,1.533,14.16,26.98],[247.83,1984.04,1.523,12.79,21.66]]
export function johannesGrounds(data,nav,claim,add){
  for(const [x,z,a,w,d] of courts){
    for(const s of [-1,1])fixture(data,nav,null,...from(x,z,a,0,(d/2-.23)*s),a,.187,.192,3.713)
  }
  for(const [u,v] of [
    [218.568,1929.716],[220.995,1946.922],[217.383,1961.744],[216.416,1974.719],
    [215.112,1989.824],[214.436,2003.871],[221.211,2007.589],[232.842,2017.95],
    [251.01,1996.35],[230.151,1943.348],[249.035,1948.334],[238.271,1933.181],
    [257.118,1937.862],[265.113,1951.572],[259.281,1961.672],[266.537,1983.938],
    [266.886,1972.183],[264.566,1994.264],[295.698,1958.21],[294.543,1979.028]
  ])add('tree',u,v,0,.392,.392,8.107+u%4.5)
  for(const [x,z] of [[225.755,1951.211],[232.005,1951.529],[240.46,1951.68],[247.446,1952.144],
    [229.336,1992.613],[242.991,1995.227]])add('bench',x,z,-.062,1.997,.527,.963)
  for(let i=0;i<8;i++)add('bicycle_parking',259.803-.079*i,1939.412+i*1.961,1.553,1.833,1.527,.948)
  claim({name:'Johannesskolan',x:241,z:1962,l:208,r:275,t:1911,d:2020},(b,q,near)=>{
    for(const c of courts)court(b,c,near)
    for(const [x,z,w,d,a] of [[221.046,1969.983,3.833,83.723,-.044],
      [238.687,1938.212,32.426,20.631,-.039],[263.256,1969.644,6.213,52.447,-.04],
      [230.228,1999.842,22.128,12.432,-.049]]){
      b.flat(x,.036,z,w,d,a,0x939751,A.lawn,[0,0,w/4.717,d/4.717])
      if(near)for(const v of [-1,1]){
        b.rail(from(x,z,a,w*.5*v,-d*.5),from(x,z,a,w*.5*v,d*.5),.016,.057,.127,stone)
        b.rail(from(x,z,a,-w*.5,d*.5*v),from(x,z,a,w*.5,d*.5*v),.016,.057,.127,stone)
      }
    }
  },252,49)
}

