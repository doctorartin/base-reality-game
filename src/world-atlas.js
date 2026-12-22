import {active as enabled} from './generation.js'
import {shared} from './shared.js'
import {bounds} from './world-kits.js'
import {geographic} from './exterior.js'

const box=(x,y,r,b)=>[[x,y],[r,y],[r,b],[x,b]]
const shift=(x,y)=>p=>[+(p[0]-x).toFixed(3),+(p[1]-y).toFixed(3)]
export function localZone(z){
  if(z.id==='MMA-RUNDELEN'){
    const offset=shift(470,-293)
    return {...z,ll:geographic([470,-293]),city:'Malmö',building:z.building.map(offset),boundary:z.rings[0].map(offset),axes:'Metres in the station frame. X points south-southeast, Z west-southwest. Origin at 470,-293 in the game.'}
  }
  const anchor=z.building?z.pin:[(z.bounds[0]+z.bounds[2])/2,(z.bounds[1]+z.bounds[3])/2]
  const origin=geographic(anchor)
  const convert=p=>{
    const [lon,lat]=geographic(p)
    return [Math.round((lon-origin[0])*63000*100)/100,Math.round((origin[1]-lat)*111320*100)/100]
  }
  return {...z,ll:origin,city:'Malmö',mx:63000,frontages:z.frontages?.map(r=>r.map(convert)),roads:z.roads?.map(([n,r])=>[n,r.map(convert)]),building:z.building?.map(convert)||null,boundary:z.rings[0].map(convert)}
}
export function cityPlan([code,name,country,lon,lat],stock,maps={}){
  const data=maps[code]
  if(data)stock=data
  const detailed=code==='SE0'||!!data
  const mx=data?data.mx:detailed?56800:Math.round(111320*Math.cos(lat*Math.PI/180))
  const ll=([x,z])=>[lon+x/mx,lat-z/111320]
  const areas=(detailed?(stock.extra?[...stock.areas,...stock.extra]:stock.areas):['Northwest','Northeast','Southwest','Southeast'].map((title,i)=>{
    const x=i%2*240-240,z=i<2?-240:0
    return [title+' survey',box(x,z,x+240,z+240)]
  })).map(([label,ring,parcel,others=[]],i)=>{
    const [l,t,r,b]=bounds(ring)
    const x=(l+r)/2,z=(t+b)/2,offset=shift(x,z)
    const corners=parcel|| (detailed?box(l-7,t-7,r+7,b+7):ring)
    const roads=detailed?stock.roads.filter(([,path])=>path.some(([u,v])=>u>=l-35&&u<=r+35&&v>=t-35&&v<=b+35))
      .slice(0,12).map(([name,path])=>[name,path.map(offset)]):[]
    const j=i-(stock?.extra?stock.areas.length:0)
    const legacy=j>=stock?.legacyStart&&j<stock?.legacyEnd
    return {cityOffset:[x,z],legacy,frontages:others.map(r=>r.map(offset)),optional:!legacy&&(stock?.legacyEnd!=null?j>=stock.legacyEnd:stock?.extra?j>=0:!!data&&i>=Math.max(7,Math.floor(stock.areas.length*.52))),id:'W-'+code+'-'+i,city:name,label,ll:ll([x,z]),mx,geo:corners.map(ll),
      boundary:corners.map(offset),building:detailed?ring.map(offset):null,roads}
  })
  return {code,name,country,areas,ll,stock:detailed?stock:null,center:data?areas[0].ll:ll(detailed?[-190,-28]:[0,0])}
}

export function paintCity(c,view,city,selected,building=false,playOnly=false){
  const {stock,ll}=city
  const badges=[]
  const trace=(path,convert=true)=>{
    for(const [i,p]of path.entries()){
      const pt=view.project(convert?ll(p):p)
      if(!i)c.moveTo(...pt)
      else c.lineTo(...pt)
    }
  }
  c.save()
  c.lineJoin='round'
  if(!playOnly&&view.metres<14){
    c.fillStyle='#ebece4';c.fillRect(0,0,view.w,view.h)
    if(city.stockholmMap)city.stockholmMap.atlas(c,view)
    else if(stock){
      c.fillStyle='#9dcbdc'
      for(const rings of stock.water){
        c.beginPath()
        for(const r of rings){trace(r);c.closePath()}
        c.fill('evenodd')
      }
      c.beginPath()
      for(const [,path]of stock.roads)trace(path)
      c.lineWidth=Math.max(2,7/view.metres)
      c.strokeStyle='#fffef9';c.stroke()
      c.beginPath()
      for(const r of stock.lots){trace(r);c.closePath()}
      c.fillStyle='#c7cecb';c.fill()
    }
  }
  for(const z of city.areas){
    if(!enabled(z))continue
    const ready=shared(z.id)||z.unit?.loaded,ink=ready?'#056144':'#51558b',active=z.id===selected
    if((playOnly||city.code==='SE0')&&!ready&&!building&&!active)continue
    c.fillStyle=ready?'#17c18457':active?'#696bc761':'#757eb836';c.strokeStyle=ink;c.lineWidth=active?3:1.6
    c.beginPath();trace(z.geo,false);c.closePath();c.fill();c.stroke()
    if(z.building){
      const path=z.building.map(([x,y])=>[z.ll[0]+x/z.mx,z.ll[1]-y/111320])
      c.beginPath();trace(path,false);c.closePath();c.fill()
    }
    const [x,y]=view.project(z.ll)
    c.font='700 13px system-ui'
    if(!ready&&!active&&view.metres>.86)continue
    const title=stock&&view.metres>1.3?(ready?'✓':'+'):z.label
    const w=c.measureText(title).width+18
    if(badges.some(b=>Math.abs(b.x-x)<(b.w+w)/2+1&&Math.abs(b.y-y)<33))continue
    badges.push({x,y,w,z,title,ink})
  }
  for(const {x,y,w,title,ink} of badges){
    c.fillStyle=ink;c.beginPath();c.roundRect(x-w/2,y-15,w,30,10);c.fill()
    c.strokeStyle='white';c.lineWidth=1.4;c.stroke()
    c.fillStyle='white';c.textAlign='center';c.textBaseline='middle';c.fillText(title,x,y)
  }
  c.restore()
  return badges
}
