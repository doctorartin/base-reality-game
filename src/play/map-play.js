// One projection for installed and contributed points. Expand the small
// publication summary only while the normal map is open.
import {ACTIVITY,SHOPS,GOODS} from './catalog.js'
import {local,project,cityNames} from '../creator/site.js'
import {locality,shopTitle as localSign} from '../creator/locality.js'
import {scoreText} from './rules.js'
const shopTitle={equipment:'Equipment',arms:'Arms',sports:'Sports',cafe:'Café'}
export function playMap({vendors,games,activity,created,visitGame}){
  function index(atlas,places){
    const rows=[],unique=new Set()
    function add(row,ll,where,approximate){
      const token=(row.place||'')+':'+row.id
      if(row.hidden||unique.has(token))return
      unique.add(token)
      const shop=SHOPS[row.kind],label=shop?(row.place?(row.title??localSign(locality({mark:ll}),row.kind))||shopTitle[row.kind]:shop.label):row.name
      const type=shop?shopTitle[row.kind]:ACTIVITY[row.kind]?.label
      if(!type)return
      const cost=shop?Math.min(...shop.stock.map(k=>GOODS[k].price)):ACTIVITY[row.kind].reward
      const best=!shop&&activity.best(row)
      const sub=type+' · '+where+(approximate?' · Approx.':'')
      const detail=shop?'From $'+cost+' · '+shop.stock.map(k=>GOODS[k].label).join(', '):
        best?'Best '+scoreText(row,best)+' · $'+cost+' per finish · +$'+cost+' for a new best':
        '$'+cost*3+' first win · $'+cost+' per repeat'
      rows.push({row,ll,sub,detail,label,token,poi:shop?'shop':'race',
        search:[type,where,label,shop?'shop '+shop.stock.map(k=>GOODS[k].label).join(' '):'activity'].join(' ').toLowerCase()})
    }
    const installed=[...vendors.shops(),...games.routes]
    for(const row of installed){
      if(row.place&&row.place!==created.primary?.place?.id)continue
      if(row.door&&!row.place&&(created.roomKey(row.door.slot)||places.some(p=>p.kind==='interior'&&p.key===row.door.slot)))continue
      const source=row.place?created.primary?.site:atlas.cities?.[row.city]
      if(!source?.geo||!source.game)continue
      add(row,project(source.geo,local(source.game,[row.x,row.z])),row.place?created.primary.pkg.name:cityNames[row.city],
        row.place&&created.primary.pkg.detail==='approximate')
    }
    for(const place of places)if(!place.legacy)for(const item of place.play||[])
      add({...item,place:place.id,remote:true,city:'creator',version:1},item.ll,place.name,place.detail==='approximate')
    return rows
  }
  async function visit(place){
    if(games.active)return false
    const row=place.row
    if(row.remote){
      // A standalone street owns its own scene transform and is mounted
      // by the existing build-link loader before any local marker resolves.
      location.assign('/?build='+encodeURIComponent(row.place)+'&visit='+encodeURIComponent(row.id))
      return true
    }
    return visitGame(row)
  }
  return {index,visit}
}
