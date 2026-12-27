// SPDX-License-Identifier: MIT
// A near-only finish on the game's Lambert materials. The same pass runs on
// the rigid palette, selected meshes and the avatar's head-follow variant.
// The existing 1920 × 896 atlas holds the face tiles above a row of textiles.
import {Vector2,Vector4,Quaternion} from 'three'
import {faceX,faceY,faceOrigin} from '../resident-skin.js'
const atlas=`
 varying vec3 brSurface;
 uniform vec4 brExpression;  // glance x/y, smile, raised brow
 uniform float brLid,brAge;
 vec2 facePlace(vec2 px) {
   if(px.y<384.||px.x<1152.)
     return (mod(px,vec2(192.,384.))-vec2(96.,${faceOrigin}.))/vec2(${faceX},-${faceY});
   return (mod(px,192.)-vec2(96.,159.75))*vec2(1.,-1.)/.9375;
 }
 float bell(float v){return exp(-v*v);}
`
const relief=`
 #include <begin_vertex>
 brSurface=position;
 vec2 px=uv*vec2(1920.,896.);
 if(px.y<768.) {
   vec2 f=facePlace(px);
   float x=abs(f.x);
   float jaw=bell((f.y-22.)/13.)*bell((x-20.)/13.);
   float brow=bell((f.y-94.)/8.5)*bell((x-28.)/22.);
   float cheek=bell((f.y-55.)/13.)*bell((x-39.)/15.);
   float lower=bell((f.y-15.)/9.)*bell(x/13.);
   float squint=bell((f.y-72.)/4.5)*bell((x-31.)/13.);
   float mood=brExpression.z;
   transformed.y+=mood*(.0076*jaw+.0031*cheek+.0021*squint)
      +.0059*brExpression.w*brow-.0028*max(0.,brExpression.w)*lower;
   transformed.x+=.0039*mood*jaw*sign(f.x);
   transformed.z+=mood*(.003*cheek-.003*jaw)+.0018*brow;
 }
`
const sample=`
 vec2 texPixel=vMapUv*vec2(1920.,896.);
 bool facial=texPixel.y<768.;
 bool bare=texPixel.x<22.&&texPixel.y<780.;
 bool hair=texPixel.x>=255.&&texPixel.x<768.&&!facial;
 vec2 mark=facePlace(texPixel);
 float irisSheen=0.;
 if(facial){
   vec2 eye=vec2(abs(mark.x)-31.,mark.y-75.);
   vec2 nearEye=eye/vec2(16.2,6.6);
   float mask=1.-smoothstep(.58,1.3,dot(nearEye,nearEye));
   vec2 motion=vec2(-3.15*brExpression.x,1.55*brExpression.y);
   vec2 density=texPixel.y<384.||texPixel.x<1152.?vec2(${faceX},${faceY})/.9375:vec2(1.);
   vec2 positionOnPage=vMapUv+motion*density*mask/vec2(1920.,896.);
   vec3 tint=texture2D(map,positionOnPage).rgb;
   if(brLid>.001&&abs(eye.x)<21.&&abs(eye.y)<12.) {
     // Upper lid crosses the iris first. Draw the same person's lid skin
     // down from above the lash line, so a blink doesn't replace their face.
     float span=sqrt(max(0.,1.-eye.x*eye.x/254.));
     float upper=span*5.7+.17*eye.x;
     float edge=upper-(upper+4.9*span+1.4)*brLid;
     float cover=smoothstep(edge-1.,edge+.6,eye.y)*(1.-smoothstep(upper+.4,upper+4.7,eye.y))
      *(1.-smoothstep(13.,17.5,abs(eye.x)))*smoothstep(0.,.17,brLid);
     vec3 lid=texture2D(map,vMapUv+vec2(0.,(eye.y-8.3-.16*eye.y)*density.y/956.)).rgb;
     tint=mix(tint,lid*(.79+.12*span),cover);
     tint*=1.-.68*brLid*bell((eye.y-edge)/.78)*span;
   }
   vec2 glint=vec2(mark.x-sign(mark.x)*31.,eye.y)+motion*vec2(1.,-1.)-vec2(-1.6,1.8);
   irisSheen=bell(glint.x/.99)*bell(glint.y/.82)*(1.-brLid);
   float lip=abs(mark.y-20.-.003*mark.x*mark.x);
   float pupil=bell(glint.x/4.7)*bell((eye.y-.26)/4.3);
   tint*=1.-.23*pupil*(1.-brLid);
   vec3 grain=fract(floor(texPixel.xyx*1.41)*vec3(.103,.087,.097));
   grain+=dot(grain,grain.yxz+17.213);
   float pore=fract((grain.x+grain.y)*grain.z);
   tint*=1.+.077*(pore-.5)*(1.-smoothstep(.85,1.8,length(vViewPosition)));
   tint*=1.-.31*bell(lip/1.26)*bell(mark.x/22.)*max(0.,brExpression.z);
   diffuseColor.rgb*=tint;
 } else {
   #include <map_fragment>
 }
`
const wrap=`
 // Everything still receives the current street lights and shadow map.
 // A broad skin lobe and a small grazing textile response keep the
 // shaded cheek, hair edge and cloth folds distinct at player distance.
 vec3 eyeDir=normalize(vViewPosition);
 float grazing=1.-max(0.,dot(normal,eyeDir));
 float rim=grazing*grazing;
 vec3 wn=inverseTransformDirection(normal,viewMatrix);
 float skyView=clamp(.53+.47*wn.y,.13,1.);
 vec3 skyColour=vec3(.69,.81,1.);
 float rangeFade=1.-smoothstep(1.7,8.,length(vViewPosition));
 if(facial||bare){
   float side=max(0.,1.-abs(wn.y));
   float lobe=0.;
   #if NUM_DIR_LIGHTS > 0
    lobe=pow(max(0.,dot(normal,normalize(directionalLights[0].direction+eyeDir))),26.);
   #endif
   float level=smoothstep(.04,.32,diffuseColor.r);
   outgoingLight+=level*(.008+.026*lobe+.023*rim)*skyView*vec3(1.,.839,.77);
   outgoingLight*=vec3(1.056,.997,.974)*(.88+.21*skyView);
   outgoingLight+=.008*level*side*vec3(1.,.35,.17)+.48*irisSheen*rangeFade;
   if(facial){
     // Contact shadows at the nostrils, eye sockets and lip crease.
     vec2 q=vec2(abs(mark.x),mark.y);
     float occlusion=.34*bell((q.x-8.)/3.6)*bell((q.y-44.)/2.1)
       +.27*bell((q.x-31.)/15.)*bell((q.y-81.)/4.8)
       +.16*bell(q.x/15.)*bell((q.y-11.)/3.3);
     if(brAge>.25){
       float crease=bell((q.x-43.)/12.)*bell((q.y-68.+.15*(q.x-43.))/3.1)
          +.76*bell((q.x-22.+.61*(q.y-30.))/2.7)*bell((q.y-30.)/14.);
       float forehead=bell((q.y-109.)/10.)*bell(q.x/37.)*cos((q.y+.002*q.x*q.x)*1.13);
       occlusion+=brAge*(.27*crease+.086*forehead);
     }
     outgoingLight*=1.-occlusion;
   }
 }else if(hair){
   float sheen=.004+.034*rim+.01*max(0.,wn.y);
   float root=sin(2570.*(brSurface.x+.32*brSurface.z)+4.*sin(119.*brSurface.y));
   outgoingLight*=.95+.13*root*rangeFade;
   // Short locks have a broad low-contrast sheen. Avoid a hard white
   // rim around each curl when viewed against the sky.
   if(texPixel.x>=512.)sheen=.0019+.006*rim+.003*max(0.,wn.y);
   outgoingLight+=sheen*skyColour*skyView;
 }else{
   vec3 thread=brSurface*vec3(1380.,1640.,1290.);
   float scale=1.-smoothstep(1.25,4.7,max(fwidth(thread.y),fwidth(thread.x)));
   float fibre=sin(thread.y+thread.x*.46+thread.z*.42)*cos(thread.x+thread.z);
   outgoingLight*=.95+.13*scale*fibre;
   outgoingLight+=skyColour*(.0018+.034*rim*rim)*skyView;
 }
 #include <opaque_fragment>
`
export function expression(){
 return {face:new Vector4(),lid:{value:0},age:{value:0}}
}
export function finishSurface(material,expressionState=expression()){
 const predecessor=material.onBeforeCompile
 const key=material.customProgramCacheKey()
 material.brFinish=expressionState
 material.customProgramCacheKey=()=>key+'-cloth7'
 material.onBeforeCompile=function(shader,renderer){
   predecessor.call(this,shader,renderer)
   shader.uniforms.brExpression={value:expressionState.face}
   shader.uniforms.brLid=expressionState.lid
   shader.uniforms.brAge=expressionState.age
   shader.vertexShader=atlas+shader.vertexShader.replace('#include <begin_vertex>',relief)
   shader.fragmentShader=atlas+shader.fragmentShader
     .replace('#include <map_fragment>',sample).replace('#include <opaque_fragment>',wrap)
 }
 return material
}
export function followSurface(target,original,palette=false){
 if(original.brFinish)finishSurface(target,original.brFinish)
 if(original.cutSample)applyCut(target,original.cutSample,palette)
 return target
}

// A long coat follows the thigh moving beneath it. Evaluate once per
// visible coat, with the same weights on a selected and a batched actor.
const hip=new Quaternion()
export function cutFor(material,limbs,trunk){
 const delta=new Vector2()
 const lift=l=>{
   hip.copy(trunk.quaternion).invert().multiply(l.hip.quaternion)
   return -2*(hip.y*hip.z+hip.x*hip.w)
 }
 const coat=followSurface(material.clone(),material)
 coat.undercoat=material
 return applyCut(coat,()=>delta.set(lift(limbs[0]),lift(limbs[1])),false)
}
function applyCut(material,sample,palette){
 const predecessor=material.onBeforeCompile
 const key=material.customProgramCacheKey()
 material.cutSample=sample
 material.customProgramCacheKey=()=>key+(palette?'-batchHem':'-oneHem')
 material.onBeforeCompile=function(shader,renderer){
   predecessor.call(this,shader,renderer)
   shader.uniforms.brHem={get value(){return sample()}}
   shader.vertexShader='uniform vec2 brHem;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     if(${palette?'crowdJoint<.5 && ':''}position.y<.073){
       float swing=mix(brHem.x,brHem.y,smoothstep(-.062,.062,position.x));
       float t=1.-smoothstep(-.168,.071,position.y);
       float push=smoothstep(.008,.066,position.z*sign(swing));
       transformed.z+=swing*t*(.014+.187*push);
       transformed.y+=abs(swing)*t*(.018+.099*abs(swing));
     }
   `)
 }
 return material
}
