// The player explicitly chose to sign in to reserve the displayed area.
// Keep only the canonical outline in this tab, never a draft, name, URL or
// identity. This is a return to the map. Only a separate action can reserve.
import {geographic,geographicSelection} from './geo-ring.js'
import {siteFor} from './site.js'

export function rememberBoundary(site,atlas,win=window){
  win.sessionStorage.removeItem('br-reserve-return')
  const s=site.selection
  if(!geographic(s))throw Error('Choose a geographic area.')
  siteFor(atlas,s)
  win.sessionStorage.setItem('br-reserve-return',JSON.stringify([s.block,Date.now()+600000]))
}
export function takeBoundary(atlas,win=window){
  try{
    const raw=win.sessionStorage.getItem('br-reserve-return')
    win.sessionStorage.removeItem('br-reserve-return')
    if(!raw||raw.length>22200)return
    const pair=JSON.parse(raw),now=Date.now()
    if(!Array.isArray(pair)||pair.length!==2)return
    const [block,until]=pair
    if(!Number.isSafeInteger(until)||until<=now||until-now>600000||
       typeof block!=='string'||block.length>21800||!geographic({kind:'area',block}))return
    const [ids,minutes,terrain,ring]=JSON.parse(block.slice(4))
    if(!Array.isArray(ring)||ring.length>512)return
    const selection=geographicSelection(ids,ring,minutes,terrain)
    if(selection.block!==block)return
    siteFor(atlas,selection)
    return selection
  }catch{}
}
