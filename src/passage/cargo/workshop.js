import * as T from 'three'
import { brass, ebony, enamel, red, steel } from '../hardware.js'
import { pressTicks } from '../breakage.js'
import { ramp } from '../route.js'
import { shop, plank } from './timber.js'
import { bag } from './tools.js'

const bronze = 0x8e5732,
  bright = 0xedb568,
  nickel = 0xc3c6b7,
  green = 0x143336
const sides = [-1, 1]

function screw(b, x, y, z, r = 0.01) {
  b.disc(x, y, z, r, 0.006, bright)
  b.box([x, y, z + 0.003], [1.5 * r, 0.002, 0.001], ebony, 'grip', 0, [0, 0, x * 21 - y * 8])
}

function shoes(b, half, top) {
  for (const x of [-half, half]) {
    for (const z of [-0.29, 0.29]) {
      b.box([x, 0.016, z], [0.147, 0.032, 0.124], ebony, 'alloy', 0.007)
      b.box([x, 0.049, z], [0.112, 0.045, 0.116], steel, 'alloy', 0.009)
      b.box([x, top / 2 + 0.03, z], [0.078, top - 0.06, 0.086], enamel, 'paint', 0.012)
      for (const h of [0.08, top - 0.055]) b.box([x, h, z], [0.089, 0.026, 0.1], brass, 'alloy', 0.004)
      for (const s of sides) {
        const a = x + s * 0.063
        b.rod([a, 0.032, z], [a, 0.043, z], 0.01, nickel, 'alloy', 6)
      }
    }
    b.box([x, 0.19, 0], [0.056, 0.062, 0.55], green, 'paint')
  }
}

// A rebated drawer with a drop bail on two turned pivots. The front
// corners of the varnish are rubbed through where the handle strikes.
function drawer(b, y, width, height, face) {
  plank(b, width, height, [0, y, face - 0.025], 0xb46434, y * 12)
  b.box([0, y, face], [width - 0.077, height - 0.059, 0.013], 0x753a22, 'wood', 0.006)
  for (const s of sides) {
    const x = s * 0.128
    b.disc(x, y + 0.02, face + 0.01, 0.034, 0.009, bronze)
    b.disc(x, y + 0.02, face + 0.023, 0.02, 0.023, bright)
    b.rod([x, y + 0.02, face + 0.028], [x, y - 0.037, face + 0.053], 0.009, brass)
    b.box([x, y - 0.032, face + 0.007], [0.025, 0.004, 0.001], 0xc48649, 'grip')
    screw(b, s * (width / 2 - 0.019), y, face, 0.008)
  }
  b.rod([-0.135, y - 0.037, face + 0.053], [0.135, y - 0.037, face + 0.053], 0.013, bright)
  b.rod([-0.094, y - 0.037, face + 0.053], [0.094, y - 0.037, face + 0.053], 0.017, ebony, 'grip')
}

function moving(root, part) {
  part.traverse((node) => {
    if (node.isMesh) node.userData.skipWorkShadow = true
  })
  root.add(part)
  return part
}

// A shielded tubular work light over the cradle or press. The wash
// affects only the fitting, with no scene lights or extra shadow passes.
function shade(b, h, z) {
  b.box([0, h + 0.031, z], [0.566, 0.025, 0.121], green, 'paint', 0.009)
  b.box([0, h + 0.008, z + 0.052], [0.552, 0.047, 0.022], enamel, 'paint', 0.006)
  b.box([0, h - 0.012, z + 0.064], [0.548, 0.007, 0.005], bright, 'alloy')
  for (const s of sides) {
    const x = 0.249 * s
    b.rod([x, h, z], [x + 0.027 * s, h, z], 0.033, brass)
    b.box([x, h + 0.016, z], [0.026, 0.056, 0.13], brass, 'alloy', 0.006)
    screw(b, x, h + 0.014, z + 0.066, 0.007)
  }
}

const wash = /* glsl */ `
  {
    vec3 d = workshopLamp.xyz - shipPosition;
    d.x -= clamp(d.x, -.21, .21);
    float d2 = max(dot(d,d), .0001);
    vec3 ray = d * inversesqrt(d2);
    vec3 level = vec3(1.,.8,.56) * workshopLamp.w;
    directLight.direction = mat3(viewMatrix)*mat3(shipWorld)*ray;
    directLight.color = level * smoothstep(.05,.65,ray.y) * 1.32 / (.26 + 2.2*d2);
    RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    reflectedLight.indirectDiffuse += material.diffuseColor * level * (.042 + .136/(.46 + 2.*d2));
  }
`

export function workLight({ ship, deckLighting }, { root, lamp: [h, z, circuit] }) {
  const lamp = new T.Vector4(root.position.x, root.position.y + h, root.position.z - z, 0)
  const finishes = new Map(),
    skins = new Map()
  ship.getObjectByName('Helm_consoles_and_binnacles')?.traverse((n) => {
    if (n.isMesh) skins.set(n.material.name, n.material)
  })
  root.traverse((node) => {
    if (!node.isMesh) return
    // Keep the repair satchel at frame 152 on its original finish.
    const original = node.material
    if (!finishes.has(original)) {
      const m = original.clone()
      // MeshStandardMaterial.clone resets the enclosed-deck shader flags.
      m.defines = { ...original.defines }
      const skin = skins.get(node.name.endsWith('_alloy') ? 'Brushed aluminium' : 'Helm lacquer')
      if (skin && !m.map && m.metalness > 0.1) {
        m.normalMap = skin.normalMap
        m.normalScale.setScalar(0.53)
        m.roughnessMap = skin.roughnessMap
      }
      m.onBeforeCompile = (shader, renderer) => {
        original.onBeforeCompile.call(original, shader, renderer)
        shader.uniforms.workshopLamp = { value: lamp }
        shader.fragmentShader =
          'uniform vec4 workshopLamp;\n' +
          shader.fragmentShader.replace(
            '#include <aomap_fragment>',
            wash + '\n#include <aomap_fragment>',
          )
      }
      m.customProgramCacheKey = () => 'ship-inside-workshop'
      finishes.set(original, m)
    }
    node.material = finishes.get(original)
  })
  const bulb = new T.Mesh(
    new T.CylinderGeometry(0.016, 0.016, 0.501, 12).rotateZ(Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffe6bc }),
  )
  bulb.position.set(0, h, z)
  bulb.userData.skipWorkShadow = true
  root.add(bulb)
  return () => {
    lamp.w = deckLighting.circuits.power(circuit)
    bulb.material.color.setHex(0xffe6bc).multiplyScalar(0.01 + lamp.w)
  }
}

// The reserve satchel is the same pattern as the one at frame 152.
// Its brass guard drops when the pack leaves the cradle. Keep the empty
// bay and open guard visible until the yard clears the consignment.
export function spareCabinet() {
  const b = shop('P04_spares')
  shoes(b, 0.426, 0.31)
  b.box([0, 0.49, 0], [0.963, 0.565, 0.686], green, 'paint', 0.015)
  for (const y of [0.36, 0.619]) drawer(b, y, 0.837, 0.231, 0.352)
  b.box([0, 1.15, -0.307], [0.938, 0.81, 0.068], enamel, 'paint', 0.01)
  for (let i = -3; i <= 3; i++)
    b.box([i * 0.124, 1.15, -0.267], [0.118, 0.758, 0.025], 0x694129, 'wood', 0.004)
  for (const s of sides) {
    const x = 0.452 * s
    b.box([x, 1.15, 0], [0.056, 0.782, 0.685], enamel, 'paint', 0.01)
    b.box([x, 0.869, 0.347], [0.054, 1.32, 0.021], enamel, 'paint', 0.009)
    b.box([x, 0.874, 0.359], [0.008, 1.25, 0.006], brass, 'alloy')
    for (const h of [0.257, 0.49, 0.747, 1.44]) screw(b, x, h, 0.364)
    for (const y of [0.84, 1.46])
      b.box([s * 0.481, y, 0.004], [0.012, 0.059, 0.68], 0x38625b, 'paint', 0.004)
    b.rod([x, 0.795, 0.365], [x, 0.975, 0.365], 0.022, brass)
    b.disc(x, 0.957, 0.38, 0.032, 0.043, nickel, 'alloy', 8)
    screw(b, x, 0.957, 0.403, 0.015)
  }
  for (const h of [0.781, 1.549]) {
    b.box([0, h, 0], [0.992, 0.054, 0.751], 0x245d59, 'paint', 0.015)
    b.box([0, h, 0.377], [0.971, 0.013, 0.009], bright, 'alloy', 0.004)
    for (const s of sides) b.box([s * 0.437, h, 0.374], [0.111, 0.047, 0.018], brass, 'alloy', 0.008)
  }
  // Leather-lined shelf and fixed retaining cups.
  b.box([0, 0.816, 0.056], [0.831, 0.018, 0.575], 0x382823, 'grip')
  for (const x of [-0.35, 0.35]) b.box([x, 0.86, 0.157], [0.058, 0.089, 0.338], bronze, 'alloy', 0.013)
  const lamp = [1.489, 0.391, 'hold-port-123--5']
  shade(b, ...lamp)
  const root = b.finish()
  const kit = moving(root, bag())
  kit.name = 'P04 reserve satchel'
  kit.scale.setScalar(1.25)
  const latch = shop('P04_retainer')
  latch.rod([-0.463, 0, 0], [0.463, 0, 0], 0.011, steel)
  for (const x of [-0.368, 0.368]) latch.rod([x, 0, 0], [x, 0.134, 0], 0.015, bright)
  latch.rod([-0.38, 0.134, 0], [0.38, 0.134, 0], 0.014, brass)
  latch.rod([-0.098, 0.134, 0], [0.098, 0.134, 0], 0.023, red, 'paint')
  const bar = moving(root, latch.finish())
  bar.position.set(0, 0.957, 0.379)
  function update(run) {
    const issued = run.breakage?.kit
    const age = issued ? run.steps - issued.step : 0
    bar.rotation.x = 2.85 * ramp(0, 12, age)
    kit.visible = age < 22
    const pull = ramp(8, 22, age)
    kit.position.set(0, 0.995 + 0.07 * pull, 0.15 + 0.395 * pull)
    kit.rotation.x = -0.17 * pull
  }
  return { root, update, lamp }
}

function frame(b) {
  shoes(b, 0.54, 0.815)
  for (const x of [-0.54, 0.54]) {
    b.rod([x, 0.28, 0.29], [x, 0.78, -0.29], 0.021, bronze)
    b.rod([x, 0.28, -0.29], [x, 0.78, 0.29], 0.021, bronze)
    for (const y of [0.23, 0.702]) {
      b.disc(x, y, 0.335, 0.029, 0.008, bronze)
      b.disc(x, y, 0.344, 0.02, 0.02, nickel, 'alloy', 6)
    }
  }
  b.box([0, 0.721, 0], [1.141, 0.202, 0.635], green, 'paint', 0.013)
  drawer(b, 0.715, 0.98, 0.17, 0.338)
  b.box([0, 0.215, 0], [1.05, 0.042, 0.618], 0x784829, 'wood', 0.006)
  for (let i = 0; i < 4; i++) {
    plank(
      b,
      0.864 - 0.028 * i,
      0.363,
      [0.017 * i, 0.264 + i * 0.055, 0.04],
      i % 2 ? 0xbc7544 : 0xe7a765,
      i,
      [-Math.PI / 2, 0, 0.026 * i],
    )
  }
  for (const x of [-0.269, 0.273]) {
    b.box([x, 0.346, 0.045], [0.051, 0.23, 0.433], 0x57321f, 'grip', 0.005)
    b.box([x, 0.347, 0.264], [0.06, 0.069, 0.008], bright, 'alloy', 0.003)
    b.box([x, 0.347, 0.269], [0.044, 0.055, 0.006], 0x68351a, 'grip')
    b.disc(x, 0.326, 0.273, 0.006, 0.004, brass)
  }
  // Twin planks, end caps, ruler nick marks and the worn front arris.
  for (const s of sides) {
    plank(b, 1.273, 0.393, [0, 0.847, s * 0.2], 0xe0a26a, 3 * s, [-Math.PI / 2, 0, 0])
    b.box([s * 0.633, 0.846, 0], [0.034, 0.062, 0.822], brass, 'alloy', 0.005)
    for (const z of [-0.34, 0.34])
      b.rod([s * 0.633, 0.875, z], [s * 0.633, 0.881, z], 0.012, steel, 'alloy', 6)
  }
  b.box([0, 0.841, 0.397], [1.253, 0.016, 0.011], bronze, 'alloy')
  for (const [x, w] of [
    [-0.44, 0.081],
    [-0.31, 0.04],
    [0.18, 0.117],
    [0.47, 0.058],
  ]) {
    b.box([x, 0.851, 0.397], [w, 0.003, 0.005], 0xf0c892, 'wood', 0, [0, 0, -0.036])
    b.box([x + 0.024, 0.839, 0.403], [w * 0.54, 0.002, 0.001], bright, 'alloy')
  }
  for (let i = -28; i <= 28; i++)
    b.box([i * 0.02, 0.872, 0.381], [0.0022, 0.002, i % 5 ? 0.012 : 0.026], ebony, 'grip')
}

// Hand-operated gang press. Two guides carry the platen square to
// the timber. Its seven pilots line up with the three-board repair.
export function servicePress() {
  const b = shop('P04_bench')
  frame(b)
  b.box([0, 0.897, -0.01], [1.103, 0.051, 0.598], green, 'paint', 0.014)
  b.box([0, 0.931, -0.01], [0.842, 0.017, 0.459], steel, 'alloy', 0.006)
  for (const s of sides) {
    const x = 0.454 * s
    b.rod([x, 0.92, -0.048], [x, 1.561, -0.048], 0.038, nickel, 'alloy', 20)
    for (const h of [0.987, 0.996, 1.447, 1.456])
      b.rod([x, h, -0.048], [x, h + 0.004, -0.048], 0.039, bronze)
    for (const h of [0.929, 1.469, 1.568]) {
      b.rod([x, h, -0.048], [x, h + 0.055, -0.048], 0.067, brass, 'alloy', 18)
      b.rod([x, h, -0.048], [x, h + 0.012, -0.048], 0.075, bronze, 'alloy', 18)
    }
    for (const z of [-0.233, 0.219]) b.rod([x, 0.92, z], [x, 0.95, z], 0.022, bright, 'alloy', 6)
    b.rod([x, 1.623, -0.048], [x, 1.646, -0.048], 0.039, steel, 'alloy', 6)
  }
  b.box([0, 1.554, -0.048], [1.128, 0.113, 0.19], enamel, 'paint', 0.024)
  b.box([0, 1.554, 0.048], [1.065, 0.073, 0.012], brass, 'alloy', 0.006)
  b.box([0, 1.554, 0.054], [1.043, 0.054, 0.009], green, 'paint', 0.004)
  for (const x of [-0.451, -0.322, 0.319, 0.456]) screw(b, x, 1.554, 0.059, 0.014)
  b.box([0, 1.476, -0.042], [0.265, 0.328, 0.224], green, 'paint', 0.032)
  b.rod([0, 1.626, -0.04], [0, 1.65, -0.04], 0.08, brass, 'alloy', 20)
  b.rod([0, 1.65, -0.04], [0, 1.664, -0.04], 0.072, bronze, 'alloy', 20)
  b.disc(0, 1.463, 0.081, 0.127, 0.039, brass, 'alloy', 32)
  b.disc(0, 1.463, 0.109, 0.107, 0.022, ebony, 'paint', 32)
  b.disc(0, 1.463, 0.151, 0.052, 0.084, steel)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    screw(b, 0.092 * Math.cos(a), 1.463 + 0.092 * Math.sin(a), 0.121)
  }
  for (const x of [-0.179, 0.179]) {
    b.rod([x, 1.61, -0.048], [x, 1.826, -0.048], 0.012, brass)
    b.rod([x, 1.826, -0.048], [x, 1.826, 0.403], 0.012, bright)
    b.cap([x, 1.826, -0.048], 0.017, bronze, 'alloy')
    b.rod([x, 1.603, -0.048], [x, 1.644, -0.048], 0.023, steel, 'alloy', 6)
  }
  const lamp = [1.801, 0.409, 'hold-port-128--5']
  shade(b, ...lamp)
  const root = b.finish()
  const wheel = shop('P04_handwheel')
  wheel.ring([0, 0, 0], 0.244, 0.019, red, 'paint')
  wheel.ring([0, 0, 0.006], 0.224, 0.006, bright)
  // Worn enamel on the rim opposite the crank.
  for (const [a, span] of [
    [-1.42, 0.061],
    [-1.34, 0.12],
    [0.64, 0.04],
    [2.77, 0.092],
  ]) {
    const scuff = new T.TorusGeometry(0.244, 0.0193, 8, 3, span).rotateZ(a)
    wheel.paint(scuff, [0, 0, 0], bronze, 'alloy')
  }
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5
    wheel.rod([0, 0, 0], [0.237 * Math.sin(a), 0.237 * Math.cos(a), 0], 0.011, bright)
  }
  wheel.disc(0, 0, 0, 0.065, 0.06, brass)
  wheel.disc(0, 0, 0.037, 0.041, 0.022, bright, 'alloy', 6)
  wheel.disc(0, 0, 0.052, 0.021, 0.009, steel)
  wheel.disc(0, 0.232, 0.036, 0.028, 0.062, brass)
  wheel.disc(0, 0.232, 0.111, 0.022, 0.104, ebony, 'grip')
  wheel.cap([0, 0.232, 0.162], 0.022, ebony, 'grip')
  const handle = moving(root, wheel.finish())
  handle.position.set(0, 1.463, 0.212)
  const ram = shop('P04_platen')
  ram.rod([0, 0.076, -0.04], [0, 0.49, -0.04], 0.06, nickel)
  for (const s of sides) ram.rod([s * 0.454, 0, -0.048], [s * 0.454, 0.11, -0.048], 0.06, brass)
  ram.box([0, 0.055, -0.039], [0.915, 0.086, 0.15], enamel, 'paint', 0.015)
  ram.box([0, 0.004, 0], [0.748, 0.027, 0.403], nickel, 'alloy', 0.005)
  const pilot = shop('P04_pilot_holes')
  for (const z of [-0.126, 0, 0.126]) {
    for (const x of z > 0 ? [-0.31, 0, 0.31] : [-0.31, 0.31]) {
      ram.rod([x, -0.014, z], [x, -0.069, z], 0.019, brass)
      ram.rod([x, -0.069, z], [x, -0.086, z], 0.008, ebony)
      pilot.rod([x, 0.024, z], [x, 0.0258, z], 0.008, 0x4a2d17, 'grip', 9)
    }
  }
  const slide = moving(root, ram.finish())
  const stock = shop('P04_patch')
  for (let i = -1; i <= 1; i++)
    plank(stock, 0.736, 0.114, [0, 0, 0.126 * i], i ? 0xf0bc7b : 0xe2a660, i, [-Math.PI / 2, 0, 0])
  const boards = moving(root, stock.finish())
  const holes = moving(boards, pilot.finish())
  function update(run) {
    const kit = run.breakage?.kit
    const t = kit?.source === 'bench' ? (run.steps - kit.step) / pressTicks : 0
    const stroke = ramp(0, 0.43, t) - ramp(0.52, 0.87, t)
    handle.rotation.z = -0.56 + 2.52 * stroke
    slide.position.y = 1.211 - 0.15 * stroke
    boards.position.set(0, 0.965, 0.318 * ramp(0.82, 1, t))
    boards.visible = t < 1
    holes.visible = t >= 0.43
  }
  return { root, update, lamp }
}
