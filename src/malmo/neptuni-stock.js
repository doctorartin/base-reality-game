// An additive pass on the bundled *example* only. For a returned or
// community street the parcel belongs to its builder. Never infer this
// from a label or revision string supplied by the package itself.
import slot from '../neptuni.json' with {type:'json'}
import design from '../../studio/neptunigatan/design.json' with {type:'json'}
import details from '../../studio/neptunigatan/details.json' with {type:'json'}
import {es,xz,bearing} from './places.js'
import {A} from './materials.js'
import {elevation} from './detail.js'
import {pane,clock} from './heritage.js'
import {sconce,fixture,table,blooms,chalk} from './streetcraft.js'
import {blade} from './retail.js'

const {min,max,abs,cos,sin,PI}=Math
const black=0x251d1c,iron=0x343936,pale=0xe6d6c1,red=0xe5b1a6,
  ox=0x70392e,rose=0xb7755e,sand=0xdfa984,copper=0x655b4e,gold=0xe2bb6c,
  ledge=0x7f5746,stone=0x977965,clear='#00000000'
const color=[0xb1b5b7,0xcacbc3,0x646e6b,0x839295,0xb3a99a,0x9ca6a2]
const sheet=[0xb7cd49,0x559b54,0x829c2d,0x216d5d]

// Kit rings use their own orientation, real doorway offsets and number
// of levels. Do not copy the district shell onto an installed building.
function face(b,i,j){
  const ring=slot.policy.structures[i].ringXZ
  return elevation(b,es(...ring[j]),es(...ring[(j+1)%ring.length]))
}
function trim(f,u,w,y,h,index,near,ground){
  const Y=y+h
  f.arch(u,y+.023,w-.103,h-.016,.208,color[index%6],.138,A.sash,6,pane(index,index%3))
  f.box(u,y-.072,w+.476,.138,.17,rose,.176,A.dressed,1.576)
  f.panel(u-.041,y+.071,.082,h-.186,black,.185)
  f.panel(u-w*.5,y+h*.677,w,.081,black,.181)
  if(!near)return
  f.panel(u-w*.5-.231,y-.224,w+.462,.107,ox,.129)
  for(const s of [-1,1]){
    f.box(u+s*(.5*w+.071),y+h*.469,.139,h*.951,.134,ledge,.116,A.dressed,1.575)
    f.box(u+s*(.5*w+.086),Y-.28,.232,.207,.176,rose,.154,A.dressed)
  }
  f.voussoirs(u,Y-.219,.5*w+.105,.303,.163,rose,.136,7,A.dressed)
  if(ground){
    for(let k=1;k<7;k++)f.panel(u+w*(k/7-.5),y+.104,.021,.401,black,.217)
    f.panel(u-w*.5-.051,y+.502,w+.094,.034,iron,.221)
  }
}
// Street-facing stone portal on Posthusplatsen. The interactive doors
// on Neptunigatan and by the clock keep their Kit hit areas.
function entrance(b,f,near){
  const u=f.w/2
  f.panel(u-4.994,.021,9.988,8.781,0xad6e56,.202,A.dressed,[0,0,3.717,2.964])
  f.arch(u,.031,4.724,6.435,1.934,black,.218,A.oak)
  f.arch(u,.094,4.373,6.141,1.69,0xb7b19d,.237,A.reflection)
  f.voussoirs(u,4.219,2.319,2.163,.353,0xc7845a,.297,13,A.dressed)
  f.voussoirs(u,4.219,2.681,2.495,.177,0xd18d65,.343,17)
  f.sign(u,7.127,6.162,.657,'KUNGL.  POST',clear,'#fff0ac',.388,'bold',33)
  f.lip(u,8.766,9.947,.235,.469,ledge,.079,true)
  f.lip(u,8.927,10.225,.174,.541,rose,.093)
  f.lip(u,4.319,4.687,.286,.262,ox,.16)
  for(const s of [-1,1]){
    const a=u+s*2.445,d=u+s*1.152
    f.box(a,2.343,.699,4.687,.181,rose,.19,A.dressed,2.214)
    f.box(a,4.314,.897,.363,.509,sand,.318)
    f.panel(d-1.153,.981,2.305,3.242,0x784c35,.245,A.oak)
    f.panel(d-.921,1.697,1.842,2.196,0xb9baa4,.251,A.reflection)
    f.panel(d-.05,1.64,.098,2.343,iron,.258)
    f.box(u+s*4.549,4.352,.797,8.707,.178,0xb67558,.209,A.dressed,1.928)
    if(!near)continue
    for(const y of [1.052]){
      f.panel(d-.877,y,1.764,.511,black,.257)
      f.panel(d-.81,y+.065,1.612,.383,0x624530,.267,A.oak)
    }
    for(let j=0;j<5;j++){
      const y=1.377+j*1.425
      f.box(u+s*4.547,y,1.082,.222,.242,0xc18561,.229)
      f.beam(u+s*4.134,y+.229,u+s*4.963,y+1.184,.149,ox,.328)
      f.beam(u+s*4.962,y+.233,u+s*4.127,y+1.182,.149,ox,.327)
    }
    f.arch(u+s*3.479,2.108,.99,1.008,.46,ox,.244)
    f.sign(u+s*3.479,2.19,.836,.817,'KP','#483624','#e3c285',.261)
    sconce(b,f,u+3.379*s,4.525,1.121,.288)
  }
  for(let j=0;j<6;j++){
    const h=1.054-.171*j
    f.box(u,h*.5,4.907,h,j?.376:.627,0xb7afa4,j?.839+.347*j:.569,A.dressed,1.806)
    if(near)f.lip(u,h-.037,4.961,.057,.046,0xded6c4,j?1.013+j*.347:.875)
  }
  if(near)for(const d of [-1,1]){
    const a=u+d*2.365
    f.line(a,2.025,.723,a,1.064,2.872,.037,iron,6)
    for(const v of [.863,2.814]){
      const y=2.025-(v-.723)*.446
      f.line(a,y-.964,v,a,y,v,.044,iron,6)
    }
  }
  if(near)for(let k=1;k<12;k++){
    const t=k*PI/12
    f.beam(u,4.32,u+2.18*cos(t),4.371+1.847*sin(t),.037,iron,.261)
  }
}

function post(b,q,near){
  for(const {kind,x,z,a} of settings()){
    if(kind==='table')table(b,x,z,a,0,near,0x535846)
    if(kind==='flower')blooms(b,x,z,a+PI*.5,1.423,.004,0xbb5c5b,0x253936)
    if(kind==='menu'&&near)chalk(b,x,z,a+.287,'LUNCHBUFFÉ')
  }
  const {height:H,levels,entryBay,bays}=design.post
  const dy=H/levels
  for(let i=0;i<bays.length;i++){
    const f=face(b,0,i),w=f.w,c=w*.5,step=w/bays[i]
    const main=i===7,door=i===3
    // Restore the brick bond over a low-resolution shipping texture.
    f.panel(0,.067,w,H-.068,red,.038,A.bond,[0,0,w/3.237,H/3.237])
    f.panel(0,.007,w,.717,stone,.058,A.dressed,[0,0,w/3.03,.389])
    f.lip(c,H-.188,w+.326,.326,.398,ox,.086,true)
    f.lip(c,H+.068,w+.484,.185,.516,copper)
    for(const k of [1,2,3]){
      const skip=main&&k<3?5.013:0
      if(!skip)f.lip(c,dy*k-.043,w+.014,.163,.233,k===1?rose:ox,.032,true)
    }
    if(near){
      for(let j=0;j<(w-.372)/.627;j++)f.panel(j*.627,H-.689,.348,.362,ox,.104)
      for(const end of [.301,w-.301]){
        f.box(end,H*.489,.547,H*.963,.161,ox,.079,A.bond,2.294)
        for(let l=0;l<12;l++)f.panel(end-.267,1.31*l+1,.541,.211,rose,.176,A.dressed)
      }
    }
    for(let k=0;k<levels;k++){
      const rule=details.windows.find(s=>!s.building&&s.edge===i&&s.floor===k)
        ||details.windows.find(s=>!s.building&&s.edge===i&&s.floor===-1)||details.windows[0]
      const U=rule.centres.length?rule.centres.map(v=>w*v):Array.from({length:bays[i]},(_,j)=>step*(j+.5))
      for(const [j,u] of U.entries()){
        if(!k&&((door&&j===entryBay)||(i===2&&abs(u-9.5)<2.05)))continue
        if(main&&k<2&&abs(u-c)<5.483)continue
        const gap=min(w/U.length,u*2,(w-u)*2,u-(U[j-1]??-w),(U[j+1]??2*w)-u)
        const y=k*dy+max(.12,(1-rule.height)*dy*.48)
        const W=min(4.8,gap*rule.width),h=dy*rule.height
        trim(f,u,W,y,h,k*3+i*8+j,near,!k)
      }
    }
    if(main){
      entrance(b,f,near)
      for(const s of [-1,1]){
        const u=c+s*(.5*c+2.551)
        f.awning(u,4.51,c-5.217,1.819,.478,0xe5dfce,1)
        f.sign(u,3.886,c-5.303,.339,'BRASSERIE   KUNGLIGA POSTEN','#2c352d','#f3e8cd',1.852,'bold',24)
      }
    }
    if(i===2||door){
      const u=door?(entryBay+.5)*step:9.5,l=door?3.656:3.328
      f.lip(u,4.191,l+1.04,.158,.938,copper,.111,true)
      f.sign(u,4.457,door?6.212:4.421,.536,door?'DANSKE BANK':'KLOCKTORNET',
        door?'#112836':'#613327','#fffceb',.376,'bold',31)
      for(const s of [-1,1]){
        f.panel(u+s*l*.5-.19,0,.371,4.245,rose,.205,A.dressed,[0,0,.275,1.835])
        if(near)sconce(b,f,u+s*(l*.5+.241),3.347,.67,.191)
      }
    }
    if(i===2||i===4){
      // Relief around the shipped clock drum. Do not obstruct its dial.
      const u=i===2?9.5:w-9.5
      f.voussoirs(u,H+2.25,1.45,1.45,.256,sand,.145,21)
      for(const s of [-1,1]){
        f.box(u+s*3.684,H+3.739,.594,7.631,.374,ox,.106,A.bond)
        f.box(u+s*3.684,H+4.606,.991,.409,.686,sand,.311)
      }
      const [x,z]=f.pt(u,-4)
      // The Kit has a flat side to the drum. Cut louvres and a second
      // clock face into the aspect seen from the square.
      for(const d of [-1,1]){
        const a=f.angle+PI*.5*d,v=elevation(b,...[-1,1].map(s=>[
          x+s*4*cos(a)+4*sin(a),z-s*4*sin(a)+4*cos(a)
        ]))
        v.lip(4,H+4.503,8.364,.217,.151,rose)
        for(let j=1;j<8;j+=2){
          v.arch(j,H+5.661,1.387,2.281,.683,black,.073)
          if(near)for(let k=0;k<7;k++)v.panel(j-.571,H+5.734+k*.217,1.141,.088,copper,.102)
        }
        clock(v,4,H+2.125,1.38,.123,black,pale,ox)
      }
    }
    if((i===3||main)&&near){
      for(let j=0;j<bays[i];j+=2){
        const s=(j+.5)*step
        f.box(s,H+.921,1.438,1.842,1.658,0x62544b,-.871,A.oxidized)
        f.panel(s-.484,H+.311,.963,1.224,0x9b9897,-.034,A.frame,pane(i,j))
        f.box(s,H+1.864,1.697,.147,1.987,copper,-.836)
      }
    }
  }
}

function glass(b,q,near){
  const {height:H,levels,entryBay,bays}=design.glass
  const dy=H/levels
  const clients={1:'ÅLANDSBANKEN',4:'GULLIKSSON',6:'MANNHEIMER SWARTLING',8:'Novo Nordisk',11:'STRÖM & GULLIKSSON'}
  for(let i=0;i<bays.length;i++){
    const f=face(b,1,i),w=f.w,n=bays[i],s=w/n
    f.lip(w*.5,H-.23,w+.086,.397,.244,iron,.095)
    for(let k=0;k<levels;k++){
      const y=dy*k
      const start=k===0?.193:.123
      if(k)f.lip(w*.5,y-.029,w+.024,.224,.183,0x354e45,.037)
      for(let j=0;j<n;j++){
        const u=(j+.5)*s,L=j*s,W=s*.896
        const hue=(i+11)*97+(j+31)*277+(k+1)*131,grade=hue*(j+17)%11
        const tone=sheet[(hue+(hue%17))%4]
        const shade=grade<5?0xc0d6bf:0x9daeae
        const entry=i===0&&j===entryBay&&k===0
        if(entry){
          f.lip(u,3.271,s+1.516,.179,.997,iron,.079,true)
          for(const d of [-1,1]){
            f.box(u+d*s*.484,1.726,.151,3.462,.155,iron,.156)
            f.box(u+d*.119,1.277,.044,.931,.071,0xf5f0d7,.185)
          }
          continue
        }
        f.panel(L+.065,y+start,s-.131,dy-.233,shade,.131,A.curtain,pane(j+2*i,k,4,4))
        if(k&&grade<6||k===5){
          f.panel(u-.5*W,y+.226,W,grade===4?dy-.529:.693,tone,.153,A.cast,[0,0,.733,.259])
        }
        if(near){
          // Recessed floor lines and extruded vertical glass fins.
          f.panel(L+.013,y+.033,.169,dy-.017,iron,.172)
          f.box(L+.095,y+dy*.5,.087,dy,.111,tone,.229)
          b.face(f.at(L+.078,y+.268,.199),f.at(L+.167,y+.268,.487),
            f.at(L+.167,y+dy-.118,.487),f.at(L+.078,y+dy-.118,.199),tone)
          f.panel(L+.137,y+.282,.058,dy-.401,tone,.488)
          f.panel(L+.147,y+dy-.418,s-.187,.051,0x445848,.191)
          if(!k)f.panel(L+.149,1.276,s-.174,.037,0xb7bdaf,.182)
        }
      }
    }
    if(i===0){
      f.sign((entryBay+.5)*s,3.409,5.566,.528,'GLASVASEN','#234237','#f6f7ed',.466,'bold',32)
    }else if(i===4){
      f.sign(6.156,3.394,10.521,.606,'St. Jakobs Stenugnsbageri','#27412e','#fff4d8',.514,'bold',33)
      if(near){
        blade(b,f,1.881,3.169,1.182,.859,'St. Jakobs','#234733','#ffe7b9',near)
        for(let j=0;j<5;j++){
          f.panel(j*s+.171,.246,s-.234,2.833,0xc0b29f,.182,41,pane(j,0,1,1))
        }
      }
    }
    if(clients[i]){
      f.sign(w*.5,H-1.742,min(w*.913,9.81),w<6?.545:.799,clients[i],clear,'#ffffff',.507,'bold',37)
    }
  }
}

function settings(){
  const f=face(null,0,7),u=f.w/2
  function item(kind,du,v,w,d,h){
    const [x,z]=f.pt(u+du,v)
    return {x,z,w,d,h,a:f.angle,kind}
  }
  return [
    item('stair',0,1.479,4.927,2.825,1.061),
    item('menu',4.164,3.032,.841,.772,1.124),
    ...[-1,1].flatMap(d=>[
      item('flower',d*6.171,2.285,.631,1.487,.773),
      item('table',d*8.367,1.784,2.211,.915,.913),
      item('table',d*11.335,1.784,2.211,.915,.913)
    ])
  ]
}

// The legacy controller checks installed parcels against their imported
// barriers. Add the bundled terrace to that list without altering an archive,
// a single door, or the navigable strips on the street.
export function examplePromenade(){
  return settings().map(o=>{
    const [x,z]=xz(o.x,o.z)
    const c=abs(cos(o.a+bearing)),s=abs(sin(o.a+bearing))
    return {x,z,w:o.w*c+o.d*s,d:o.w*s+o.d*c,h:o.h}
  })
}
export function stockPanels(data,nav,claim){
  data.neptuniSkins=[]
  for(const [id,build] of [[443868,post],[129561,glass]]){
    const {x,z,l,r,t,d}=data.houses.find(q=>q.id===id)
    const panel={x,z,l,r,t,d,name:id===443868?'Posthusplatsen · original':'Glasvasen · original',covered:true}
    data.neptuniSkins.push(panel)
    if(id===443868)for(const o of settings())fixture(data,nav,panel,o.x,o.z,o.a,o.w,o.d,o.h)
    claim(panel,build,329,72)
  }
}

