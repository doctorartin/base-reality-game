import {DataTexture,LinearFilter,LinearMipmapLinearFilter,SRGBColorSpace} from 'three'

// Phone browsers may discard accelerated canvas backings during app switches.
// Snapshot once while painting. Three can upload the same bytes after context
// restoration without sampling an evicted canvas or repainting on every frame.
export function painted(ctx,flipY=true){
  const {width,height}=ctx.canvas
  const pixels=ctx.getImageData(0,0,width,height).data
  const texture=new DataTexture(new Uint8Array(pixels.buffer,pixels.byteOffset,pixels.byteLength),width,height)
  texture.flipY=flipY
  texture.generateMipmaps=true
  texture.minFilter=LinearMipmapLinearFilter
  texture.magFilter=LinearFilter
  texture.colorSpace=SRGBColorSpace
  texture.needsUpdate=true
  return texture
}
