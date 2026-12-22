// Western edge of Bo01. Distances are grid metres. The relatively flat
// top of the Bastion is at street height here, ~4.2 m above this harbour
// surface. Only the rocks and structures seaward of the walk descend.
import {from,tint} from '../stockholm/geometry.js'
import {random} from '../stockholm/surfaces.js'
import {elevation,ellipse} from './detail.js'
import {A} from './materials.js'
import {rescue} from './kajen.js'
import {fixture} from './streetcraft.js'

const {PI,cos,sin,ceil}=Math
const black=0x323132,pipe=0xcbccc1,stone=0xbeb9b1,wood=0xcee2f5
const deck=[[-1703.58,-401],[-1664.02,-204.95]]
const frames=[[-1722.36,-443.18],[-1727.37,-413.23]]
const dania=[[-1750.7,-624.3],[-1720.34,-464.02]]
const bastion=[[-1769.54,-680.59],[-1762.43,-642.36]]
function boards(b,f,y,u,v,L,D,colour,scale=1.169){
  const [x,z]=f.pt(u,v)
  b.flat(x,y,z,L,D,f.angle,colour,A.oak,[0,0,L/scale,D/3.46])
}
// Short lengths are all independently usable via the base bench action.
export function bankSeat(b,{x,z,a,L,i},near){
  const f=elevation(b,[x,z],from(x,z,a,1))
  const hue=tint(wood,.79+(i*17%11)*.018)
  for(const [h,v] of [[.453,.352],[.889,-.32]]){
    f.box(0,h/2+.011,L,h-.037,.657,hue,v,A.oak,1.176)
    if(!near)continue
    for(const l of [-1,1])f.panel(-L*.5,h-.059,L,.024,0x563e31,v+.33*l)
    boards(b,f,h+.009,0,v,L,.682,tint(hue,1.24))
    f.box(0,h-.031,L,.06,.696,0x8e5e41,v)
    for(const u of [-.47,.47])f.panel(L*u-.014,.018,.028,h-.081,black,v+.331)
  }
}
// Irregular cut revetment. A subdued common ballast surface behind the
// pieces avoids a view down into the canal lining between individual rocks.
function erratic(b,f,u,v,y,w,h,d,rng,polished){
  const c=[0xc0b4a9,0x948780,0xb7b5b4,0x808287,0xa9a4a0,0x797471]
  const n=polished?9:4+Math.floor(rng()*3)
  const tintRock=polished?0x4d5053:c[Math.floor(rng()*c.length)]
  let lo=[],rim=[]
  const start=rng()
  const top=f.at(u-.13*w,y+h*.63,v-.14*d)
  for(let i=0;i<n;i++){
    const a=PI*2*(start+i/n)
    lo.push(f.at(u+cos(a)*w,y-h*.7,v+d*sin(a)))
    const t=.51+rng()*.49
    rim.push(f.at(u+w*t*cos(a+.24),y+h*(polished?.39:.18+.357*rng()),v+d*t*sin(a+.24)))
  }
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    const base=polished?-1:A.granite
    b.face(lo[j],lo[i],rim[i],rim[j],tintRock,base,[0,0,1.34,.66],.31)
    b.face(rim[j],rim[i],top,null,tint(tintRock,polished?1.28:1.04),base,[.01,.26,.61,.8],.86)
  }
}
function armour(b,f,u,l,v,d,seed,near){
  const rng=random(seed)
  const profile=[[v,.038],[v+2.3,.145],[v+d-2,.01],[v+d+2.41,-4.32]]
  for(let i=1;i<profile.length;i++){
    const [a,y]=profile[i-1],[c,Y]=profile[i]
    b.face(f.at(u,y,a),f.at(u+l,y,a),f.at(u+l,Y,c),f.at(u,Y,c),0x6a6662,A.granite,[0,0,l/1.82,1],.82)
  }
  for(const row of near?[0,1,2,3,4,5,6]:[0,2]){
    if(d<6&&row>4)continue
    const L=row>0?1.73:1.15,n=ceil(l/L)
    for(let j=0;j<n;j++){
      const offset=(j+.37+.3*rng())*l/n
      const t=[.86,2.1,d-2.31,d-.61,d+1.12,3.44,4.737][row]
      const w=L*(.44+.51*rng()),r=row===0?.691:1.142
      const y=[.128,.19,.198,-.73,-2.39,.152,.091][row]
      erratic(b,f,u+offset,v+t+rng()*.38,y,w,(.31+.68*rng())*(row===3||row===4?2.64:1),r+rng()*.393,rng,near&&row===0&&j%19===5)
    }
  }
}
function shore(b,q,near){
  const f=elevation(b,...deck)
  const u=q.index*50
  // Six-metre asphalt path on the back of the tiers. Broad transverse
  // boards at the seaward side run the full 200 metres of the seat.
  const [x,z]=f.pt(u+25,-7.11)
  b.flat(x,.028,z,50,5.96,f.angle,0xa5aaa8,A.road,[0,0,12.5,1.831])
  for(const v of [-10.06,-4.17,3.376])b.rail(f.pt(u,v),f.pt(u+50,v),.036,.059,.093,stone,A.dressed)
  for(let k=0;k<2;k++){
    const t=u+k*25
    boards(b,f,.04,t+12.5,-.05,25,6.733,wood)
    boards(b,f,.041,t+12.5,-3.808,25,.787,tint(wood,.85))
    if(near){
      for(let j=0;j<20;j++){
        const a=t+j*1.25
        b.strip(f.pt(a+.01,j%2?-1.988:.876),f.pt(a+1.26,j%2?-1.988:.876),.047,.031,0x845d43)
      }
    }
  }
  armour(b,f,u,50,3.35,8.94,q.index+5992,near)
}
function inox(b,f,u,v,y,length,h=.963,n=4){
  for(let i=0;i<=n;i++)f.line(u+length*i/n,y-.017,v,u+length*i/n,y+h,v,.038,pipe)
  for(const r of [.49,1])f.line(u,y+h*r,v,u+length,y+h*r,v,.046,pipe,6)
}
function swimSteps(b,f,u,v,y,l){
  for(const i of [-1,1]){
    const x=u+i*.376
    f.line(x,y-l,v,x,y+.775,v,.031,pipe,6)
    f.line(x,y+.775,v,x,y+.83,v-.32,.031,pipe,6)
    f.line(x,y+.83,v-.32,x,y+.765,v-.593,.031,pipe,6)
    f.line(x,y+.765,v-.593,x,y,v-.73,.031,pipe,6)
  }
  for(let i=1;i<l/.267;i++)f.line(u-.394,y-.267*i,v,u+.394,y-.267*i,v,.046,pipe,4)
}
function bath(b,q,near){
  const f=elevation(b,...frames)
  const m=f.w/2
  f.box(m,-.25,f.w,.581,10.73,0xd4cac2,-5.341,A.concrete)
  for(let j=0;j<7;j++){
    const y=.035-j*.474
    const width=12.139
    // Keep the walk level. Tiers descend *outside* the fixed ring.
    f.box(m,y-.267,f.w,.533,1.161,0xc2bdb2,1.136*j+.601,A.concrete,2.4)
    if(near){
      for(let k=0;k<3;k++){
        f.box(m,y-.088-.153*k,width/5,.16,.362,0xa3a5a3,.192+1.136*j+.373*k,A.dressed)
      }
      for(const i of [-1,1])boards(b,f,y+.014,m+i*8.183,1.136*j+.59,13.512,1.113,wood)
    }
  }
  f.box(m,-3.74,f.w,.963,4.76,stone,10.324,A.concrete)
  for(const a of [0,m+2]){
    inox(b,f,a+3.546,12.629,-3.248,m-5.546,.914,6)
    inox(b,f,a,12.629,-3.248,1.356,.914,1)
    swimSteps(b,f,a+2.412,12.825,-3.238,1.653)
  }
  for(let i=0;i<5;i++){
    boards(b,f,.074+i*.0001,m,-.842-1.69*i,f.w,1.673,wood)
  }
  rescue(b,f,m+4.18,-6.199,near)
  for(const [x,w] of [[5.84,10.892],[f.w-5.836,10.882]]){
    f.box(x,.169,w,.216,1.173,wood,-7.733,A.oak,1.22)
    f.box(x,.318,w,.442,.868,wood,-8.712,A.oak,1.22)
    boards(b,f,.561,x,-8.753,w,.934,wood)
    boards(b,f,.298,x,-7.732,w,1.12,wood)
  }
  for(const x of [1.32,m-1.153,m+1.153,f.w-1.307]){
    f.line(x,1.024,-.784,x,-2.291,8.414,.052,pipe)
    f.line(x,1.024,-.784,x,1.024,-2.459,.052,pipe)
    for(const v of [-2.459,-.784,1.39,4,6.873]){
      const h=1.026-Math.max(0,v+.784)*.361
      f.line(x,h,v,x,h-1.38,v,.05,pipe)
    }
  }
}

// Daniaparken, three smaller round timber bathing piers below the
// planted terrace. Safety rails are deliberately broken at the ladders.
function pier(b,f,u,v,near){
  const [x,z]=f.pt(u,v+7.932)
  const r=4.34,y=-3.021
  ellipse(b,x,y,z,r,r,f.angle,wood,A.oak,32)
  function post(a,d=0){return f.at(u+r*cos(a),y+d,v+7.932+r*sin(a))}
  for(let i=0;i<32;i++){
    const a=PI*i/16,c=PI*(i+1)/16
    b.face(post(c,-.268),post(a,-.268),post(a),post(c),0x926946)
    if(i%4===0){
      const [x,z]=f.pt(u+.888*r*cos(a),v+7.932+.888*r*sin(a))
      b.post(x,-4.43,z,1.35,.169,black,6)
    }
    if(!near||i===7||i===8||i>=22&&i<26)continue
    for(const h of [.56,1.046])b.link(post(a,h),post(c,h),.037,pipe,4)
    if(i%2===0)b.link(post(a),post(a,1.062),.033,pipe,5)
  }
  for(const s of [-1,1]){
    f.line(u+s*1.34,1.037,v-2.971,u+s*1.34,1.037,v-.502,.048,pipe)
    f.line(u+s*1.34,1.037,v-.502,u+s*1.34,-2.047,v+4.677,.048,pipe)
    f.line(u+s*1.34,1.037,v-2.971,u+s*1.34,.038,v-2.971,.042,pipe)
    f.line(u+s*1.34,-.026,v-.734,u+s*1.34,-3.056,v+4.31,.124,black)
  }
  for(let j=0;j<16;j++){
    const d=v-.323+.319*j
    f.box(u,-.162-.19*j,2.658,.181,.341,wood,d,A.oak,1.236)
    if(near&&j%3===0)for(const s of [-1,1])f.line(u+s*1.34,-.212-.19*j,d,u+s*1.34,.913-.19*j,d,.037,pipe)
  }
  if(near)swimSteps(b,f,u,v+7.932+r+.14,y,1.752)
}
function park(b,q,near){
  const f=elevation(b,...dania)
  const L=f.w/3,u=q.index*L,l=q.index===2?.94:1
  const steps=[1.49,2.773,3.8][q.index],u0=u+L*.566
  const y=.068
  for(const [x,a] of [[u,u0-2.66],[u0+2.66,u+l*L]]){
    armour(b,f,x,a-x,-.43,5.742,207+9*q.index+(x===u?0:4),near)
  }
  f.box(u0,.018,5.84,.193,6.913+steps,stone,steps*.5-1.534,A.concrete)
  pier(b,f,u0,steps+2.28,near)
  for(const s of [-1,1]){
    f.box(u0+s*2.35,.348,.671,.696,5.286+steps,stone,steps*.45-2.19,A.dressed,2.86)
    f.box(u0+s*2.35,.68,.728,.146,5.323+steps,0xabadac,steps*.45-2.19,A.granite)
  }
  rescue(b,f,u0+3.517,-4.26,near)
  b.rail(f.pt(u,-1.354),f.pt(u+L,-1.354),y,.101,.179,0xb7b5b3,A.granite)
}
function watch(b,q,near){
  const f=elevation(b,...bastion)
  const l=f.w
  const [x,z]=f.pt(l*.5,-19.47)
  b.flat(x,.049,z,l,38.94,f.angle,0xe2ddd8,A.dressed,[0,0,l/5.15,7.728])
  const [g,k]=f.pt(l*.5,-18.958)
  b.flat(g,.052,k,27.21,26.29,f.angle,0xc6d8b8,A.lawn,[0,0,4,4])
  for(const [u,v,w,d] of [[l*.5,-.548,l,1.011],[.526,-19.539,1.041,37.18],[l-.51,-10.67,1,19.435]]){
    f.box(u,.447,w,.866,d,0xcbc8c0,v,A.dressed,4.52)
    f.box(u,.944,w+.124,.135,d+.144,stone,v,A.granite,1.653)
    f.box(u,.211,w+.323,.413,d+.294,0x837b70,v,A.granite)
  }
  if(near)for(let k=0;k<16;k++){
    const u=.51+k*2.413
    f.box(u,.482,.017,.842,1.033,0x454947,-.546)
    f.box(.527,.641,1.067,.492,.022,0x585847,-1.281-k*2.414)
  }
}
// A continuation under the clipped OSM water beyond the walkable area.
// No new surface in the navigation layer or change to the diving quay.
function sound(b){
  b.flat(-2910,-4.885,-615,2460,3520,0,0xafcfde,A.water,[0,0,215,309])
  b.flat(-1505,-4.89,-1690,390,1644,0,0xafcfde,A.water,[0,0,35,142])
}
export function coast(data,nav,add,claim){
  const register=(name,[x,z],r,build,limit,radius,index=0)=>claim(
    {x,z,l:x-r,r:x+r,t:z-r,d:z+r,name,index},build,limit,radius)
  register('Öresund',[-1690,-363],325,sound,794,1)
  const f=elevation(null,...deck)
  for(let j=0;j<4;j++){
    register('Sundspromenaden',f.pt(25+j*50),25,shore,347,63,j)
    for(let i=0;i<20;i++){
      if(i===9||i===19)continue
      const u=j*50+i*2.5+1.232
      add('timber',...f.pt(u,-4.012),f.angle,2.497,1.377,.909,{L:2.497,pad:[3.74,2.67,.43]})
    }
  }
  for(let i=0;i<8;i++)add('lamp',...f.pt(8.52+25*i,-10.65),f.angle,.29,.29,5.04)
  const h=elevation(null,...dania),d=h.w/3
  for(let i=0;i<3;i++){
    register('Daniaparken',h.pt(d*(i+.5)),28,park,431,72,i)
    const u=d*i+d*.566,v=[1.49,2.773,3.8][i]
    for(const s of [-1,1])
      fixture(data,nav,null,...h.pt(u+s*2.35,v*.45-2.19),h.angle,.671,5.286+v,.722)
    fixture(data,nav,null,...h.pt(u+3.517,-4.26),h.angle,.37,.31,1.972)
  }
  register('Badet',[-1723,-428],18,bath,374,69)
  const frame=elevation(null,...frames)
  for(const x of [5.84,frame.w-5.836])
    fixture(data,nav,null,...frame.pt(x,-8.083),frame.angle,10.886,2.044,.57)
  fixture(data,nav,null,...frame.pt(frame.w/2+4.18,-6.199),frame.angle,.621,.321,1.943)
  const B=elevation(null,...bastion)
  register('Bastionen',B.pt(B.w/2,-19.47),20,watch,319,56)
  fixture(data,nav,null,...B.pt(B.w/2,-.548),B.angle,B.w,1.331,1)
  fixture(data,nav,null,...B.pt(.526,-19.539),B.angle,1.291,37.18,1)
  fixture(data,nav,null,...B.pt(B.w-.51,-10.67),B.angle,1.281,19.435,1)
}

