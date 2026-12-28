import * as T from 'three'

// Signed azimuth from the bow. At a sector boundary the adjacent fields meet.
export function inSector(sector, degrees) {
  switch (sector) {
    case 'bow':
      return Math.abs(degrees) <= 110
    case 'stern':
      return Math.abs(degrees) >= 110
    case 'port':
      return degrees <= 0 && degrees >= -110
    case 'starboard':
      return degrees >= 0 && degrees <= 110
    default:
      throw Error('Unknown sector ' + sector)
  }
}

export function runningLights(ship) {
  // A small depth-tested point spread keeps subpixel lenses visible in orbit.
  const data = new Uint8Array(64 * 64 * 4)
  for (let i = 0; i < 4096; i++) {
    const r = Math.hypot((i % 64) - 31.5, (i >> 6) - 31.5) / 32
    data.set([255, 255, 255, 255 * Math.min(1, Math.exp(-r * r * 85) + 0.49 * Math.exp(-r * r * 6))], 4 * i)
  }
  const map = new T.DataTexture(data, 64, 64)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  const lights = ship.children
    .filter((n) => n.userData.sector)
    .map((lens) => {
      const glow = new T.Sprite(
        new T.SpriteMaterial({
          map,
          color: lens.material.emissive,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      )
      glow.raycast = () => {} // Optical effect has no physical surface.
      lens.add(glow)
      return { lens, glow }
    })
  const eye = new T.Vector3()
  return (camera, mode, elevation) => {
    ship.worldToLocal(eye.copy(camera.position))
    const bearing = T.MathUtils.radToDeg(Math.atan2(-eye.z, -eye.x))
    const night = 1 - T.MathUtils.smoothstep(elevation, -5, 4)
    for (const { lens, glow } of lights) {
      const power = inSector(lens.userData.sector, bearing) ? night : 0
      lens.material.emissiveIntensity = 3 * power
      glow.visible = mode !== 'interior' && power > 0
      if (!glow.visible) continue
      glow.material.opacity = power
      glow.position.subVectors(eye, lens.position).setLength(0.16)
      glow.scale.setScalar(Math.max(0.68, eye.distanceTo(lens.position) * 0.026))
    }
  }
}
