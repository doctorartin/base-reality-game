// Fetch shares a 64 KiB in-flight keepalive body budget across this page.
// Reserve the largest valid serialized profile save (worker/play.js) and
// another 2 KiB for replay permission/deletion. Fall back to normal fetch
// under pressure. Do not queue work that could outlive a permission.
const encoder=new TextEncoder()
const pending={report:0,control:0,save:0}
const discard=async response=>{
  await response.arrayBuffer?.()
  return response
}
export async function keepaliveFetch(url,init,read=discard,host=globalThis){
  const {body,headers}=init
  const bytes=typeof body==='string'?encoder.encode(body).byteLength:
    ArrayBuffer.isView(body)||body instanceof ArrayBuffer?body.byteLength:Infinity
  const lane=url==='/api/play/commit'?'save':
    headers?.['X-BR-Replay']==='1'&&typeof body==='string'?'control':'report'
  const reports=pending.report+pending.control
  const keepalive=reports+pending.save+bytes<=64*1024&&
    (lane==='save'||reports+bytes<=52*1024)&&(lane!=='report'||pending.report+bytes<=50*1024)
  if(keepalive)pending[lane]+=bytes
  try{
    // Retain the reservation through body consumption, not just headers.
    return await read(await host.fetch(url,{...init,keepalive}))
  }finally{
    if(keepalive)pending[lane]-=bytes
  }
}
