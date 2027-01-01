import * as T from 'three'
import { bench, turning, ebony, steel, ivory } from '../hardware.js'

// Millimetres from the rudder pedestal. X points starboard, Y up, Z aft
// towards the captain. Only the completed assembly is scaled to metres.
const gold = 0xfff9ea,
  bronze = 0xac815e,
  green = 0x254244,
  copper = 0xca6932
const halfPi = Math.PI / 2
const column = { x: 40.03, y: -0.33 }
const drum = [344, 1460, 0]
export const spindle = { x: column.x + drum[2] / 1000, y: column.y + drum[0] / 1000 }
const pivot = [305, 1240, 150]
export const stopAngle = 0.72

// A thin crystal is almost clear head-on. At grazing angles show the
// reflected bridge in the curved edge, still using the helm's room probe.
function crystal() {
  const glass = new T.MeshPhysicalMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    roughness: 0.052,
    metalness: 0.68,
    opacity: 0.085,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    reflectivity: 0.95,
  })
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float edge = 1. - saturate(dot(normal,normalize(vViewPosition)));
      diffuseColor.a += .52 * pow(edge,2.4);
      outgoingLight += totalSpecular * 3.8;
      #include <opaque_fragment>
    `,
    )
  }
  return glass
}

// Use the original helm's grain and wear without changing the map transforms
// of the fixed gauges. All the machined parts share a batch per finish.
export function instrumentFinishes(ship) {
  const skins = new Map()
  ship.getObjectByName('Helm_consoles_and_binnacles').traverse((n) => {
    if (n.isMesh) skins.set(n.material.name, n.material)
  })
  function metal(name) {
    const material = skins.get(name).clone()
    material.color.setHex(0xffffff)
    material.side = T.FrontSide
    material.vertexColors = true
    material.roughness *= name === 'Helm lacquer' ? 0.64 : 0.86
    return material
  }
  return {
    brass: metal('Patinated brass'),
    steel: metal('Brushed aluminium'),
    paint: metal('Helm lacquer'),
    lamp: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.31, metalness: 0.1 }),
    glass: crystal(),
  }
}
function screw(b, point, face = false, skew = 0.45) {
  const [x, y, z] = point
  const p = (n) => (face ? [x, y, z + n] : [x + n, y, z])
  b.rod(p(-1), p(2), 6, bronze, 'brass')
  b.rod(p(1.7), p(3), 4.6, ivory, 'steel')
  b.box(p(3), [7.8, 1.35, 0.35], ebony, 'paint', 0, face ? [0, 0, skew] : [skew, halfPi, 0])
}

function saddle(b) {
  // The casting sits between the upper trim and the bank of four vents.
  b.box([221, 1363, -10], [14, 382, 174], ebony, 'paint', 6)
  b.box([228, 1363, -10], [9, 372, 162], gold, 'brass', 4)
  b.box([232, 1363, -10], [10, 364, 154], green, 'paint', 5)
  for (const z of [-71, 51])
    for (const y of [1199, 1527]) screw(b, [237, y, z], false, z * 0.022 + y * 0.013)
  b.box([300, 1348, 0], [162, 18, 119], bronze, 'brass', 8)
  b.box([303, 1345, 0], [150, 13, 103], green, 'paint', 5)
  b.box([284, 1250, 30], [116, 121, 139], green, 'paint', 11)
  b.box([302, 1240, 101], [135, 109, 14], gold, 'brass', 6)
  b.box([302, 1240, 107], [126, 100, 14], ebony, 'paint', 6)
  for (const x of [251, 352])
    for (const y of [1205, 1275]) screw(b, [x, y, 114], true, 0.03 * x + 0.05 * y)
  // Exposed oil feed from the clutch housing to the lower bearing.
  for (const z of [-15, 42]) {
    const line = new T.CatmullRomCurve3([
      new T.Vector3(337, 1250, z),
      new T.Vector3(367, 1250, z),
      new T.Vector3(382, 1264, z),
      new T.Vector3(382, 1346, z),
    ])
    b.paint(new T.TubeGeometry(line, 14, 5, 10), [0, 0, 0], copper, 'steel')
    b.rod([339, 1250, z], [355, 1250, z], 10, gold, 'brass', 6)
    b.rod([382, 1324, z], [382, 1349, z], 9, gold, 'brass', 6)
    b.rod([382, 1317, z], [382, 1325, z], 8, ebony, 'paint')
  }
}

// Outer housing and the fixed jewel cups on either side of the spindle.
function bell(b) {
  const shell = (profile, color = gold, kind = 'brass') =>
    b.paint(turning(profile, 48, 340), drum, color, kind)
  shell([[-106, 0], [-106, 96], [-104, 102], [-98, 102], [-96, 100], [-96, 0]])
  shell([[-97, 0], [-97, 98], [-94, 100], [-80, 100], [-78, 97], [-78, 0]], green, 'paint')
  shell([[-91, 99], [-91, 100.8], [-89, 100.8], [-89, 99]])
  shell([[82, 0], [82, 97], [84, 98], [89, 97], [94, 89], [101, 57], [102, 0]], green, 'paint')
  shell([[97, 67], [101, 67], [103, 64], [104, 28], [111, 26], [113, 23], [113, 0]])
  shell([[113, 0], [113, 21], [115, 20], [116, 14], [116, 0]], ebony, 'paint')
  b.rod([344, 1575, 0], [344, 1580, 0], 13, gold, 'brass', 6)
  b.box([344, 1580, 0], [16, 0.5, 2], ebony, 'paint', 0, [0, 0.47, 0])
  for (const s of [-1, 1]) {
    const part = (points, ...args) =>
      shell(s === 1 ? points : points.map(([y, r]) => [-y, r]).reverse(), ...args)
    part([
      [64, 87], [64, 98], [66, 102], [70, 102], [72, 98], [79, 98],
      [80, 102], [83, 101], [83, 0], [78, 0], [78, 87], [64, 87],
    ])
    part([[73, 98], [74, 99], [77, 99], [78, 98]], bronze)
    part([[53, 0], [53, 19], [58, 23], [66, 23], [66, 36], [72, 39], [73, 80], [79, 84], [79, 0]])
    part([[44, 0], [44, 12], [48, 17], [53, 17], [54, 14], [54, 0]], steel, 'steel')
    part([[40, 8], [40, 11], [42, 13], [45, 13], [45, 8]], 0x601f11, 'paint')
    part(
      [[68, 39], [65, 40], [63, 46], [62, 58], [63, 70], [65, 77], [69, 80], [75, 82], [75, 38], [68, 39]],
      0x677470,
      'lamp',
    )
    part([[64, 37], [61, 40], [61, 44], [64, 45], [66, 44], [66, 37]], bronze)
    part([[63, 73], [62, 76], [63, 80], [74, 82], [74, 78], [63, 73]])
  }
  // Reflective blown glass, gasketed between the two brass retaining rings.
  shell(
    [[-69, 87], [-63, 89], [-51, 91], [-26, 92], [0, 92.4], [26, 92], [51, 91], [63, 89], [69, 87]],
    0xb4e3de,
    'glass',
  )
  for (let i = 0; i < 4; i++) {
    const a = halfPi * (i + 0.64),
      x = drum[0] + Math.cos(a) * 96,
      z = Math.sin(a) * 96
    b.rod([x, 1394, z], [x, 1526, z], 3.2, gold, 'brass')
    for (const s of [-1, 1]) {
      const foot = (h) => [x, drum[1] + h * s, z]
      b.rod(foot(51), foot(54), 5, ebony, 'paint')
      b.rod(foot(54), foot(66), 6, gold, 'brass')
      b.rod(foot(62), foot(72), 7, ivory, 'steel', 6)
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * halfPi) / 2,
      x = drum[0] + Math.sin(a) * 81,
      z = Math.cos(a) * 81
    b.rod([x, 1553, z], [x, 1558, z], 7, bronze, 'brass', 12)
    b.rod([x, 1557, z], [x, 1561, z], 5, ivory, 'steel', 6)
    b.box([x, 1561, z], [7, 0.5, 1.35], ebony, 'paint', 0, [0, a * 0.6, 0])
  }
  // Both drives share this spindle. Only the sleeves, arms and rims spin.
  shell([[-49, 9], [49, 9]], ivory, 'steel')
  for (const s of [-1, 1]) {
    const level = (h) => [drum[0], drum[1] + h * s, drum[2]]
    b.rod(level(27), level(32), 13, copper, 'steel')
    b.rod(level(36), level(40), 11, gold, 'brass')
  }
}

// The weighted arms and split rim show the rotation edge-on and from above.
function flywheel(m) {
  const b = bench('Boreas rotor', m)
  const turn = (p, c = gold, k = 'brass') => b.paint(turning(p, 36, 340), [0, 0, 0], c, k)
  turn([[-22, 9], [-22, 18], [-18, 23], [18, 23], [22, 18], [22, 9]])
  turn([[-15, 21], [-15, 24], [15, 24], [15, 21]], 0x303433, 'paint')
  turn([[-9, 63], [-8, 71], [-6, 74], [6, 74], [8, 71], [9, 63], [6, 61], [-6, 61], [-9, 63]])
  for (const s of [-1, 1]) {
    const p = (r, h) => [s * r, h, 0]
    for (const z of [-1, 1]) b.rod([0, z * 16, 0], p(57, z * 4), 4, gold, 'brass')
    b.rod(p(12, 0), p(72, 0), 6, ivory, 'steel')
    b.rod([0, 0, s * 21], [0, 0, s * 67], 5, gold, 'brass')
    b.cap(p(56, 0), 15, gold, 'brass')
    b.rod(p(65, 0), p(78, 0), 10, ebony, 'paint')
    b.rod(p(76, 0), p(80, 0), 7, s < 0 ? ivory : 0xe74623, 'paint')
    b.rod(p(79, 0), p(81, 0), 3, gold, 'brass', 6)
    // Asymmetrical lacquer inlays pass the glass uprights once per revolution.
    const sector = new T.CylinderGeometry(74.5, 74.5, 9, 16, 1, true, s * halfPi + 0.25, 2.64)
    b.paint(sector, [0, 0, 0], s < 0 ? 0x912814 : green, 'paint')
  }
  for (let i = 0; i < 16; i++) {
    if (i % 8 === 0) continue
    const a = (i * Math.PI) / 8
    const mark = [74.6 * Math.cos(a), 0, 74.6 * Math.sin(a)]
    b.box(mark, [1, 8, i % 4 ? 2 : 5], ivory, 'steel', 0, [0, -a, 0])
  }
  const rotor = b.finish()
  rotor.position.set(...drum)
  return rotor
}

// Mk II carries a second balanced wheel below the first. Its three pairs
// of spokes and enamel scale distinguish the two senses of rotation.
function counterwheel(m) {
  const b = bench('Boreas counterwheel', m)
  const turn = (profile, colour = gold, kind = 'brass') =>
    b.paint(turning(profile, 48, 340), [0, 0, 0], colour, kind)
  turn([[-15, 9], [-15, 18], [-12, 21], [11, 21], [14, 17], [14, 9]])
  turn([[-8, 21], [-8, 22], [8, 22], [8, 21]], green, 'paint')
  turn([[-10, 62], [-10, 72], [-8, 77], [8, 77], [10, 72], [10, 62], [7, 60], [-7, 60], [-10, 62]])
  turn([[-6, 77], [-6, 77.5], [6, 77.5], [6, 77]], 0x228881, 'paint')
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12
    const p = (r, h) => [Math.cos(a) * r, h, Math.sin(a) * r]
    if (i % 8 === 1) {
      for (const h of [-9, 9]) b.rod(p(15, h), p(58, 0), 3.6, gold, 'brass')
      b.cap(p(55, 0), 12, gold, 'brass')
      b.rod(p(69, 0), p(80, 0), 9, ebony, 'paint')
      b.rod(p(79, 0), p(81, 0), 6.5, ivory, 'paint')
      b.rod(p(80, 0), p(82, 0), 3.5, bronze, 'brass', 6)
    } else {
      const major = i % 4 === 3
      b.box(p(77.7, 0), [1, major ? 11 : 6, major ? 5 : 2], ivory, 'paint', 0, [0, -a, 0])
    }
  }
  const wheel = b.finish()
  wheel.position.set(drum[0], drum[1] - 22, drum[2])
  return wheel
}

function quadrant(b) {
  const [x, y, z] = pivot
  const p = (a, r, d) => [x + Math.cos(a) * r, y + Math.sin(a) * r, z + d]
  const arc = (radius, thickness, d, c, k, angle) => {
    const a = new T.TorusGeometry(radius, thickness, 8, 32, angle * 2)
    b.paint(a.rotateZ(-angle), [x, y, z + d], c, k)
  }
  // The brass slot is behind the lever, with a solid stop at each end.
  arc(76, 10, -32, gold, 'brass', 0.99)
  arc(76, 6, -26, ebony, 'paint', 0.96)
  for (const s of [-1, 1]) {
    // Centre the pins one shaft radius and one pin radius past each stop.
    const a = s * (stopAngle + Math.asin((9 + 9) / 77))
    b.rod(p(a, 77, -36), p(a, 77, 11), 9, gold, 'brass', 16)
    b.rod(p(a, 77, 9), p(a, 77, 15), 10, ivory, 'steel', 6)
  }
  for (let i = -4; i <= 4; i++)
    b.rod(p(0.164 * i, 71, -21), p(0.164 * i, 81, -21), 1.25, ivory, 'steel', 6)
  b.disc(x, y, 122, 42, 18, bronze, 'brass', 32)
  b.disc(x, y, 135, 36, 13, green, 'paint', 32)
  b.disc(x, y, 141, 32, 8, gold, 'brass', 32)
}

function clutch(m) {
  const b = bench('Boreas lever', m)
  b.paint(
    turning([[18, 16], [39, 13], [55, 9], [94, 9], [107, 15], [117, 15]], 20, 340).rotateZ(-halfPi),
    [0, 0, 0],
    gold,
    'brass',
  )
  b.disc(0, 0, 0, 27, 19, steel, 'steel', 32)
  b.disc(0, 0, 10, 26, 6, gold, 'brass', 32)
  b.disc(0, 0, 14, 21, 5, green, 'paint', 32)
  b.disc(0, 0, 19, 13, 9, gold, 'brass', 6)
  screw(b, [0, 0, 23], true)
  const lever = b.finish()
  lever.position.set(...pivot)
  const knob = bench('Boreas grip', m)
  const handle = (points, color, kind) =>
    knob.paint(turning(points, 28, 340).rotateZ(-halfPi), [0, 0, 0], color, kind)
  handle(
    [[-40, 0], [-40, 17], [-38, 20], [-33, 20], [-32, 17], [-28, 17], [-26, 21], [-23, 21], [-23, 0]],
    gold,
    'brass',
  )
  handle(
    [
      [-24, 0], [-24, 20], [-22, 23], [-16, 22], [-10, 22],
      [6, 28], [16, 29], [25, 26], [31, 20], [34, 10],
      [34, 0],
    ],
    0xb5311a,
    'paint',
  )
  for (const x of [-17, -12]) {
    handle([[x - 1, 21], [x - 1, 22.4], [x + 1, 22.4], [x + 1, 21]], 0x58170e, 'paint')
  }
  handle([[31, 9], [33, 12], [36, 9], [37, 0]], gold, 'brass')
  const grip = knob.finish()
  grip.position.x = 144
  lever.add(grip)
  return lever
}

// Bake the short reach of the two annular diffusers into a second UV set.
// The cups, rotor and glass pick up the light without a scene-wide pair of
// point lights. Radial symmetry keeps the mask valid as the rotor spins.
function instrumentLight(panel) {
  const dimmer = new T.DataTexture(new Uint8Array([0, 0, 0, 255, 255, 255, 255, 255]), 2, 1)
  dimmer.magFilter = dimmer.minFilter = T.LinearFilter
  dimmer.channel = 1
  dimmer.needsUpdate = true
  const bulbs = new Set()
  const centre = new T.Vector3(...drum),
    delta = new T.Vector3()
  panel.updateMatrixWorld()
  panel.traverse((n) => {
    if (!n.isMesh) return
    const { position, normal, color } = n.geometry.attributes
    const uv = new T.BufferAttribute(new Float32Array(position.count * 2), 2)
    const opal = n.name === 'Helm_Boreas_lamp'
    const glass = n.material.transparent
    for (let i = 0; i < position.count; i++) {
      delta.fromBufferAttribute(position, i).applyMatrix4(n.matrixWorld).sub(centre)
      const r = Math.hypot(delta.x, delta.z),
        h = Math.abs(delta.y)
      const facing = normal.getY(i) * Math.sign(delta.y)
      const pool = T.MathUtils.smoothstep(h, 0, 64)
      let light = 0
      if (opal) light = 1 - 0.84 * T.MathUtils.smoothstep(Math.abs(r - 58), 0, 18)
      else if (glass) light = 0.035 + 0.78 * pool
      else if (h < 68 && r < 99) light = (0.019 + 0.082 * pool) * (0.72 + 0.28 * facing)
      // Interpolate between pixel centres on the black-to-white strip.
      uv.setXY(i, 0.25 + 0.5 * light, 0.5)
      if (!glass && !opal) {
        // Recesses at the bearing cups, rear plate and the underside of the cap.
        const occlusion =
          (0.55 + 0.45 * T.MathUtils.smoothstep(delta.x, -117, -64)) *
          (h < 70 && r < 94 ? 0.69 + 0.18 * facing : 0.83 + 0.17 * normal.getY(i))
        color.setXYZ(
          i,
          color.getX(i) * occlusion,
          color.getY(i) * occlusion,
          color.getZ(i) * occlusion,
        )
      }
    }
    n.geometry.setAttribute('uv1', uv)
    n.material.emissiveMap = dimmer
    bulbs.add(n.material)
  })
  return (colour, level) => {
    for (const m of bulbs) {
      m.emissive.copy(colour)
      m.emissiveIntensity = level * 1.72
    }
  }
}

export function gyrostat(world) {
  const finishesByKind = instrumentFinishes(world.ship)
  const b = bench('Helm_Boreas', finishesByKind)
  saddle(b)
  bell(b)
  quadrant(b)
  const panel = b.finish()
  const rotor = flywheel(finishesByKind),
    counter = counterwheel(finishesByKind),
    lever = clutch(finishesByKind)
  // A second narrow inlay on the same foot identifies the Mk II drive.
  const second = bench('Boreas second inlay', finishesByKind)
  second.paint(
    turning([[-86, 99], [-86, 100.8], [-84, 100.8], [-84, 99]], 48, 340),
    drum,
    gold,
    'brass',
  )
  const band = second.finish()
  panel.add(rotor, counter, lever, band)
  world.prepareInstrument(panel)
  const illuminate = instrumentLight(panel)
  panel.position.set(column.x - 125, world.nav.bridge.floor, -column.y)
  panel.rotation.y = halfPi
  panel.scale.setScalar(0.001)
  function twin(enabled) {
    // Leave 4 mm between the two bearing sleeves inside the original bell.
    rotor.position.y = drum[1] + (enabled ? 18 : 0)
    band.visible = counter.visible = enabled
  }
  twin(false)
  return { panel, lever, rotor, counter, band, twin, illuminate }
}
