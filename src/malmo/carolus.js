// Carolus, from the shopping entrances on Kattsundsgatan around the bend
// into the pedestrian square on Rundelsgatan. Stepped returns, a low mall
// deck and seven-storey wings all follow their own OSM edges.
import {from} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,pane} from './heritage.js'
import {streetDoor,nameplate} from './addresses.js'
import {sphere} from './detail.js'
import {frontage,storefront} from './retail.js'
import {fixture,table,blooms} from './streetcraft.js'

const {min,max,round,PI}=Math
const black=0x323331,mint=0x94b4a1,brown=0x996c54,clay=0x774f40,
  warm=0xd4c1a8,pale=0xe6dbca,clear='#00000000'
const palette=[0xacaaa1,0x93a3a4,0xcacbbc,0xb9c0bf,0x8e958e]
const broad=new Set([0,2,4,6,8,10,12,14,15,16,17,37,40,41,42,43,44,48,49,50,51,52,53,54,55])

function deck(b,q,near){
  b.extrude(q.ring,-.034,q.h+.034,0xa38e73,A.cast,4.1)
  b.surface(q.poly,q.h+.013,0x686967,A.roof,5.3)
  // Two long skylights over the passages and the lit food court atrium.
  for(const [x,z,a,w,d] of [[554.7,196,-.013,5.7,50],[529.06,274.3,0,33.11,9.33],[528.7,235.53,.036,41.1,3.8]]){
    b.box(x,5.143,z,w+.482,.356,d+.482,0x474648,a)
    b.box(x,5.356,z,w,.357,d,0x87a5a9,a)
    if(near){
      for(let j=1.5;j<w;j+=1.51){
        const [u,v]=from(x,z,a,j-w*.5,0)
        b.box(u,5.543,v,.075,.09,d,0x596760,a)
      }
      for(let j=1.5;j<d;j+=1.51){
        const [u,v]=from(x,z,a,0,j-d*.5)
        b.box(u,5.553,v,w,.07,.07,0x404547,a)
      }
    }
  }
}

function lodgia(b,f,u,y,w,near){
  const mintGlass=0x8aa59b
  f.lip(u,y,w,.154,.952,0xc2b59f,.034,true)
  f.panel(u-w*.5,y+.174,w,.661,mintGlass,.958,A.cast,[0,0,w/2,.67],.68)
  for(const y0 of [.129,.837,1.078])f.panel(u-w*.5,y+y0,w,.063,mint,.973)
  if(near){
    for(let i=0;i<4;i++)f.panel(u-w*.5+i*(w-.046)/3,y+.073,.046,1.024,mint,.984)
    for(const a of [u-w*.5,u+w*.5])
      b.wall(f.pt(a,.097),f.pt(a,.98),y+.066,.994,mintGlass,A.cast)
  }
}

function gate(f,u,w,near,title,under=false){
  f.panel(u-w/2,0,w,5.249,0x3e3833,.033,A.cast,[0,0,w*.5,1.51])
  const n=w>7?5:w>5?3:2
  for(let i=0;i<n;i++){
    const step=(w-.523)/n
    const a=u+(i-(n-1)*.5)*step
    const entry=n<=2||i===round((n-1)*.5)
    storefront(f,a,step-.024,3.289,null,near,{door:entry,stock:'counter',seed:i,frame:black})
  }
  for(const s of [-1,1])f.box(u+s*(w/2-.133),2.563,.251,5.124,.515,pale,.203,A.dressed)
  f.lip(u,3.359,w+.011,.18,1.526,0x3e413f,.093,true)
  if(near)for(const d of [-1,1])f.line(u+d*(w*.5-.607),4.97,.081,u+d*(w*.5-.607),3.466,1.427,.029,black)
  if(!under)f.sign(u,3.754,min(w-.286,6.913),.957,title,clear,'#faf9ef',.116,'bold',39)
  if(under){
    f.sign(u,2.733,min(w-.547,2.295),.434,'KV CAROLI','#3f423b','#eee3d7',.219,'bold',26)
    f.lip(u-2.731,2.821,1.341,.443,.106,0xcfc9b6,.268)
    f.sign(u-2.731,2.616,1.291,.419,'ICA','#ede6d9','#c0221b',.385,'bold',30)
  }
}

function lower(b,q,f,i,near){
  const w=f.w
  f.panel(0,-.05,w,5.402,0x8c7c69,.023,A.dressed,[0,0,w*.256,1.031])
  f.panel(0,-.05,w,.703,0x5c534e,.027,A.cast,[0,0,w/3,.21])
  f.lip(w*.5,5.451,w,.243,.421,0x897666,.04,true)
  if(i===51){
    const u=f.w-10.324
    frontage(f,.166,u-5.351,4.497,null,near,{entry:-1,stock:'counter',frame:black,seed:13})
    gate(f,u,10.031,near,'KV CAROLI',true)
    frontage(f,u+5.23,w-u-5.381,4.511,null,near,{entry:-1,stock:'press',seed:22})
    return
  }
  if(i===2){gate(f,w*.5,w-.04,near,'CAROLI');return}
  if(i===50){
    frontage(f,.169,w-.338,4.13,'Ambrosia',near,{stock:'bakery',bg:'#3f3026',fg:'#f0d7ae',awning:0x403832,seed:24})
    return
  }
  if(w<3.358)return
  if(i===0){
    frontage(f,w-6.351,6.182,4.13,'Kollektivkrogen',near,{stock:'counter',seed:7,frame:black,bg:'#313332',entry:.733})
  }
  const span=i===0?w-6.506:w
  const lbl=i===15?'Statens servicecenter':null
  const house=q.plates?.[i]?.[2]?.[0]
  if(w<5.4&&[6,10].includes(i)){
    for(let j=0;j<13;j++)f.panel(.117,.418+j*.21,w-.234,.192,0x484441,.033,A.oxidized)
    return
  }
  if(!house){
    frontage(f,.142,span-.284,4.237,lbl,near,{entry:lbl?.116:-1,stock:i===49?'bakery':i===44?'watch':i===42?'counter':i===53?'books':'office',seed:i*3})
  }else{
    const x=min(span-1.465,max(1.465,(1-house[0]*.001)*w))
    f.panel(x-1.26,.012,2.52,4.797,0x454239,.028,A.oak)
    streetDoor(f,x,.056,1.811,2.73,{trim:0x929082},house[1],false,i+5)
    for(const [left,right] of [[.157,x-1.473],[x+1.473,span-.157]]){
      if(right-left>2.667)frontage(f,left,right-left,4.263,null,near,{entry:-1,stock:i===4?'linen':'office',seed:i})
    }
  }
  if(near&&q.plates?.[i]?.[0]){
    const [name,side,,block]=q.plates[i]
    nameplate(f,{name,block,u:side?w-1.773:1.773,width:2.248},4.455)
  }
}

function arms(b,q,near){
  b.extrude(q.ring,-.08,q.h+.08,0x9a6f59,A.cast,3.1)
  b.surface(q.poly,q.h+.016,0x736e68,A.roof,5.5)
  const dy=(q.h-5.549)/6
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),w=f.w,outer=broad.has(i)
    if(outer)lower(b,q,f,i,near)
    if(w<3.3)continue
    const n=max(1,round(w/3.27)),step=w/n
    const cream=i<13||i>=40&&i<49
    const bl=i===51||i===53
    const balcony=outer&&w>13.5&&i!==15
    f.lip(w*.5,q.h-.285,w,.46,.294,0x54473e)
    for(let k=0;k<n;k++){
      const u=(k+.5)*step,has=balcony&&(k+1)%4===2
      const L=u-step/2
      f.panel(L,5.561,step,q.h-6,has?0x593e32:cream&&k%3===0?warm:k%2?brown:0x966d58,.039,A.cast,[0,0,1.058,4.21])
      if(outer&&near)f.panel(L,5.561,.069,q.h-6,0x654e3e,.091)
      for(let j=0;j<6;j++){
        const Y=5.644+dy*j
        const paneW=step*(has?.862:.712),paneH=has?2.16:1.486
        const y=Y+(has?.182:.854),l=u-paneW*.5
        const shade=palette[(i+2*k+3*j)%5]
        if(near&&outer)f.panel(l-.085,y-.082,paneW+.17,paneH+.163,0x342c28,.063)
        f.panel(l,y,paneW,paneH,shade,.081,A.curtain,pane(k+3*j,i+j,4,4))
        if(near&&outer){
          f.lip(u,y-.054,paneW+.268,.112,.156,cream?warm:clay,.048)
          f.panel(u-paneW*.149,y,.086,paneH,mint,.127)
        }
        if(has)lodgia(b,f,u,Y+.122,step-.11,near)
      }
    }
    if(bl){
      f.panel(.07,4.28,w-.14,1.161,0x51483e,.119,A.cast,[0,0,w/4.116,.43])
      const text=i===51?'CAROLI MATSALAR':'K V   C A R O L I'
      const x=i===51?w-10.577:w*.46
      f.sign(x,4.482,min(w-1.73,9.774),.862,text,clear,'#f3edde',.154,'bold',39)
    }
  }
  if(near)for(const [x,z,a] of [[483,273,0],[484,229,0],[513.2,213.8,PI/2],[535,162,0],[583,181,0],[585,304,0],[561.7,346,PI/2]]){
    b.box(x,q.h+.682,z,6.16,1.364,13.2,0x8d8986,a,A.cast)
    b.box(x,q.h+1.397,z,6.33,.121,13.468,0x616163,a)
  }
}

function lamps(b,x,z,a,near){
  const post=0x394244
  b.post(x,.014,z,3.691,.086,post,8,.066)
  if(near)b.post(x,.018,z,.321,.176,0x585a54,8,.137)
  for(const [d,h] of [[0,4.461],[-.512,3.882],[.512,3.882]]){
    const [u,v]=from(x,z,a,d,0)
    b.link([x,3.15,z],[u,h-.21,v],.041,post,5)
    b.post(u,h-.294,v,.068,.168,post,7,.139)
    sphere(b,u,h,v,.241,.261,.241,0xeee7d1,near?6:4)
  }
}

export function caroliSquare(data,nav,claim,q,add){
  const a=-.552
  const lights=[[592.26,249.431],[592.57,268.87],[483.587,325.597],[505.42,339.467],[524.027,351.342],[542.147,361.875]]
  const garden=[[590.857,241.235],[590.913,253.55],[591.608,264.5],[491.971,330.673],[496.22,333.394],[512.226,343.32],[531.76,356.604]]
  for(const [x,z] of lights)fixture(data,nav,q,x,z,a,.183,.183,4.409)
  for(const [x,z] of garden)add('tree',x,z,a,1.256,1.256,5.095,{corten:true,variety:1,pad:[2.944,3.11,.221,1]})
  for(const [x,z] of [[500.054,336.112],[502.029,337.347],[518.015,347.147],[520.283,348.692],[529.816,355.119],[593.032,236.217],[592.385,257.234]])
    add('bicycle_parking',x,z,a,1.65,1.52,1.1)
  const dining=[[546.1,357.695],[549.251,357.431],[552.411,357.307]]
  for(const [x,z] of dining)fixture(data,nav,q,x,z,.025,2.189,1.05,1.016)
  for(const x of [544.38,554.352])fixture(data,nav,q,x,357.599,.023,.723,2.154,.681)
  // The public-space scheme uses pink picnic furniture and low stone
  // seats among the trees. Leave both pedestrian centre lines free.
  const pink=0xd03578
  const seating=[[538.51,357.26,.025],[588.658,246.311,-PI/2],[588.554,260.281,-PI/2]]
  for(const [x,z,r] of seating){
    fixture(data,nav,q,x,z,r,1.911,.932,.855)
    for(const k of [-1,1])add('bench',...from(x,z,r,0,.974*k),k>0?r:r+PI,1.923,.441,.509,{picnic:true,paint:pink})
  }
  for(const [x,z,r] of [[592.244,241.251,PI/2],[592.264,253.421,PI/2],[518.7,366.07,a+PI]])
    add('bench',x,z,r,2.073,.695,.451,{ledge:true,pad:[2.689,1.221,.275]})
  const host={name:'Caroli · Rundelsgatan',x:537,z:296,l:480,r:599,t:233,d:371,get covered(){return q.covered}}
  claim(host,(b,_,near)=>{
    for(const [x,z,r] of seating){
      b.box(x,.805,z,1.914,.087,.941,pink,r,A.cast)
      for(const d of [-.657,.657]){
        const [u,v]=from(x,z,r,d,0)
        b.box(u,.405,v,.079,.815,.897,pink,r)
        if(near)b.box(u,.083,v,.088,.08,2.257,pink,r)
      }
    }
    for(const [x,z] of lights)lamps(b,x,z,a,near)
    for(const [i,[x,z]] of dining.entries())table(b,x,z,.025,i===1?0x6f4532:0,near,0xa4705a)
    if(near)for(const x of [544.38,554.352])blooms(b,x,357.599,PI/2+.023,2.14,.005,0xb55a80,0x565f50)
  },177,56)
}
// Rundelsgatan 14 and 14B. The red retail frontage wraps around the
// smaller angled bay at the west end, beside Rundelsparken.
function offices(b,q,near){
  const roundEnd=q.id===624576
  const shade=0x5b3930,brick=0xf2cabc,frame=0x4c4943,h=q.h
  b.extrude(q.ring,-.011,h+.011,brick,A.bond,3.8)
  b.surface(q.poly,h+.053,0x645e58,A.roof,3.4)
  for(const i of roundEnd?[0,1,2,4,5,6,7]:[1,2,3]){
    const f=front(b,q,i),w=f.w,n=max(1,round(w/2.34)),step=w/n
    const gate=i===1
    const entry=roundEnd?w*.415:w*.258
    f.lip(w*.5,.204,w+.016,.424,.092,0x9a8b7e,.014,true)
    f.lip(w*.5,h-.174,w+.083,.358,.155,frame,.025,true)
    f.lip(w*.5,3.62,w+.031,.156,.155,shade,.011,true)
    for(let k=0;k<n;k++){
      const u=(k+.5)*step,c=k===0||k===n-1
      for(let j=0;j<3;j++){
        const y=j*3.189+4.179
        const l=min(step*(roundEnd?.605:.683),1.862)
        f.panel(u-l/2-.078,y-.063,l+.156,1.976,shade,.018)
        f.panel(u-l/2,y,l,1.852,0x9fabad,.026,A.curtain,pane(k,j+1,4,4))
        if(near){
          f.lip(u,y-.023,l+.184,.077,.172,pale,.023,true)
          f.lip(u+.118*l,y+.941,.069,1.864,.064,frame,.031)
          f.lip(u,y+1.336,l,.047,.069,frame,.031,true)
          for(const d of [-1,1])f.lip(u+d*(l*.5+.064),y+.92,.113,2.104,.097,0x9b5039,.034)
        }
      }
      if(near&&c)f.lip(k===0?.092:w-.092,8.35,.174,9.273,.114,0x8c5142,.018,true)
    }
    const bdw=roundEnd?.196:.297
    if(gate){
      const u=entry
      for(const [x,L] of [[bdw,u-bdw-1.727],[u+1.727,w-u-1.727-bdw]]){
        if(L>1.3)frontage(f,x,L,3.363,null,near,{entry:-1,step:3.093,stock:'office',frame})
      }
      storefront(f,u,2.92,3.526,null,near,{door:true,entry:true,stock:'office',frame})
      f.lip(u,3.359,3.951,.221,1.383,0x524e4b,.043,true)
      f.sign(u,2.765,1.098,.383,roundEnd?'14 B':'14','#292c28','#ede4d9',.343,'bold',27)
      if(!roundEnd&&near)nameplate(f,{u:w-2.053,width:2.796,name:'Rundelsgatan',block:'Rundelen'},3.846)
      if(near)for(const d of [-1.218,1.218])f.line(u+d,3.438,1.285,u+d,4.087,.15,.021,frame)
    }else{
      frontage(f,bdw,w-2*bdw,3.366,null,near,{entry:-1,step:3.211,stock:i===3?'office':'fashion',frame})
    }
  }
}
export const carolus={557540:arms,544316:deck,997094:offices,624576:offices}
