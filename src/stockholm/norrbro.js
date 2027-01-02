// The long frontage on Lejonbacken and the two very different faces of
// the Riksdag. Radii, stone courses and bay depths are approximations.
import {Batch,from,tau,oval} from './geometry.js'
import {M} from './surfaces.js'
import {palace,lejonbacken,palaceHeight} from './streets.js'
import {elevation,localProp,flag,lantern,cream,granite,sill,coal,iron,copper,gold,brass} from './streetscape.js'
const {abs,PI,atan2,cos,sin}=Math
const plaster=0xc29368, rust=0xb4815e, quartz=0xd4b68f, base=0x9c8977, forest=0x26433e, bronze=0x35463c
function northWing(b,d,nav){
  // The Royal Court quotes 212 m across the north and about 35 m at
  // the principal elevation, with the flagstaff reaching 47 m.
  const a=palace[2],f=elevation(b,...palace),g=elevation(d,...palace)
  function solid(u,v,w,t,h){
    const [x,z]=f.at(u,v)
    nav.box(x,z,w,t,a,0,h)
  }
  f.block(0,13.64,-.51,212,27.28,1.56,plaster,M.granite)
  f.block(0,30.36,-7.34,113.78,8.85,15.58,plaster,M.granite)
  f.block(0,34.65,-7.25,115,.59,16.98,copper,M.roof)
  f.block(0,17.4,.375,113.79,34.81,.46,plaster,M.granite)
  solid(0,-.3,212,1.2,27.38)
  solid(0,-6.8,113.94,15,35.42)
  for(const s of [-1,1]){
    f.block(81.25*s,27.44,-7.62,49.5,.51,16.46,coal,M.roof)
    for(const k of [.9,5.75,10.36,21.5,26.99]){
      f.block(81.55*s,k,.432,49.55,k===26.99?.78:.41,k===26.99?1.58:.52,quartz)
    }
    for(let i=0;i<10;i++){
      const u=s*(59.29+i*4.86)
      for(const [y,h] of [[1.63,3.55],[6.62,2.77],[12.15,5.42],[18.44,2.24],[22.75,2.64]]){
        g.frame(u,y,.38,1.79,h,quartz,0x514b3c,2)
      }
    }
    for(const t of [57.38,104.74]){
      f.block(s*t,13.62,.49,1.66,26.83,.56,quartz,M.granite)
      for(let j=0;j<23;j++)g.panel(s*t,1.46+j*1.07,.812,1.68,.071,base)
    }
  }
  f.block(0,5.19,.47,113.9,10.35,.72,rust,M.granite)
  for(let i=0;i<13;i++)g.panel(0,.15+i*.793,.856,113.7,.063,base)
  for(const [y,h,v,c] of [[10.31,.76,.98,quartz],[19.9,.45,.803,quartz],[28.73,.54,.73,quartz],[33.84,.92,.79,quartz],[34.7,.51,1.11,cream],[36.32,.23,.95,sill]]){
    f.block(0,y,v,114.39,h,v*1.13,c)
  }
  for(let j=-64;j<=64;j++){
    const u=j*.879
    if(j%5===0)g.block(u,35.52,.896,1.04,1.48,.847,sill)
    else g.panel(u,34.91,.934,.39,1.41,quartz)
  }
  for(let i=-11;i<12;i++){
    const u=i*4.94,mid=abs(i)<3
    if(abs(i)>1)g.frame(u,5.33,.89,2.13,3.47,quartz,iron)
    for(const [y,h] of [[11.66,5.44],[21.03,4.78],[29.56,2.76]]){
      const offset=mid?1.331:.671
      if(mid)f.block(u,y+h*.5,1.03,5.03,h+1.23,.56,quartz)
      g.frame(u,y,offset,mid?2.54:2.08,h,mid?sill:quartz,iron,h>4?3:2)
      if(y===11.66){
        g.block(u,17.47,offset+.097,3.31,.284,.584,sill)
        g.panel(u,17.74,offset+.026,2.41,.84,0xb58a5d)
        g.panel(u,17.84,offset+.043,1.95,.58,quartz)
      }
    }
  }
  f.block(0,5.79,1.36,25.1,10.99,1.296,quartz,M.granite)
  solid(0,1.59,25.1,1.24,10.93)
  for(let i=-1;i<=1;i++){
    const u=i*5.45
    g.archway(u,4.677,2.035,3.77,5.427,0x382f24,sill)
    g.panel(u,4.69,2.103,3.51,3.692,0x393e34)
    for(const s of [-1,1]){
      g.panel(u+s*.877,5.08,2.135,1.573,2.997,0x675240)
      g.panel(u+s*.877,5.26,2.165,1.349,2.653,0x493a2d)
      g.panel(u+s*.24,5.68,2.189,.068,.92,brass)
    }
  }
  for(const s of [-1,1])for(let i=0;i<4;i++){
    const u=s*(2.673+4.934*i)
    f.block(u,22.17,1.49,1.32,22.52,.83,quartz,M.granite)
    f.block(u,11.38,1.526,1.74,1.18,1.09,sill)
    f.block(u,33.03,1.56,1.91,.966,1.214,sill)
    g.panel(u,12.41,1.918,.853,19.93,0xdac09e)
  }
  f.block(0,10.63,1.81,30.64,.77,2.33,sill)
  f.block(0,34.61,1.692,31.54,1.23,1.864,sill)
  flag(b,...f.pt(0,35.06,-2.16),11.94,.253,5.86)
  // Two stone slopes meet at the landing above the former shoreline.
  // Both the walking surface and the retaining walls follow palaceHeight.
  for(const [u,U] of [[-63,-17],[-17,17],[17,63]]){
    const p=(u,v)=>f.pt(u,palaceHeight(u)+.054,v)
    b.face(p(u,.073),p(u,11.635),p(U,11.635),p(U,.073),0xebe1ce,M.pavement,[0,0,2.28,(U-u)/4.3])
    b.face(f.pt(u,0,11.636),f.pt(U,0,11.636),p(U,11.636),p(u,11.636),base,M.granite,[0,0,(U-u)/4,1.1])
    for(const v of [10.977,11.517]){
      b.face(p(u,v),p(U,v),f.pt(U,palaceHeight(U)+.838,v),f.pt(u,palaceHeight(u)+.838,v),0xb49f8c,M.granite,[0,0,(U-u)/3,.31])
    }
    for(const h of [.162,.88]){
      b.face(f.pt(u,palaceHeight(u)+h,10.887),f.pt(u,palaceHeight(u)+h,11.69),
        f.pt(U,palaceHeight(U)+h,11.69),f.pt(U,palaceHeight(U)+h,10.887),sill)
    }
    solid((u+U)/2,11.35,U-u,.811,5.57)
  }
  for(let i=-10;i<=10;i++){
    const u=i*6.23,y=palaceHeight(u)
    g.block(u,y+.6,11.22,.84,1.11,.959,quartz)
    g.block(u,y+1.172,11.22,1.053,.17,1.184,sill)
    if(i%3===0){
      const [x,z]=lejonbacken(u,11.22)
      d.post(x,y+1.22,z,2.46,.091,iron,8,.046)
      d.post(x,y+3.68,z,.683,.213,0xf6eeb9,6,.324)
      d.post(x,y+4.374,z,.335,.396,iron,7,.071)
    }
  }
  for(const s of [-1,1]){
    const u=s*15.1
    f.block(u,5.69,10.64,4.66,2.13,2.86,base,M.granite)
    f.block(u,6.91,10.64,5.186,.415,3.19,quartz)
    solid(u,10.66,5.153,3.183,7.23)
    // Cast bronze lions on their upper plinths.
    const post=(u,v,y,h,r,R=r)=>d.post(...f.pt(u,y,v),h,r,bronze,8,R)
    for(let i=0;i<7;i++)post(u+(i-3)*.361,10.71,7.864,1.14,.381,.496)
    for(const v of [-1,1]){
      post(u+.99*s,10.68+v*.345,7.117,1.215,.191,.327)
      post(u-1.11*s,10.68+v*.345,7.117,1.17,.145,.227)
    }
    post(u-1.184*s,10.77,8.11,1.397,.727,.512)
    post(u-1.444*s,11.02,8.568,.85,.391,.43)
  }
}


function parliament(b,d,nav){
  // Eastern façade facing Riksplan. The high portico belongs here rather
  // than on the short end overlooking the water on the north.
  const a=PI/2-.032,f=elevation(b,-44.5,566.58,a),g=elevation(d,-44.5,566.58,a)
  const buff=0xd4b898,sepia=0xb08e71
  const solid=(u,v,w,t,h)=>nav.box(...f.at(u,v),w,t,a,0,h)
  f.block(0,12.53,1.083,102.7,25.06,1.36,buff,M.granite)
  f.block(0,4.32,1.59,103.14,8.64,.885,sepia,M.granite)
  solid(0,1.2,102.73,1.604,25.06)
  for(const [h,y,c] of [[.45,.481,granite],[.38,1.17,buff],[.81,8.73,sill],[.48,10.06,sill],[.74,22.17,sill],[.87,24.49,sill],[.26,25.08,cream]]){
    f.block(0,y,1.86,104.13,h,2.52,c)
  }
  for(const y of [2.41,3.54,4.67,5.8,6.93,8.06])g.panel(0,y,2.057,102.41,.066,base)
  for(let i=-10;i<=10;i++){
    const u=i*4.68
    if(abs(i)>2){
      g.archway(u,1.43,2.11,2.64,5.69,coal,quartz)
      g.frame(u,10.66,1.795,2.376,4.72,sill,coal,3)
      g.frame(u,17.05,1.795,2.384,3.877,sill,coal,2)
      g.block(u,15.754,2.063,3.437,.371,.676,sill)
    }
    if(i===-10)continue
    if(abs(i-.5)<3.1)continue
    g.block(u-2.34,15.431,2.014,.747,12.02,.593,quartz,M.granite)
    g.block(u-2.34,21.38,2.011,1.13,.63,.94,sill)
  }
  for(const s of [-1,1]){
    for(const n of [50.26,39.9,17.13]){
      const u=n*s
      f.block(u,12.444,2.302,2.464,24.86,2.41,quartz,M.granite)
      f.block(u,24.237,2.54,3.15,1.451,2.921,cream)
      f.block(u,26.115,2.54,2.21,2.22,2.04,sill)
      g.block(u,27.315,2.54,2.64,.36,2.5,cream)
      d.post(...f.pt(u,27.56,2.54),1.655,.747,bronze,8,.35)
    }
  }
  f.block(0,14.64,2.76,33.78,29.28,1.97,buff,M.granite)
  solid(0,3.04,36.16,2.17,29)
  for(const c of [-1,1]){
    for(let i=0;i<3;i++){
      const u=c*(3.348+i*4.666)
      g.column(u,.948,4.728,.982,21.564,sill,10)
      g.column(u,1.119,3.795,.768,20.974,buff,7)
      solid(u,4.69,1.98,2.04,21.6)
      const [x,z]=f.at(u,4.775)
      d.post(x,22.894,z,1.914,.698,bronze,8,.39)
    }
    for(const u of [5.63*c,10.29*c]){
      g.frame(u,3.31,3.781,2.646,5.38,cream,coal)
      g.frame(u,12,3.781,2.646,7.77,cream,coal,4)
    }
  }
  g.archway(0,.307,3.924,4.31,8.69,iron,sill)
  g.archway(0,10.748,3.925,4.28,9.43,iron,sill)
  g.block(0,9.677,4.37,7.22,1.14,1.83,sill)
  for(const [height,width,y,col] of [[1.14,36.4,22.61,cream],[1.84,33.93,24.25,buff],[.5,35.35,25.48,sill]]){
    f.block(0,y,4.318,width,height,3.97,col)
  }
  g.sign(0,23.403,6.343,18.75,1.679,'SVERIGES RIKSDAG','#d3b797','#54432d','bold',59)
  // The simplified bronze roof group, relief courses and finials remain
  // individually readable from the bridge at gameplay distance.
  for(const s of [-1,1]){
    f.block(s*9.420,27.651,3.748,12.88,4.17,1.018,quartz)
    for(let j=0;j<7;j++){
      const u=s*(4.274+j*1.683)
      g.panel(u,26.112,4.362,1.18,2.969,sepia)
      g.panel(u,26.37,4.413,.86,2.416,quartz)
    }
    f.block(s*9.44,29.81,3.964,13.16,.5,1.54,sill)
    for(const k of [3.7,7.11,13.43]){
      const h=k===3.7?3.77:k===7.11?2.45:3.72
      d.post(...g.pt(s*k,30,3.88),h*.722,1.011,forest,8,.444)
      d.post(...g.pt(s*k,30+h*.722,3.88),h*.278,.526,bronze,8,.239)
    }
  }
  f.block(0,28.328,4.158,6.771,5.571,2.169,sill)
  f.block(0,31.31,4.158,7.64,.65,2.675,cream)
  d.post(...g.pt(0,31.64,4.158),3.207,1.364,bronze,10,.736)
  d.post(...g.pt(0,34.8,4.158),.866,.386,bronze,8,.514)
  for(const s of [-1,1])d.link(g.pt(0,34.18,4.16),g.pt(s*2.466,33.44,4.198),.243,bronze,7)
  for(const s of [-1,1]){
    for(const v of [10.41,32.427]){
      const [x,z]=g.at(s*13.72,v)
      lantern(d,x,z,4.166,nav,.31)
    }
    const [x,z]=g.at(s*19.07,21.05)
    const post=localProp(s===1?b:d,nav,'flag',x,z)
    if(s===1)flag(b,x,0,z,18.28,.031,4.84)
    else europe(d,x,z)
    post(.225,.225,18.28)
    for(let i=0;i<3;i++){
      const v=12.71+7.86*i,u=s*23.35
      const [x,z]=g.at(u,v)
      b.box(x,.45,z,12.8,.91,6.84,0x44633a,a,M.lawn,3)
      nav.box(x,z,12.8,6.84,a,0,.91)
    }
  }
  // The more recent curving extension on the west, across Riksgatan.
  const r=[]
  for(let i=0;i<=26;i++){
    const A=PI*(-.459+.918*i/26)
    r.push([-118-40.86*cos(A),570.4+36.27*sin(A)])
    if(i){
      const p=r[i-1],q=r[i]
      b.wall(p,q,24.977,7.04,0xa0aaa6,M.tower,[0,0,.374,.47])
      b.rail(p,q,32.21,.66,1.089,copper)
      d.post(q[0],24.97,q[1],7.03,.095,coal,6)
    }
  }
  b.surface([r],32.4,copper,M.roof,7)
}
function europe(b,x,z){
  const w=4.84,h=18.28
  b.post(x,0,z,h,.079,0xf5eddf,6,.056)
  b.post(x,h,z,.112,.12,gold,6)
  const at=(u,v)=>[x+u*w,h-w*(v+.037+.073*u),z+.29*sin(u*6.28)]
  for(let j=0;j<10;j++)b.face(at(j/10,0),at((j+1)/10,0),at((j+1)/10,.667),at(j/10,.667),0x143a98)
  for(let j=0;j<12;j++){
    const a=j*tau/12
    const [u,v,t]=at(.5+.189*cos(a),.333+.189*sin(a))
    b.panel(u,v,t-.029,.159,.148,PI,gold)
    b.panel(u,v,t+.029,.159,.148,0,gold)
  }
}
export function norrbro(parent,mats,nav){
  const b=new Batch(mats),d=new Batch(mats)
  northWing(b,d,nav)
  b.finish(parent,'Kungliga slottet · Lejonbacken')
  d.finish(parent,'Kungliga slottet · ornaments',true,true,191)
  parliament(b,d,nav)
  b.finish(parent,'Riksdagen · Riksplan and hemicycle')
  d.finish(parent,'Riksdagen · sandstone and bronze',true,true,164)
}
