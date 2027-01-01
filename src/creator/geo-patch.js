// Coarse, immutable survey guides for the world outside the built-in
// extracts. One patch = 5 x 5 base cells. The *entire rim* is fixed. An
// absent, adjacent or later patch can never move one of its vertices.
// The shared decoder stores offsets, terrain codes and work counts only.
import {terrainTypes} from './geo-ring.js'
export const side=5
export const sourceDate='20261227_080001_pt'
const {abs,min,max,floor,round}=Math
export const patchKey=(x,y)=>'g'+floor(x/side)*side+'b'+floor(y/side)*side
export function patchFrame(key,columns){
  if(typeof key!=='string'||!/^g-?\d{1,6}b-?\d{1,5}$/.test(key))return
  const [x,y]=key.slice(1).split('b').map(Number)
  if(patchKey(x,y)!==key||y< -85000||y+side>85000)return
  const n=columns(y)
  if(x< -n/2||x+side>n/2)return
  const bounds=[x*360/n,y/1000,(x+side)*360/n,(y+side)/1000]
  return {x,y,n,bounds,key}
}
export const cellNumber=(p,x,y)=>x-p.x+(y-p.y)*side
const integer=n=>Number.isSafeInteger(n)&&n>=0
export function decodePatch(frame,data){
  if(!data)return
  const {x,y,n}=frame
  const [moves,rows]=data
  if(moves?.length!==2*(side-1)**2||rows?.length!==side*side||
    moves.some(m=>!Number.isInteger(m)||abs(m)>23))throw Error('Refresh the geographic map.')
  function point(i,j){
    const fixed=i===0||j===0||i===side||j===side
    const a=2*((j-1)*(side-1)+i-1)
    return [round((x+i+(fixed?0:moves[a]/100))*360/n*1e8)/1e8,
      round((y+j+(fixed?0:moves[a+1]/100))*1e5)/1e8]
  }
  const cells=new Map()
  for(let k=0;k<rows.length;k++){
    const row=rows[k]
    if(row===null)continue
    if(!Array.isArray(row)||row.length!==6||!row.every(integer))throw Error('Refresh the geographic map.')
    const [code,houses,streets,corners,w,h]=row
    const left=k%side,bottom=floor(k/side),right=left+w,top=bottom+h
    if(!terrainTypes[code]||!w||!h||right>side||top>side||w*h>4||max(houses,streets,corners)>65535)throw Error('Refresh the geographic map.')
    const ring=[]
    for(let j=bottom;j<top;j++)ring.push(point(left,j))
    for(let i=left;i<right;i++)ring.push(point(i,top))
    for(let j=top;j>bottom;j--)ring.push(point(right,j))
    for(let i=right;i>left;i--)ring.push(point(i,bottom))
    const cell={base:'w.'+(x+left)+'.'+(y+bottom),ring,terrain:terrainTypes[code],name:'',city:'',houses,streets,corners}
    for(let i=left;i<right;i++)for(let j=bottom;j<top;j++){
      const index=i+j*side
      if(cells.has(index))throw Error('Refresh the geographic map.')
      cells.set(index,cell)
    }
  }
  if(cells.size!==side*side)throw Error('Refresh the geographic map.')
  return (a,b)=>cells.get(cellNumber(frame,a,b))
}

// A patch request contains only integral public map indices. The cache
// holds no game, account, builder or draft data. A tap never reserves land.
const local=new Map(),pending=new Map()
export function clearPatches(){local.clear();pending.clear()}
// Keep two quick taps or a retry from charging multiple surveys. Closing
// the picker suppresses UI work, but the received public tile is reusable.
function lookup(key,guides,fetchSurvey){
  if(local.has(key))return local.get(key)
  if(pending.has(key))return pending.get(key)
  const task=Promise.resolve().then(()=>fetchSurvey(key)).then(({guide})=>{
    const value=decodePatch(guides.patch(key),guide)
    if(pending.get(key)===task){
      if(local.size>=64)local.delete(local.keys().next().value)
      local.set(key,value)
    }
    return value
  }).finally(()=>{if(pending.get(key)===task)pending.delete(key)})
  pending.set(key,task)
  return task
}
export async function planWithSurveys(guides,fetchSurvey,make,current=()=>true){
  const wanted=new Set(),available=new Map()
  for(let i=0;i<5;i++){
    wanted.clear()
    const table=guides.overlay(key=>{
      if(!available.has(key)){
        if(local.has(key))available.set(key,local.get(key))
        else wanted.add(key)
      }
      return available.get(key)
    })
    const plan=make(table)
    if(!wanted.size||!current()){
      if(plan)plan.missing=()=>wanted.size>0
      return plan
    }
    // Flooding the site with surveying work cannot be triggered by zoom
    // level, a city search or map panning. Work only near the next choice.
    if(wanted.size>12)throw Error('Select this point again.')
    const list=[...wanted]
    for(let k=0;k<list.length;k+=2){
      await Promise.all(list.slice(k,k+2).map(async key=>{
        available.set(key,await lookup(key,guides,fetchSurvey))
      }))
      if(!current())return
    }
  }
  throw Error('Refresh the local map.')
}
