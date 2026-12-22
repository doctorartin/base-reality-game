// Make a separate guest-only static preview from an existing production build.
// No account service, database, admin, cover art or deployment configuration.
import {mkdirSync,readFileSync,writeFileSync,copyFileSync,existsSync} from 'node:fs'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
const dest=process.argv[2]&&resolve(process.argv[2])
assert(dest&&dest!==resolve('dist')&&!existsSync(join(dest,'server')),'Choose a separate preview directory')
mkdirSync(dest,{recursive:true})
const html=readFileSync('dist/index.html','utf8')
  .replace('<body>','<body data-playtest="first-three">')
  .replace('<head>','<head>\n<meta name="robots" content="noindex,nofollow,noarchive">')
  .replace(/<picture>.*?<\/picture>/,'')
  .replaceAll('Base Reality · Explore and build','Base Reality · Malmö &amp; Stockholm')
  .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*"/g,
    '$1Play in Malmö or Stockholm. Open a shared moment and try it for yourself in a fresh game. For ages 18+."')
  .replace(/<p>A random browser ID.*?<\/p>/,
    '<p>Guest playtest. This copy does not send game activity or drafts to the game service. A shared link opens a fresh visit to the selected place. Your game progress stays here. Sign-in and publishing are disabled in this preview.</p>')
  .replace('href="/signin-with-chatgpt?return_to=%2F%3Fresume%3D1"','hidden aria-disabled="true"')
assert(html.includes('data-playtest="first-three"')&&!html.includes('/api/loading'))
for(const f of ['game.js','style.css','three-license.txt'])copyFileSync(join('dist',f),join(dest,f))
writeFileSync(join(dest,'index.html'),html)
writeFileSync(join(dest,'robots.txt'),'User-agent: *\nDisallow: /\n')
console.log('Guest playtest prepared')
