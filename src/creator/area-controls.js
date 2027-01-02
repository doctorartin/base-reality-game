// The same controls serve pointer, touch and keyboard input. Their
// positions are presentation only. Selection always uses surveyed metres.
import {geographic} from './geo-ring.js'
import {bounds2} from './contours.js'
import {edgeDistance} from './contract.js'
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

export function cityArea(area,selection){
  if(geographic(selection)||area<10000)return Math.round(area).toLocaleString('en')+' m²'
  return (area/1e6).toFixed(area<250000?3:2)+' km²'
}

// A single, stable control for a city or a custom district. Attaching
// the measured area to the buttons distinguishes resizing from map zoom.
// Short in-app viewports can put a centred size control over the only
// selected building. Try free space around the perimeter and keep the
// player dot and zoom controls clear before falling back to the middle.
export function streetBadge(roofs,v,area,x,y,half,here,top,player){
  const boxes=(roofs||[]).map(r=>bounds2(r[0].map(p=>v.project(p))))
  const dots=[player,here&&v.project(here)].filter(Boolean)
  const reserveBottom=Math.max(48,(area.creditHeight||0)+28)
  const left=area.left+half,low=Math.max(top,area.h-reserveBottom)
  const gap=half>70?46:41
  let score=Infinity,best=[clamp(x,left,area.left+area.w-half),clamp(y,top,low)]
  const levels=[y,low,top,...dots.flatMap(([,py])=>[py-gap,py+gap]),
    ...boxes.flatMap(([,t,,b])=>[t-28,b+28])]
  if(area.short)levels.push(75)
  const dotEdges=dots.flatMap(([px])=>[px-half-24,px+half+24])
  for(const cy of new Set(levels.map(z=>clamp(z,top,low)))){
    const reserve=area.short?(cy<75?130:0):(cy>area.h-224?67:0)
    const right=area.left+area.w-half-reserve
    if(right<left)continue
    for(const xx of [x,left,right,...dotEdges]){
      const cx=clamp(xx,left,right)
      let cost=Math.hypot(x-cx,y-cy)
      if(dots.some(([u,s])=>Math.abs(cx-u)<half+21&&Math.abs(cy-s)<gap))cost+=1e7
      for(const [l,t,r,b] of boxes){
        const w=Math.min(r,cx+half)-Math.max(l,cx-half),h=Math.min(b,cy+24)-Math.max(t,cy-24)
        if(w>0&&h>0)cost+=w*h+80
      }
      if(cost<score){score=cost;best=[cx,cy]}
    }
  }
  return best
}
// Place plus/minus around the selection. Account for the full pin head,
// the player's arrow, the zoom cluster, provider credit and small phones.
function geographicBadge(v,area,here,player,box,output){
  const [l,t,r,b]=box,[px,py]=v.project(here)
  const half=Math.max(84,(output.offsetWidth+88)/2)
  const left=area.left+half+8,right=area.left+area.w-half-8
  const centre=area.left+area.w/2
  const top=30,bottom=Math.max(top,area.h-53)
  const control=area.short?[area.left+area.w-127,0,area.left+area.w,49]:
    [area.left+area.w-62,area.h-225,area.left+area.w,area.h]
  let best=Infinity,at
  for(const y of [top,bottom,clamp((t+b)/2,top,bottom),clamp(t-30,top,bottom),clamp(b+30,top,bottom)]){
    for(const x of [centre,left,right,clamp(l-half-10,left,right),clamp(r+half+10,left,right)]){
      const overlap=([a,z,u,q])=>Math.max(0,Math.min(u,x+half)-Math.max(a,x-half))*Math.max(0,Math.min(q,y+24)-Math.max(z,y-24))
      const score=overlap(control)*1e6+overlap([px-18,py-40,px+18,py+5])*1e3+
        (player?overlap([player[0]-22,player[1]-22,player[0]+22,player[1]+22])*1e3:0)+
        overlap([l-6,t-5,r+6,b+4])+Math.abs(x-centre)*.2+(y-top)
      if(score<best){best=score;at=[x,y]}
    }
  }
  return at
}
// Put each visible + inside the particular whole unit it adds. Sampling
// the visible part also works on concave areas and after panning. A tap
// on the ordinary map can still choose a new location.
const octants=['east','southeast','south','southwest','west','northwest','north','northeast']
function growthHandles(area,v,model,marks,buttons,drawn,pick,player,rail){
  const plan=model.areaPlan,{left,w,h,short}=area
  const right=left+w,[px,py]=v.project(plan.here)
  const occupied=[rail,[px-18,py-40,px+18,py+6],short?[right-133,0,right,51]:[right-62,h-224,right,h]]
  if(player)occupied.push([player[0]-23,player[1]-23,player[0]+23,player[1]+23])
  const top=24
  const bottom=h-Math.max(area.retry?68:50,31+(area.creditHeight||0))
  for(const unit of plan.options){
    const ring=unit.ring.map(ll=>v.project(ll))
    if(ring.some(([x],i)=>i&&Math.abs(x-ring[i-1][0])>180/v.scale))continue
    const [l,t,r,b]=bounds2(ring)
    const x0=Math.max(left+24,l),x1=Math.min(right-24,r)
    const y0=Math.max(top,t),y1=Math.min(bottom,b)
    if(x0>x1||y0>y1||Math.max(r-l,b-t)<27)continue
    let point,score=-Infinity
    // A bounded search keeps pan/zoom independent of the number of pixels.
    for(let iy=0;iy<=8;iy++)for(let ix=0;ix<=8;ix++){
      const x=x0+(x1-x0)*ix/8,y=y0+(y1-y0)*iy/8
      if(occupied.some(([a,d,e,f])=>x>a-24&&x<e+24&&y>d-24&&y<f+24))continue
      const clear=edgeDistance(ring,x,y)
      if(clear<5)continue
      const value=Math.min(26,clear)-.025*Math.hypot(x-px,y-py)
      if(value>score){score=value;point=[x,y]}
    }
    if(!point)continue
    const [x,y]=point,id='grow-'+unit.id
    occupied.push([x-22,y-22,x+22,y+22])
    const side=octants[(Math.round(Math.atan2(y-py,x-px)*4/Math.PI)+8)%8]
    const place=unit.ref.name||(unit.terrain==='sparse'?'area':unit.terrain)
    const label='Expand '+side+' · '+place+' · '+Math.round(unit.area).toLocaleString('en-US')+' m²'
    let button=buttons.get(id)
    if(!button){
      button=document.createElement('button')
      button.type='button';button.className='grow-unit'
      const plus=document.createElement('span')
      plus.textContent='+'
      button.append(plus)
      button.onclick=e=>{if(!e.detail)pick(button.action)}
      button.onpointerenter=button.onpointerleave=button.onfocus=button.onblur=()=>model.controller?.invalidate()
      marks.append(button);buttons.set(id,button)
    }
    button.action={streetResize:1,base:model.chosen,unit:unit.id}
    button.setAttribute('aria-label',label);button.title=label
    button.style.left=x.toFixed(1)+'px';button.style.top=y.toFixed(1)+'px'
    drawn.add(id)
  }
}
export function cityHandle(area,v,model,marks,buttons,drawn,pick,player){
  const geo=model.areaPlan?.mode==='geographic'
  const street=geo||model.areaPlan?.mode==='street'?model.areaPlan:null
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
  const label=geo?Math.round(p.stats.area).toLocaleString('en-US')+' m²':(p.estimated?'≈':'')+cityArea(p.stats.area)
  if(output.textContent!==label)output.textContent=label
  const cx=clamp((l+r)/2,area.left+90,area.left+area.w-90)
  const top=document.getElementById('atlasFallback').hidden?26:64
  const cy=clamp((t+b)/2,Math.min(top,area.h/2),area.h-56)
  const [x,y]=geo?geographicBadge(v,area,street.here,player,[l,t,r,b],output):streetBadge(street&&model.chosen.footprints,v,area,cx,cy,90,street?.here,top,player)
  group.style.left=x+'px'
  group.style.top=y+'px'
  if(geo&&model.survey&&!model.adjusting&&!model.edit&&street.options?.length){
    const half=Math.max(84,(output.offsetWidth+88)/2)
    growthHandles(area,v,model,marks,buttons,drawn,pick,player,[x-half,y-22,x+half,y+22])
  }
  for(const [button,delta] of [[less,-1],[more,1]]){
    const remove=delta<0
    const name=geo?'area':street?'street area':p.plan.scale==='centre'?'city centre':'district'
    button.type='button'
    button.textContent=remove?'−':'+'
    button.disabled=model.adjusting||!!street&&!model.survey||(street?street.index:model.cityOptions.adjust)===(remove?min:max)
    const description=(remove?'Shrink ':'Expand ')+name
    button.title=geo&&button.disabled?(remove?'Minimum · one whole unit':model.chosen.stop||description):description
    button.setAttribute('aria-label',description)
    button.onclick=e=>{
      e.preventDefault();e.stopPropagation()
      if(button.disabled)return
      if(street&&model.areaPlan===street&&model.stage==='build')pick({streetResize:delta})
      else if(model.proposal===p&&model.cityStep==='preview')pick({resize:delta})
    }
  }
  drawn.add(id)
}
