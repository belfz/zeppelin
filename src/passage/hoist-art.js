import * as T from 'three'
import { bench, brass, steel, ebony, enamel, ivory, red } from './hardware.js'
import { runner } from './handling.js'
import { clamp, ramp } from './route.js'

function strikingPlates(stations) {
  const b = bench('Cargo_express_stops')
  for (const spot of Object.values(stations)) {
    for (const xSign of [-1, 1])
      for (const ySign of [-1, 1]) {
        const x = spot.x - 125 + xSign * spot.width * 0.5
        const z = -spot.y + ySign * spot.depth * 0.5
        const gold = 0xc39553
        b.box([x - xSign * 0.17, 0.009, z], [0.34, 0.009, 0.048], gold)
        b.box([x, 0.009, z - ySign * 0.12], [0.047, 0.009, 0.26], gold)
        b.box(
          [x - xSign * 0.075, 0.019, z - ySign * 0.052],
          [0.145, 0.019, 0.095],
          steel,
          'alloy',
          0.009,
        )
        b.rod(
          [x - xSign * 0.078, 0.025, z - ySign * 0.052],
          [x - xSign * 0.078, 0.039, z - ySign * 0.052],
          0.029,
          ebony,
          'alloy',
          6,
        )
      }
  }
  const plates = b.finish()
  plates.position.y = -16
  return plates
}

function pedestal() {
  const b = bench('S04_controller')
  b.box([0, 0.034, 0], [0.255, 0.068, 0.229], steel, 'alloy', 0.009)
  b.rod([0, 0.04, 0], [0, 1.02, 0], 0.059, 0x26373e)
  for (const y of [0.107, 0.86, 0.97]) b.rod([0, y, 0], [0, y + 0.045, 0], 0.072, brass)
  b.box([0, 1.144, 0], [0.295, 0.382, 0.17], enamel, 'paint', 0.025)
  b.box([0, 1.153, 0.086], [0.265, 0.347, 0.024], brass, 'alloy', 0.012)
  b.box([0, 1.153, 0.101], [0.247, 0.329, 0.017], 0x293d3d, 'paint', 0.008)
  for (const x of [-0.103, 0.103])
    for (const y of [1.01, 1.293]) b.disc(x, y, 0.111, 0.008, 0.008, brass, 'alloy', 8)
  for (const s of [-1, 1]) {
    const x = 0.067 * s
    b.disc(x, 1.237, 0.119, 0.039, 0.024, brass)
    b.disc(x, 1.237, 0.135, 0.03, 0.021, s === 1 ? enamel : red)
    b.disc(x, 1.237, 0.149, 0.023, 0.009, s === 1 ? 0x72ae77 : 0xdf5d3d)
    b.box([s * 0.066, 1.09, 0.113], [0.017, 0.09, 0.006], ebony, 'grip')
    for (let i = 0; i < 5; i++)
      b.box([s * 0.093, 1.055 + i * 0.018, 0.114], [i === 2 ? 0.025 : 0.014, 0.005, 0.006], ivory)
  }
  const base = b.finish()
  const a = bench('S04_grip')
  for (const x of [-0.064, 0.064]) a.rod([x, 0, 0], [x, 0, 0.126], 0.009, brass)
  a.rod([-0.086, 0, 0.126], [0.086, 0, 0.126], 0.021, ebony, 'grip')
  const grip = a.finish()
  base.add(grip)
  grip.position.set(0, 1.09, 0.114)
  base.position.set(-0.26, -16, -3.65)
  base.rotation.y = -0.83
  return { base, grip }
}

// Recessed castors extend when the load is resting on its automatic skate.
function skate() {
  const b = bench('Cargo_runner')
  b.box([0, 0.139, 0], [1.56, 0.092, 1.14], 0x344442, 'paint', 0.021)
  for (const z of [-0.565, 0.565]) {
    b.box([0, 0.143, z], [1.41, 0.062, 0.032], brass)
    for (let i = 0; i < 7; i++)
      b.box([i * 0.186 - 0.56, 0.142, z * 1.034], [0.073, 0.063, 0.006], ebony, 'paint', 0, [0, 0, 0.23])
  }
  for (const x of [-0.56, 0.56])
    for (const z of [-0.498, 0.498]) {
      b.disc(x, 0.081, z, 0.081, 0.178, ebony, 'grip')
      b.disc(x, 0.081, z, 0.055, 0.189, steel)
      b.disc(x, 0.081, z, 0.021, 0.199, brass)
    }
  return b.finish()
}

function bridle() {
  const b = bench('Cargo_binds')
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      b.rod([sx * 0.625, 0.091, sz * 0.646], [sx * 0.7, 0.041, sz * 0.75], 0.018, 0xa1733b)
      b.box([sx * 0.7, 0.038, sz * 0.747], [0.136, 0.056, 0.075], 0x687a7b, 'alloy', 0.009)
      b.box([sx * 0.7, 0.071, sz * 0.747], [0.081, 0.018, 0.048], 0xd7ac59)
    }
  return b.finish()
}

export function cargoGear(world) {
  const { ship, access, freightArt, deckLighting } = world
  const { base, grip } = pedestal()
  const pad = strikingPlates(freightArt.plan.stations)
  const rollers = skate()
  const clamps = [bridle(), bridle()]
  for (const piece of [base, pad, rollers, ...clamps]) deckLighting.prepare(piece)
  function sync(items = null) {
    rollers.removeFromParent()
    for (const item of [pad, ...clamps]) item.removeFromParent()
    if (items) {
      ship.add(pad)
      for (const [i, item] of items.entries()) {
        if (!item.bay) continue
        const part = clamps[i]
        part.position.set(item.x - 125, item.z, -item.y)
        part.rotation.y = (item.rotation * Math.PI) / 2
        ship.add(part)
      }
    }
    access.tackle(null)
    grip.rotation.x = 0
    freightArt.sync(items)
  }
  function dock(open) {
    if (open && !base.parent) ship.add(base)
    if (!open && base.parent) base.removeFromParent()
  }
  function start(h) {
    if (h.item.bay) {
      clamps[h.run.freight.indexOf(h.item)].removeFromParent()
      freightArt.sync(h.run.freight.filter((item) => item !== h.item))
    }
    access.tackle(h.pose, h.item)
  }
  function draw(h) {
    const p = h.pose
    const { item } = h
    access.tackle(p, item)
    freightArt.move(item, p)
    if (p.wheels > 0.01) {
      if (!rollers.parent) ship.add(rollers)
      rollers.position.set(p.x - 125, p.z - runner * p.wheels, -p.y)
      rollers.rotation.y = (p.turn * Math.PI) / 2
      rollers.scale.y = p.wheels
    } else rollers.removeFromParent()
    grip.rotation.x = (h.stage === 'returning' ? -1 : 1) * p.travel * 0.55
  }
  return { start, draw, sync, dock }
}

// A fixed view of the hatch eases into a travelling shot as the skate
// leaves its receiving pad. The operator stays at the same physical post.
export function hoistCamera() {
  const focus = new T.Vector3(),
    eye = new T.Vector3()
  const want = new T.Vector3(),
    target = new T.Vector3()
  let prior
  return function follow(camera, h, time) {
    if (!h) {
      prior = null
      return
    }
    const p = h.pose
    const narrow = camera.aspect < 0.86
    const rise = clamp(p.z + 16, 0, 1.5)
    const start = h.item.bay ? 1 : ramp(h.path.raised + 1.5, h.path.raised + 4, h.time)
    const y = narrow ? 3.5 : 2.55
    const offset = narrow ? 4.8 : 3.75
    want.set(narrow ? -3.2 : -2.09, -16 + y, -1.3)
    target.set(1, -15.33 + rise * 1.14, -4.55)
    want.lerp(new T.Vector3(p.x - 125 - offset, -12.1, -p.y * 0.19 + 2.25), start)
    target.lerp(new T.Vector3(p.x - 125, -15.4, -p.y), start)
    // Keep the load clear of the lower instrument tray.
    target.y -= h.moving ? 0.16 : narrow ? 1.24 : 0.84
    const dt = prior == null ? 0 : time - prior
    if (prior == null) {
      eye.copy(camera.position)
      camera.getWorldDirection(focus).multiplyScalar(3.2).add(eye)
    }
    prior = time
    const f = -Math.expm1(-dt * 5.7)
    eye.lerp(want, f)
    focus.lerp(target, f)
    camera.position.copy(eye)
    camera.lookAt(focus)
  }
}
