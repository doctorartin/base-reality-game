// Quay Studio 1. The model cannot supply its own spawn, collision or bounds.
import { Invalid, template, verifyRoute } from './quay-profile.js'
export const studioLimit = 2 * 1024 * 1024
const require = (v) => { if (!v) throw new Invalid('placement') }
const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b)

export function studioProfile(design) {
  const {profile,paving,wall,metal,entranceZ:z,plaque,provenance,fixtures} = design
  require(profile === 'quay-studio/1' && ['warm-limestone','cool-granite'].includes(paving))
  require(['harbour-brick','sand-brick'].includes(wall) && ['verdigris','iron'].includes(metal))
  require([49,55,61].includes(z) && ['Börshuset',''].includes(plaque))
  require(equal(provenance,{shell:'preview',bank:'schematic',details:'inferred',sign:plaque?'geographic':'omitted'}))
  require(equal(design,{profile,paving,wall,metal,entranceZ:z,plaque,provenance,fixtures}))
  require(Array.isArray(fixtures) && fixtures.length<=18)
  const dims={lamp:[.52,.52,4.3],bench:[2.2,.76,1],bin:[.57,.57,1],rack:[2.28,1.44,.86],planter:[2,1,1.46]}
  const seen = new Set()
  let pots=0
  const barriers = fixtures.map(row=>{
    require(Array.isArray(row) && row.length===4)
    const [kind,x,u,angle]=row
    require(typeof kind==='string' && Object.hasOwn(dims,kind) && [0,90,180,270].includes(angle))
    require(Number.isInteger(x) && Number.isInteger(u) && !seen.has(x+'/'+u))
    require((x===-31 && [42,48,54,60,66,72].includes(u) && Math.abs(u-z)>=4) ||
      (u===84 && x>=-40 && x<=56 && (x+40)%6===0))
    seen.add(x+'/'+u)
    if(kind==='planter')require(++pots<=5)
    const [w,d,h]=dims[kind]
    return angle%180 ? {x,z:u,w:d,d:w,h} : {x,z:u,w,d,h}
  })
  barriers.push({x:-27.21,z:55,w:.42,d:35.8,h:4.4},{x:-27.32,z,w:.64,d:3.92,h:3.8},
                {x:18,z:78.18,w:56,d:.36,h:6})
  const scene=structuredClone(template)
  scene.features[2].height=6
  verifyRoute(scene,barriers)
  return {scene,barriers}
}

export async function sha(bytes) {
  const hash=await crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')
}
