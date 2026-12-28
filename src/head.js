import {followSurface} from './human/surface.js'
import { Euler, Matrix4, MathUtils } from 'three'

const rad = Math.PI / 180
const { clamp, smoothstep } = MathUtils

// The player's trunk already batches the face, cap, neck and jacket together.
// The hood ends at .563 and the chin starts below that in trunk space. The upper
// neck ring at .61 turns with the skull while the lower ring stays in the coat.
// Keep the shared NPC material untouched and reuse this transform every frame.
export class PlayerLook {
  rotation = new Euler(0, 0, 0, 'YXZ')
  transform = new Matrix4()

  constructor(trunk) {
    const mesh = trunk.children.find((child) => child.isMesh)
    const material = mesh.material.clone()
    material.onBeforeCompile = (shader) => {
      shader.uniforms.playerLook = { value: this.transform }
      shader.vertexShader =
        'uniform mat4 playerLook;\n' +
        shader.vertexShader
          .replace(
            '#include <beginnormal_vertex>',
            `#include <beginnormal_vertex>
          bool aboveCollar = position.y > 0.568 || (position.y>.535 && uv.y<.8571);
          if (aboveCollar) objectNormal = mat3(playerLook) * objectNormal;`,
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
          if (aboveCollar) {
            vec3 pivot = vec3(0., 0.61, 0.);
            transformed = pivot + mat3(playerLook) * (transformed - pivot);
          }`,
          )
    }
    mesh.material = followSurface(material,mesh.material)
  }

  reset() {
    this.rotation.set(0, 0, 0)
    this.transform.identity()
  }

  update(player, cameraYaw, cameraPitch, overview, dt) {
    if(player.festival?.tracking&&player.weaponAim){
      // Pitch follows the weapon. Yaw follows the shoulder handoff even at low carry.
      const r=this.rotation.setFromQuaternion(player.festival.quaternion,'YXZ')
      const lowered=player.festival.lowered
      r.set(clamp(r.x-lowered,-55*rad,53*rad),player.festival.look,0)
      this.transform.makeRotationFromEuler(r)
      return
    }
    // Camera forward is -Z. The character faces +Z. Resolve the difference
    // before clamping, and relax behind the shoulders instead of flipping sides.
    const trunk = player.trunk.rotation
    const delta = cameraYaw + Math.PI - player.angle - trunk.y
    const relative = Math.atan2(Math.sin(delta), Math.cos(delta))
    const weight = player.action
      ? 0
      : (1 - smoothstep(overview, 0, 0.55)) * (1 - smoothstep(Math.abs(relative), 120 * rad, Math.PI))
    const yaw = weight * clamp(relative, -62 * rad, 62 * rad)
    const pitch = weight * clamp(-cameraPitch - trunk.x, -20 * rad, 25 * rad)
    const r = this.rotation
    const blend = -Math.expm1(-9 * dt)
    const maxTurn = 260 * rad * dt
    r.set(r.x + (pitch - r.x) * blend, r.y + clamp((yaw - r.y) * blend, -maxTurn, maxTurn), 0)
    this.transform.makeRotationFromEuler(r)
  }
}
