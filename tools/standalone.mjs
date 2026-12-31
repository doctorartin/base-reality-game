// Bundle the same game and map data for a local playtest without a web server.
import {readFileSync as read, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Script} from 'node:vm'
import assert from 'node:assert/strict'
const path=process.argv[2]
assert(path?.endsWith('.html'),'Supply a .html output path')
const source=file=>read('dist/'+file,'utf8').replace(/\r\n?/g,'\n')
const js=source('game.js').replace(/<\/script/gi,m=>'<\\/'+m.slice(2))
const hash=s=>createHash('sha256').update(s).digest('base64')
const css=source('style.css')+'\n#invite,#shareHere,#shareBuild,#shareRoof,#profileButton{display:none!important}'
const html=source('index.html')
  .replace(/<body data-creator-preview(?: data-pilot)?>/,'<body>')
  .replace('<body>',process.argv.includes('--stockholm')?'<body data-preview-area="STO-SERGELS-TORG">':'<body>')
  .replace('<title>Base Reality · Explore and build','<title>Base Reality · Offline playtest')
  .replace(/<picture><source[^>]*><img[^>]*><\/picture>/,'')
  .replace("script-src 'self'", "script-src 'sha256-"+hash(js)+"'")
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replace(/<p>A random browser ID.*?<\/p>/,'<p>Offline playtest. Profiles, activity reports, sharing and publishing require the hosted game.</p>')
  .replace('Preview locally, then sign in and publish your new block to make it playable for everyone.', 'Preview your new block in this tab until you reload.')
  .replace('try it and publish.', 'try it in this tab.')
  .replace('<script src="game.js" defer></script>',()=>'<script>'+js+'</script>\n<!--\n'+source('three-license.txt')+'-->')
const scripts=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/gi))
assert.equal(scripts.length,1)
assert(html.includes("'sha256-"+hash(scripts[0][1])+"'"))
assert(!html.match(/<script src|stylesheet" href/))
new Script(scripts[0][1])
writeFileSync(path,html)
console.log(path,Buffer.byteLength(html),'bytes, standalone JS and CSP digest verified')
