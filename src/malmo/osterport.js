// Stone office on the south and the shopfronts on the long sides of
// Drottningtorget. Retail names follow the edge the store is on.
import {from,tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,pane,casement,awningDoor} from './heritage.js'
import {row,ridgeBays} from './rows.js'
import {lathe,sphere,elevation} from './detail.js'
import {nameplate} from './addresses.js'
import {frontage,storefront,blade} from './retail.js'
import {fixture,sconce,tables} from './streetcraft.js'

const {PI,sin,cos,min,max,round}=Math
const black=0x343032,milk=0xeadcbd,clear='#00000000'
const brass=0xb99462,sill=0xb8a88c,slate=0x57524e,blue=0x2d4d57
const green=0x354539,red=0x744234,cream='#fff0d9',sand=0xd4c19b
const roof=0x5d665d

function office(b,q,near){
  const H=q.h
  b.extrude(q.ring,-.022,H+.022,0xd4c6a9,A.lintel,3.54)
  b.surface(q.poly,H+.015,0x6a6561,A.roof,4)
  const f=front(b,q,0)
  const [x,z]=f.pt(f.w*.823,-6.658)
  lathe(b,x,z,[[H-.141,4.779],[H+1.516,4.779],[H+1.616,4.946],
    [H+1.787,4.947],[H+1.834,0]],slate,A.cast,20)
  f.box(f.w*.36,H+.729,f.w*.538,1.622,8.271,0x999589,-9.455,A.cast,3.19)
  for(const i of [0,1,2,3]){
    const g=front(b,q,i),w=g.w,n=round((w-.98)/2.728),d=(w-.98)/n
    const base=4.163,step=(H-base-.351)/7
    g.lip(w*.5,H-.135,w+.096,.285,.239,black,.012,true)
    g.lip(w*.5,4.092,w+.117,.262,.652,slate,.012,true)
    for(let j=0;j<7;j++){
      const y=base+.671+step*j
      for(let k=0;k<n;k++){
        const u=.49+d*(k+.5),L=min(d*.709,2.214),h=1.896
        const hue=(i*8+j*41+k*31)%12===0?0xc6beb6:k%4===0?0xa9b8bc:0xb1b5b4
        g.panel(u-L*.5-.092,y-.093,L+.184,h+.229,red,.042)
        g.panel(u-L*.5,y,L,h,hue,.062,A.curtain,pane(k+2,j,4,4))
        if(near){
          g.lip(u,y-.068,L+.293,.105,.173,slate,.072,true)
          g.panel(u-L*.171,y,.058,h,red,.082)
          g.panel(u-L*.5,y+1.316,L,.057,red,.081)
        }
      }
      if(near)for(const d of [.23,.91])g.panel(0,y-d*.493,w,.027,0x8c7d68,.022)
    }
    if(i===0){
      const U=g.w*.328
      frontage(g,.126,U-2.831,3.964,null,near,{frame:slate,entry:-1,step:3.393,stock:'office'})
      for(let k=0;k<2;k++)storefront(g,U+(k-.5)*2.445,2.37,3.767,null,near,{door:true,frame:slate})
      frontage(g,U+2.722,w-U-2.873,3.964,null,near,{frame:slate,entry:.6,step:3.611,stock:'office'})
      g.lip(U,3.627,6.11,.552,1.974,0x383836,.078,true)
      g.sign(U,3.485,4.06,.372,'Drottningtorget 14','#342e2c','#f5ede1',2.073,'bold',27)
      g.sign(w*.819,H-.27,8.591,1.739,'SWECO',clear,'#20272d',.374,'bold',43)
      for(const s of [-1,1])g.line(w*.819+s*3.082,H,.153,w*.819+s*3.082,H+1.311,.153,.045,slate)
      if(near){
        g.sign(U+2.46,2.261,.493,.332,'14','#29262a',cream,.292,'bold',19)
        g.sign(U+2.449,1.033,.554,1.064,'SWECO','#eeeeeb','#302e2e',.273,'bold',24)
      }
    }else if(i===1){
      g.panel(.11,.062,5.876,3.892,0x323132,.073,A.cast,[0,0,1.626,.941])
      for(let k=0;k<17;k++)g.panel(.213,.18+k*.189,5.683,.041,0x686966,.094)
      g.sign(2.984,3.461,2.023,.419,'GARAGE','#1b3042','#fff8ef',.161,'bold',23)
      frontage(g,6.107,w-6.243,3.939,null,near,{entry:-1,stock:'office',frame:slate})
      nameplate(g,{name:'Stora Trädgårdsgatan',width:3.155,u:w-1.942,block:'Österport'},4.518)
    }else frontage(g,.191,w-.382,3.826,null,near,{entry:.72,stock:'office',frame:slate})
  }
}
function officeFlags(data,nav,claim,q){
  const f=front(null,q,0),positions=[38.391,41.371,44.351]
  for(const u of positions)fixture(data,nav,q,...f.pt(u,2.734),f.angle,.158,.158,8.682)
  claim({name:'Österport',x:q.x,z:q.z,l:q.l,r:q.r,t:q.t,d:q.d,get covered(){return q.covered}},(b,_,near)=>{
    const g=front(b,q,0)
    for(const u of positions){
      g.line(u,.018,2.734,u,8.585,2.734,.046,milk)
      g.line(u,8.396,2.733,u+1.066,8.396,2.733,.036,milk)
      const curve=i=>2.736+sin(i*1.63)*.073
      for(let j=0;j<4;j++)b.face(
        g.at(u+.073+j*.242,5.835,curve(j)),g.at(u+.073+(j+1)*.242,5.835,curve(j+1)),
        g.at(u+.073+(j+1)*.242,8.398,curve(j+1)),g.at(u+.073+j*.242,8.398,curve(j)),0xf2eee3)
      if(near)g.sign(u+.576,7.621,.919,.237,'SWECO',clear,'#20272d',2.812,'bold',21)
    }
  },242,60)
}
function husaren(b,q,near){
  const sweet=q.id===580161
  const tone=sweet?0xd4ac94:0xdbc69f
  const sides=sweet?{4:{n:9},5:{n:1},6:{n:8}}:{0:{n:9},5:{n:7}}
  const spot=sweet?6:5
  row(b,q,near,{sides,stone:tone,wall:sweet?0xffe6d3:0xf4c593,tile:sweet?A.bond:A.plaster,base:4.119,
    width:.498,rise:(k,j)=>j===1?.325:.056,relief:.121,cover:roof,
    balcony:(k,j,n,i)=>i===spot&&j===2&&(k===2||k===n-3),
    bay(b,f,w,near,i,h){
      const t=h-.203
      if(i===6){
        const m=w*.445
        frontage(f,.173,m-.358,t,'DOLCE SICILIA',near,{stock:'bakery',frame:black,entry:.162,bg:'#33261e',fg:'#f7e4c1'})
        f.sign(m*.681,2.54,4.764,.346,'ÄKTA ITALIENSK GELATO',clear,'#fff7dd',.406,'bold',24)
        f.sign(m*.69,1.761,3.16,.313,'CAFFETTERIA',clear,'#fff5de',.399,'bold',24)
        blade(b,f,m-.252,2.813,1.276,.761,'GELATO','#572821',cream,near)
        frontage(f,m+.129,w-m-.318,t,'Marie Antoinette',near,{stock:'counter',entry:.825,frame:green,bg:'#263229',fg:'#fae9c7'})
        f.awning(m+(w-m)*.334,3.042,(w-m)*.592,1.26,.651,0x254334)
      }else if(sweet&&i===5){
        awningDoor(f,w*.5,1.901,.044,2.741,'La Trattoria',near,0x33231b,'#362117')
      }else if(sweet){
        frontage(f,.215,w-.437,t,'LA TRATTORIA',near,{stock:'counter',frame:black,bg:'#4c2820',entry:.28,step:3.721})
        for(const x of [3.632,11.027,19.666,26.857])f.awning(x,3.152,5.866,1.58,.722,red,1)
      }else if(i===5){
        frontage(f,.157,w-.33,t,'ZUSHI',near,{stock:'counter',frame:black,bg:'#2c2423',entry:.327})
        blade(b,f,w*.66,2.563,1.733,.741,'ZUSHI','#28232b','#e2c99e',near)
        for(const u of [3.077,w-3.137]){
          f.lip(u,3.152,3.653,.144,.664,black,.144,true)
          for(let j=-1;j<2;j++){
            const l=u+1.271*j
            if(near){
              const [x,z]=f.pt(l,.685)
              f.line(l,3.13,.685,l,2.272,.685,.013,black)
              sphere(b,x,2.626,z,.207,.323,.196,0xb64434,7)
            }
          }
        }
      }else{
        for(let j=0;j<8;j++)casement(f,w*(j+.5)/8,.738,1.657,2.738,near,sand,.277,.062,j)
      }
    },
    cap(b,f,h,i,near){
      if(sweet&&i!==5&&near)ridgeBays(b,f,h,i===4?4:3,near,roof,sill)
    }
  })
}
// The corner block called Miljonpalatset went up in 1907. The curved
// bays have their own reveals, changing silhouette and reflections as
// the player moves between Bagersgatan, Östergatan and the square.
const pink=0xf6c29d,powder=0xf5dbc4,smoke=0x9b8c81
function bow(b,f,u,base,H,near,shade,turret){
  const n=5,r=2.442
  const p=j=>{
    const a=1.097*(2*j/n-1)
    return f.pt(u+sin(a)*r,r*(cos(a)-.451)+.081)
  }
  const pl=Array.from({length:n+1},(_,i)=>p(i)),l=H-base
  b.surface([pl.slice().reverse()],H-.013,leadTone,A.roof,3.8)
  const c=f.at(u,base-.652,.044)
  for(let i=0;i<n;++i){
    const g=elevation(b,pl[i],pl[i+1]),w=g.w
    b.face(g.at(0,base),g.at(w,base),c,null,tint(powder,.73))
    g.panel(0,base,w,l,shade,0,A.plaster,[0,0,w/3.3,l/3.3])
    for(let j=0;j<4;j++){
      const y=base+.641+j*l/4
      g.panel(.077,y,w-.154,2.035,brown,.028)
      g.panel(.138,y+.09,w-.276,1.874,0xcac9c2,.054,A.curtain,pane(i+j,j,4,4))
      if(near){
        g.lip(w*.5,y-.027,w+.014,.102,.136,powder,.015,true)
        g.panel(.067,y+1.414,w-.131,.07,brown,.082)
        g.panel(w*.5-.028,y,.056,2.044,brown,.082)
        g.lip(w-.021,y+1.104,.126,2.801,.094,powder,.024)
      }
    }
    for(const y of [base+.024,H-.443,H-.16])g.lip(w*.5,y,w+.032,.163,.147,powder,.018,true)
    if(!turret)b.face(g.at(0,H),g.at(w,H),f.at(u,H+2.041,-.417),null,roof,A.oxidized)
  }
  if(turret){
    const [x,z]=f.pt(u,-.702)
    lathe(b,x,z,[[H-.193,r-.211],[H+.456,r-.209],[H+.761,r-.079],
      [H+.94,r-.077],[H+1.349,r-.335],[H+2.642,1.761],[H+3.043,1.471],
      [H+3.197,1.332],[H+3.861,.697],[H+4.198,.269],[H+4.628,.112],[H+4.664,0]],0x90745c,A.copper,12)
    b.post(x,H+4.576,z,1.211,.064,leadTone,6,.019)
    sphere(b,x,H+4.911,z,.133,.16,.133,brass,5)
    if(near)for(const d of [-1,1])f.line(u+d*1.521,H-.098,.897,u,H+4.287,-.487,.052,sill)
  }
}
const brown=0x583f35,leadTone=0x595353
function portico(b,f,u,near,w=2.531){
  const a=2.556,r=1.045
  f.arch(u,.019,w+.202,a+r,r,black,.046)
  f.arch(u,.023,w,a+r-.114,r-.038,0x584138,.073,A.oak,14,[0,0,1.034,1.605])
  f.voussoirs(u,a,w*.5+.033,r,.377,smoke,.264,13,A.dressed)
  if(near){
    for(const d of [-1,1]){
      const x=u+d*w*.25
      f.panel(x-.486,1.008,.972,1.366,0x9d9793,.091,A.arch,pane(d+2))
      f.lip(x,1.691,.063,1.484,.044,black,.119)
      f.lip(x,.521,.981,.722,.143,tint(brown,1.16),.025,true)
      f.line(u+.119*d,1.179,.241,u+.119*d,1.68,.241,.046,brass)
      f.lip(u+d*(w*.5+.197),a*.5,.404,a,.212,smoke,.053)
      f.lip(u+d*(w*.5+.209),a,.549,.236,.332,powder,.01,true)
    }
    for(const v of [-1,0,1]){
      const [x,z]=f.pt(u+v*.262,.349)
      sphere(b,x,a+r+.188-.098*Math.abs(v),z,.176,.175,.094,powder,4)
    }
    f.lip(u,a-.082,w+.073,.168,.135,brown,.037,true)
  }
}
function miljon(b,q,near){
  const grand=q.id===754232,west=q.id===56836
  const shade=grand?pink:west?0xf3cbad:0xebdcc5
  const side=grand?{2:{n:12},3:{n:19},4:{n:11}}:
    west?{0:{n:8},9:{n:11}}:{0:{n:8},1:{n:10}}
  row(b,q,near,{sides:side,wall:shade,base:4.268,trim:powder,tile:A.plaster,cover:0xd69674,
    roofTile:A.pantile,stone:0xf0cdac,style:1,width:.505,rise:(k,j)=>j===4?.266:0,relief:.086,
    balcony:(k,j,n,i)=>k===2&&j===3&&!grand,
    bay(b,f,w,near,i,h){
      const U=f.w*.5
      for(let j=0;j<6;j++)f.panel(0,.353+j*.652,w,.108,smoke,.026)
      if(grand&&i===3){
        const door=w*.502,nisse=w*.31
        portico(b,f,door,near,2.273)
        const z=door-2.139
        for(let j=0;j<6;j++){
          const x=(j+.5)*z/6,W=z/6-.591
          f.arch(x,.548,W,2.788,.885,black,.081)
          f.arch(x,.641,W-.179,2.619,.798,0xede0c4,.121,A.arch,10,pane(j,0,4))
          f.voussoirs(x,2.434,W/2,.894,.146,smoke,.253,9)
          if(near)f.lip(x,1.855,.074,2.452,.065,brown,.132,true)
        }
        f.sign(nisse,3.377,4.573,.572,'NISSES',clear,'#261e1b',.207,'bold',32)
        f.sign(door,3.997,.248,.232,'1','#223335',cream,.311,'bold',19)
        blade(b,f,nisse-1.228,2.684,1.332,.622,'NISSES','#3e2d1f',cream,near)
        for(let j=0;j<8;j++){
          const x=door+3.416+j*3.411
          casement(f,x,.981,1.833,2.325,near,smoke,.487,.063,j)
        }
        if(near)for(const d of [-2.197,2.197])sconce(b,f,door+d,2.659)
      }else if(grand&&i===4){
        frontage(f,.195,6.573,h-.381,'OASEN',near,{stock:'press',entry:.717})
        portico(b,f,w*.562,near)
        for(let j=0;j<8;j++)if(j!==3&&j!==4)casement(f,8.474+3.352*j,.842,1.896,2.407,near,smoke,.35,.066,j)
      }else{
        const n=round(w/3.198)
        for(let j=0;j<n;j++){
          const x=(j+.5)*w/n
          if(j===Math.floor(n*.459))portico(b,f,x,near,1.927)
          else casement(f,x,.883,1.736,2.437,near,smoke,.419,.072,j)
        }
      }
      f.lip(U,h-.437,w,.164,.217,sill,.049,true)
    },
    cap(b,f,H,i,near){
      const w=f.w,main=grand&&i===3,count=main?3:2
      for(let j=0;j<count;j++){
        const u=(j+.5)*w/count
        bow(b,f,u,4.311,H,near,shade,main?j===1:!j&&grand&&i===2)
      }
      if(near)for(let k=1;k<=count;k++){
        const u=k*w/(count+1)
        if(main&&k===2)continue
        f.box(u,H+2.664,.823,3.316,.816,brickColour,-3.994,A.bond,2.1)
        f.box(u,H+4.301,1.073,.241,1.069,slate,-3.994)
      }
    }
  })
}
const brickColour=0xdeaf95
export const easternRows={401672:office,580161:husaren,136694:husaren,
  754232:miljon,433561:miljon,56836:miljon}
export function readyEast(data,nav,claim,q){
  if(q.id===401672)officeFlags(data,nav,claim,q)
  if(q.id===580161){
    tables(data,nav,claim,q,'Gelato och vin',cafe=>{
      cafe(6,[3.812,6.737,15.791,18.836,22.129,25.253],[9.071,26.879],0xf1dfc1,[10.889,'GELATO'],green,1.719)
      cafe(4,[8.647,11.632,17.376,20.678],[6.688,22.687],0xb35349,[14.252,'MENY'],0x994832,1.534)
    })
  }
}

