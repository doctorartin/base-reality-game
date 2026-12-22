// The municipal offices on August Palms plats, distinct from Rådhuset
// on Stortorget. Retain the mapped covered footway through the south wing.
import {A} from './materials.js'
import {mansion,front,pane} from './heritage.js'
import {arcadeFace} from './arcades.js'
import {fixture} from './streetcraft.js'

const {min,max,round}=Math
const marble=0xe6e1d8,granite=0x9d9790,slate=0x535653,column=0xcfcac0,
  glazing=0x9c9b8e,bronze=0x464039,light=0xfbe5b7,iron=0x272b2c,brass=0xc99343
const centre=10.819,porch=13.765

function foyer(f,near){
  const u=centre,l=u-porch/2,elevation=.596
  const w=porch-.634
  f.panel(l,.012,porch,4.809,iron,.108)
  // Top platform and four broad granite steps. Keep the top course
  // inside the southwest diagonal of pedestrian way 288573823.
  for(let j=0;j<4;j++){
    const d=2.174-j*.321,h=elevation*(j+1)/4
    f.box(u,h/2,porch,h,d,granite,d/2,A.dressed,3.628)
    if(near)f.panel(l,h-.034,porch,.033,marble,d+.003)
  }
  for(const s of [-1,1]){
    for(const offset of [2.774,porch/2-.157]){
      const x=u+offset*s
      if(near){
        f.line(x,.999,2.284,x,1.486,1.212,.03,slate)
        f.line(x,1.486,1.212,x,1.486,.408,.03,slate)
        for(let j=0;j<4;j++)
          f.line(x,elevation*(j+1)/4,2.01-.321*j,x,1.113+.144*j,2.01-.321*j,.023,slate)
      }
    }
    for(const offset of [4.363,porch/2-.426]){
      const x=u+offset*s
      f.box(x,2.169,.595,3.852,.586,column,1.667,A.marble,3.14)
      if(near){
        f.box(x,.57,.621,.794,.641,granite,1.657,A.dressed)
        f.box(x,3.899,.648,.173,.628,bronze,1.657)
      }
    }
  }
  for(let j=0;j<10;j++){
    const dx=w/10,x=u+(j-4.5)*dx,y=elevation
    f.panel(x-dx/2+.033,y,dx-.056,3.24,0xf5c987,.126,41,[.147*j,0,.147*(j+1),1])
    if(!near)continue
    for(const side of [-.5,.5])f.box(x+dx*side,2.186,.062,3.182,.13,bronze,.203)
    f.panel(x-dx/2,y+.268,dx,.093,bronze,.256)
    f.panel(x-dx/2,y+2.351,dx,.083,bronze,.251)
    f.panel(x-dx/2+.035,y+.303,dx-.069,2.875,glazing,.236,'glass',[j*.196,0,(j+1)*.196,.25])
    const door=j===4||j===5
    if(door){
      const lock=x+(j===4?1:-1)*.492
      f.box(lock,1.729,.052,.704,.051,brass,.341)
      for(const Y of [1.451,1.982])f.box(lock,Y,.047,.047,.139,brass,.297)
      f.panel(x-dx/2,y,dx,.211,bronze,.285)
    }
    for(let i=0;i<5;i++)f.panel(x-dx*.421+dx*.189*i,y+1.418,.043,.05,marble,.273)
  }
  f.box(u,4.229,porch+.187,.723,2.821,bronze,1.416,-1,3,true)
  f.box(u,4.642,porch+.235,.146,2.873,marble,1.432,A.marble,3.496)
  f.lip(u,3.866,porch+.162,.088,.161,brass,2.681,true)
  f.sign(u,3.911,6.044,.63,'STADSHUSET','#383733','#faf5e5',2.858,'bold',53)
  if(near){
    for(let j=-5;j<=5;j++)f.box(u+j*1.168,3.856,.318,.053,.324,light,1.166,-1,3,true)
    f.box(u+3.475,1.973,.389,.892,.117,slate,.283)
    f.panel(u+3.351,1.86,.256,.324,0xbbe3d7,.349)
    f.sign(u+3.475,2.146,.318,.243,'1','#343736','#fffcf0',.35,'bold',24)
  }
}
function wing(b,q,i,near){
  const f=front(b,q,i),w=f.w,h=q.h,base=4.861
  if(w<1.131)return
  const cut=q.pass?.cuts[i]
  if(cut)arcadeFace(b,q,i,near,marble)
  const n=max(1,round((w-.831)/2.866)),bay=(w-.503)/n
  const dy=(h-base-.774)/5
  const detail=near&&(i<11||i>21)
  const S=i===1||i===0||i===4
  if(!cut){
    f.panel(0,.01,w,.894,granite,.018,A.dressed,[0,0,w/3.89,.26])
    f.lip(w*.5,.92,w,.117,.146,column)
    f.lip(w*.5,4.464,w,.216,.15,column)
  }
  for(let j=0;j<n;j++){
    const x=.252+bay*(j+.5),bw=min(2.31,bay*.781)
    if(!cut&&(i!==1||x<centre-porch/2-.821||x>centre+porch/2+.821)){
      f.panel(x-bw/2,.987,bw,2.871,glazing,.056,A.curtain,pane(j,1,4,4))
      if(detail){
        f.box(x,2.405,.098,2.837,.103,bronze,.126)
        f.panel(x-bw/2,2.956,bw,.101,slate,.128)
        f.lip(x,1.006,bw+.152,.119,.176,slate,.011,true)
      }
    }
    if(!near){
      f.panel(x-bw/2,base+.14,bw,h-base-.916,0x939c9e,.056,A.curtain,[.011,0,.271,1.247])
    }else{
      for(let k=0;k<5;k++){
        const Y=base+k*dy,bottom=Y+.198,win=dy-.891
        f.panel(x-bw/2,bottom,bw,win,bronze,.034)
        f.panel(x-bw/2+.121,bottom+.079,bw-.241,win-.145,0xb4b8b2,.048,A.curtain,pane(j,k,4,4))
        if(detail){
          f.panel(x-bw/2,bottom+win*.732,bw,.104,bronze,.101)
          f.lip(x,bottom-.035,bw+.053,.11,.217,slate,.062,true)
          if(S)f.box(x+bw*.146,bottom+win*.5,.088,win,.196,bronze,.061)
          else f.panel(x+bw*.165,bottom,.086,win,iron,.064)
        }
      }
    }
    if(detail){
      // Narrow vertical fins cast shadows into each bank of windows.
      for(const s of [-.5,.5]){
        f.box(x+s*bw,base+dy*2.5,.118,5*dy,.418,slate,.122)
        f.panel(x+s*bw-.05,base,.1,5*dy,0x93938d,.336)
      }
    }
  }
  if(i===1)foyer(f,near)
  f.lip(w/2,h-.223,w,.31,.294,granite,.006,near)
  f.lip(w/2,h-.026,w,.081,.345,bronze)
}
export function stadshuset(b,q,near){
  mansion(b,q,near,q.h,marble,A.marble,0,q.ring.map((_,i)=>i),granite,3.512)
  q.ring.forEach((p,i)=>wing(b,q,i,near))
  b.box(614.427,q.h+1.348,1220.438,8.36,2.696,23.64,slate,-.131,A.cast)
  b.box(526.968,q.h+1.269,1251.915,8.53,2.538,17.4,bronze,.158,A.cast)
}
export function palmlot(data,nav,add,q){
  const f=front(null,q,1)
  fixture(data,nav,q,...f.pt(centre,1.087),f.angle,porch,2.174,.596)
  for(const s of [-1,1])for(const offset of [4.363,porch/2-.426])
    fixture(data,nav,q,...f.pt(centre+s*offset,1.667),f.angle,.595,.586,4.111)
  // OSM 233957734. Add racks on both sides of the existing centre group.
  for(const [x,z] of [[522.013,1174.353],[529.151,1178.934],[524.132,1182.309]])
    add('bicycle_parking',x,z,.697,1.69,1.64,1.04)
}
