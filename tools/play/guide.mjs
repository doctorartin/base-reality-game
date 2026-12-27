// Preview-only test starts. All links enter the same game and input path.
// The optional cover is a small, unmodified game capture.
import {readFileSync} from 'node:fs'
import {routes} from '../../src/play/routes.js'
import {ACTIVITY} from '../../src/play/catalog.js'
export function guide(cover){
  const photo=cover?'data:image/webp;base64,'+readFileSync(cover).toString('base64'):''
  const links=(key,names)=>Object.entries(names).map(([id,title])=>
    '<a href="/?'+key+'='+id+'">'+title+'</a>').join('')
  const cities={malmo:'Malmö',stockholm:'Stockholm'}
  const play=Object.entries(cities).map(([city,title])=>
    '<details'+(city==='malmo'?' open':'')+'><summary>'+title+'</summary><div class="list">'+
    Object.entries(ACTIVITY).map(([kind,{label,reward}])=>{
      const choices=routes(city).filter(o=>o.kind===kind)
      return '<div><b>'+label+'</b><small>$'+3*reward+' first win</small><nav>'+
        links('course',Object.fromEntries(choices.map(q=>[q.id,q.name])))+'</nav></div>'
    }).join('')+'</div></details>').join('')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#102922">
<title>Playtest · Base Reality</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f3f5ef;color:#112e28;font:16px/1.48 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
main,header,footer{max-width:980px;margin:auto;padding:0 22px}
header{display:flex;align-items:center;justify-content:space-between;font-size:19px;letter-spacing:-.7px;font-weight:840;height:70px}
header span,small{font-size:13px;font-weight:630;letter-spacing:0;color:#44655c}
section{margin:14px 0;padding:24px 26px;background:#fff;border-radius:22px;border:1px solid #dfe7df}
h1,h2,p{margin:0}h1{font-size:clamp(35px,6vw,58px);letter-spacing:-.055em;line-height:1.04}
h2{font-size:23px;letter-spacing:-.035em}p{font-size:15px;margin:6px 0 16px;max-width:680px;color:#476159}
nav{display:flex;flex-wrap:wrap;gap:7px}a{display:inline-flex;align-items:center;min-height:44px;background:#e8f4ec;color:#104536;border-radius:13px;text-decoration:none;padding:9px 14px;font-weight:660;font-size:14px}
a:hover,a:focus-visible{background:#a7f8d2;color:#002820}a:focus-visible,summary:focus-visible{outline:3px solid #de9329}
.hero{margin-top:0;background-color:#093e33;background-image:${photo?'linear-gradient(90deg,rgba(0,23,21,.93),rgba(4,31,26,.76) min(51%,310px),rgba(5,22,18,.16)),url('+photo+')':'none'};background-size:cover;background-position:center 53%;border:none;color:white;padding:clamp(26px,5vw,50px)}
.hero p{color:#f1fff8;max-width:320px;margin:12px 0 25px}.hero a{background:#9df6cf;color:#0a3127;font-size:16px;padding:13px 20px}
summary{font-size:19px;letter-spacing:-.5px;font-weight:750;cursor:pointer;padding:9px 0;color:#137354}
.list>div{padding:10px 0 14px;border-top:1px solid #e3ebe6}.list nav{margin-top:8px}.list small{margin-left:10px}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:14px}.cols section{margin:0}footer{padding-top:8px;padding-bottom:max(40px,env(safe-area-inset-bottom))}
@media(max-width:680px){header,main,footer{padding-left:12px;padding-right:12px}.cols{grid-template-columns:1fr}section{border-radius:18px;padding:18px}header{font-size:17px;height:60px}.hero{padding:22px;background-size:cover,max(100%,555px) auto;background-position:center,left 53%}.hero p{max-width:236px}a{padding:9px 12px}}
</style></head><body>
<header>Base Reality<span>Private preview · V13</span></header>
<main><section class="hero"><h1>Free roam</h1><p>Start at Malmö Central. Tap the minimap to find a shop or a flagged activity.</p>
<a href="/">Enter the city <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="margin-left:12px"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></a></section>
<section><h2>Break through</h2>
<p>Fire Pulse at the corner, then walk in. Try the upstairs floor and step through the gap. Reset restores the building.</p>
<nav>${links('rooms',{corner:'Börshuset corner',slab:'Upper floor',roof:'Roof',masonry:'Shop wall',pulse:'Glass frontage',glass:'Single pane'})}${links('drive',{wall:'Car impact'})}</nav></section>
<section><h2>From the street to the roof</h2>
<p>Tap in the lift for the roof or double-tap to choose a floor. Take the stairs to open the hatch yourself. Look for a sniper rifle by the hatch.</p>
<nav>${links('rooms',{lift:'Inside the lift',hatch:'At the hatch',ledge:'Street ledge',roofledge:'Roof ledge',block:'Two-door block',tower:'Turning Torso',stockholm:'Stockholm'})}</nav></section>
<section><h2>Malmö Central</h2>
<p>Open the glass doors and walk through the hall to platform 7. Board a train, walk to either end and choose Drive train. Drag up or down to move. Release to brake.</p>
<nav>${links('try',{hall:'Glass entrance',train:'Train doors'})}</nav></section>
<div class="cols"><section><h2>On the water</h2>
<p>Choose Swim or board at the quay. Return to a marked landing to climb out.</p>
<nav>${links('drive',{speedboat:'Speedboat',jetski:'Jet ski'})}</nav></section>
<section><h2>Hands on</h2>
<p>Move a crate with the forklift. Double tap a cart to steer by the handle. Tap a football to pick it up, or double tap to kick it.</p>
<nav>${links('drive',{forklift:'Forklift'})}${links('try',{cart:'Shopping cart',football:'Football'})}</nav></section></div>
<section><h2>Street fleet</h2><p>Try a tight turn at speed. Watch for skids, impacts and the damage to each vehicle.</p>
<nav>${links('drive',{police:'Police estate',motorcycle:'Motorcycle',scooter:'E-scooter',compact:'Compact',estate:'Estate',van:'Van',truck:'Truck',bus:'Bus',ev:'Electric',petrol:'Petrol',sport:'Sports car'})}</nav></section>
<section><h2>Shop counters</h2><p>These starts lend you $1,200 for this visit. Step through the door and face a display to buy. At the arms counter the dealer reacts to the crosshair. Stock stays locked if the shop closes.</p>
<nav>${links('try',{equipment:'Tools & armor',arms:'Arms dealer',dealer:'Armed visit',sports:'Sports',cafe:'Café'})}</nav></section>
<section><h2>Grapple up to 18 m</h2>
<p>Run at a low ledge to climb it automatically. For a taller climb, face a balcony, an opening or a roof and tap Grapple. At the next opening, turn to face the street and tap again. Look down over the edge to rappel.</p>
<nav>${links('rooms',{chain:'Three openings',balcony:'Balcony'})}${links('try',{grapple:'Malmö rooftop'})}</nav></section>
<section><h2>Two hands, two slots</h2><p>Tap your character or press Q to switch. Pinch out on the right or press Z to aim. For automatic fire and sprays, tap once to start and again to stop. Without aiming, a tap gives a short burst.</p>
<nav>${links('try',{carry:'Paintball & minigun',tools:'Toolkit & grapple',range:'Handgun & bow',splash:'Paintball & extinguisher',utility:'Brick & hose',grip:'Toolkit & crowbar',throw:'Bottle & bat',scope:'Handgun & sniper rifle'})}</nav></section>
<section><h2>Beat your best</h2><p>Start a course, retry or share a verified result. A friend needs access to this private preview to open a challenge here.</p>${play}</section>
<footer><p>Play as a guest or save progress to a preview profile. Vehicle, gear and shop trial starts leave that profile alone. To check a phone, open Help, choose Show performance and play for 20 seconds.</p></footer></main>
</body></html>`
}
