// At Scaniaplatsen the ends of the Neptuna wings, its winter garden and
// the two shopfronts form one composition. All three are separate surveyed
// polygons. The glass skin follows the width of the garden at each hoop.
import {tint,loops} from '../stockholm/geometry.js'
import {random} from '../stockholm/surfaces.js'
import {A} from './materials.js'
import {elevation,ellipse} from './detail.js'
import {front,pane} from './heritage.js'
import {loggia,lobby} from './housing.js'
import {frontage,blade} from './retail.js'
import {tables,table,fixture} from './streetcraft.js'

const {PI,cos,sin,round,min,max}=Math
const black=0x32383a,iron=0x526266,silver=0xb3b6b3,white=0xfaf8ef,clear='#00000000'
const pine=0x5c7043,salmon=0xdb6540,ochre=0xeaa836,green=0x386047
const moss=[0x475f2c,0x62823e,0x99a949,0x3c5635,0x8caa66]

function planter(b,f,u,v,y,w,h,seed){
  const colour=seed%2===1?black:0x9e7756
  f.lip(u,y+.166,w,.317,.367,colour,v-.42,true)
  const n=round(w/.175)
  const rand=random(527+seed)
  for(let i=0;i<n;i++){
    const t=u-w/2+w*(i+.48)/n
    const a=rand(),r=(.43+.56*rand())*h,k=v-.11-.2*a
    const tip=t+.075*cos(7*r)
    const top=y+.324+r,paint=moss[(i+seed)%5]
    b.face(f.at(t-.119,y+.269,k),f.at(t+.135,y+.262,k+.024),f.at(tip+.065,top-.125,k+.023),f.at(tip,top,k),paint)
    b.face(f.at(tip,y+.258,v-.16),f.at(tip+.041,top-.018,v-.067),f.at(tip-.024,top-.161,v-.387),f.at(tip,y+.154,v-.351),tint(paint,.789))
    if(a>.44||h<.33)continue
    for(const s of [-1,1]){
      const x=t+s*.087,dy=r*(s<0?.58:.227)
      b.face(f.at(x-.061,y+.415,v-.082),f.at(x+.081,y+.332,v-.042),f.at(x+.06,y+.191,v+.03),f.at(x-.087,y+.165,v+.018),paint)
      b.face(f.at(x+.06,y+.195,v+.029),f.at(x-.087,y+.17,v+.017),f.at(x+.01,y-dy,v+.036),null,paint)
    }
  }
}

export function palm(b,f,u,v,h,r,seed,near){
  const at=(m,j=0,c=0)=>f.at(u+j,m,v+c)
  b.link(at(.11),at(h,.075,-.15),.049*h,0x705238,7)
  const rand=random(seed*217)
  const n=near?19:8
  for(let i=0;i<n;i++){
    const a=2*PI*i/n+.19*rand(),l=r*(.61+.56*rand())
    const m=i%3,arch=.23+.17*m,drop=-.66+.459*m
    const pt=(t,w=0)=>at(h+l*(drop*t+arch*4*t*(1-t)),
      l*cos(a)*t+.075-w*sin(a),l*sin(a)*t-.15+w*cos(a))
    const color=moss[(17*i+seed)%5]
    for(const s of [-1,1]){
      b.face(pt(0),pt(.672),pt(.65,.097*l*s),pt(.38,.141*l*s),color)
      b.face(pt(.668),pt(1),pt(.65,.098*l*s),null,tint(color,1.08))
      if(near&&h>2.65)for(let j=2;j<6;j++){
        const t=j/7
        b.face(pt(t),pt(t+.121),pt(t+.176,s*.22*l),null,tint(color,1.14))
      }
    }
  }
}
function garden(b,q,near){
  const f=elevation(b,[-1646.076,-444.118],[-1623.787,-446.473])
  b.extrude(q.ring,-.051,.34,0xb6aaa1,A.dressed,2.51,0xcac1b2)
  const ribs=[
    [.059,.083,.061,.041],[.763,2.1,2.2,3.55],[2.233,3.15,2.54,5.319],
    [4.1,3.78,3.13,6.575],[6.282,4.064,3.751,7.46],[8.65,4.277,3.83,7.96],
    [11.021,4.411,3.626,8.05],[13.327,4.233,3.476,7.86],[15.692,3.916,3.318,7.321],
    [17.996,3.708,3.113,6.578],[20.195,2.118,2.177,4.689],[21.615,.68,1.028,2.98],[22.19,.04,.16,.253]
  ]
  const steps=near?16:8
  const p=(j,i)=>{
    const [u,a,d,h]=ribs[j],t=i*PI/steps
    const c=cos(t),s=sin(t)
    return f.at(u,.161+h*s,c*(c>0?d:a))
  }
  for(let j=0;j<ribs.length;j++){
    for(let i=0;i<steps;i++){
      const a=p(j,i),d=p(j,i+1)
      if(j>0){
        const c=p(j-1,i+1),t=p(j-1,i)
        b.face(t,a,d,c,near?0xd4e7e1:0x8dc2bf,near?'glass':A.crystal,[.042,.1,.78,.9])
        if(near)b.link(t,a,.014,silver,4)
        if(near&&j%3===0&&i%2===1)b.link(t,d,.017,iron,4)
      }
      if(near||j%3===0)b.link(a,d,.049,silver,5)
    }
  }
  for(const [u,v,h,r] of [[3,0,2.9,1.49],[7,1.058,4.62,1.826],[9.985,-1.69,3.74,1.412],
    [14.13,.955,4.095,1.736],[17.71,-.946,3.372,1.55],[19.1,1,1.245,.72]]){
    const [x,z]=f.pt(u,v)
    ellipse(b,x,.305,z,r,.728*r,f.angle,0x716447,A.lawn,12)
    palm(b,f,u,v,h,r,round(h*100),near)
  }
  if(!near)return
  for(let j=0;j<18;j++){
    const v=j%2===0?2.104:-2.384
    palm(b,f,3.791+j*.835,v,1.036+.301*cos(j*61),.65,j+15,false)
  }
  table(b,...f.pt(11.469,1.057),f.angle,0,true,0xcfac71,.306)
  table(b,...f.pt(7.044,-1.324),f.angle,0,true,0xcfac71,.306)
}
function slab(b,q,H,col,tile){
  b.extrude(q.ring,-.155,H+.155,col,tile,4.246,iron,false)
  b.surface(q.poly,H,0x596262,A.roof,3.39)
  for(const ring of q.poly)loops(ring,(a,d)=>b.rail(a,d,H+.06,.117,.23,iron))
}
function light(f,x,y,w,h,i,k,v=.044,col=white){
  const l=x-w*.5
  f.panel(l-.078,y-.063,w+.156,h+.132,0x5d6161,v)
  f.panel(l,y,w,h,col,v+.021,A.curtain,pane(i,k,4,4))
  f.panel(l+.468*w,y,.059,h,silver,v+.057)
  if(k<4)f.lip(x,y-.062,w+.204,.092,.153,0xb4b3b0,v,true)
}
function wings(b,q,near){
  const skansen=q.id===215809,H=q.h
  const wall=skansen?0xede8de:0xfff7e9
  const theme={awning:0xbc7355,trim:silver,frame:iron}
  slab(b,q,H,wall,A.plaster)
  loops(q.ring,(_,__,i)=>{
    const f=front(b,q,i),w=f.w
    if(w<2.1)return
    const main=skansen?[18,19,0,17].includes(i):[0,1,2,3,4].includes(i)
    const end=!skansen&&(i===0||i===4)
    const base=skansen?4.18:3.568
    const ground=end&&i===4||skansen&&i===18
    const floors=q.floors,dh=(H-base)/(floors-1)
    if(!near){
      f.panel(.166,.527,w-.332,H-1.144,0xd1d2cd,.036,A.room,[0,0,w/12.76,H/9.992])
      if(end||main&&w>31)for(let j=0;j<4;j++)f.lip(w*.5,base+dh*j,w,.175,.912,white)
      return
    }
    const n=max(1,round(w/(end?3.83:3.245))),g=w/n
    if(!ground){
      const doors=q.plates?.[i]?.[2]||[]
      for(let j=0;j<n;j++){
        const u=(j+.5)*g
        const number=doors.find(([fraction])=>Math.floor(fraction*n/1000)===j)?.[1]
        if(number||(!doors.length&&main&&j%5===1))lobby(f,u,.046,min(2.676,g-.292),base-.34,theme,number,j*12+4)
        else light(f,u,.62,g*.715,base-1.161,(j+i)%4,3)
      }
    }else if(!skansen){
      frontage(f,.233,w-.461,3.394,'SEASIDE',true,{frame:0x495b58,entry:.36,bg:'#495b58',stock:'counter',awning:0xd9d3bb})
    }else{
      const names=['01 LIVS','Açaí och sånt','Turning Food']
      let prior=.085
      for(const [j,end] of [.317,.678,.997].entries()){
        const width=w*end-prior,color=[0x832d26,0xaca795,0x233d34][j]
        const bg=['#832d26','#aca795','#233d34'][j]
        frontage(f,prior,width,base-.29,names[j],true,{frame:color,bg,entry:.266,step:3.583,
          stock:j===0?'press':'counter',awning:j===1?0xede1d4:0,seed:4+j*5})
        if(j!==1)blade(b,f,prior+width-.79,2.658,1.031,.578,names[j],bg,'#fbebd9',true)
        prior+=width
      }
    }
    for(let k=1;k<floors;k++){
      const y=base+(k-1)*dh
      const broad=end||skansen&&i===18
      for(let j=0;j<n;j++){
        const u=g*(j+.5),pattern=(j+i)%5
        const paneled=skansen&&main&&(pattern===0||pattern===2)||!skansen&&i===3&&j%4===0
        if(paneled)f.panel(g*j,y,g,dh-.014,skansen?[0xedbd58,0xb94f37][(pattern+j)%2]:0xeddbb3,.021,skansen?A.oak:A.cast)
        const balcony=end||main&&g>2.11&&(j+2*i)%3===1
        const h=dh-(balcony?.624:.948),l=min(g-.416,balcony?2.549:g*.63)
        light(f,u,y+(balcony?.116:.47),l,h,(j+2*i)%4,(j+k)%4,.056)
        if(balcony&&!end)loggia(b,f,u,y+.069,g-.157,1.155,j+i+3*k,theme,k>=3)
        if(k===floors-1&&main&&j%4===1)f.awning(u,y+h+.312,l+.268,.745,.436,skansen?0x636f68:0xcc8050)
      }
      if(end)loggia(b,f,w*.5,y+.071,w-.122,1.328,i+k,theme,k>3)
      if(main||broad)f.lip(w*.5,y-.053,w+.07,.105,.208,silver)
    }
    if(main){
      f.lip(w*.5,H-.185,w+.172,.19,.317,white,.015,true)
      f.panel(.025,.013,w-.05,.215,iron,.068)
    }
    if(!skansen&&i===0)f.sign(w*.5,base-.927,4.848,.623,'NEPTUNA',clear,'#464d4b',.174,'bold',41)
  })
}

// Ohboy. Street-level doors, individual sunken window bays and hanging
// planters instead of a generic shop running along the whole hotel.
function cycleHouse(b,q,near){
  const pale=0xeeeae3
  const H=q.h,base=4.125,dh=(H-base)/(q.floors-1)
  slab(b,q,H,pale,A.concrete)
  for(const i of [0,1,2,3]){
    const f=front(b,q,i),w=f.w,n=i%2?3:16,gw=w/n
    const street=i===2,arcade=i%2===0
    if(!near)f.panel(.021,.263,w-.042,H-.693,0xdbddd2,.04,A.room,[0,0,n*.285,2])
    if(near){
      for(let j=0;j<n;j++){
        const u=(j+.5)*gw,frame=(i+j)%3===1?ochre:salmon
        if(arcade){
          const l=u-gw*.5
          f.panel(l,.164,gw-.024,base-.179,0xcac1b2,.091,A.concrete,[0,0,.53,.73],.78)
          f.lip(u,.064,gw-.164,.128,.471,0x99938c,.014)
          f.panel(l+.231,.135,gw-.407,base-.58,frame,.119)
          f.panel(l+.312,.229,gw-1.771,2.293,white,.154,j%2===0?46:A.curtain,j%2===0?[.206,.081,.876,.87]:pane(j,i,4,4))
          f.panel(l+.882,.218,.048,2.312,frame,.167)
          f.panel(l+.344,.71,gw-1.879,.055,frame,.171)
          f.panel(l+.312,2.685,gw-.552,base-3.201,0xc1bbb1,.158,A.reflection)
          f.panel(l+gw-1.285,.199,.982,2.359,frame,.16,A.cast)
          f.panel(l+gw-1.192,.845,.796,1.66,white,.18,A.curtain,pane(j,2,4,4))
          f.box(l+gw-.421,1.151,.06,.579,.061,iron,.268)
          f.box(l+.065,(base-.18)*.5,.165,base,.46,0xbdb9b3,.271,A.concrete)
          f.panel(l+.235,.192,gw-.519,.16,0x545e5d,.225)
          if(street&&j%2===0){
            f.lip(u,2.724,gw-.164,.111,.571,iron,.049,true)
            if(j%3!==0){
              f.box(l+.831,.444,.748,.163,.499,0x96643e,.462,A.oak,1.076)
              for(const x of [l+.522,l+1.166])f.box(x,.22,.067,.412,.375,black,.461)
            }
          }
          if(street&&j%3===0)planter(b,f,l+.941,.825,.016,1.27,1.188,j+512)
          if(street&&j===8)f.sign(u,2.761,.552,.396,'24','#2d3838','#f9f0e2',.23,'bold',27)
        }else light(f,u,.71,gw*.681,2.192,j,i+1)
      }
    }
    for(let k=1;k<q.floors;k++){
      const y=base+(k-1)*dh
      if(near){
        for(let j=0;j<n;j++){
          const u=(j+.5)*gw
          const color=(k+j)%5===0?salmon:(k+j)%3===2?ochre:iron
          f.panel(u-.428*gw,y+.036,.856*gw,dh-.393,color,.026)
          light(f,u,y+.178,.769*gw,dh-.685,j%4,(k+j)%4,.072)
          if(!arcade)continue
          if((17*j+k)%3===1)planter(b,f,u,1.526,y+.065,2.043,.927,j+71*k)
          if(j%4===0){
            f.box(u-gw*.5+.053,y+dh*.5,.087,dh,.103,silver,1.412)
            f.line(u-gw*.5+.035,y+.021,1.18,u-gw*.5+.035,y+dh-.112,.39,.035,iron,4)
          }
        }
        if(arcade){
          for(let j=0;j<151;j++){
            const l=j*(w-.027)/150
            f.panel(l,y,.025,1.016,0x798583,1.536)
          }
          f.panel(.011,y+.096,w-.022,.049,iron,1.552)
          f.panel(.011,y+.993,w-.022,.064,iron,1.553)
          if(street&&k%2===1){
            f.lip(w*.388,y+dh-.438,8.376,.098,1.779,iron,.011,true)
            f.lip(w*.886,y+dh-.438,5.318,.086,1.821,pine,.018,true)
          }
        }
      }
      f.lip(w/2,y-.085,w,.174,arcade?1.662:.165,pale,.013,true)
      if(!near&&arcade)f.panel(.028,y+.112,w-.056,.815,0x828885,1.516,A.cast,[0,0,9,.5])
    }
    if(!street)continue
    for(let i=0;i<11;i++){
      const u=2.86+i*4.993
      f.box(u,H+.239,3.98,.494,.648,0x91968b,-.78)
      if(near)planter(b,f,u,-.533,H+.423,3.873,1.776,971+i)
    }
    // Projected vertical blade plus an entrance wordmark facing the street.
    const txt='OHBOY. BO&STAY'
    f.box(6.923,10.36,1.226,12.888,.172,0xaec657,1.754)
    for(let j=0;j<txt.length;j++)if(txt[j]!==' ')f.sign(6.923,15.782-.883*j,.761,.737,txt[j],clear,'#293b2c',1.852,'bold',42)
    f.sign(29.419,3.692,3.693,.614,'OHBOY.', '#9fbb4e','#213729',1.716,'bold',44)
    if(near)blade(b,f,27.635,2.771,1.718,.746,'OHBOY.','#b4c459','#263125',true)
  }
  if(!near)return
  // The garden stair occupies the courtyard elevation. Treads, guard
  // and handrail are sampled on one continuous helix tied to slab heights.
  const g=front(b,q,0),u=13.283,v=2.108
  const [x,z]=g.pt(u,v)
  b.post(x,.028,z,H,.113,iron,8)
  const n=19
  for(let k=0;k<q.floors;k++){
    const y=k?base+(k-1)*dh:0,d=k?dh:base
    const p=(j,r,h=0)=>g.at(u+r*sin(j*2*PI/n),y+j*d/n+h,v-r*cos(j*2*PI/n))
    for(let j=0;j<n;j++){
      const a=p(j,1.241),t=p(j+1,1.241),s=p(j,0)
      b.face(a,[t[0],a[1],t[2]],s,null,silver)
      b.link(a,p(j,1.241,.978),.018,iron,4)
      b.link(p(j,1.241,.978),p(j+1,1.241,.978),.04,iron,4)
    }
  }
}

function scaniaSquare(b,q,near){
  b.surface([[[-1664.36,-456.72],[-1646.755,-453.215],[-1651.525,-427.8],[-1666.894,-431.112]]],.026,0xf5c794,A.bond,2.241,2.121)
  if(near)for(const x of [-1663.232,-1660.617,-1657.923,-1655.321,-1652.672]){
    const z=-456.516+.17*(x+1663.232)
    b.strip([x,z],[x-3.49,z+25.167],.034,.137,0xcbbb9f,A.granite)
  }
}

export const westEnd={29344:garden,374335:wings,215809:wings,355769:cycleHouse}
export function piazza(data,nav,add,claim){
  const lot=id=>data.houses.find(q=>q.id===id)
  const neptuna=lot(374335)
  tables(data,nav,claim,neptuna,'Scaniaplatsen · Seaside',cafe=>{
    cafe(4,[1.923,4.708,7.648,10.323],[.409,11.948],0xefdfca,[5.983,'SEASIDE'],0xa07d60,1.965)
  })
  claim({name:'Scaniaplatsen',x:-1656,z:-442,l:-1670,r:-1646,t:-457,d:-425},scaniaSquare,178,42)
  for(const [x,z] of [[-1652.21,-448.443],[-1653.896,-430.184],[-1648.651,-454.583]])
    add('tree',x,z,0,.398,.398,5.53)
  for(const [x,z] of [[-1655.63,-434.878],[-1657.61,-431.611],[-1651.275,-452.763]])
    add('bench',x,z,-1.37,2,.56,.967)
  tables(data,nav,claim,lot(215809),'Lilla Varvsgatan · Torget',cafe=>{
    cafe(18,[19.383,22.415,25.162,33.216],[17.885,34.755],0xf1dfc4,[31.461,'AÇAÍ'],0x9d6943,1.746)
    cafe(18,[37.344,40.641,43.666,50.087,53.188],[35.823,54.914],green,[48.327,'Turning Food'],0xd3c58a,1.657)
  })
  const hotel=lot(355769)
  const street=front(null,hotel,2)
  for(const k of [1,3,7,9,13,15])add('bicycle_parking',...street.pt(street.w/16*(k+.5),1.515),street.angle,1.66,1.68,1.15)
  for(let j=0;j<16;j+=3)
    fixture(data,nav,hotel,...street.pt(street.w/16*j+.941,.566),street.angle,1.291,.555,1.559)
  for(let j=0;j<16;j+=2)if(j%3!==0)
    fixture(data,nav,hotel,...street.pt(street.w/16*j+.831,.462),street.angle,.748,.499,.526)
  const court=front(null,hotel,0)
  fixture(data,nav,hotel,...court.pt(13.283,2.108),court.angle,2.451,2.512,hotel.h)
}

