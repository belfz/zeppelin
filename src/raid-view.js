import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const V = T.Vector3
const tau = Math.PI * 2

// Shrike twin-boom interceptor. One vertex-coloured mesh per pirate, with
// a separate spinning propeller and a swept disc behind the gunmetal spinner.
function shrike() {
  const parts = []
  const slate = 0x41464a,
    charcoal = 0x26292c,
    pewter = 0x63696c,
    steel = 0x889498
  function part(g, colour, x, y, z, angle = 0) {
    g.rotateY(angle).translate(x, y, z)
    const rgb = new T.Color(colour)
    const count = g.attributes.position.count
    const colours = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) rgb.toArray(colours, 3 * i)
    g.setAttribute('color', new T.BufferAttribute(colours, 3))
    parts.push(g.toNonIndexed())
  }
  function body(x, y, z, a, b, c, m) {
    part(new T.SphereGeometry(1, 20, 12).scale(a, b, c), m, x, y, z)
  }
  function box(x, y, z, a, b, c, m, r) {
    part(new T.BoxGeometry(a, b, c), m, x, y, z, r)
  }
  function drum(x, y, z, a, b, length, m) {
    part(new T.CylinderGeometry(a, b, length, 20).rotateZ(Math.PI / 2), m, x, y, z)
  }
  function wing(x, y, z, span, root, tip, sweep, colour) {
    const g = new T.BoxGeometry(1, 1, 1)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const t = p.getZ(i) + 0.5
      p.setXYZ(
        i,
        p.getX(i) * T.MathUtils.lerp(root, tip, t) + sweep * t,
        p.getY(i) * (0.26 - 0.16 * t) + 0.47 * t,
        span * t,
      )
    }
    g.computeVertexNormals()
    part(g, colour, x, y, z)
  }
  body(-0.7, 0, 0, 3.8, 0.87, 0.79, slate)
  body(-0.4, 0.65, 0, 1.48, 0.65, 0.56, 0x3e555f)
  for (const x of [-1.12, -0.2, 0.46]) body(x, 0.69, 0, 0.068, 0.65 - 0.11 * Math.abs(x), 0.58, slate)
  drum(-3.29, 0, 0, 0.9, 0.91, 1.12, charcoal)
  drum(-3.83, 0, 0, 0.94, 0.94, 0.21, pewter)
  drum(-3.96, 0, 0, 0.79, 0.79, 0.16, slate)
  body(-4.18, 0, 0, 0.63, 0.4, 0.4, pewter)
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12
    drum(-3.91, 0.54 * Math.cos(a), 0.54 * Math.sin(a), 0.14, 0.17, 0.34, steel)
  }
  for (const s of [-1, 1]) {
    // Each outer wing has a scalloped pewter tip and a two-bar recognition stripe.
    const n = parts.length
    wing(-0.3, 0, 0, 6.65, 3.2, 1.13, 1.26, slate)
    wing(0.96, 0.41, 6.6, 1.12, 1.2, 0.52, 0.33, pewter)
    for (const z of [4.75, 5.36]) box(-0.3 + z * 0.19, 0.07 * z, z, 3.22 - z * 0.3, 0.22, 0.29, charcoal)
    if (s < 0)
      for (const g of parts.slice(n)) {
        g.scale(1, 1, -1)
        // Double-sided material handles the reflected wing.
      }
    const z = 2.43 * s
    drum(1.37, 0.15, z, 0.48, 0.15, 6.74, slate)
    drum(-1.86, 0.15, z, 0.47, 0.47, 0.38, pewter)
    drum(-2.39, 0.15, z, 0.084, 0.084, 0.96, steel)
    for (let i = 0; i < 5; i++) box(-1.32 + i * 0.17, 0.59, z, 0.077, 0.08, 0.28, steel)
    body(4.23, 0.69, z, 0.84, 1.61, 0.12, charcoal)
    box(4.36, 1.54, z, 1.38, 0.21, 0.26, pewter)
    box(4.36, 1.17, z, 1.53, 0.1, 0.26, slate)
    body(4.23, 0.17, z, 1.16, 0.11, 1.57, slate)
    // Ivory death's head on the rudders.
    for (const side of [-1, 1]) {
      const face = z + side * 0.124
      body(4.24, 0.79, face, 0.39, 0.36, 0.019, 0xffefd0)
      box(4.24, 0.5, face, 0.34, 0.21, 0.034, 0xffefd0)
      for (const dx of [-0.135, 0.135]) body(4.24 + dx, 0.8, face + side * 0.02, 0.101, 0.11, 0.017, 0x111315)
    }
    for (let i = 0; i < 4; i++) drum(-2.44 + i * 0.22, -0.1, s * 0.79, 0.09, 0.08, 0.19, steel)
  }
  box(4.19, 0.16, 0, 1.11, 0.15, 4.9, charcoal)
  const geometry = mergeGeometries(parts)
  geometry.computeVertexNormals()
  const mesh = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.47,
      metalness: 0.26,
      side: T.DoubleSide,
      emissive: 0xff4a0b,
      emissiveIntensity: 0,
    }),
  )
  const prop = new T.Group()
  prop.position.x = -4.06
  mesh.add(prop)
  const blade = new T.SphereGeometry(1, 8, 6).scale(0.06, 1.94, 0.15)
  for (let i = 0; i < 2; i++) {
    const vane = new T.Mesh(
      blade,
      new T.MeshBasicMaterial({ color: 0x22242a, transparent: true, opacity: 0.48 }),
    )
    vane.rotation.x = (i * Math.PI) / 2
    prop.add(vane)
  }
  const disc = new T.Mesh(
    new T.RingGeometry(0.41, 1.95, 40),
    new T.MeshBasicMaterial({
      color: 0xffdaa4,
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  disc.rotation.y = Math.PI / 2
  prop.add(disc)
  return mesh
}

// Shared, bounded billboard pools. Luminous cores and sooty plumes need
// different blending, but no extra scene lights during ordinary flight.
function plume(fire) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  for (let i = 0; i < 55; i++) {
    const a = i * 2.4,
      r = 34 * Math.sin(i * 12.01),
      x = 64 + Math.cos(a) * r,
      y = 64 + Math.sin(a) * r
    const g = ctx.createRadialGradient(x, y, 0, x, y, 15 + 12 * Math.sin(i * 0.65))
    g.addColorStop(0, fire ? '#fffbd9df' : '#ffffff98')
    g.addColorStop(0.52, fire ? '#ff8b1e83' : '#eeeef04e')
    g.addColorStop(1, fire ? '#ec310000' : '#aaaaaa00')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const material = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    blending: fire ? T.AdditiveBlending : T.NormalBlending,
  })
  const batch = new T.InstancedMesh(new T.PlaneGeometry(), material, 420)
  const rgb = new T.InstancedBufferAttribute(new Float32Array(420 * 3), 3)
  batch.instanceColor = rgb
  // Three uses RGB for instanceColor, so supply particle alpha independently.
  batch.geometry.setAttribute('fade', new T.InstancedBufferAttribute(new Float32Array(420), 1))
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float fade; varying float opacityK;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nopacityK=fade;')
    shader.fragmentShader =
      'varying float opacityK;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'diffuseColor.a *= opacityK;\n#include <opaque_fragment>',
      )
  }
  batch.frustumCulled = false
  batch.renderOrder = fire ? 4 : 3
  const dummy = new T.Object3D(),
    colour = new T.Color()
  batch.count = 0
  return {
    batch,
    puff(camera, x, y, z, size, tint, alpha, spin, stretch = 1) {
      if (batch.count >= 420 || alpha <= 0) return
      const i = batch.count++
      dummy.position.set(x, y, z)
      dummy.scale.set(size, size * stretch, 1)
      dummy.quaternion.copy(camera.quaternion)
      dummy.rotateZ(spin)
      dummy.updateMatrix()
      batch.setMatrixAt(i, dummy.matrix)
      colour.set(tint)
      rgb.setXYZ(i, colour.r, colour.g, colour.b)
      batch.geometry.attributes.fade.setX(i, alpha)
    },
    flush() {
      batch.instanceMatrix.needsUpdate = rgb.needsUpdate = batch.geometry.attributes.fade.needsUpdate = true
    },
  }
}

export function raidView(scene) {
  const group = new T.Group()
  scene.add(group)
  const template = shrike()
  const planes = Array.from({ length: 5 }, () => {
    const mesh = template.clone()
    mesh.material = template.material.clone()
    group.add(mesh)
    return mesh
  })
  const smoke = plume(false),
    flames = plume(true)
  const lines = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), 64)
  lines.frustumCulled = false
  group.add(lines, smoke.batch, flames.batch)
  const from = new V(),
    to = new V(),
    helper = new T.Object3D(),
    colour = new T.Color()
  const trails = []
  function reset() {
    group.visible = false
    trails.length = 0
  }
  function draw(raid, camera, dt) {
    group.visible = true
    const t = raid.elapsed
    lines.count = smoke.batch.count = flames.batch.count = 0
    for (const mesh of planes) mesh.visible = false
    for (const p of raid.planes) {
      const mesh = planes[p.id]
      if (p.fall > 2.9) continue
      mesh.visible = true
      mesh.position.copy(p.position)
      mesh.rotation.set(
        -p.bank,
        -Math.atan2(-p.heading.z, -p.heading.x),
        -Math.asin(p.heading.y) + p.fall * 0.44,
        'YZX',
      )
      mesh.children[0].rotation.x = t * 143
      mesh.material.emissiveIntensity = p.hit > 0 ? 0.5 : 0
      const smoking = p.hp <= p.maxHp / 2 && dt && raid.state !== 'burning'
      if (smoking && (!p.lastSmoke || t - p.lastSmoke > (raid.rifle ? 0.015 : 0.054))) {
        // The faster passes cover several metres between frames. Sample
        // that distance at simulation frequency, even on a 30 Hz display.
        // Bound catch-up after a stall. Two trails need at most 302 sprites.
        const steps = raid.rifle && p.lastSmoke ? Math.min(6, Math.round((t - p.lastSmoke) * 60)) : 1
        for (let j = steps - 1; j >= 0; j--) {
          const at = p.position.clone().addScaledVector(p.velocity, -j / 60)
          trails.push({ at, time: t - j / 60 })
        }
        p.lastSmoke = t
      }
      if (!p.hp && p.fall < 0.83) {
        const { x, y, z } = p.position
        for (let i = 0; i < 12; i++) {
          const r = p.fall * 17,
            a = i * 2.4
          flames.puff(
            camera,
            x + r * Math.cos(a),
            y + r * Math.sin(a),
            z + Math.cos(i) * r,
            11 + r,
            0xffb03e,
            1 - p.fall / 0.83,
            a,
          )
        }
      }
    }
    for (let i = trails.length - 1; i >= 0; i--) {
      const { at, time } = trails[i],
        age = t - time
      if (age > 2.5) {
        trails.splice(i, 1)
        continue
      }
      // The exhaust expands and loses density in the slipstream. Use
      // emission time to keep eddies stable when older particles expire.
      const drift = raid.rifle ? age : 0
      smoke.puff(
        camera,
        at.x + age * (raid.airspeed ?? 30),
        at.y + age * 3 + drift * Math.sin(time * 8),
        at.z + drift * Math.cos(time * 6),
        raid.rifle ? (4.6 + age * 7) * (1 + 0.12 * Math.cos(time * 21)) : 3 + age * 6,
        0x27232a,
        raid.rifle ? 0.62 * (1 - age / 2.5) ** 2 / (1 + age) : 0.86 - age * 0.34,
        age + time * 143,
      )
    }
    // Let the slipstream pull the puff away from the open window. Keep
    // it at the point of discharge as the player pans with the target.
    if (raid.discharge && t - raid.firedAt < 0.46) {
      const { x, y, z } = raid.discharge
      const age = t - raid.firedAt
      for (let i = 0; i < 3; i++) {
        const drift = age * (0.7 + i * 0.2)
        smoke.puff(
          camera,
          x + drift * raid.airspeed * 0.12,
          y + drift * 0.52,
          z + Math.sign(z) * (i * 0.064 + drift),
          0.11 + 1.5 * drift,
          0xbec5ce,
          0.16 * (1 - age / 0.46) ** 2,
          i * 1.9 + drift,
        )
      }
    }
    for (const b of raid.tracers) {
      if (lines.count >= 64) break
      const u = b.age / 0.17
      from.lerpVectors(b.from, b.to, Math.max(0, u * 1.35 - 0.31))
      to.lerpVectors(b.from, b.to, Math.min(1, u * 1.35 + 0.03))
      helper.position.lerpVectors(from, to, 0.5)
      helper.lookAt(to)
      const width = Math.max(
        raid.rifle && b.friendly ? 0.009 : 0.052,
        0.0017 * camera.position.distanceTo(helper.position),
      )
      helper.scale.set(width, width, from.distanceTo(to))
      helper.updateMatrix()
      lines.setMatrixAt(lines.count, helper.matrix)
      lines.setColorAt(lines.count++, colour.set(b.friendly ? 0xffef9d : 0xff7142).multiplyScalar(2))
      const source = b.from
      if (b.age < 0.057 && !(b.friendly && raid.rifle))
        flames.puff(camera, source.x, source.y, source.z, b.friendly ? 1.55 : 4, 0xffbf57, 1, 0)
      if (b.hull && b.age > 0.08) flames.puff(camera, b.to.x, b.to.y, b.to.z, 3, 0xff8a42, 1, u)
    }
    lines.instanceMatrix.needsUpdate = true
    if (lines.instanceColor) lines.instanceColor.needsUpdate = true
    if (raid.state === 'burning') {
      const age = raid.ending
      for (let i = 0; i < 260; i++) {
        const x = 48 - ((i * 37) % 164) + Math.sin(i) * 7
        const elapsed = age - Math.abs(x - 42) / 35
        if (elapsed < 0) continue
        const k = (i * 0.618 + elapsed * 0.73) % 1,
          a = i * 2.401
        const r = raid.nav.hull[Math.round(x + 125)]
        const y = r * Math.cos(a),
          z = r * Math.sin(a)
        const size = Math.min(1, elapsed * 2) * (24 + 12 * Math.sin(i))
        flames.puff(
          camera,
          x + 18 * k,
          y + 16 * k,
          z * (1 + k * 0.7),
          size * (1 - k * 0.6),
          0xff8f25,
          1 - k,
          k - 0.45,
          1.8,
        )
        const h = Math.min(elapsed * 0.35, (i * 0.753 + elapsed * 0.19) % 1)
        smoke.puff(
          camera,
          x + 160 * h,
          y + 114 * h,
          z * 1.37,
          24 + 78 * h,
          0x302a2b,
          0.79 * (1 - h) * Math.min(1, elapsed),
          a + h,
        )
      }
    }
    smoke.flush()
    flames.flush()
  }
  return { draw, reset }
}
