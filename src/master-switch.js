import * as T from 'three'
import { bench, brass, ebony, enamel, ivory, steel, turning } from './passage/hardware.js'
import { panel } from './passage/switchboard.js'

// A separately fed isolator on the right of the gyropilot fuses. It stays
// on the service rail when the freight switchboard is absent in inspection.
export function masterSwitch(ship, nav) {
  const x = panel.x + 0.84,
    y = panel.y - 0.14
  const box = bench('Keel_master_plate', {
    // A trace of reflected work light on the brass lip and enamel. No
    // extra light source or shadow pass when the supply is open.
    alloy: new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.72,
      roughness: 0.3,
      emissive: 0x301f0e,
    }),
    paint: new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.24,
      roughness: 0.45,
      emissive: 0x0a1919,
    }),
    inlay: new T.MeshStandardMaterial({
      color: ivory,
      emissive: 0xf6d994,
      emissiveIntensity: 0.48,
      roughness: 0.54,
    }),
  })
  // A steel standard with two saddle clamps gripping the service rail.
  // The brass glands carry the conduit up to the overhead cable run.
  box.rod([0, -panel.height, -0.164], [0, 0.23, -0.164], 0.033, enamel, 'paint', 18)
  for (const h of [0.63, 1.09]) {
    const at = h - panel.height
    box.box([0, at, -0.238], [0.112, 0.107, 0.154], steel, 'alloy', 0.009)
    box.rod([-0.065, at, -0.3], [0.065, at, -0.3], 0.059, brass, 'alloy', 18)
    for (const dx of [-0.039, 0.039]) box.disc(dx, at, -0.156, 0.011, 0.015, brass, 'alloy', 6)
  }
  for (const h of [-panel.height + 0.015, -0.208, 0.207])
    box.rod(
      [0, h - 0.015, -0.164],
      [0, h + 0.015, -0.164],
      h < -1 ? 0.078 : 0.046,
      brass,
      'alloy',
      16,
    )
  box.rod([0, 0.22, -0.164], [0, 0.55, -0.164], 0.019, ebony, 'grip')
  box.rod([0, 0.55, -0.164], [0, 0.8, -0.61], 0.019, ebony, 'grip')
  box.cap([0, 0.55, -0.164], 0.023, brass, 'alloy')
  for (const h of [-0.09, 0.09]) box.disc(0, h, -0.132, 0.034, 0.09, brass)
  box.box([0, 0, -0.103], [0.223, 0.323, 0.054], enamel, 'paint', 0.014)
  // A brass lip, enamel fascia and four slotted fasteners.
  box.box([0, 0, -0.063], [0.195, 0.282, 0.098], ebony, 'grip', 0.019)
  box.box([0, 0, -0.017], [0.194, 0.28, 0.019], brass, 'alloy', 0.012)
  box.box([0, 0, -0.006], [0.18, 0.266, 0.017], enamel, 'paint', 0.012)
  for (const x of [-0.071, 0.071])
    for (const y of [-0.114, 0.114]) {
      box.disc(x, y, 0.004, 0.006, 0.004, brass)
      box.box([x, y, 0.006], [0.01, 0.0016, 0.001], ebony, 'grip', 0, [0, 0, x * 12 + y * 4])
    }
  // An engraved lamp and a hollow detent. The pale inlay is readable
  // with the feed disconnected and doesn't cast any light into the cabin.
  box.ring([0, 0.095, 0.004], 0.014, 0.0026, ivory, 'inlay')
  for (let i = -2; i <= 2; i++) {
    const p = (r) => [r * Math.sin(i * 0.79), 0.095 + r * Math.cos(i * 0.79), 0.004]
    box.rod(p(0.021), p(0.029), 0.0021, ivory, 'inlay', 6)
  }
  for (const y of [0.073, 0.079]) box.box([0, y, 0.004], [0.017, 0.003, 0.002], ivory, 'inlay')
  box.ring([0, -0.096, 0.004], 0.012, 0.0023, ivory, 'inlay')
  box.disc(0, 0, 0.011, 0.056, 0.016, ebony, 'grip', 36)
  box.ring([0, 0, 0.019], 0.05, 0.004, brass)
  box.disc(0, 0, 0.023, 0.037, 0.012, brass, 'alloy', 8)
  box.disc(0, 0, 0.03, 0.028, 0.01, ebony)
  const plate = box.finish()
  plate.position.set(x - 125, nav.floor + panel.height, -y)

  // Keep the pivot a single mesh so the obstruction ray can ignore
  // just the moving handle.
  const arm = bench('Switch_master')
  arm.cap([0, 0, 0], 0.023, steel, 'alloy')
  arm.rod([0, 0, 0], [0, 0, 0.087], 0.009, brass)
  arm.disc(0, 0, 0.07, 0.02, 0.013, ebony)
  arm.paint(
    turning(
      [
        [0.075, 0.018],
        [0.079, 0.023],
        [0.088, 0.024],
        [0.115, 0.027],
        [0.122, 0.024],
        [0.125, 0.015],
        [0.126, 0],
      ],
      24,
    ).rotateX(Math.PI / 2),
    [0, 0, 0],
    ivory,
    'alloy',
  )
  arm.ring([0, 0, 0.094], 0.025, 0.002, brass)
  const lever = arm.finish().children[0]
  lever.material.metalness = 0.32
  lever.material.emissive.setHex(0x695236)
  lever.position.copy(plate.position)
  lever.position.z += 0.052
  lever.userData = {
    switchCircuit: 'master',
    title: 'Master lights',
    // Bound the generous switch aim at the face of the board. E on the
    // adjacent fuse sockets must never throw the lighting isolator.
    switchFace: new T.Box3().setFromCenterAndSize(lever.position, new T.Vector3(0.44, 0.52, 0.01)),
    throwDegrees: 36,
  }
  lever.rotateX(-T.MathUtils.degToRad(lever.userData.throwDegrees))
  ship.add(plate, lever)
  nav.furniture.push({
    name: 'Master lights',
    x,
    y: panel.y - 0.06,
    width: 0.25,
    depth: 0.52,
    angle: 0,
  })
}
