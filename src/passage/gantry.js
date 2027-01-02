import * as T from 'three'
import { bench, brass, steel, ebony, enamel, ivory, red } from './hardware.js'

// The two rails run fore and aft under the ring frames. The crossbeam
// travels along them, carrying a separately driven transverse trolley.
const railZ = 5.75
const ochre = 0xc58a32,
  graphite = 0x293d42,
  brassEdge = 0xe6b653
const head = -11.18

function runways() {
  const b = bench('Cargo_crane_runways')
  for (const side of [-1, 1]) {
    const z = side * railZ
    for (const y of [-10.15, -10.39]) b.box([0.5, y, z], [25.5, 0.046, 0.2], graphite, 'alloy')
    b.box([0.5, -10.27, z], [25.5, 0.24, 0.048], steel)
    b.box([0.5, -10.116, z], [25.4, 0.035, 0.065], brass, 'alloy')
    for (let i = -12; i <= 13; i += 5) {
      for (const d of [-1, 1]) {
        b.rod([i, -9.3, z + d * 0.33], [i, -10.26, z + d * 0.08], 0.036, graphite)
        b.box([i, -10.24, z + d * 0.072], [0.08, 0.17, 0.1], steel)
      }
      b.box([i, -9.39, z], [0.34, 0.08, 0.91], graphite)
      b.box([i, -10.405, z], [0.22, 0.05, 0.22], ochre)
    }
    for (const i of [-11.92, 12.92]) {
      b.box([i, -10.22, z], [0.105, 0.62, 0.34], red)
      b.disc(i, -10.2, z, 0.06, 0.36, brass)
    }
  }
  return b.finish()
}

function span() {
  const b = bench('Cargo_travelling_bridge')
  // Flanges, bolted gussets, stiffeners, two live conductors and a
  // polished running surface for the original Blender trolley wheels.
  b.box([0, 0.51, 0], [0.068, 0.3, 11.67], ochre)
  for (const y of [0.365, 0.657]) b.box([0, y, 0], [0.257, 0.048, 11.85], graphite, 'alloy')
  b.box([0, 0.4, 0], [0.205, 0.013, 11.46], brass, 'alloy')
  for (const x of [-0.08, 0.08]) b.rod([x, 0.72, -5.57], [x, 0.72, 5.57], 0.016, brass)
  for (let i = -5; i <= 5; i++) {
    b.box([0, 0.512, i], [0.165, 0.265, 0.044], ochre)
    b.box([0, 0.7, i], [0.205, 0.08, 0.055], ebony)
    for (const y of [0.445, 0.58]) b.rod([-0.087, y, i], [0.087, y, i], 0.014, brassEdge, 'alloy', 6)
  }
  for (const side of [-1, 1]) {
    const z = side * railZ
    for (const d of [-1, 1]) {
      const x = 0.53 * d
      b.box([x, 0.892, z], [0.112, 0.597, 0.339], graphite)
      b.rod([x, 0.642, z], [0, 0.476, z - side * 0.47], 0.044, steel)
      b.disc(x, 1.18, z, 0.13, 0.245, ebony)
      b.disc(x, 1.18, z, 0.09, 0.263, brass)
    }
    b.box([0, 0.598, z], [1.37, 0.19, 0.41], ochre, 'paint', 0.018)
    b.box([0, 0.41, z], [0.53, 0.21, 0.39], enamel, 'paint', 0.022)
    for (let j = -4; j <= 4; j++)
      b.box([j * 0.13, 0.596, z + side * 0.208], [0.063, 0.17, 0.012], ebony, 'paint', 0, [0, 0, -0.43])
    b.box([0, 0.504, z - side * 0.438], [0.32, 0.37, 0.075], red)
  }
  return b.finish()
}

function winch() {
  const b = bench('Cargo_winching_engine')
  // A ribbed reduction motor and two bearing plates. The drum turns on
  // the X axis, where its brass witness mark is visible from the aisle.
  for (const side of [-1, 1]) {
    const x = side * 0.289
    b.box([x, 0.077, 0], [0.061, 0.36, 0.65], ochre, 'paint', 0.018)
    b.box([x, 0.28, 0], [0.074, 0.095, 0.62], graphite)
    b.box([x, 0.067, side * 0.3], [0.075, 0.38, 0.064], steel, 'alloy')
    for (let j = -2; j <= 2; j++) {
      b.box([side * 0.322, 0.17, j * 0.097], [0.01, 0.058, 0.052], ebony, 'paint', 0, [-0.39, 0, 0])
      b.rod([x, -0.069, j * 0.117], [x + side * 0.045, -0.069, j * 0.117], 0.019, brass, 'alloy', 6)
    }
  }
  b.rod([0.31, 0.1, 0], [0.64, 0.1, 0], 0.144, enamel, 'paint', 24)
  for (let i = 0; i < 6; i++)
    b.rod([0.35 + i * 0.047, 0.1, 0], [0.365 + i * 0.047, 0.1, 0], 0.155, graphite, 'alloy', 20)
  b.rod([0.632, 0.1, 0], [0.676, 0.1, 0], 0.116, brass, 'alloy', 20)
  b.box([0, 0.087, 0.313], [0.54, 0.18, 0.063], enamel, 'paint', 0.016)
  b.box([0, 0.092, 0.35], [0.39, 0.085, 0.014], ivory)
  for (let j = -2; j <= 2; j++)
    b.box([j * 0.072, 0.09, 0.36], [0.031, 0.083, 0.012], ebony, 'paint', 0, [0, 0, 0.4])
  b.rod([-0.27, 0.055, 0.22], [-0.54, 0.055, 0.22], 0.029, steel)
  b.rod([-0.54, 0.055, 0.22], [-0.54, -0.076, 0.22], 0.038, steel)
  for (let i = 0; i < 5; i++) {
    const y = -0.058 - i * 0.013
    b.rod(
      [-0.54, y, 0.22],
      [-0.54, y - 0.013, 0.22],
      0.069 + i * 0.021,
      i === 4 ? brass : graphite,
      'alloy',
      24,
    )
  }
  for (const s of [-1, 1]) {
    b.rod([-0.54 + s * 0.08, -0.109, 0.22], [-0.54 + s * 0.04, -0.231, 0.22], 0.007, brass)
    b.rod([-0.54, -0.109, 0.22 + s * 0.08], [-0.54, -0.231, 0.22 + s * 0.04], 0.007, brass)
  }
  return b.finish()
}
function spool() {
  const b = bench('Cargo_winch_drum')
  b.rod([-0.32, 0, 0], [0.32, 0, 0], 0.101, ebony, 'grip', 24)
  for (let j = -11; j <= 11; j++) {
    const x = j * 0.021
    b.rod([x, 0, 0], [x + 0.014, 0, 0], 0.11, steel, 'alloy', 16)
  }
  for (const x of [-0.341, -0.234, 0.23]) {
    b.rod([x, 0, 0], [x + 0.027, 0, 0], 0.144, brass, 'alloy', 24)
  }
  b.rod([-0.364, 0, 0], [-0.345, 0, 0], 0.115, graphite, 'paint', 24)
  b.box([-0.367, 0.069, 0], [0.017, 0.087, 0.034], brassEdge)
  b.rod([-0.388, 0, 0], [-0.36, 0, 0], 0.048, steel, 'alloy', 8)
  return b.finish()
}

// Exposed end caps turn with distance travelled on each axis. A single
// batch carries the brass keys and the dark webs of all six wheels.
function axleCaps(bridge) {
  const b = bench('Cargo_drive_wheels')
  b.disc(0, 0, 0, 0.112, 0.028, ebony, 'alloy')
  b.disc(0, 0, 0, 0.041, 0.045, brass, 'alloy', 8)
  for (let i = 0; i < 5; i++) {
    const a = (2 * Math.PI * i) / 5
    b.box(
      [0.074 * Math.cos(a), 0.074 * Math.sin(a), 0],
      [0.064, 0.017, 0.032],
      i ? steel : brassEdge,
      'alloy',
      0,
      [0, 0, a],
    )
  }
  const wheel = b.finish().children[0]
  const caps = new T.InstancedMesh(wheel.geometry, wheel.material, 6)
  caps.instanceMatrix.setUsage(T.DynamicDrawUsage)
  caps.boundingSphere = new T.Sphere(new T.Vector3(), 6.2)
  bridge.add(caps)
  const m = new T.Matrix4(),
    side = new T.Matrix4(),
    scale = new T.Vector3(0.73, 0.73, 0.73)
  return (pose) => {
    let i = 0
    m.makeRotationZ(-(pose.x - 126) / 0.13)
    for (const x of [-0.53, 0.53])
      for (const z of [-5.607, 5.607]) caps.setMatrixAt(i++, m.setPosition(x, 1.18, z))
    side
      .makeRotationY(Math.PI / 2)
      .multiply(m.makeRotationZ(-pose.y / 0.076))
      .scale(scale)
    for (const z of [-0.21, 0.21]) caps.setMatrixAt(i++, side.setPosition(-0.332, 0.351, z - pose.y))
    caps.instanceMatrix.needsUpdate = true
  }
}

// Telescope the six long centreline stems. Move their emitters and the
// depth projections by the same height before rebuilding the work atlas.
// Keep original values for an exact return to the inspection ship.
function pendantRig(ship, lighting) {
  const sections = []
  for (const name of ['Cargo_guarded_luminaires', 'Cargo_deck_and_keel']) {
    ship.getObjectByName(name).traverse((mesh) => {
      if (!mesh.isMesh || (name === 'Cargo_deck_and_keel' && mesh.material.name !== 'Opal')) return
      const a = mesh.geometry.attributes.position
      const vertices = []
      for (let i = 0; i < a.count; i++) {
        const x = a.getX(i)
        if (x >= -12.5 && x <= 13.5 && Math.abs(a.getZ(i)) < 0.42 && a.getY(i) < -11.1)
          vertices.push([i, a.getY(i)])
      }
      sections.push({ a, vertices })
    })
  }
  return (rise) => {
    for (const { a, vertices } of sections) {
      for (const [i, y] of vertices) a.setY(i, y + rise)
      a.needsUpdate = true
    }
    lighting.liftPendants(rise)
  }
}

export function gantry({ ship, deckLighting }) {
  const rig = runways(),
    bridge = span(),
    motor = winch(),
    drum = spool()
  rig.add(bridge)
  const roll = axleCaps(bridge)
  bridge.add(motor)
  motor.add(drum)
  drum.position.y = 0.069
  deckLighting.prepare(rig)
  const lamp = deckLighting.craneLamp
  const glass = new T.Mesh(
    new T.SphereGeometry(0.078, 16, 10),
    new T.MeshBasicMaterial({ color: 0xffe6af }),
  )
  glass.position.set(-0.54, -0.148, 0.22)
  motor.add(glass)
  // Thin black cable vanishes against the lining. Fit the working falls
  // with a silver wire lay over each core, driven by the same pivots.
  const braid = bench('Cargo_cable_lay')
  for (const x of [-0.092, 0.092]) {
    braid.rod([x, 0, 0], [x, -1, 0], 0.021, steel, 'alloy', 10)
    for (let i = 0; i < 16; i++)
      braid.rod([x, -i / 16, 0], [x, -i / 16 - 0.013, 0], 0.022, brass, 'alloy', 10)
  }
  const sleeves = braid.finish()
  deckLighting.prepare(sleeves)
  const wire = sleeves.children[0].material.emissive
  const falls = ship.getObjectByName('S04_falls')
  const lift = pendantRig(ship, deckLighting)
  function draw(p) {
    bridge.position.set(p.x - 125, head, 0)
    motor.position.z = -p.y
    roll(p)
    drum.rotation.x = (head - p.hook) / 0.11
    lamp.set(p.x - 125.54, head - 0.148, 0.22 - p.y, lamp.w)
  }
  function dock(open) {
    if (open && !rig.parent) ship.add(rig)
    if (!open && rig.parent) rig.removeFromParent()
    if (open) falls.add(sleeves)
    else sleeves.removeFromParent()
  }
  function power(on) {
    const lit = on && deckLighting.circuits.powered
    lamp.w = lit ? 18 : 0
    // Pick out the braid under the work light only. A parked crane
    // should never leave a luminous stripe across a dark hold.
    wire.setHex(lit ? 0x95836e : 0)
    glass.material.color.setHex(lit ? 0xffe6af : 0x544e41)
  }
  power(false)
  return { draw, dock, lift, power }
}

// Four short luminous sleeves at the corners of the raised S04 guard.
// One batch, no point lights. They follow the same colour code as the beds.
function wellMarkers(plan) {
  const tips = bench('S04_clearance')
  const [a, b, c, d] = plan.well
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const x = (sx < 0 ? a : b) + sx * 0.052 - 125
      const z = -((sy < 0 ? c : d) + sy * 0.052)
      tips.rod([x, 1.08, z], [x - sx * 0.34, 1.08, z], 0.042, ivory)
      tips.rod([x, 1.08, z], [x, 1.08, z + sy * 0.34], 0.042, ivory)
      tips.rod([x, 0.92, z], [x, 1.1, z], 0.049, ivory)
    }
  const group = tips.finish()
  group.position.y = plan.deck
  return group
}

function indicator(group) {
  const mat = new T.MeshBasicMaterial({ toneMapped: false })
  group.children[0].material.dispose()
  group.children[0].material = mat
  return mat
}

// Pilot lamps at the actual stops pick out available beds. They stay
// below the case and move with the deck, even from a low camera angle.
export function dockLights(plan) {
  const root = new T.Group()
  root.name = 'Cargo_crane_indicators'
  const indicators = []
  for (const spot of Object.values(plan.stations)) {
    const parts = bench('Cargo_socket_' + spot.id)
    for (const s of [-1, 1]) {
      parts.box([0, 0.021, s * spot.depth * 0.5], [spot.width - 0.48, 0.009, 0.041], ivory)
      parts.box([s * spot.width * 0.5, 0.021, 0], [0.041, 0.009, spot.depth - 0.4], ivory)
      for (const d of [-1, 1]) {
        const x = s * spot.width * 0.5,
          z = d * spot.depth * 0.5
        parts.box([x - s * 0.11, 0.042, z], [0.275, 0.018, 0.069], ivory)
        parts.box([x, 0.042, z - d * 0.11], [0.069, 0.018, 0.275], ivory)
      }
    }
    const group = parts.finish()
    group.position.set(spot.x - 125, plan.deck, -spot.y)
    indicators.push({ mat: indicator(group), id: spot.id })
    root.add(group)
  }
  const well = wellMarkers(plan)
  const lens = indicator(well)
  root.add(well)
  function show(h, choice, goal) {
    const due = h.receiving && h.due
    well.visible = h.receiving || (!!h.airborne && h.door >= 0.25)
    if (well.visible)
      lens.color.setHex(
        h.atHatch && h.attached ? (goal.error ? 0xff7350 : 0x74ffce) : h.receiving ? 0x74dfff : 0xffbc48,
      )
    const id = h.bay
    for (const lamp of indicators) {
      const occupied = h.run.freight.find((f) => f !== h.item && f.bay === lamp.id)
      const aligned = lamp.id === id
      let color
      if (aligned && (h.attached || occupied)) color = goal.error ? 0xff7350 : 0x74ffce
      else if (due) color = !occupied ? 0xad8750 : due.includes(occupied) ? 0xffcb68 : 0x758790
      else color = occupied ? 0x705543 : lamp.id === choice?.bay ? 0x8eedff : 0xf7cb77
      lamp.mat.color.setHex(color)
    }
  }
  return { root, show }
}
