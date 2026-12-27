let sheet,study
export function residentAtlas(url,portraits){sheet=url;study=portraits}

// Landmarks on the four-by-four sheet of original fictional adults.
// Each tuple stores eye centre, eye spacing, eye line, nose base and lips
// in the same 314-unit coordinate frame, independent of texture resolution.
const marks=[
 [158,140,85,162,225],[157,141,94,186,246],[155,153,86,170,247],[158,141,89,183,246],
 [156,132,91,181,245],[156,142,95,176,240],[157,139,89,180,244],[159,143,96,189,256],
 [162,142,87,180,249],[158,137,96,184,245],[156,155,87,179,248],[160,143,92,181,246],
 [159,146,94,190,251],[159,146,84,175,245],[159,153,95,175,248],[160,143,92,188,253]
]
const fade=(lo,hi,x)=>Math.min(1,Math.max(0,(hi-x)/(hi-lo)))
// The current shader moves the lid across each fictional portrait. Use the
// space formerly occupied by a second, unused blink tile to keep more of
// the game's original artwork. The atlas size and the guest slots stay fixed.
export const skinTone=[0xcf8e6e,0xb47c6a,0xbb8874,0x80584e,0xbc8a7a,0xb38170,
  0xb98d83,0xb17e6b,0xb78a7b,0x865f56,0xbe9084,0xb98c79,0xb38373,0xab7867,0x895f52,0xc7998d]
export const faceX=1.16,faceY=1.63,faceOrigin=260
const residentIds=[1,2,3,4,5,11,0,6,7,8,9,10,12,13,14,15]
function project(data,width,slot,pixels,u,v,cx,gap,eye,nose,lip){
  const tone=skinTone[residentIds[slot]]
  const swatch=[tone>>16,(tone>>8)&255,tone&255]
  const x0=slot%10*192,y0=(slot/10|0)*384
  const side=Math.min(153,144*gap/140)
  // Carry actual skin variation beyond the clipped portrait using the
  // adjacent cheek and forehead. Keep brows and facial hair out of the ear.
  for(let j=0;j<384;j++){
    const y=(faceOrigin-j)/faceY
    const sy=y>75?eye-(y-75)*2.65:y>43?eye+(75-y)*(nose-eye)/32:
      y>21?nose+(43-y)*(lip-nose)/22:lip+(21-y)*1.98
    // Reflect the outer few millimetres into the forehead. Clamping a
    // missing strip to row zero smears its pores up to the hairline.
    const fy=Math.max(2,Math.min(253,(sy<6?6+(6-sy)*.62:sy)*256/314)),iy=fy|0
    const top=fade(6,37,-sy),bottom=fade(296,325,sy)
    const extent=side-49*fade(13,73,sy)-13*fade(0,47,312-sy)
    for(let i=0;i<192;i++){
      const x=(i-96)/faceX,d=Math.abs(x*gap/62)
      const idx=((y0+j)*width+x0+i)*4
      const amount=fade(extent-38,extent,d)*top*bottom
      const fx=Math.max(2,Math.min(253,(cx+x*gap/62)*256/314)),ix=fx|0
      const src=((v+iy)*1024+u+ix)*4,dx=fx-ix,dy=fy-iy
      // A restrained high-frequency response keeps the original wrinkles,
      // pores and lashes through bilinear projection and mip filtering.
      const grain=(((i*73856093)^(j*19349663)^(i*j*137))&31)*.245-3.8
      const detail=amount*.166
      const beard=slot===6?fade(0,13,y-((Math.abs(x)-47)*1.61+5))*(1-fade(38,59,Math.abs(x))):0
      for(let k=0;k<3;k++){
        const p=src+k
        const a=pixels[p]+(pixels[p+4]-pixels[p])*dx
        const b=pixels[p+4096]+(pixels[p+4100]-pixels[p+4096])*dx
        const texel=a+(b-a)*dy
        const ring=(pixels[p-4]+pixels[p+4]+pixels[p-4096]+pixels[p+4096])*.25
        const edge=swatch[k]+grain-beard*(swatch[k]*.39+grain*3)
        data[idx+k]=Math.min(255,Math.max(0,Math.round(edge+(texel-edge)*amount+detail*(texel-ring))))
      }
      data[idx+3]=255
    }
  }
}

// Separate derived skin strip for the three guests and the playable character.
// Pass explicit destination slots so parallel image decodes never overwrite
// the player's face. Each expression still shares the one GPU texture.
const featured=[[165,140,104,202,253],[162,127,111,211,258],
 [157,134,98,204,255],[159,141,81,195,238]]
export function finishResidents(texture){
 if(!sheet||typeof Image==='undefined')return
 paint(texture,sheet,marks,1024,false)
 if(study)paint(texture,study,featured,256,true)
}
function paint(texture,url,landmarks,height,featuredStrip){
 const image=new Image()
 image.onload=()=>{
   const page=document.createElement('canvas')
   page.width=1024;page.height=height
   const c=page.getContext('2d',{willReadFrequently:true})
   c.drawImage(image,0,0,1024,height)
   const pixels=c.getImageData(0,0,1024,height).data
   const {data,width}=texture.image
   // Map the neutral photo to the existing sculpt. Blend into the painted
   // temples, hairline, ears and jaw. Preserve the rig's animated eyelids.
   for(const [tile,[cx,gap,eye,nose,lip]] of landmarks.entries()){
     const slot=featuredStrip?[16,17,18,6][tile]:tile
     if(!featuredStrip&&slot===6&&study)continue
     const u=tile%4*256,v=(tile>>2)*256
     if(slot<16){
       project(data,width,slot,pixels,u,v,cx,gap,eye,nose,lip)
       continue
     }
     for(let j=25;j<177;j++){
       const y=(159.75-j)/.9375
       const sy=y>75?eye-(y-75)*2.65:y>43?eye+(75-y)*(nose-eye)/32:
         y>21?nose+(43-y)*(lip-nose)/22:lip+(21-y)*1.98
       if(sy<1||sy>=312)continue
       for(let i=33;i<159;i++){
         const x=(i-96)/.9375,sx=cx+x*gap/62
         const alpha=.98*fade(84,148,Math.abs(sx-cx))*fade(featuredStrip?119:106,155,Math.abs(sy-156))
         if(alpha<=0)continue
         const src=((v+Math.floor(sy*256/314))*1024+u+Math.floor(sx*256/314))*4
         const lid=fade(14,21,Math.abs(Math.abs(x)-31))*fade(6,11,Math.abs(y-75))
         for(let blink=0;blink<2;blink++){
           const idx=((Math.floor(slot/10)*384+blink*192+j)*width+slot%10*192+i)*4
           const weight=alpha*(1-blink*lid)
           for(let k=0;k<3;k++){
             data[idx+k]=Math.round(data[idx+k]*(1-weight)+pixels[src+k]*weight)
           }
         }
       }
     }
   }
   page.width=page.height=1
   texture.needsUpdate=true
 }
 image.src=url
}
