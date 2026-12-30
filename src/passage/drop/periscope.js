import * as T from 'three'
import { bench, brass, ebony, enamel, ivory, steel } from '../hardware.js'
import { canStand } from '../../walk.js'

const bronze = 0x88532c
const x = 40.37,
  y = 0.61,
  axle = 1.275
const turn = Math.PI * 2

// A lathe section is [height along the spindle, radius], in metres.
// The foot, the eyecup and the two side knobs all use the same tool.
function turning(profile, sides = 40) {
  return new T.LatheGeometry(
    profile.map(([h, r]) => new T.Vector2(r, h)),
    sides,
  )
}

function pedestal(b) {
  const part = (profile, finish, c) => b.paint(turning(profile), [0, 0, 0], c, finish)
  part(
    [
      [0, 0.174],
      [0.018, 0.174],
      [0.025, 0.169],
      [0.025, 0.113],
      [0.031, 0.109],
      [0.036, 0.102],
      [0.038, 0.082],
      [0.139, 0.067],
      [0.153, 0.067],
      [0.156, 0],
    ],
    'paint',
    enamel,
  )
  part(
    [
      [0.009, 0.175],
      [0.014, 0.175],
      [0.016, 0.173],
    ],
    'alloy',
    brass,
  )
  for (let i = 0; i < 8; i++) {
    const a = (turn * i) / 8,
      dx = Math.sin(a),
      dz = Math.cos(a)
    const at = (h) => [dx * 0.143, h, dz * 0.143]
    b.rod(at(0.025), at(0.03), 0.018, bronze)
    b.rod(at(0.03), at(0.044), 0.012, brass, 'alloy', 6)
    b.rod(at(0.044), at(0.047), 0.006, steel)
    if (i % 2)
      b.rod([dx * 0.111, 0.026, dz * 0.111], [dx * 0.069, 0.124, dz * 0.069], 0.012, enamel, 'paint')
  }
  b.rod([0, 0.14, 0], [0, axle, 0], 0.061, enamel, 'paint', 40)
  for (const h of [0.145, 0.238, 0.847, 1.067, 1.15]) {
    part(
      [
        [h - 0.008, 0.061],
        [h - 0.004, 0.071],
        [h, 0.073],
        [h + 0.014, 0.073],
        [h + 0.018, 0.07],
        [h + 0.022, 0.061],
      ],
      'alloy',
      brass,
    )
    b.rod([0, h + 0.004, 0], [0, h + 0.007, 0], 0.074, bronze, 'alloy', 40)
  }
  // Twin guides either side of the telescoping draw tube.
  b.rod([0, 0.859, 0], [0, 1.08, 0], 0.062, steel, 'alloy', 40)
  for (const side of [-1, 1]) {
    const x = side * 0.079
    b.rod([x, 0.817, 0], [x, 1.109, 0], 0.008, brass)
    for (const h of [0.854, 1.074]) {
      b.box([x * 0.89, h, 0], [0.045, 0.027, 0.038], bronze, 'alloy', 0.006)
      b.disc(x, h, 0.021, 0.009, 0.006, brass)
    }
  }
  for (let i = 0; i < 16; i++)
    b.box([0, 0.887 + i * 0.01, 0.062], [i % 5 ? 0.012 : 0.023, 0.002, 0.001], ebony, 'grip')
}

function eyepiece(b) {
  // The axis points at the captain's eye at the helm. The angled prism
  // has paired trunnions, slotted screws and a ribbed focus drum.
  const tilt = Math.atan2(1.66 - axle, Math.hypot(42.12 - x, y - 0.34))
  const tiltQ = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -tilt)
  const head = [0, axle, 0]
  b.box([0, axle - 0.02, 0], [0.171, 0.184, 0.182], enamel, 'paint', 0.039)
  b.box([0, axle + 0.037, -0.031], [0.158, 0.085, 0.122], enamel, 'paint', 0.017, [-0.65, 0, 0])
  for (const side of [-1, 1]) {
    const at = (d) => [side * d, axle, 0]
    b.rod(at(0.078), at(0.092), 0.073, bronze, 'alloy', 32)
    b.rod(at(0.092), at(0.099), 0.066, brass, 'alloy', 32)
    b.rod(at(0.099), at(0.104), 0.056, ebony, 'grip', 32)
    b.rod(at(0.104), at(0.119), 0.035, brass, 'alloy', 24)
    b.rod(at(0.119), at(0.123), 0.021, bronze, 'alloy', 8)
    b.box(at(0.124), [0.002, 0.027, 0.004], ebony, 'grip', 0, [side * 0.6, 0, 0])
    for (let i = 0; i < 6; i++) {
      const a = (i * turn) / 6
      b.cap([side * 0.103, axle + Math.sin(a) * 0.045, Math.cos(a) * 0.045], 0.0045, brass, 'alloy')
    }
  }
  const draw = (profile, c, kind = 'alloy') =>
    b.paint(turning(profile).rotateX(Math.PI / 2), head, c, kind, tiltQ)
  draw(
    [
      [0.035, 0.069],
      [0.08, 0.087],
      [0.09, 0.087],
      [0.097, 0.081],
      [0.102, 0.067],
      [0.14, 0.056],
      [0.16, 0.056],
    ],
    brass,
  )
  draw(
    [
      [0.102, 0.069],
      [0.122, 0.064],
      [0.125, 0.059],
    ],
    bronze,
  )
  draw(
    [
      [0.133, 0.054],
      [0.137, 0.07],
      [0.173, 0.07],
      [0.178, 0.054],
    ],
    ebony,
    'grip',
  )
  for (let i = 0; i < 40; i++) {
    const a = (i * turn) / 40
    const face = (r, d) =>
      new T.Vector3(Math.sin(a) * r, Math.cos(a) * r, d)
        .applyQuaternion(tiltQ)
        .add(new T.Vector3(...head))
        .toArray()
    b.rod(face(0.07, 0.14), face(0.07, 0.17), 0.003, i % 5 ? bronze : ivory, 'alloy', 6)
  }
  draw(
    [
      [0.174, 0.055],
      [0.176, 0.068],
      [0.182, 0.068],
      [0.187, 0.054],
      [0.21, 0.047],
    ],
    brass,
  )
  // Hollow, rolled rubber lip. Recess the convex objective far enough
  // for the polished retaining ring to catch light around the glass.
  draw(
    [
      [0.187, 0.055],
      [0.21, 0.056],
      [0.228, 0.061],
      [0.251, 0.077],
      [0.261, 0.079],
      [0.267, 0.076],
      [0.268, 0.065],
      [0.261, 0.061],
      [0.241, 0.057],
      [0.216, 0.043],
      [0.201, 0.041],
    ],
    ebony,
    'grip',
  )
  draw(
    [
      [0.205, 0.044],
      [0.21, 0.044],
      [0.212, 0.041],
      [0.212, 0.036],
      [0.204, 0.036],
    ],
    brass,
  )
  const lens = new T.SphereGeometry(0.038, 36, 14).scale(1, 1, 0.56).translate(0, 0, 0.203)
  b.paint(lens, head, 0x6bb2be, 'glass', tiltQ)
}

function build(world) {
  const b = bench('Helm_S04_drop_sight', {
    glass: new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.91,
      roughness: 0.055,
      emissive: 0x021317,
    }),
  })
  pedestal(b)
  eyepiece(b)
  const scope = b.finish()
  scope.position.set(x - 125, world.nav.bridge.floor, -y)
  scope.rotation.y = Math.atan2(42.12 - x, y - 0.34)
  world.prepareInstrument(scope)
  return scope
}

// The instrument and its footprint follow the installation, independently
// of the inset or the current order. Replace the array to refresh walk bins.
export function periscope(world) {
  const { bridge } = world.nav
  const foot = [x - 0.17, x + 0.25, y - 0.17, y + 0.17]
  let scope
  return (run, buyer) => {
    const installed = !!run?.upgrades?.sight
    if (installed === !!scope?.parent) return
    if (installed) {
      scope ??= build(world)
      world.ship.add(scope)
      bridge.walls = [...bridge.walls, foot]
      // Buying from the bridge while standing on the future mounting spot.
      if (buyer?.onBridge && !canStand(world.nav, buyer.x, buyer.y, true)) buyer.x = x + 0.67
    } else {
      scope.removeFromParent()
      bridge.walls = bridge.walls.filter((w) => w !== foot)
    }
    world.deckLighting.geometryChanged()
  }
}
