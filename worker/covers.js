import {bounded} from './scene.js'

// Keep the v25.0.0 upload wire format. An open owner tab can retry without
// losing the selected files. One atomic write publishes the two orientations.
const key='branding/loading-v1.bin'
const limit=960*1024
const bad=(message,status=400)=>Response.json({error:message},{status})
const fourCC=(b,i)=>String.fromCharCode(...b.subarray(i,i+4))
const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength)
function requireImage(ok,reason){
 if(!ok)throw new Error(reason)
}

// Browser encoders can emit VP8X + ICCP + VP8 rather than a bare VP8 chunk.
// Inspect the actual frame, including its padding, before trusting dimensions.
function validate(bytes,wide){
 const d=view(bytes)
 requireImage(bytes.length>=30&&bytes.length<=limit,'size')
 requireImage(fourCC(bytes,0)==='RIFF'&&fourCC(bytes,8)==='WEBP'&&d.getUint32(4,true)===bytes.length-8,'container')
 let frame,canvas
 const u24=p=>d.getUint16(p,true)+bytes[p+2]*65536
 for(let offset=12;offset<bytes.length;){
   requireImage(offset+8<=bytes.length,'truncated')
   const type=fourCC(bytes,offset),size=d.getUint32(offset+4,true),p=offset+8
   const end=p+size+(size&1)
   requireImage(end<=bytes.length,'chunk-size')
   if(type==='VP8X'){
     requireImage(offset===12&&size===10&&!(bytes[p]&2),'extended-header')
     canvas=[1+u24(p+4),1+u24(p+7)]
   }else if(type==='VP8 '){
     requireImage(!frame&&size>=10&&!(bytes[p]&1)&&u24(p+3)===0x2a019d,'lossy-frame')
     frame=[d.getUint16(p+6,true)&16383,d.getUint16(p+8,true)&16383]
   }else if(type==='VP8L'){
     requireImage(!frame&&size>=5&&bytes[p]===47,'lossless-frame')
     const bits=d.getUint32(p+1,true)
     requireImage(bits>>>29===0,'version')
     frame=[1+(bits&16383),1+((bits>>>14)&16383)]
   }else requireImage(canvas&&['ICCP','ALPH','EXIF','XMP '].includes(type),'unexpected-chunk')
   offset=end
 }
 requireImage(frame&&(!canvas||canvas.every((n,i)=>n===frame[i])),'dimensions')
 const [w,h]=frame
 requireImage(Math.max(w,h)<=2048&&Math.min(w,h)>=320,'resolution')
 requireImage((wide?w/h:h/w)>=1.2,'orientation')
 return w+'x'+h
}
function split(data){
 requireImage(data.length>=4,'incomplete-pair')
 const middle=4+view(data).getUint32(0)
 requireImage(middle>4&&middle<data.length,'incomplete-pair')
 return [data.subarray(4,middle),data.subarray(middle)]
}
function selected(pair,shape){
 return split(pair)[shape==='wide'?0:1]
}
export async function loading(request,env,admin,fallback){
 if(request.method==='POST'){
   if(!admin)return bad('Owner access required',403)
   if(request.headers.get('content-type')?.split(';')[0]!=='application/octet-stream')return bad('Expected two images.')
   let bytes,dims,stage='transfer'
   try{
     bytes=await bounded(request.body,2*limit+4)
     const [wide,tall]=split(bytes)
     stage='landscape'
     const landscape=validate(wide,true)
     stage='portrait'
     dims=[landscape,validate(tall,false)]
   }catch(e){
     const code=stage==='transfer'?'incomplete-pair':e.message
     console.warn('Loading artwork rejected',stage,code,bytes?.length||0)
     return bad('Could not read the '+stage+' ('+code+'). Both images must upload together.')
   }
   try{
     await env.BUCKET.put(key,bytes.slice())
     const saved=await env.BUCKET.get(key)
     const actual=saved&&await readPair(saved)
     if(!actual||actual.length!==bytes.length||!actual.every((v,i)=>v===bytes[i]))throw Error()
   }catch{
     console.error('Loading artwork storage verification failed')
     return bad('Could not confirm the saved pair. Retry publishing.',503)
   }
   console.info('Loading artwork stored',dims.join(' + '),bytes.length)
   return Response.json({ok:true,dims})
 }
 const shape=new URL(request.url).searchParams.get('shape')
 if(!['wide','tall'].includes(shape))return bad('Missing orientation')
 const headers={'Cache-Control':'public, no-cache','X-Content-Type-Options':'nosniff'}
 let pair
 try{pair=await env.BUCKET.get(key)}catch{
   console.error('Loading artwork storage unavailable')
   return bad('Artwork unavailable',503)
 }
 if(!pair){
   const initial=fallback?.(shape)
   if(initial)return new Response(initial,{headers:{...headers,'Content-Type':'image/webp'}})
   console.info('Loading artwork absent',shape)
   return new Response(Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'),c=>c.charCodeAt(0)),{headers:{...headers,'Cache-Control':'no-store','Content-Type':'image/gif'}})
 }
 const tag=pair.httpEtag
 if(tag)headers.ETag=tag
 if(tag&&request.headers.get('if-none-match')===tag){
   await pair.body?.cancel?.()
   return new Response(null,{status:304,headers})
 }
 const data=selected(await readPair(pair),shape)
 console.info('Loading artwork served',shape,data.length)
 return new Response(data,{headers:{...headers,'Content-Type':'image/webp'}})
}
async function readPair(pair){
 return pair.body instanceof Uint8Array?pair.body:new Uint8Array(await new Response(pair.body).arrayBuffer())
}
