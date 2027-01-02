import * as T from 'three'
import { bench, brass, ebony, ivory, steel } from './hardware.js'
import { ramp } from './route.js'

// Keep the target and its lamps aligned with the actual timber platform.
export function receivingStage({ x, y, z }, lighting) {
  const lamps = new T.MeshBasicMaterial({ toneMapped: false })
  const pad = bench('Freight_stage_target', { lens: lamps })
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      pad.box([sx * 0.836, 0.009, sz * 0.82], [0.438, 0.009, 0.058], ivory, 'lens')
      pad.box([sx * 1.026, 0.009, sz * 0.656], [0.058, 0.009, 0.36], ivory, 'lens')
    }
    // A caged signal on each side stays visible past even the tall drums.
    const u = sx * 1.8,
      v = -sx * 0.75
    const section = (a, b, radius, colour, finish = 'alloy') =>
      pad.rod([u, a, v], [u, b, v], radius, colour, finish, 16)
    section(0, 0.068, 0.158, ebony)
    section(0.068, 0.12, 0.118, steel)
    section(0.12, 0.71, 0.055, ebony)
    for (const h of [0.16, 0.56]) section(h, h + 0.065, 0.059, brass)
    section(0.67, 0.73, 0.128, brass)
    section(0.73, 0.94, 0.095, ivory, 'lens')
    section(0.94, 0.98, 0.128, brass)
    section(0.98, 1.02, 0.089, ebony)
    for (const a of [-0.079, 0.079]) {
      for (const b of [-0.079, 0.079])
        pad.rod([u + a, 0.73, v + b], [u + a, 0.94, v + b], 0.009, ebony, 'alloy', 6)
    }
  }
  const root = pad.finish()
  root.position.set(x - 125, z, -y)
  lighting.prepare(root)

  // Soften the contact at the skid feet as the crew lets go of the sling.
  const patch = new T.PlaneGeometry(2.34, 1.83, 5, 5)
  const colours = []
  for (let i = 0; i < patch.attributes.uv.count; i++) {
    const u = patch.attributes.uv.getX(i),
      v = patch.attributes.uv.getY(i)
    colours.push(0, 0, 0, u > 0 && u < 1 && v > 0 && v < 1 ? 1 : 0)
  }
  patch.setAttribute('color', new T.Float32BufferAttribute(colours, 4))
  const shade = new T.Mesh(
    patch,
    new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
  )
  shade.rotation.x = -Math.PI / 2
  shade.position.y = 0.004
  root.add(shade)
  function show(p, below) {
    // Outside, give the crane's existing work-light slot to the lamp on
    // the lip of the opening. The hull shields the load from the sun.
    if (below) {
      const lamp = lighting.craneLamp
      lamp.set(x - 125 - 1.32, z + 3.8, -y - 1.12, lamp.w)
    }
    const clear = ramp(z, z + 1.7, p.z)
    shade.material.opacity = 0.5 * (1 - clear)
    lamps.color.setHex(p.z <= z + 0.001 ? 0x74ffce : 0x74dfff)
  }
  return { root, show }
}
