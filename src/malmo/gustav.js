// Gustav Adolfs torg, from the end of Södergatan to the bus stops.
// The five bronze basins follow their individual OSM outlines. Keep the
// clock and the separate crowned griffin off the signed walking line.
import {from,tint,oval,quad,loops} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,lathe,ridge,frustum,sphere,ellipse} from './detail.js'
import {front,mansion,clock,casement,flag,pane} from './heritage.js'
import {storefront,blade,frontage} from './retail.js'
import {stream,sconce,table,blooms,chalk,crowdRail} from './streetcraft.js'

const {sin,cos,PI,max,min,round,abs,floor}=Math
const black=0x232721,metal=0x323336,ebony=0x35312d,stainless=0x8e9596,granite=0x827a72,
  stone=0xcebba0,cream=0xe6dcc2,white=0xf5f2e9,paving=0xf5ede4,blue=0xd4e1f3,
  bronze=0x47574e,dark=0x3e4740,oil=0x676044,gold=0xd8aa4d,water=0xc0e1e0

const basins=[
  [146.02,635.63,1.98,.974],
  [150.64,658.34,2.24,.864],
  [155.56,680.72,2.419,.763],
  [159.962,701.28,2.179,.689],
  [164.31,721.878,2.152,.58]
]
const orb=[150.581,678.086]
const centralPool=[106.401,688.403]
const westernPool=[61.781,699.633]
const clockAt=[161.864,745.291]
const flowerRow=[
  [136.3,638.8,.26,0x793f3d],
  [130.81,644.5,-1.34,0xbc7565],
  [129.631,650.469,-1.18,0x346953],
  [136.842,689.615,1.247,0xb65d39],
  [133.14,695.287,1.301,0x345f4a]
]
const pots=[
  [145.664,639.293],[148.258,661.123],[154.321,677.347],[158.306,704.404],
  [162.271,724.836],[145.84,683.245],[101.204,722.313],[110.909,730.048],
  [95.007,645.048],[113.222,636.061],[45.2,648.983],[54.1,710.21]
]
function fountain(b,near,x,z,r,h){
  // Dark rolled edge and two stacked bronze vessels.
  const sides=near?24:12
  lathe(b,x,z,[[.02,r-.09],[.15,r],[.231,r-.052],[h-.085,r-.08],[h-.046,r],
    [h+.012,r],[h+.056,r-.066],[h+.048,r-.128],[h-.136,r-.166]],dark,-1,sides)
  ellipse(b,x,h-.049,z,r-.106,r-.106,0,water,A.water,sides)
  lathe(b,x,z,[[h-.062,.552],[h+.155,.347],[h+.662,.24],[h+.853,.616],[h+.956,.85],
    [h+1.01,.742],[h+1.093,.24],[h+1.313,.156],[h+1.561,.485],[h+1.637,.531],
    [h+1.692,.448],[h+1.711,.094],[h+1.814,.022]],bronze,-1,near?16:9)
  if(!near)return
  ellipse(b,x,h+1.037,z,.738,.738,0,water,A.water,16)
  ellipse(b,x,h+1.697,z,.423,.423,0,water,A.water,16)
  for(let i=0;i<8;i++){
    const a=PI*i/4
    const p=(u,y)=>[x+u*cos(a),h+y,z+u*sin(a)]
    b.link(p(.609,.945),p(.889,1.004),.042,oil,5)
    stream(b,x+.879*cos(a),z+.879*sin(a),a,h+1.013,h-.073,.166,r-.965,.023)
    stream(b,x+.438*cos(a),z+.438*sin(a),a,h+1.689,h+1.004,.055,.211,.016,4)
  }
}
function griffin(b,x,z,near){
  lathe(b,x,z,[[.026,.912],[.143,.898],[.243,.688],[.349,.635]],granite,A.dressed,20)
  sphere(b,x,1.018,z,.756,.755,.756,bronze,near?9:5)
  b.post(x,1.689,z,.131,.312,oil,12)
  // The head and curved beak have a recognisable profile even in silhouette.
  const a=-1.118
  const p=(u,y,v)=>{const [U,V]=from(x,z,a,u,v);return [U,y,V]}
  sphere(b,...p(0,2.066,0),.278,.328,.211,bronze,6)
  sphere(b,...p(0,2.368,.131),.227,.215,.194,bronze,6)
  b.link(p(0,2.38,.215),p(0,2.318,.473),.077,gold,5)
  b.link(p(0,2.318,.473),p(0,2.218,.427),.041,gold,5)
  const [u,v]=from(x,z,a,0,.131)
  b.post(u,2.513,v,.107,.136,gold,9,.178)
  for(let i=0;i<6;i++)b.post(u+.136*cos(i*PI/3),2.597,v+.136*sin(i*PI/3),.172,.057,gold,4,.008)
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const l=.446+.112*i,h=2.121+i*.121
      const x=.061*i
      b.face(p(s*.115,1.884,-.06),p(s*l,h-.125,-.038-x),p(s*(l+.093),h+.093,-.064-x),
        p(s*.124,2.244,-.015),tint(bronze,1+i*.047))
    }
    if(!near)continue
    sphere(b,...p(s*.131,2.409,.281),.022,.025,.02,black,4)
    sphere(b,...p(s*.436,1.678,.12),.071,.081,.072,oil,4)
    b.link(p(s*.41,1.627,.131),p(s*.586,1.418,.192),.075,bronze,7)
    for(const k of [-1,1])b.link(p(s*.582,1.408,.202),p(s*(.636+.133*k),1.177,.411),.033,oil,5)
  }
}
function pools(b,near){
  const [x,z]=centralPool
  lathe(b,x,z,[[.014,3.126],[.322,3.071],[.392,3.12],[.455,3.071],[.445,2.85],[.281,2.815]],
    0xbfb5a4,A.dressed,24)
  ellipse(b,x,.351,z,2.864,2.864,0,water,A.water,24)
  lathe(b,x,z,[[.331,.85],[.569,.656],[1.013,.453],[1.271,.16],[1.419,.127]],0x787468,A.dressed,15)
  if(near)for(let i=0;i<6;i++)stream(b,x,z,PI*i/3,1.393,.326,.266,1.606,.037)
  const [e,s]=westernPool,a=.223
  b.flat(e,.257,s,18.085,10.82,a,water,A.water,[0,0,2.232,1.522])
  for(const side of [-1,1]){
    for(const [u,v,w,d] of [[9.104,0,.377,11.081],[0,5.384,18.118,.351]]){
      const [X,Z]=from(e,s,a,side*u,side*v)
      b.box(X,.189,Z,w,.394,d,granite,a,A.dressed)
    }
  }
  if(near)for(let i=-1;i<=1;i++){
    const [X,Z]=from(e,s,a,4.421*i)
    for(let j=0;j<4;j++)stream(b,X,Z,j*PI/2+a,.32,.222,1.633-abs(i)*.702,.376,.047,8)
  }
}
function clockPost(b,x,z,near){
  b.post(x,0,z,4.462,.103,metal,9,.076)
  b.post(x,0,z,.593,.191,metal,8,.159)
  b.box(x,4.625,z,1.683,1.711,.452,ebony,.214)
  for(const a of [.214,PI+.214]){
    const f=elevation(b,from(x,z,a,-.836,.251),from(x,z,a,.836,.251))
    clock(f,.836,4.624,.796,.01,black,white,ebony)
  }
}
const colors=[0xec7a49,0x9455a1,0xc84864,0xe49e2f,0xdd4b4c,0x9eb359]
function market(b,x,z,a,color,near){
  const p=(u,y,v)=>{const [X,Z]=from(x,z,a,u,v);return [X,y,Z]}
  b.box(x,.737,z,3.67,.113,2.028,0xa37e58,a)
  for(const s of [-1,1]){
    const f=elevation(b,from(x,z,a,-1.754*s,s*.943),from(x,z,a,1.754*s,s*.943))
    f.panel(0,.121,f.w,.592,color,.025,A.plaster)
    f.panel(0,.645,f.w,.039,white,.032)
    for(const d of [-1,1]){
      const [u,v]=from(x,z,a,1.758*d,s*.923)
      b.post(u,0,v,2.338,.036,metal,5)
    }
    for(let i=0;i<10;i++){
      const l=(i*.397-1.985)*s,r=l+.397*s
      const c=i%2?white:color
      b.face(p(l,2.297,s*1.623),p(r,2.297,s*1.623),p(r,2.974,0),p(l,2.974,0),c)
      b.face(p(l,2.149,s*1.623),p(r,2.149,s*1.623),p(r,2.302,s*1.623),p(l,2.302,s*1.623),tint(c,.882))
    }
    if(!near)continue
    f.sign(1.727,.343,2.227,.241,'BLOMMOR','#2c4836','#fff6c1',.047)
    for(let j=0;j<3;j++){
      const [u,v]=from(x,z,a,(j-1)*1.162,s*.564)
      blooms(b,u,v,a,1.108,.771,colors[(s===1?0:3)+j],0x835738)
    }
  }
}
function squareCafes(b,near){
  for(let i=0;i<6;i++){
    const [x,z]=from(92.141,629.69,.221,3.851*i)
    table(b,x,z,.221,(i===1||i===4)?0x76706a:0,near,ebony)
  }
  crowdRail(b,101.943,629.338,.222,22.58,metal,.02,.942,near)
  if(near){
    blooms(b,89.482,630.106,1.766,2.331,.023,0xb34b31,0x4c4944)
    chalk(b,114.372,628.188,.538,'DAGENS')
  }
}
export function walk(b,q,near){
  for(const [x,z,r,h] of basins)fountain(b,near,x,z,r,h)
  griffin(b,...orb,near)
  pools(b,near)
  clockPost(b,...clockAt,near)
  for(const [x,z,a,c] of flowerRow)market(b,x,z,a,c,near)
  squareCafes(b,near)
  for(const [i,[x,z]] of pots.entries()){
    lathe(b,x,z,[[.012,.476],[.569,.811],[.685,.811],[.745,.856],[.792,.819],[.795,.544]],
      i%3===0?0x60574b:0x85837d,A.cast,10)
    if(near){
      for(let j=0;j<9;j++){
        const a=j*2.399,r=.171*Math.sqrt(j)
        const e=x+cos(a)*r,s=z+sin(a)*r
        b.post(e,.791,s,.166,.178,0x637b3e,5,.251)
        b.post(e,.921,s,.149,.154,colors[(i+j)%6],5,.102)
      }
    }
  }
  // Granite guide bands follow the basin line, individually set into the
  // broad cobbled field. They do not form new through routes.
  const a=-1.352
  for(const [u,v,w] of [[146,635.6,2.3],[139.531,637.32,.56],[167.527,633.707,.73]]){
    const len=u>160?79:94
    const [e,s]=from(u,v,a,len*.5)
    b.flat(e,.009,s,len,w,a,0xe9e5e0,A.dressed,[0,0,len/3.5,w/3])
  }
}

export function fittings(nav,add){
  for(const [e,s,r,h] of basins)nav.insert([oval(e,s,r,r,16)],0,h,'fixture')
  nav.insert([oval(...orb,.921,.921,10)],0,2.899,'fixture')
  nav.insert([oval(...centralPool,3.11,3.11,18)],0,.518,'fixture')
  nav.block(...westernPool,18.668,11.151,.223,.43)
  nav.block(...clockAt,.29,.29,0,4.391)
  for(const [x,z,a] of flowerRow)nav.block(x,z,3.585,2.123,a,1.244)
  for(const [x,z] of pots)nav.block(x,z,1.348,1.35,0,.943)
  for(let i=0;i<6;i++)nav.block(...from(92.141,629.69,.221,3.851*i),2.267,.973,.221,.912)
  nav.block(101.943,629.338,22.58,.098,.222,.97)
  // Deliberately keep the crown, diameter and tone of the copper beech
  // distinct from the avenue trees on the west side of the square.
  add('tree',145.836,709.803,0,.806,.81,19.65,{tone:0xff6763})
  for(const [x,z,h] of [[82,663,15.731],[80.4,684,16.3],[95,701,13.845],[109,698.54,16.8],
    [122,692.53,13.533],[125.406,676.343,16.7],[64.89,666.65,14.4],[45.95,663.11,15],
    [48,726.43,13.613],[67.522,724.21,16.5],[84.3,716.272,13.57]])add('tree',x,z,0,.487,.484,h)
  for(const [x,z] of [[132,629.43],[61.508,646.4],[76.92,702.78],[107.176,726.44],[136.31,725.28],
    [170.333,709.705],[162.56,670.03],[157.145,643.12],[125.91,684.3]])add('lamp',x,z,.188,.19,.19,5.68,{old:true})
  for(const [x,z,a] of [[67.444,734.127,.211],[70.444,733.524,.211],[112.6,712.452,1.116],
    [163.7,692.855,-.19],[164.274,695.218,-.185],[74.3,637.799,.22]])add('bicycle_parking',x,z,a,1.744,1.349,1.2)
}

// The central pavilion is one storey tall. Its staggered outer walls,
// awnings and canopies sit on the shop footprint, apart from the tree ring.
function pavilion(b,q,near){
  const wc=q.id===753074,H=q.h
  b.extrude(q.ring,-.016,H,0x937765,A.dressed,3.8,metal)
  b.surface(q.poly,H+.042,0x69746c,A.oxidized)
  loops(q.ring,(start,end,i)=>{
    const f=front(b,q,i),w=f.w
    if(w<.18)return
    f.lip(w*.5,H-.18,w+.217,.431,.508,wc?bronze:0x405e56,.007,true)
    f.lip(w*.5,H+.029,w+.255,.123,.588,0x57766c)
    f.panel(0,0,w,.345,granite,.046)
    if(wc){
      if(w>12&&near){
        for(const x of [w*.258,w*.734]){
          f.panel(x-.644,.02,1.321,2.104,0x486254,.093,A.cast)
          f.sign(x,2.207,.604,.219,'WC','#314a43','#fff9de',.12)
          f.box(x+.477,1.085,.06,.656,.077,cream,.171)
        }
      }
      return
    }
    const news=[9,11,12].includes(i),kitchen=[13,14,15].includes(i)
    const n=max(1,round(w/4.27))
    const step=w/n
    for(let j=0;j<n;j++){
      const label=j===0?(news?'Pressbyrån':kitchen?'CHINA BOX':null):null
      const shop=kitchen||news||w>4.5
      if(!shop||step<1.6){
        if(w>1.246)f.panel(.227,.755,w-.454,1.818,blue,.057,A.curtain,pane(i%4,0))
        continue
      }
      storefront(f,step*(j+.5),step-.213,H-.384,label,near,{
        stock:news?'press':'counter',door:i===11||i===13&&j===1||i===15&&j===0||i===5,
        face:news?0x315b8e:0x793625,bg:news?'#154281':'#a12c23',fg:news?'#ffde05':'#fffaf1',
        awning:kitchen?0x99392a:news?0x26508b:0x43594e,seed:i
      })
    }
    if(i===14)blade(b,f,.488,2.42,1.21,.648,'CHINA BOX','#a12c23','#fffaf1',near)
    if(i===12)blade(b,f,1.424,2.447,1.214,.712,'Pressbyrån','#154281','#ffde05',near)
    if(near&&w>2.9)f.box(.081,H*.443,.172,H*.882,.223,metal,.101)
  })
  if(wc)return
  for(const [x,z,r] of [[104.849,652.984,2.126],[110.667,660.396,1.676],[100.455,666.279,1.352]]){
    frustum(b,x,z,2*r,1.9*r,-.464,H,.772,1.777,1.677,0x62746d,A.oxidized)
    b.box(x,H+.922,z,1.822,.331,1.687,0x485a52,-.464,A.curtain)
    b.box(x,H+1.141,z,2.084,.15,1.876,metal,-.464)
  }
}

function restaurant(b,q,near){
  const f=front(b,q,8),H=18.257,w=f.w
  mansion(b,q,near,H,white,A.plaster,5,[8],0xd9d3c8)
  const [u,v]=f.pt(w/2,-13.737)
  frustum(b,u,v,w+.36,27.756,f.angle,H,4.629,w-4.107,22.017,0x575958,A.roof)
  ridge(b,u,v,w-4.113,22.048,f.angle,H+4.621,1.91,0x686661,0x636261,A.roof,3.421)
  f.lip(w*.5,4.287,w,.431,.413,cream,.034,true)
  const col=0xdbd6c6
  for(const y of [8.44,11.904,14.791,17.704,18.091]){
    f.lip(w*.5,y,w+.068,y===18.091?.33:.167,.282,col,.152,true)
  }
  for(const y of [4.314,8.483,11.95,14.826]){
    f.panel(0,y,w,.226,0xcac5be,.047)
  }
  const step=w/9
  for(let i=0;i<9;i++){
    const x=(i+.5)*step
    const central=i===4,side=i===1||i===7
    const rich=central||side
    for(let k=0;k<4;k++){
      const y=[5.087,9.023,12.499,15.292][k]
      const h=[2.662,2.339,1.936,1.852][k]
      casement(f,x,y,1.426,h,near,col,k===0?.261:.014,.067,i,1)
      if(!near)continue
      if(k<2)for(const d of [-1,1]){
        f.box(x+d*1.164,y+h*.51,.223,h+.489,.24,cream,.161,A.dressed)
        f.box(x+d*1.164,y+h+.166,.347,.191,.33,white,.169)
      }
      if(rich&&k<3){
        f.box(x,y-.158,2.43,.175,1.22,col,.584)
        crowdRail(b,...f.pt(x,1.128),f.angle,2.299,0x34372e,y-.064,.819,true)
        for(const d of [-1,1])crowdRail(b,...f.pt(x+1.106*d,.613),f.angle+PI/2,1.009,0x34372e,y-.065,.839,true)
      }
    }
    if(rich){
      f.box(x,H+1.228,2.86,2.465,2.45,col,-1.03)
      casement(f,x,H+.43,1.492,1.898,near,white,.369,.239,i,1)
      ridge(b,...f.pt(x,-1.42),3.12,3.55,f.angle,H+2.446,1.494,0x51534e,col,A.roof)
      if(central){
        const [U,V]=f.pt(x,-4.717)
        flag(b,U,V,H+10.66,0x1767a0,f.angle+.098)
      }
    }
    if(near&&i%3===0)f.box(x-step*.5,11.019,.377,13.191,.32,0xc7c3b4,.193,A.dressed)
  }
  frontage(f,.08,w*.308-.14,4.116,'Icha mochi',near,{step:3.029,stock:'counter',awning:0x6d5149})
  frontage(f,w*.308+.071,w*.349-.163,4.116,'BAGERI CAFÉET',near,{stock:'bakery',awning:0x444642,bg:'#292725'})
  frontage(f,.091+w*.657,w*.343-.171,4.116,'Gustav Adolf',near,{step:3.686,stock:'counter',awning:0x2a2a27})
  if(near){
    blade(b,f,w-.666,2.981,1.687,.849,'Gustav Adolf','#292a26','#fff8e4',true)
    sconce(b,f,w*.586,2.561)
  }
}

// Recessed strip glazing, aluminium spandrels, awnings and paired mullions
// on the two different corners along the east of the square.
function arcade(b,q,near){
  const hm=q.id===187228,store=q.id===763442
  const H=q.h,L=q.floors,plate=store?0xb3aea2:hm?0xb8b4ab:0x8e8380
  const base=store?4.6:4.743
  const row=(H-base)/(L-1)
  b.surface(q.poly,H,0x585956,A.roof)
  for(const hole of q.poly.slice(1))loops(hole,(a,c)=>b.wall(c,a,-.063,H+.06,0x898581,A.office,[0,0,1.22,1.061]))
  loops(q.ring,(a,d,idx)=>{
    const f=front(b,q,idx),w=f.w
    const busy=store?idx===6||idx===7||idx===0:hm?idx===3||idx===0:idx===6||idx===4
    if(w<.15)return
    if(!busy){
      f.panel(0,-.013,w,H+.017,0xc2bdb2,0,A.office,[0,0,w/13.221,H/13.212])
      f.lip(w*.5,H-.191,w,.317,.196,leadPaint)
      return
    }
    f.panel(0,-.051,w,H+.041,plate,0,A.cast,[0,0,w/4.822,H/5.12])
    f.lip(w*.5,H-.146,w+.132,.402,.431,leadPaint,.112,true)
    const n=max(1,round(w/(store?2.151:hm?1.812:2.423))),step=w/n
    for(let j=0;j<L-1;j++){
      const y=base+row*j
      const h=store||hm&&j===0?row*.781:row*.534
      if(near){
        f.box(w*.5,y+.036,w,.176,.461,plate,.174)
        f.panel(0,y+.151,w,.139,0x514f4d,.112)
      }
      for(let i=0;i<n;i++){
        const X=i*step
        const hue=store?0x99aab3:hm?0xdbd5cf:0x9caab5
        f.panel(X+.035,y+.338,step-.07,h,hue,.059,A.curtain,pane(i,j))
        if(!near)continue
        f.panel(X+.014,y+.231,.071,row-.292,0x454947,.133)
        if(i%3===1&&j%2)f.panel(X+.071,y+.32,step-.096,h*.222,steel,.136)
        if(i%5===0)f.box(X,y+row*.483,.21,row-.118,.236,plate,.205)
      }
      f.lip(w*.5,y+.287+h,w,.113,.212,steel,.071,true)
    }
    if(store){
      frontage(f,.072,w-.153,base-.096,idx===6?'ÅHLÉNS CITY':idx===7?'ÅHLÉNS':'ÅHLÉNS CITY',near,
        {frame:leadPaint,stone:steel,step:3.921,bg:'#bd2827',fg:'#fff9f3',labelHeight:.942,entry:idx===6?.443:.604})
      if(idx===6){
        f.sign(w/2,H-2.117,7.931,1.713,'ÅHLÉNS','#bc2228','#fff7f0',.526,'bold',42)
        blade(b,f,w-.408,3.664,1.836,1.683,'Å','#c22126','#fff9f8',near)
      }
    }else if(hm&&idx===3){
      frontage(f,.082,w*.711,base-.099,'H&M',near,
        {stone:steel,frame:metal,step:3.88,bg:'#fcf7ed',fg:'#cc2027',labelHeight:1.074,entry:.28})
      frontage(f,w*.711+.116,w*.289-.217,base-.099,'SWEDBANK',near,
        {stone:steel,frame:metal,stock:'office',bg:'#e36f36',fg:'#fff6e8'})
      f.sign(5.2,6.259,5.453,2.533,'H&M','#fcf7ed','#cc2027',.553,'bold',49)
    }else if(hm){
      frontage(f,.08,w*.5,base-.146,'Ur&Penn',near,{frame:leadPaint,stock:'watch',bg:'#1d252c'})
      frontage(f,w*.5+.114,w*.5-.216,base-.146,'NILSON SHOES',near,{frame:black,stock:'footwear',bg:'#22201d'})
    }else if(idx===6){
      frontage(f,.08,w*.281,base-.164,'HEMTEX',near,{stock:'linen',bg:'#ece4d9',fg:'#222829'})
      frontage(f,w*.281+.148,w*.351,base-.164,'GERMAN DÖNER KEBAB',near,{stock:'counter',bg:'#2f2922',fg:'#e99f52'})
      frontage(f,w*.632+.21,w*.368-.323,base-.164,'Inet',near,{bg:'#c64c2d',stock:'tech'})
    }else storefront(f,w*.5,w-.202,base-.132,'BURGER KING',near,{stock:'counter',bg:'#873021'})
  })
  if(near){
    b.box(q.x,H+.761,q.z,9.783,1.53,7.341,0x82837c,.212,A.cast)
    b.box(q.x,H+1.552,q.z,10.01,.176,7.45,0x505454,.212)
  }
}
const leadPaint=0x5d5e59,steel=0x8f9491
export const blockFaces={308470:pavilion,753074:pavilion,632046:restaurant,187228:arcade,143005:arcade,763442:arcade}

