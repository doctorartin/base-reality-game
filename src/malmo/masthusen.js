// Masttorget. Use the independent survey points to anchor the five
// premises facing the square. No in-store hall or customer corridors
// behind these shopfronts are playable.
import {from} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,pane} from './heritage.js'
import {frontage,storefront,blade} from './retail.js'
import {loggia,lobby} from './housing.js'
import {upright} from './elevated.js'
import {nameplate} from './addresses.js'
import {arcadeDeck} from './arcades.js'
import {tables} from './streetcraft.js'
const white=0xf5f2e8,cast=0xb9b8ad,slate=0x465059,ink=0x292f33,steel=0x949c9c
const {round,min,max,cos}=Math
const paint={trim:steel,awning:0x975849}

function bay(f,x,y,l,h,slot,c=slate,near=true){
  f.panel(x-l/2-.078,y-.085,l+.156,h+.174,0x151f26,.033)
  f.panel(x-l/2,y,l,h,0xf6f8f2,.046,A.curtain,pane(slot,Math.floor(y/3.6),4,4))
  if(near){
    f.panel(x-.038,y,.076,h,c,.064)
    if(slot%3===0)f.panel(x-l/2,y+h*.34,l,.054,c,.067)
    f.lip(x,y-.055,l+.195,.09,.157,c,.067)
  }
}
function atrium(f,w,h,near){
  const n=round(w/1.76)
  f.panel(0,.01,w,h,ink,.027)
  f.panel(.127,.18,w-.254,h-.328,0xc3e0e0,.071,A.curtain,[0,0,n/4,round(h/3)/4],.89)
  if(near){
    for(let i=1;i<n;i++)f.lip(w*i/n,h*.5,.087,h,.154,slate,.083)
    for(let y=1.531;y<h;y+=1.715)f.panel(.02,y,w-.04,.081,ink,.101)
  }
}
function maxi(b,f,h,near){
  const l=48.152,w=f.w-l-.311
  // The combined sign and thin red fascia follow the actual upper bar.
  f.panel(l,-.06,w,h+.178,ink,.089,A.cast,[0,0,w/3,h/3],.776)
  if(near)for(let k=0;k<6;k++){
    const u=l+w*(k+.5)/6
    storefront(f,u,w/6-.138,h-1.715,null,true,
      {stock:'press',door:k===3||k===4,seed:k+2,frame:ink,back:.106,display:k!==3&&k!==4})
    f.panel(u-w/12+.138,1.173,w/6-.276,.088,0xd3cdba,.383)
    if(k===3||k===4)f.panel(u-w/12+.201,2.284,w/6-.402,.13,0xc33125,.387)
  }
  const u=l+w*.605
  f.lip(u,h-.927,w*.784,1.364,.247,ink,.112)
  f.sign(u-3.791,h-1.53,5.182,1.175,'MAXI','#262d2e','#f43c30',.379,'bold',49)
  f.sign(u+.322,h-1.154,2.79,.766,'ICA','#262d2e','#ff342c',.379,'bold',43)
  f.sign(u+.331,h-1.538,3.291,.348,'STORMARKNAD','#262d2e','#fff7ef',.383,'bold',23)
  if(!near)return
  f.sign(u+3.878,h-1.365,2.097,.692,'7–22','#262d2e','#fff7ef',.38,'bold',34)
  f.lip(w*.5+l,h-1.659,w,.173,1.526,ink,.062,true)
  f.panel(l,h-1.665,w,.074,0xb52e21,1.604)
  for(let i=0;i<8;i++){
    const x=l+w*(i+.5)/8
    f.lip(x,h-1.801,.427,.049,.245,0xf9e4b7,.836,true)
  }
}
function lower(b,f,h,near,i,q){
  const w=f.w,west=q.id===95443,east=q.id===776512,student=q.id===239724
  const side=(x,end,title,bg,stock,entry,opts={})=>frontage(f,x,end-x,h-.364,title,near,
    {step:3.26,frame:ink,stone:slate,bg,stock,entry,seed:i*5,...opts})
  if(west&&i===1){
    side(.309,17.464,'BAKA','#47342a','bakery',.455)
    side(17.869,31.375,'CURRY REPUBLIK','#983927','counter',.19)
    side(31.918,47.631,'Apoteket','#174733','press',.698,{fg:'#a6dc47'})
    maxi(b,f,h,near)
    if(near){
      blade(b,f,40.31,3.662,1.174,.488,'Apoteket','#235334','#dcebb4',true)
      for(let j=0;j<4;j++)f.awning(2.782+j*4,3.47,3.817,1.581,.395,0xdbc2a1)
    }
    return
  }
  if(west&&i===2){
    side(.23,w-.231,'Systembolaget','#265542','press',.695,{fg:'#f0df92'})
    if(near)blade(b,f,w-4.137,3.05,1.315,.736,'Systembolaget','#2e6241','#ffeaa3',true)
    return
  }
  if(east&&i===7){
    side(.244,15.175,'THAP THIM','#552222','counter',.657)
    side(15.845,36.371,'','#4a3339','office',.42)
    side(36.896,57.571,'CAKERIET','#f3efe3','bakery',.39,{fg:'#37333c'})
    side(57.935,w-.403,'SUBWAY','#165d37','counter',.537,{fg:'#f8d345'})
    if(near){
      for(const u of [4,10,40.447,45.68,50.967,55.413])f.awning(u,h-1.217,4.118,1.553,.63,u<15?0x753827:0xf5eee2)
    }
    return
  }
  if(student&&(i===1||i===2)){
    const width=min(16,w*.91)
    side(.22,w-.22,null,'#2c3030','office',.39)
    if(i===2){
      const x=w*.339
      upright(f,x+width*.57,3.883,.956,q.h-4.519,'BASECAMP','#fcf5e8','#282323')
      f.lip(x,3.377,width,.338,2.247,ink,.059,true)
      f.sign(x,3.249,3.477,.261,'BASECAMP','#232425','#f9f8ef',2.338,'bold',23)
    }
    return
  }
  if(q.id===606056&&i===1){
    side(.152,15.931,'MASTEN 2','#22292b','books',.382)
    if(near){
      f.lip(6.033,3.374,7.66,.214,2.408,slate,.063,true)
      f.sign(6.04,3.288,2.65,.195,'Masten 2','#282527','#fbfbef',2.481)
      blade(b,f,13.053,3.711,1.32,.481,'Bibliotek','#394951','#f7f5ee',true)
    }
    upright(f,2.492,4.062,.799,6.553,'BIBLIOTEK','#f9f8e9','#384754')
    side(16.696,25.968,null,'#244753','office',.275)
    side(26.212,37.346,'House of Mica','#eee7df','fashion',.296,{fg:'#352521'})
    side(37.782,w-.307,null,'#3f505b','office',.631)
    return
  }
  const n=Math.max(1,round(w/3.486)),g=w/n
  for(let k=0;k<n;k++){
    const u=g*(.5+k),n0=q.plates?.[i]?.[2].find(([p])=>Math.floor(p*n/1000)===k)?.[1]
    if(near&&(n0||w>18&&k===1))lobby(f,u,.031,min(2.37,g-.378),h-.71,paint,n0,k)
    else bay(f,u,.63,min(g-.516,2.714),h-1.396,k,ink,near)
  }
}
function block(b,q,near){
  const library=q.id===606056,student=q.id===239724,west=q.id===95443,east=q.id===776512
  const H=q.h,h=library?4.252:student?3.734:5.057,step=(H-h-.317)/(q.floors-1)
  b.surface(q.poly,H,slate,A.roof,3.319)
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),w=f.w,key=3*i+q.id
    const light=library&&i%2===0
    const colour=light?0xeee7d9:student?0x8e573d:east?0x4c4845:0x50413c
    f.panel(0,-.015,w,H+.015,colour,0,student?A.cast:A.bond,[0,0,w/3.29,H/3.134],.938)
    if(w<2.74)continue
    f.lip(w*.5,H-.137,w,.193,.163,slate)
    const n=max(1,round(w/(student?2.654:3.416))),d=w/n
    if(!near||!q.front.includes(i)){
      const F=(H-h-.681)
      f.panel(.228,h+.239,w-.456,F,light?0xf9f3ea:0xa99f95,.018,A.room,[0,0,n/4,(q.floors-1)/3])
      if(q.front.includes(i))lower(b,f,h,false,i,q)
      else if(w>12&&student)atrium(f,w,h-.168,near)
      continue
    }
    f.panel(.021,.017,w-.042,.594,0x797771,.038,A.dressed,[0,0,w/4.2,.312])
    lower(b,f,h,near,i,q)
    f.lip(w*.5,h+.026,w,.152,.236,slate,.08,true)
    for(let k=0;k<n;k++){
      const u=(k+.5)*d,L=k*d
      if(student){
        const metal=k%5===1?0x885742:0xb47758
        f.panel(L,h+.106,d-.049,H-h-.327,metal,.018,A.cast,[0,0,d/3.21,(H-h)/4.3])
        f.lip(L,h*.5+H*.5,.096,H-h-.217,.17,0x965c44)
      }else if(!library&&!east&&i===1)f.lip(L,H*.5+h*.5,.254,H-h-.22,.127,colour)
      for(let j=1;j<q.floors;j++){
        const s=key+3*k+11*j,a=h+(j-1)*step
        const has=(library||east&&i===7)&&k%4===1&&j%3!==0
        const x=student?u+.146*cos(k*8):u
        const W=min(d-.425,d*(has?.847:student?.572:.718))
        if(W<.618)continue
        bay(f,x,a+(has?.19:.41),W,step-(has?.476:.977),s,light?steel:slate)
        if(has)loggia(b,f,u,a+.101,d-.074,1.458,s,paint)
        if(student)f.panel(x-W/2,a+.174,W,.143,0x6a4836,.039)
      }
    }
    if(q.plates?.[i]?.[0])nameplate(f,{name:q.plates[i][0],u:w-2.122,width:2.245},h+.183)
  }
}
function deck(b,q,near){
  const H=q.h,wall=0x675e55
  b.surface(q.poly,H,0x636869,A.cast,4.715)
  arcadeDeck(b,q,near,cast,A.cast)
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),w=f.w,y=q.pass.cuts[i]?q.pass.height:0
    if(!y)f.panel(0,-.04,w,4.375,wall,.022,A.bond,[0,0,w/3.28,1.364])
    f.panel(0,y||4.308,w,H-(y||4.308),0x363735,0,A.cast,[0,0,w/3.5,H/4])
    if(w<1.334)continue
    f.lip(w*.5,H-.148,w,.283,.176,slate)
    if(!q.front.includes(i))continue
    for(const level of [4.739,7.685]){
      f.lip(w*.5,level,w,.637,.213,cast,.054,true)
      if(!near)continue
      f.panel(.042,level+1.415,w-.084,.056,steel,.14)
      for(let j=.136;j<w;j+=.482)f.panel(j,level+.109,.076,2.394,0x958d81,.136)
    }
    if(!near||y||w<12)continue
    const n=round(w/5.732)
    for(let j=0;j<n;j++){
      const u=(j+.5)*w/n
      f.lip(j*w/n,2.154,.236,4.318,.469,slate)
      if((i===14||i===11)&&j===1){
        f.panel(u-2.389,.03,4.78,3.311,0x283335,.073,A.cast)
        f.sign(u,3.543,4.482,.608,'P   MASTEN','#28567a','#f7faff',.095,'bold',28)
        for(let l=0;l<26;l++)f.panel(u-2.369,.089+l*.119,4.74,.026,steel,.112)
      }else glazing(b,f,u,w/n)
    }
  }
  function glazing(b,f,u,g){
    f.panel(u-g*.423,.779,g*.846,2.452,0xbfb5ac,.036,A.curtain,[0,0,.512,.25])
    f.lip(u,.724,g*.846,.143,.179,cast)
  }
}

export const mastHouses={95443:block,606056:block,776512:block,239724:block,166925:deck}

export function mastSquare(data,nav,claim,add){
  for(const q of data.houses){
    if(q.id===95443)tables(data,nav,claim,q,'Masttorget · väst',arrange=>{
      arrange(1,[2.663,5.341,13.756,22.621],[.886,16.572,27.965],0xb8834c,[15.348,'BAKA'],0x35312d,1.561)
    })
    if(q.id===776512)tables(data,nav,claim,q,'Masttorget · öst',arrange=>{
      arrange(7,[4.033,10.437,36.886,40.121,48.686,54.881],[1.726,13.882,34.209,56.817],0x919887,[46.518,'CAKERIET'])
    })
    if(q.id===606056||q.id===239724){
      const f=front(null,q,q.id===606056?1:2)
      const stops=q.id===606056?[11.752,14.116,16.486]:[7.331,9.5,11.741,32.654,35,37.316,39.539]
      for(const u of stops)add('bicycle_parking',...f.pt(u,2.448),f.angle,1.752,1.721,1.128)
    }
  }
  for(const [x,z,a] of [[-1122,-279,-.472],[-1150.153,-295.38,1.31],[-1134.76,-335.168,-.523]]){
    for(const u of [-2.121,0,2.121])add('bicycle_parking',...from(x,z,a,u),a,1.65,1.68,1.14)
  }
}
