// Exposed platforms of Malmö C. All dimensions in the old station's
// orthogonal drawing frame. m increases east down the tracks, x to the canal.
// Coordinates are converted once into the same local datum as the district.
import {es,bearing,xz} from './places.js'
import {A} from './materials.js'
import {elevation,frustum,ridge} from './detail.js'
import {clock,casement,awningDoor} from './heritage.js'
import {from,tint} from '../stockholm/geometry.js'
const {abs,min,max,cos,sin,PI,hypot,atan2,round,floor}=Math
const black=0x202426,iron=0x404547,zinc=0x9ca6a6,girder=0xa63829,
  sand=0xe6d6b7,plaster=0xf5e7cc,red=0xc84434,white=0xf9f7e8,amber=0xfad262,
  blue=0x1b3754,roof=0x494842,gray=0x827d72,olive=0x686b55
const loc=(x,m)=>es(x,-m)
const pos=(x,y,m)=>{const [u,v]=loc(x,m);return [u,y,v]}
const section=(b,x,m,u,d)=>elevation(b,loc(x,m),loc(u,d))
const girth=(b,x,y,m,w,h,d,c,mat,scale)=>b.box(...pos(x,y,m),w,h,d,c,-bearing,mat,scale)
function support(b,x,y,m,h,r,c,n=6,R=r){
  b.post(...pos(x,y,m),h,r,c,n,R)
}
function truncate(nav,x,m,w,d,H){
  nav.block(...loc(x,m),w,d,-bearing,H)
}
function chunk(claim,name,x,m,w,d,build,lod=274,radius=66){
  const [u,v]=loc(x,m)
  const halfX=(abs(sin(bearing))*d+abs(cos(bearing))*w)*.5
  const halfZ=(abs(sin(bearing))*w+abs(cos(bearing))*d)*.5
  claim({name,x:u,z:v,l:u-halfX,r:u+halfX,t:v-halfZ,d:v+halfZ},build,lod,radius)
}
const span=17.9,axes=[-43.1,-25.2,-7.3,10.6]
function ribs(b,q,near){
  // The roof is owned by station-massing.js. Add only the open end arches
  // and the regularly spaced iron frames directly below its four vaults.
  for(const axis of axes){
    const W=span*.5
    for(let i=0;i<=(near?11:0);i++){
      const m=224.82-i*12.18
      const shade=i===0?red:girder
      const point=(k,dy=0)=>{
        const x=(k/7-1)*W
        return pos(axis+x,7.843+3.377*(1-(x/W)**2)+dy,m)
      }
      for(let j=0;j<14;j++){
        const s=point(j),t=point(j+1)
        const offset=i===0?-.387:-.264
        b.face(s,t,point(j+1,offset),point(j,offset),shade)
        if(near){
          // Lower chord, small steel diagonals and a top seat.
          const h=point(j,-.714),l=point(j+1,-.714)
          b.link(h,l,.065,shade,4)
          if(!i||j%2===0)b.link(j%2?h:l,j%2?t:s,.043,shade,4)
        }
      }
      if(!i){
        for(const x of [axis-W,axis+W]){
          support(b,x,.012,m,7.988,.238,girder,6,.165)
          support(b,x,.016,m,.904,.348,iron)
        }
        girth(b,axis,7.797,m,span,.226,.286,red)
        if(near)for(const d of [-1,1]){
          b.link(pos(axis+d*(W-.27),5.876,m),pos(axis+d*(W-2.476),7.779,m),.16,red,4)
        }
      }
    }
    const rear=section(b,axis+W,73.452,axis-W,73.452)
    rear.panel(0,.07,span,7.912,0xbec4b8,.026,A.curtain,[0,0,2.1,.572])
    for(let j=0;j<6;j++){
      const u=(j+.5)*span/6
      rear.lip(u,3.349,span/6,.102,.382,iron)
      if(j===2||j===3)awningDoor(rear,u,2.743,.04,3.127,null,near,iron)
      if(near)rear.box(u-span/12,3.963,.145,7.897,.184,black,.351)
    }
    rear.lip(W,3.843,span,.738,.44,blue,.057,true)
    rear.sign(W,3.528,5.485,.592,'MALMÖ C','#142c42','#fffbea',.512,'bold',32)
    if(near){
      clock(rear,W,5.827,.891,.492,black,white,iron)
      for(const d of [-1,1]){
        const center=W+3.414*d
        rear.panel(center-1.833,4.677,3.666,2.376,black,.446)
        rear.sign(center,6.553,3.471,.361,d===1?'Ankomster':'Avgångar','#152934','#d7ecf6',.476,'bold',22)
        for(let i=0;i<7;i++){
          const y=4.874+i*.231
          rear.panel(center-1.611,y,.492,.074,amber,.481)
          rear.panel(center-.904,y,1.26+.113*(i%4),.072,0xd4e7e8,.481)
          rear.panel(center+.913,y,.336,.073,amber,.481)
          rear.panel(center+1.391,y,.163,.084,white,.481)
        }
      }
    }
  }
}

function trackSigns(b,m,x,id,near,third){
  const f=section(b,x-1.242,m,x+1.242,m)
  const behind=section(b,x+1.242,m,x-1.242,m)
  const W=2.484
  support(b,x,.021,m,4.612,.079,lead,6)
  girth(b,x,3.708,m,W,1.359,.161,blue)
  for(const side of [f,behind]){
    side.sign(W/2,3.242,2.341,.889,id,'#0c2940','#ffffff',.095,'bold',36)
    if(!near)continue
    for(const y of [3.19,4.247])side.lip(W/2,y,W,.041,.108,0xc0d8dd)
  }
  if(third)for(const s of [-1,1]){
    const corner=x+1.3*s
    b.link(pos(x,4.321,m),pos(corner,4.742,m),.065,zinc)
    girth(b,corner,4.761,m,.441,.098,.761,white)
  }
}
const lead=0x626363
const platforms=[[-42.888,'5'],[-24.55,'6    7'],[-7.43,'8    9'],[10.376,'10']]
function furniture(b,q,near){
  for(const [x,id] of platforms){
    for(const m of [91.483,159.326,221.681]){
      trackSigns(b,m,x,id,near,false)
    }
    if(!near)continue
    for(let j=0;j<8;j++){
      const m=93.736+j*17.588
      girth(b,x,5.857,m,.284,.121,5.819,black)
      girth(b,x,5.794,m,.212,.048,5.416,white)
      for(const s of [-1,1])support(b,x,5.853,m+2.67*s,5.035,.035,zinc,4)
    }
  }
  // Existing mapped benches and litter bins are still interactive.
  for(const [x,m] of [[-25.3,93],[-7.3,153.4],[10.2,189.5]]){
    const f=section(b,x-1.415,m,x+1.415,m)
    const rear=section(b,x+1.415,m,x-1.415,m)
    const h=4.872
    girth(b,x,h,m,2.83,1.222,.314,black)
    for(const s of [-1,1])support(b,x+.978*s,h+.618,m,5.171,.043,lead,4)
    if(near)for(const p of [f,rear]){
      clock(p,.693,h,.493,.181,black,white,black)
      p.panel(1.245,h-.463,1.403,.923,blue,.183)
      for(let k=0;k<4;k++){
        p.panel(1.358,h-.351+k*.211,.718,.066,k?0xa9d2ec:0xffae33,.196)
        p.panel(2.243,h-.351+k*.211,.281,.066,white,.196)
      }
    }
  }
}

const pole=0x6a6d68
function hangers(b,m,near){
  const y=7.837
  const ends=m>358?[-54,43]:[-48,18.3]
  const [a,c]=ends,W=c-a
  for(const x of ends){
    girth(b,x,4.012,m,.289,8.018,.342,pole)
    girth(b,x,.449,m,.514,.894,.56,gray)
  }
  girth(b,(a+c)*.5,y,m,W,.127,.236,pole)
  girth(b,(a+c)*.5,y-.83,m,W,.099,.136,pole)
  if(near){
    const count=Math.ceil(W/1.211)
    for(let j=0;j<count;j++){
      const v=a+j*W/count
      b.link(pos(v,y-(j%2)*.83,m),pos(v+W/count,y-((j+1)%2)*.83,m),.036,pole,4)
    }
  }
}

const cars={
  skane:{body:0x6d4797,waist:0x422f78,face:0x312c62,door:0xd9d3df,roof:0x817e8d,id:'Pågatågen'},
  silver:{body:0xd6d5ca,waist:0x61717a,face:0x484449,door:0xc83536,roof:0x78797e,id:'Öresundståg'}
}
function cab(b,X,m,d,model,near){
  // Rounded cross sections through the shoulder, glazing and low nose.
  const continental=model===cars.silver
  const p=(x,y,z)=>pos(X+x*d,y,m-z*d)
  function lamp(x,y,z,c){
    for(let i=0;i<8;i++){
      const dot=t=>p(x+.082*cos(t),y+.082*sin(t),z)
      b.face(p(x,y,z),dot(i*PI/4),dot((i+1)*PI/4),null,c)
    }
  }
  const sections=continental?[
    [-.03,1.486,.779,4.118],[.435,1.476,.798,4.031],[.714,1.408,.812,3.966],
    [.986,1.352,.859,3.852],[1.146,1.28,.914,3.728]
  ]:[
    [-.036,1.494,.773,4.128],[.66,1.485,.767,4.098],[1.137,1.449,.789,4.059],
    [1.672,1.411,.834,3.924],[2.015,1.33,.872,3.606],[2.312,1.282,.898,3.127],
    [2.632,1.213,.918,2.638],[2.776,1.158,.929,2.421],[2.884,1.077,.947,2.119],
    [2.959,.887,.989,1.676],[2.992,.739,1.024,1.334]
  ]
  const poly=([z,w,y,h])=>{
    const H=h-y
    const a=continental?.935:.839
    return [[-.735,0],[-.915,.044],[-.987,.129],[-1,.414],[-.994,.755],[-.97,.863],
      [-a,.968],[-.463,.997],[.463,.997],[a,.968],[.97,.863],[.994,.755],
      [1,.414],[.987,.129],[.915,.044],[.735,0]].map(([u,v])=>p(u*w,y+v*H,z))
  }
  let prev=poly(sections[0])
  for(let i=1;i<sections.length;i++){
    const ring=poly(sections[i])
    for(let j=0;j<16;j++){
      const l=(j+1)%16
      const center=abs(j-7)
      const col=continental&&i>1?black:j===15?iron:
        center<=1&&i>=4&&i<8?0x192934:center>4?model.waist:
        (center===3||center===4)&&i<=2?model.face:model.body
      b.face(prev[j],prev[l],ring[l],ring[j],col)
    }
    prev=ring
  }
  for(let j=1;j<15;j++)b.face(prev[0],prev[j],prev[j+1],null,continental?black:model.waist)
  if(continental){
    // Wide dark end diaphragm, narrow cab door and twin driving panes.
    girth(b,X,2.347,m-1.128*d,2.381,2.639,.149,black)
    girth(b,X,2.371,m-1.216*d,1.056,2.441,.122,0x697074)
    girth(b,X,2.936,m-1.287*d,.881,1.117,.044,0x192b34)
    for(const s of [-1,1]){
      const x=X+s*.852
      girth(b,x,2.924,m-1.213*d,.533,.938,.083,0x39464a)
      girth(b,x,2.92,m-1.262*d,.442,.828,.036,0x273b4a)
      girth(b,x,1.611,m-1.228*d,.534,.369,.115,0x404141)
      for(const t of [-1,1]){
        lamp(s*.852+t*.115,1.621,1.308,d>0?white:red)
      }
    }
  }else{
    const wind=[
      [1.702,3.954,.863],[2.092,3.612,1.024],[2.398,3.129,1.038],
      [2.719,2.654,.971],[2.839,2.443,.888]
    ]
    for(let i=1;i<wind.length;i++){
      const [m1,h1,w1]=wind[i-1],[m2,h2,w2]=wind[i]
      b.face(p(-w1,h1,m1),p(w1,h1,m1),p(w2,h2,m2),p(-w2,h2,m2),0x182634)
      if(i>1)b.face(p(.94*w1,h1,m1+.015),p(-.94*w1,h1,m1+.015),
        p(-.94*w2,h2,m2+.015),p(.94*w2,h2,m2+.015),0x75889d,'glass')
    }
    if(near){
      const f=section(b,X-d,m-2.117*d,X+d,m-2.117*d)
      f.sign(1,3.59,1.364,.277,d===1?'Malmö C':'Lund C','#101619','#feda88',.166,'bold',19)
      b.link(p(-.569,2.518,2.861),p(.644,2.709,2.741),.031,black,4)
      b.link(p(.329,2.432,2.872),p(.595,2.729,2.711),.037,black,4)
    }
    for(const s of [-1,1]){
      const left=.494*s,right=1.044*s
      b.face(p(left,1.932,2.964),p(right,2.071,2.902),
        p(right,2.402,2.79),p(left,2.13,2.929),0x252327)
      for(let j=0;j<2;j++){
        const x=s*(.646+j*.209)
        lamp(x,2.054+j*.079,2.967-j*.026,d>0?white:red)
      }
    }
  }
  girth(b,X,.905,m-(continental?1.27:2.899)*d,.734,.336,.479,black)
  girth(b,X,.948,m-(continental?1.523:3.164)*d,.418,.206,.091,iron)
}

function train(b,X,m,model,near){
  // Stationary units only. No change to schedules, driving or cash.
  const continental=model===cars.silver
  const n=continental?3:4,L=continental?23.622:17.456
  for(let j=0;j<n;j++){
    const s=m+j*L,t=m+(j+1)*L
    const a=3.012-(continental?1.748:0)
    const head=j===0?s+a:s+.147
    const tail=j===n-1?t-a:t-.147
    const d=tail-head
    const center=(head+tail)*.5
    girth(b,X,2.426,center,2.981,3.319,d,model.body)
    girth(b,X,.602,center,2.532,.361,d,iron)
    girth(b,X,4.104,center,2.44,.222,d,model.roof)
    girth(b,X,4.303,center,2.221,.342,d*.498,0x64636a,A.cast)
    if(j===0)cab(b,X,head,1,model,near)
    if(j===n-1)cab(b,X,tail,-1,model,near)
    if(j>0)girth(b,X,2.232,s,2.841,3.331,.304,black)
    for(const dir of [-1,1]){
      const x=X+dir*1.491
      const f=section(b,x,dir>0?head:tail,x,dir>0?tail:head)
      const w=f.w
      f.panel(0,.788,w,.283,model.waist,.01)
      f.panel(0,2.107,w,1.506,model.face,.01)
      f.panel(0,3.876,w,.215,model.waist,.011)
      const bays=continental?10:8,W=w/bays
      for(let k=0;k<bays;k++){
        const door=k===1||k===bays-2
        const u=(k+.5)*W
        if(door){
          f.panel(u-.753,.944,1.506,2.814,black,.023)
          for(const y of [-.357,.357]){
            f.panel(u+y-.336,1.032,.672,2.616,model.door,.036)
            f.panel(u+y-.254,2.123,.508,1.219,0x243841,.058,A.reflection)
          }
          if(near){
            f.lip(u,.923,1.709,.108,.103,gray)
            f.panel(u+.817,1.718,.118,.181,amber,.028)
            f.panel(u+.841,1.771,.077,.077,0x479345,.032)
          }
        }else{
          f.panel(u-.47*W,2.149,W*.94,1.395,black,.027)
          f.panel(u-.441*W,2.231,W*.882,1.229,0x788589,.042,A.reflection)
          if(near){
            f.panel(u-.42*W,3.135,W*.84,.03,0xb7c7c5,.054)
            f.panel(u-.41*W,2.276,W*.82,1.183,0xafbcc3,.067,'glass')
          }
        }
      }
      if(near){
        f.sign(w*.5,1.291,3.219,.432,model.id,'#00000000',continental?'#26303b':'#f9f8ee',.016,'bold',27)
        if(continental)f.panel(w*.5+2.335,3.642,.467,.116,0x689244,.016)
        if(j>0&&j<n-1)f.sign(w*.428,3.015,2.194,.392,'Malmö C','#26282e','#ffd466',.094,'bold',20)
      }
    }
    for(const v of [head+1.246,tail-1.246]){
      girth(b,X,.458,v,2.667,.454,2.288,black)
      if(near)for(const d of [-.677,.677]){
        b.link(pos(X-1.386,.435,v+d),pos(X+1.386,.435,v+d),.404,0x35312e,10)
      }
    }
    if(j===1&&near){
      const offset=tail-4.1
      for(const q of [-1,1]){
        const x=X+.479*q
        b.link(pos(x,4.278,offset),pos(x,4.942,offset+1.765),.056,lead)
        b.link(pos(x,4.942,offset+1.765),pos(x,5.697,offset+.17),.041,black)
      }
      girth(b,X,5.684,offset+.172,1.602,.065,.258,black)
    }
  }
}
function busRoof(b,q,near){
  // Mapped double canopy east of Centralplan, way 328037285.
  for(const [x,w,end] of [[25.505,7.411,264.418],[39.641,5.433,265.292]]){
    const L=end-182.672
    const center=(182.672+end)*.5
    girth(b,x,5.111,center,w,.169,L,0x9caead,A.curtain,3.48)
    for(const d of [-1,1])girth(b,x+d*w*.496,5.106,center,.128,.462,L,lead)
    for(let i=0;i<10;i++){
      const m=186.923+i*8.199
      const post=x-w*.173
      girth(b,post,2.582,m,.22,5.134,.25,iron)
      girth(b,x,4.959,m,w,.247,.184,iron)
      if(near){
        girth(b,post,.467,m,.441,.931,.433,gray)
        girth(b,x+.311,4.761,m,1.778,.106,.161,white)
        for(const s of [-1,1])b.link(pos(post,3.827,m),pos(post+s*1.632,4.883,m),.09,lead,5)
      }
    }
    if(near){
      for(let i=-1;i<2;i++)girth(b,x+i*w*.236,4.976,center,.111,.106,L,0xb6b8ad)
      for(let i=0;i<39;i++)girth(b,x,4.853,182.832+2.111*i,w,.093,.083,zinc)
    }
  }
}
function electro(b,q,near){
  for(const m of [237.492,275.423,313.354,351.285,389.216,427.147])hangers(b,m,near)
  // Pick up each contact wire from the actual mapped centreline. Avoid
  // a box or a new draw for every sleeper. Track beds are baked into the
  // route mesh and use the same local alignment for the two steel rails.
  for(const line of q.tracks){
    for(let k=1;k<line.length;k++){
      const a=line[k-1],c=line[k]
      const [x,z]=xz(...a),[u,v]=xz(...c)
      const length=hypot(u-x,v-z)
      if(length<.1)continue
      const start=[a[0],5.748,a[1]],end=[c[0],5.748,c[1]]
      b.link(start,end,.028,pole,4)
      if(near){
        const N=Math.ceil(length/18.79)
        const f=elevation(b,a,c)
        for(let i=0;i<N;i++){
          const m=f.w*(i+.5)/N
          b.link(f.at(m,5.746),f.at(m,6.574),.022,black,4)
          b.link(f.at(m-.5*f.w/N,6.961),f.at(m,6.574),.021,iron,4)
          b.link(f.at(m+.5*f.w/N,6.961),f.at(m,6.574),.021,iron,4)
        }
      }
    }
  }
}


function annex(b,q,near){
  // At Centralplan the old renderer owns the tower and an eight-metre
  // masonry return. Keep both. Follow the setbacks and raised hipped ends
  // of OSM parts 941081398/399/405 rather than a single long ridge.
  const canal=x=>31.173+.00537*(x-73)
  // The older white infill behind the restored range reaches x=31.65.
  // Align the skin with both hip returns; keep the two upper bays visible.
  const canalFace=m=>max(canal(m)+.194,31.689+.00547*(m-78))
  const wall=(lo,hi)=>section(b,canalFace(lo),lo,canalFace(hi),hi)
  const pitch=PI*.5-bearing
  const back=section(b,20.708,180,20.008,73)
  const brick=0xe6b3a5
  function facade(f,steps,door,c,H=8,material=A.plaster){
    const W=f.w,high=H>9
    f.panel(0,-.071,W,H+.071,c,.035,material,[0,0,W/4.5,H/4.381])
    f.panel(0,-.049,W,.874,0x928779,.055,A.dressed,[0,0,W/2.692,.316])
    f.lip(W*.5,H-.258,W+.277,.196,.183,sand,.063,true)
    f.lip(W*.5,H-.077,W+.412,.149,.257,iron,.041)
    f.lip(W*.5,4.561,W,.117,.123,0xd0bda5,.021)
    const s=W/steps
    for(let i=0;i<steps;i++){
      const u=(i+.5)*s,entry=door.includes(i)
      if(entry){
        awningDoor(f,u,min(2.517,s*.79),.078,3.546,null,near,0x3c3934)
        f.lip(u,3.814,s*.889,.22,.587,iron,.043,true)
        // The small front plates face the concourse tenants. Unnamed
        // bays remain unlabelled, rather than a row of duplicate signs.
        const m=-xz(...f.pt(u))[1]
        const plate=m<91?['7-Eleven','#1c5937','#fff8de']:m>119&&m<128?
          ['GENETOR','#211c17','#e6ce9f']:m>131&&m<137?['10','#283b36','#faf8ea']:null
        if(plate){
          const [name,bg,fg]=plate
          f.sign(u,3.927,name==='10'?.511:s*.712,.456,name,bg,fg,.139,'bold',33)
        }
      }else{
        casement(f,u,1.128,min(1.812,s*.611),2.864,near,0xe2d6c6,high?.337:.177,.064,i)
      }
      if(high){
        casement(f,u,5.632,min(1.681,s*.544),2.587,near,0xf5ebd7,.172,.066,i+1,1)
        if(near){
          f.lip(u,8.336,s*.629,.117,.194,0xe3d3b6)
          f.lip(u,5.594,s*.67,.123,.216,0x9b9489)
          f.lip(u,9.253,s*.49,.281,.115,0xe9dcc9)
        }
      }else if(near){
        casement(f,u,5.285,min(1.472,s*.49),1.37,near,0xd7c6ae,0,.066,i+3)
      }
      if(near&&(i===0||i===steps-1)){
        const x=i===0?.194:W-.194
        f.box(x,H*.5,.34,H-.239,.184,0xd0bca7,.168,A.dressed)
      }
    }
  }
  facade(wall(78.175,90.864),4,[3],plaster)
  for(const [x,m] of [[25.654,96.463],[25.971,135.397]]){
    girth(b,x,9.331,m,11.947,3.272,11.233,plaster,A.plaster,4.525)
    frustum(b,...loc(x,m),12.597,11.79,-bearing,10.974,2.088,.114,.114,roof,A.roof)
    facade(wall(m-5.599,m+5.599),3,[1],plaster,10.998)
    if(near){
      const cross=wall(m-5.599,m+5.599)
      cross.lip(5.599,5.036,11.225,.339,.222,0xdcceb2)
      cross.lip(5.599,10.28,11.461,.216,.278,sand)
      for(let j=0;j<21;j++)cross.box(.258+j*.536,10.109,.162,.179,.149,plaster,.206)
    }
  }
  girth(b,25.89,8.867,115.91,11.954,2.343,28.228,plaster,A.plaster)
  facade(wall(102.062,129.798),8,[1,6],0xf1e3cc,10.062)
  ridge(b,...loc(25.89,115.936),29.297,12.192,pitch,10.09,2.032,roof,plaster,A.roof,.326)
  facade(wall(141.008,153.4),3,[1],plaster)
  facade(wall(153.4,168),4,[3],brick,8,A.bond)
  facade(section(b,44,169,44,180),3,[],brick,8,A.bond)
  facade(section(b,44,180,20.704,180),7,[2,5],brick,8,A.bond)
  facade(section(b,32,168,44,169),3,[1],brick,8,A.bond)
  facade(back,32,[3,12,24,30],0xe9d5b9)
  // Low gables meet the legacy eave. Stay clear of its original roof at
  // y=8 instead of lowering the attached station or altering its lifts.
  ridge(b,...loc(25.435,85.312),13.461,11.731,pitch,8.047,1.731,roof,plaster,A.roof,3.377)
  ridge(b,...loc(26.277,155.188),31.297,12.064,pitch,8.035,1.786,roof,plaster,A.roof,3.062)
  ridge(b,...loc(32.337,174.388),24.051,12.129,-bearing,8.091,1.938,roof,brick,A.roof,1.218)
  for(const [x,m,H] of [[25,105,12.4],[26,126,12.819],[27,154,10.514],[32,175,10.947]]){
    girth(b,x,H-1.153,m,1.246,2.266,.936,plaster,A.plaster)
    girth(b,x,H,m,1.376,.193,1.024,lead)
  }
}

function stops(b,q,near){
  for(const [m,w] of [[89.1,6],[210.403,1]]){
    for(const x of w===1?[14.629]:[-38.087,-30.452,-19.712,-12.223,-2.433,5.292]){
      girth(b,x,.923,m,2.107,.351,.353,red)
      for(const d of [-1,1]){
        girth(b,x+.732*d,.588,m,.162,.956,.203,lead)
        girth(b,x+.743*d,.939,m+.219,.362,.377,.269,black)
        if(near){
          girth(b,x+.539*d,.935,m-.187,.49,.229,.086,white)
          b.link(pos(x+.73*d,.827,m),pos(x+.73*d,.148,m+1.548),.109,iron,4)
        }
      }
    }
  }
}

export function terminus(data,nav,claim){
  // Public platforms remain continuous towards the buffers. The rails
  // are not pedestrian shortcuts through the station or the depot.
  for(const p of data.ground.rail)nav.insert(p,-.04,.316,'track')
  nav.insert([[[20.006,73],[31.224,73],[31.73,78.175],[32.207,168],[44,169],[44,180],[20.706,180]].map(p=>loc(...p))],0,8,'station')
  // Leave the covered passage between the shed and the bus bays at its
  // mapped position. Close off only the back wall of the original hall.
  // Include the 44 cm projecting jambs in the orbit guard.
  truncate(nav,-16.46,73.677,72.944,.647,7.983)
  for(const axis of axes){
    for(let j=0;j<=11;j++){
      const m=224.82-j*12.18
      for(const d of [-1,1]){
        const x=axis+d*(span*.5-(j?.25:0))
        if(j&&(x>=19&&m>180||m<88&&x> -16))continue
        truncate(nav,x,m,j?.294:.398,j?.316:.394,7.981)
      }
    }
  }
  for(const [x] of platforms){
    for(const m of [91.483,159.326,221.681])truncate(nav,x,m,.189,.189,4.661)
  }
  for(const [x,w] of [[25.505,7.411],[39.641,5.433]]){
    for(let i=0;i<10;i++)truncate(nav,x-w*.173,186.923+i*8.199,.295,.316,5.22)
  }
  for(const m of [237.492,275.423,313.354,351.285,389.216,427.147]){
    for(const x of m>358?[-54,43]:[-48,18.3])truncate(nav,x,m,.392,.424,7.977)
  }
  for(let i=0;i<11;i++){
    const m=69+67.3*(i+.5)/11
    truncate(nav,47.61-.0092*(m-69),m,.264,.272,3.182)
    if(i!==2&&i!==5&&i!==8)truncate(nav,47.61-.0092*(m-69),m,.143,4.027,2.339)
  }
  for(const m of [80.61,101.774,127.581])truncate(nav,47.61-.0092*(m-69),m,.493,.811,1.982)
  chunk(claim,'Centralplan C • E',47.3,103,7,67,canopy,274,58)
  platformEdges(data,claim)
  chunk(claim,'Centralplan • södra längan',32,130,24,105,annex,507,75)
  chunk(claim,'Banhallen',-16.5,149,74,152,ribs,401,42)
  chunk(claim,'Spår 5–10',-16.5,154,64,145,furniture,161,13)
  chunk(claim,'Östra taken',32,223,23,85,busRoof,301,37)
  chunk(claim,'Stoppbockar',-18,148,60,125,stops,119,16)
  for(const [x,m,c] of [[-19.665,104.64,cars.skane],[5.344,122.34,cars.silver],[15.021,217.2,cars.skane]]){
    chunk(claim,c.id,x,m+35,3.2,71,(b,q,near)=>train(b,x,m,c,near),311,58)
  }
  const tracks=[]
  for(const line of data.rails){
    // Clip these low station wires to the open approach. Keep the actual
    // rail vertices through the bend at the far end of each platform.
    for(let j=1;j<line.length;j++){
      const a=line[j-1],b=line[j]
      const [x,z]=xz(...a),[u,v]=xz(...b)
      if(min(x,u)< -48||max(x,u)>45||max(z,v)<-431||min(z,v)>-84)continue
      const at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
      const on=q=>q< -431?(-431-z)/(v-z):q> -84?(-84-z)/(v-z):q===z?0:1
      tracks.push([at(on(z)),at(on(v))])
    }
  }
  chunk(claim,'Kontaktledning',-5,257,100,352,(b,q,n)=>electro(b,{tracks},n),241,6)
}


// The second island (C/E) is outside the Builder Kit infill strip.
// Terminate the roof and every footing on OSM way 189255290. Nothing
// touches the reserved opening around the original station shelters.
function canopy(b,q,near){
  const n=11,w=6.294
  const p=m=>47.61-.0092*(m-69)
  const back=loc(p(69),69),end=loc(p(136.3),136.3)
  const f=elevation(b,back,end),L=f.w
  const green=0x203e36,matte=0x3e5553
  const pt=(s,m)=>f.at(m,3.319+.011*abs(s),s)
  f.box(L*.5,3.327,L,.108,w,0x899e9b,0,A.curtain,3.713)
  for(const s of [-1,1]){
    f.box(L*.5,3.308,L+.084,.28,.117,green,s*w*.5)
    f.box(L*.5,3.412,L+.093,.057,.134,0xc0c2b9,s*w*.5)
    f.box(L*.5,3.068,L,.093,.149,matte,s*.938)
  }
  for(let i=0;i<n;i++){
    const u=L*(i+.5)/n
    f.box(u,1.609,.213,3.218,.249,green,0)
    f.box(u,.197,.306,.394,.337,lead,0)
    f.box(u,3.122,.193,.173,w,green,0)
    if(!near)continue
    for(const s of [-1,1]){
      b.link(f.at(u,2.447,0),pt(s*1.478,u),.053,green,5)
      f.box(u,3.008,2.319,.072,.118,white,s*.938)
      f.box(u+1.528,3.226,.074,.137,w,zinc,0)
      f.box(u-1.528,3.226,.074,.137,w,zinc,0)
    }
    if(i===2||i===7){
      for(const s of [-1,1]){
        const face=s===1?f:elevation(b,end,back)
        const y=s===1?u:L-u
        face.box(y,2.713,2.354,.504,.122,black,1.141)
        face.sign(y,2.532,2.246,.367,s===1?'Malmö C   •   E':'Malmö C   •   C','#0d2726','#f5e59f',1.208,'bold',27)
        for(const t of [-1,1])face.box(y+t*.91,3.05,.063,.331,.077,black,1.154)
      }
    }
    if(i===2||i===5||i===8)continue
    f.panel(u-1.993,.203,3.985,2.118,0xadcebb,-.024,'glass')
    for(const y of [.196,2.339,1.086])f.box(u,y,4.027,.058,.094,green,.02)
    for(const t of [-1,1]){
      f.box(u+2.012*t,1.201,.067,2.333,.091,green,0)
      for(let j=0;j<7;j++)f.panel(u+t*(.21+j*.271),1.164,.097,.022,white,.027)
    }
  }
  for(const m of [80.61,101.774,127.581]){
    const x=p(m)
    for(const s of [-1,1]){
      const u=x+.091*s
      const face=section(b,u,m-.975*s,u,m+.975*s)
      face.box(.975,1.467,.824,1.056,.098,black,.091)
      face.panel(.592,.969,.77,.988,white,.153)
      face.sign(.975,1.802,.733,.129,'Malmö C','#14483a','#fffce4',.162,'bold',23)
      for(let i=0;i<9;i++)face.panel(.647,1.109+.067*i,.581-.057*(i%3),.019,i%4?lead:green,.17)
    }
  }
}

function edgeWork(b,q,near){
  for(const [a,c,s] of q.stops){
    const ang=-atan2(c[1]-a[1],c[0]-a[0])
    const offset=(v,y,w,color,tile=-1,scale=3)=>{
      b.strip(from(...a,ang,0,s*v),from(...c,ang,0,s*v),y,w,color,tile,scale)
    }
    offset(1.816,.034,.382,0xb7b4ab,A.dressed,3.118)
    offset(2.12,.041,.134,0xf5ebca)
    if(!near)continue
    offset(2.367,.035,.314,0xe4cc85,A.concrete)
    offset(1.684,.043,.053,0x6a6b63)
    for(let i=0;i<4;i++)offset(2.264+i*.066,.048,.021,0xb99957)
  }
}
// Set the safe margin from the rail curves, not from a rectangular
// placeholder, so the yellow tactile strip follows the bending platform.
function platformEdges(data,claim){
  const stops=[[],[],[]]
  for(const line of data.rails){
    let p=line.map(v=>xz(...v))
    if(p[0][1]<p.at(-1)[1])p.reverse()
    const [x,z]=p[0]
    const end=z>-92&&z<-86?x<-35?497:x>3?482:358:z<-208&&z>-211?482:0
    if(!end)continue
    const s=x<-35||x>-22&&x<-18||x>-4&&x<2||x>13?-1:1
    for(let j=1;j<p.length;j++){
      const [u,v]=p[j-1],[a,c]=p[j]
      if(v< -end||v<=c)continue
      const at=t=>es(u+(a-u)*(t-v)/(c-v),t)
      const cuts=[v,-210,-354,-end,c].filter(t=>t<=v&&t>=c&&t>=-end).sort((a,b)=>b-a)
      for(let k=1;k<cuts.length;k++){
        if(cuts[k-1]-cuts[k]<.08)continue
        const batch=cuts[k-1]<=-354?2:cuts[k-1]<=-210?1:0
        stops[batch].push([at(cuts[k-1]),at(cuts[k]),s])
      }
    }
  }
  stops.forEach((v,i)=>chunk(claim,'Perrongkant',-11,[149,282,425][i],70,144,
    (b,q,near)=>edgeWork(b,{stops:v},near),196,32))
}

