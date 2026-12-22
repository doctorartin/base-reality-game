import {Batch,from,quad,trim,loops,tint,tau,length} from './geometry.js'
import {M,random} from './surfaces.js'
const {abs,PI,atan2,sin,cos,ceil,floor,round,min,max}=Math
const black=0x1d2428,al=0xadaba3,steel=0x535f64,cream=0xe6d6c3,red=0xb2473b,white=0xf5f2e7
// Small folded flags with the cross sewn into the geometry.
export function pennant(b,x,y,z,w=2.65,a=0,cross=true,seed=1){
  const high=w*.625,shape=seed*.75
  b.post(x,y,z,high*2.35,.043,al,6,.028)
  b.post(x,y+high*2.35,z,.12,.064,0xe4c36e,6,.019)
  function p(k,t){
    const [u,v]=from(x,z,a,k*w,.097*w*k*sin(k*9+t*1.63+shape))
    return [u,y+high*(2.27-t-.233*k*k+.074*sin(5*k+shape)*k),v]
  }
  for(let i=0;i<16;i++)for(const [v,V] of [[0,.4],[.4,.6],[.6,1]]){
    const flag=cross?(v===.4||i===5||i===6?0xffcd00:0x0072ab):i===5||v===.4?0xfef1d4:0xd25348
    b.face(p(i/16,v),p((i+1)/16,v),p((i+1)/16,V),p(i/16,V),flag)
  }
}
function hanging(b,x,z,h){
  b.post(x,h,z,.56,.035,black,4)
  b.post(x,h-.16,z,.168,.298,black,9,.096)
  b.post(x,h-.245,z,.095,.266,0xffdb9c,9,.29)
}
function business(b,x,z,a,w,name,bg,fg,shade,entry=.34){
  const p=(u,v)=>from(x,z,a,u,v)
  function fit(u,y,v,width,h,d,color,material=-1){
    const [r,t]=p(u,v)
    b.box(r,y,t,width,h,d,color,a,material)
  }
  fit(0,3.669,.152,w,.872,.25,bg)
  fit(0,4.23,.31,w,.227,.793,black)
  const [u,v]=p(0,.29)
  if(name)b.sign(u,3.327,v,min(w-.18,.58*name.length+1.6),.708,a,name,'#'+bg.toString(16).padStart(6,'0'),fg||'#fff','bold',49)
  for(const s of [-1,1])fit(s*(w/2-.121),1.58,.192,.204,3.2,.298,steel)
  const [x0,z0]=p(0,.078)
  b.panel(x0,.087,z0,w-.24,3.13,a,white,M.shop,[.04,0,1.01,1])
  const opening=w*entry
  fit(opening,1.451,.165,2.14,2.858,.174,black)
  for(const t of [-1,1]){
    const [X,Z]=p(opening+t*.504,.264)
    b.panel(X,.175,Z,.932,2.59,a,0xb6c4c5,M.room,[0,0,.25,.5],.562)
    fit(opening+t*.12,1.233,.344,.043,1.05,.05,al)
    fit(opening+t*.49,.963,.3,.962,.058,.031,cream)
  }
  if(shade){
    const L=w/2-.112
    const front=(u,v,y)=>{const [r,t]=p(u,v);return [r,y,t]}
    b.face(front(-L,.26,3.36),front(L,.26,3.36),front(L,1.81,2.729),front(-L,1.81,2.729),shade)
    fit(0,2.64,1.789,w-.197,.207,.04,shade)
    for(const t of [-1,1])b.link(front(t*L,.21,2.27),front(t*L,1.81,2.778),.029,al)
  }
}
// Kvarteret Hästskon and the retail frontage framing the top of
// Sergeltrappan. The ground elevations sit proud of the OSM volumes.
function shops(b){
  const blue=0x1e4149,indigo=0x201c33,green=0x184b42
  for(const [z,name,bg,fg,shade] of [[-7.5,'LYKO',0xeebcaf,'#15141c'],[2.6,'FRANKS UR',0x222326,'#e1c485'],[12.56,'NORMAL',0x2a8799],[22.56,'SALT',indigo],[32.6,'Espresso House',green,'#ebc796',0x173f32],[42.56,'Waynes Coffee',0x3e4c62,'#fcebbf',0x303341],[52.55,'ECCO',black],[62.51,'Synoptik',0x245d66]]){
    business(b,-129.907+(z-17.91)*.019+.178,z,PI/2-.02,9.95,name,bg,fg,shade,-.21)
  }
  // Match the corner at Mäster Samuelsgatan, including the stacked
  // windows and the lightly coloured Home storefront facing Åhléns.
  const west=-PI/2+.0563
  for(const [z,name,bg,fg] of [[-85.74,'NELLY',0x171719],[-75.56,'',0xf3eeea,'#252628'],[-65.39,'H&M',0xefe9e2,'#bf1c17'],[-55.18,'UR & PENN',0x823a32]]){
    const x=-118.36+(z+47.95)*.05635-.46
    business(b,x,z,west,10.122,name,bg,fg)
  }
  b.sign(-120.94,5.48,-74.86,8.05,1.63,west,'H&M HOME','#f3eeea','#252628','bold',70)
  const back=PI+.03457
  const p=from(-38.4,-94.1,back,33.85,.495)
  business(b,...p,back,13.62,'Myrorna',0x144684,'#f9ead7',0x265083)
  business(b,-37.856,-62.2,PI/2,9.39,'Pressbyrån',0x243b59,'#ffecb8',0x24447f)
  // Slim white uprights, bronze lower band and a recessed black attic.
  const a=PI/2-.024
  for(let j=0;j<2;j++){
    const z=j?43.59:2.69,x=-129.718+(z-17.91)*.021
    const w=j?51:30.6,n=j?18:12
    b.panel(x,4.32,z,w,4.83,a,0xb7bdbe,M.room,[0,0,n/4,.5])
    b.box(x+.11,4.53,z,w,.73,.6,black,a)
    b.box(x+.15,8.985,z,w,.527,.68,j?al:0x59432e,a)
    for(let i=0;i<n;i++){
      const [u,v]=from(x,z,a,(i-n/2+.5)*w/n,.168)
      b.box(u,6.53,v,.174,4.144,.486,j?0xb7b6ac:0x594331,a)
    }
    const frames=j?3:4,fh=j?3.11:3.64
    for(let k=0;k<frames;k++){
      const y=9.37+k*fh
      b.panel(x,y,z,w,fh,a,0xd4e7e8,M.room,[0,0,n/4,.49])
      b.box(x+.14,y+.224,z,w,.484,.46,j?0xa19781:0xe9e9df,a)
      b.panel(x+.267,y+.485,z,w,.103,a,black)
    }
    for(let k=0;k<=n;k++){
      const [u,v]=from(x,z,a,(k-n/2)*w/n,.12)
      b.box(u,9.37+fh*frames*.5,v,k%3?.14:.251,fh*frames,.172,j?0x897d6d:0xebeee6,a)
    }
    b.box(x+.13,9.38+fh*frames,z,w+.22,.319,.76,black,a)
    if(!j)b.sign(x+.683,5.56,z,11.4,1.13,a,'URBAN  OUTFITTERS','#142025','#f5ede2','bold',60)
  }
  // East elevation of Åhléns city. The long wall is dark brick, with
  // glazed horizontal stripes and a line of flags along the roof.
  for(let j=0;j<5;j++){
    const z=-52.24-j*7.26
    business(b,-131.712,z,PI/2,7.23,['ÅHLÉNS','MUJI','ARKET','CITY','ÅHLÉNS'][j],j===2?0x29251d:0x603829,'#fff1c8')
  }
  // Åhléns wraparound loading elevation. Separate back-of-house
  // steel louvres from its full-height brickwork and stripe coursing.
  const rear=PI+.0104, span=76.56
  for(const [h,col] of [[.05,0x76513b],[6.71,cream],[10.81,cream],[15.26,cream],[20.01,cream]]){
    const [x,z]=from(-132.54,-88.3,rear,span*.5,.087)
    b.box(x,h,z,span,h<1?.65:.171,.266,col,rear)
  }
  for(const [d,name,bg] of [[8.34,'ÅHLÉNS CITY',0x54352c],[22.87,'ÅHLÉNS',0x603829]]){
    business(b,...from(-132.54,-88.3,rear,d,.153),rear,14.4,name,bg,'#ffe9c3')
  }
  for(let n=0;n<4;n++){
    const [x,z]=from(-132.54,-88.3,rear,34.2+10.55*n,.174)
    b.panel(x,.01,z,8.35,5.29,rear,0x837d74,M.roof,[0,0,2,1])
    for(let k=0;k<13;k++)b.panel(x-.006,.31+k*.375,z-.025,8.35,.067,rear,steel)
    b.box(x,5.38,z,9.53,.168,1.11,black,rear,-1,1,true)
  }
  b.panel(-131.755,4.4,-68.58,38.17,16.023,PI/2,0xa7684d,M.brick,[0,0,10.03,4.2])
  for(const y of [5.14,6.71,10.81,15.26,20.01]){
    b.box(-131.65,y,-68.5,.161,.182,38.25,cream)
    b.box(-131.638,y-.175,-68.5,.16,.038,38.25,0x6a463a)
  }
  for(let i=0;i<10;i++)pennant(b,-136-9.09*i,20.45,-49.37,2.92,-.13,i===0||i===5||i===9,i)
  for(const [x,text,bg,fg] of [[-219.2,'ÅHLÉNS',0x533c2a,'#ffe9c3'],[-207.26,'MUJI',0x7e1d36],[ -195.29,'ARKET',0xd1c9b8,'#291c13'],[-183.34,'SYSTEMBOLAGET',green,'#f8f2d1'],[-171.42,'ÅHLÉNS CITY',0x473327,'#fbe6b2'],[-159.51,'ÅHLÉNS',0x533c2a,'#ffe9c3'],[-147.61,'CITY',0x533c2a,'#ffe9c3']]){
    business(b,x,-46.985,0,11.872,text,bg,fg)
  }
  for(const [x,t,color,fg] of [[-206,'FORM','#793d2b','#dfba7c'],[-192,'VÅR','#2f494b','#cce5bd']]){
    b.box(x,12.41,-46.42,8.51,13.269,.16,black)
    b.sign(x,5.901,-46.312,8.37,13.04,0,t,color,fg,(c,l,y,w,h)=>{
      c.save();c.beginPath();c.rect(l,y,w,h);c.clip();c.translate(l,y)
      c.fillStyle=fg;c.beginPath();c.ellipse(w*.53,h*.42,w*.66,h*.19,-1.23,0,tau);c.fill()
      c.fillStyle='#feedd1';c.font='bold '+round(h*.15)+'px serif'
      c.textAlign='center';c.fillText(t,w*.5,h*.823,w*.89)
      c.font='bold '+round(h*.046)+'px sans-serif';c.fillText('ÅHLÉNS CITY',w*.5,h*.94,w*.88)
      c.restore()
    },178)
  }
}
function east(b){
  // Separate the warm Malmskillnadsgatan side from the metal-framed,
  // glazed elevation looking over Hamngatan. The plan follows each wing.
  const elements=[
    [[77.94,21.08],[90.8,-16.2],0x835740,0x462e23,6],
    [[90.8,-16.2],[115.32,-89.98],0xb58a65,0x624b32,6],
    [[98.93,29.4],[77.83,21.16],0xb97954,0x644331,5],
    [[122.32,38.07],[98.9,29.36],0x588579,0x293d37,4],
    [[145.52,46.54],[122.37,38.13],0x6a7377,0x2d3536,3]
  ]
  for(const [m,[p,q,frame,deep,sets]] of elements.entries()){
    const L=length(p,q),a=-atan2(p[1]-q[1],p[0]-q[0])
    const f=(t,d)=>from(...q,a,t,d)
    const panel=(t,y,v,w,h,c,tile=-1,uv)=>{
      const [u,z]=f(t,v)
      b.panel(u,y,z,w,h,a,c,tile,uv)
    }
    function box(t,y,v,w,h,d,c,tile=-1){
      const [x,z]=f(t,v)
      b.box(x,y,z,w,h,d,c,a,tile)
    }
    const base=m<2?5.56:0,top=m===4?33:37
    const bays=round(L/(m<2?3.14:3.85)),pw=L/bays
    const height=top-base,fh=(height-6)/7
    panel(L/2,base,.173,L,6,0xc6beb1,M.shop,[0,0,bays/4,1])
    for(let j=0;j<7;j++){
      const y=base+6+fh*j
      panel(L/2,y,.174,L,fh,0xbfc6bf,M.room,[0,0,bays/4,.486])
      box(L/2,y+.46,.314,L,.946,.58,frame)
      panel(L/2,y+.896,.61,L,.153,deep)
      panel(L/2,y+fh-.163,.512,L,.16,deep)
    }
    for(let j=0;j<=bays;j++){
      const d=j*pw
      box(d,base+.5*height,.354,j%sets?.245:.458,height,.574,frame)
      box(d+.16,base+height*.5,.573,.078,height,.212,deep)
      if(!m||m===2)for(let k=1;k<5;k++)panel(d+.413*k/5,base+6,.685,.032,height-6,deep)
    }
    box(L/2,base+5.88,.75,L,.255,1.811,deep)
    box(L/2,top+.085,.56,L,.213,1.085,deep)
    if(m===2||m===3){
      const [x,z]=f(L/2,1.68)
      b.sign(x,4.76,z,11.73,1.036,a,m===2?'SERGELHUSEN':'HAMNGATAN','#1b2b2c')
    }
    for(let j=1;j<bays;j+=3){
      const [x,z]=f(j*pw,1.39)
      hanging(b,x,z,base+4.98)
    }
  }
}
export function frontageDetail(parent,mats){
  const b=new Batch(mats)
  shops(b)
  b.finish(parent,'Drottninggatan and Åhléns',true,true,310)
  east(b)
  b.finish(parent,'Hästskon',true,true,340)
}
