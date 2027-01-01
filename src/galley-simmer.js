import { Quaternion, Vector3 } from 'three'
import { galleySound } from './galley-sound.js'
import { duration, knocks, simmerTake } from './simmer-sound.js'
import { steamWisps } from './simmer-steam.js'

// The rack in scripts/galley.py batches both lids with the shelf fittings.
// Animate just the metal and ebonite in each lid's volume, keeping
// the original draw calls, vertex shade, normals and shared depth buffers.
function lid(rack, ambience, x, z, height, radius) {
  const centre = new Vector3(x - 125, -18.88 + 1.003 + height, -z)
  const tip = centre.clone()
  tip.y += 0.068
  const moving = []
  const v = new Vector3()
  for (const mesh of rack.children) {
    if (!['Polished aluminium', 'Ebonite'].includes(mesh.material.name)) continue
    const { position, normal } = mesh.geometry.attributes
    const indices = []
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).sub(centre)
      if (v.y >= -0.0001 && v.y <= 0.077 && Math.hypot(v.x, v.z) < radius + 0.007) indices.push(i)
    }
    moving.push({ position, normal, indices, points: position.clone(), normals: normal.clone() })
  }
  const rotation = new Quaternion()
  let displaced = false
  function rock(knock, t) {
    if (!knock && !displaced) return
    displaced = !!knock
    let lift = 0
    if (knock) {
      const { at, from, angle, force } = knock
      lift = 0.008 * force * Math.sin(Math.PI * (t - from) / (at - from))
      // Pivot at the opposite lip so neither edge passes through the pot.
      rotation.setFromAxisAngle(v.set(-Math.cos(angle), 0, Math.sin(angle)), lift / (radius + 0.006))
    } else rotation.identity()
    for (const { position, normal, indices, points, normals } of moving) {
      for (const i of indices) {
        v.fromBufferAttribute(points, i).sub(centre).applyQuaternion(rotation).add(centre)
        position.setXYZ(i, v.x, v.y + lift, v.z)
        v.fromBufferAttribute(normals, i).applyQuaternion(rotation)
        normal.setXYZ(i, v.x, v.y, v.z)
      }
      position.needsUpdate = normal.needsUpdate = true
    }
  }
  const sound = galleySound(ambience, (ctx) => simmerTake(ctx, radius))
  return { centre, tip, radius, rock, sound }
}

export function galleySimmer(ship, ambience, circuits) {
  const rack = ship.getObjectByName('Galley_copper_and_saucepan_rack')
  const pots = [
    lid(rack, ambience, 88.18, 5.37, 0.273, 0.183),
    lid(rack, ambience, 89.2, 4.849, 0.142, 0.151),
  ]
  const steam = steamWisps()
  steam.position.copy(pots[0].centre)
  steam.layers.mask = rack.children[0].layers.mask
  rack.add(steam)
  const { seconds, radius, lightLevel } = steam.material.uniforms
  const look = new Vector3()
  const aim = new Vector3()
  let current = null

  function focus(camera, walk) {
    if (current || walk.level !== 'galley' || walk.air) return null
    // Stay in front of the range, clear of the tall cold cupboard.
    if (camera.position.x < 87.62 - 125 || camera.position.x > 89.76 - 125) return null
    camera.getWorldDirection(look)
    for (const pot of pots) {
      aim.subVectors(pot.centre, camera.position)
      if (aim.lengthSq() > 2.45 ** 2 || aim.dot(look) <= 0) continue
      if (aim.cross(look).length() > pot.radius + 0.087) continue
      return {
        position: pot.tip,
        label: 'Bring to a simmer',
        use() {
          if (current) return false
          current = pot
          seconds.value = 0
          radius.value = pot.radius
          steam.position.copy(pot.centre)
          steam.visible = true
          return true
        },
      }
    }
    return null
  }

  function reset() {
    if (!current) return
    current.rock(null)
    current.sound.stop()
    current = null
    steam.visible = false
  }

  function update(dt, camera, interior) {
    if (!current) return
    seconds.value += dt
    const elapsed = seconds.value
    if (elapsed >= duration) return reset()
    lightLevel.value = circuits.level('galley')
    if (dt) current.rock(knocks.find((k) => elapsed >= k.from && elapsed < k.at), elapsed)
    if (interior) current.sound.update(dt, camera, current.centre, elapsed)
    else current.sound.stop()
  }

  return { focus, update, reset, get active() { return !!current } }
}
