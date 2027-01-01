import {countLanding} from './insights.js'
import {deliverySweep} from './delivery.js'
import {replaySweep} from './replays.js'
import {testRequest} from '../src/test-traffic.js'
import {installApproved} from './creator.js'
import {version} from '../package.json'
import {api,ownerAccess,unchanged} from './api.js'
import {assets,areas,atlas,stockData,owner,source,covers} from './generated.js'
function binary(s){
 const raw=atob(s),arr=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)arr[i]=raw.charCodeAt(i)
 return arr
}
function stock(){return new Response(binary(stockData),{headers:{'Content-Type':'application/zip','Content-Disposition':'attachment; filename="Neptunigatan.zip"'}})}
// The large original map and model entries already exist in the game bundle.
// Stream them in bounded chunks. No second copy of the binary assets at boot.
function download(request){
 const etag='"'+source.hash+'"'
 const cache={etag,'Cache-Control':'public, no-cache'}
 if(unchanged(request,etag))return new Response(null,{status:304,headers:cache})
 let index=0,offset=0
 const body=request.method==='HEAD'?null:new ReadableStream({
   pull(controller){
     const piece=source.parts[index]
     const literal=typeof piece==='string'
     const data=literal?piece:piece[2]?atlas[piece[2]]:assets['/game.js'][1]
     const start=literal?0:piece[0],length=literal?piece.length:piece[1]
     const end=Math.min(length,offset+65536)
     controller.enqueue(binary(data.slice(start+offset,start+end)))
     offset=end
     if(offset===length){index++;offset=0}
     if(index===source.parts.length)controller.close()
   }
 })
 return new Response(body,{headers:{...cache,'Content-Type':'application/zip','Content-Disposition':'attachment; filename="malmo-junction-source.zip"','X-Content-Type-Options':'nosniff'}})
}
// Public kit material only. No path resolution, authentication, user data,
// API mutation or HTML interpretation. Hashes cover the unmodified bytes.
function releaseBytes(request,path){
 const m=/^\/api\/creator\/bytes\/([a-f0-9]{64})\/(index\.html|game\.js|style\.css|registry)\/(0|[1-9]\d?)$/.exec(path)
 const part=m&&atlas.kit.parts[m[2]]?.[Number(m[3])]
 if(request.method!=='GET'||!part||m[1]!==part[3])return new Response(null,{status:404})
 const [start,end]=part
 const data=m[2]==='registry'?binary(atlas.registry).subarray(start,end)
   :new TextEncoder().encode(assets['/'+m[2]][1].slice(start,end))
 return new Response(data,{headers:{'Content-Type':'application/octet-stream',
   'X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=86400, immutable, no-transform'}})
}
export default {
 async fetch(request,env,ctx){
   const path=new URL(request.url).pathname
   if(path==='/session-active'&&request.method==='GET'){
     return new Response(version,{headers:{'Content-Type':'text/plain','Cache-Control':'no-store'}})
   }
   if(path.startsWith('/api/creator/bytes/'))return releaseBytes(request,path)
   if(path.startsWith('/api/')){
     try{return await api(request,env,{owner,areas,atlas,stock,cover:key=>covers[key]?binary(covers[key]):null})}
     catch(e){if(!/^\/api\/creator\/(delivery|receive)/.test(path))console.error('API error',path,String(e).slice(0,170));return Response.json({error:'Service unavailable. Try again.'},{status:503})}
   }
   if(path==='/regions/streets-1.gz')return new Response(binary(atlas.streetOffers),{headers:{'Content-Type':'application/gzip','Cache-Control':'public,max-age=3600'}})
   if(path==='/regions/geography-1.gz')return new Response(binary(atlas.geography),{headers:{'Content-Type':'application/gzip','Cache-Control':'public,max-age=3600'}})
   if(path==='/cities.gz')return new Response(binary(atlas.cityIndex),{headers:{'Content-Type':'application/gzip','Cache-Control':'public,max-age=3600'}})
   if(path==='/source.zip')return download(request)
   if(path==='/robots.txt'&&atlas.examples)return new Response('User-agent: *\nDisallow: /\n',{headers:{'Content-Type':'text/plain'}})
   if(path==='/robots.txt')return new Response('User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: '+new URL(request.url).origin+'/sitemap.xml\n')
   if(path==='/sitemap.xml')return new Response('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+new URL(request.url).origin+'/</loc></url></urlset>',{headers:{'Content-Type':'application/xml'}})
   const key=path==='/'?'/index.html':path==='/admin'||path==='/admin/'?'/admin.html':path
   if(key==='/index.html'&&atlas.approved&&request.method==='GET'){
     const target=new URL(request.url).searchParams.get('build')
     if(atlas.approved.items.some(item=>item.id===target)){
       const fallback=await installApproved(env.DB,atlas,areas,target)
       if(fallback)return new Response(null,{status:302,headers:{Location:fallback,'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}})
     }else if(ctx?.waitUntil)ctx.waitUntil(installApproved(env.DB,atlas,areas))
   }
   if(key==='/index.html'){
     // Physical cleanup also runs on ordinary traffic when no one opts in.
     // Visibility and owner reads have a strict TTL independent of cleanup.
     if(env.DB&&ctx?.waitUntil){
       ctx.waitUntil(replaySweep(env.DB,Date.now()).catch(()=>{}))
       ctx.waitUntil(deliverySweep(env.DB,Date.now()).catch(()=>{}))
     }
     // Decide before counting a tagged request or honoring an ETag. Never
     // cache an owner's exclusion flag in an ordinary visitor's response.
     const admin=await ownerAccess(request,owner)
     // This link is an invitation for the owner, never a grant or traffic
     // source. Authenticate before serving any game or counting a landing.
     if(new URL(request.url).searchParams.get('qa')==='builder-replay'&&!admin){
       const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex'}
       if(!request.headers.get('oai-authenticated-user-id'))
         return new Response(null,{status:302,headers:{...headers,Location:'/signin-with-chatgpt?return_to=%2F%3Fqa%3Dbuilder-replay'}})
       return new Response('Owner access required. Open this link in the browser signed in to the game owner account. No recording started.',
         {status:403,headers:{...headers,'Content-Type':'text/plain; charset=utf-8'}})
     }
     const test=testRequest(request,admin)
     if(test){
       const [type,body]=assets[key]
       const html=body.replace('<body','<body data-test-mode="'+test+'"')
       return new Response(request.method==='HEAD'?null:html,{headers:{'Content-Type':type+'; charset=utf-8',
         'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}})
     }
     if(ctx?.waitUntil)ctx.waitUntil(countLanding(request,env.DB).catch(()=>{}))
   }
   const restricted=key.startsWith('/admin')
   if(restricted&&!await ownerAccess(request,owner)){
     const redirect=key==='/admin.html'&&!request.headers.get('oai-authenticated-user-id')
     const back=new URL(request.url).searchParams.get('builder_test')==='1'?'%2Fadmin%3Fbuilder_test%3D1':'%2Fadmin'
     return redirect?new Response(null,{status:302,headers:{Location:'/signin-with-chatgpt?return_to='+back,'Cache-Control':'private, no-store'}}):
       new Response('Owner access required',{status:403,headers:{'Cache-Control':'private, no-store'}})
   }
   if(key==='/admin-stage'){
     const html=assets['/index.html'][1].replace(/<picture[\s\S]*?<\/picture>/g,'').replace('<body','<body data-replay-stage="1" data-test-mode="owner"')
     return new Response(request.method==='HEAD'?null:html,{headers:{
       'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer',
       'X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow',
       'Content-Security-Policy':"default-src 'none'; frame-ancestors 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src data: blob:; connect-src data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'"
     }})
   }
   if(!Object.hasOwn(assets,key))return new Response('Not found',{status:404})
   const [type,data,etag]=assets[key]
   const cache={...(restricted?{}:{etag}),...(atlas.examples?{'X-Robots-Tag':'noindex, nofollow'}:{})}
   if(!restricted&&unchanged(request,etag))return new Response(null,{status:304,headers:{etag,'Cache-Control':'no-cache'}})
   return new Response(request.method==='HEAD'?null:data,{headers:{...cache,'Content-Type':type+'; charset=utf-8','Cache-Control':restricted?'private, no-store':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https://tile.openstreetmap.org; connect-src 'self' blob: data: https://tiles.openfreemap.org; object-src 'none'; base-uri 'none'; form-action 'none'"+(restricted?"; frame-src 'self'; frame-ancestors 'self'":'')+(key==='/people'&&atlas.examples?"; media-src data:":"")}})
 }
}
