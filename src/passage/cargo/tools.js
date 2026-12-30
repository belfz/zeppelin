import { Group, Mesh } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { shop, plank } from './timber.js'
import { brass, steel, ebony } from '../hardware.js'
import { strikes, workTicks } from '../breakage.js'
import { ramp, mix } from '../route.js'

const hide = 0x9b4726,
  stitching = 0xeec18c,
  nickel = 0xb6b8ad,
  burnished = 0xe6a652
// Face at the origin. The hammer socket, claw and tapered ash grip all
// turn together. Use the same tool on the gallery hook and at the skid.
function hammer() {
  const b = shop('claw_hammer')
  b.box([0, 0, 0.114], [0.086, 0.096, 0.166], steel, 'alloy', 0.017)
  b.disc(0, 0, 0.036, 0.035, 0.063, ebony)
  b.disc(0, 0, 0.012, 0.05, 0.024, nickel)
  b.ring([0, 0, 0.024], 0.045, 0.004, steel)
  b.box([0, 0.052, 0.109], [0.046, 0.012, 0.061], brass, 'alloy', 0.005)
  for (const s of [-1, 1]) {
    b.box([s * 0.023, -0.01, 0.213], [0.041, 0.055, 0.116], steel, 'alloy', 0.008, [0.44, 0.08 * s, 0])
    b.box([s * 0.03, -0.056, 0.29], [0.036, 0.025, 0.092], nickel, 'alloy', 0.007, [0.73, 0.14 * s, 0])
  }
  b.rod([0, 0, 0.11], [0, -0.55, 0.14], 0.032, 0xf1ba71, 'wood', 16)
  b.rod([0, -0.22, 0.122], [0, -0.54, 0.14], 0.041, hide, 'grip', 16)
  for (let j = 0; j < 10; j++) {
    const y = -0.231 - j * 0.033,
      z = 0.122 + j * 0.0019
    b.rod(
      [0, y, z],
      [0, y - 0.004, z],
      0.042,
      j === 0 || j === 9 ? brass : 0x783c23,
      j === 0 || j === 9 ? 'alloy' : 'grip',
      16,
    )
  }
  return b.finish()
}

export function bag() {
  const b = shop('repair_satchel')
  b.box([0, 0, 0], [0.5, 0.272, 0.152], 0x592f20, 'grip', 0.026)
  b.box([0, 0.011, 0.078], [0.486, 0.228, 0.029], 0xc0652e, 'grip', 0.026)
  b.box([0, 0.083, 0.093], [0.512, 0.122, 0.034], hide, 'grip', 0.024)
  for (const s of [-1, 1]) {
    b.box([s * 0.156, -0.006, 0.115], [0.041, 0.251, 0.015], 0x6a3824, 'grip', 0.007)
    b.box([s * 0.156, 0.012, 0.124], [0.059, 0.063, 0.01], burnished, 'alloy', 0.005)
    b.box([s * 0.156, 0.012, 0.13], [0.041, 0.042, 0.007], hide, 'grip')
    b.disc(s * 0.156, -0.033, 0.125, 0.006, 0.007, nickel)
    b.rod([s * 0.151, 0.112, -0.022], [s * 0.085, 0.209, -0.054], 0.012, hide, 'grip')
    for (let i = 0; i < 5; i++) {
      b.box([s * 0.156, -0.061 + i * 0.012, 0.127], [0.005, 0.004, 0.002], ebony, 'grip')
    }
  }
  for (let i = 0; i < 30; i++)
    b.box([-0.224 + i * 0.0155, 0.035, 0.112], [0.009, 0.002, 0.003], stitching, 'grip')
  b.rod([-0.086, 0.209, -0.054], [0.086, 0.209, -0.054], 0.016, 0x552c1d, 'grip')
  b.box([0, 0.012, 0.113], [0.061, 0.022, 0.015], brass, 'alloy', 0.005)
  const root = b.finish()
  const tool = hammer()
  tool.scale.setScalar(0.68)
  tool.rotation.set(0.16, Math.PI / 2, 0.27)
  tool.position.set(0.03, 0.265, -0.054)
  root.add(tool)
  root.position.set(0.235, 0.368, 0.326)
  return root
}

// Stage three pieces of new timber and seat each nail on its impact tick.
export function patch({ width: w, sill, front: d, unit }, done) {
  const pitch = (4 * unit + 0.1) / 3
  const boards = []
  const pins = []
  const root = new Group()
  root.name = 'Cargo_new_boards'
  const nail = shop('nail')
  nail.disc(0, 0, -0.026, 0.007, 0.06, ebony)
  nail.disc(0, 0, 0.002, 0.024, 0.011, nickel)
  nail.ring([0, 0, 0.004], 0.021, 0.003, 0x9b9790)
  nail.disc(0, 0, 0.008, 0.006, 0.002, steel)
  const stud = nail.finish()
  for (let i = 0; i < 3; i++) {
    const wood = shop('pine_patch')
    const tilt = [0.015, -0.012, 0.019][i]
    const y = sill - 0.05 + pitch * (i + 0.5)
    const z = d + 0.037 + i * 0.004
    plank(
      wood,
      2 * w + 0.21 + i * 0.024,
      pitch - 0.012,
      [0, 0, 0],
      [0xffcf89, 0xe3ad6f, 0xf8c181][i],
      i + 4,
    )
    wood.box([0, -pitch / 2 + 0.011, 0], [2 * w + 0.2, 0.014, 0.049], 0x754421, 'grip')
    wood.box([0, pitch / 2 - 0.012, 0.023], [2 * w + 0.19, 0.006, 0.003], 0xffda8c, 'grip')
    for (const x of i < 2 ? [-w - 0.028, w + 0.028] : [w + 0.028, -w - 0.028, 0]) {
      const head = stud.clone()
      const yp = pins.length % 2 ? 0.014 : -0.014
      head.position.set(x, yp, 0.032)
      const point = { x, y: y + yp + x * tilt, z: z + 0.04 }
      wood.disc(x, yp, 0.026, 0.032, 0.003, 0x482419, 'grip', 12)
      pins.push({ head, point })
    }
    const board = wood.finish()
    board.rotation.z = tilt
    board.position.set(0, y, z)
    for (const { head } of pins) if (!head.parent) board.add(head)
    root.add(board)
    boards.push(board)
  }
  const mallet = done ? null : hammer()
  if (mallet) {
    mallet.scale.setScalar(1.28)
    root.add(mallet)
  }
  function apply(work, active) {
    for (let i = 0; i < 3; i++) {
      const board = boards[i],
        until = strikes[2 * i]
      const u = ramp(until - 34, until - 7, work)
      board.visible = u > 0
      board.position.x = 0.42 * (1 - u)
      board.position.z = d + 0.037 + i * 0.004 + 0.18 * (1 - u)
      board.rotation.y = -0.25 * (1 - u)
    }
    for (const [i, p] of pins.entries()) {
      const age = work - strikes[i]
      p.head.visible = age >= -8
      p.head.position.z = 0.032 + 0.052 * (1 - ramp(-2, 0, age))
    }
    if (!mallet) return
    const n = strikes.findIndex((at) => at >= work)
    mallet.visible = active && n >= 0 && work >= strikes[0] - 22
    if (!mallet.visible) return
    const before = n ? strikes[n - 1] : strikes[0] - 25
    const t = (work - before) / (strikes[n] - before)
    const swing = Math.sin(t * Math.PI)
    const u = ramp(0.1, 0.82, t)
    const a = pins[Math.max(0, n - 1)].point,
      b = pins[n].point
    mallet.position.set(
      mix(a.x, b.x, u) + 0.12 * swing,
      mix(a.y, b.y, u) + 0.12 * swing,
      mix(a.z, b.z, u) + 0.39 * swing,
    )
    mallet.rotation.set(0.63 * swing, 0.22 * swing, 0.56 + 0.07 * swing)
  }
  if (!done) {
    // Moving parts and the raised hammer must not leave a silhouette
    // in the fixed atlas after the stroke.
    root.traverse((part) => {
      if (part.isMesh) part.userData.skipWorkShadow = true
    })
    return { root, apply }
  }
  // The permanent repair moves with the GLB. Batch the seven nails and
  // three boards so it costs just one draw per finish, even under a chute.
  apply(workTicks, false)
  root.updateMatrixWorld(true)
  const batches = new Map()
  root.traverse((part) => {
    if (!part.isMesh) return
    if (!batches.has(part.material)) batches.set(part.material, [])
    batches.get(part.material).push(part.geometry.clone().applyMatrix4(part.matrixWorld))
  })
  root.clear()
  for (const [material, batch] of batches) {
    const mesh = new Mesh(mergeGeometries(batch), material)
    mesh.name = 'Cargo_pine_patch'
    root.add(mesh)
  }
  return { root }
}
