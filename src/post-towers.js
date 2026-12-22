// Fixed architectural detail within the two end wings. All measurements are
// artistic estimates in the local frame of the supplied OpenStreetMap ring.
import {localEntrance} from './entrances.js'
export function postalTowers(scene,face,ring,h,metal){
  const gold=0xe0b874,sand=0xc38a61,reveal=0x451f1d,copper=0x804d39
  for(const edge of [2,4]){
    const [x,z]=ring[edge],[u,v]=ring[edge+1],w=Math.hypot(u-x,v-z)
    const a=(u-x)/w,b=(v-z)/w
    const center=edge===2?9.5:w-9.5
    const point=(s,y,d)=>[x+a*(center+s)-b*d,y,z+b*(center+s)+a*d]
    const panel=(l,r,lo,hi,d,col)=>face('trim',[point(l,lo,d),point(r,lo,d),point(r,hi,d),point(l,hi,d)],col)
    function tier(y,t,r,col,kind='trim'){
      const corners=[[-r,-4-r],[r,-4-r],[r,-4+r],[-r,-4+r]]
      for(let j=0;j<4;j++){
        const [i,k]=corners[j],[p,q]=corners[(j+1)%4]
        face(kind,[point(i,y,k),point(p,y,q),point(p,t,q),point(i,t,k)],col,[[0,0],[r*.67,0],[r*.67,(t-y)/3],[0,(t-y)/3]])
      }
      face('trim',corners.map(([i,k])=>point(i,t,k)),metal)
    }
    const crown=h+8.1
    tier(h-.6,crown,4,0xe5b7a5,'brick')
    for(const [dy,r,col] of [[4.2,4.14,copper],[5,4.25,sand],[7.5,4.18,reveal],[8,4.35,copper]])
      tier(h+dy,h+dy+.28,r,col)
    for(const j of [-3,-1,1,3]){
      panel(j-.68,j+.68,h+5.43,h+7.48,.06,reveal)
      panel(j-.5,j+.5,h+5.5,h+7.33,.08,0x29302f)
      panel(j-.04,j+.04,h+5.5,h+7.34,.10,sand)
    }
    const dial=(t,r,d)=>point(Math.sin(t)*r,h+2.35+Math.cos(t)*r,d)
    for(let i=0;i<32;i++){
      const t=i*Math.PI/16,n=t+Math.PI/16
      face('trim',[dial(t,1.52,.04),dial(n,1.52,.04),dial(n,1.28,.05),dial(t,1.28,.05)],sand)
      face('trim',[dial(t,1.28,.05),dial(n,1.28,.05),dial(n,1.11,.07),dial(t,1.11,.07)],reveal)
      face('trim',[dial(t,1.11,.07),dial(n,1.11,.07),dial(t,0,.07)],0xffedc4)
    }
    for(let i=0;i<12;i++){
      const t=i*Math.PI/6
      face('trim',[dial(t-.05,.85,.08),dial(t+.05,.85,.08),dial(t+.05,1.07,.08),dial(t-.05,1.07,.08)],0x241e1b)
    }
    for(const [t,length] of [[5.24,.67],[1.04,.98]])
      face('trim',[dial(t-.16,.19,.09),dial(t,length,.09),dial(t+.16,.19,.09),dial(t+Math.PI,.17,.09)],0x161b1f)
    const profile=[[0,3.8],[.4,4.04],[.7,3.78],[1.9,3.57],[3.3,2.88],[4.3,1.8],[4.7,.58],[5.3,.52],[6.45,.02]]
    function sphere(t,[y,r],lift=0){return point(Math.sin(t)*(r+lift),crown+y,-4+Math.cos(t)*(r+lift))}
    for(let j=0;j<20;j++){
      const t=j*Math.PI/10,n=t+Math.PI/10
      for(let k=1;k<profile.length;k++){
        const lo=profile[k-1],hi=profile[k]
        face('trim',[sphere(t,lo),sphere(n,lo),sphere(n,hi),sphere(t,hi)],k===1||k>6?gold:k===2?reveal:j%2?metal:0x493733)
        if(k>2&&k<7&&j%2===0)for(const dir of [-1,1]){
          const A=t+dir*(k-3)*Math.PI/40,B=t+dir*(k-2)*Math.PI/40
          face('trim',[sphere(A-.022,lo,.1),sphere(A+.022,lo,.1),sphere(B+.022,hi,.1),sphere(B-.022,hi,.1)],gold)
        }
      }
    }
    if(edge===2){
      panel(-1.83,1.83,0,4.49,.145,sand)
      panel(-1.36,1.36,0,3.94,.16,reveal)
      panel(-1.2,1.2,.06,3.8,.18,0x273b41)
      panel(-.055,.055,.06,3.8,.195,gold)
      panel(-1.26,1.26,2.95,3.04,.2,sand)
      const [px,,pz]=point(0,0,.22)
      localEntrance(scene,'Posthuset · Klocktorn',px,pz,-b,a,2.4,3.8,.38)
    }
  }
}
