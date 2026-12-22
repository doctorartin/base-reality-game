// The last approaches in Dockan and Nyhamnen. Both passages are
// covered walkways above a road, not occupied plots at the street level.
// Dimensions in metres, with clearances matched to the navigation data.
import {front,pane} from './heritage.js'
import {elevation} from './detail.js'
import {A} from './materials.js'
import {storefront} from './retail.js'
const {min,max,ceil,round}=Math
const cloud=0xf5f2e9,alloy=0xc4caca,pastry=0xd4cabe,graphite=0x323d42
const gunmetal=0x54636a,clay=0xb15b3e,blue=0x335778,smoke=0x7d8b8b
export function upright(f,x,y,w,h,text,color,bg,v=.245){
  f.box(x,y+h/2,w+.081,h+.162,.237,graphite,v-.125)
  const step=h/text.length
  for(let i=0;i<text.length;i++)f.sign(x,y+step*(text.length-i-1),w,step,text[i],bg,color,v,'bold',31)
}
function glazing(f,l,w,y,h,n,near,paint=graphite){
  if(w<=.23)return
  f.panel(l,y,w,h,paint,.051)
  f.panel(l+.083,y+.101,w-.166,h-.204,0xe5efeb,.069,A.curtain,[0,0,n/4,Math.max(1,round(h/3))/4],.839)
  if(near){
    for(let i=1;i<n;i++)f.panel(l+i*w/n-.026,y,.052,h,paint,.079)
    f.lip(l+w*.5,y-.029,w+.094,.093,.164,paint,.041)
    if(h>1.68)f.panel(l,y+h*.758,w,.058,paint,.092)
  }
}
function covered(b,q,near){
  const upper=q.h,low=q.base,H=upper-low,harbour=q.id===963222
  const sill=harbour?1.068:.585
  b.surface(q.poly,upper,gunmetal,A.roof,3.54)
  b.surface(q.poly,low,harbour?0x998e7f:0x797e82,A.cast,2.4)
  for(let i=0;i<4;i++){
    const f=front(b,q,i),w=f.w,n=ceil(w/(harbour?1.593:1.518))
    f.panel(0,low,w,H,harbour?cloud:alloy,0,A.cast,[0,0,w/3,H/3])
    if(w<6)continue
    f.lip(w*.5,upper-.106,w,.213,.171,gunmetal)
    f.lip(w*.5,low+.141,w,.281,.11,harbour?gunmetal:graphite)
    glazing(f,.146,w-.292,low+sill,H-sill-.395,n,near)
    if(!near)continue
    if(harbour){
      for(let j=0;j<=n;j+=2)f.panel(.184+j*(w-.384)/n,low+.28,.048,H-.422,alloy,.112)
      f.lip(w*.5,low+sill-.088,w,.109,.154,blue)
    }else{
      for(let j=0;j<n;j+=2)f.beam(j*w/n,low+.357,(j+2)*w/n,upper-.217,.13,alloy,.158)
    }
    // Drain edge and shallow cross-girders, kept wholly above headroom.
    if(i===0)for(let j=0;j<n;j+=2){
      const o=front(b,q,2),u=(j+.5)/n
      b.rail(f.pt(u*w),o.pt((1-u)*o.w),low-.013,.112,.166,gunmetal,A.cast)
    }
  }
}

function terminal(b,q,near){
  const H=q.h,small=q.id===791010
  b.surface(q.poly,H,0x596165,A.roof,3.55)
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),w=f.w,main=small?i===7:i===9
    f.panel(0,-.076,w,H+.073,0xe8e5de,0,A.cast,[0,0,w/3.2,H/3],.891)
    f.lip(w*.5,H-.103,w,.175,.131,gunmetal)
    if(w<1.486)continue
    if(!near){
      f.panel(.166,4.981,w-.335,2.386,0xf5eee1,.028,A.curtain,[0,.25,ceil(w/1.82)/4,.5])
      continue
    }
    if(!small&&(i===1||i===3||i===12||i===13)){
      f.panel(0,.141,w,1.173,smoke,.047,A.dressed,[0,0,w/3.17,.54])
      continue
    }
    f.panel(.016,.017,w-.032,.565,gunmetal,.069,A.cast,[0,0,w/2.5,.51])
    f.lip(w*.5,4.573,w,.198,.257,cloud,.024,true)
    glazing(f,.261,w-.522,4.957,2.371,max(1,round(w/1.743)),near)
    for(let j=1;j<w/2.241;j++)f.panel(j*2.241-.048,7.573,.089,H-7.651,smoke,.047)
    if(main){
      const center=small?w*.525:w*.61
      const length=small?5.56:9.11
      f.panel(center-length*.5-.211,-.014,length+.421,3.832,blue,.128)
      for(const s of [-1,1]){
        const u=center+s*length*.247
        glazing(f,u-length*.229,length*.458,.123,2.957,3,true)
        f.panel(u-length*.225,.116,length*.45,2.926,0xabbdc9,.15,A.curtain,pane(s+1,3,4,4))
        for(const m of [-1,1])f.box(u+m*.071,1.272,.04,.733,.129,alloy,.226)
      }
      f.sign(center,3.235,min(length-.522,6.53),.491,'FÄRJETERMINALEN','#254c69','#fcfaf2',.186,'bold',39)
      f.lip(center,4.019,length+.518,.258,1.729,graphite,.055,true)
    }else if(w>6)glazing(f,w*.255,.605*w,.855,1.983,max(3,round(w/2.513)),true)
  }
  if(near){
    const f=front(b,q,small?7:9)
    f.box(f.w*.49,H+.725,small?3.2:7.6,1.461,3.85,pastry,-3.762,A.cast)
    for(let j=0;j<3;j++)f.panel(f.w*.49-1,H+.372+j*.239,2.063,.138,graphite,-1.803)
  }
}

function campus(b,q,near){
  const hall=q.id===127819,H=q.h
  b.surface(q.poly,H,0x585452,A.roof,4.52)
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),w=f.w,long=w>43
    const base=hall||i%4?clay:0x95543e
    f.panel(0,-.191,w,H+.191,base,0,A.bond,[0,0,w/3.28,H/3.18],.844)
    f.lip(w*.5,H-.137,w,.271,.135,graphite)
    if(w<2.82)continue
    const podium=hall?4.724:3.64,entry=hall&&i===2,exam=!hall&&i===17
    const frames=max(1,round(w/(hall?6.48:5.82))),g=w/frames
    if(!near){
      const rows=hall?2:4
      f.panel(.463,.936,w-.926,H-1.785,0xd7d8d1,.025,A.curtain,[0,0,w/7.42,rows/4],.844)
      continue
    }
    f.lip(w*.5,.387,w,.796,.158,0x777878,.019,true)
    for(let k=0;k<frames;k++){
      const u=(k+.5)*g,x=k*g
      if(long)f.box(x+.103,H*.478,.363,H*.961,.292,0x9c533c,.108,A.bond,3.173)
      if(entry&&k>=3&&k<7||exam&&k>=3)continue
      const left=x+.481,span=g-.769
      if(hall){
        glazing(f,left,span,podium,4.691,4,true)
        for(let l=0;l<=2;l++)f.panel(left,podium+.983+l*1.065,span,.06,graphite,.093)
        for(let l=1;l<4;l++)f.panel(left+span*.25*l-.027,podium,.055,4.69,graphite,.094)
      }else{
        for(let j=1;j<4;j++)glazing(f,left,span,podium*j+.321,2.663,3,true)
      }
      const restaurant=entry&&k<3||!hall&&i===14&&k===4
      if(restaurant){
        const label=hall?k===1?'UBÅTSHALLEN':'':'HAMNARÄTT'
        storefront(f,u,span,podium-.368,label,true,{stock:'counter',frame:graphite,seed:k+3,bg:'#313739'})
      }else if(long&&k%6===1){
        glazing(f,left,span,.176,3.15,3,true)
        f.panel(u-.621,.106,1.234,2.51,0xd9ded8,.146,A.curtain,[.208,.171,.414,.392])
        for(const j of [-1,1])f.box(u+j*.065,1.29,.069,.635,.109,alloy,.236)
        f.lip(u,3.011,g*.604,.131,.929,gunmetal,.089,true)
      }else glazing(f,left,span,.964,hall?2.611:2.271,3,true)
    }
    if(entry||exam){
      const x=3*g,W=entry?4*g:w-x,c=entry?30.803:w-3.84
      const y=H-.844
      glazing(f,x+.15,W-.391,.096,y,ceil(W/1.535),true,graphite)
      for(let k=1;k<y/1.985;k++)f.panel(x+.147,k*1.986,W-.377,.078,graphite,.117)
      if(W>4){
        f.box(c,1.681,4.159,3.345,.552,graphite,.36,A.cast)
        for(let j=0;j<4;j++){
          f.panel(c-1.982+j*1.001,.174,.954,2.639,0xdce9e7,.656,A.curtain,pane(j+1,2,4,4))
          f.panel(c-1.982+j*1.001,1.138,.954,.092,0xc0c5be,.681)
        }
        f.lip(c,3.433,5.579,.213,2.488,alloy,.169,true)
        f.sign(c,2.897,2.99,.321,exam?'Malmö universitet':'ÖSTRA VARVSGATAN 9','#172632','#fcfaf2',.659,'bold',31)
      }
      upright(f,x+.733,3.907,.775,y-4.219,entry?'UBÅTSHALLEN':'TENTAMEN','#fafffe','#303738',.444)
    }
  }
  if(hall){
    const f=front(b,q,2)
    for(let k=0;k<4;k++){
      const u=f.w*.5,d=-5.164-k*7.694
      f.box(u,H+.641,98.647,1.271,3.447,gunmetal,d,A.roof)
      if(!near)continue
      f.panel(u-49.193,H+.124,98.391,.965,0xb7d8d8,d+1.754,A.curtain,[0,0,17,.244])
      f.lip(u,H+1.273,98.695,.116,.093,graphite,d+1.729)
    }
  }
}
export const highPasses={
  963222:covered,756067:covered,791010:terminal,788065:terminal,
  127819:campus,859301:campus
}

// Preserve the marked path under both decks. Lamps, bicycle parking
// and perennials belong to the sides of each entrance, not the street.
export function campusStreet(data,nav,claim,add){
  for(const q of data.houses){
    if(q.id===127819||q.id===859301){
      const hall=q.id===127819
      const f=front(null,q,hall?2:17)
      if(hall){
        for(let i=0;i<5;i++){
          add('tree',...f.pt(7.451+i*21.188,6.426),f.angle,.383,.383,5.75+i%3)
          add('bench',...f.pt(9.162+i*21.188,4.876),f.angle,1.97,.57,.97)
        }
        for(const u of [16.38,18.79,21.04,40.46,42.85,45.21,75.44,77.53,79.7])
          add('bicycle_parking',...f.pt(u,3.073),f.angle,1.83,1.68,1.15)
        for(const u of [28,33.552,48.532,72.618,93.657])add('planter',...f.pt(u,1.769),f.angle,.98,.98,.922)
        for(const u of [12.122,51.036,99.704])add('lamp',...f.pt(u,5.201),f.angle,.16,.16,5.8)
      }else{
        for(let i=0;i<4;i++)add('bicycle_parking',...f.pt(2.086+i*4.194,2.904),f.angle,1.83,1.68,1.15)
        for(const u of [4.143,12.747,21.099])add('planter',...f.pt(u,2.782),f.angle,.982,.982,.923)
      }
    }
  }
  // Färjeterminalen. The former loading apron is now a temporary
  // public square with a painted field. Use an original maritime
  // band pattern in its colours. Keep the existing service lane open.
  const west=[100.783,-437.752],east=[124.254,-450.645]
  const grid=elevation(null,west,east)
  claim({name:'Färjeterminalen · kaj',x:116,z:-454,l:90,t:-467,r:132,d:-438},(b,q,near)=>{
    const f=elevation(b,west,east),l=f.w,h=16.714
    const colors=[0x3a6e9a,0x497ba2,0x7d7bb1,0xa39dc1]
    for(let i=0;i<16;i++){
      const u=l*i/16,v=l*(i+1)/16
      const j=i%8,k=(i+1)%8,w=1+Math.abs(j-4)*.783,r=1+Math.abs(k-4)*.783
      const p=[0,w,w+2.03,w+6.283,w+8.522,h]
      const e=[0,r,r+2.03,r+6.283,r+8.522,h]
      for(let m=0;m<5;m++)b.face(f.at(u,.009,-p[m]),f.at(v,.009,-e[m]),f.at(v,.009,-e[m+1]),f.at(u,.009,-p[m+1]),
        colors[(m+1)%4],A.cast,[u/3,.231,v/3,.909])
    }
    if(!near)return
    for(let j=0;j<3;j++){
      const u=j*6.815+3.03
      f.box(u,2.692,.051,5.422,.055,alloy,-h+.431)
      f.panel(u,2.113,.941,3.035,[0xd2cb89,0xb45656,0x5780aa][j],-h+.434)
    }
  },286,56)
  for(const u of [3.03,9.845,16.66]){
    nav.block(...grid.pt(u,-16.283),.078,.078,grid.angle,5.46)
    add('bench',...grid.pt(u+1.619,-15.733),grid.angle,1.976,.574,.967)
  }
}

