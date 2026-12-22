// Dag Hammarskjölds torg. Passage is perceived in three parts. The
// stone bend faces a ring of water and the open red ribbon. The adjacent
// Wind Wall is on its own footprint, on the gravel nearer Neptunigatan.
import {from} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,ellipse} from './detail.js'
import {fixture,stream,tables} from './streetcraft.js'

const {PI,cos,sin,atan2,hypot,min,max}=Math
const black=0x29302f,iron=0x626663,cream=0xe0d5bd,red=0xda3625
const line=.179
const inlet=[-333.11,109.128],bend=[-337.63,98.236]
const centre=[-320.997,104.229],north=[-262.815,71.227]
const R=19.44,steps=12,arc=25/R

export function basaltSeat(b,p,near){
  const {step:j}=p
  function at(i,d=0){
    const t=((i/steps)-.5)*arc,l=R+d
    return from(...bend,line,l*sin(t),R-l*cos(t))
  }
  const a=at(j,.322),c=at(j+1,.322),r=at(j,-.342),s=at(j+1,-.342)
  b.surface([[a,c,s,r]],.468,0x535455,A.granite,2.618)
  b.wall(a,c,.007,.461,0x535358,A.granite)
  b.wall(s,r,.007,.461,0x595858,A.granite)
  b.wall(s,c,.007,.461,0x615e5d,A.granite)
  b.wall(a,r,.007,.461,0x585559,A.granite)
  if(near){
    // Pale line meandering along the top of the polished dark seat.
    const delta=x=>.073*sin(34.85*x)+.101*cos(4.3*x)
    for(let k=0;k<8;k++){
      const v=j+k/8,u=v+.125
      b.strip(at(v,delta(v)),at(u,delta(u)),.477,.016,0xaab4ad)
    }
  }
}

function atRed(t,offset=0,depth=0){
  // Two turns. Keep both bearing points on the paving, with room to
  // cross underneath. A shallow twist shows a fold as the viewer moves.
  const phi=t*PI*4.277-.5465,w=cos(phi),v=sin(phi)
  const radius=4.701+.324*sin(phi)*sin(t*PI)
  const out=depth*cos(phi*.505)-offset*sin(phi*.505)
  const thick=offset*cos(phi*.505)+depth*sin(phi*.505)
  const [x,z]=from(...centre,.298,w*(radius+thick)+(t-.5)*5.095,
    (t-.5)*4.802+1.623*v+out-.631*w)
  return [x,3.985+v*(3.747+thick),z]
}
function ribbon(b,near){
  const n=near?156:53
  let corners
  for(let i=0;i<=n;i++){
    const t=i/n,h=.343-.183*Math.pow(2*t-1,4)
    const ring=[atRed(t,h,.197),atRed(t,h,-.197),atRed(t,-h,-.197),atRed(t,-h,.197)]
    if(!corners||i===n)b.face(...ring,red)
    if(corners)for(let k=0;k<4;k++){
      const j=(k+1)%4
      b.face(corners[k],ring[k],ring[j],corners[j],k%2?red:0xdf452e)
      if(near&&k===1)b.face(corners[0],ring[0],atRed(t,h+.005,.167),atRed((i-1)/n,h+.005,.167),0xf08d6c)
    }
    corners=ring
  }
}
function lowCurve(b){
  const seg=(r,t,y)=>{const [x,z]=from(...inlet,line,r*cos(t),r*sin(t));return [x,y,z]}
  for(let k=0;k<9;k++){
    const r=3.463+k*.939
    for(let i=0;i<48;i++){
      const a=i/24*PI,v=a+PI/24
      const x=r+.172*sin(3*a+k*.34),y=r+.172*sin(3*v+k*.34)
      const right=i>36?3.878:k<6?5.82:4.08
      const size=i>36?.041:.083
      b.face(seg(x,a,.018),seg(x+size,a,.018),seg(y+size,v,.018),seg(y,v,.018),
        k%3?0xaaa18f:0x958b7e,A.cobble,[0,0,.565,right*.087])
    }
  }
}
function fountain(b,q,near){
  ribbon(b,near)
  const [x,z]=inlet
  ellipse(b,x,.031,z,3.294,3.294,0,0x85817d,A.granite,near?48:24)
  ellipse(b,x,.052,z,3.062,3.062,0,0x8eabb4,A.water,near?44:23)
  if(!near)return
  lowCurve(b)
  for(let i=0;i<24;i++){
    const a=PI*i/12
    const u=x+2.848*cos(a),v=z+2.848*sin(a)
    b.post(u,.041,v,.037,.103,iron,6)
    stream(b,u,v,a+PI,.081,.05,.488+.173*cos(2*a),.776,.019,6)
  }
}

// A panel uses a single time-driven surface, not 5,400 separate transforms.
function wind(b,q,near){
  const a=.217,n=12
  const f=elevation(b,from(...north,a,-9),from(...north,a,9))
  f.box(9,.126,18.469,.278,.583,iron,.003,A.dressed)
  for(let j=0;j<=n;j++){
    const u=j*18/n
    f.box(u,1.678,.073,3.123,.164,0x7d817f)
    if(j===n)continue
    for(const k of [-1,1])f.panel(u+.033,.226,18/n-.065,2.948,j%2?0x5086b2:0xec7a39,.056*k,
      near?A.wind:-1,[u*10,0,u*10+15,30])
  }
  f.box(9,3.228,18.131,.075,.181,0x666d6b)
}
function entrance(b,q,near){
  for(const [x,z,a] of [[-247.93,2.477,-.336],[-302.648,-28.123,2.644]]){
    const f=elevation(b,[x,z],from(x,z,a,1))
    f.box(0,1.313,1.251,2.597,.195,black)
    f.box(0,.086,1.431,.172,.371,iron)
    f.sign(0,2.041,1.183,.39,'Niagara','#161918','#f4f4ef',.118,'bold',27)
    f.sign(0,1.789,1.173,.206,'Nordenskiöldsgatan 1','#161918','#f4f4ef',.12,'bold',23)
    if(near){
      f.panel(-.514,.652,1.026,.982,cream,.128)
      for(let j=0;j<5;j++)f.panel(-.424+.173*j,.733,.078,.782,j===2?black:0x7b8386,.132)
    }
  }
}
export function livePlaza(data,nav,add,claim){
  const obstacle=(x,z,a,w,d,h)=>fixture(data,nav,null,x,z,a,w,d,h)
  const q=data.houses.find(q=>q.id===262828)
  tables(data,nav,claim,q,'Västra station • terrass',cafe=>{
    cafe(2,[4.163,7.344,19.689,22.966],[1.317,9.681,17.625,25.611],0xf1eddd,[11.566,'DAGENS'],0xa74737,1.765)
  })
  claim({name:'Passage',x:-329,z:106,l:-347,r:-311,t:94,d:125},fountain,237,62)
  for(let j=0;j<steps;j++){
    const t=(.5-(j+.5)/steps)*arc
    const [x,z]=from(...bend,line,-R*sin(t),R*(1-cos(t)))
    add('diabase',x,z,line+t,2.066,.641,.468,{step:j,pad:[2.78,1.178,.32]})
  }
  // The jets are shallow and flush. Only guard the low sections of the
  // actual strip, not a bounding box across the whole public square.
  for(let j=0;j<88;j++){
    const [x,y,z]=atRed(j/88),[u,h,v]=atRed((j+1)/88)
    if(min(y,h)>3.313)continue
    const a=atan2(z-v,u-x)
    const ob=nav.block((x+u)/2,(z+v)/2,hypot(v-z,u-x)+.221,.68,a,max(y,h)+.294)
    ob.low=max(-.04,min(y,h)-.311)
    if(y<.648)data.detailPads.push({x,z,a,pad:[1.402,.981,.338]})
  }
  for(const j of [0,1,2,3,4,5,6]){
    const [x,z]=from(...north,.217,(j-3)*3.11,-9.41)
    add('tree',x,z,.04*j,.276,.276,5.67+(j%2)*.78)
  }
  claim({name:'Wind Wall',x:north[0],z:north[1],l:-272,r:-253,t:67,d:75},wind,228,78)
  obstacle(...north,.217,18.324,.481,3.247)
  for(const [x,z,a] of [[-247.93,2.477,-.336],[-302.648,-28.123,2.644]])obstacle(x,z,a,1.356,.221,2.61)
  claim({name:'Niagara • entréer',x:-278,z:-12,l:-304,r:-246,t:-30,d:4},entrance,126,37)
  for(const [x,z,a] of [[-305.4,19.01,.336],[-345.36,103.67,1.278],[-347.862,116.11,1.21],[-300.3,103.802,-.141]]){
    add('planter',x,z,a,.938,.923,.81)
  }
  for(const [x,z,a] of [[-300,18,.375],[-296,16.365,.355],[-237.78,-10,.38],[-242,-25,.38]]){
    add('bicycle_parking',x,z,a,1.82,1.447,1.132)
  }
}
