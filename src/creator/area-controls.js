// The same five controls serve pointer, touch and keyboard input. Their
// positions are presentation only. Selection always uses surveyed metres.
import {bounds2} from './contours.js'
const clamp=(v,l,r)=>Math.max(l,Math.min(r,v))
const angles={north:-90,east:0,south:90,west:180,all:0}
const both='M3 9V3h6M3 3l6 6M15 3h6v6M21 3l-6 6M3 15v6h6M3 21l6-6M15 21h6v-6M21 21l-6-6'
const arrow='M4 12h16M13 5l7 7-7 7'
function symbol(side){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),s=document.createElementNS(ns,'path')
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true')
  s.setAttribute('d',side==='all'?both:arrow)
  svg.style.transform='rotate('+angles[side]+'deg)'
  svg.append(s)
  return svg
}
function pair(side){
  const group=document.createElement('div')
  group.className='area-step '+side
  group.dataset.side=side
  for(const remove of [true,false]){
    if(!remove)group.append(symbol(side))
    const b=document.createElement('button')
    b.type='button';b.className=remove?'less':'more';b.textContent=remove?'−':'+'
    const title=(remove?'Remove from ':'Add to ')+(side==='all'?'all sides':side+' side')
    b.setAttribute('aria-label',title);b.title=title
    group.append(b)
  }
  if(side==='all'){
    const text=document.createElement('span')
    text.textContent='All sides';group.append(text)
  }else{
    const tip=symbol(side)
    tip.classList.add('outward');group.append(tip)
  }
  return group
}
export function blockLegend(host){
  const wrap=document.createElement('div')
  wrap.className='area-key'
  for(const [side,label] of [['east','Adjust one side'],['all','Adjust all sides']]){
    const line=document.createElement('div'),icon=document.createElement('span')
    icon.setAttribute('aria-hidden','true')
    icon.append('−',symbol(side),'+')
    line.append(icon,label)
    wrap.append(line)
  }
  host.append(wrap)
}
export function blockHandles(area,v,model,marks,buttons,drawn,pick){
  if(!model.choices.length)return
  const {w,h,left}=area
  const [l,t,r,b]=bounds2(model.site.ring.map(q=>v.project(q)))
  if(h<127||r<left||l>left+w||b<0||t>h||Math.max(r-l,b-t)<48)return
  const [px,py]=v.project(model.point)
  const half=w<350?37:42
  const small=h<244
  const start=left+half+6,end=left+w-half-6
  const top=(document.getElementById('atlasFallback').hidden?0:50)
  const north=clamp(t-10,top+22,Math.max(24,h/2-55))
  const south=clamp(b+10,h/2+44,h-49)
  const west=clamp(l-6,start,left+w/2-half-14)
  const east=clamp(r+6,left+w/2+half+14,end)
  const x=clamp((l+r)/2,left+w*.38,left+w*.62)
  const y=clamp((t+b)/2,north+44,south-49)
  // Keep the handle off the pin. The latter remains a true, draggable
  // geographic anchor even on a very asymmetric block.
  const centreX=clamp(x,west+2*half+7,east-2*half-7)
  const centreY=Math.abs(centreX-px)<half+24&&y>py-72&&y<py+26?
    (py+28<south-55?py+28:py-73>north+45?py-73:clamp(y,north+40,south-45)):y
  const controlY=clamp(y,north+39,south-39)
  const eastY=east>end-60&&controlY>=h-170?Math.max(north+36,h-172):controlY
  const positions={west:[west,controlY],east:[east,eastY],north:[x,north],south:[x,south],all:[centreX,centreY]}
  for(const [side,[x,y]] of Object.entries(positions)){
    const choices=model.choices.filter(q=>q.side===side)
    if(!choices.length)continue
    const id='step-'+side
    let group=buttons.get(id)
    if(!group){group=pair(side);marks.append(group);buttons.set(id,group)}
    group.classList.toggle('tight',small)
    group.style.left=x.toFixed(1)+'px';group.style.top=y.toFixed(1)+'px'
    for(const button of group.querySelectorAll('button')){
      const choice=choices.find(q=>q.remove===button.classList.contains('less'))
      button.disabled=!choice
      button.onclick=e=>{
        e.preventDefault();e.stopPropagation()
        if(choice&&model.choices.includes(choice)&&model.stage==='build')pick({step:choice})
      }
    }
    drawn.add(id)
  }
}

export function cityArea(area){
  if(area<10000)return Math.round(area).toLocaleString('en')+' m²'
  return (area/1e6).toFixed(area<250000?3:2)+' km²'
}

// A single, stable control for a city or a custom district. Attaching
// the measured area to the buttons distinguishes resizing from map zoom.
export function cityHandle(area,v,model,marks,buttons,drawn,pick){
  const street=model.areaPlan?.mode==='street'?model.areaPlan:null
  const p=street?{sites:[model.site],stats:{area:model.chosen.area}}:model.proposal
  const [min,max]=street?[0,street.choices.length-1]:model.cityRange
  if(!street&&min===max||area.h<102)return
  const [l,t,r,b]=bounds2(p.sites.flatMap(s=>s.ring.map(ll=>v.project(ll))))
  if(r<area.left||l>area.left+area.w||t>area.h||b<0||Math.max(r-l,b-t)<30)return
  const id='city-size'
  let group=buttons.get(id)
  if(!group){
    group=document.createElement('div')
    group.className='area-step city-size'
    group.setAttribute('role','group')
    group.setAttribute('aria-label','Build area')
    const output=document.createElement('output')
    output.setAttribute('aria-live','polite')
    group.append(document.createElement('button'),output,document.createElement('button'))
    marks.append(group);buttons.set(id,group)
  }
  const [less,output,more]=group.children
  const label=(p.estimated?'≈':'')+cityArea(p.stats.area)
  if(output.textContent!==label)output.textContent=label
  const x=clamp((l+r)/2,area.left+90,area.left+area.w-90)
  const top=document.getElementById('atlasFallback').hidden?26:64
  let y=clamp((t+b)/2,Math.min(top,area.h/2),area.h-56)
  if(street){
    const [,at]=v.project(street.here)
    if(Math.abs(y-at)<36)y=at+45<=area.h-56?at+45:Math.max(top,at-45)
  }
  group.style.left=Math.max(area.left+90,Math.min(x,area.left+area.w-(y>=area.h-160?151:90)))+'px'
  group.style.top=y+'px'
  for(const [button,delta] of [[less,-1],[more,1]]){
    const remove=delta<0
    const name=street?'street area':p.plan.scale==='centre'?'city centre':'district'
    button.type='button'
    button.textContent=remove?'−':'+'
    button.disabled=model.adjusting||!!street&&!model.survey||(street?street.index:model.cityOptions.adjust)===(remove?min:max)
    button.title=(remove?'Shrink ':'Expand ')+name
    button.setAttribute('aria-label',button.title)
    button.onclick=e=>{
      e.preventDefault();e.stopPropagation()
      if(button.disabled)return
      if(street&&model.areaPlan===street&&model.stage==='build')pick({streetResize:delta})
      else if(model.proposal===p&&model.cityStep==='preview')pick({resize:delta})
    }
  }
  drawn.add(id)
}
