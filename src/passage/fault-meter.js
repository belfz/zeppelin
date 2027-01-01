import * as T from 'three'
import { instrumentFinishes } from './drop/gyrostat.js'
import { bench, ebony, ivory, red, turning } from './hardware.js'
import { progress } from './gyropilot.js'
import { ramp } from './route.js'
import { voltmeterScale } from './switchboard.js'

// Millimetres from the rudder column. Boreas occupies its starboard
// cheek. These two saddles grip the flat port face above the cooling slots.
const gold = 0xfff0cc,
  bronze = 0xa57950,
  lacquer = 0x254244
const sides = [-1, 1]
function saddle(b) {
  b.box([-221, 1383, -9], [14, 346, 175], ebony, 'paint', 5)
  b.box([-228, 1383, -9], [8, 337, 162], gold, 'brass', 4)
  b.box([-234, 1383, -9], [10, 328, 152], lacquer, 'paint', 5)
  for (const h of [1320, 1517]) {
    b.box([-276, h, 18], [79, 23, 98], bronze, 'brass', 6)
    for (const z of [-71, 51]) {
      b.rod([-244, h, z], [-238, h, z], 8, ivory, 'steel', 6)
      b.box([-244, h, z], [0.8, 2, 12], ebony, 'paint', 0, [0.6, 0, 0])
    }
  }
  for (const z of [-48, -12]) {
    const cable = new T.CatmullRomCurve3([
      new T.Vector3(-239, 1229, z),
      new T.Vector3(-274, 1196, z + 24),
      new T.Vector3(-347, 1178, z + 52),
      new T.Vector3(-393, 1196, z + 72),
      new T.Vector3(-393, 1314, z + 72),
    ])
    b.paint(new T.TubeGeometry(cable, 16, 8, 10), [0, 0, 0], 0x492c1e, 'paint')
    b.rod([-393, 1293, z + 72], [-393, 1318, z + 72], 13, gold, 'brass', 6)
    b.rod([-393, 1289, z + 72], [-393, 1296, z + 72], 11, bronze, 'brass')
  }
}

function screw(b, x, y, z, r = 5) {
  b.disc(x, y, z, r, 3, gold, 'brass')
  b.box([x, y, z + 1.5], [1.55 * r, 1.3, 0.4], ebony, 'paint', 0, [0, 0, x * 0.17 + y * 0.03])
}

function casework(b) {
  b.box([0, 0, -6], [218, 311, 100], ebony, 'paint', 18)
  b.box([0, 0, 29], [216, 310, 47], lacquer, 'paint', 13)
  b.box([0, 0, 50], [213, 306, 13], gold, 'brass', 6)
  b.box([0, 0, 55], [207, 299, 11], lacquer, 'paint', 5)
  for (const s of sides) {
    for (const y of [-138, -51, 137]) screw(b, 92 * s, y, 61)
    for (const h of [-111, 93]) b.rod([s * 105, h - 17, 40], [s * 105, h + 17, 40], 7, bronze, 'brass')
  }
  const rim = (profile, c, finish) =>
    b.paint(turning(profile, 56, 340).rotateX(Math.PI / 2), [0, 43, 0], c, finish)
  rim(
    [
      [60, 0],
      [60, 100],
      [66, 100],
      [68, 96],
      [68, 0],
    ],
    ebony,
    'paint',
  )
  rim(
    [
      [67, 87],
      [67, 96],
      [72, 96],
      [74, 94],
      [76, 91],
      [85, 91],
      [88, 89],
      [88, 84],
      [86, 82],
      [79, 82],
    ],
    gold,
    'brass',
  )
  rim(
    [
      [70, 81],
      [70, 84],
      [85, 84],
      [84, 81],
      [71, 80],
    ],
    ebony,
    'paint',
  )
  rim(
    [
      [86, 81],
      [89, 72],
      [92, 48],
      [93, 16],
      [93, 0],
    ],
    0xc3e7e7,
    'glass',
  )
  for (let i = 0; i < 8; i++) {
    const angle = ((i + 0.5) * Math.PI) / 4
    screw(b, 93 * Math.sin(angle), 43 + 93 * Math.cos(angle), 74, 2.8)
  }
  // Two mechanical telltales behind rolled bezels. The left knife
  // follows the isolator. The right white flag retracts with the spare.
  for (const x of [-50, 50]) {
    b.disc(x, -97, 63, 42, 8, bronze, 'brass', 36)
    b.disc(x, -97, 68, 38, 6, ebony, 'paint', 36)
    b.ring([x, -97, 74], 37, 3.2, gold, 'brass')
    b.disc(x, -97, 81, 35, 2, 0xd0ece7, 'glass', 36)
  }
  for (const s of sides) {
    b.disc(-50 + s * 21, -103, 73, 6, 4, ivory, 'steel')
    b.box([50, -97 + s * 20, 72], [18, 8, 2], bronze, 'brass', 1)
  }
  b.disc(0, 6.6, 81, 8, 5, ebony, 'paint')
  screw(b, 0, 6.6, 84, 4)
}

export function faultMeter(world) {
  const finishes = instrumentFinishes(world.ship)
  const mount = bench('Helm_fault_meter', finishes)
  saddle(mount)
  const root = mount.finish()
  root.position.set(40.03 - 125, world.nav.bridge.floor, 0.33)
  root.rotation.y = Math.PI / 2
  root.scale.setScalar(0.001)
  const casing = bench('Fault meter', finishes)
  casework(casing)
  const face = casing.finish()
  face.position.set(-372, 1465, 72)
  face.rotation.y = 0.35
  root.add(face)
  const map = voltmeterScale()
  const dial = new T.Mesh(
    new T.CircleGeometry(81, 56),
    new T.MeshStandardMaterial({
      map,
      emissiveMap: map,
      emissive: 0xffe6bc,
      roughness: 0.64,
    }),
  )
  dial.name = 'Gyropilot volt scale'
  dial.position.set(0, 43, 72)
  face.add(dial)
  const n = bench('Gyropilot volt needle', finishes)
  n.box([0, 37, 0], [2.4, 93, 2], ebony, 'paint')
  n.box([0, 72, 0.5], [3.1, 23, 2], red, 'paint')
  const hand = n.finish()
  hand.position.set(0, 6.6, 77)
  const k = bench('Isolator repeater', finishes)
  k.box([20, 0, 0], [45, 5, 2], gold, 'brass', 0.8)
  k.disc(39, 0, 0, 4, 3, red, 'paint')
  const knife = k.finish()
  knife.position.set(-71, -103, 77)
  const f = bench('Cartridge repeater', finishes)
  f.box([0, 0, 0], [12, 31, 5], ivory, 'lamp', 2)
  for (const s of sides) f.box([0, s * 16, 0], [14, 8, 5], gold, 'brass', 1)
  const flag = f.finish()
  flag.position.set(50, -97, 76)
  face.add(hand, knife, flag)
  world.prepareInstrument(root)
  function update(run) {
    const part = run.gyropilot
    const action = part.action?.key
    const t = action ? progress(run) : 0
    const open =
      action === 'isolate'
        ? ramp(0, 1, t)
        : action === 'restore'
          ? 1 - ramp(0, 1, t)
          : Number(part.state === 'isolated' || part.state === 'replaced')
    knife.rotation.z = open * 0.81
    flag.position.z = 76 - 10 * (action === 'replace' ? ramp(0.38, 0.8, t) : part.used)
    hand.rotation.z = 0.89 - (run.ship.gyro ? 1.424 + 0.004 * Math.sin(10 * run.realSeconds) : 0)
    dial.material.emissiveIntensity = 0.8 * world.deckLighting.circuits.level('instruments')
  }
  return { root, update, dispose: () => map.dispose() }
}
