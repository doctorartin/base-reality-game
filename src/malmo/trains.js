// Malmö Central's two existing train liveries. Each coach has a single
// rigid local frame (+m along the rails) for the body, aisle and doors.
import {Group} from 'three'
import {Batch} from '../stockholm/geometry.js'
import {elevation} from './detail.js'
import {A} from './materials.js'
const {abs,cos,sin,PI}=Math
const black=0x202426,iron=0x404547,zinc=0x9ca6a6,red=0xc84434,white=0xf9f7e8,amber=0xfad262,
  lead=0x626363,gray=0x827d72
const pos=(x,y,m)=>[x,y,-m]
const section=(b,x,m,u,d)=>elevation(b,[x,-m],[u,-d])
const girth=(b,x,y,m,w,h,d,c,mat,scale,bottom)=>b.box(x,y,-m,w,h,d,c,0,mat,scale,bottom)

export const cars={
  skane:{body:0x6d4797,waist:0x422f78,face:0x312c62,door:0xd9d3df,roof:0x817e8d,id:'Pågatågen'},
  silver:{body:0xd6d5ca,waist:0x61717a,face:0x484449,door:0xc83536,roof:0x78797e,id:'Öresundståg'}
}
function cab(b,X,m,d,model){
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
      if(!continental&&center<=1&&i>=4&&i<8)
        b.face(prev[j],prev[l],ring[l],ring[j],0x75889d,'glass')
      else b.face(prev[j],prev[l],ring[l],ring[j],col)
    }
    prev=ring
  }
  if(continental){
    // Leave the cab's actual windscreen clear in both directions.
    girth(b,X,1.564,m-1.128*d,2.38,1.26,.149,black)
    girth(b,X,3.636,m-1.128*d,2.37,.19,.149,black)
    b.face(p(-1.19,2.181,1.126),p(1.19,2.181,1.126),
      p(1.19,3.556,1.126),p(-1.19,3.556,1.126),0x637b8a,'glass')
    for(const s of [-1,1]){
      const x=X+s*.852
      for(const u of [.531,1.17])girth(b,X+s*u,2.88,m-1.171*d,.083,1.362,.139,black)
      girth(b,x,1.611,m-1.228*d,.534,.369,.115,0x404141)
      for(const t of [-1,1]){
        lamp(s*.852+t*.115,1.621,1.308,d>0?white:red)
      }
    }
  }else{
    for(let j=1;j<15;j++)b.face(prev[0],prev[j],prev[j+1],null,model.waist)
    // Destination blind sits in the brow above the driver’s sightline.
    const f=section(b,X-d,m-1.339*d,X+d,m-1.339*d)
    f.box(1,4.114,1.44,.376,.45,black)
    f.sign(1,3.973,1.364,.277,d===1?'Malmö C':'Lund C','#101619','#feda88',.23,'bold',19)
    b.link(p(-.569,2.518,2.861),p(.644,2.709,2.741),.031,black,4)
    b.link(p(.329,2.432,2.872),p(.595,2.729,2.711),.037,black,4)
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

// All dimensions below are shared with the walking controller. A low
// floor and clear gangways replace the old filled body and black end caps.
export const deck=1.02
export function outline(model,index){
  const silver=model===cars.silver,n=silver?3:4,length=silver?23.622:17.456
  const nose=silver?1.264:3.012
  const start=index===0?nose:.147,end=length-(index===n-1?nose:.147)
  const bay=(end-start)/(silver?10:8)
  return {length,n,nose,start,end,bay,doors:[start+1.5*bay,end-1.5*bay]}
}
function saloon(b,s,t,doors,model,index,n){
  const len=t-s,center=(s+t)/2,cloth=model===cars.silver?0x35646a:0x435979
  const frame=0x293138,wall=0xdedacc
  girth(b,0,1.026,center,1.11,.012,len,0x69787c)
  girth(b,0,3.849,center,2.87,.123,len,wall,-1,3,true)
  for(const d of [-1,1]){
    for(const [a,end] of [[s,doors[0]-.79],[doors[0]+.79,doors[1]-.79],[doors[1]+.79,t]])
      girth(b,d*1.374,1.58,(a+end)*.5,.087,1.1,end-a,wall)
    girth(b,d*.859,3.479,center,.837,.083,len,0xb6b8b2,-1,3,true)
    girth(b,d*.448,3.465,center,.07,.092,len,zinc,-1,3,true)
    girth(b,d*.368,3.756,center,.139,.043,len-.15,0xfffcdd,-1,3,true)
    const end=d>0?t:s
    if(d>0?index===n-1:index===0){
      // Dark panel along the lower edge of the windscreen, with a second
      // instrument strip visible from the driver's higher eye point.
      if(model===cars.skane){
        const edge=end+1.559*d
        girth(b,0,2.139,edge,2.36,.42,1.804,frame)
        girth(b,0,2.355,edge,2.31,.04,1.804,0x535f64)
        for(const side of [-1,1]){
          girth(b,side*.592,2.352,edge-.516*d,.623,.181,.22,frame)
          girth(b,side*.592,2.445,edge-.516*d,.498,.009,.118,0x62899e)
          for(let j=0;j<4;j++)girth(b,side*(.446+j*.079),2.431,edge-.633*d,.044,.026,.014,j===3?red:amber)
        }
      }
      const offset=end-.29*d
      girth(b,0,1.583,offset,2.47,1.173,.481,frame)
      girth(b,0,2.149,offset,2.673,.13,.799,0x364355)
      for(const side of [-1,1]){
        girth(b,side*.463,2.233,offset,.639,.044,.362,0x0d1d25)
        girth(b,side*.463,2.26,offset,.563,.014,.286,0x578ba8)
        for(let i=0;i<4;i++)girth(b,side*(.275+i*.122),2.251,offset-.259*d,.061,.059,.067,i===3?red:amber)
        girth(b,side*1.073,2.28,offset,.092,.271,.102,black)
      }
      const sign=section(b,-d*1.14,end-1.28*d,d*1.14,end-1.28*d)
      sign.box(1.14,3.334,2.29,.447,.116,frame)
      sign.sign(1.14,3.195,2.08,.291,'Förarhytt  •  Cab','#173349','#fffcea',.063,'bold',22)
    }else{
      // The flexible collar wraps an open passage, including a flush
      // tread between car bodies on either side of the coupler.
      girth(b,0,.934,end+d*.094,1.454,.174,.26,frame)
      for(const side of [-1,1]){
        girth(b,side*.996,2.368,end+d*.07,.826,2.708,.219,frame)
        girth(b,side*.58,2.169,end-d*.042,.044,2.264,.053,amber)
      }
      girth(b,0,3.659,end,2.65,.422,.35,frame,-1,3,true)
    }
  }
  for(const door of doors){
    for(const d of [-1,1]){
      const m=door+d*.949
      girth(b,d*1.06,2.301,m,.059,2.566,.058,amber)
      for(const side of [-1,1]){
        girth(b,side*.984,1.606,m,.811,1.148,.084,0xcac9c1)
        girth(b,side*.577,1.605,m,.045,1.148,.095,zinc)
      }
    }
    girth(b,0,1.039,door,2.78,.011,1.741,0x87908a)
  }
  // Facing pairs of high-backed seats leave the centre aisle free.
  const a=doors[0]+1.493,count=Math.floor((doors[1]-doors[0]-2.986)/1.08)+1
  for(let i=0;i<count;i++){
    const m=a+(doors[1]-1.493-a)*i/(count-1),dir=i<count/2?1:-1
    for(const side of [-1,1]){
      const x=side*.959,back=m-dir*.286
      girth(b,x,1.258,m,.19,.449,.325,frame)
      girth(b,x,1.475,m,.82,.133,.56,cloth)
      girth(b,x,1.861,back,.828,1.031,.126,frame)
      girth(b,x,1.898,back+dir*.083,.759,.771,.113,cloth)
      girth(b,x,2.242,back+dir*.105,.51,.22,.128,0xa5b6be)
      girth(b,side*.564,1.708,m,.084,.085,.562,frame)
    }
  }
}

export function coach(mats,model,index,side){
  const root=new Group(),detail=new Group(),shutters=new Group(),stairs=new Group()
  const b=new Batch(mats),seats=new Batch(mats),closed=new Batch(mats),step=new Batch(mats)
  const {start:s,end:t,n,bay,doors}=outline(model,index)
  const len=t-s,center=(s+t)*.5
  root.name=model.id+' · '+(index+1)
  girth(b,0,.897,center,2.981,.246,len,model.body)
  girth(b,0,.602,center,2.532,.361,len,iron)
  girth(b,0,4.004,center,2.962,.224,len+.025,model.roof,-1,4,true)
  girth(b,0,4.303,center,2.221,.342,len*.498,0x64636a,A.cast)
  if(index===0)cab(b,0,s,1,model)
  if(index===n-1)cab(b,0,t,-1,model)
  if(index>0){
    for(const d of [-1,1])girth(b,d*1.35,2.423,0,.177,3.329,.41,black)
    girth(b,0,3.929,0,2.796,.259,.414,black)
  }
  for(const dir of [-1,1]){
    const x=dir*1.455,f=section(b,x,dir>0?s:t,x,dir>0?t:s)
    f.box(len/2,3.818,len,.405,.1,model.body)
    f.panel(0,3.922,len,.148,model.waist,.056)
    const count=Math.round(len/bay)
    for(let k=0;k<count;k++){
      const u=(k+.5)*bay
      const portal=k===1||k===count-2
      if(portal){
        for(const d of [-1,1])f.box(u+d*(.78+bay/2)*.5,2.309,bay/2-.78,2.672,.112,model.body)
        const panel=dir===side?section(closed,x,dir>0?s:t,x,dir>0?t:s):f
        for(const d of [-1,1]){
          const leaf=u+.389*d
          panel.box(leaf,2.315,.77,2.644,.096,model.door)
          panel.panel(leaf-.281,2.103,.562,1.288,0x243841,.058,A.reflection)
          panel.box(leaf,2.768,.539,1.228,.035,0x314453,-.061)
          f.box(u+d*.806,2.274,.082,2.617,.156,dir===side?amber:black)
        }
        f.lip(u,.923,1.709,.108,.103,gray)
        f.panel(u+.817,1.718,.118,.181,amber,.093)
        f.panel(u+.841,1.771,.077,.077,0x479345,.102)
        if(dir===side){
          const m=dir>0?s+u:t-u
          for(let j=0;j<3;j++){
            const l=dir*(1.569+j*.245),h=.89-.283*j
            girth(step,l,h-.078,m,.268,.156,1.552,lead)
            girth(step,l,h,m,.25,.026,1.56,0xecc875)
          }
        }
      }else{
        f.box(u,1.551,bay,1.128,.104,model.body)
        f.panel(u-.5*bay,2.106,bay,1.535,0xaec5cd,0,'glass')
        f.box(u-bay*.5,2.875,.155,1.537,.127,model.face)
        f.box(u,2.17,bay,.151,.117,model.face)
        f.box(u,3.552,bay,.148,.117,model.face)
        f.panel(u-.42*bay,3.135,bay*.84,.03,0xb7c7c5,.064)
      }
    }
    f.sign(len*.5,1.29,3.219,.432,model.id,'#00000000',model===cars.silver?'#26303b':'#f9f8ee',.066,'bold',27)
  }
  for(const v of [s+1.246,t-1.246]){
    girth(b,0,.458,v,2.667,.454,2.288,black)
    for(const d of [-.677,.677])b.link(pos(-1.386,.435,v+d),pos(1.386,.435,v+d),.404,0x35312e,10)
  }
  if(index===1){
    const offset=t-4.1
    for(const x of [-.479,.479]){
      b.link(pos(x,4.278,offset),pos(x,4.942,offset+1.765),.056,lead)
      b.link(pos(x,4.942,offset+1.765),pos(x,5.697,offset+.17),.041,black)
    }
    girth(b,0,5.684,offset+.172,1.602,.065,.258,black)
  }
  saloon(seats,s,t,doors,model,index,n)
  b.finish(root,root.name,false)
  seats.finish(detail,root.name+' · kupé',false)
  closed.finish(shutters,root.name+' · dörrar',false)
  step.finish(stairs,root.name+' · insteg',false)
  root.add(detail,shutters,stairs)
  return {root,detail,shutters,stairs}
}

// No seat rows, reflections inside the car, signs or movable sections
// in the distant profile. Fit the same nose and gangway dimensions.
export function coachProfile(mats,model,index){
  const root=new Group(),b=new Batch(mats)
  const {start:s,end:t,n,bay}=outline(model,index)
  const m=(s+t)/2,len=t-s
  girth(b,0,2.426,m,2.981,3.319,len,model.body)
  girth(b,0,.602,m,2.532,.361,len,iron)
  girth(b,0,4.104,m,2.44,.222,len,model.roof)
  if(index===0)cab(b,0,s,1,model)
  if(index===n-1)cab(b,0,t,-1,model)
  if(index>0)girth(b,0,2.232,0,2.841,3.331,.304,black)
  for(const d of [-1,1]){
    const f=section(b,d*1.491,d>0?s:t,d*1.491,d>0?t:s)
    f.panel(0,2.12,len,1.52,model.face,.01)
    f.panel(0,.788,len,.283,model.waist,.01)
    for(let i=0;i<Math.round(len/bay);i++){
      const u=(i+.5)*bay
      const door=i===1||i===Math.round(len/bay)-2
      if(door)f.panel(u-.76,1.023,1.52,2.632,model.door,.025)
      const width=door?1.18:bay*.89
      f.panel(u-width/2,2.208,width,1.28,0x40525e,.038)
    }
  }
  b.finish(root,model.id+' · silhuett',false)
  return root
}
