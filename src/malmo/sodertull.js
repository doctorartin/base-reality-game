// Södertull. Two south-facing stairways between the shops and the canal.
// The six water runs, bronze cats and black mooring stones are original
// interpretations of Ulla and Gustav Kraitz's Katarakt installation.
import {from,quad,length} from '../stockholm/geometry.js'
import {A} from './materials.js'
import {elevation,lathe} from './detail.js'
import {studio} from './park-bronzes.js'
import {flights,run,steps,tread,riser,foot} from './stair-profile.js'

const {abs}=Math
const lip=0xc6c0b3,stone=0xafafa7,ash=0x9a9992,black=0x303437,
  ice=0xacd1d1,metal=0x868985,copper=0x5d564b,ear=0x312f28,gleam=0xa38b6c
const start=i=> -run+tread*i
const pos=(q,u,v=0)=>from(q.x,q.z,q.a,u,v)

// Bake the visible profile with the retaining wall. It belongs to the
// permanent terrain, even when the cascades and castings are out of range.
export function staircase(b,q){
  const {left,right,start:p,end}=q
  const f=elevation(b,p,end),w=right-left
  for(const [a,d] of [[0,left],[right,length(p,end)]]){
    f.panel(a,-4.43,d-a,4.46,0xfeffff,0,A.quay,[0,0,d-a,4.46],.708)
    b.rail(f.pt(a),f.pt(d),.052,.152,.426,0xaba395,A.granite)
    b.rail(f.pt(a),f.pt(d),-3.84,.39,.2,0x414f46,A.oxidized)
    b.rail(f.pt(a),f.pt(d),-.17,.109,.29,0x847460,A.dressed)
  }
  for(const u of [left,right]){
    f.box(u,-2.163,.463,4.54,run+.36,ash,-run/2,A.dressed,2.38)
    f.box(u,.122,.53,.109,run+.57,lip,-run/2,A.granite,1.49)
    for(let i=0;i<6;i++)f.line(u,.16,-run+i*1.72,u,.986,-run+i*1.72,.035,black)
    f.line(u,.977,-run-.08,u,.977,-.09,.049,black,7)
    f.line(u,.611,-run,u,.611,-.19,.018,metal,4)
  }
  // Alternate a wide sitting tread and a shorter walking tread.
  let back=-run-.211
  for(let i=0;i<=steps;i++){
    const v=i===steps?.149:start(i+.5+(i%2?.13:-.13))
    const y=-riser*i
    const front=i===steps?-4.47:y-riser
    const dye=i===steps?0xb7b2aa:i%2?0xafada6:stone
    b.face(f.at(left,y,v),f.at(right,y,v),f.at(right,y,back),f.at(left,y,back),
      i===0?0xc1bcb1:dye,A.pavement,[0,i*.351,w/3.2,i*.351+(v-back)/2.69],.937)
    f.panel(left,front,w,y-front,i===steps?0x575955:ash,v,A.granite,[0,0,w/2.16,.19],i===steps?.44:.75)
    if(i===steps){
      f.box((left+right)/2,y+.014,w,.069,.276,lip,.022,A.granite,2.61)
      f.box((left+right)/2,-3.91,w,.172,.233,0x46534a,.131,A.oxidized,1.981)
    }else{
      f.panel(left,y-.04,w,.04,lip,v+.004)
      b.strip(f.pt(left,v-.043),f.pt(right,v-.043),y+.003,.063,lip)
    }
    back=v
  }
}

// A stepped stream is parameterised by distance along the sill. The shader
// animates exactly the same material as the fountains on Gustav Adolfs torg.
function cascade(b,q,f,u,near){
  f.box(u,.236,.862,.473,.958,black,-run-.372,A.granite,1.08)
  f.box(u,.453,.938,.083,1.037,0x454947,-run-.349,A.granite,1.41)
  f.line(u,.493,-run-.23,u,.714,-run-.23,.059,0x746851,6)
  f.line(u,.701,-run-.23,u,.701,-run+.194,.056,0x756846,6)
  f.line(u,.7,-run+.147,u,.219,-run+.235,.051,ice,6)
  for(const side of [-1,1]){
    f.line(u+side*.461,.229,-run,u+side*.461,foot+.223,start(steps),.079,black)
  }
  const w=.874
  let t=0
  function flow(z,a,v,c,k){
    const l=Math.hypot(v-z,c-a)
    b.face(f.at(u-k,a,z),f.at(u+k,a,z),f.at(u+k,c,v),f.at(u-k,c,v),
      t===0&&near?ice:0x5ca7ac,A.jet,[0,t,1,t+l*.47])
    t+=l*.47
  }
  for(let i=0;i<steps;i++){
    const v=start(i),y=-i*riser
    // Black and deep teal glazed bands on each lip.
    f.box(u,y-.116,w+.045,.578,tread+.021,black,v+tread*.5,A.granite,1.1)
    f.box(u,y+.18,w,.039,tread+.009,i%2?0x316259:0x375955,v+tread*.5)
    flow(v,y+.21,v+tread+.016,y+.213,.287)
    flow(v+tread+.016,y+.213,v+tread+.083,y+.206-riser,.272)
    if(!near)continue
    for(const side of [-1,1]){
      f.box(u+.396*side,y+.18,.094,.1,tread+.009,0x1d3d39,v+tread*.5)
      f.box(u+.396*side,y+.237,.065,.014,tread-.008,0x57807b,v+tread*.5)
    }
  }
  // The channels drain into a grate behind the waterside landing,
  // leaving the whole lower walk connected.
  f.box(u,foot+.016,.946,.066,.542,black,start(steps)+.269)
  for(let k=0;k<8&&near;k++)f.box(u-.387+k*.11,foot+.056,.034,.031,.51,metal,start(steps)+.268)
}

export function stoneSeat(b,p,near){
  const {x,z,grade:y}=p
  lathe(b,x,z,[[y,.248],[y+.044,.266],[y+.088,.195],[y+.335,.171],
    [y+.384,.268],[y+.438,.265,0x464d4b],[y+.46,.198],[y+.469,0,0x575955]],black,
    A.granite,near?14:7,1,0,1.41)
  b.flat(x,y+.005,z,.452,.452,p.a,0x63605b)
}

// The cats are only about 45cm high. Keep the nose, brow, ears and
// tapering tail in silhouette; pick out rubbed areas in warmer bronze.
function cat(b,q,near,[u,step,offset,pose]){
  const v=start(step),y=-step*riser
  const rest=pose==='sit',lie=pose==='lie'||pose==='curled'
  const cosied=pose==='curled',perch=q.falls.some(n=>abs(u-n)<.49)
  const [x,z]=pos(q,u,v)
  const h=perch?y+.378:y
  const a=q.a+offset
  const {bone,oval,panel}=studio(b,{x,z,a},near,h)
  if(perch){
    const U=q.falls.find(n=>abs(u-n)<.49)
    const [X,Z]=pos(q,U,v)
    b.box(X,h-.052,Z,1.076,.105,.541,black,q.a,A.granite,1.223)
  }else{
    b.box(x,y-.07,z,.55,.151,.621,0x817e77,q.a,A.granite,1.565)
  }
  const hi=lie?.154:rest?.427:.334,front=lie?.195:rest?.116:.283
  function section(head,segments){
    let p=head
    for(const to of segments){
      bone(p.slice(0,3),to.slice(0,3),p[3],to[3],copper)
      p=to
    }
  }
  if(rest){
    section([0,.021,-.085,.102],[[0,.121,-.092,.133],[0,.252,-.019,.107],[0,.375,.072,.077]])
    for(const side of [-1,1]){
      oval(side*.068,.119,-.067,.073,.102,.107,copper)
      bone([side*.055,.23,.046],[side*.044,.048,.154],.041,.025,copper)
      oval(side*.041,.037,.173,.035,.02,.055,gleam)
    }
    section([0,.13,-.178,.037],[[-.086,.041,-.189,.031],[-.166,.033,-.126,.028],[-.145,.035,.041,.025],[-.093,.037,.11,.015]])
  }else{
    const Y=lie?.105:.226
    section([0,Y,-.218,.059],[[0,Y,-.124,.105],[0,Y,.047,.093],[0,hi-.039,front-.087,.084],[0,hi,front,.049]])
    oval(0,Y,-.159,.088,.087,.081,copper)
    for(const side of [-1,1]){
      if(!lie){
        for(const m of [-1,1]){
          const Z=m*.147
          bone([side*.051,Y+.021,Z],[side*.053,.118,Z-.011+m*.037],.05,.029,copper)
          bone([side*.053,.118,Z-.011+m*.037],[side*.054,.031,Z+side*m*.083],.029,.018,copper)
          oval(side*.054,.029,Z+side*m*.083+.022,.027,.02,.048,gleam)
        }
      }else if(!cosied){
        bone([side*.044,.048,.069],[side*.064,.032,.279],.035,.024,copper)
        oval(side*.065,.029,.294,.023,.024,.044,gleam)
      }
    }
    if(lie)section([0,.111,-.194,.036],[[.091,.058,-.198,.032],[.114,.061,.101,.027],[.058,.064,.209,.017]])
    else section([0,.234,-.198,.031],[[.006,.243,-.295,.025],[-.027,.325,-.366,.022],[-.033,.456,-.331,.017],[.01,.471,-.3,.011]])
  }
  oval(0,hi,front,.093,.083,.086,copper,near?6:3)
  oval(0,hi-.02,front+.066,.056,.042,.044,gleam)
  for(const s of [-1,1]){
    const p=[s*.017,hi+.057,front+.055],t=[s*.083,hi+.127,front-.008],
      r=[s*.091,hi+.02,front+.029],o=[s*.031,hi+.001,front-.081]
    panel(p,t,r,null,ear)
    panel(r,t,o,null,copper)
    panel(p,t,o,null,copper)
    if(near){
      bone([s*.027,hi+.009,front+.086],[s*.066,hi+.025,front+.066],.0032,.0052,ear)
      bone([s*.009,hi-.019,front+.11],[s*.005,hi-.014,front+.106],.007,.007,ear)
    }
  }
}

function detail(b,q,near){
  const f=elevation(b,q.start,q.end)
  for(const u of q.falls)cascade(b,q,f,u,near)
  if(near)for(const description of q.cats)cat(b,q,near,description)
}
export function southStairs(nav,claim,add){
  for(const q of flights){
    const {left,right,falls,cats,seats,a}=q
    const [x,z]=pos(q,(left+right)*.5,-run/2)
    const pad=(right-left)*.5+1
    claim({name:'Södertull · Katarakt',l:x-pad,r:x+pad,t:z-11,d:z+11,x,z},
      (b,s,near)=>detail(b,q,near),225,49)
    function obstacle(u,v,w,d,lo,hi){
      nav.insert([quad(...pos(q,u,v),w,d,a)],lo,hi,'fixture')
    }
    for(const u of [left,right])obstacle(u,-run*.5,.485,run+.215,foot,.989)
    for(const u of falls){
      obstacle(u,-run-.295,1.019,1.192,foot,.749)
      for(let j=0;j<steps;j+=2){
        obstacle(u,start(j+1),1.01,2*tread+.04,foot-.01,.251-j*riser)
      }
    }
    for(const [u,i] of cats)if(!falls.some(n=>abs(n-u)<.49)){
      obstacle(u,start(i),.483,.528,foot,-i*riser+.537)
    }
    for(const u of seats)add('mooring',...pos(q,u,-1.784),a,.53,.53,.47,{grade:foot,stool:true})
  }
}

