// Make a single offline checker out of the SAME live imports. No renderer,
// server, actor controller, asset data or credentials in this dependency cone.
import {buildSync} from 'esbuild'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../..',import.meta.url))
const result=buildSync({absWorkingDir:root,entryPoints:['src/creator/contract.js'],
  bundle:true,format:'esm',target:'es2022',write:false,metafile:true,charset:'utf8'})
const reviewed=new Set(['src/creator/contract.js','src/creator/city-safety.js','src/creator/quality.js','src/creator/fixtures.js','src/creator/public-art.js','src/creator/mesh-finishes.js','src/creator/construction.js','src/creator/window-rows.js','src/creator/directions.js','src/rooms/level-plan.js',
  ...['line-range','coast','catalog','placement','counter-plan','creator-routes'].map(k=>'src/play/'+k+'.js')])
for(const part of Object.keys(result.metafile.inputs))
  if(!reviewed.has(part))throw Error('Review portable checker dependency '+part)
export const portable=result.outputFiles[0].text
if(process.argv[1]===fileURLToPath(import.meta.url))process.stdout.write(portable)
