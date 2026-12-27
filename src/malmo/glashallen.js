// Visible construction behind the four sloping entrances. The public
// footprint, Kit strips, steps and the actual door labels stay where they
// were. Use the same vertex transformation as the original hall shell.
import coverage from '../station-massing.json' with {type:'json'}
import {glassHallHeight,leanHall} from '../station-glass.js'
import {es,bearing} from './places.js'
import {A} from './materials.js'
import {elevation} from './detail.js'
import {coreBricks} from './station-front.js'

const {PI,abs,hypot,min,max,sin,cos,round}=Math
const black=0x181a1b,steel=0x252f30,zinc=0x656e6a,al=0xb3b6b3,teal=0x384849,
  chrome=0xa7beb8,moss=0x4c755e,blackgreen=0x1d3e35,warm=0xf9df9e,
  buff=0xccbaa0,oak=0x946454,brick=0xd6ad9a,red=0x803c2e,ivory=0xedebdf,
  text='#fffdf6',clear='#00000000'
const p=(x,y,z)=>{const [e,s]=es(x,z);return[e,y,s]}
const face=(b,x,z,u,v)=>elevation(b,es(x,z),es(u,v))
const box=(b,x,y,z,w,h,d,c,mat,scale,under)=>b.box(...p(x,y,z),w,h,d,c,-bearing,mat,scale,under)
const rod=(b,x,y,z,u,h,v,r,c,n=5)=>b.link(p(x,y,z),p(u,h,v),r,c,n)
const panePoint=(x,y,z,t=0)=>{
  const [u,h,v]=leanHall(x,y,z)
  return p(u,h+t,v)
}
const lean=(b,x,y,z,u,h,v,r,c,n=5)=>b.link(panePoint(x,y,z),panePoint(u,h,v),r,c,n)

function vestibule(b,x,z,side,near,end=false){
  const n=end?[-1,0]:[0,side]
  const pt=(u,v)=>[x+n[1]*u+n[0]*v,z-n[0]*u+n[1]*v]
  const f=face(b,...pt(-4.46,0),...pt(4.46,0))
  const u=4.46
  const signY=end?3.421:4.075
  f.box(u,signY+.286,8.52,.782,.249,steel,.131)
  f.sign(u,signY,7.819,.562,'CENTRALSTATION',clear,'#fafbf9',.277,'bold',42)
  for(const s of [-1,1]){
    const a=pt(4.097*s,.314)
    b.post(...p(a[0],.088,a[1]),signY+.186,.112,steel,7)
    if(!near)continue
    f.box(u+3.696*s,2.369,.45,.886,.119,black,.224)
    f.panel(u+3.696*s-.176,2.237,.352,.049,ivory,.299)
    f.panel(u+3.696*s-.141,2.461,.283,.094,warm,.299)
    f.box(u+3.695*s,3.231,.266,.073,.384,chrome,.163)
    f.box(u+3.695*s,3.166,.149,.052,.151,0xfffdcc,.287)
  }
  const sets=end?[-2.2,2.2]:[0]
  for(const k of sets){
    const w=end?2:2.6
    for(const s of [-1,1])f.box(u+k+s*(w/2+.065),1.537,.12,3.093,.138,steel,.079)
    f.lip(u+k,2.918,w+.31,.164,.219,steel,.078,true)
  }
}

function barrows(b,near){
  // Greenish glazing in the four inclined toes. The beams follow each
  // individual footprint rather than a common rectangular substitution.
  for(const [ring] of coverage.roofs){
    if(!ring.every(([x])=>x<=-66))continue
    const [[a,outA],[,z],[r],[,outB]]=ring
    const d=Math.sign(outA-z)
    const v=f=>a+(r-a)*f,w=f=>outA+(outB-outA)*f
    for(const u of [0,.5,1]){
      lean(b,v(u),4.862,z,v(u),.898,w(u),.107,steel)
      lean(b,v(u),.617,w(u),v(u),.902,w(u),.061,black)
    }
    for(const u of [0,1]){
      const x=v(u),D=w(u)
      lean(b,x,.494,D,x,4.421,z,.067,al,5)
      lean(b,x,.566,D,x,.566,z,.055,steel,4)
      lean(b,x,.465,z,x,4.867,z,.096,steel)
      if(!near)continue
      for(let j=1;j<=4;j++){
        const s=j/5,tv=D+(z-D)*s,high=.892+3.944*s
        lean(b,x,.38,tv,x,high,tv,.043,black,4)
        lean(b,x+.088,.76,tv,x+.088,high-.15,tv,.032,chrome,4)
      }
    }
    for(const t of [.18,.47,.74]){
      lean(b,a,4.89-3.937*t,z+(outA-z)*t,r,4.89-3.937*t,z+(outB-z)*t,.045,steel,5)
    }
    const at=(u,off=0)=>p(v(u),.64,w(u)+d*off)
    b.link(at(0,.097),at(1,.097),.073,chrome,8)
    // Grounding plinth and handrail, clear of the actual circulation.
    for(let i=0;i<6;i++){
      const lo=i/6,hi=(i+1)/6
      const x=v(lo),u=v(hi),t=w(lo)+d*.069,k=w(hi)+d*.069
      b.wall(es(x,t),es(u,k),.022,.429,0x948e80,A.dressed,[0,0,.341,.174])
      b.link(at(lo,.106),p(x,.432,t),.055,steel,6)
    }
    // Diagonals and balustrades below the roof. The lower landing is
    // hidden in the stair opening, with no second playable floor.
    for(const u of [.086,.416,.577,.921]){
      const x=v(u),D=w(u)
      rod(b,x,.39,D-.28*d,x,2.197,z,.058,chrome)
      rod(b,x,.47,D-.29*d,x,2.34,z,.073,steel)
      for(let j=1;j<5;j++){
        const tv=D+(z-D)*j/5
        rod(b,x,.137,tv,x,.49+j*.36,tv,.043,chrome)
      }
      if(near){
        b.face(p(x,.132,D-.224*d),p(x,.132,z),p(x,2.166,z),p(x,.313,D-.224*d),0x526265,A.oxidized)
        b.link(p(x,.82,D+(.28*d)),p(x,.861,D-.116*d),.066,al,4)
      }
    }
    if(!near)continue
    for(const pair of [[.102,.404],[.597,.908]]){
      const U=(pair[0]+pair[1])*.5,mid=w(U)
      for(let j=0;j<18;j++){
        const y=.126+.844*j/18
        box(b,v(U),y,mid+(z-mid)*(.133+j*.047),1.807,.061,.298,
          j%5===1?0x918a6c:0x434945)
      }
    }
    for(const u of [.113,.5,.884]){
      lean(b,v(u),4.431,z,v(u),1.042,w(u)-.573*d,.031,0x88c0a9)
    }
  }
}
function departures(b,f,u,y,v,near){
  f.box(u,y,3.971,1.906,.192,steel,v)
  f.sign(u,y+.418,3.578,.343,'Avgångar   •   Departures','#142e45','#faf7e9',v+.102,'bold',23)
  if(near)for(let k=0;k<6;k++){
    const Y=y+.111-k*.151
    f.panel(u-1.785,Y,.442,.057,0xecc571,v+.111)
    f.panel(u-1.16,Y,.83+.126*((5+k)%5),.052,ivory,v+.111)
    f.panel(u+.695,Y,.453,.052,moss,v+.111)
    f.panel(u+1.549,Y,.156,.051,ivory,v+.111)
  }
}
function atrium(b,q,near){
  // Cast steel columns carry transverse open trusses and the roof lantern.
  // Leave the vision lanes through both doors open.
  box(b,-76.13,.021,-64,41.82,.103,17.96,0x7d847b,A.dressed,3.25)
  // The actual glass roof continues to x=20 above the cross-concourse.
  // Leave the central span beside the ticket machines open to Banhallen.
  for(const z of [-70.1,-57.9])box(b,-58.63,3.718,z,1.735,7.383,5.6,0x5d5547,A.bond,3.557)
  box(b,-58.63,6.11,-64,1.735,4.36,6.6,0x5d5547,A.bond,3.557,true)
  const through=face(b,-59.6,-68,-59.6,-60)
  through.sign(4,4.363,5.51,.864,'↑   Spår 5 – 10','#122e42',text,.038,'bold',32)
  for(let j=0;j<=5;j++){
    const x=-94.257+j*7.236,y=8.324-(j*.14)
    for(const d of [-1,1]){
      const z=-64+d*7.111
      b.post(...p(x,.042,z),y,.171,0x263336,8)
      rod(b,x,.119,z,x,1.462,z,.247,al,7)
      rod(b,x,y-.221,z,x,10.03,z,.128,steel)
      rod(b,x,6.042,z,x,8.396,z-d*2.7,.134,teal)
      if(near)for(const step of [2.523,4.046]){
        rod(b,x,y+.297,z-d*step,x,y+1.638,z-d*step,.045,zinc)
      }
    }
    for(const h of [y,y+1.611])rod(b,x,h,-72.379,x,h,-55.699,.146,teal,6)
    if(near){
      for(let i=0;i<10;i++){
        const z=-72.379+i*1.668
        rod(b,x,y+(i%2)*1.611,z,x,y+((i+1)%2)*1.611,z+1.668,.057,zinc,5)
      }
      for(const d of [-1,1]){
        const z=-64+4.177*d
        rod(b,x,y,z,x,5.897,z,.026,black)
        if(j<5)box(b,x+3.594,5.906,z,7.107,.097,.083,0xc3ebd7)
      }
    }
    lean(b,x,glassHallHeight(-55),-55,x,glassHallHeight(-73),-73,.172,steel)
  }
  for(const z of [-55,-73]){
    const out=Math.sign(z+64)
    const tall=glassHallHeight(z)
    const start=out>0?-95:-97,end=out>0?-57:-53
    for(const off of [0,.603,1.678]){
      lean(b,start,tall-off,z,end,tall-off,z,.082,steel)
    }
    for(let x=start;x<end;x+=4){
      lean(b,x,abs(x+82)<1.47?3:.017,z,x,tall,z,.077,0x243436,7)
      if(near){
        lean(b,x,3.823,z,x,7.515,z-.396*out,.031,chrome)
        lean(b,x,8.576,z-.24*out,x,10.732,z,.043,steel)
      }
    }
    vestibule(b,-82,z+out*.208,out,near)
    for(const x of [-89.815,-75.828]){
      const f=face(b,x-out*2,z-3.883*out,x+out*2,z-3.883*out)
      for(const u of [.294,3.693])f.line(u,3.873,0,u,7.74,0,.049,black,5)
      departures(b,f,2,3.738,.102,near)
    }
  }
  vestibule(b,-97.011,-64.51,0,near,true)
  const f=face(b,-63,-73,-63,-55)
  for(const s of [-1,1]){
    const u=9+s*5.782
    f.box(u,1.931,4.42,3.82,1.854,0x354748,-2.015)
    f.sign(u,2.646,3.901,.61,s>0?'1 – 4':'5 – 10','#122e42',text,-1.03,'bold',41)
    if(!near)continue
    for(const i of [-1,0,1]){
      f.box(u+i*1.161,1.21,.933,2.367,.741,0x2a3c39,-.898)
      f.panel(u+i*1.161-.399,1.116,.74,.651,0x4b8d95,-.517)
      f.panel(u+i*1.161-.353,1.799,.723,.214,warm,-.482)
    }
  }
  barrows(b,near)
}

export function additionalHall(claim,nav){
  for(const z of [-70.1,-57.9]){
    nav.block(...es(-58.63,z),1.735,5.6,-bearing,7.41)
    nav.block(...es(-61.1,z),2.96,4.43,-bearing,3.83)
  }
  for(let j=0;j<=5;j++)for(const d of [-1,1])
    nav.block(...es(-94.257+j*7.236,-64+d*7.111),.46,.46,-bearing,8)

  coreBricks(claim,face,p)
  const [x,z]=es(-75,-64)
  claim({name:'Glashallen',x,z,l:x-21,r:x+21,t:z-29,d:z+29},atrium,261,64)
}
