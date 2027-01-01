import * as T from 'three'
import { cruiseSpeed, topSpeed } from './sortie.js'

const { smoothstep, lerp, clamp, damp } = T.MathUtils
const { sin, cos } = Math
const V = T.Vector3
const rows = 30,
  folds = 10

// Garnet silk, a pair of ivory bands and the stitching along both rolled edges.
function silk() {
  const width = 64,
    height = 512
  const pixels = new Uint8ClampedArray(width * height * 4)
  let k = 0
  for (let j = 0; j < height; j++) {
    const band = (j >= 426 && j < 431) || (j >= 439 && j < 459)
    for (let i = 0; i < width; i++) {
      const edge = Math.min(i, width - i - 1, height - j - 1)
      const stitch = edge === 2 && (i + j) % 4 < 2
      const weave = ((i + j) % 3 === 0 ? 1.05 : 0.98) + 0.025 * sin(i * 3.2)
      const light = weave * (edge === 0 ? 0.7 : edge === 1 ? 1.16 : 1)
      pixels[k++] = light * (band ? 251 : stitch ? 227 : 183)
      pixels[k++] = light * (band ? 228 : stitch ? 137 : 43)
      pixels[k++] = light * (band ? 186 : stitch ? 87 : 29)
      pixels[k++] = 255
    }
  }
  const map = new T.DataTexture(new Uint8Array(pixels.buffer), width, height)
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  map.needsUpdate = true
  return new T.MeshStandardMaterial({ map, roughness: 0.63, side: T.DoubleSide })
}

export function scoutScarf(pilot) {
  const knot = pilot.userData.scarfKnot
  if (!knot) return () => {}

  // Follow the seat cushion and turtledeck, then hang over the port side.
  // Sample equal lengths so the cloth can lift off without stretching.
  const drape = new T.CatmullRomCurve3([
    new V(...knot),
    new V(0.75, 0.718, 0.083),
    new V(0.83, 0.675, 0.105),
    new V(0.91, 0.582, 0.153),
    new V(0.96, 0.47, 0.22),
    new V(0.987, 0.384, 0.253),
    new V(1.02, 0.281, 0.331),
    new V(1.037, 0.162, 0.39),
    new V(1.04, 0.018, 0.409),
    new V(1.035, -0.07, 0.403),
  ])
  // The option frames stand proud of the skin below the cockpit rim.
  // Carry the drape over the rail, conserving the length of the silk.
  const raised = new T.CatmullRomCurve3(drape.points.map(({ x, y, z }) =>
    new V(x, y, z + 0.091 * (1 - smoothstep(y, 0.19, 0.58))),
  ))
  const step = drape.getLength() / rows
  const geometry = new T.BufferGeometry()
  const points = new T.BufferAttribute(new Float32Array((rows + 1) * (folds + 1) * 3), 3)
  geometry.setAttribute('position', points.setUsage(T.DynamicDrawUsage))
  geometry.boundingSphere = new T.Sphere(new V(), drape.getLength() + 0.1)
  const sections = [],
    uv = [],
    index = []
  for (let i = 0; i <= rows; i++) {
    const u = i / rows
    sections.push({
      rest: drape.getTangentAt(u),
      raised: raised.getTangentAt(u),
      normal: 0.35 + 1.24 * smoothstep(u, 0.25, 0.9),
      spread: 0.016 + 0.041 * smoothstep(u, 0, 0.29),
      free: smoothstep(u, 0.095, 0.68),
      wake: new T.Vector4(0, 0, 0, 0),
    })
    for (let j = 0; j <= folds; j++) {
      uv.push(j / folds, u)
      if (j === folds || i === rows) continue
      const a = i * (folds + 1) + j,
        b = a + folds + 1
      index.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  const cloth = new T.Mesh(geometry, silk())
  cloth.name = 'Lark • flying scarf'
  cloth.position.fromArray(knot)
  cloth.raycast = () => {}
  pilot.add(cloth)

  const tangent = new V(),
    across = new V(),
    normal = new V(),
    centre = new V(),
    p = new V()
  let overRail = false
  function shape() {
    let k = 0
    centre.set(0, 0, 0)
    for (let i = 0; i <= rows; i++) {
      const { rest, raised, spread, free, wake, normal: angle } = sections[i]
      const loft = wake.x,
        u = i / rows
      tangent.set(1, 0.18 + free * wake.y, 0.19 + free * wake.z).normalize()
      tangent.lerp(overRail ? raised : rest, 1 - loft).normalize()
      if (i) centre.addScaledVector(tangent, step)
      // Roll the wide part into the flow. Keep the gathered end tucked at
      // the knot, then let the edges twist and curl out of phase.
      const twist = lerp(angle, -0.86 + free * wake.w, loft * smoothstep(u, 0.04, 0.32))
      across.crossVectors(tangent, normal.set(0, cos(twist), sin(twist))).normalize()
      normal.crossVectors(across, tangent)
      for (let j = 0; j <= folds; j++) {
        const v = (2 * j) / folds - 1
        const pleat = sin(6 * v + 3 * u + free * wake.w) * (0.005 - 0.002 * free)
        const curl = v * v * (0.008 + 0.008 * free * wake.y) + (Math.abs(v) === 1 ? 0.002 : 0)
        p.copy(centre).addScaledVector(across, v * spread)
        p.addScaledVector(normal, pleat + curl).addScaledVector(tangent, v * 0.022 * u * u)
        points.setXYZ(k++, p.x, p.y, p.z)
      }
    }
    points.needsUpdate = true
    geometry.computeVertexNormals()
  }

  const inverse = new T.Quaternion(),
    slip = new V()
  let phase = 0,
    flow = 0
  function settle() {
    phase = flow = 0
    for (const section of sections) section.wake.set(0, 0, 0, 0)
    shape()
  }
  // Each cross section inherits the upstream airflow with a delay.
  // Convect the pressure, two bends and torsion along the material,
  // substepping so even a boost at low FPS can't skip a row.
  function flutter(f, dt) {
    // The deployed hook is already moving through the air before release.
    let air = f.speed
    if (f.phase === 'launch' && !air) air = f.carrierSpeed
    if (f.phase === 'recover') air = lerp(air, f.carrierSpeed, smoothstep(f.time, 0, 1))
    const wind = air * smoothstep(f.lift, 0.45, 0.97) + 4 * f.rpm
    if (!wind && flow < 0.01) {
      if (flow) settle()
      return
    }
    flow = damp(flow, wind, 6, dt)
    const pressure = smoothstep(flow, 0, 42)
    const gust = clamp(flow / cruiseSpeed, 0, topSpeed / cruiseSpeed)
    const travel = (dt * (1.45 + 1.45 * gust)) / step
    const count = Math.ceil(travel)
    slip.copy(f.track).negate().applyQuaternion(inverse.copy(pilot.parent.quaternion).invert())
    const climb = clamp(slip.y, -0.27, 0.27) - 0.09 * f.pitchRate
    const bank = clamp(slip.z, -0.23, 0.23) + 0.1 * f.bankRate
    for (let s = 0; s < count; s++) {
      phase += (dt * (4 + 11 * gust)) / count
      const wave = phase + 0.45 * sin(0.47 * phase)
      sections[0].wake.set(
        pressure,
        climb + gust * (0.34 * sin(wave) + 0.12 * sin(2.17 * phase) + 0.15 * sin(0.38 * phase)),
        bank + gust * (0.21 * cos(0.61 * phase) + 0.08 * cos(1.58 * wave)),
        gust * (0.65 * cos(wave) + 0.34 * sin(0.36 * phase)),
      )
      for (let i = rows; i > 0; i--) {
        sections[i].wake.lerp(sections[i - 1].wake, travel / count)
      }
    }
    shape()
  }
  shape()
  return (f, dt, rail = false) => {
    if (rail !== overRail) {
      overRail = rail
      shape()
    }
    if (!f.active) {
      if (flow) settle()
    } else if (dt > 0 && !f.paused && f.phase !== 'crash') flutter(f, dt)
  }
}
