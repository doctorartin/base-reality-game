// One profile drives the existing city meshes, the streamed slabs and
// the game footprint. Dimensions are local to the virtual scene.
const {cos,sin,PI}=Math
export const center=[-1424,-489],high=190
export const plan=[[-13.4,6.2],[-11.4,-2.7],[-7.5,-10.1],[13.8,-20],[12.7,3.3],[8.1,10.1],[0.2,15.4],[-7.1,11.8]]
export function pos(p,y,k=1){
  const a=-PI*.5*y/high,x=p[0]*k,z=p[1]*k
  return [center[0]+cos(a)*x+sin(a)*z,y,center[1]-sin(a)*x+cos(a)*z]
}
// Use the very same rotating profile as the rendered game tower.
export function towerSection(y){
  const k=(y+.001)%(high/9)<2.78?(y<1?.935:.88):1
  const ring=plan.map(p=>{
    const [x,,z]=pos(p,y,k)
    return [x,z]
  })
  // At grade the entrance plane spans a bend in the rotating skin.
  if(y===0)ring.splice(7,1,[-1426.887,-474.937],[-1434.513,-480.063])
  return ring
}
export function towerLanding(){
  return Array.from({length:18},(_,i)=>[center[0]+6.75*cos(i*PI/9),center[1]+6.75*sin(i*PI/9)])
}
