import * as T from 'three'
import { bench, brass, ebony, enamel, ivory, steel, turning } from './passage/hardware.js'

// A porcelain-handled isolator on the port cheek of the rudder
// binnacle. Its footprint fits inside the existing pedestal clearance.
export function masterSwitch(ship, floor) {
  const box = bench('Helm_master_plate', {
    inlay: new T.MeshStandardMaterial({
      color: ivory,
      emissive: 0xf6d994,
      emissiveIntensity: 0.48,
      roughness: 0.54,
    }),
  })
  // Cast brackets, a brass lip, enamel fascia and four slotted fasteners.
  for (const y of [-0.091, 0.091]) {
    box.box([0.093, y, -0.084], [0.105, 0.026, 0.08], enamel, 'paint', 0.005)
    box.rod([0.14, y, -0.048], [0.08, y, -0.018], 0.01, brass)
  }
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
  plate.position.set(40.14 - 125, floor + 1.41, 0.673)
  plate.rotation.y = Math.PI / 2

  // Keep the pivot a single mesh so the obstruction ray can ignore
  // just the moving handle, even while the wheel turns past the plate.
  const arm = bench('Helm_master')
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
  lever.material.emissive.setHex(0x513e22)
  lever.position.copy(plate.position)
  lever.position.x += 0.052
  lever.userData = {
    switchCircuit: 'master',
    title: 'Master lights',
    bridgeSwitch: true,
    throwDegrees: 36,
  }
  lever.quaternion.copy(plate.quaternion)
  lever.rotateX(-T.MathUtils.degToRad(lever.userData.throwDegrees))
  ship.add(plate, lever)
}
