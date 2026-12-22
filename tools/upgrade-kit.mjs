import {detailGuide,detailFiles,detailPython} from '../src/detail-kit.js'
import {pack,meshGuide,artFiles} from '../src/mesh-kit.js'
import {spawnSync} from 'node:child_process'
const r=spawnSync('python',['tools/upgrade-kit.py'],{input:JSON.stringify({detailGuide,detailFiles,detailPython,pack,meshGuide,artFiles}),encoding:'utf8'})
console.log(r.stdout)
if(r.status)throw Error(r.stderr)
