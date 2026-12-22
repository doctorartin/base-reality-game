// Arcaded streets around the former department stores. The shop
// thresholds are on the *inset* wall. Upper floors keep their uncut
// outlines. Every supporting column belongs to the navigation grid.
import {from,tint,loops,length} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,ellipse} from './detail.js'
import {front,casement,pane} from './heritage.js'
import {arcadeDeck} from './arcades.js'
import {storefront,blade} from './retail.js'
import {fixture} from './streetcraft.js'
import {leaves} from './lund.js'

const {PI,round,max,min,hypot,sin,cos,abs}=Math
const black=0x202c2e,silver=0x929f9e,metal=0x505a5e,brass=0xc4ad77,glass=0x728888,
  pale=0xdbd6c6,cream=0xe6e1d7,plaster=0xbeb39b,shadow=0x343936,
  stone=0x99978c,light=0xe8dbc4,terracotta=0x9a5837,cocoa=0x61493c

const palettes={
  307052:{body:0xc38454,trim:0x9e8770,tile:A.bond,step:3.227,frame:metal,kind:0},
  738386:{body:0xab684b,trim:0xe5d6b7,tile:A.bond,step:3.56,frame:0x44332f,kind:1},
  387806:{body:0xb8b4a9,trim:0x665d54,tile:A.dressed,step:3.16,frame:0x554237,kind:2},
  568940:{body:0xd9cdb4,trim:0x867b64,tile:A.dressed,step:3.254,frame:0x6a483d,kind:3},
  114341:{body:0xa7a6a0,trim:0x5d6164,tile:A.cast,step:3.83,frame:black,kind:4}
}
const names={
  'Kappa Bar':['KAPPA BAR','#132021','#52ec93','tech'],
  'First Hotel Garden':['HOTEL GARDEN','#26424a','#f7eee2','office'],
  'Sushi Bar Kyoto':['KYOTO','#571b1f','#ffedd3','counter'],
  'Kung Fu Dumpling':['Kung Fu Dumpling','#382c25','#ebc966','counter'],
  'Konditori Katarina':['Konditori Katarina','#44382c','#ffe6c2','bakery'],
  '7-Eleven':['7-ELEVEN','#1c7655','#ffeec8','press'],
  'Bastard Burgers':['BASTARD BURGERS','#231f1b','#fff5e3','counter'],
  'Kronans Apotek':['Kronans Apotek','#fea32f','#25201b','office'],
  'ICA Supermarket Hansa':['ICA Supermarket','#b92820','#fffdf4','press'],
  'Apoteket':['Apoteket','#548033','#ffffff','office'],
  'Systembolaget':['Systembolaget','#255c45','#efe479','office'],
  'Kicks':['KICKS','#202123','#f1f0ef','fashion'],
  'Akademibokhandeln':['Akademibokhandeln','#811711','#fffdf7','books'],
  'Espresso house':['ESPRESSO HOUSE','#352720','#efd5a2','counter'],
  'Le Croissant':['Le Croissant','#7c2522','#ffe8d2','bakery'],
  'Soffor & Sängar':['Soffor & Sängar','#234558','#dad9d7','linen']
}

// A cut through a corner sometimes splits one upper wall into three
// ground walls. Assign a shop only once, to the closest surviving run.
function shopPlan(q){
  const runs=q.pass.back.map(([i,x,z,u,v])=>({i,x,z,u,v,w:hypot(x-u,z-v),signs:[]}))
  for(const [i,p,text,cafe] of q.shops){
    const g=front(null,q,i)
    const [x,z]=g.pt(g.w*(1-p*.01))
    let selected,place,d=Infinity
    for(const run of runs){
      if(run.w<3.41)continue
      const {x:a,z:b,u,v,w}=run
      const h=min(w,max(0,((x-a)*(u-a)+(z-b)*(v-b))/w))
      const p=hypot(a+(u-a)*h/w-x,b+(v-b)*h/w-z)+(run.i===i?0:3.4)
      if(p<d){d=p;selected=run;place=h}
    }
    if(selected&&d<13)selected.signs.push({text,cafe,place})
  }
  return runs
}
function shopWall(b,q,r,near,P){
  const {i,x,z,u,v,w,signs}=r
  if(w<2.77||!signs.length&&!q.front.includes(i)&&!q.pass.cuts[i])return
  const f=elevation(b,[x,z],[u,v]),h=q.pass.height
  const count=max(1,round(w/(P.kind===0?3.5:3.694))),L=w/count
  const labels=new Map()
  for(const logo of signs){
    const index=min(count-1,Math.floor(logo.place/L))
    for(const d of [0,-1,1,-2,2])if(index+d>=0&&index+d<count&&!labels.has(index+d)){
      labels.set(index+d,logo)
      break
    }
  }
  for(let k=0;k<count;k++){
    const m=(k+.5)*L,bay=labels.get(k)
    if(P.kind===0&&!bay){
      if(k===round(count*.5))storefront(f,m,L-.317,h-.232,null,near,{door:true})
      else casement(f,m,.953,min(L*.652,2.1),h-1.534,near,plaster,.132,.029,k,1)
      continue
    }
    const label=bay?.text??''
    const [title,bg,fg,stock]=names[label]||[label,'#393c3a','#fff3dc',bay?.cafe?'counter':k%4===0?'office':'fashion']
    if(!near&&!label){
      f.panel(m-L*.469,.253,L*.938,h-.781,0xeae3d8,.098,A.retail,pane(k,0,2,1))
      continue
    }
    const lower=h-.337
    storefront(f,m,L-.135,lower,title,near,{frame:P.frame,bg,fg,stock,door:!!label||k%7===4,seed:k+q.id,labelHeight:.581})
    if(near){
      f.box(m+L*.494,h*.494,.136,h-.11,.28,P.trim,.098,A.dressed)
      f.lip(m,h-.196,L,.274,.32,P.frame,.055,true)
      if(label&&['Kappa Bar','Kronans Apotek','7-Eleven','Kicks'].includes(label))
        blade(b,f,m-L*.496,2.427,.853,.445,title,bg,fg,true)
    }
  }
}

function upper(b,q,near,P){
  const level=q.pass.height
  b.extrude(q.ring,level,q.h-level,P.body,P.tile,3.98,metal)
  const F=q.floors-1,H=q.h,step=(H-level)/F
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),w=f.w
    if(w<1.6)continue
    f.lip(w*.5,level+.141,w+.026,.249,.163,P.trim,.019,true)
    f.lip(w*.5,H-.064,w+.322,.229,.291,metal)
    if(!q.open.includes(i)&&!q.pass.cuts[i])continue
    const n=max(1,round(w/P.step)),L=w/n
    if(!near){
      f.panel(0,level+.252,w,H-level-.451,0xf2eee6,.036,P.kind<2?A.stucco:A.office,[0,0,n/(P.kind<2?4:6),F/(P.kind<2?3:4)])
      continue
    }
    const strips=P.kind>=2
    for(let j=0;j<F;j++){
      const lo=level+j*step,top=lo+step
      const Y=lo+step*(strips?.241:.236),height=step*(strips?.558:.612)
      if(strips){
        f.panel(.166,Y-.093,w-.332,height+.163,P.frame,.058)
        f.lip(w*.5,top-.084,w+.014,.119,.161,P.trim)
        f.lip(w*.5,Y-.11,w+.081,.138,.268,P.kind===4?silver:plaster,.028,true)
      }
      for(let k=0;k<n;k++){
        const u=(k+.5)*L
        if(strips){
          const W=L*(P.kind===4?.894:P.kind===3?.911:.79)
          f.panel(u-W/2,Y,W,height,0xdedfdc,.082,A.frame,pane(k,j))
          f.panel(u-W/2+.033,Y+.021,W-.068,height-.053,glass,.087,'glass')
          f.panel(u-.041,Y,.085,height,P.frame,.139)
          if(P.kind===3){
            f.lip(u-L*.5,lo+step*.5,.204,step-.04,.278,light,.037)
            f.box(u,Y+height*.704,W,.083,.086,cocoa,.124)
          }else if(P.kind===2){
            f.panel(u-L*.5-.045,lo+.018,.069,step-.031,tint(P.trim,.74),.121)
            if(k%2===1)f.panel(u-W*.36,Y+.121,W*.689,height*.231,P.trim,.095)
          }else{
            for(const side of [-1,1])f.panel(u+L*.25*side-.022,Y,.044,height,black,.128)
            f.panel(k*L,lo,.027,step,metal,.129)
          }
        }else{
          const width=min(2.122,L*.657)
          const wide=P.kind===1&&k%6===4
          const W=wide?L*.764:width
          f.panel(u-W*.5-.087,Y-.074,W+.176,height+.123,P.frame,.054)
          f.panel(u-W*.5,Y,W,height,cream,.077,A.sash,pane(k,j))
          f.lip(u,Y-.073,W+.317,.137,.198,P.trim,.061,true)
          if(wide&&j>0){
            f.box(u,Y-.278,W+.389,.174,.829,stone,.367,A.dressed)
            f.box(u,Y+.641,W+.388,.067,.067,metal,.732)
            for(let v=-3;v<=3;v++)f.box(u+v*W/6,Y+.215,.041,.826,.042,metal,.732)
          }
        }
      }
    }
    if(P.kind===1&&w>7){
      for(let k=0;k<=n;k+=5)f.box(k*L,(H+level)*.5,.248,H-level,.316,capstone,.051,A.bond)
    }
  }
}
const capstone=0xaf795c
function supportingPillars(b,q,near,P){
  const H=q.pass.height
  for(const [x,z,a] of q.pass.columns){
    b.box(x,H*.498,z,.487,H+.076,.672,P.kind===1?terracotta:P.trim,a,P.kind===1?A.bond:A.dressed,2.513)
    b.box(x,.188,z,.566,.382,.735,metal,a)
    if(!near)continue
    b.box(x,H-.187,z,.621,.391,.859,plaster,a,A.dressed)
    for(const side of [-1,1]){
      const [u,v]=from(x,z,a,0,side*.353)
      b.box(u,1.103,v,.442,.053,.054,cream,a)
    }
  }
  // Soffit behind each projecting wing, with the original back contours.
  for(const p of q.pass.deck){
    b.surface(p,.018,0xa6a198,A.pavement,2.227)
    b.surface(p,H-.013,tint(pale,.632),A.cast,3.71)
  }
}
export function prepareGalleries(q,data,nav){
  if(!q.pass?.columns)return false
  q.shopRuns=shopPlan(q)
  for(const [x,z,a] of q.pass.columns)fixture(data,nav,q,x,z,a,.494,.662,q.pass.height)
  return true
}
export function coveredStreet(b,q,near){
  const P=palettes[q.id]
  upper(b,q,near,P)
  arcadeDeck(b,q,near,P.trim,A.dressed)
  supportingPillars(b,q,near,P)
  for(const r of q.shopRuns)shopWall(b,q,r,near,P)
  if(q.id===568940)hotel(b,q,near)
  if(q.id===114341)hansa(b,q,near)
}

// The upper two courtyards are the actual rectangles within the six-
// storey ring. Tops of the fifth-floor rooms become planted terraces.
// The narrow central spine climbs one additional floor above the ring.
function hotel(b,q,near){
  const ring=q.towers.find(r=>r.key===-13892376)
  const spine=q.towers.find(r=>r.key===1037326233)
  const R=ring.ring,H=ring.height
  const voids=q.towers.filter(r=>r.levels===5).map(r=>r.ring)
  b.surface([R,...voids],H,0x645852,A.roof,3.8)
  for(const r of [R,spine.ring]){
    const central=r!==R
    const base=central?H:q.h
    const height=central?spine.height:H
    if(central)b.surface([r],height,0x56514a,A.roof)
    loops(r,(a,c,j)=>{
      const f=elevation(b,a,c)
      f.panel(0,base,f.w,height-base,0x976243,.003,A.bond,[0,0,f.w/3.171,(height-base)/3.48])
      const n=round(f.w/3.227)
      if(!n)return
      f.lip(f.w*.5,height-.081,f.w+.117,.182,.266,metal)
      for(let k=0;k<n;k++){
        const u=(k+.5)*f.w/n
        for(let l=0;l<(central?1:2);l++){
          const y=base+.971+l*2.83
          f.panel(u-.911,y,1.822,1.318,light,.041,A.frame,pane(k,l))
          if(near){
            f.lip(u,y-.041,1.988,.091,.177,pale)
            f.box(u,y+.647,.059,1.306,.107,metal,.059)
          }
        }
      }
    })
  }
  for(const r of voids){
    loops(r,(a,c)=>{
      const d=length(a,c)
      b.wall(c,a,17.1,H-17.1,plaster,A.bond,[0,0,d/3.48,.897])
    })
    b.surface([r],17.112,0xa8c496,A.lawn)
    if(!near)continue
    for(let i=0;i<14;i++){
      const blend=(a,c,t)=>[a[0]*(1-t)+c[0]*t,a[1]*(1-t)+c[1]*t]
      const e=blend(r[1],r[2],.067+i*.066),s=blend(r[0],r[3],.067+i*.066)
      const [x,z]=blend(e,s,i%2?.722:.236)
      const y=2.183+1.482*sin(i*.524+.522)
      for(let j=0;j<3;j++)b.panel(x,17.017,z,2.38,y,j*1.04,pale,'leaf',leaves((i+j)%3))
    }
  }
  const f=front(b,q,2),u=f.w*.53
  // The east end of this sign stops short of the walkway above Stora Nygatan.
  f.box(u,14.689,14.257,1.746,.481,shadow,.113,A.cast)
  f.sign(u,14.723,13.787,1.38,'HOTEL GARDEN','#34383a','#fff7db',.372,'bold',41)
  f.box(u,4.368,12.436,.689,.583,plaster,.263,A.dressed)
  f.sign(u,4.389,6.667,.556,'HOTEL GARDEN','#34383a','#fff7db',.591,'bold',31)
  const west=front(b,q,12)
  west.box(23.111,q.h-.069,13.745,1.207,.346,metal,.183)
  west.sign(23.111,q.h-.065,12.932,.963,'ARKADEN','#434442','#fbefdb',.384,'bold',36)

  // Two-level enclosed link to Hansa, OSM bridge way 220245480.
  // High enough for regular street vehicles below.
  const path=[[309.32,576.88],[312.69,592.71],[319.3,591.26],[315.964,575.325]]
  b.surface([path],12.16,metal,A.roof)
  b.surface([path],5.694,0x766f64,A.cast)
  for(let i=0;i<4;i++){
    const g=elevation(b,path[i],path[(i+1)%4])
    g.panel(0,5.712,g.w,6.453,0x434847,.001,A.cast)
    for(const k of [0,1]){
      const y=6.317+k*2.85
      g.panel(.061,y,g.w-.122,2.113,glass,.066,A.reflection,[0,0,g.w/5.3,.786])
      if(near)for(let l=0;l<g.w;l+=1.07)g.box(l,y+1.061,.067,2.125,.089,silver,.087)
    }
    for(const y of [5.964,8.866,11.876])g.lip(g.w*.5,y,g.w+.16,.502,.185,metal,.001,true)
  }
}

function hansa(b,q,near){
  const H=q.pass.height
  for(const [j,l] of [[5,10.38],[12,48.26],[8,60.09],[2,11.226]]){
    const f=front(b,q,j),u=min(f.w-4.481,l)
    f.box(u,H+.477,8.318,1.571,.533,0x313d40,.213,A.cast,4,true)
    f.sign(u,H+.511,5.896,1.366,'hansa','#343c42','#ee2527',.51,'bold',47)
    if(!near)continue
    const v=j===8?-.77:2.044
    f.box(u,H-.112,10.246,.214,3.137,metal,v-1.487,A.cast,2.3,true)
    f.box(u,H-.113,10.474,.234,.241,black,v+.023)
    for(let i=-6;i<=6;i++){
      f.box(u+i*.791,H-.184,.094,.116,3.042,silver,v-1.487)
      if(i%3===0)f.box(u+i*.791,H-.25,.46,.085,.452,0xffe6bb,v-1.253)
    }
    if(v>0)for(const d of [-1,1])f.line(u+d*4.292,H,1.856,u+d*4.292,H+2.434,.142,.031,metal)
  }
  const wall=front(b,q,5)
  wall.panel(24.552,q.h-1.956,19.624,1.333,0x302d28,.238)
  wall.sign(34.364,q.h-1.276,16.91,1.17,'STRÖM & GULLIKSSON','#302d28','#f6f1dc',.254,'bold',28)
}

