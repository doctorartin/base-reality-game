// V60 saved the selection and deadline, never the ZIP. A builder can reconnect
// their original download. Read only bounded, uncompressed first-party metadata.
// No decompression, executing archive members, paths on disk or network requests.
import {matchesKit} from './build-saves.js'
import {siteFor} from './site.js'
import {kitNames} from './brief.js'
import {locationFor} from './build-path.js'

const invalid='Choose the original Builder Kit ZIP from your downloads. A repacked or incomplete archive cannot be restored.'
function requireValue(value,message=invalid){if(!value)throw Error(message)}
export async function legacyReceipt(receipt,file,atlas){
  requireValue(receipt.kit&&receipt.legacy&&receipt.selection&&file?.size>=22&&file.size<=32*1024*1024)
  const read=async(at,len)=>{
    requireValue(at>=0&&at+len<=file.size)
    return new DataView(await file.slice(at,at+len).arrayBuffer())
  }
  const short=(v,i)=>v.getUint16(i,true),int=(v,i)=>v.getUint32(i,true)
  const decoder=new TextDecoder('utf-8',{fatal:true})
  const end=await read(file.size-22,22)
  requireValue(int(end,0)===0x06054b50&&short(end,20)===0)
  const offset=int(end,16),length=int(end,12),count=short(end,10)
  requireValue(offset+length+22===file.size&&length<=128*1024&&count<=512&&count>=8)
  const dir=await read(offset,length)
  const members=new Map()
  let at=0
  for(let i=0;i<count;i++){
    requireValue(at+46<=length&&int(dir,at)===0x02014b50)
    const n=short(dir,at+28),size=int(dir,at+24)
    requireValue(n>0&&n<=250&&at+46+n<=length&&short(dir,at+10)===0&&int(dir,at+20)===size)
    const path=decoder.decode(new Uint8Array(dir.buffer,at+46,n))
    requireValue(!members.has(path)&&!path.includes('..')&&!path.startsWith('/')&&!path.includes('\\'))
    members.set(path,{size,n,pos:int(dir,at+42)})
    at+=46+n+short(dir,at+30)+short(dir,at+32)
  }
  requireValue(at===length&&members.has('START.md')&&members.has('finish.mjs'))
  async function json(name,max){
    const row=members.get(name)
    requireValue(row&&row.size>0&&row.size<=max)
    const {size,n,pos}=row
    const header=await read(pos,30+n)
    requireValue(int(header,0)===0x04034b50&&short(header,8)===0&&short(header,26)===n&&short(header,28)===0&&
      int(header,22)===size&&pos+30+n+size<=offset&&decoder.decode(new Uint8Array(header.buffer,30,n))===name)
    return JSON.parse(decoder.decode((await read(pos+30+n,size)).buffer))
  }
  const [site,work,release]=await Promise.all([json('site.json',1024*1024),json('work.json',2*1024*1024),json('release.json',128*1024)])
  requireValue(site.pin===work.pin&&matchesKit({...receipt,selection:site.selection,basis:release.basis},work)&&
    matchesKit(receipt,work),'This ZIP belongs to another area or revision. Choose the original for '+receipt.name+'.')
  const target=siteFor(atlas,receipt.selection)
  requireValue(target.pin===work.pin,'This kit uses an older map. Keep your ZIP and reopen this area for a current kit.')
  const scope=target.entry||receipt.room?'interior':'block'
  return {...receipt,...locationFor([target],scope,receipt.name),legacy:false,status:'restored',
    restoredFrom:receipt.id,filename:kitNames(receipt.name).kit,version:work.format,release:release.basis.source,
    mapPin:work.pin,basis:release.basis,date:Date.now()}
}
