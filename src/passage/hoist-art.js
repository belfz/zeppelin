import * as T from 'three'
import { gantry, dockLights } from './gantry.js'
import { receivingStage } from './receiving-art.js'
import { framing } from './drop/lens.js'
import { age, riskSeconds, underway } from './drop/release.js'
import { ramp } from './route.js'
import { bench, brass, steel, ebony, enamel, ivory, red } from './hardware.js'

const belowDeck = (p) => p.hook < -17.75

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

// Spring-loaded gate on the fixed Blender fall block. The flyweight
// swings out of the jaw as the bridle slips free, then springs back.
function releaseCatch() {
  const housing = bench('S04_trip')
  housing.rod([0, -0.224, 0], [0, -0.15, 0], 0.066, brass)
  housing.disc(0.023, -0.235, 0, 0.037, 0.13, steel)
  for (const z of [-0.08, 0.08]) {
    housing.disc(0.023, -0.235, z, 0.016, 0.047, brass)
    housing.box([0, -0.185, z * 0.65], [0.057, 0.147, 0.024], steel, 'alloy', 0.01)
  }
  const pawl = bench('S04_gate')
  pawl.rod([0, 0, 0], [0.088, -0.076, 0], 0.021, brass)
  for (const z of [-0.06, 0.06]) {
    pawl.rod([0, 0, z], [0.121, 0.072, z], 0.018, red, 'paint')
    pawl.disc(0.122, 0.073, z, 0.037, 0.035, brass)
  }
  const body = housing.finish()
  const gate = pawl.finish()
  gate.position.set(0.023, -0.235, 0)
  body.add(gate)
  return { body, gate }
}

export function cargoGear(world) {
  const { ship, access, freightArt, deckLighting } = world
  const { base, grip } = pedestal()
  const { body, gate } = releaseCatch()
  const crane = gantry(world)
  const lights = dockLights(freightArt.plan)
  const park = { x: 126, y: 4.55, hook: -12.95 }
  let fitted = false,
    yard
  function mount(active) {
    if (fitted === active) return
    fitted = active
    crane.lift(active ? 1.95 : 0)
  }
  function stow() {
    if (!base.parent) return access.tackle(null)
    crane.draw(park)
    access.tackle(park)
  }
  const pad = strikingPlates(freightArt.plan.stations)
  const clamps = [bridle(), bridle(), bridle()]
  for (const piece of [base, body, pad, ...clamps]) deckLighting.prepare(piece)
  function sync(items = null) {
    for (const item of [pad, ...clamps]) item.removeFromParent()
    if (items) {
      ship.add(pad)
      for (const [i, item] of items.entries()) {
        if (!item.bay || item.form === 'bathyscaphe') continue
        const part = clamps[i]
        part.position.set(item.x - 125, item.z, -item.y)
        part.rotation.y = (item.rotation * Math.PI) / 2
        ship.add(part)
      }
    }
    mount(!!items)
    stow()
    grip.rotation.x = 0
    freightArt.sync(items)
  }
  function dock(open) {
    if (open && !base.parent) ship.add(base)
    if (!open && base.parent) base.removeFromParent()
    crane.dock(open)
    stow()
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
    if (h.airborne) {
      access.freightDoor(h.door)
      if (!body.parent) ship.add(body)
      body.position.set(p.x - 125 + p.swayX, p.hook, -p.y - p.swayY)
      const elapsed = h.released ? age(h.run, h.released) : Infinity
      gate.rotation.z = 1.62 * ramp(0, 0.1, elapsed) * (1 - ramp(0.39, 0.64, elapsed))
      if (elapsed > riskSeconds + 0.85) h.released = null
    }
    access.tackle(p, item)
    crane.draw(p)
    if (h.receiving) {
      yard ??= receivingStage(h.quay, deckLighting)
      if (!yard.root.parent) ship.add(yard.root)
      yard.show(p, belowDeck(p))
    }
    if (item) freightArt.move(item, h.load)
    grip.rotation.x = (h.stage === 'returning' ? -1 : 1) * p.travel * 0.55
  }
  function operate(active) {
    if (!active) access.freightDoor(0)
    crane.power(active)
    if (active) ship.add(lights.root)
    else {
      body.removeFromParent()
      yard?.root.removeFromParent()
      lights.root.removeFromParent()
      stow()
      grip.rotation.x = 0
    }
  }
  return { start, draw, sync, dock, operate, indicate: lights.show }
}

// Three-quarter view from the port side. Let the moving bridge lead the
// camera. Keep the floor, fall block and winch in shot together, then
// lean in when paying cable out through the receiving hatch.
export function hoistCamera() {
  const camera = new T.PerspectiveCamera(60, 1, 0.045, 1650)
  const eye = new T.Vector3(),
    focus = new T.Vector3(),
    target = new T.Vector3()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let tracking = false
  let narrow = false,
    below = false
  function frame(rect, width, height, inset = 0) {
    narrow = rect.width < rect.height
    const usable = Math.max(0.35, rect.height / height)
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(0.52 / usable))
    camera.setViewOffset(
      width,
      height,
      -inset * 0.5,
      height * 0.5 - rect.top - rect.height * 0.5,
      width,
      height,
    )
  }
  function follow(h, dt) {
    const fall = h.airborne && underway(h.run)
    const show = h.airborne && h.released
    if (show && !fall && (h.attached || h.pose.travel)) h.skipped = show.id
    const active = !!(show && !reduced.matches && h.skipped !== show.id)
    if (active !== tracking) dt = null
    tracking = active
    if (tracking) {
      below = true
      framing(camera, h.run, show)
      return
    }
    const p = h.pose
    const x = (p.x - 125.5) * 0.91 + 0.5
    const close = 1 - ramp(-16.5, -12.1, p.hook)
    const back = narrow ? 1.15 : 1
    // Looking diagonally from P03 put the empty hook directly in
    // front of the opening. Look more squarely across the aisle from
    // the forward beds, blending back to the oblique view at the well.
    const toHatch = h.airborne || (h.receiving && !narrow)
    const forward = toHatch ? ramp(125, 120, p.x) * ramp(116, 120, p.x) * ramp(2, -2, p.y) : 0
    const dx = (4.12 - close * 1.1 - forward * 2.85) * back
    const dz = (5.4 - close * 1.8) * back
    const aft = toHatch ? ramp(126, 135, p.x) : 0
    const z = Math.min(8.95, -p.y * 0.87 + dz + forward * 0.55 + aft * 3.1)
    eye.set(x - dx - aft * 3.9, -11.72 - close * 0.94, z)
    target.set(x - aft * 4.5, -13.55 - close * 1.44 - forward * 0.22, -p.y * 0.93)
    // Cut cleanly across the skin. A continuous camera path through a
    // two-metre well would pass through the sling and deck plating.
    const bottom = belowDeck(p) && (h.receiving || (!!h.airborne && !fall && h.door === 1))
    if (bottom && h.receiving) {
      const { x, y, z } = h.quay
      eye.set(x - 125 - 3.2 * back, z + 2.85, -y - 4.2 * back)
      target.set(x - 125, z + 1.65 + ramp(z, z + 4, p.z) * 0.6, -y)
    } else if (bottom) {
      eye.set(-2.8, -24.75, -9.6)
      target.set(1, Math.max(-25.05, p.hook - 1.08), -4.55)
    }
    const k = dt == null || below !== bottom ? 1 : 1 - Math.exp(-dt * 4.8)
    below = bottom
    camera.position.lerp(eye, k)
    focus.lerp(target, k)
    camera.lookAt(focus)
  }
  return {
    camera,
    frame,
    follow,
    get tracking() {
      return tracking
    },
    get below() {
      return below
    },
  }
}
