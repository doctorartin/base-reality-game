// Plaster, red sandstone, copper and cast iron around Stortorget. The
// frontage follows the surveyed breaks between the four narrow lots.
// Beyond the public square the ordinary street model takes over.
import {Batch,from,tau,oval,loops,length} from './geometry.js'
import {M} from './surfaces.js'
import {ridge} from './landmarks.js'
import {elevation,localProp,flag,cafe,lantern,brass,cream,sill,coal,granite,copper,iron,gold} from './streetscape.js'
const {cos,sin,PI}=Math
function stepped(b,d,x,z,a,w,H,red){
  const tone=red?0xc34a32:0xf2bc59,edge=red?0xf9ebcc:0xffe6bc
  const {pt,at,panel,block}=elevation(b,x,z,a)
  const {frame,archway,sign}=elevation(d,x,z,a)
  const W=w/2
  block(0,H/2,-.33,w,H,.71,tone,M.granite,6)
  block(0,.39,.07,w,.78,.26,0x927c6a,M.granite)
  // Narrow roof rising behind the curved and stepped end wall.
  const g=red?8.3:6.37
  const profile=red?[[1,0],[.96,.14],[.8,.15],[.77,.24],[.69,.25],[.64,.52],[.53,.61],[.34,.63],[.28,.8],[.23,.9],[0,1]]:
    [[1,0],[.95,.16],[.73,.19],[.71,.36],[.57,.38],[.49,.62],[.35,.67],[.29,.86],[0,1]]
  const vertex=(i,k,v=0)=>pt(k*W*profile[i][0],H+profile[i][1]*g,v)
  for(let i=0;i<profile.length-1;i++){
    b.face(vertex(i,-1),vertex(i,1),vertex(i+1,1),vertex(i+1,-1),tone)
    for(const k of [-1,1]){
      b.face(vertex(i,k),vertex(i+1,k),vertex(i+1,k,-.48),vertex(i,k,-.48),0x935748)
      b.link(vertex(i,k,.055),vertex(i+1,k,.055),.105,edge,5)
    }
  }
  for(const s of [-1,1]){
    b.face(pt(s*W,H,-.42),pt(s*W,H,-7.3),pt(0,H+g*.82,-7.3),pt(0,H+g*.82,-.42),0x634139,M.roof,[0,0,1,1])
    const [u,v]=at(s*W*.82,.03)
    b.post(u,H+g*.15,v,.32,.157,sill,8,.066)
    block(s*W*.974,H*.5,.076,.109,H,.11,coal)
  }
  for(const y of [H-.28,H+.04,H+g*.594])block(0,y,.077,y>H+.1?w*.57:w,.145,.264,edge)
  for(let f=0;f<3;f++){
    for(let i=-1;i<=1;i++){
      const u=i*w*.294,Y=4.18+f*(H-4.18)/3,h=f===2?1.77:2.08
      frame(u,Y,.092,w*.155,h,red?0x764331:edge,red?0x3f3430:iron,3)
      if(red)for(const side of [-1,1]){
        for(let l=0;l<=3;l++){
          const v=u+side*(w*.08+.118)
          panel(v,Y-.094+l*(h+.01)/3,.134,.32,.225,edge)
        }
        panel(u+.275*side,Y+h+.06,.14,.245,.238,edge)
      }
    }
  }
  for(const k of [-1,1])frame(k*w*.152,H+.75,.107,1.043,1.6,edge,iron,2)
  frame(0,H+g*.659,.098,.84,1.21,edge,iron,2)
  for(const i of [-1,0,1]){
    archway(i*w*.298,.11,.14,i?1.36:1.55,i?2.54:3.11,iron,i?granite:sill)
    if(i){
      const U=i*w*.298
      d.face(pt(U-.948,2.77,.18),pt(U-.948,2.35,1.28),pt(U+.948,2.35,1.28),pt(U+.948,2.77,.18),0x39362d)
      panel(U,2.15,1.28,1.89,.219,coal)
    }
  }
  sign(0,3.319,.148,w*.66,.515,red?'KAFFEKOPPEN':'CHOKLADKOPPEN','#35312c','#fbecc7','bold',36)
}
function bourse(b,d,nav){
  const x=-71.85,z=880.57,a=-.153,straw=0xffdb94
  const {pt,at,block,panel,sign}=elevation(b,x,z,a)
  const {frame,column,archway}=elevation(d,x,z,a)
  block(.86,7.2,-16.24,49.17,14.4,32.57,straw,M.granite,6.1)
  block(0,7.31,.11,50,14.62,.86,straw,M.granite,6)
  for(const s of [-1,1]){
    const [X,Z]=at(s*24.93,-16.2)
    b.panel(X,.71,Z,30.71,13.4,a+s*PI/2,straw,M.stucco,[0,0,2.05,.667])
  }
  const [u,v]=at(.86,-16.24)
  ridge(b,u,v,a,51.25,34.96,14.4,6.17,0x42514b)
  panel(0,.21,.56,49.85,5.48,0xe5bd90,M.stone,[0,0,2.21,.6])
  for(const y of [.64,5.63,13.68,14.44])block(0,y,.536,50.7,.32,.64,y<1?granite:sill)
  for(let k=-6;k<=6;k++){
    const u=k*3.79
    if(Math.abs(k)<=2)archway(u,1.067,.615,2.21,4.099,0x433425,cream)
    else frame(u,1.67,.61,1.88,2.78,sill,iron)
    archway(u,6.72,.59,2.02,5.46,0x3e4543,cream)
    if(k%2===0)block(u,14.78,.845,.55,.69,.66,sill)
  }
  for(const k of [-5,-3,-1,1,3,5])column(k*1.899,5.788,1.036,.414,7.969,cream)
  for(let i=0;i<7;i++)block(0,(7-i)*.077,1.22+i*.401,19.92,(7-i)*.157,.441,granite,M.granite)
  nav.box(...at(0,2.11),20,3.63,a,0,1.24)
  block(0,14.25,.931,20.78,1.041,2.32,cream)
  b.face(pt(-10.56,14.67,1.94),pt(10.56,14.67,1.94),pt(0,18.64,1.94),null,straw)
  for(const s of [-1,1]){
    b.link(pt(s*10.56,14.74,2),pt(0,18.74,2),.251,sill)
    block(s*8.46,8.939,1.52,1.486,6.31,.07,0x193e73)
    sign(s*8.46,9.42,1.58,1.413,.51,'NOBEL','#153c70','#fff','bold',31)
  }
  sign(0,5.148,1.41,12.4,.861,'NOBEL PRIZE MUSEUM','#193459','#fff','bold',42)
}
function gamla(b,d,nav){
  // The square is not a rectangle. Keep Västerlånggatan, Kåkbrinken
  // and the small openings to the south clear of café seating.
  const square=[[-108,877],[-103,877],[-95,872],[-48,880],[-39,901],[-63,915],[-108,915]]
  b.surface([square],-.009,0xc0ad99,M.stone,2.96,3.36)
  for(let i=0;i<4;i++)b.strip([-91+i*11,877+i*1.587],[-94+i*11,914-i*.75],-.006,.31,0xb6aea7,M.granite)
  stepped(b,d,-104.78,896.72,1.4,7.29,14.83,true)
  stepped(b,d,-104.28,890.13,1.465,5.854,13.33,false)
  for(const [x,z,w,h,m,n] of [[-106.61,907.09,5.94,14.52,0xffddb4,'M I S T E L N'],[-102.86,880.53,7.11,15.51,0xe2934f,'STORTORGET']]){
    const a=1.485,{block,panel,sign,pt}=elevation(b,x,z,a)
    const {frame,archway}=elevation(d,x,z,a)
    block(0,h/2,-.26,w,h,.663,m,M.granite,5)
    for(let i=-1;i<=1;i++){
      for(const y of [4.23,7.51,10.94])frame(i*w*.294,y,.114,1.074,2.21,0xf3dcaa,iron)
      archway(i*w*.293,.08,.14,1.13,2.68)
    }
    block(0,h,.04,w+.16,.32,.47,sill)
    b.face(pt(-w/2,h),pt(w/2,h),pt(0,h+3.45),null,m)
    frame(0,h+.25,.03,.87,1.36,cream)
    sign(0,3.04,.16,w*.79,.58,n,'#382b1d','#f3dfb1')
    panel(0,0,.088,w,.216,granite)
  }
  for(const z of [887.96,891.01,895.64,899.35,906.72]){
    const x=-100.57-(z-892)*.124
    const seat=localProp(d,nav,'table',x,z)
    cafe(d,x,z,0,1.476,z<894?0xd9b57d:0x9b4435,z!==891.01&&z!==895.64)
    seat(2.46,1.22,2.13,1.476)
  }
  // The pump and its small stepped octagonal surround.
  const x=-76.54,z=898.62
  for(const [y,h,r,R,c] of [[0,.176,2.1,2.1,granite],[.17,.23,1.84,1.776,sill],[.4,.56,1.53,1.721,granite],[.96,.091,1.58,1.63,sill],[1.04,.018,1.53,1.53,0x658690],[1,.44,.74,.57,granite],[1.44,2.01,.57,.45,granite],[3.45,.32,.51,.73,sill],[3.77,.14,.87,.86,iron],[3.91,.73,.77,.13,copper],[4.64,.27,.15,.035,gold]]){
    b.post(x,y,z,h,r,c,8,R)
  }
  for(const s of [-1,1])b.link([x,1.98,z],[x+.95*s,1.784,z],.086,brass,7)
  nav.box(x,z,3.9,3.9)
  for(const [x,z] of [[-95,884.22],[-54,891.55],[-89.49,909.4],[-57.84,909.03]]){
    lantern(d,x,z,4.18,nav,.3)
  }
  bourse(b,d,nav)
}
function nobility(b,d){
  const x=-294,z=678.7,a=.24,ruby=0xb55842
  b.box(x,8.96,z,56.94,17.92,18.34,ruby,a,M.brick,5)
  ridge(b,x,z,a,57.8,19.5,17.93,6.65,copper)
  for(const s of [-1,1]){
    const f=a+(s<0?PI:0)
    const {block,at,sign}=elevation(b,x,z,f)
    const {column,frame,archway}=elevation(d,x,z,f)
    for(let i=-6;i<=6;i++){
      const u=i*4.12
      if(i)frame(u,2.4,9.24,2.07,3.669,sill,coal,3)
      else archway(0,.35,9.32,2.62,5.87,iron,sill)
      frame(u,8.68,9.24,2.364,4.117,sill,iron,3)
      frame(u,14.116,9.24,2.04,1.63,sill,iron,1)
      if(i<6)column(u+2.06,1.65,9.2,.413,14.92,sill,6)
    }
    for(const y of [.743,7.558,16.58,17.764])block(0,y,9.378,57.46,y<1?1.49:.383,.69,granite)
    sign(0,16.87,9.639,31,.704,'CLARA  MAIORUM  EXEMPLA','#97513e','#ffdb95')
    for(let k=-3;k<=3;k++){
      const [m,n]=at(k*8.15,9.18)
      b.post(m,17.913,n,1.21,.467,granite,6,.324)
      b.post(m,19.126,n,.5,.317,sill,6,.075)
    }
  }
  flag(b,-294,678.7,24.3,6.34,0,3.48)
}
export function historic(parent,mats,nav,data){
  const b=new Batch(mats),d=new Batch(mats)
  gamla(b,d,nav)
  b.finish(parent,'Stortorget · Schantzska and Börshuset')
  d.finish(parent,'Stortorget · stonework and cafés',true,true,151)
  skeppsbron(b,d,nav,data)
  b.finish(parent,'Slussplan · Skeppsbron')
  d.finish(parent,'Skeppsbron · mouldings and landings',true,true,203)
  nobility(b,d)
  b.finish(parent,'Riddarhuset')
  d.finish(parent,'Riddarhuset · pilasters',true,true,211)
}

// Slussplan and the southern end of Skeppsbron. Long, stone-faced shops
// and narrow, individually coloured houses across the alley mouths.
function skeppsbron(b,d,nav,data){
  const slate=0x47443e,green=0x557868,shutter=0x5b4332
  for(const [id,tone,H,top,rise] of [
    [4137,0xf2bd80,16.9,slate,6.7],[4248,0xe9d5a4,18.75,green,5.1],
    [4123,0xf9ddac,16.36,0x563e36,5.78],[4295,0xe8a479,20.68,green,5.63],
    [4247,0xf6d8a6,18.8,slate,6.1],[4121,0xecc288,16.52,green,4.91],
    [3656,0xe4c49a,4.14,slate,1.52],[3655,0xb85237,4.17,slate,1.6],
    [3657,0xc37851,4.31,slate,1.17],[3654,0xe4c49a,4.36,green,1.273]]){
    const r=data.buildings.find(o=>o.id===id).poly[0]
    const center=k=>r.reduce((n,a)=>n+a[k]/r.length,0)
    const x=center(0),z=center(1),store=H<6
    const cap=q=>[q[0]+(x-q[0])*.48,H+rise,q[1]+(z-q[1])*.48]
    b.surface([r],H,top,M.roof)
    b.surface([r.map(q=>[cap(q)[0],cap(q)[2]])],H+rise,top,M.roof)
    loops(r,(u,v,i)=>{
      const L=length(u,v),n=Math.max(2,Math.round(L/(store?4.65:id===4137?3.575:3.26)))
      const a=Math.atan2(v[1]-u[1],u[0]-v[0])
      const f=elevation(b,...v,a),g=elevation(d,...v,a)
      const rows=Math.max(1,Math.round((H-4.1)/3.35))
      b.face(f.pt(0,H),f.pt(L,H),cap(u),cap(v),top,M.roof,[0,0,L/6,rise/5])
      f.panel(L*.5,-.05,0,L,H+.05,tone,M.granite,[0,0,L/8,H/8])
      f.block(L*.5,H-.164,.038,L+.26,.294,.688,store?slate:sill)
      if(!store){
        f.panel(L*.5,0,.03,L,3.988,id===4137?0xbca187:granite,M.stone,[0,0,L/7,.59])
        f.block(L*.5,3.973,.145,L,.182,.446,sill)
        f.block(L*.5,H-.584,.093,L,.154,.274,cream)
        const main=id===4137&&i>=2||i===0&&id===4247||i===3&&id!==4137
        // At long range the pale trim and dark glass still read as discrete bays.
        for(let j=0;j<n;j++){
          const A=L*(j+.5)/n,w=Math.min(1.43,L/n*.58)
          for(let k=0;k<rows;k++){
            const Y=4.597+k*(H-4.46)/rows,h=(H-4.46)/rows*.599
            f.panel(A,Y-.119,.044,w+.281,h+.232,main?cream:sill)
            f.panel(A,Y,.069,w,h,0x8a9b9f,M.room,[(j%4)/4,k%2*.5,(j%4)/4+.235,k%2*.5+.487])
            g.panel(A,Y,.085,.076,h,shutter)
            g.panel(A,Y+h*.596,.091,w,.056,shutter)
            if(k===0)g.block(A,Y-.16,.157,w+.293,.138,.326,sill)
          }
          if(main&&j%2&&L>10&&j<n-1){
            f.block(A,H+.84,-.86,1.62,1.76,1.87,top)
            f.panel(A,H+.3,.085,1.102,1.086,0x99a8af,M.room,[0,0,.24,.47])
            g.block(A,H+1.79,-.738,1.86,.19,2.24,slate)
            g.panel(A,H+.25,.091,.076,1.17,sill)
          }
          const door=j===Math.floor(n/2)
          const w2=Math.min(2.245,L/n*.78)
          if(door&&L>8)g.archway(A,.02,.065,w2,3.51,shutter,sill)
          else f.panel(A,.233,.061,w2,2.91,0x95afb2,M.shop,[.006,0,.234,1])
          if(j%2===0&&main&&L>12){
            const r=L/n*.416
            d.face(g.pt(A-r,3.23,.121),g.pt(A-r,2.652,1.354),g.pt(A+r,2.652,1.354),g.pt(A+r,3.23,.121),id%2?0x344c3a:0x83382b)
            g.panel(A,2.452,1.354,r*2,.216,id%2?0x344c3a:0x83382b)
          }
        }
        if(L>22)for(const step of [.25,.75]){
          f.block(L*step,H+rise,-4.43,1.031,2.61,1.121,0x855045,M.brick)
          g.block(L*step,H+rise+1.373,-4.43,1.39,.216,1.42,slate)
        }
      }else{
        f.panel(L*.5,.442,.04,L,2.817,0xa2aaaa,M.shop,[0,0,n/4,1])
        for(let j=0;j<=n;j++)g.block(L*j/n,1.982,.133,.28,4,.37,shutter)
        if(L>14){
          g.block(L*.5,3.42,.431,L,.167,1.435,slate)
          g.sign(L*.5,2.853,.231,7.355,.613,'SKEPPSBRON','#393f3e','#f3e6c6')
        }
      }
    })
  }
  for(const [x,z] of [[-98,1258],[-75,1283],[-34,1252],[5,1228],[38,1196],[73,1156],[99,1120],[113,1098]]){
    if(!nav.clear(x,z,0,.833))continue
    lantern(b,x,z,4.99,nav,.381)
  }
  // Mooring irons and paired dock lines at the Djurgården ferry.
  for(let i=0;i<18;i++){
    const [x,z]=from(12,1289,.668,i*4.44)
    if(!nav.clear(x,z,0,.62))continue
    const post=localProp(b,nav,'bollard',x,z)
    b.post(x,.014,z,.514,.194,iron,8,.154)
    b.post(x,.527,z,.14,.29,iron)
    post(.39,.39,.682)
  }
  for(const [x,z,a] of [[26,1256,.691],[-113,1286,-.808]]){
    if(!nav.clear(x,z,0,.568))continue
    d.post(x,0,z,3.716,.072,coal,6)
    const p=elevation(d,x,z,a)
    p.block(0,2.95,0,2.828,.641,.12,iron)
    p.sign(0,2.661,.082,2.791,.565,x<0?'Slussplan':'Djurgården  →','#244462','#f7f3e4')
    nav.box(x,z,.168,.168,a,0,3.76)
  }
}
