// Public faces of Centralplan and Södra Nyhamnen. The installed north
// Builder Kit frontage still takes precedence here, including its lifts.
import {tint} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,pane} from './heritage.js'
import {storefront,frontage,blade} from './retail.js'

const {round,min,max,floor}=Math
const black=0x262727,white=0xf9f4e3,lead=0x565956,iron=0x333632,clear='#00000000'
const greens=[0xb7cd49,0x569b54,0x829c2d,0x216d5d]
function vase(b,q,near){
  // The tapered plan follows the bends of both streets. Four families of
  // green frit stand proud of a dark curtain wall. The lines of reflection
  // turn with the footprint, with stacks staggered between storeys.
  const H=q.h,sill=4.398,g=(H-sill-1.026)/5
  b.extrude(q.ring,-.082,H+.082,0x273b2f,-1,1,lead)
  const firms={0:'ÅLANDSBANKEN',3:'GULLIKSSON',6:'MANNHEIMER SWARTLING',8:'Novo Nordisk',13:'STRÖM & GULLIKSSON'}
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),w=f.w,n=max(2,round(w/1.125)),step=w/n
    const bakery=i===9
    f.panel(0,0,w,sill+.141,0xc0c6b7,.021,A.curtain,[0,0,n*.225,.25])
    f.panel(0,sill,w,H-sill,0xb4dec5,.021,A.curtain,[0,0,n*.22,1.312])
    f.lip(.5*w,H-.204,w+.092,.247,.131,0x85927c)
    if(bakery){
      frontage(f,.076,w-.152,3.951,'St. Jakobs Stenugnsbageri',near,
        {entry:.244,step:3.817,frame:0x354231,bg:'#324435',fg:'#f8eaca',stock:'bakery'})
      blade(b,f,1.588,3.241,1.062,.744,'St. Jakobs','#234733','#fbefdb',near)
    }else if(i===2||i===13){
      frontage(f,.084,w-.168,4.114,i===2?'GLASVASEN':null,near,{step:3.471,stock:'office',bg:'#1d3732',entry:i===2?.657:-1})
    }else {
      f.lip(.5*w,.425,w,.742,.106,0x838579)
      if(near){
        for(let j=0;j<n;j++)f.box(j*step,2.426,.067,3.873,.186,0x647457,.108)
        f.panel(.052,1.654,w-.104,.043,0xf5ebca,.134)
        f.panel(.052,3.171,w-.104,.082,iron,.103)
      }
    }
    for(let k=0;k<5;k++){
      const y=sill+k*g
      if(near){
        f.lip(.5*w,y+.09,w+.052,.179,.104,0x49534a)
        f.panel(0,y+.142,w,.306,0x7f9367,.06)
      }
      for(let j=0;j<n;j++){
        const s=(j+5)*97+347*i+313*k,d=(s*(j+47)+19*i)%13
        const C=greens[(s+(s%47))%4]
        if(d<5||k===4){
          const a=d===2&&k<4?.441:.008
          f.panel(j*step+.016,y+a*g+.018,step-.032,g*(1-a)-.036,C,.103)
          if(near)f.panel(j*step+.039,y+a*g+.074,step-.085,g*(1-a)-.219,tint(C,1.153),.111,'glass')
        }else if(near||d<9){
          const h=g*(.104+.054*(d%5))
          f.panel(j*step+.015,y+.015,step-.03,h,C,.102)
        }
        if(near){
          f.panel(j*step-.026,y,.052,g,0x648263,.123)
          if(d===3||d===8)f.panel(j*step+.052,y+.68,step-.101,.056,0xe2ece0,.131)
        }
      }
    }
    if(firms[i]){
      const W=min(w-.144,firms[i].length*.531)
      f.sign(.5*w,H-2.669,W,1.026,firms[i],clear,'#fffbe6',.211,'bold',41)
    }
  }
  b.box(q.x,H+.641,q.z-4.815,13.131,1.451,11.603,0x7d8479,.251,A.roof,3.426)
  for(let j=0;j<3;j++)b.box(q.x-3.74+3.46*j,H+1.749,q.z-4.561,2.981,.885,3.642,0x9ca093,.251,A.cast)
}

function office(b,q,near){
  const H=q.h,low=4.346,steps=(H-low-.448)/7
  const brown=0x72594d,dark=0x403330,bronze=0x977260
  b.extrude(q.ring,-.088,H+.088,brown,A.brick,3.376,0x878278)
  b.box(q.x,H+.88,q.z,26.741,1.831,11.223,lead,.217,A.cast)
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),w=f.w,main=i===0||i===4
    if(w<2)continue
    f.lip(.5*w,H-.104,w+.046,.181,.215,0x76665f)
    const n=max(1,round(w/(main?3.694:3.536))),s=w/n
    const width=s*.73
    if(i===0){
      const cross=w*.351,entry=w*.562
      frontage(f,.114,cross-.128,low-.211,'SYNSAM',near,{stock:'watch',step:3.652,frame:iron,bg:'#161718',entry:.287})
      frontage(f,cross,entry-cross,low-.211,'FOAJÉN',near,{stock:'office',labelHeight:.783,frame:bronze,bg:'#6b4c42'})
      frontage(f,entry,w-entry-.104,low-.211,'Kjell & Company',near,{stock:'tech',step:3.771,bg:'#0c4069',entry:.631})
      if(near){
        for(let j=1;j<=6;j++)f.box(cross+(entry-cross)*j/7,4.189,.068,.617,.993,bronze,.624)
        f.lip((cross+entry)*.5,3.746,entry-cross,.188,1.437,black,.107,true)
      }
    }else if(i===4){
      frontage(f,.095,17.716,low-.248,'Le Croissant',near,{entry:.519,frame:iron,stock:'bakery',bg:'#25201e',fg:'#ffecb8'})
      frontage(f,17.813,w-17.944,low-.248,null,near,{stock:'office',entry:.728})
      f.sign(8.626,3.518,7.212,.644,'Le Croissant',clear,'#f5d493',.423,'bold',34)
    }else{
      f.lip(.5*w,.411,w,.775,.064,0x9e8d80)
      for(let j=0;j<n;j++){
        f.panel((j+.091)*s,.748,s*.818,3.18,0xa7a699,.055,A.curtain,[0,0,.443,.249])
        if(near){
          f.panel((j+.5)*s,.766,.071,3.162,black,.12)
          f.lip((j+.5)*s,.738,s*.861,.115,.196,bronze)
        }
      }
    }
    f.lip(.5*w,low-.052,w,.267,.191,brown)
    for(let j=0;j<n;j++){
      const u=(j+.5)*s
      if(near){
        const edge=j*s
        f.box(edge,H*.5,.414,H,.531,brown,.126,A.brick,3.251)
        f.panel(edge+.211,.37,.09,H-.591,dark,.172)
      }
      for(let k=0;k<7;k++){
        const taller=(j===0||j===n-1)&&main
        const W=width*(taller?.793:1),Y=low+k*steps+.432,h=steps-.859
        f.panel(u-.5*W-.084,Y-.063,W+.168,h+.146,dark,.047)
        f.panel(u-.5*W,Y,W,h,j%3?0xb7c4c6:0xb8b3a5,.059,A.curtain,pane(j+k,k,4,4))
        if(near){
          f.lip(u,Y-.056,W+.217,.124,.181,0x6a5654)
          f.lip(u,Y+h+.096,W+.154,.159,.217,0x5c4236,.023,true)
          f.panel(u-.159*W,Y,.076,h,bronze,.107)
          f.panel(u-.5*W,Y+h*.739,W,.067,iron,.106)
        }
      }
    }
    if(main){
      const badges=i===4?['Bona','Handelsbanken','RAMBOLL']:['Sinch','Bona','Handelsbanken']
      badges.forEach((s,j)=>{
        const u=(j+.5)*w/3
        f.box(u,H-3.804,9.276,1.116,.273,dark,.42)
        f.sign(u,H-4.284,8.925,.995,s,clear,'#f8f6e8',.565,'bold',45)
      })
    }
  }
}

function takeaway(b,q,near){
  const red=0x9e3b2b,slate=0x504843
  const H=q.h
  b.extrude(q.ring,-.065,H+.065,0xe8c9a7,A.plaster,2.642,0x555452)
  b.box(q.x,H+.174,q.z,13.512,.368,6.743,0x99978f,.164,A.cast,1.276)
  b.box(q.x,H+.527,q.z,2.877,.436,1.891,0x837f73,.164,A.roof,1.122)
  for(let i=0;i<4;i++){
    const f=front(b,q,i),w=f.w
    const long=i%2===0
    f.lip(.5*w,H+.181,w+.683,.395,.481,slate,.012,true)
    f.lip(.5*w,.367,w+.107,.748,.064,0x96857a)
    f.lip(.5*w,H-.35,w+.172,.715,.367,red,.042,true)
    const title=long?'MENYn  •  GRILL & SALLAD':'MENYn'
    f.sign(w*.5,H-.632,long?9.317:4.418,.561,title,clear,'#fff6df',.425,'bold',33)
    if(i===1){
      storefront(f,.5*w,1.581,2.317,null,near,{door:true,back:.096,frame:iron})
    }else if(long){
      const count=4,step=(w-.5)/count
      for(let j=0;j<count;j++){
        const u=.25+(j+.5)*step
        storefront(f,u,step-.12,1.521,null,near,{back:.078,raised:.847,frame:iron,stock:'counter',seed:j})
        if(j===0||j===3){
          f.lip(u,1.534,1.627,1.717,.319,black)
          f.sign(u,1.828,1.429,.374,j?'GRILL':'FALAFEL','#762317','#fff6da',.363,'bold',22)
          if(near){
            f.lip(u,1.274,1.424,.781,.142,white,.21)
            for(let k=0;k<6;k++){
              const Y=.961+k*.114
              f.panel(u-.599,Y,.467+.104*(k%4),.038,black,.364)
              f.panel(u+.336,Y,.226,.041,red,.364)
            }
          }
        }
        f.lip(u,.938,step-.027,.142,.578,0xdedbc8,.013,true)
      }
    }else{
      f.panel(.312,.803,w-.624,1.53,lead,.043,A.curtain,[0,0,.91,.264])
      if(near)for(let k=1;k<5;k++)f.box(w*k/5,1.543,.087,1.494,.084,lead,.092)
    }
    for(const j of [.152,w-.152])f.box(j,1.523,.214,3.223,.247,red,.094,A.cast,2.422)
  }
}
export const terminalCorners={144793:takeaway,129561:vase,883963:office}

