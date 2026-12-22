// Universitetsholmen. Use the actual Orkanen perimeter and mapped
// entrances. Café bays face the quay, the main entry faces west. The
// width of the ribs and the hotel setbacks are estimated from photos.
import {from,tint,loops,length} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {front,pane} from './heritage.js'
import {elevation} from './detail.js'
import {frontage,storefront} from './retail.js'
import {tables,fixture} from './streetcraft.js'

const {sin,cos,PI,round,min,max,hypot}=Math
const black=0x202c2f,white=0xe6e1d6,al=0xb3c4c1,roof=0x596668,clear='#00000000'
const stone=0x888a82
const text=['lyssna  tänka  tala','kunskap','integritet  självkänsla  stolthet',
  'frihet','broderskap','knowledge','liberté']
function gate(f,u,near,glass){
  for(const s of [-1,1]){
    const x=u+1.168*s
    f.box(x,1.746,2.351,3.456,.321,black,.163)
    f.panel(x-1.081,.105,2.164,3.127,glass,.342,A.reflection)
    if(!near)continue
    for(const d of [-1,1]){
      f.panel(x-.027,.12,.064,3.131,al,.383)
      f.box(x+.119*d,1.267,.039,1.381,.064,al,.472)
      for(const h of [.803,1.525])f.panel(x-1.063,h,2.131,.046,white,.39)
    }
  }
  f.lip(u,3.563,5.532,.136,1.719,0x40585c,.057,true)
}
function orkanen(b,q,near){
  const jade=[0x46aa93,0x6bb8aa,0x4d9586,0x368a84,0x759d9d,0x397472]
  const H=19.5,base=4.454,pitch=(H-base)/4
  b.surface([q.ring],H-.062,roof,A.roof,3.357,6.712)
  for(let i=0;i<4;i++){
    const f=front(b,q,i),L=f.w,u=L/2
    const n=i%2?54:22,g=L/n
    // A tall storefront ribbon is visible behind the row of concrete
    // posts. Its glass sits behind the projecting word panels above.
    f.panel(0,-.249,L,base+.24,0x829fa2,-.028,A.curtain,[0,0,n*.5,.252],.49)
    f.panel(0,-.106,L,.342,stone,.007,A.granite,[0,0,L/3.2,.17])
    f.panel(0,base-.723,L,.744,0x2e524f,.027)
    if(near){
      for(let j=0;j<n;j++){
        const z=g*(j+.5)
        if(i===1&&z>u-24&&z<u+2.56||i===3&&Math.abs(z-69.68)<2.66)continue
        if(j%3!==0){
          f.panel(g*j+.117,.319,g-.14,2.77,0xacc5b7,.052,A.retail,[j%2*.5,0,j%2*.5+.5,1])
          for(const d of [1.052,2.984])f.panel(g*j+.12,d,g-.181,.061,0x2b4947,.093)
          f.panel(z,1.076,.042,1.973,0x37534f,.086)
          f.panel(g*j+.134,.283,g-.147,2.93,0x9abcab,.106,'glass')
        }
        f.box(g*j+.062,1.992,.108,3.839,.134,0x335056,.038)
        if(j%2===0)f.box(g*j+.061,2.172,.384,4.421,.396,0xb5b7ad,.147,A.dressed,3.752)
        if(j%3===0)f.panel(g*j+.146,.15,g-.263,3.375,0x83a6a4,.06,A.curtain,pane(j%4,1,4,4))
      }
    }
    for(let k=0;k<4;k++){
      const y=base+k*pitch
      const upper=k===3,dy=upper?2.871:2.552
      const tone=jade[(i+k*2)%6]
      f.panel(0,y,L,pitch+.003,tone,.032,A.oxidized,[0,0,L/4,pitch/4],.864)
      f.panel(.049,y+.073,L-.093,dy,0x75dfc5,.048,A.curtain,[0,k*.25,n*.508,(k+1)*.25],.647)
      f.panel(0,y+dy+.047,L,.114,black,.088)
      f.panel(0,y,L,.071,al,.089)
      if(!near)continue
      // Slight changes in normal and green at each folded section make
      // the glass change colour as the player travels along the water.
      for(let j=0;j<n;j++){
        const a=g*j,l=a+g,p=a+g*.711
        const rise=(j%3===0?.34:.263)
        const left=y+dy+.165,right=y+pitch-.027
        const c=jade[(k*2+j*3+(j%4===0?2:0)+i)%6]
        b.wall(f.pt(a,.086),f.pt(p,rise),left,right-left,c,A.oxidized,[0,.15,.999,.79],.846)
        b.wall(f.pt(p,rise),f.pt(l,.086),left,right-left,tint(c,.857),A.oxidized,[0,.212,.72,.825])
        b.face(f.at(a,left,.086),f.at(p,left,rise),f.at(l,left,.086),null,0x243e3f)
        f.panel(a+.036,y+.044,.071,dy+.022,black,.129)
        if(k===0)f.box(a+.071,y+dy*.5,.081,dy,.136,0x536e71,.111)
        if((j+2*k)%9===3)f.panel(a+.055,y+dy-.354,g-.102,.369,0x476569,.136)
      }
      f.lip(u,y+pitch-.019,L,.052,.289,al,.036)
      if(!upper)for(let j=0;j<(i%2?5:2);j++){
        const x=(j+.5)*L/(i%2?5:2)
        const words=text[(j*3+k*2+2*i)%text.length]
        f.sign(x,y+dy+.191,min(15.1,words.length*.456),.853,words,clear,'#afc7c4',.36,'500',27)
      }
    }
    f.lip(u,H+.075,L+.135,.192,.564,black,-.167,true)
    if(i===1||i===3){
      const X=i===3?69.68:u
      gate(f,X,near,0x608689)
      f.sign(X,3.814,11.816,.691,'MALMÖ UNIVERSITET',clear,'#ffffff',.179,'bold',41)
      if(i===3){
        f.box(X-3.601,1.464,1.719,1.022,.32,black,.241)
        f.sign(X-3.601,1.296,1.625,.361,'Orkanen','#203037','#efffff',.419,'bold',28)
        f.sign(X-3.601,1.704,.608,.516,'10',clear,'#ffffff',.417,'bold',24)
      }else if(near){
        frontage(f,X-23.88,17.41,3.789,'MH  MATSALAR',true,{base:al,frame:0x264c45,bg:'#224941',stock:'counter',entry:.733})
      }
    }
    if(i===2){
      f.sign(12.2,3.832,6.387,.62,'Orkanen',clear,'#f5fcfc',.177,'bold',33)
      f.box(13.919,1.984,6.011,3.891,.203,black,.079)
      f.panel(11.113,.138,5.57,3.332,0x748386,.188,A.cast,[0,0,1.76,3.1],.54)
      f.sign(13.918,3.311,2.154,.478,'P  Orkanen','#164471','#ffffff',.193,'bold',22)
    }
  }
  const f=front(b,q,1)
  for(let j=0;j<3;j++){
    const x=(j+.5)*f.w/3
    f.box(x,H+.129,31.89,.531,31.735,0x4f5654,-28.998,A.cast)
    f.box(x,H+.426,29.03,.111,29.113,0x81a8b2,-28.998,A.reflection)
    if(near)for(let k=-4;k<=4;k++)f.box(x+3.145*k,H+.527,.123,.119,29.323,al,-28.998)
    f.box(x,H+.452,8.448,1.219,3.131,0x717977,-7.231,A.oxidized)
  }
}

// STUDIO. Dark brick, deep windows with a bright concrete jamb,
// a low waterfront wing and the inset sky bar atop the hotel.
const charbon=0x514f50,cement=0xd4cdc1,hotelGlass=0x99acba
function studioWall(b,f,k0,n,y,dy,near){
  const w=f.w,cols=max(2,round(w/3.658)),g=(w-.65)/cols
  f.panel(0,y,w,dy*n,charbon,.111,A.lintel,[0,.2,w/3.171,.2+dy*n/3.173],.743)
  for(let k=0;k<n;k++){
    const Y=y+k*dy,hotel=k+k0>9
    for(let i=0;i<cols;i++){
      const u=.325+g*(i+.5),narrow=hotel&&i%3===0,sw=g*(narrow?.41:.727)
      const x=u-sw*.5,a=Y+dy*.169,h=dy*(hotel?.645:.701)
      f.panel(x,a,sw,h,black,.133)
      f.panel(x+.08,a+.091,sw-.158,h-.189,hotelGlass,.155,
        hotel?A.sash:A.curtain,pane((i+2*k)%4,(i%2+k)%(hotel?3:4),4,hotel?3:4),.84)
      if(!near)continue
      const l=i%4<2?x:x+sw
      b.wall(f.pt(l,.116),f.pt(l+.085,.333),a,h,cement,-1,undefined,.797)
      f.panel(l-.057,a,.129,h,cement,.33)
      f.lip(u,a-.019,sw+.171,.084,.269,0x939998,.084,true)
      f.panel(x,a+h-.147,sw,.145,0x2d3536,.172)
      if(!hotel)f.panel(x+sw*.319,a,.041,h,0x343b3c,.178)
    }
    if(!near)continue
    for(let j=0;j<=cols;j++){
      const u=.333+g*j
      f.box(u,Y+dy*.5-.004,g*.194,dy-.004,.286,charbon,.22,A.lintel,3.141)
    }
  }
  f.lip(w*.5,y+dy*n,w,.184,.333,black,.044)
}

function hotelSign(f,u,near){
  f.box(u,10.28,1.298,8.678,1.157,black,.768)
  const colour=['#f5432b','#fab927','#50b7eb','#8bc857','#e85287']
  for(let i=0;i<5;i++){
    const y=13.121-1.42*i
    f.sign(u,y-.597,1.245,1.31,'STORY'[i],'#1f2226',colour[i],1.351,'bold',32)
  }
  f.sign(u,6.263,1.209,.402,'(HOTEL)','#1c2528','#f7f6ec',1.349,'bold',20)
}
function studio(b,q,near){
  const podium=4.946,dy=3.884,low=podium+5*dy,top=podium+12*dy
  b.surface([q.ring],low,roof,A.roof,3.583,5.118)
  const labels=[['Trinity Design','STUDIO'],['Salads and Smoothies'],['Lokal 17'],['STUDIO'],[null]]
  for(let i=0;i<5;i++){
    const f=front(b,q,i),w=f.w,g=w/labels[i].length
    f.panel(0,-.331,w,podium+.351,black,.014)
    if(near){
      for(const [j,l] of labels[i].entries()){
        const u=(j+.5)*g
        const title=l==='STUDIO'
        if(title||!l){
          f.panel(u-g*.5+.022,.096,g-.057,4.158,0x8eabba,.046,A.curtain,[0,0,g/5.441,.25])
          const n=max(2,round(g/2.917)),d=g/n
          for(let a=1;a<n;a++){
            const t=u+(a-n/2)*d
            if(title&&Math.abs(t-u)<2.329)continue
            f.box(t,2.14,.186,4.283,.204,black,.119)
          }
          if(title){
            gate(f,u,near,0x668188)
            f.sign(u,3.948,5.896,.877,'S T U D I O',clear,'#ffffff',.544,'bold',37)
            if(i===0)hotelSign(f,6.5,near)
          }
        }else frontage(f,u-g*.5+.171,g-.337,4.262,l,near,
          {stock:i===0?'office':'counter',step:4.021,frame:black,stone:charbon,bg:'#23262b',entry:i===2?.489:.731})
      }
      f.lip(w*.5,podium-.359,w,.719,.41,charbon,.018,true)
    }else f.panel(.076,.11,w-.143,4.093,0x94a2ad,.075,A.curtain,[0,0,w/6.871,.25])
    studioWall(b,f,1,5,podium,dy,near)
  }
  // The northwest corner turns eleven degrees. Preserve both sides of
  // the measured bend here instead of covering the quay with a cuboid.
  const [a,c,d,e,g]=q.ring
  const lerp=(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t)
  const tower=[lerp(a,c,.421),c,d,e,lerp(e,g,.541)]
  b.surface([tower],top,0x666762,A.dressed,4.253,3.417)
  for(let i=0;i<5;i++){
    const f=elevation(b,tower[(i+1)%5],tower[i])
    studioWall(b,f,6,7,low,dy,near)
    f.lip(f.w*.5,top+.137,f.w,.251,.388,0x3e4543,-.033)
    if(i===2||i===3||i===4){
      const U=f.w*.5
      f.box(U,top+.908,9.547,1.711,.254,0x24272a,.148)
      f.sign(U,top+.199,9.33,1.454,'S T U D I O','#232527','#fcf8f2',.291,'bold',43)
    }
    if(!near)continue
    f.panel(.084,top+.23,f.w-.193,.984,0x9cadbd,-.211,'glass')
    f.lip(f.w/2,top+1.178,f.w,.049,.093,al,-.249)
    if(i===4){
      for(let j=0;j<6;j++){
        const X=f.w*(j+.5)/6
        f.box(X,low+.471,3.472,.947,1.613,stone,2.354,A.dressed)
        f.box(X,low+1.327,3.116,.731,1.366,0x54783b,2.354,A.lawn)
      }
    }
  }
  const X=tower.reduce((t,v)=>t+v[0],0)/5,Z=tower.reduce((t,v)=>t+v[1],0)/5
  const bar=tower.map(([x,z])=>[.69*x+.31*X,.69*z+.31*Z])
  loops(bar,(a,c)=>{
    b.wall(c,a,top,4.229,0x8fa6b6,A.curtain,[0,0,length(a,c)/7.512,.25],.631)
    b.rail(a,c,top+4.315,.331,.588,black)
  })
  b.surface([bar],top+4.397,roof,A.roof)
  b.box(X,top+4.562,Z,13.982,.618,8.544,stone,-.079,A.cast)
}
export const campus={427013:orkanen,827524:studio}


export function campusPavement(data,nav,add,claim){
  const q=data.houses.find(q=>q.id===427013)
  const studio=data.houses.find(q=>q.id===827524)
  tables(data,nav,claim,q,'Orkanen · kajservering',cafe=>{
    cafe(1,[50.196,53.725,57.23,63.891,67.465],[48.17,69.52],0xebded0,[60.33,'DAGENS'],0x44655b,1.763)
  })
  const W=front(null,q,3)
  for(const u of [17.71,21.04,24.61,42.115,45.181,86.21,89.41,134.11,138.01])
    add('bicycle_parking',...W.pt(u,1.42),W.angle,1.842,1.729,1.118)
  const S=front(null,q,1)
  for(const u of [10.163,13.43,16.743,116.8,120.234,123.67])
    add('bicycle_parking',...S.pt(u,1.36),S.angle,1.882,1.729,1.118)
  tables(data,nav,claim,studio,'Lokal 17 · uteservering',cafe=>{
    cafe(2,[1.437,4.259,11.331,14.279],[5.921,16.141],0xb68650,null,0x353934,1.363)
    cafe(1,[11.31,14.47,20.843],[9.727,22.871],0xf4eee2,[17.5,'LUNCH'],0x55403a,1.292)
  })
}

