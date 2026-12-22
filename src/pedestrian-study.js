// Original procedural motion study for grounded, visual-only walking.
const TAU=Math.PI*2
export const strideMeters=1.19
export const stanceFraction=.55
export const upperLeg=.418
export const lowerLeg=.412
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
export const studyWeight=pace=>{const t=clamp(pace/.18,0,1);return t*t*(3-2*t)}
export const studyDrop=stride=>.101+.004*Math.cos(stride/(3.25*strideMeters)*TAU*2)
export function footTarget(travel,side=1,reverse=false){
  const cycle=((travel/strideMeters+(side<0?.5:0))%1+1)%1
  const half=strideMeters*stanceFraction/2
  if(cycle<stanceFraction){
    return {ahead:(reverse?-1:1)*(half-strideMeters*cycle),lift:0,
      pitch:0,stance:true}
  }
  const u=(cycle-stanceFraction)/(1-stanceFraction)
  const smooth=u*u*(3-2*u)
  // Matching backward derivatives at liftoff/touchdown avoids snap-back.
  const blend=strideMeters*(1-stanceFraction)*u*(1-u)*(1-2*u)
  return {ahead:(reverse?-1:1)*(-half+2*half*smooth-blend),
    lift:.108*Math.sin(Math.PI*u)**2,pitch:(reverse?-1:1)*.18*Math.sin(TAU*u)*Math.sin(Math.PI*u),stance:false}
}
export function solveLeg(ahead,down,pitch=0){
  const knee=Math.acos(clamp((ahead*ahead+down*down-upperLeg*upperLeg-lowerLeg*lowerLeg)/(2*upperLeg*lowerLeg),-1,1))
  const hip=Math.atan2(-ahead,down)-Math.atan2(lowerLeg*Math.sin(knee),upperLeg+lowerLeg*Math.cos(knee))
  return {hip,knee,ankle:pitch-hip-knee}
}
export const blend=(a,b,t)=>a+(b-a)*t
