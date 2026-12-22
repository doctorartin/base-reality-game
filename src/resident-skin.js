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
