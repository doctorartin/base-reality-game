// The private Worker imports this at build time only. Captures are
// unedited local game frames. Neither proof nor demo bytes go into the ZIP.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {checkPackage} from '../../src/creator/contract.js'

export function tour(folder,basis){
  function image(key,what){
    const data=readFileSync(join(folder,key+'.jpg'))
    if(data.length>360000||data.readUInt16BE()!==0xffd8)throw Error('Check capture '+key)
    return `<img loading="lazy" src="data:image/jpeg;base64,${data.toString('base64')}" alt="${what}">`
  }
  const bytes=readFileSync(join(folder,'place.br.json'),'utf8')
  const pkg=JSON.parse(bytes)
  if(pkg.name!=='Connected entrances · practice'||pkg.street.houses[0].occupancy?.rooms[0].entrance!==2)
    throw Error('Use only the synthetic occupancy test example')
  if(Object.keys(basis).some(k=>basis[k]!==pkg.basis?.[k]))
    throw Error('Re-export the practice street from this build before assembling the guide')
  checkPackage(pkg,JSON.parse(readFileSync(join(folder,'site.json'),'utf8')),false)
  const arrow='<svg viewBox="0 0 16 16" aria-hidden="true" width="15" height="15" style="vertical-align:middle;margin-left:4px" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12 12 4M4 4h8v8"/></svg>'
  const html=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#f5f6ef">
<title>Walk inside · Base Reality</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f5f6ef;color:#143633;font-family:system-ui,-apple-system,sans-serif;line-height:1.55}
main,header,footer{max-width:980px;margin:auto;padding:0 clamp(18px,4vw,36px)}header{display:flex;align-items:center;justify-content:space-between;padding-top:max(22px,env(safe-area-inset-top));padding-bottom:18px}
header b{font-size:19px;letter-spacing:-.7px}small,.tag{font-weight:680;letter-spacing:.025em;font-size:12px}
.tag{color:#155a4a;background:#daf0df;border-radius:20px;padding:5px 11px}h1,h2,h3{line-height:1.08;letter-spacing:-.04em;margin:0}
h1{font-size:clamp(34px,5vw,52px)}h2{font-size:27px;margin:32px 0 16px}h3{font-size:21px}
p{margin:9px 0 14px}a{color:#005d50;text-underline-offset:3px;font-weight:690}a:focus-visible,summary:focus-visible{outline:3px solid #ee9414;outline-offset:3px}
.card{background:#fff;border-radius:22px;border:1px solid #dfe6de;overflow:hidden}
.hero{display:grid;grid-template-columns:1fr 1fr;align-items:center;background:#103e39;color:#fff;border:0}
.copy{padding:clamp(20px,4vw,32px)}.hero img{width:100%;height:100%;object-fit:cover}.hero p{color:#d8e9e3}
.button{display:inline-flex;justify-content:center;align-items:center;padding:11px 20px;min-height:48px;color:#0f3834;background:#a4f6db;text-decoration:none;border-radius:12px}
ol{padding:0;list-style:none;counter-reset:number;margin:14px 0 0}li{position:relative;counter-increment:number;padding:7px 0 7px 42px}
li:before{content:counter(number);position:absolute;inset:6px auto auto 0;border-radius:50%;width:29px;height:29px;display:grid;place-items:center;font-size:14px;background:#d6eae1;color:#15473e;font-weight:700}
.tests{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.tests a{display:block;text-decoration:none}.tests b{font-size:17px}
.tests img{width:100%;aspect-ratio:1.75;object-fit:cover;display:block}
.tests a>div{padding:16px 18px}
#impacts{scroll-margin:20px}
.tests span{display:block;color:#334d45;font-size:15px;line-height:1.42;font-weight:450;margin-top:8px}
.tests a:hover{border-color:#578d7e;background:#f3fff9}
.grid{display:grid;gap:14px;grid-template-columns:1fr 1fr}
figure{margin:0}figure img{display:block;width:100%;height:auto}figcaption,article{padding:17px 19px;font-size:15px}article p{margin:6px 0 0}
summary{cursor:pointer;min-height:48px;padding:13px 0;font-weight:700;font-size:17px}details{margin-top:16px;border-top:1px solid #ccd9d1}
footer{padding-top:24px;padding-bottom:max(40px,env(safe-area-inset-bottom));font-size:14px;color:#43605a}
@media(max-width:700px){.hero,.grid,.tests{grid-template-columns:1fr}.hero img{height:clamp(144px,43vw,240px);object-position:50% 46%}.button{width:100%}.copy{padding:17px 19px}.hero p{font-size:15px}li{font-size:15px}h2{font-size:23px;margin-top:24px}}
@media(max-width:700px){.tests a{display:grid;grid-template-columns:33% 1fr}.tests img{aspect-ratio:auto;height:100%;min-height:112px}.tests a>div{padding:12px}.tests span{margin-top:4px;font-size:14px}.tests b{font-size:16px}.tests{gap:10px}}
</style></head>
<body><header><b>Base Reality</b><span class="tag">Private · Push 8A</span></header>
<main>
<section class="hero card">${image('hall','A landing in Malmö with stairs ahead and the lift to the right')}
<div class="copy"><h1>Walk inside</h1><p>Start on Nordenskiöldsgatan in Malmö. Two entrances lead to the same building.</p>
<a class="button" href="/?rooms=block">Play the Malmö block${arrow}</a></div></section>
<ol>
<li>Tap <b>Open door</b> and walk straight ahead. Use a single tap for the first action and a double tap for the second. On desktop use left and right click.</li>
<li>Climb the stairs or step into the lift on the right. Tap for the roof or double-tap to choose a floor. Use <b>Call lift</b> if the cab is on another floor.</li>
<li>Come back down. Leave through the other door and walk back in. Your first door should still be open.</li>
<li>Stand close to a plain ground-floor wall. Face it until <b>Strike wall</b> appears. After three hits, walk through the gap. Glass breaks but the sill stays solid. <b>Reset</b> restores the building.</li>
</ol>
<h2 id="impacts">Glass, brick and impact</h2>
<p>Choose a view and try it yourself. These starts use the same local damage as both cities and creator streets.</p>
<div class="tests">
<a class="card" href="/?rooms=masonry">${image('round','Circular opening in the wall between two shopfronts')}<div><b>Pulse on masonry ${arrow}</b><span>Tap Pulse and walk through the round opening between the shops. Check the chipped edge from inside.</span></div></a>
<a class="card" href="/?drive=wall">${image('car','A low impact across the front of the car')}<div><b>Car impact ${arrow}</b><span>Choose Drive car and push forward. Reverse to see where the car hit. Try again slightly off centre.</span></div></a>
<a class="card" href="/?rooms=glass">${image('shards','Individual glass pieces separating at a pistol hit')}<div><b>Pistol and glass ${arrow}</b><span>Tap Fire to shatter one pane. Then tap the brick between windows three times to dislodge the masonry.</span></div></a>
<a class="card" href="/?rooms=pulse">${image('blast','The launcher reaching a glass façade beside a closed door')}<div><b>Pulse on glass ${arrow}</b><span>Tap Pulse, then walk into the hall. Complete panes come out together, so the opening follows the frames.</span></div></a>
</div>
<p>Breaking a pane can leave a sill. A full opening leads inside where the game has a walkable ground floor. Other buildings show a recessed break. <b>Reset</b> repairs the street and returns you to the start.</p>
<h2>Try another entrance</h2>
<div class="grid">
<article class="card"><h3><a href="/?rooms=tower">Turning Torso${arrow}</a></h3><p>Tap once in the lift to reach the roof. Double-tap to pick any floor from Ground to 53.</p></article>
<article class="card"><h3><a href="/?rooms=stockholm">Stockholm${arrow}</a></h3><p>Open the door, walk in and close it behind you. Try the second action on the closed door twice.</p></article>
<article class="card"><h3><a href="/?rooms=station">Malmö Central${arrow}</a></h3><p>The original room keeps its own entrance and <b>Exit to street</b> action.</p></article>
<article class="card"><h3><a href="/?build=posthuset">Posthuset${arrow}</a></h3><p>Start in an authored room. Leave, then open the same door from the street.</p></article>
</div>
<details><summary>Test a Builder Kit return</summary>
<article class="card"><h3><a href="data:application/json;base64,${Buffer.from(bytes).toString('base64')}" download="Connected entrances · practice 3D package.br.json">Download the practice package ↓</a></h3>
<p>In the <a href="/">regular game</a>, open Map and upload the downloaded JSON. Keep it as a private draft. This fictional fixture needs no profile.</p>
<p>The two doors ahead share a hall. Walk around the left end for the separate room with a radio. Changes stay in your session.</p></article></details>
<details open><summary>In-game views</summary><div class="grid">
<figure class="card">${image('glass','Street window with its glass knocked out')}<figcaption><b>Station window</b> · The frame and backing remain.</figcaption></figure>
<figure class="card">${image('pulse','Ground-floor breach with a door still closed nearby')}<figcaption><b>Pulse hit</b> · A second way into the hall.</figcaption></figure>
<figure class="card">${image('open','Open street entrance at pedestrian height')}<figcaption><b>Ground floor</b> · The player is still outside.</figcaption></figure>
<figure class="card">${image('roof','Roof reached from the tower lift')}<figcaption><b>Tower roof</b> · Guarded edge and lift landing.</figcaption></figure>
<figure class="card">${image('chip','Local marks in a wall next to the second door')}<figcaption><b>First hit</b> · The marked wall remains solid.</figcaption></figure>
<figure class="card">${image('breach','Same view after opening a passage beside the door')}<figcaption><b>Third hit</b> · Walk through to the street.</figcaption></figure>
</div></details>
</main><footer>These are approximate game spaces and local desktop captures. They make no claims about real interiors or access. No changes are shared. <a href="/">Normal start${arrow}</a></footer>
</body></html>`
  return [['/interiors','text/html',html]]
}
