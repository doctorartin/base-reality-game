// Old Kockums frontage. The cadastral outline wraps several joined
// halls, a studio, the former administration wing and two REAL passages.
// The roof lanterns and street bays are local studies, not new footprints.
import {from,tint,length,loops} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {arcadeDeck} from './arcades.js'
import {front,clock,casement,pane,flag} from './heritage.js'
import {elevation,lathe,ridge,frustum} from './detail.js'
import {frontage,storefront} from './retail.js'
import {tables,fixture,sconce} from './streetcraft.js'

const {abs,min,max,round,PI,cos,sin,atan2,hypot}=Math
const iron=0x424746
const black=0x262d30,white=0xf5ebd7,granite=0x979180,slate=0x555957,red=0xc19277,
  rust=0x864531,trim=0xa06548,terracotta=0xc97547,ash=0xb3a99a,wrought=0x334646,
  ivory=0xe6ddc9,glass=0x8caaac,steel=0x8f9ea3,clear='#00000000'
const brick=0xffeccf,oxide=0x945039

function shell(b,q,H,stone=brick,tile=A.bond){
  const plinth=q.pass?.height??-.145
  if(q.pass)arcadeDeck(b,q,true,stone,tile)
  b.extrude(q.ring,plinth,H-plinth,stone,tile,3.588,slate,false)
  b.surface(q.poly,H,slate,A.roof,3.744)
}
function room(cuts,x,w,margin=.071){
  return !cuts?.some(([l,r])=>x+w/2>l-margin&&x-w/2<r+margin)
}
function threshold(f,u,w,h,title,near,color=black){
  f.box(u,h*.5,w+.37,h,.256,color,.147)
  const l=u-w*.5
  for(const s of [-1,1]){
    const x=u+s*w*.25
    f.panel(x-w*.25+.045,.069,w*.5-.09,h-.113,glass,.281,A.reflection)
    if(near){
      f.box(x,1.15,w*.5-.073,.058,.068,0x899490,.335)
      f.box(u+s*.159,1.23,.046,.846,.087,steel,.388)
      f.panel(x-.089,1.701,.187,.167,white,.286)
    }
  }
  f.lip(u,h+.063,w+.589,.113,.491,black,.042,true)
  if(title){
    const L=max(w+.584,title.length*.371)
    f.box(u,h+.565,L,.934,.487,color,.189,A.lintel)
    f.sign(u,h+.207,L-.2,.738,title,'#1b2022','#fffbec',.444,'bold',41)
  }
}
function tallLight(f,u,w,y,h,near,arched=true,j=0,frame=wrought,glaze=0xcad4c8){
  const rise=arched?min(h*.169,w*.228):.01,a=u-w*.5
  if(near&&arched){
    f.arch(u,y-.079,w+.131,h+.134,rise+.103,black,.084)
    f.arch(u,y,w,h,rise,glaze,.097,A.arch,10,pane(j,j+2))
    f.voussoirs(u,y+h-rise,w*.5+.021,rise+.044,.174,j%3===0?red:terracotta,.145,11,A.bond)
  }else{
    f.panel(a-.07,y-.061,w+.141,h+.129,black,.042)
    f.panel(a,y,w,h,glaze,.078,arched?A.arch:A.curtain,pane(j,j+2,4,arched?3:4),.742)
  }
  if(!near)return
  const n=max(2,round(w/.839)),m=max(1,round((h-rise)/.917))
  for(let i=1;i<n;i++){
    const t=i/n
    f.panel(a+t*w-.024,y,.047,h-rise+rise*(.5-abs(t-.5))*1.877,frame,.134)
  }
  for(let i=1;i<=m;i++){
    if(i===m&&!arched)continue
    f.panel(a,y+(h-rise)*i/m-.029,w,.058,frame,.146)
  }
  for(const s of [-1,1])f.box(u+s*(w*.5+.096),y+(h-rise)*.5,.161,h-rise+.146,.184,
    j%2?brick:trim,.089,j%2?A.bond:A.lintel,2.964)
  f.lip(u,y-.079,w+.481,.161,.32,ash,.06,true)
}
function spans(f,h,cuts,near){
  f.lip(f.w*.5,h-.187,f.w,.391,.331,rust,-.042)
  f.lip(f.w*.5,h+.027,f.w+.066,.123,.405,black,-.018,true)
  let l=0
  for(const [a,end] of [...(cuts??[]),[f.w,f.w]]){
    const d=a-l
    if(d>.34)f.panel(l,.012,d,.457,granite,.047,A.dressed,[0,0,d/3.267,.237])
    if(near&&d>3.1)f.lip(l+d*.5,.459,d,.078,.147,ash)
    l=end
  }
  if(!cuts)return
  for(const [l,r] of cuts){
    f.lip((l+r)*.5,3.432,r-l+.367,.178,.276,ash,.017,true)
    for(const x of [l-.147,r+.147])if(x>.02&&x<f.w-.02)f.box(x,1.698,.239,3.464,.3,brick,.079,A.bond)
  }
}
function monitor(b,f,u,v,xw,zl,y,dy,near){
  // Laminated skylights and standing-seam roof, running down the old bay.
  for(const s of [-1,1]){
    const a=u-xw*.5,c=u+xw*.5,d=v+s*zl*.5
    b.face(f.at(a,y,d),f.at(c,y,d),f.at(c,y+dy,v),f.at(a,y+dy,v),
      s>0?0x8fa9ac:slate,s>0?A.curtain:A.roof,[0,0,xw*.175,.251])
    b.face(f.at(u+s*xw*.5,y,v+zl*.5),f.at(u+s*xw*.5,y,v-zl*.5),
      f.at(u+s*xw*.5,y+dy,v),null,0x6a6a64,A.cast)
    if(near&&s===1){
      const n=round(xw/2.245)
      for(let j=0;j<=n;j++){
        const X=a+j*xw/n
        f.line(X,y+.021,d,X,y+dy+.019,v,.058,black,4)
      }
    }
  }
  f.box(u,y+dy+.028,xw+.23,.154,.247,black,v)
}
function nooq(b,f,near,H){
  const u=f.w*.45
  for(let j=0;j<3;j++){
    const n=18,g=f.w/n
    for(let i=0;i<n;i++){
      const x=g*(i+.5)
      if(j===0&&(i===0||i===1||i===7||i===8))continue
      casement(f,x,.741+j*3.247,1.521,2.383,near,0xa86647,j===0?.261:.105,.047,j+i)
      if(near&&i%3===0)f.box(g*i+.127,5.291,.399,10.392,.228,brick,.094,A.bond)
    }
    f.lip(f.w/2,j*3.247+3.368,f.w,.123,.106,trim)
  }
  threshold(f,u,3.78,2.811,'The Nooq',near)
  // 1912 administration building. Restrained brick tower with a low
  // hipped cap and the renewed wire-glass screen around the roof plant.
  f.box(u,H+1.175,5.882,2.538,4.236,brick,-1.839,A.bond)
  for(const s of [-1,0,1])f.panel(u+s*1.551-.573,H+.27,1.139,1.716,wrought,.317,A.sash,pane(2+s))
  const [x,z]=f.pt(u,-1.84)
  ridge(b,x,z,6.392,4.831,f.angle,H+2.449,1.594,0x596760,slate,A.copper,1.498)
  f.box(f.w*.56,H+1.096,28.564,2.214,6.77,0x88a2a3,-7.276,A.curtain,5.982)
  if(near)f.sign(u,4.379,2.655,.399,'STORA VARVSGATAN 10','#24384e','#f3f5ef',.327,'bold',23)
}
function kockums(b,q,near){
  const H=10.961
  shell(b,q,H)
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),L=f.w,u=L/2,cuts=q.pass.cuts[i]
    if(L<1.46)continue
    spans(f,H,cuts,near)
    if(i===1){
      nooq(b,f,near,H)
      continue
    }
    if(i===2){
      const n=39,g=L/n
      // The address plate at 6A is on the long north elevation.
      const studio=g*5.5,media=g*16.5
      for(let j=0;j<n;j++){
        const x=g*(j+.5),narrow=j>=22&&j<=27
        if(near){
          if(room(cuts,x-g*.5,.614))f.box(x-g*.5,5.199,.604,10.494,.469,brick,.073,A.bond)
          if(j%5===3&&room(cuts,x+g*.428,.22))f.box(x+g*.428,5.302,.115,10.651,.144,black,.221,A.cast)
        }
        if(!room(cuts,x,g*.756)){
          tallLight(f,x,g*.618,4.606,4.198,near,true,j)
          continue
        }
        if(j===5||j===16){
          threshold(f,x,3.583,3.339,j===5?'svt':'MEDIA EVOLUTION CITY',near)
          if(j===5)clock(f,x,7.357,1.516,.352,0x7d939f,0x155482,0xfbfbf0)
          else tallLight(f,x,3.285,5.696,3.325,near,true,j)
        }else if(narrow){
          for(let k=0;k<2;k++)tallLight(f,x,3.326,.837+4.12*k,3.253,near,true,j+k)
        }else{
          tallLight(f,x,g*(j%3===1?.71:.758),j%9===8?.35:.899,6.894,near,j<21||j%2===1,j)
          if(near&&j%9===8)threshold(f,x,2.32,2.82,null,true,wrought)
        }
        if(near){
          f.lip(x,10.234,g-.021,.132,.193,trim,.159)
          if(j%2===0)f.panel(x-1.583,9.313,3.166,.578,0x634b43,.068,A.lintel,[0,0,1,.29])
        }
      }
      f.sign(media,4.549,1.111,.516,'6 A','#23445c','#ffffff',.176,'bold',29)
      if(near){
        for(const x of [studio-4.9,studio+4.9,media+4.9,media-4.9])f.box(x,9.784,.451,.16,1.134,iron,.525)
        f.sign(studio,9.342,4.119,1.044,'svt',clear,'#ffffff',.389,'bold',45)
      }
      for(let j=0;j<6;j++)monitor(b,f,16.131+j*31.92,-7.233,29.872,10.528,H,2.084,near)
      for(const [start,count,d] of [[5.277,3,33.22],[59.772,3,27.294],[136.658,7,37.691]]){
        for(let j=0;j<count;j++)monitor(b,f,start+d*.5,-18.183-10.207*j,d,8.118,H,2.139,near)
      }
      continue
    }
    if(i===3){
      const n=8,g=L/n
      for(let j=0;j<n;j++){
        const x=g*(j+.5)
        if(j===5){
          threshold(f,x,3.455,3.864,'SVT',near)
          f.sign(x,6.712,5.271,2.856,'svt',clear,'#ffffff',.232,'bold',45)
        }else tallLight(f,x,g*.677,.911,7.846,near,true,j)
      }
      continue
    }
    const n=max(1,round(L/(i===0?5.937:4.876))),g=L/n
    if(g<2.57)continue
    for(let j=0;j<n;j++){
      const x=g*(j+.5)
      if(room(cuts,x,g*.753))tallLight(f,x,g*.617,.874,7.113,near&&(i===0||i===12||i===22||L>26),true,j)
      else tallLight(f,x,g*.575,4.321,3.571,near,false,j)
      if(near&&g>3.3&&room(cuts,x-g/2,.521))f.box(j*g+.13,5.261,.513,10.516,.249,brick,.132,A.bond)
    }
    if(i===0)for(let k=0;k<4;k++)monitor(b,f,.5*L,-6.249-12.47*k,L-5.102,11.114,H,2.785,near)
  }
}

// The 1940s Spitzbunker at the old foundry. The real 18 m envelope
// tapers all the way up to the iron point. There is no upper floor to visit.
function bunker(b,q,near){
  const c=0x9e9788,x=-506.636,z=-346.499
  lathe(b,x,z,[[-.081,4.545],[.325,4.558],[.44,4.361],[4.663,4.037],[5.075,3.994],
    [5.238,4.089,0x665f50],[5.396,3.972],[10.113,3.21],[15.573,1.117],
    [17.973,.038,0x414949,A.oxidized]],c,A.cast,near?32:17)
  const f=elevation(b,[x-1,z],[x+1,z])
  for(const s of [-1,1]){
    const d=s*4.196
    f.box(1,1.469,2.217,2.963,.493,0x938b79,d,A.cast)
    f.panel(.118,.06,1.778,2.595,0x73543a,d+s*.269,A.oak)
    f.panel(.958,.135,.079,2.485,black,d+s*.278)
    if(near){
      for(const h of [.481,2.113])f.box(1,h,1.81,.105,.616,black,d)
      f.box(1,6.237,1.261,2.095,.395,c,s*3.869,A.cast)
      f.panel(.541,5.336,.916,1.759,0x624f41,s*4.092,A.oxidized)
    }
  }
  if(!near)return
  for(const [y,r] of [[2.613,4.221],[7.115,3.728],[9.551,3.332],[11.897,2.581]]){
    lathe(b,x,z,[[y,r],[y+.044,r-.015]],0x625e56,-1,32)
  }
  b.post(x,17.743,z,.696,.061,iron,6,.033)
}

// Gängtappen's three gently curved wings follow the survey rather than a
// regular triangle. Blue anodised spandrel panels alternate with metal fins.
function gangtappen(b,q,near){
  const H=62.264,base=4.318,blue=0x97b7be,bright=0xcdcebf,dy=(H-base)/14
  b.surface(q.poly,H,slate,A.roof,3.92)
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),L=f.w,u=L/2,n=max(3,round(L/1.49)),g=L/n
    f.panel(0,-.076,L,base+.14,0x779597,.013,A.curtain,[0,0,n*.25,.24],.716)
    if(i===9)frontage(f,.071,L-.153,4.103,'SPILL',near,{step:3.47,stock:'counter',frame:black,bg:'#192831'})
    else if(i===8&&near)threshold(f,u,3.977,3.086,'GÄNGTAPPEN',true)
    else if(near)for(let j=0;j<n;j++)
      f.box(g*j+.071,2.177,.198,base,.183,0x818b80,.081,A.cast)
    f.lip(u,base,L+.179,.367,.527,ivory,.019,true)
    f.panel(0,base,L,H-base,blue,.057,A.lintel,[0,0,L/11.73,2.158])
    for(let k=0;k<14;k++){
      const y=base+k*dy
      f.panel(0,y+.942,L,dy-.957,0x89b0be,.083,A.curtain,
        [0,(k%4)*.25,n*.25,(k%4+1)*.25],.831)
      f.panel(0,y+.952,L,.167,0x495c61,.111)
      if(!near)continue
      f.panel(0,y+.105,L,.757,blue,.137,A.cast,[0,0,L/3.223,.118])
      f.lip(u,y+.937,L,.084,.307,bright,.061)
    }
    for(let j=0;j<=n;j++){
      const l=j*(L-.11)/n+.051
      if(near)f.box(l,(H+base)*.5,.124,H-base,.341,bright,.174,A.cast)
      else f.panel(l-.05,base,.105,H-base,bright,.143)
    }
    f.lip(u,H+.025,L+.239,.584,.414,0x909a8c,.019,true)
    if([0,5,9].includes(i)){
      f.sign(u,H-.786,7.743,.729,'GÄNGTAPPEN',clear,'#fcfff5',.468,'bold',34)
      if(i===9)f.sign(u,4.528,1.441,.621,'11',clear,'#efffff',.416,'bold',21)
    }
    const a=-658.862,z=-430.399
    const peak=([x,y])=>[a+(x-a)*.863,H+2.015,z+(y-z)*.863]
    b.face(f.at(0,H+.248),f.at(L,H+.248),peak(f.pt(L)),peak(f.pt(0)),0x71928c,
      A.copper,[0,0,L/4,.571])
  }
  b.surface([q.ring.map(([x,z])=>[-658.862+(x+658.862)*.866,-430.399+(z+430.399)*.866])],
    H+2.008,0x577570,A.copper,3.057)
  b.box(-659.52,H+2.236,-430.947,11.551,.686,10.622,steel,-.22,A.cast)
  b.post(-658.441,64.781,-427.887,4.682,.177,black,7,.055)
}

// Cast-iron factory windows at Gjuteriet. The modern west wall and the
// three surviving brick faces have different rhythms.
function foundry(b,q,near){
  const H=12.52
  shell(b,q,H,0xeaceab)
  for(let i=0;i<6;i++){
    const f=front(b,q,i),L=f.w
    spans(f,H,[],near)
    const n=max(1,round(L/5.38)),g=L/n
    for(let j=0;j<n;j++){
      const x=g*(j+.5)
      if(i===4&&j===1){
        threshold(f,x,3.691,3.324,'LA FONDERIE',near)
        tallLight(f,x,3.71,5.022,5.197,near,true,j)
      }else if(i===5){
        const tall=j===0||j===4||j===6
        f.panel(x-g*.472,.587,g*.945,11.516,0x56524c,.063,A.cast)
        if(tall)tallLight(f,x,g*.839,.875,10.573,near,false,j,0x855840)
        else{
          for(let k=0;k<3;k++){
            const l=j===8&&k===1
            if(!l)tallLight(f,x,g*.794,.925+k*3.665,3.176,near,false,j+k,0x714e3c)
          }
        }
        f.box(x-g*.5,H/2,.287,H,.464,0x644337,.213,A.cast)
      }else{
        const pit=i===0||i===4
        tallLight(f,x,g*.669,.893,pit?7.334:9.994,near,true,j,black,0xb6b8ad)
        if(pit){
          const y=10.341,r=min(1.159,g*.234)
          // Round upper lights with cast masonry surrounds.
          const div=near?16:9
          for(let k=0;k<div;k++){
            const pt=(t,s)=>f.at(x+cos(t*2*PI/div)*s,y+sin(t*2*PI/div)*s,.147)
            b.face(pt(k,r),pt(k+1,r),pt(k+1,r+.206),pt(k,r+.206),terracotta)
            b.face(pt(k,r),pt(k+1,r),f.at(x,y,.147),null,0x456170,A.reflection)
          }
          if(near){
            f.beam(x-r,y,x+r,y,.089,black,.186)
            f.beam(x,y-r,x,y+r,.09,black,.187)
          }
        }
      }
      f.box(j*g+.141,6.081,.551,12.192,.38,brick,.131,A.bond,3.376)
      if(near&&(i===1||i===4)){
        f.box(x,11.837,g-.582,.199,.116,0x5d453d,.134,A.lintel,1.814)
        if(j%2===0)sconce(b,f,j*g+.141,3.499,.732)
      }
    }
  }
  const f=front(b,q,0)
  for(let j=0;j<4;j++)monitor(b,f,f.w*.5,-7.911-j*15.391,33.94,14.479,H,3.876,near)
  const side=front(b,q,3)
  monitor(b,side,side.w*.5,-5.941,side.w-.758,10.527,H,2.139,near)
}
function stores(b,q,near){
  const manor=q.id===717141,barn=q.id===935533
  const H=manor?12.184:barn?8.997:7.625
  const material=barn?A.lintel:A.bond,paint=barn?0xddb671:brick
  shell(b,q,H,paint,material)
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),L=f.w,u=L/2
    spans(f,H,[],near)
    if(L<3.819)continue
    const n=max(1,round(L/3.813)),g=L/n,rows=manor?3:2
    for(let j=0;j<n;j++){
      const x=g*(j+.5)
      for(let k=0;k<rows;k++){
        if(k===0&&j===Math.floor(n/2)){
          const title=manor&&i===2?'ASTER':!manor&&!barn&&i===3?'KAJ 24':null
          threshold(f,x,min(2.84,g*.726),title?2.871:3.061,title,near)
          continue
        }
        casement(f,x,.623+k*H/rows,g*(k===0?.655:.531),H/rows*.681,near,
          barn?0xc38d4d:0xc2724e,barn?.574:.271,.057,j,i===2?2:0)
      }
      if(near&&j%2===0)f.box(x-g*.5+.064,H*.5,.373,H-.118,.36,paint,.089,material)
    }
    if(i===0&&manor){
      f.box(L-1.11,7.311,1.172,9.491,.449,black,.388)
      Array.from('MAGASINET').forEach((a,i)=>f.sign(L-1.103,10.689-.938*i,.958,.922,a,clear,'#fdebd5',.627,'bold',27))
    }
    if(barn)f.panel(.044,H-.988,L-.113,.723,glass,.021,A.curtain,[0,0,L/5.31,.25])
  }
  const f=front(b,q,manor?1:barn?0:3),d=manor||barn?17.32:14.11
  const [x,z]=f.pt(f.w*.5,-d*.5)
  ridge(b,x,z,f.w+.319,d,f.angle,H+.034,manor?4.514:barn?2.963:2.271,slate,paint,A.roof,0)
  if(near)for(let j=0;j<3;j++)f.box(f.w*(j+.5)/3,H+.93,.462,2.123,.387,black,-1.818,A.cast)
}
export const shipyard={930733:skrovet,60054:skrovet,344550:kockums,859217:bunker,773308:gangtappen,133395:foundry,
  717141:stores,935533:stores,248707:stores}


// Across the street, Skrovet. Shared party walls and entrances stay
// aligned with the two parcels. The western office has a recessed sixth
// floor and terrace behind its brick screen along Hallenborgs gata.
export function skrovet(b,q,near){
  const west=q.id===60054,H=west?19.78:18.921,main=west?6:5,
    base=4.593,dy=(H-base)/4
  shell(b,q,H,0xe9c5ac)
  for(let i=0;i<q.ring.length;i++){
    const f=front(b,q,i),L=f.w,u=L/2,cuts=q.pass?.cuts[i]
    if(L<2.33)continue
    spans(f,H,cuts,near)
    const n=max(round(L/4.142),1),g=L/n
    if(i===9&&west)frontage(f,.17,L-.364,4.031,'DOZ  Apotek',near,
      {stock:'press',step:3.37,entry:.691,bg:'#07685b',fg:'#f0f3cb'})
    else for(let j=0;j<n;j++){
      const x=g*(j+.5)
      if(!room(cuts,x,g))continue
      const lobby=i===main&&j===round(n*.323)||west&&i===7&&j===0
      if(lobby){
        threshold(f,x,g-.676,3.126,null,near)
        const nr=west?i===7?'1 A':'7':'5'
        f.sign(x,3.434,1.095,.59,nr,'#e1ded1','#1c2523',.294,'bold',27)
      }else if(i===main&&west&&j===2)threshold(f,x,3.264,3.278,'Levino',near)
      else if(near&&(i===main||i===7||i===4||i===5))storefront(f,x,g-.212,4.21,
        null,true,{stock:'office',seed:j,display:j%4===0,frame:0x434545})
      else f.panel(x-g*.481,.347,g*.962,3.941,0x86a1a5,.066,A.curtain,pane(j,j%4,4,4))
    }
    for(let k=0;k<4;k++){
      const y=base+k*dy
      for(let j=0;j<n;j++){
        const x=(j+.5)*g,w=g*(west?.912:.827)
        f.panel(x-w*.5-.045,y+.693,w+.091,dy-.929,black,.026)
        f.panel(x-w*.5,y+.739,w,dy-1.026,0xb4c5c6,.059,A.curtain,pane(j,k,4,4))
        if(!near)continue
        f.panel(x+w*.139,y+.679,.064,dy-.871,black,.114)
        f.panel(x-w*.5,y+dy-.533,w,.241,0x545e5d,.133)
        f.lip(x,y+.625,g-.024,.15,.193,0x848582,.047)
      }
    }
    if(near){
      for(let j=0;j<=n;j++){
        const x=j*g
        if(room(cuts,x,.497))f.box(x,.5*(H-.34),west?.284:.455,H-.347,.239,brick,.198,A.bond,3.514)
      }
      f.lip(u,base,L,.15,.487,0x626e71,.029,true)
    }
    if(west&&i===main){
      f.sign(9.468,H-1.031,7.877,.764,'tietoevry',clear,'#efffff',.397,'bold',39)
      if(near){
        f.box(L-11.35,3.073,1.844,1.881,.388,0x167568,.42)
        f.sign(L-11.35,2.528,1.661,1.27,'DOZ','#167567','#d8ec76',.629,'bold',35)
      }
    }
    if(i===main){
      f.sign(L*.792,4.428,3.875,.424,'Stora Varvsgatan','#1b3653','#fffbf1',.544,'bold',26)
    }
  }
  const f=front(b,q,main)
  if(west){
    f.box(29.587,H+1.548,51.15,3.128,8.921,glass,-7.433,A.curtain,6.177)
    f.box(29.477,H+3.082,51.816,.334,9.608,black,-7.444)
    f.panel(2.449,H+.151,56.974,.981,0x9cadbd,-.784,'glass')
    f.lip(30.972,H+1.145,57.22,.056,.086,wrought,-.826)
    if(near)for(let k=0;k<24;k++)f.box(2.881+2.403*k,H+.527,.054,1.146,.089,wrought,-.776)
  }else{
    for(let k=0;k<4;k++){
      f.box(24.612+10.628*k,H+.689,6.182,1.479,4.112,0x90938c,-5.956,A.cast)
    }
  }
}

export function yardFurniture(data,nav,add,claim){
  const works=data.houses.find(q=>q.id===344550),f=front(null,works,2)
  // The mapped main walk is a separate line on this pavement. Keep a
  // clear through strip in front of the bicycle stands and clock.
  for(const u of [4.966,8.114,13.07,15.872,41.43,44.139,63.557,66.889,97.118,99.726,103.05,154.101,157.44,160.798]){
    add('bicycle_parking',...f.pt(u,1.645),f.angle,1.842,1.717,1.14)
  }
  for(const u of [1.737,37.721,70.013,105.732,171.772])add('waste_basket',...f.pt(u,1.222),f.angle,.469,.443,.843)
  const studio=front(null,works,3)
  for(let i=0;i<4;i++)add('bicycle_parking',...studio.pt(3.21+3.108*i,1.571),studio.angle,1.773,1.63,1.178)
  const flags=[16.74,19.914,23.27].map(u=>studio.pt(u,2.08))
  for(const [x,z] of flags)fixture(data,nav,works,x,z,studio.angle,.141,.141,7.981)
  claim({name:'SVT · kajen',x:flags[1][0],z:flags[1][1],l:-399,r:-378,t:-410,d:-370},(b,q,near)=>{
    for(const [x,z] of flags){
      flag(b,x,z,8.147,0x223b57,-.183,2.413)
      if(near)b.sign(x+1.144,7.079,z+.385,1.451,.891,-.183,'svt',clear,'#ffffff','bold',42)
    }
  },284,57)
  const house=i=>data.houses.find(q=>q.id===i)
  tables(data,nav,claim,house(773308),'Spill',cafe=>{
    cafe(9,[1.58,4.731,10.38,12.92],[6.316,14.119],0xc1bdad,[7.85,'SPILL'],0x765540,1.88)
  })
  tables(data,nav,claim,house(717141),'Aster',cafe=>{
    cafe(2,[1.819,5.038,10.836,14.022],[.466,15.91],0xf4eee2,[6.743,'ASTER'],0x4c4a31,2.26)
  })
  tables(data,nav,claim,house(133395),'La Fonderie',cafe=>{
    cafe(4,[1.985,5.021,12.761,15.916,19.012],[.52,20.781],0x835134,[10.543,'La Fonderie'],0x725441,1.831)
  })
}

