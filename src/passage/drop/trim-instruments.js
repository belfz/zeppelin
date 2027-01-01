import * as T from 'three'
import { bench, ebony, ivory, steel, turning } from '../hardware.js'
import { clamp } from '../route.js'
import { trimOutput, trimStops } from './automatic-trim.js'

// Millimetres in the S04 pedestal frame. The yoke sits on the top cap,
// the servo box bolts to the left cheek. +Z is towards the operator.
const halfPi = Math.PI / 2
const gold = 0xffe3aa, bronze = 0xaa7544, copper = 0xd7804b
const lacquer = 0x214949, ink = 0x101d23, scarlet = 0xd6361b

function finishes(ship) {
  const skins = new Map()
  ship.getObjectByName('Helm_consoles_and_binnacles')?.traverse((n) => {
    if (n.isMesh) skins.set(n.material.name, n.material)
  })
  function skin(name, roughness, metalness) {
    const m = skins.get(name)?.clone() ?? new T.MeshStandardMaterial({ roughness, metalness })
    m.vertexColors = true
    m.color.setHex(0xffffff)
    m.side = T.FrontSide
    return m
  }
  return {
    brass: skin('Patinated brass', 0.32, 0.74),
    paint: skin('Helm lacquer', 0.37, 0.22),
    steel: skin('Brushed aluminium', 0.31, 0.65),
    glass: new T.MeshPhysicalMaterial({
      vertexColors: true, transparent: true, opacity: 0.105, depthWrite: false,
      roughness: 0.06, metalness: 0.54, clearcoat: 1, clearcoatRoughness: 0.05,
    }),
  }
}

function screw(b, x, y, z) {
  b.disc(x, y, z, 5.2, 2.4, bronze, 'brass')
  b.disc(x, y, z + 1.5, 4, 2.5, ivory, 'steel', 12)
  b.box([x, y, z + 2.8], [6.8, 1, 0.35], ebony, 'paint', 0, [0, 0, x * 0.17 + y * 0.04])
}

// A machined bezel, rubber gasket and a shallow convex crystal. The
// printed scale is recessed at z=54, leaving room for a real pivot.
function bezel(b, x, y) {
  const rim = (profile, colour, finish) =>
    b.paint(turning(profile, 56, 340).rotateX(halfPi), [x, y, 0], colour, finish)
  rim([[36, 0], [36, 58], [40, 63], [46, 63], [50, 60], [50, 0]], ink, 'paint')
  rim([
    [46, 54], [46, 61], [47, 62], [51, 62], [52, 60], [64, 60],
    [65, 62], [69, 62], [72, 59], [73, 55], [72, 54], [67, 53], [49, 53], [46, 54],
  ], gold, 'brass')
  rim([[55, 59], [56, 60.5], [59, 60.5], [60, 59]], bronze, 'brass')
  rim([[53, 51], [53, 54], [67, 54], [68, 51], [67, 50.5], [53, 51]], ebony, 'paint')
  b.ring([x, y, 71], 56, 1.2, bronze, 'brass')
  const crystal = new T.SphereGeometry(1, 40, 8, 0, 2 * Math.PI, 0, halfPi)
  b.paint(crystal.scale(52, 6, 52).rotateX(halfPi), [x, y, 68], 0xc3ebee, 'glass')
}

// The red sectors start at exactly the same rated moment as the crane
// dials. A side elevation and a bow view distinguish the two axes.
function enamelFace(x, fore) {
  const page = document.createElement('canvas')
  page.width = page.height = 512
  const c = page.getContext('2d')
  c.translate(256, 256)
  const wash = c.createRadialGradient(0, 20, 10, 0, 0, 255)
  wash.addColorStop(0, '#fff3d4')
  wash.addColorStop(0.82, '#f2dfb6')
  wash.addColorStop(1, '#95734e')
  c.fillStyle = wash
  c.fillRect(-256, -256, 512, 512)
  const dark = '#1f292a', red = '#a12716'
  function arc(radius, start, end, colour, width) {
    c.beginPath()
    c.arc(0, 0, radius, start - halfPi, end - halfPi)
    c.lineWidth = width
    c.strokeStyle = colour
    c.stroke()
  }
  arc(226, -2.35, 2.35, dark, 3)
  arc(215, -2.35, -halfPi, red, 12)
  arc(215, halfPi, 2.35, red, 12)
  arc(187, -halfPi, halfPi, '#92774c', 2)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  for (let i = -30; i <= 30; i++) {
    c.save()
    c.rotate(i * halfPi / 20)
    c.fillStyle = Math.abs(i) >= 20 ? red : dark
    c.fillRect(i % 5 ? -1.6 : -3.5, -227, i % 5 ? 3.2 : 7, i % 5 ? 18 : 37)
    if (i % 10 === 0 && Math.abs(i) <= 20) {
      c.translate(0, -156)
      c.rotate(-i * halfPi / 20)
      c.font = 'bold 34px Georgia'
      c.fillText(String(Math.abs(i * 5)), 0, 0)
    }
    c.restore()
  }
  c.fillStyle = dark
  c.font = 'bold 27px Georgia'
  c.fillText(fore ? 'F' : 'P', -123, 108)
  c.fillText(fore ? 'A' : 'S', 123, 108)
  c.translate(0, 154)
  if (fore) {
    c.beginPath()
    c.moveTo(-73, 0)
    c.bezierCurveTo(-71, -18, -19, -24, 35, -11)
    c.lineTo(52, -23)
    c.lineTo(65, -23)
    c.lineTo(65, -4)
    c.lineTo(75, 0)
    c.lineTo(65, 4)
    c.lineTo(65, 23)
    c.lineTo(52, 23)
    c.lineTo(35, 11)
    c.bezierCurveTo(-19, 24, -71, 18, -73, 0)
    c.fill()
    c.fillRect(-45, 12, 19, 9)
    c.fillRect(-6, 14, 8, 8)
  } else {
    c.beginPath()
    c.arc(0, 0, 28, 0, Math.PI * 2)
    c.fill()
    c.fillRect(-50, -3, 100, 6)
    c.fillRect(-4, 27, 8, 8)
    for (const sign of [-1, 1]) c.fillRect(sign * 23 - 4, 17, 8, 7)
  }
  const map = new T.CanvasTexture(page)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const face = new T.Mesh(new T.CircleGeometry(52, 56), new T.MeshStandardMaterial({
    map, emissiveMap: map, emissive: 0xffdfaa, roughness: 0.6,
  }))
  face.position.set(x, 0, 54)
  face.name = fore ? 'S04 fore and aft scale' : 'S04 lateral scale'
  return face
}

function hand(x, name, m) {
  const b = bench(name, m)
  // Blued steel with a vermilion tip and a circular counterweight.
  b.rod([0, -15, 0], [0, 35, 0], 1.4, ink, 'paint', 8)
  b.disc(0, -14, 0, 4, 2.5, ink, 'paint')
  b.disc(0, -14, 1.4, 2, 0.6, gold, 'brass')
  b.paint(new T.ConeGeometry(2.4, 13, 8), [0, 40.5, 0], scarlet, 'paint')
  b.disc(0, 0, 0, 6.5, 5, ink, 'paint')
  b.disc(0, 0, 3, 5.3, 3, gold, 'brass')
  b.disc(0, 0, 5, 2.5, 1.5, bronze, 'brass')
  const needle = b.finish()
  needle.position.set(x, 0, 60)
  return needle
}

function gauge(m) {
  const b = bench('S04_load_gauge', m)
  b.box([0, -91, 0], [222, 11, 102], bronze, 'brass', 5)
  b.box([0, -84, 0], [206, 12, 90], lacquer, 'paint', 4)
  b.box([0, 0, -8], [288, 157, 101], lacquer, 'paint', 18)
  b.box([0, 0, 36], [282, 151, 14], gold, 'brass', 6)
  b.box([0, 0, 42], [273, 141, 9], ink, 'paint', 4)
  for (const sign of [-1, 1]) {
    bezel(b, 67 * sign, 0)
    for (const y of [-59, 59]) screw(b, 126 * sign, y, 47)
    for (let i = -2; i <= 2; i++)
      b.box([144 * sign, i * 14, -8], [5, 6, 51], ink, 'paint', 2)
  }
  const root = b.finish()
  const fore = hand(-67, 'S04 fore needle', m), side = hand(67, 'S04 side needle', m)
  const faces = [enamelFace(-67, true), enamelFace(67, false)]
  root.add(...faces, fore, side)
  root.position.set(0, 1.43, 0)
  function update(run, light) {
    const trim = run.trim
    fore.rotation.z = -clamp(trim.fore, -1.5, 1.5) * halfPi
    side.rotation.z = -clamp(trim.side, -1.5, 1.5) * halfPi
    for (const face of faces) face.material.emissiveIntensity = 0.42 * light
  }
  return { root, update }
}

function pipes(b) {
  for (const z of [-29, 13]) {
    const path = new T.CatmullRomCurve3([
      [-78, 44, z], [-99, 44, z], [-110, 30, z], [-110, -74, z],
      [-99, -106, z], [-77, -124, z], [38, -124, z], [57, -111, z],
    ].map((p) => new T.Vector3(...p)))
    b.paint(new T.TubeGeometry(path, 32, 4.8, 10), [0, 0, 0], copper, 'steel')
    b.rod([-80, 44, z], [-96, 44, z], 10, gold, 'brass', 6)
    b.rod([57, -116, z], [57, -98, z], 9, bronze, 'brass', 6)
    for (const y of [-65, 17]) {
      b.box([-94, y, z], [29, 13, 11], lacquer, 'paint', 3)
      b.rod([-110, y - 6, z], [-110, y + 6, z], 8, gold, 'brass')
    }
  }
}

function compensator(m) {
  const b = bench('S04_automatic_trim', m)
  // Two saddles to the left of the original grip's full travel.
  for (const y of [-75, 76]) {
    b.box([90, y, 0], [32, 26, 64], bronze, 'brass', 5)
    b.box([92, y, 0], [18, 30, 70], lacquer, 'paint', 3)
  }
  b.box([0, 0, -8], [164, 222, 98], lacquer, 'paint', 16)
  b.box([0, 0, 37], [159, 216, 14], gold, 'brass', 6)
  b.box([0, 0, 43], [150, 207, 9], ink, 'paint', 4)
  for (const x of [-65, 65])
    for (const y of [-92, 92]) screw(b, x, y, 48)
  pipes(b)

  // The beam pivots between two opposed scales. The fixed centre
  // indices are wider, with vermilion witness marks at both end stops.
  const y = 31, travel = 0.67
  bezel(b, 0, y)
  b.disc(0, y, 52, 52, 5, ink, 'paint', 48)
  b.ring([0, y, 55], 34, 0.9, bronze, 'brass')
  for (const s of [-1, 1]) {
    for (let i = -8; i <= 8; i++) {
      const a = i * travel / 8
      const p = (r) => [s * r * Math.cos(a), y + r * Math.sin(a), 55]
      const stop = Math.abs(i) === 8
      b.rod(p(48), p(i % 4 ? 44 : 39), i % 4 ? 0.65 : 1.5,
        stop ? scarlet : ivory, 'paint', 6)
    }
    b.disc(0, y + s * 41, 55, 2.8, 2, gold, 'brass')
  }
  const beam = bench('S04 roll beam', m)
  beam.disc(0, 0, 0, 19, 3, lacquer, 'paint', 28)
  beam.box([0, 0, 0], [72, 7, 5], gold, 'brass', 2)
  beam.box([0, 0, 3], [68, 3, 1.6], ivory)
  for (const s of [-1, 1]) {
    const tip = new T.ConeGeometry(4, 12, 8).rotateZ(-s * halfPi)
    beam.paint(tip, [s * 39, 0, 0], scarlet, 'paint')
    beam.box([0, s * 12, 2], [4, 13, 2], ivory)
  }
  beam.disc(0, 0, 4, 9, 3, ink, 'paint')
  beam.disc(0, 0, 6, 6, 4, gold, 'brass', 6)
  const roll = beam.finish()
  roll.position.set(0, y, 60)

  // The lift ram travels 78 mm along a polished rod, inside a glass
  // tube. A jewelled lamp alongside it shows power and saturation.
  b.rod([-56, -69, 62], [44, -69, 62], 3.2, steel, 'steel')
  b.rod([-54, -69, 62], [42, -69, 62], 11, 0xb7e6ea, 'glass', 28)
  for (const x of [-57, 45]) {
    b.box([x, -69, 54], [10, 25, 16], lacquer, 'paint', 4)
    b.rod([x - 6, -69, 62], [x + 6, -69, 62], 13, gold, 'brass', 20)
    b.rod([x - 1, -69, 62], [x + 1, -69, 62], 13.4, bronze, 'brass', 20)
  }
  for (let i = 0; i <= 12; i++)
    b.box([-45 + i * 6.5, -48, 48], [i % 3 ? 1.3 : 2.4, i % 3 ? 5 : 10, 2],
      i === 12 ? scarlet : ivory)
  const ram = bench('S04 lift slide', m)
  ram.rod([-6, 0, 0], [6, 0, 0], 9, scarlet, 'paint', 20)
  ram.rod([-2, 0, 0], [2, 0, 0], 9.5, ivory, 'paint', 20)
  const lift = ram.finish()
  lift.position.set(-45, -69, 62)
  b.disc(59, -35, 51, 11.5, 9, gold, 'brass')
  b.disc(59, -35, 56, 9, 6, ebony)
  b.cap([59, -35, 59], 7.5, 0xffffff, 'lamp')
  const root = b.finish()
  root.add(roll, lift)
  root.position.set(-0.246, 1.213, 0)
  const jewel = root.getObjectByName('S04_automatic_trim_lamp')
  function update(run, light) {
    const output = trimOutput(run)
    lift.position.x = -45 + 78 * output.lift / trimStops.lift
    roll.rotation.z = -travel * output.roll / trimStops.list
    const lit = run.ship.gyro && light
    const limited = output.liftLimited || output.rollLimited
    const bulb = jewel.material
    bulb.color.setHex(!lit ? 0x34362f : limited ? 0xff9527 : 0x69edb1)
    bulb.emissive.copy(bulb.color)
    bulb.emissiveIntensity = lit ? 0.9 * light : 0
  }
  return { root, update }
}

// One set per ship. After cargoGear.dock(), sync(activeIds) on load or
// trade and update(run) each frame, including before a purchase shot.
// Both attachments stow with the pedestal. Use clear() between runs and
// dispose() with the world. The dial maps are ours, the metal maps shared.
export function trimInstruments(world) {
  const { ship, deckLighting } = world
  const cache = new Map(), installed = new Map()
  let base
  function mount() {
    if (!installed.size) return
    if (!base?.parent) base = ship.getObjectByName('S04_controller')
    if (!base) return
    for (const { root } of installed.values()) if (root.parent !== base) base.add(root)
  }
  function sync(ids) {
    for (const [id, make] of [['gauge', gauge], ['auto-trim', compensator]]) {
      if (ids.has(id)) {
        if (!cache.has(id)) {
          const part = make(finishes(ship))
          part.root.scale.setScalar(0.001)
          deckLighting.prepare(part.root)
          cache.set(id, part)
        }
        installed.set(id, cache.get(id))
      } else {
        installed.get(id)?.root.removeFromParent()
        installed.delete(id)
      }
    }
    mount()
  }
  function update(run) {
    if (!installed.size || !run) return
    if (!base?.parent && (run.port || run.delivery)) mount()
    if (!base?.parent) return
    const light = deckLighting.circuits.level('instruments')
    for (const part of installed.values()) part.update(run, light)
  }
  function clear() {
    for (const { root } of installed.values()) root.removeFromParent()
    installed.clear()
  }
  function dispose() {
    clear()
    const materials = new Set()
    for (const { root } of cache.values())
      root.traverse((node) => {
        if (!node.isMesh) return
        node.geometry.dispose()
        materials.add(node.material)
      })
    for (const m of materials) {
      if (m.emissiveMap?.isCanvasTexture) m.emissiveMap.dispose()
      m.dispose()
    }
    cache.clear()
    base = null
  }
  return { sync, get: (id) => installed.get(id)?.root ?? null, update, clear, dispose }
}

// Ship-local metres, from the operator's side of the S04 guard.
export const trimShots = {
  gauge: [
    [[-1.69, -14.09, -2.98], [-0.22, -14.81, -3.74], 48],
    [[-1.08, -14.32, -3.27], [-0.27, -14.68, -3.67], 39],
    [[-0.77, -14.43, -3.21], [-0.29, -14.59, -3.63], 29],
    [[-0.57, -14.48, -3.17], [-0.3, -14.57, -3.61], 25],
  ],
  'auto-trim': [
    [[-1.0, -14.24, -2.26], [-0.36, -14.7, -3.75], 48],
    [[-1.0, -14.46, -3.24], [-0.45, -14.75, -3.8], 40],
    [[-0.98, -14.59, -3.43], [-0.47, -14.77, -3.81], 36],
    [[-0.99, -14.66, -3.59], [-0.48, -14.79, -3.82], 34],
  ],
}
