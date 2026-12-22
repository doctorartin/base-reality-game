// S:t Johannesplan • Rådmansgatan • Södra Förstadsgatan
// Exterior only. There is deliberately no playable concourse below either dome.
import {from,oval,tint,loops,length,quad} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,lathe,ridge,ellipse,sphere} from './detail.js'
import {drawItem,bench} from './furniture.js'
const {abs,sin,cos,min,max,sqrt,hypot,PI,round}=Math
const black=0x1b262a,iron=0x3f5154,chrome=0x9ca5a3,ivory=0xe6e5dc,
  stone=0x9f9e94,brown=0x7b4739,red=0xb52623,glass=0x91c4c9
const blue='#244770',milk='#fafff6',night='#202b30'
const domeNorth=[96.13,1608.78]
const domeSouth=[187.3,1883.14]
function entrance(b,q,near){
  const south=q.z>1700,[x,z]=south?domeSouth:domeNorth
  const w=south?19.74:11.52,d=south?7.63:11.42,h=south?8.53:9.33
  const axis=south?-.019:.064,delta=south?0:.098
  const point=(r,y,a)=>{
    const [u,v]=from(x,z,axis,r*w*cos(a),r*d*sin(a))
    return [u,y,v]
  }
  // Twin lattices. Offset alternate rings by half a bay to form triangular
  // panes. The two entrances do not share an aspect ratio.
  const sides=near?36:24
  const skin=(t,j)=>{
    const a=PI*2*(j+(t%2)*.5)/sides+delta
    const radius=[1,.986,.96,.89,.762,.606,.438,.25,0][t]
    return point(radius,[.47,1.81,3.54,5.08,6.53,7.65,8.52,9.12,9.47][t]*h/9.47,a)
  }
  const cap=oval(x,z,w,d,48)
  b.extrude(cap,.012,.39,0x67696a,A.dressed,3.4,0x393e3f)
  for(let i=0;i<8;i++){
    const step=i%2?1:0
    for(let j=0;j<sides;j++){
      const left=skin(i,j),right=skin(i,j+1),top=skin(i+1,j+step)
      const mid=skin(i+1,j+step-1)
      const pane=(i+j)%3===0?0xc0dfec:0x9cc4d5
      b.face(right,left,top,null,pane,'glass')
      if(i<7)b.face(left,mid,top,null,0xbed9dc,'glass')
      if(near){
        b.link(left,right,.063,chrome,5)
        b.link(left,top,.061,0xb7c5c6,5)
        if(i<7)b.link(left,mid,.054,0x728388,5)
      }else{
        b.link(left,right,.069,iron,3)
        if(j%2===0)b.link(left,top,.118,chrome,4)
      }
    }
  }
  // Clear ribs show through the inner skin, like the triangulation on
  // the roof. The dark well and retracted rails only imply a descent.
  for(let i=0;i<12;i++){
    const a=i/6*PI
    let base=point(.969,.14,a)
    for(let j=1;j<=6;j++){
      const angle=j/12*PI
      const top=point(.942*cos(angle),h*.94*sin(angle),a)
      b.link(base,top,.125,0xd1d2c8,near?7:4)
      base=top
    }
  }
  if(!near)return
  b.surface([oval(x,z,w*.73,d*.67,38)],.42,0x1d282c)
  for(const s of [-1,1]){
    const a=axis+(s===-1?PI:0)
    const p=(u,v)=>from(x,z,a,u,v)
    const off=d*1.012
    const portal=elevation(b,p(-4.1,off),p(4.1,off))
    portal.box(4.1,1.43,8.34,2.86,1.23,black,-.17,A.oxidized)
    portal.panel(.163,.19,7.88,2.51,0xc3e6e2,.496,A.reflection,[0,.02,3,.94])
    for(let j=0;j<=8;j++){
      portal.box(.22+.966*j,1.45,.067,2.63,.19,chrome,.566)
    }
    portal.box(4.1,1.193,7.74,.065,.037,ivory,.692)
    portal.box(4.1,2.866,8.56,.379,.997,0x415054,.471)
    portal.lip(4.1,3.12,8.98,.16,1.517,chrome,-.31,true)
    for(const k of [.52,4.1,7.68]){
      portal.box(k,1.71,.12,3.19,.13,chrome,.87)
      portal.sign(k,.705,.369,.588,'J',blue,milk,.953,'bold',41)
    }
    portal.box(4.1,3.634,7.7,.98,.12,0x273440,.897)
    portal.sign(4.1,3.249,7.46,.795,'STATION TRIANGELN',night,milk,.963,'700',52)
    portal.sign(4.1,2.759,3.04,.245,south?'SÖDRA UPPGÅNGEN':'NORRA UPPGÅNGEN',night,milk,.978,'600',24)
    for(const u of [-2.7,-.9,.9,2.7]){
      const U=p(u,6),V=p(u,1)
      b.link([U[0],1.75,U[1]],[V[0],.54,V[1]],.085,0x2d3536)
      const A=p(u,7)
      b.link([U[0],1.75,U[1]],[A[0],1.75,A[1]],.095,ivory)
    }
    const [j,k]=p(-6.47,off+1.54)
    b.post(j,0,k,3.955,.078,iron,8)
    const stand=elevation(b,p(-6.98,off+1.54),p(-5.96,off+1.54))
    stand.box(.5,3.51,1.073,1.047,.25,ivory)
    stand.sign(.508,3.033,.936,.937,'J',blue,milk,.133,'bold',42)
    stand.box(.5,2.591,.693,.58,.102,black)
    stand.sign(.5,2.366,.615,.426,'Buss','#166343',milk,.061,'600',26)
  }
}
function forecourt(b,q,near){
  const south=q.z>1700,[x,z]=south?domeSouth:domeNorth
  const w=south?22:14,d=south?9.5:14
  b.surface([oval(x,z,w+1.644,d+1.644,68)],.024,0xf5eddf,A.granite,3.65,3.65)
  for(const v of [.34,.62,.94,1.32]){
    const oval1=oval(x,z,w+v,d+v,72)
    loops(oval1,(a,c)=>b.strip(a,c,.033,v===.34?.23:.064,0x615e56,A.oxidized))
  }
  if(!near)return
  for(let i=0;i<18;i++){
    const a=i*PI/9+.05
    b.strip([x+cos(a)*(w*.53),z+sin(a)*(d*.53)],[x+cos(a)*w,z+sin(a)*d],.036,.045,0x65655f)
  }
  for(const side of [-1,1]){
    for(const k of [-.236,.236])b.flat(x+k,.04,z+side*(d+.76),.383,6,.037,0xddc886,A.lintel,[0,0,.33,1.52])
  }
}
export function station(b,q,near){
  forecourt(b,q,near)
  entrance(b,q,near)
}
export function stationObjects(q,nav,add){
  const south=q.z>1700,[x,z]=south?domeSouth:domeNorth
  // Leave the entire approach from Rådmansgatan free for pedestrians.
  for(const i of [-1,1]){
    const d=south?7.72:11.54,a=(south?-.019:.064)+(i<0?PI:0)
    const [u,v]=from(x,z,a,0,d)
    nav.block(u,v,8.534,1.54,a,3.25)
    const [q1,q2]=from(x,z,a,-6.47,d+1.54)
    nav.block(q1,q2,.167,.167,a,3.9)
  }
  if(south)return
  for(const [x,z,a,count] of [[120,1601,.092,4],[119,1621,.17,3],[76,1622,1.64,4]]){
    for(let i=0;i<count;i++){
      const [u,v]=from(x,z,a,i*2.35)
      add('bicycle_parking',u,v,a,1.97,1.85,1.12)
    }
  }
  for(const x of [72.34,118]){
    for(const z of [1598,1603,1615,1627]){
      add('bench',x,z,x>96?-1.57:1.57,1.98,.48,.96)
    }
  }
  for(const [x,z] of [[80,1595],[113,1598],[76,1614],[113,1623],[128,1624]]){
    add('lamp',x,z,.04,.16,.16,5.53)
  }
  for(const [u,v] of [[127,1592],[135,1597],[142,1600],[141,1610],[172,1603],[159,1611],[148,1614],[156,1662],[166,1667],[153,1648],[186,1658],[199,1661],[212,1651],[213,1612],[170,1594],[199,1594],[203,1595],[210,1597],[224,1599],[129,1639],[123,1631]])add('tree',u,v,0,.39,.39,7.48+u%5)
}
// The hotel and the retail plinth are separate footprints. Floor slabs,
// louvred penthouses and rounded red corners break up the reflective wall.
export function hotel(b,q,near){
  const skin=0x5c7985,frame=0x26373e,burgundy=0x91453c
  const bottom=9.19,top=66.81
  b.surface(q.poly,top+.73,0x69716e,A.roof)
  loops(q.ring,(p,d,i)=>{
    const w=elevation(b,d,p),L=w.w
    const n=max(1,round(L/1.53))
    w.panel(0,0,L,bottom,0xd3c1b6,0,A.cast,[0,0,L/3.3,1.96],.78)
    w.panel(0,.415,L,7.026,0xd6e0df,.05,A.curtain,[0,0,n/4,.5])
    w.panel(0,7.48,L,1.63,burgundy,.069,A.bond,[0,0,L/4,1])
    w.panel(0,bottom,L,top-bottom,0xa6cacf,0,A.curtain,[0,0,n/4,18/4])
    w.panel(0,top-.38,L,1.11,frame,.025)
    for(const k of [.145,L-.145])w.box(k,37.58,.36,60.55,.275,burgundy,.087,A.oxidized)
    if(near){
      for(let j=1;j<n;j++){
        w.panel(j*L/n-.045,bottom,.09,top-bottom,frame,.065)
        if(j%3===0)w.box(j*L/n,3.8,.296,7.62,.445,burgundy,.23,A.lintel)
      }
      w.lip(L*.5,8.52,L+.128,.316,.728,ivory,.18,true)
      w.lip(L*.5,bottom,L+.252,.213,.976,frame,.18,true)
      for(let j=1;j<18;j++){
        const y=bottom+j*(top-bottom)/18
        w.panel(.096,y-.2,L-.192,.45,skin,.105)
        w.panel(.096,y+.23,L-.192,.067,frame,.131)
      }
    }
    const sign=i===0||i===1||i===6||i===7
    if(sign){
      w.box(L/2,64.87,11.38,3.27,.35,0x9d1c20,.261)
      w.sign(L/2,63.395,10.96,2.973,'Scandic','#a01e23',milk,.473,'italic 700',73)
    }
    if(i===1){
      const U=L*.47
      w.lip(U,4.24,15,.498,4.85,frame,.01,true)
      w.sign(U,4.04,5.32,1.23,'Scandic','#af2631',milk,4.97)
      w.sign(U,6.12,12.33,.75,'SCANDIC   TRIANGELN','#222d33',milk,.483,'bold',36)
      w.box(U,1.959,7.485,3.909,1.465,frame,.775)
      w.panel(U-3.442,.05,6.88,3.572,ivory,1.576,A.reflection,[0,0,2.386,1.31])
      for(let j=0;j<7;j++)w.box(U-3.38+j*1.126,1.85,.074,3.7,.094,chrome,1.622)
      for(const s of [-1,1])w.line(U+s*6.11,.011,4.45,U+s*6.11,4.203,4.45,.172,chrome,9)
      if(near)for(let f=0;f<3;f++){
        const u=f*2.35+6
        w.line(u,0,6.64,u,11.2,6.64,.071,chrome,7)
        w.panel(u,7.164,1.655,3.918,f===1?0x175e85:red,6.65)
        if(f===1){
          w.panel(u,8.823,1.653,.276,0xecc551,6.688)
          w.panel(u+.684,7.164,.266,3.918,0xecc551,6.682)
        }else w.sign(u+.777,9.016,1.414,.435,'Scandic','#af2631',milk,6.68)
      }
    }
  })
  b.box(q.x,68.12,q.z,26.86,1.9,13.858,0x7d7770,-.238,A.cast)
  for(let i=0;i<5;i++){
    b.box(q.x-9+i*3.815,69.86,q.z,2.65,1.786,5.5,0x848582,-.238,A.cast)
  }
}
function mallText(b,w,u,cap,v,length){
  const L=min(11.62,length-1)
  w.box(u,cap,L+1.655,1.83,.38,black,v)
  w.sign(u,cap-.667,L,1.325,'TRIANGELN','#171d1f','#f3efdf',v+.201,'bold',49)
}
export function mall(b,q,near){
  const plaza=q.id===1178
  const H=plaza?18.73:12.48
  b.surface(q.poly,H,0x808280,A.roof,7)
  loops(q.ring,(a,d,i)=>{
    const w=elevation(b,d,a),L=w.w
    const n=max(1,round(L/4.18)),bay=L/n
    w.panel(0,0,L,H,0xe2d7bd,0,plaza?A.cast:A.dressed,[0,0,L/5.823,H/5],.714)
    w.panel(0,.14,L,4.85,0xfef5de,.036,A.retail,[0,0,n/2,1])
    w.panel(0,5.077,L,H-6.02,0xc0caca,.054,A.curtain,[0,0,n/2,(plaza?3:2)/4])
    if(near){
      w.lip(L*.5,H-.56,L+.15,.52,.486,0x97918b,.03,true)
      w.lip(L*.5,4.95,L,.402,.96,black,.03,true)
      w.panel(0,.05,L,.31,0x413b32,.16)
      for(let j=0;j<n;j++){
        const u=bay*(j+.5)
        w.box(u-bay*.5,2.41,.481,4.85,.484,0xe4ded2,.255,A.cast)
        w.box(u-bay*.5,2.41,.311,4.88,.526,0x978879,.272)
        w.box(u,2.69,.062,4.62,.112,0xa4a398,.11)
        w.box(u,4.474,bay-.53,.467,.19,black,.15)
        if(plaza||i<3||j%3===1){
          w.box(u-bay*.5,(H+4.31)/2,.867,H-5.01,.44,0xd9cdb6,.219,A.dressed,4.98)
          if(!plaza)w.box(u,8.681,bay-.766,.473,.229,0x535f65,.22)
        }
        if(j%4===0){
          w.panel(u-.604,.126,1.207,3.62,0x2d3536,.196)
          w.panel(u-.54,.32,1.09,3.36,0xd3e0ee,.209,A.reflection,[0,0,.487,1])
          w.box(u+.424,1.3,.049,.714,.086,chrome,.263)
        }
        if(bay>2.66&&j%3===0){
          const name=q.shops.filter(([k])=>k===i)[j/3]?.[2]
          if(name)w.sign(u,3.381,min(bay-.53,name.length*.34+.541),.661,name,'#181e21',milk,.279)
        }
      }
    }
    if(!plaza&&[0,8,19].includes(i)||plaza&&i===0){
      const u=!plaza&&i===19?L*.779:L*.513
      w.box(u,5.23,17.386,10.46,.57,black,.382)
      w.panel(u-8.351,.18,16.726,9.83,0xd6e2e8,.711,A.curtain,[0,0,2.54,.718])
      for(let j=-4;j<=4;j++)w.box(u+j*2.056,5.17,.102,10.12,.17,chrome,.787)
      w.lip(u,4.331,18.42,.372,3.7,0x6a7579,.11,true)
      w.panel(u-4.425,.06,8.85,4.052,ivory,.932,A.reflection,[0,0,2,1.11])
      for(let i=-3;i<=3;i++)w.box(u+i*1.445,2.1,.063,4.16,.116,0x565e62,.99)
      mallText(b,w,u,6.545,1.046,L)
    }
  })
  if(!plaza){
    // Rooflights and the residential wings over the south end of the arcade.
    for(const [x,z,a,w,d,h] of [[152,1543,-.081,75,14,12.32],[241,1522,.48,12.54,64,15.46],[166,1491,.15,13,57,9.97]]){
      const r=quad(x,z,w,d,a)
      b.extrude(r,H,h,0xddded6,A.office,11,0x6a6f6c)
      loops(r,(u,v)=>b.rail(u,v,H+h,.39,.357,0x8e9791))
    }
    for(let i=0;i<7;i++){
      const x=187+i*2.683,z=1495
      b.box(x,H+1.092,z,2.385,1.65,59.72,0x9bb7b5,-.05,A.tower,8)
    }
  }
}
export function kiosk(b,q,near){
  const [x,z]=[154.86,1328.36]
  b.extrude(q.ring,0,3.12,0x614d43,A.oxidized,2.421)
  loops(q.ring,(a,c)=>{
    const w=elevation(b,c,a),L=w.w
    w.panel(.128,.886,L-.254,1.353,ivory,.104,A.retail,[0,0,.613,.897])
    w.lip(L*.5,1.045,L+.013,.142,.433,black)
    w.lip(L*.5,2.575,L+.12,.604,.296,0x393e3d)
    if(L>2.65)w.sign(L*.5,2.356,L-.28,.441,'AMMO FALAFEL','#283539','#ffd272',.324,'700',29)
  })
  lathe(b,x,z,[[2.91,4.916],[3.22,4.939],[4.12,1.211],[4.22,0]],0x586463,A.roof,8)
  b.post(x,4.11,z,.55,.81,chrome,8)
  b.post(x,4.67,z,.155,1.056,iron,8)
}
const fountain=[124.056,1327.415]
function figures(b,x,y,z,scale,phase){
  const body=0x546753,skin=0x746e52
  const pos=(u,h,d=0)=>[x+scale*u,y+h*scale,z+d*scale]
  const orb=(u,h,d,rx,ry,rz,c)=>sphere(b,...pos(u,h,d),rx*scale,ry*scale,rz*scale,c,6)
  orb(0,1.15,0,.234,.368,.131,body)
  orb(0,1.623,0,.126,.159,.119,skin)
  orb(0,.832,0,.205,.152,.108,body)
  for(const s of [1,-1]){
    const hip=pos(s*.1,.84),knee=pos(.077*s,.441,.16*cos(phase*s)),foot=pos(s*.15,0,-.093)
    b.link(hip,knee,.089*scale,body,6)
    b.link(knee,foot,.065*scale,body,5)
    b.link(foot,pos(s*.151,.027,.093),.058*scale,skin,6)
    const p=pos(s*.19,1.337),elbow=pos(s*.4,1.19,.084)
    b.link(p,elbow,.068*scale,skin,6)
    b.link(elbow,pos(s*.478,1.178+.27*sin(phase*s),.291),.054*scale,body,6)
  }
}
export function square(b,q,near){
  const [x,z]=fountain
  ellipse(b,x,.012,z,12.05,9.758,0,0xb7ae9b,A.cobble,54)
  for(let i=0;i<5;i++){
    const r=4.534+i*1.25
    loops(oval(x,z,r,r,44),(u,v)=>b.strip(u,v,.019,.286,0x7c7169,A.dressed,1.81))
  }
  lathe(b,x,z,[[.016,3.836],[.142,3.869],[.196,3.74],[.265,3.695],[.532,3.437],[.607,3.504],[.607,3.147],[.271,3.071]],0x8c8275,A.dressed,40)
  ellipse(b,x,.471,z,3.14,3.14,0,0x325b6b,A.water,38)
  const bronze=0x665d46,gray=0x54554e
  for(let i=0;i<3;i++){
    const a=PI*2/3*i
    const u=x+cos(a)*1.13,v=z+sin(a)*1.13
    lathe(b,u,v,[[.278,.651],[.667,.64],[.765,.553],[3.45,.519],[3.672,.594],[3.76,.501],[3.77,.014]],gray,A.cast,18)
    sphere(b,u,3.84,v,.37,.391,.37,bronze)
    if(near)figures(b,u,4.191,v,.817,a)
    if(near){
      const p=[u,2.635,v],t=[u+cos(a)*1.125,.45,v+sin(a)*1.125]
      for(let j=0;j<5;j++){
        const s=j/5,k=(j+1)/5
        b.link([p[0]+s*(t[0]-p[0]),p[1]-s*s*2.185,p[2]+s*(t[2]-p[2])],[p[0]+k*(t[0]-p[0]),p[1]-k*k*2.185,p[2]+k*(t[2]-p[2])],.032,0x9ac4bf,4)
      }
    }
  }
  lathe(b,x,z,[[.35,.72],[4.016,.583],[4.112,.485],[7.314,.43],[7.583,.686],[7.924,.492],[8,.095]],0xc3b7a4,A.dressed,16)
  figures(b,x,7.96,z,1.142,1.54)
  const dirs=[[-1,0],[.5,.866],[.5,-.866]]
  for(const [u,v] of dirs)b.strip([x+3.99*u,z+3.99*v],[x+10*u,z+10*v],.029,.083,0x8b7a6a)
}
export function squareItems(nav,add){
  nav.insert([oval(...fountain,3.84,3.84,24)],-.2,.79,'fountain')
  // Curbside stop and pedestrian crossings on Föreningsgatan.
  for(const [x,z,a] of [[132,1371,-1.47],[166,1353,-.16],[114,1341,2.99],[226,1374,-.127]])add('bus_stop',x,z,a,3.94,.966,2.733,{name:'Triangeln',letter:'',L:3.94})
  for(const [x,z] of [[146,1316],[159,1320],[149,1332],[153,1334],[158,1335],[146,1336],[169,1340],[173,1343],[107,1353],[174,1376],[123,1394],[119,1425],[108,1466],[92,1513],[83,1550]])
    add('tree',x,z,0,.44,.44,7.25+(x+z)%4)
  for(let i=0;i<5;i++){
    add('bench',115.5+i*3.77,1339+i*.267,-.077,1.9,.61,1)
    add('bicycle_parking',142+i*2.22,1367.21+i*.293,.018,1.69,1.7,1.17)
  }
}
