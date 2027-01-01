import * as T from 'three'
import { carrierSpeed, cruiseSpeed } from './sortie.js'

// A repeating volume in the air mass, independent of the ship-fixed panorama.
// Billboards use a single procedural, soft-edged cloud texture.
export function slipstream(ship) {
  const field = new T.Group()
  ship.add(field)
  field.visible = false
  let seed = 233
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  // Multiple asymmetric noise profiles, feathered at the edges. Varying
  // depth and the darker base help the wisps read against the alpine layer.
  function wisp() {
    const n = 256,
      data = new Uint8Array(n * n * 4)
    const grid = Float32Array.from({ length: 128 * 128 }, () => random())
    const at = (x, y) => grid[(x & 127) + 128 * (y & 127)]
    const mix = T.MathUtils.lerp
    function noise(x, y) {
      const i = Math.floor(x),
        j = Math.floor(y)
      const u = T.MathUtils.smoothstep(x - i, 0, 1),
        v = T.MathUtils.smoothstep(y - j, 0, 1)
      return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v)
    }
    for (let i = 0; i < n * n; i++) {
      const u = (i % n) / n,
        v = Math.floor(i / n) / n
      let f = 0
      for (let j = 1; j <= 32; j *= 2) f += noise(5 * u * j, 3 * v * j) / j
      const depth = f - 2.85 * ((u - 0.5) ** 2 + 1.16 * (v - 0.5) ** 2)
      const shade = Math.min(255, 154 + v * 113 + f * 21)
      data.set(
        [
          shade - 8,
          shade - 4,
          Math.min(255, shade + 9),
          185 * T.MathUtils.smoothstep(depth, 0.68, 1.45) * Math.sin(u * Math.PI) * Math.sin(v * Math.PI),
        ],
        i * 4,
      )
    }
    const map = new T.DataTexture(data, n, n)
    map.colorSpace = T.SRGBColorSpace
    map.magFilter = map.minFilter = T.LinearFilter
    map.needsUpdate = true
    return map
  }
  const maps = Array.from({ length: 5 }, wisp)
  const banks = Array.from({ length: 96 }, (_, i) => {
    const map = maps[i % maps.length]
    const sprite = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false }))
    sprite.raycast = () => {}
    const size = 145 + random() * 320
    sprite.scale.set(size, size * (0.32 + random() * 0.32), 1)
    field.add(sprite)
    return {
      sprite,
      origin: new T.Vector3((random() - 0.5) * 1700, (random() - 0.5) * 870, (random() - 0.5) * 1700),
    }
  })
  const pos = new T.BufferAttribute(new Float32Array(240 * 6), 3)
  const gust = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ transparent: true, depthWrite: false }),
  )
  gust.geometry.setAttribute('position', pos)
  gust.frustumCulled = false
  gust.raycast = () => {}
  field.add(gust)
  const motes = Array.from({ length: 240 }, () => new T.Vector3(random() * 95, random() * 95, random() * 95))
  const cycle = (x, w) => x - w * Math.round(x / w)
  const eye = new T.Vector3(), track = new T.Vector3(), up = new T.Vector3()
  function update(flight, camera, day) {
    field.visible = flight.active
    if (!field.visible) return
    // Keep vertices within metres of the camera. In Freight, wrap in
    // chart space so a turn of the distant carrier cannot sweep the
    // entire cloud layer across the pilot's view.
    field.position.copy(camera.position)
    field.quaternion.identity()
    eye.copy(camera.position)
    track.copy(flight.track)
    const run = flight.campaign
    if (run) {
      const { toChart } = flight.carrier
      field.quaternion.copy(toChart).invert()
      eye.applyQuaternion(toChart)
      eye.x -= run.ship.s
      eye.y += run.ship.altitude
      eye.z -= run.ship.t
      track.applyQuaternion(toChart)
    } else eye.x -= flight.elapsed * carrierSpeed
    // Camera-facing sprites would otherwise bank with the pilot. Project
    // world up into the screen so the near clouds follow the distant horizon.
    up.set(0, 1, 0).applyQuaternion(field.quaternion).transformDirection(camera.matrixWorldInverse)
    const horizon = -Math.atan2(up.x, up.y)
    for (const { sprite, origin } of banks) {
      const x = cycle(origin.x - eye.x, 1700),
        y = cycle(origin.y - eye.y, 870),
        z = cycle(origin.z - eye.z, 1700)
      sprite.position.set(x, y, z)
      const dist = Math.hypot(x, y, z)
      sprite.visible = dist > 60 && dist < 810 && flight.lift > 0.45
      if (!sprite.visible) continue
      sprite.material.rotation = horizon
      sprite.material.opacity =
        0.78 *
        T.MathUtils.smoothstep(dist, 60, 205) *
        (1 - T.MathUtils.smoothstep(dist, 540, 810)) *
        T.MathUtils.smoothstep(flight.lift, 0.45, 0.95)
      if (run) {
        const height = y + eye.y
        const ground = run.terrain.elevation(-eye.x - x, -eye.z - z)
        sprite.material.opacity *=
          T.MathUtils.smoothstep(height - ground, 140, 320) *
          (1 - T.MathUtils.smoothstep(height, 4050, 4450))
        sprite.visible = sprite.material.opacity > 0
      }
      sprite.material.color.setScalar(0.016 + 0.96 * day)
    }
    const length = 0.32 + Math.max(0, flight.speed - cruiseSpeed) * 0.05
    gust.material.opacity = (0.052 + 0.14 * day) * flight.rpm
    motes.forEach((v, i) => {
      const x = cycle(v.x - eye.x, 95),
        y = cycle(v.y - eye.y, 95),
        z = cycle(v.z - eye.z, 95)
      pos.setXYZ(2 * i, x, y, z)
      pos.setXYZ(2 * i + 1, x - track.x * length, y - track.y * length, z - track.z * length)
    })
    pos.needsUpdate = true
  }
  return { update, gust, cloud: banks[0].sprite }
}
