import {paintExtent} from '../playable.js'
import {S,lonLat,stops,inStockholm} from './places.js'
import {cut,fountain,along,perimeter,limit} from './streets.js'

export function chart(data){
  const area=(shapes)=>{
    const p=new Path2D()
    for(const rings of shapes)for(const r of rings){
      p.moveTo(...r[0])
      for(let j=1;j<r.length;j++)p.lineTo(...r[j])
      p.closePath()
    }
    return p
  }
  const lines=paths=>{
    const p=new Path2D()
    for(const r of paths){
      p.moveTo(...r[0])
      for(let j=1;j<r.length;j++)p.lineTo(...r[j])
    }
    return p
  }
  const blocks=area(data.buildings.filter(b=>b.lo<4).map(b=>b.poly))
  const water=area(data.water),basin=area([[fountain]]),square=area([[cut]])
  const grass=area(data.gardens),lanes=area(data.roads),track=lines(data.rails.map(([,r])=>r))
  function draw(c,fine){
    function fill(p,color,mode='evenodd'){c.fillStyle=color;c.fill(p,mode)}
    fill(water,'#7dbcd9')
    fill(grass,'#acd9b8')
    fill(blocks,'#afc1bd','nonzero')
    fill(lanes,'#fffefa')
    fill(square,'#93d5c7')
    fill(basin,'#459ec5')
    c.fillStyle='#17576c';c.beginPath();c.arc(1.3,0,2.4,0,Math.PI*2);c.fill()
    c.strokeStyle='#768989'
    c.lineWidth=.54
    c.stroke(track)
    if(fine){
      c.strokeStyle='#537474';c.lineWidth=.56;c.stroke(blocks)
      for(const row of stops){
        const [u,v]=row.spawn
        c.beginPath();c.arc(u-S,v-S,2.5,0,Math.PI*2)
        c.fillStyle='#087754';c.fill()
        c.lineWidth=.87;c.strokeStyle='#fff';c.stroke()
      }
    }
  }
  const boundary=area([[perimeter]])
  function radar(c,x,z,k){
    c.setTransform(1,0,0,1,0,0);c.fillStyle='#e2ebdd';c.fillRect(0,0,448,448)
    c.setTransform(k,0,0,k,224-k*(x-S),224-k*(z-S))
    draw(c,true)
    paintExtent(c,boundary,1/k)
  }
  function atlas(c,view){
    const [ox,oy]=view.project(lonLat(S,S))
    const [x,y]=view.project(lonLat(S+1,S)),[u,v]=view.project(lonLat(S,S+1))
    c.save()
    c.transform(x-ox,y-oy,u-ox,v-oy,ox,oy)
    const [l,t,r,b]=limit
    c.beginPath()
    for(const a of perimeter)c.lineTo(...a)
    c.closePath()
    c.save();c.clip()
    c.fillStyle='#e7eae3';c.fillRect(l,t,r-l,b-t)
    draw(c,false);c.restore()
    // The full-resolution atlas projects and draws the walk perimeter last.
    c.restore()
  }
  // An inexpensive spatial index for the HUD. Prefer the actual nearby
  // street to the most recently visited landmark, even across a bridge.
  const table=new Map()
  for(const [name,r] of data.streets)for(let i=1;i<r.length;i++){
    const a=r[i-1],b=r[i],segment=[name,a,b]
    for(let x=Math.floor((Math.min(a[0],b[0])-26)/48);x<=Math.floor((Math.max(a[0],b[0])+26)/48);x++)
      for(let z=Math.floor((Math.min(a[1],b[1])-26)/48);z<=Math.floor((Math.max(a[1],b[1])+26)/48);z++){
        const key=z*256+x
        if(!table.has(key))table.set(key,[])
        table.get(key).push(segment)
      }
  }
  let u=Infinity,v=Infinity,label='',lastLevel=-1
  function street(x,z,y){
    if((x-u)**2+(z-v)**2<6.25&&Math.abs(y-lastLevel)<.55)return label
    u=x;v=z;lastLevel=y
    if(y>28)return label=z>1530?'Mosebacke':'Katarinahissen'
    if(x> -217&&x< -198&&z>1454&&z<1471)return label='Slussen'
    for(const stop of stops)if(stop.y<28&&(x-stop.spawn[0]+S)**2+(z-stop.spawn[1]+S)**2<14**2)return label=stop.label
    if(x>=-119&&x<36&&z>=-34&&z<34)return label=y<-1?'Plattan':'Sergels torg'
    if(x>37&&x<106&&z>-31&&z<63&&y>2.9)return label='Malmskillnadsgatan'
    label='Stockholm'
    let best=26**2
    for(const [name,a,b] of table.get(Math.floor(z/48)*256+Math.floor(x/48))||[]){
      const d=along(x,z,a,b)
      if(name&&d<best){best=d;label=name}
    }
    return label
  }
  return {atlas,radar,street}
}

export function paintStops(c,view,badges,selected,player){
  if(view.metres>18)return
  c.save()
  c.font='700 12px system-ui'
  c.textAlign='center';c.textBaseline='middle'
  const used=[]
  const local=player&&inStockholm(...player)
  const [px,py]=local?view.project(lonLat(...player)):[-500,-500]
  for(const stop of [...stops].sort((a,b)=>Number(b.id===selected)-Number(a.id===selected))){
    const [x,anchor]=view.project(stop.ll)
    const y=local&&Math.abs(px-x)<79&&Math.abs(py-anchor)<25?
      anchor+(py>=anchor?-28:28):anchor
    if(x<0||x>view.w||y<0||y>view.h)continue
    const active=stop.id===selected
    const title=stop.label
    const w=c.measureText(title).width+29
    if(used.some(b=>Math.abs(b.x-x)<(b.w+w)*.5+5&&Math.abs(b.y-y)<36))continue
    if(!active&&stop!==stops[0]&&badges.some(b=>Math.abs(b.x-x)<(b.w+w)*.5+4&&Math.abs(b.y-y)<33))continue
    c.fillStyle=active?'#063e3c':'#007056'
    c.beginPath();c.roundRect(x-w*.5,y-15,w,30,11);c.fill()
    c.lineWidth=active?2.6:1.55;c.strokeStyle=active?'#83ffe1':'white';c.stroke()
    c.beginPath();c.arc(x-w*.5+11,y,3.55,0,Math.PI*2)
    c.fillStyle='#89f3c8';c.fill()
    c.fillStyle='#fff';c.fillText(title,x+4.5,y)
    used.push({x,y,w,z:stop})
  }
  badges.unshift(...used)
  if(local){
    c.beginPath();c.arc(px,py,6.6,0,Math.PI*2);c.fillStyle='#1574db';c.fill()
    c.lineWidth=2.35;c.strokeStyle='white';c.stroke()
  }
  c.restore()
}
