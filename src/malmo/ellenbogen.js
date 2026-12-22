// Snapperupsgatan and the corner into Djäknegatan. The museum and its
// immediate pair of neighbours still come from the original bundled shell.
// Only its scene flats are superseded by these complete city buildings.
import {xz,bearing,scale} from './places.js'
import {A} from './materials.js'
import {casement,front,mansion,pane} from './heritage.js'
import {roof} from './facades.js'
import {nameplate,streetDoor} from './addresses.js'
import {blade,frontage,storefront} from './retail.js'
import {row,ridgeBays} from './rows.js'
import {sconce} from './streetcraft.js'
import {ridge,elevation} from './detail.js'

const {min,max,round,sin,cos}=Math
const limestone=0xd6c7ad,lead=0x465059,ivory=0xede9da,copper=0x567773
// Building, wall, repeated bays. Order is the installed Rundelen door
// order on the original MMA-EBBAS-HUS parcel, including the end returns.
// Preserve lazy loading for a Stockholm start. The tiny list of
// endpoints is checked against the actual map in tools/malmo/review.mjs.
export const returnStreets=[
  [936091,2,3,[418.5,369.9],[423.8,339.3]],
  [936091,3,1,[404.0,368.5],[418.5,369.9]],
  [550748,3,2,[382.5,367.5],[405.0,368.8]],
  [390029,1,2,[400.6,383.4],[381.7,383.0]],
  [299999,8,1,[367.6,367.0],[383.5,367.6]],
  [304156,0,1,[382.7,383.2],[366.1,382.1]],
  [547731,0,2,[500.7,380.3],[480.0,402.0]],
  [547731,7,1,[480.0,402.0],[492.8,413.2]],
  [490268,1,3,[485.8,425.1],[460.6,397.4]],
]
function positions(f,n){
  const step=f.w/n
  return Array.from({length:n},(_,k)=>({
    u:(k+250.5/512)*step,k,step,width:min(2.42,step*91/512),h:2.683
  }))
}
export function rundelen(){
  return returnStreets.flatMap(([,,n,a0,a1])=>{
    const f=elevation(null,a0,a1)
    const a=f.angle+bearing
    return positions(f,n).map(({u,width,h})=>[
      'Rundelen',...xz(...f.pt(u,.117)),sin(a),cos(a),width*scale,h,.4,.037
    ])
  })
}
// The paint and the actionable rectangles share the same face coordinate
// system. A separate cap on the depth keeps the selector on the leaf.
function portals(q,trim,kind='flat'){
  return function(b,f,w,near,i,base){
    const n=returnStreets.find(a=>a[0]===q.id&&a[1]===i)[2]
    for(const {u,k,step,width,h} of positions(f,n)){
      const shop=q.id===490268&&k===1,office=kind==='office'
      const name=q.id===490268?['2B',null,'2A'][k]:q.id===547731?i===7?'3':'5':null
      const clear=(step-width)/2
      if(office||shop){
        const edge=shop?0x32383a:0x514c44
        storefront(f,u,width,h+.104,null,near,{door:true,frame:edge})
        for(const s of [-1,1]){
          const center=u+s*(clear+width)/2
          storefront(f,center,clear-.72,h+.104,null,near,{stock:'office',seed:i+k,frame:edge})
        }
        f.lip(u,h+.106,step-.23,.174,.47,copper,.02,true)
        if(shop)f.sign(u,h+.23,3.376,.528,'SPAZZOLA','#333836','#fff5dc',.083,'bold',27)
        if(near&&q.id===936091&&i===2&&k===1)
          f.sign(u-width*.5-.151,1.74,.256,.18,'3','#1c3240','#edf4e4',.113)
        continue
      }
      streetDoor(f,u,.037,width,h,{trim},name,false,q.id+k)
      f.lip(u,h+.217,width+.421,.163,.415,trim,.042,true)
      if(near){
        sconce(b,f,u+width*.5+.385,2.185,.41,.109)
        f.panel(u-.031,.054,.062,h-.026,0x353330,.121)
        f.box(u-.139,1.22,.029,.491,.122,0xb9985a,.139)
      }
      const m=max(1,round((clear-.364)/2.253)),dx=(clear-.422)/m
      for(const s of [-1,1])for(let t=0;t<m;t++){
        const a=u+s*(.317+width*.5+dx*(t+.5))
        const rise=kind==='arch'?.238:0
        casement(f,a,.864,min(1.403,.64*dx),min(1.981,base*.517),near,trim,rise,.068,k+t)
      }
    }
  }
}

function shopStreet(q){
  return function(b,f,w,near,i,h){
    const signs=q.shops.filter(a=>a[0]===i).sort((a,b)=>b[1]-a[1])
    let from=.21
    for(const [j,[,t,name,cafe]] of signs.entries()){
      const end=j===signs.length-1?w-.21:w*(1-(t+signs[j+1][1])*.005)
      const span=end-from
      const books=name==='Playoteket',bakery=name==='Brewdog'
      const tailor=name==='Engelska herr'
      const label=books?'PLAYOTEKET':bakery?'BREWDOG':name
      const bg=tailor?'#192d28':books?'#222221':bakery?'#287381':j%2?'#464339':'#404949'
      const entry=min(.81,max(.18,((100-t)*w*.01-from)/span))
      frontage(f,from,span,h-.293,label,near,{
        stock:books?'books':cafe?'counter':/Ögon|Audika|Rendl/.test(name)?'office':'fashion',
        entry,bg,step:3.98,awning:cafe?0x393e3d:tailor?0x3e5449:null,
        seed:13*i+j,stone:limestone
      })
      if(books||tailor||bakery)blade(b,f,from+.46,h-.438,1.182,.638,label,bg,'#f3edda',near)
      from=end
    }
  }
}

function rundelenOffice(b,q,near){
  row(b,q,near,{
    sides:{2:{n:12},3:{n:6}},wall:0xdecbba,tile:A.bond,trim:0xa18e7c,
    base:3.623,stone:0x8c7971,cover:lead,width:.672,cornice:false,bay:portals(q,lead,'office'),
    accent(b,f,k,j,n,i,u,gap,Y,dy){
      f.panel(u-gap/2+.088,Y+.493,gap-.176,dy-.702,0x534943,.044,A.cast)
      if(near&&k%3===0)f.box(u-gap/2,Y+dy*.5,.221,dy,.214,0xc0ad9b,.073,A.dressed)
    }
  })
}
function link(b,q,near){
  row(b,q,near,{
    sides:{3:{n:2}},levels:1,base:3.677,wall:0xf2e5d4,stone:0xc2b39e,
    tile:A.lintel,cornice:false,bay:portals(q,lead,'office')
  })
  const f=front(b,q,3)
  for(let i=0;i<8;i++){
    const u=f.w*(i+.5)/8
    if(near)for(let k=0;k<4;k++)f.panel(u-1.189,3.952+k*.094,2.378,.042,lead,.058)
  }
}
function herr(b,q,near){
  row(b,q,near,{
    sides:{7:{n:23},4:{n:9},5:{n:1,door:-1},6:{n:1,door:-1},0:{n:5,ground:portals(q,limestone,'arch')}},
    wall:0xe9e0ca,tile:A.plaster,stone:0xc7b99f,trim:ivory,cover:0x7d7772,
    base:4.052,bay:shopStreet(q),rise:.174,
    relief:.116,style:1,width:.474,
    cap(b,f,H,i){if(i===7||i===0)ridgeBays(b,f,H,round(f.w/6.33),near)}
  })
}
function games(b,q,near){
  row(b,q,near,{
    sides:{0:{n:20},1:{n:5},2:{n:15},3:{n:8},8:{n:5,ground:portals(q,limestone)}},
    wall:0xfff4e3,stone:limestone,trim:ivory,base:4.22,width:.547,tile:A.bond,
    cornice:false,cover:lead,bay:(b,f,w,near,i,h)=>{
      if(i!==3)return shopStreet(q)(b,f,w,near,i,h)
      for(let j=0;j<8;j++)casement(f,w*(j+.5)/8,.956,1.745,1.936,near,limestone)
    },
    accent(b,f,k,j,n,i,u,gap,Y){
      if(j===1&&k%4===0)f.lip(u,Y+2.617,gap,.121,.148,limestone)
    }
  })
}
function west(b,q,near){
  row(b,q,near,{
    sides:{1:{n:6}},wall:0xf1dfc2,tile:A.lintel,stone:limestone,base:3.767,
    cover:0x9b6244,roofTile:A.pantile,style:1,rise:.202,width:.513,
    bay:portals(q,ivory,'arch'),
    cap(b,f,H){ridgeBays(b,f,H,3,near,copper)}
  })
}
function flats(b,q,near){
  row(b,q,near,{
    sides:{0:{n:8,ground:portals(q,limestone)},4:{n:4},5:{n:5,number:'1'},6:{n:11},7:{n:5,ground:portals(q,limestone)}},
    wall:0xd9c5b7,tile:A.bond,stone:0xa19386,trim:0xc9bead,
    cover:lead,base:3.624,width:.563,cornice:false,
    balcony:(k,j,n,i)=>j<5&&(i===6?k%3===1:i===0?k===3||k===4:false),
    accent(b,f,k,j,n,i,u,gap,Y,dy){
      if(i===6&&k%3===1||i===0&&(k===3||k===4))f.panel(u-gap*.46,Y,gap*.92,dy,0x63554a,.045,A.oak)
    }
  })
}
function corner(b,q,near){
  row(b,q,near,{
    sides:{1:{n:12,ground:portals(q,ivory)},2:{n:1,door:-1},3:{n:8}},
    wall:0xffece1,tile:A.bond,stone:0xb8a58d,trim:ivory,cover:0x564f49,
    base:3.571,width:.487,cornice:false,
    balcony:(k,j,n,i)=>i===1?k===3||k===8:i===3&&k%4===2,
    accent(b,f,k,j,n,i,u,gap,Y,dy){
      if(near&&j===3)f.lip(u,Y+dy-.057,gap,.116,.152,ivory)
    }
  })
}

// Seven bays and five peaked dormers on the long north wall of
// N. Åbergs Kafferosteri. The date sits separately above the factory name.
function coffee(b,q,near){
  mansion(b,q,near,q.h,0xffeee0,A.bond,4,[1],limestone)
  roof(b,q,{cover:0x5d5650,roofTile:A.roof},near)
  const f=front(b,q,1),w=f.w
  f.panel(0,-.045,w,.39,0x887c71,.031,A.dressed,[0,0,w/3,.145])
  f.lip(w*.5,12.803,w,.28,.317,limestone,.01,true)
  for(const [j,y,h] of [[0,.398,2.284],[1,3.257,2.427],[2,6.263,2.418],[3,10.177,1.975]]){
    for(let k=0;k<7;k++){
      const u=w*(k+.5)/7
      casement(f,u,y,1.685,h,near,limestone,j?.141:0,.076,k+j,1)
      if(!near)continue
      f.panel(u-.041,y,.082,h-.047,0x6a5246,.139)
      f.panel(u-.812,y+h*.651,1.624,.058,0x745941,.14)
      if(!j)for(let t=0;t<6;t++)f.panel(u-.647+.259*t,y,.028,h,lead,.128)
    }
  }
  for(const y of [8.994,9.978])f.lip(w*.5,y,w,.096,.148,limestone)
  f.sign(w*.5,9.022,w*.8,.675,'N. Å B E R G S   K A F F E R O S T E R I','transparent','#f6e8d0',.056,'bold',40)
  f.sign(w*.5,9.707,2.799,.193,'GRUNDLAGT 1836','transparent','#e9d4b8',.06,'bold',24)
  for(let i=0;i<5;i++){
    const u=w*(i+.5)/5
    f.box(u,14.01,1.57,1.882,2.158,0xb7b09c,-1.62,A.cast)
    ridge(b,...f.pt(u,-1.793),1.818,2.761,f.angle,14.914,.592,0x675e55,0xdacdb5,A.roof)
    f.panel(u-.571,13.346,1.142,1.409,0xefe9e2,-.515,A.sash,pane(i))
    if(near){
      f.panel(u-.045,13.365,.09,1.392,ivory,-.489)
      f.lip(u,13.311,1.641,.106,.347,limestone,-.558,true)
    }
  }
  if(near){
    nameplate(f,{name:'Snapperupsgatan',block:'Ellenbogen',u:w-1.715,width:2.27},2.754)
    for(const a of [.179,w-.179]){
      f.line(a,.202,.152,a,12.756,.152,.073,lead,6)
      f.line(a,.317,.15,a,.173,.314,.087,lead,6)
    }
  }
}
export const ellenbogen={
  936091:rundelenOffice,550748:link,390029:west,299999:games,304156:herr,
  547731:flats,490268:corner,981955:coffee
}

