import {Batch,from,quad,bounds,trim,tau,oval,length} from './geometry.js'
import {M,random} from './surfaces.js'
import {low,cut,inside,fountain} from './streets.js'
import {foliage} from '../street.js'
import {subway,mist} from './plattan.js'
import {S} from './places.js'
import {removable} from '../creator/displacement.js'
import {localProp,parasol,cafe,flag} from './streetscape.js'
const {abs,sin,cos,PI,max,min,sqrt,round,atan2,ceil,hypot,floor}=Math
const black=0x263336,brown=0x865637,stone=0xbcb9ae,white=0xf6f7ee,steel=0xa7a6a0,blue='#124a8f',slate=0x454947
function canopy(mats){
  // Use the game’s alpha-tested leafy crowns with a neutral top normal.
  mats.leaves??=foliage()
  mats.leaves.vertexColors=true
  if(!mats.blossom){
    // Share foliage alpha, normals and mipmaps. Recolour the sunlit
    // clusters while retaining the dark branches between blossoms.
    mats.blossom=mats.leaves.clone()
    mats.blossom.onBeforeRender=mats.leaves.onBeforeRender
    mats.blossom.onBeforeCompile=shader=>{
      mats.leaves.onBeforeCompile(shader)
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        float petals=smoothstep(.03,.38,diffuseColor.g);
        vec3 flower=mix(vec3(.47,.147,.23),vec3(1.,.809,.877),petals);
        diffuseColor.rgb=mix(diffuseColor.rgb,flower,smoothstep(.012,.065,diffuseColor.g));`)
    }
  }
}
function bed(b,x,z,h=1.2,y=0){
  b.post(x,y,z,h*.73,h*.54,0x555859,9,h*.76)
  b.post(x,y+h*.73,z,h*.08,h*.78,0x56595b,9)
  b.post(x,y+h*.81,z,h*.13,h*.74,0x3c5632,9,h*.69)
  const rand=random(45613)
  for(let i=0;i<32;i++){
    const a=rand()*tau,d=rand()*h*.73
    const u=x+cos(a)*d,v=z+sin(a)*d
    b.post(u,y+h*.93,v,h*(.05+rand()*.21),.09,[0x658047,0xe57960,0xe9a64a,0xd9475c,0x718c42][i%5],4,.067)
  }
}
function lamp(b,x,z,h,style=0){
  const color=style?black:0x545e5d
  b.post(x,0,z,h,.092,color,6,.06)
  b.post(x,0,z,.37,.183,color,7,.124)
  b.post(x,.37,z,.056,.124,steel,6)
  if(style){
    b.post(x,h-.16,z,.11,.16,black,7,.26)
    b.post(x,h-.05,z,.6,.23,0xffedc2,8,.35)
    b.post(x,h+.55,z,.31,.426,black,8,.09)
    b.post(x,h+.86,z,.16,.086,black,6,.02)
  }else{
    b.post(x,h-.14,z,.14,.275,0xfcf1cd,9,.51)
    b.post(x,h,z,.088,.567,black,9)
    b.post(x,h+.088,z,.118,.549,color,9,.27)
  }
}
function light(b,x,z,ang,go=false){
  b.post(x,0,z,3.54,.065,steel,8)
  b.post(x,0,z,.21,.115,black)
  b.box(x,3.07,z,.423,1.19,.25,0x152329,ang)
  for(let i=0;i<3;i++){
    const y=3.423-i*.357
    const [u,v]=from(x,z,ang,0,.138)
    const col=go?(i===2?0x43ffac:0x353238):(i===0?0xff4432:0x25332f)
    for(let s=0;s<8;s++){
      const pt=k=>{const [U,V]=from(u,v,ang,.136*cos(tau*k/8));return [U,y+.136*sin(tau*k/8),V]}
      b.face([u,y,v],pt(s),pt(s+1),null,col)
    }
    const [a,c]=from(x,z,ang,0,.21)
    b.box(a,y+.154,c,.312,.034,.23,black,ang,-1,1,true)
  }
  const [u,v]=from(x,z,ang,0,.13)
  b.box(u,1.02,v,.145,.38,.16,0xffaa23,ang)
  const [m,n]=from(x,z,ang,0,.218)
  b.panel(m,1.008,n,.109,.114,ang,0x1d669c)
}
function bench(b,x,z,a,objects,y=0){
  const mark=b.mark()
  for(const s of [-1,1]){
    const [u,v]=from(x,z,a,s*.736)
    b.box(u,y+.208,v,.105,.421,.6,black,a)
    const [r,t]=from(x,z,a,s*.736,-.255)
    b.box(r,y+.657,t,.068,.546,.064,black,a)
  }
  for(let j=0;j<5;j++){
    const [u,v]=from(x,z,a,0,(j-2)*.12)
    b.box(u,y+.46,v,2.035,.059,.11,brown,a)
    const [w,t]=from(x,z,a,0,-.243-j*.014)
    if(j<4)b.box(w,y+.563+j*.115,t,2.035,.102,.049,brown,a)
  }
  const vertical=abs(sin(a))>.8
  const seat={x:x+S,z:z+S,w:vertical?.616:2.06,d:vertical?2.06:.616,h:y+.94,seat:a,floor:y,stock:true}
  removable(seat,{x,z,kind:'bench',parts:mark()})
  objects.push(seat)
}
function transitStop(b,nav,x,z,a,name,route='7   SL'){
  const at=(t,v)=>from(x,z,a,t,v)
  const box=(t,y,v,w,h,d,c)=>{const [u,r]=at(t,v);b.box(u,y,r,w,h,d,c,a,-1,1,true)}
  box(0,2.72,0,9,.158,2.29,black)
  box(0,2.823,0,9.12,.069,2.35,steel)
  for(let i=-2;i<=2;i++){
    box(i*2.08,1.33,-.837,.087,2.66,.102,black)
    if(abs(i)===2)box(i*2.08,1.33,.75,.084,2.66,.088,black)
  }
  b.wall(at(-4.18,-.832),at(4.18,-.832),.17,2.432,0xc0e0ef,'glass')
  b.wall(at(-4.1,-.825),at(4.1,-.825),1.25,.071,0xdddcd5)
  for(const side of [-1,1]){
    b.wall(at(side*4.156,-.837),at(side*4.156,.737),.16,2.47,0xa8c6df,'glass')
    box(side*1.41,.46,-.385,2.4,.15,.42,brown)
    for(const k of [-.62,.62])box(side*1.41+k,.22,-.385,.081,.44,.177,black)
  }
  box(0,2.259,.842,4.319,.68,.11,black)
  const [u,v]=at(0,.91)
  b.sign(u,1.975,v,4.19,.58,a,name,blue)
  const [m,n]=at(-3.59,-.76)
  b.sign(m,.56,n,.784,1.42,a,'SL info','#eee','#333',(c,x,y,w,h)=>{
    c.fillStyle='#1759a2';c.fillRect(x,y,w,h*.16)
    for(let j=0;j<16;j++){c.fillStyle=j%2?'#444':'#9f9f9f';c.fillRect(x+w*.08,y+h*(.19+j*.047),w*.84,1.3)}
  },110)
  nav.box(x,z,8.35,1.71,a,0,2.78)
  const [r,s]=at(5.5,.02)
  const sign=localProp(b,nav,'sign',r,s)
  b.post(r,0,s,3.21,.062,steel,6)
  box(5.5,2.89,0,1.49,.79,.124,0xc33233)
  const [k,l]=at(5.5,.073)
  b.sign(k,2.69,l,1.42,.51,a,route,'#c23335','#fff','bold',44)
  sign(.18,.18,3.35)
}
function streetName(b,x,z,name,a=0,w=4.25){
  b.post(x,0,z,3.46,.052,0x60696e,6)
  b.box(x,3.181,z,w,.571,.091,black,a)
  for(const s of [-1,1]){
    const [u,v]=from(x,z,a,0,.057*s)
    b.sign(u,2.936,v,w-.08,.49,a+(s<0?PI:0),name,'#153e79','#fff','bold',44)
  }
}
function catenary(b,rails){
  // Suspended wire and low cross ties over the exact tram alignment.
  for(const [tram,p] of rails)if(tram&&p.length>18){
    let last=null
    for(let n=1;n<p.length;n++){
      const a=p[n-1],c=p[n],L=length(a,c)
      if(L<.08||Math.abs(a[0])>415)continue
      const angle=-atan2(c[1]-a[1],c[0]-a[0])
      b.link([a[0],5.59,a[1]],[c[0],5.59,c[1]],.021,0x323838,3)
      const N=ceil(L/37.2)
      for(let j=0;j<N;j++){
        const [u,v]=from(...a,angle,j*L/N)
        if(last&&hypot(last[0]-u,last[1]-v)<21.5 || abs(u-64)<11)continue
        const [x,z]=from(u,v,angle,0,u>100?5.3:4.15)
        if(inside(cut,x,z)||inside(fountain,x,z))continue
        b.post(x,0,z,7.27,.14,0x57615f,7,.081)
        b.link([x,6.21,z],[u,5.63,v],.038,black)
        b.link([x,7.04,z],[u,5.63,v],.02,slate,3)
        last=[u,v]
      }
    }
  }
}
export function publicSpace(group,mats,nav,data){
  const b=new Batch(mats),objects=[]
  const corner=(x,z,a)=>{
    const attach=localProp(b,nav,'signal',x,z)
    light(b,x,z,a,x<0)
    attach(.176,.176,3.56)
  }
  for(const [x,z,a] of [[-130,-34,0],[-120,-24,PI],[-120,-34,-PI/2],[-130,-24,PI/2],[-48,-35,0],[-40,-22,PI],[-35,3.8,PI/2],[8,30,PI],[115.5,44,PI],[104,62,0],[267,120,0],[278,98,PI],[-429,67,0],[-382,66,PI/2],[-391,55,-PI/2]])corner(x,z,a)
  for(const [x,z,name,a,w] of [[-113,-16,'Sergels torg',0,3.65],[-132,-40,'Klarabergsgatan',0,4.48],[-123,30,'Drottninggatan',-PI/2],[-127,-92,'Drottninggatan',PI/2],[30,12,'Hamngatan',-.38,3.43],[24,-61,'Sveavägen',.01,3.69],[-32,-274,'Hötorget',0,3.11],[-404,41,'Vasagatan',PI/2,3.44],[237,329,'Kungsträdgården',0,4.4],[-109,451,'Drottninggatan',PI/2]]){
    const attach=localProp(b,nav,'sign',x,z)
    streetName(b,x,z,name,a,w)
    attach(.141,.141,3.4)
  }
  transitStop(b,nav,-181,-22.46,PI,'T-Centralen')
  transitStop(b,nav,-208,-36.18,0,'T-Centralen')
  transitStop(b,nav,281.4,123.82,PI-.353,'Kungsträdgården')
  transitStop(b,nav,-394,31,PI/2,'Centralen')
  transitStop(b,nav,-398,90,PI/2,'Centralen')
  transitStop(b,nav,54,-185,PI/2-.133,'Hötorget')
  b.finish(group,'Signal heads, stops, street plates')
  for(const [x,z,a] of [[-72,33,PI],[-66,33,PI],[-60,33,PI],[-98,29,PI],[-92,29,PI],[-45,-41,0],[-50,-41,0],[-107,-40,0],[11,-55,0],[33,8,PI/2],[-26,31,0],[-21,31,0],[-125,88,PI/2],[-122,121,PI/2],[-40,-278,0],[-50,-278,0],[-419,69,PI/2],[-419,73,PI/2],[258,306,PI],[-280,61,0],[-706,280,PI/2]])bench(b,x,z,a,objects)
  for(const [x,z] of [[-97,-11],[-47,15],[-76,21],[-72,21],[-54,-5],[-95,20.5]]){
    if(nav.clear(x,z,low,.96)){
      bed(b,x,z,1.14,low)
      nav.box(x,z,1.57,1.57,0,low,low+1.23)
    }
  }
  for(const [x,z] of [[-113,28],[-99,28],[-48,30],[-28,33],[-14,-42],[4,-42],[41.1,13.3],[-119,-18],[-113,-43],[-406,47]]){
    bed(b,x,z,1.27)
    nav.box(x,z,1.7,1.7)
  }
  b.finish(group,'Benches and planters',true,true,145)
  summer(b,objects,nav)
  b.finish(group,'Sommartorg · terrasser',true,true,152)
  catenary(b,data.rails)
  b.finish(group,'Spårväg City · overhead',false,true,195)
  // Large civic lamps and low fixtures alternate along the square.
  for(const [x,z] of [[-114,25],[-94,26],[-81,26],[-75,30],[-55.5,30],[-35,28],[-116,-16],[-95,-17.35],[-80,-17],[-64,-16],[-51,-12],[-40,-2],[-35,11],[38,6],[24,32],[17,-41],[-7,-41],[-23,-42],[-41,-37],[-79,-39],[-103,-37],[-123,60],[-123,101],[-123,152],[-112,196]]){
    const attach=localProp(b,nav,'lamp',x,z),height=x>=-33?6.68:4.56
    lamp(b,x,z,height)
    attach(.25,.25,height+.2)
  }
  // Security bollards with contrasting stainless-steel bands.
  for(const [x,z] of [[-118,3],[-122,3],[-128,3],[-117,24.5],[-121,24.5],[-128,24.5],[-125,-48],[-129,-48],[-121,-48],[-29,-49],[-35,-49],[-38,32],[-35,32],[-32,32]]){
    const attach=localProp(b,nav,'bollard',x,z)
    b.post(x,.01,z,.859,.147,slate,8)
    b.post(x,.736,z,.088,.15,steel,8)
    attach(.29,.29,.865)
  }
  b.finish(group,'Promenade lighting',true,true,191)
  transitStop(b,nav,-233,1418,-.028+PI,'Slussen','SL')
  transitStop(b,nav,-283,1402,.203,'Slussen','SL')
  for(const [x,z,a] of [[-255,1323,1.52],[-259,1332,1.52],[-255,1327,1.52],[-253,1419,0],[-222,1461,-PI/2],[-190,1446,-.83],[-135,1419,-PI/2],[-136,1416,-PI/2],[-180,1308,PI/2],[-188,1293,PI/2],[-233,1329,PI/2]]){
    if(nav.clear(x,z,0,1.54))bench(b,x,z,a,objects)
  }
  for(const [x,z] of [[-166,1442],[-188,1432],[-224,1441],[-219,1422],[-252,1424],[-213,1389],[-245,1354],[-262,1310],[-132,1419],[-111,1402],[-82,1376]]){
    if(!nav.clear(x,z,0,.68))continue
    const attach=localProp(b,nav,'lamp',x,z)
    lamp(b,x,z,6.52)
    attach(.281,.281,6.63)
  }
  streetName(b,-182,1441,'Katarinavägen',-.829,3.8)
  b.finish(group,'Slussplan · benches and shelters',true,true,157)
  landscape(group,mats,nav,data,objects)
  return objects
}
function landscape(group,mats,nav,data,objects){
  canopy(mats)
  const rand=random(43647),sectors=new Map()
  function tree(x,z,H,planter=0,rose=false){
    // Keep the Norrbro and Riksplan processional sightlines open.
    if(x>-43&&x<34&&z>512&&z<628||z===634&&x>-8&&x<76)return
    // Sightline from the southern lawn to the principal jet at Karlaplan.
    if(z>121&&z<168&&x>1513&&x<1544)return
    if(!nav.clear(x,z,0,planter?1.44:.58))return
    const cell=Math.floor(x/230)+Math.floor(z/230)*40
    if(!sectors.has(cell))sectors.set(cell,new Batch(mats))
    const b=sectors.get(cell),h=H*(.87+.28*rand())
    if(planter){
      b.box(x,.344,z,2.58,.73,2.58,0xb6b1a6,0,M.granite)
      b.flat(x,.724,z,2.31,2.31,0,0x665b43)
      nav.box(x,z,2.61,2.61,0,0,.74)
    }
    const attach=localProp(b,nav,'tree',x,z)
    b.post(x,-.025,z,h*.605,.047*sqrt(h),0x554539,5,.075,false)
    const R=h*(.385+.065*rand())
    const tint=rose?0xfff5f2:[0xeee7b6,0xc5ddc1,0xe9efca,0xe7d999,0xc5cbbb,0xc6de9c][floor(rand()*6)]
    for(let i=0;i<3;i++){
      const a=i*PI/3+rand()*.43
      b.panel(x,h*.196,z,2.14*R,h*.846,a,tint,rose?'blossom':'leaves')
    }
    if(hypot(x,z)<457)for(let k=0;k<3;k++){
      const a=k*tau/3+rand()*.32
      b.link([x,h*.264,z],[x+cos(a)*R*.54,h*.586,z+sin(a)*R*.54],.048,0x584736,4)
    }
    attach(.34,.34,h*.605,0,-.04)
  }
  for(const [x,z] of [[-105,32],[-90,32],[-75,33],[-56.25,33],[-34,33],[-12,33],[16,34],[-116,-39],[-97,-40],[-78,-40],[-60,-40],[-43,-40],[-28,-55],[7,-55],[39,-15],[-420,36],[-415,81],[-417,94],[-17,-290],[-20,-316]])tree(x,z,6.15,1)
  for(let i=0;i<14;i++){
    const x=-171-i*14
    tree(x,-40.85,7.73);tree(x,-18.96,7.43)
    tree(133+i*14.75,53+i*5.56,6.43)
    tree(125+i*14.75,74+i*5.56,7.97)
  }
  // Twin double rows along the long axis of the 1998 mirror pool.
  for(let i=0;i<31;i++){
    const v=-39+i*7.7
    for(const n of [-1,1])for(const w of [15.32,25.61]){
      const [x,z]=from(273.02,198.05,-.156,v*.007+n*w,v)
      tree(x,z,i<10?7.27:9.94,0,i<10)
    }
  }
  for(const [x,z] of [[-286,36],[-290,22],[-286,72],[-241,83],[-215,80],[-225,32],[-236,17],[-268,11],[-258,7],[-274,87],[-284,101],[-289,87],[-301,61],[-288,56],[-226,45],[-198,65]])tree(x,z,12.6)
  // Designed alleys across the churchyards, with clear central axes.
  for(const [x,z,r,a] of [[-.54,-658.95,39,.015],[-1016.4,-40.7,41,-.466],[-89,1874.4,43,-.207]]){
    for(let i=0;i<20;i++)if(i%5!==0){
      const A=i*tau/20+a
      tree(x+sin(A)*r,z+cos(A)*r,11.67)
    }
  }
  // Lightly populate the mapped green spaces and waterfront boulevards.
  for(const r of data.gardens){
    const [x,z,X,Z]=bounds(r[0]),area=(X-x)*(Z-z)
    if(x>194&&x<321&&z>109&&z<388)continue
    for(let k=0;k<min(175,area/89);k++){
      const u=x+(X-x)*rand(),v=z+(Z-z)*rand()
      if(!inside(r[0],u,v)||r.slice(1).some(q=>inside(q,u,v)))continue
      if(u>-320&&u<-261&&v>682&&v<733&&abs(u+294-(v-679)*.267)<20.2)continue
      if(hypot(u-1520,v-103)<29 || (u>545&&u<630&&v>-423&&v<-334&&abs(u+v-228)<16))continue
      if(u>1020&&u<1112&&v>1044&&v<1137)continue
      if(u>1056&&u<1134&&v<1062&&v>992)continue
      tree(u,v,7.25+4.41*rand())
    }
  }
  for(let i=0;i<26;i++){
    tree(-207+i*13,452.5,7.93)
    tree(-183+i*11.9,634,8.46)
  }
  for(let i=0;i<11;i++){
    tree(-291+3.26*i,1285+8.23*i,8.52)
    tree(-304+3.35*i,1285+8.23*i,9.52)
    tree(-202+i*9.23,1446+i*11.83,6.22,i%2)
    tree(-53.14+i*10.46,1340.17-i*8.98,7.19)
  }
  for(const [x,z] of [[-231,1424],[-219,1427],[-252,1458],[-278,1324],[-270,1343],[-256,1322],[-246,1316],[-292,1429],[-289,1442],[-251,1483],[-234,1485],[-186,1451],[-179,1436],[-168,1454],[-169,1447]])tree(x,z,6.78,1)
  for(const b of sectors.values())b.finish(group,'Plane trees and lindens',true,true,395)
  const b=new Batch(mats)
  // Long basin and promenades beneath the twin allées in Kungsträdgården.
  const angle=-.156
  const p=(u,v)=>from(273.02,198.05,angle,u,v)
  const jets=[]
  b.flat(273.02,.022,198.05,46.54,75.51,angle,0xe3ded9,M.pavement,[0,0,9,16])
  for(const v of [-1,1])for(const s of [-1,1]){
    const [x,z]=p(v*14.64,s*17.53)
    if(nav.clear(x,z,0,1.27))bench(b,x,z,angle-PI/2*v,objects)
  }
  for(const s of [-1,1]){
    const [x,z]=p(s*6.992,0)
    b.box(x,.104,z,.46,.39,53.79,0xc0bdb4,angle,M.granite)
    const [u,v]=p(0,s*26.73)
    b.box(u,.104,v,14.4,.39,.45,0xc0bdb4,angle,M.granite)
    nav.box(u,v,14.43,.45,angle,0,.29)
    for(let j=0;j<14;j++){
      const [m,n]=p(s*20,-34+j*14.7)
      if(!nav.clear(m,n))continue
      const attach=localProp(b,nav,'lamp',m,n)
      lamp(b,m,n,3.96,1)
      attach(.23,.23,4.9)
    }
  }
  b.flat(273.02,.202,198.05,13.89,53.19,angle,0xace0de,M.water,[0,0,2.57,6.12])
  nav.box(273.02,198.05,14.25,53.53,angle,0,.32)
  for(let i=0;i<9;i++){
    const [x,z]=p(0,-23+i*5.75)
    const H=1.36+(i%2?.28:.88)
    b.post(x,.201,z,H*.74,.084,0xd7e9ed,6,.034,false)
    for(let j=0;j<64;j++)jets.push(x,z,H+.3*rand(),rand(),rand(),rand())
    for(let j=0;j<6;j++){
      const a=j*PI/3
      const pt=t=>[x+cos(a)*t*1.52,.213+3.89*t*(1-t),z+sin(a)*t*1.52]
      for(let k=0;k<5;k++)b.link(pt(k/5),pt((k+1)/5),.021,0xd6ecf1,3)
    }
  }
  mist(group,mats,jets,'Spegeldammen')
  for(const s of [-1,1]){
    const [x,z]=p(17.81*s,94)
    b.flat(x,.018,z,8.05,134,angle,0xe2c993,M.gravel,[0,0,2.33,30])
    for(const d of [54,77,102,115,137]){
      const [u,v]=p(14.71*s,d)
      if(nav.clear(u,v,0,1.27))bench(b,u,v,angle-PI/2*s,objects)
    }
  }
  b.post(262.7,0,265.4,.72,7.6,0x8d8982,32,7.82)
  b.post(262.7,.74,265.4,.13,7.13,0x566d6f,28)
  b.post(262.7,.86,265.4,2.6,2.15,0x636358,11,.95)
  b.post(262.7,3.46,265.4,.6,1.94,0x527168,12,2.3)
  nav.box(262.7,265.4,14.4,14.4,0,0,1)
  b.finish(group,'Kungsträdgården',true,true,288)
}

// Temporary summer furniture. Leave the two walking axes through the
// triangle pattern clear and sit on the same elevation as the paving.
function summer(b,objects,nav){
  for(const [x,z,c,a] of [[-90,-6.41,0xe3aa42,0],[-81,-6.41,0xbe5440,0],
    [-62.6,-4.88,0x366962,0],[-84.4,18.652,0x338c88,PI],[-66.2,19.74,0xc98542,PI]]){
    const s=a===0?1:-1
    const y=low
    b.box(x,y+.133,z,3.98,.263,1.9,c)
    b.box(x,y+.377,z,3.76,.233,1.62,0xa1744d)
    for(let i=0;i<11;i++)b.box(x,y+.512,z+(i-5)*.136,3.66,.044,.126,0xdcab72)
    b.post(x,y+.527,z,.547,.486,0x485c49,10,.636)
    b.post(x,y+1.106,z,.275,.595,0x5e803e,9,.465)
    nav.box(x,z,3.99,1.92,0,y,y+1.34)
    if(x!==-62.6)parasol(b,x,z,y+.356,2.27,c,0xffeac1)
    bench(b,x,z+s*1.382,a,objects,low)
    for(const k of [-1,1]){
      const u=x+k*1.621
      b.box(u,y+.79,z,.651,.538,1.472,c)
      b.box(u,y+1.088,z,.59,.185,1.333,0x506c3b)
      for(let j=0;j<7;j++)b.post(u+.107*sin(j*1.4),y+1.158,z+(j-3)*.17,.145+.075*cos(j*2.7),.136,j%3?0x78914c:0xed7254,5,.094)
    }
  }
  // The roof terrace sits behind the original metal parapet.
  for(let i=0;i<9;i++){
    const x=-76+i*8.46
    parasol(b,x,43,20.87,2.04,0xcab691,0xe7d5b9)
    b.post(x,20.78,43,.771,.113,black,6)
    b.post(x,21.539,43,.085,.885,brown,10)
    b.box(x,21.166,40.31,4.27,.767,.717,0x574b3f)
    b.box(x,21.641,40.31,4.16,.403,.65,0x687243)
  }
  for(const x of [-85,-80,-75,-68,-61,-55,-50,-44,-40,-32,-25,-17]){
    b.box(x,24.12,53.42,2.35,.993,1.74,0x635f55,0,M.roof)
    b.box(x,24.62,53.42,2.43,.122,1.86,0xb7b4af)
  }
  flag(b,-108,20.78,43.72,7.53,-.154,3.184)
  for(const x of [-77,-71.42,-65.93]){
    const attach=localProp(b,nav,'table',x,35.86)
    cafe(b,x,35.86,0,0,0xd97559)
    attach(2.42,1.15,2.32)
  }
  // Cycle stands. A U made of two uprights and a horizontal rail, spaced
  // to align with the rack-mounted rideable bikes.
  for(const [x,z,n] of [[-116.03,-13.351,4],[-219.82,-39.55,8],[39.22,.42,4],[-411.47,44.82,5],[-117.65,66,8]]){
    for(let i=0;i<n;i++){
      const Z=z+i*.911
      if(!nav.clear(x,Z,0,.653))continue
      const attach=localProp(b,nav,'rack',x,Z)
      for(const s of [-1,1])b.post(x+s*.43,0,Z,.871,.033,steel,4)
      b.box(x,.875,Z,.939,.067,.067,steel)
      attach(.937,.115,.884)
    }
  }
}
