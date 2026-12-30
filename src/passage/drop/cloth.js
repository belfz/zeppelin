import * as T from 'three'
import { unpin } from './descent.js'
import { clamp, ramp } from '../route.js'

const gores = 24,
  panels = 6,
  rows = 16,
  turn = Math.PI * 2
const directions = Array.from({ length: gores * panels + 1 }, (_, i) => {
  const a = (i / (panels * gores)) * turn
  return { x: Math.cos(a), z: Math.sin(a), lobe: Math.sin((Math.PI * (i % panels)) / panels) }
})

// Four alternating gores repeated around the vent. Stitching and the
// doubled tapes are printed once. Fabric billow is actual geometry.
function silk(colour) {
  const panel = document.createElement('canvas')
  panel.width = 768
  panel.height = 768
  const p = panel.getContext('2d')
  const dye = '#' + colour.toString(16).padStart(6, '0')
  for (let i = 0; i < 4; i++) {
    const x = i * 192
    p.fillStyle = i < 2 ? dye : '#fae9c5'
    p.fillRect(x, 0, 192, 768)
    p.fillStyle = i < 2 ? '#fae9c5' : dye
    p.fillRect(x, 67, 192, 42)
    p.fillRect(x, 127, 192, 9)
    const pleat = p.createLinearGradient(x, 0, x + 192, 0)
    for (const [k, v] of [
      [0, '#2c19004a'],
      [0.12, '#20140013'],
      [0.46, '#fff2dc24'],
      [0.83, '#3726040b'],
      [1, '#29190559'],
    ])
      pleat.addColorStop(k, v)
    p.fillStyle = pleat
    p.fillRect(x, 0, 192, 768)
    p.fillStyle = '#553d327a'
    for (let y = 8; y < 741; y += 89) p.fillRect(x, y, 192, 1.5)
    for (const seam of [x, x + 188]) {
      p.fillStyle = '#f9ddadad'
      p.fillRect(seam, 0, 4, 768)
      p.fillStyle = '#453221a6'
      for (let y = 0; y < 767; y += 7) p.fillRect(seam + 1, y, 1, 4)
    }
  }
  p.fillStyle = '#784b2e'
  p.fillRect(0, 0, 768, 9)
  p.fillRect(0, 758, 768, 10)
  p.fillStyle = '#f6d79d'
  p.fillRect(0, 4, 768, 3)
  for (let i = 0; i < 768; i += 3) {
    p.fillStyle = '#4b392312'
    p.fillRect(i, 0, 1, 768)
    p.fillRect(0, i, 768, 1)
  }
  const map = new T.CanvasTexture(panel)
  map.wrapS = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
function envelope(colour) {
  const n = gores * panels
  const geo = new T.BufferGeometry()
  const position = new T.BufferAttribute(new Float32Array((n + 1) * (rows + 1) * 3), 3).setUsage(
    T.DynamicDrawUsage,
  )
  const indices = [],
    uv = [],
    courses = []
  for (let j = 0; j <= rows; j++) {
    const v = j / rows
    courses.push({
      d: 0.064 + (0.936 * Math.sin(v * 1.41)) / Math.sin(1.41),
      h: (Math.cos(v * 1.41) - Math.cos(1.41)) / (1 - Math.cos(1.41)),
      v,
    })
    for (let i = 0; i <= n; i++) {
      uv.push(i / (panels * 4), v)
      if (j === rows || i === n) continue
      const a = i + j * (n + 1),
        b = a + n + 1
      indices.push(a, a + 1, b, a + 1, b + 1, b)
    }
  }
  geo.setAttribute('position', position)
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.boundingSphere = new T.Sphere(new T.Vector3(), 13)
  const cloth = new T.MeshStandardMaterial({
    map: silk(colour),
    roughness: 0.83,
    metalness: 0,
    side: T.DoubleSide,
  })
  const sail = new T.Mesh(geo, cloth)
  sail.name = 'Vented cargo silk'
  function shape(time, radius, crown, fill) {
    let k = 0
    const flutter = 0.016 + 0.22 * (1 - fill)
    for (const { d, h, v } of courses) {
      const bell = d * radius
      for (const { x, z, lobe } of directions) {
        const ripple = Math.sin(x * 5 + z * 4 + v * 5 - time * 3.1)
        const r = bell * (1 + 0.042 * lobe + flutter * ripple * v)
        const y = crown * (h + lobe * 0.038 * d + 0.48 * ripple * flutter * v)
        position.setXYZ(k++, x * r, y, z * r)
      }
    }
    position.needsUpdate = true
    geo.computeVertexNormals()
    const normal = geo.attributes.normal
    for (let j = 0; j <= rows; j++) {
      const a = j * (n + 1),
        b = a + n
      normal.setXYZ(b, normal.getX(a), normal.getY(a), normal.getZ(a))
    }
  }
  function eye(i, j, p) {
    return p.fromBufferAttribute(position, j * (n + 1) + i * panels)
  }
  return { sail, eye, shape }
}
const up = new T.Vector3(0, 1, 0)
function cordage() {
  const thick = new T.CylinderGeometry(1, 1, 1, 6)
  const tape = new T.MeshStandardMaterial({ color: 0xefdbaf, roughness: 0.93 })
  const cord = new T.InstancedMesh(thick, tape, gores + 32)
  cord.name = 'Shrouds and risers'
  cord.instanceMatrix.setUsage(T.DynamicDrawUsage)
  cord.boundingSphere = new T.Sphere(new T.Vector3(0, 9, 0), 23)
  const q = new T.Quaternion(),
    m = new T.Matrix4(),
    d = new T.Vector3(),
    s = new T.Vector3(),
    p = new T.Vector3()
  function line(a, b, width) {
    d.subVectors(b, a)
    s.set(width, d.length(), width)
    q.setFromUnitVectors(up, d.normalize())
    p.addVectors(a, b).multiplyScalar(0.5)
    cord.setMatrixAt(cord.count++, m.compose(p, q, s))
  }
  return { cord, line }
}
export function canopy(colour) {
  const root = new T.Group()
  const { sail, shape, eye } = envelope(colour)
  const { cord, line } = cordage()
  const pilot = new T.Mesh(
    new T.SphereGeometry(0.52, 20, 10, 0, turn, 0, 1.68),
    new T.MeshStandardMaterial({ color: 0xf9eac6, side: T.DoubleSide, roughness: 0.87 }),
  )
  pilot.name = 'Extraction chute'
  root.add(pilot, sail, cord)
  const a = new T.Vector3(),
    b = new T.Vector3()
  const ends = Array.from({ length: 4 }, () => new T.Vector3())
  function update(f, { radius, stage, span, crown, settle }) {
    const t = f.time
    const fall = 1 - settle
    const spread = clamp(stage * 5, 0, 1)
    sail.visible = stage > 0.003
    shape(t, radius, crown * fall, f.fill)
    sail.position.y = span * fall
    const extraction = ramp(unpin, 1.32, t)
    pilot.scale.setScalar(extraction * (1 - 0.83 * ramp(3.1, 4.2, t)) * fall)
    pilot.position.set(
      0.34 * Math.sin(5.5 * t) * extraction,
      span * fall + crown * fall + 1.6 * pilot.scale.y,
      0.17 * Math.cos(4.4 * t) * extraction,
    )
    cord.count = 0
    for (let j = 0; j < 4; j++) {
      const x = j === 0 || j === 3 ? 1 : -1,
        z = j < 2 ? 1 : -1
      const p = ends[j]
      a.set(0.584 * x, 0, 0.402 * z)
      p.set(0.36 * x, 1.2 * spread, 0.31 * z)
      line(a, p, 0.032)
    }
    for (let i = 0; i < gores; i++) {
      eye(i, rows, b).add(sail.position)
      line(ends[Math.floor((i * 4) / gores)], b, 0.016)
      // Vent webbing and leader of the smaller extraction parachute.
      if (i % 3 === 0) {
        eye(i, 0, a).add(sail.position)
        b.set(0, sail.position.y + crown * fall + 0.03, 0)
        line(a, b, 0.012)
        if (i % 6 === 0) {
          a.set(Math.cos((i * turn) / gores), 0, Math.sin((i * turn) / gores))
            .multiplyScalar(0.5 * pilot.scale.y)
            .add(pilot.position)
          line(a, b, 0.011)
        }
      }
    }
    cord.instanceMatrix.needsUpdate = true
  }
  function dispose() {
    cord.dispose()
    sail.material.map.dispose()
    for (const part of [pilot, sail, cord]) {
      part.material.dispose()
      part.geometry.dispose()
    }
  }
  return { root, update, dispose }
}
