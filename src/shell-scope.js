import fixture from './shell-scope.json' with {type:'json'}
import archive from './shell-scope-kit.json' with {type:'json'}
import {blockFiles} from './kit-names.js'

export const shellScope=fixture.scope
export const shellUnit={
  id:shellScope.blockId,
  label:fixture.label,
  corners:fixture.ringXZ,
  center:fixture.spawnXZ,
  ground:fixture.ground,
  neighbors:fixture.neighbors,
  context:fixture.context,
  contextWalls:fixture.contextWalls,
  atticLights:true,
  viewYaw:fixture.viewYaw,
  lines:[],
  shellScope,
  files:blockFiles(fixture.label),
  kit:archive.kit,
  prompt:archive.prompt
}
export const shellQAEnabled=search=>new URLSearchParams(search).get('qa')==='exterior-shell'
