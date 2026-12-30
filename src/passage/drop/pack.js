import * as T from 'three'
import { bench, brass, ivory, ebony, steel } from '../hardware.js'

// The load origin is the underside of the skid. Work in real metres, then
// cancel the scale inherited from the linked Blender warehouse piece.
export function parachuteRig(item) {
  const h = item.height - item.rig.height
  const cloth = item.rig.colour
  const harness = bench('Cargo_webbing')
  const bag = bench('Cargo_canopy')
  const web = 0x484333
  const tape = 0xb69b69
  for (const sign of [-1, 1]) {
    const x = sign * 0.584
    harness.box([x, h + 0.015, 0], [0.105, 0.031, 1.3], web, 'grip')
    harness.box([0, h + 0.016, sign * 0.402], [1.77, 0.035, 0.092], web, 'grip')
    for (const side of [-1, 1]) {
      const z = side * 0.641
      harness.box([x, h / 2, z], [0.105, h, 0.023], web, 'grip')
      harness.box([x, h / 2, z + side * 0.012], [0.056, h, 0.005], tape, 'grip')
      harness.box([sign * 0.875, h / 2, side * 0.402], [0.021, h, 0.092], web, 'grip')
      harness.box([x, h - 0.265, z], [0.139, 0.17, 0.032], brass, 'alloy', 0.01)
      harness.box([x, h - 0.265, z + side * 0.018], [0.09, 0.098, 0.013], ebony, 'grip')
      harness.disc(x, h - 0.262, z + side * 0.025, 0.026, 0.014, steel)
      harness.rod(
        [x, h + 0.03, side * 0.42],
        [sign * 0.295, h + 0.152, side * 0.16],
        0.023,
        ivory,
        'grip',
      )
      bag.box([x * 0.54, h + 0.095, side * 0.464], [0.068, 0.15, 0.035], tape, 'grip', 0.009)
    }
    for (let j = 0; j < 3; j++) {
      bag.box(
        [0, h + 0.052 + 0.024 * j, sign * (0.455 - 0.006 * j)],
        [1.07, 0.024, 0.038],
        cloth,
        'grip',
        0.009,
      )
    }
    bag.box([sign * 0.312, h + 0.182, 0], [0.067, 0.023, 0.935], tape, 'grip', 0.01)
    bag.box([sign * 0.312, h + 0.192, 0], [0.092, 0.024, 0.14], brass, 'alloy', 0.009)
    bag.box([sign * 0.312, h + 0.205, 0], [0.051, 0.009, 0.061], web, 'grip')
    harness.rod([sign * 0.54, h + 0.029, 0], [sign * 0.055, h + 0.205, 0], 0.023, steel)
  }
  bag.box([0, h + 0.103, 0], [1.16, 0.155, 0.929], cloth, 'grip', 0.073)
  for (const z of [-0.26, 0, 0.26])
    bag.box([0, h + 0.153, z], [1.101, 0.063, 0.27], cloth, 'grip', 0.031)
  bag.box([0, h + 0.188, 0], [1.098, 0.013, 0.067], ivory, 'grip', 0.005)
  harness.ring([0, h + 0.225, 0], 0.059, 0.015, brass)
  const root = new T.Group()
  root.name = 'Cargo_parachute_rig'
  root.scale.setScalar(1 / item.scale)
  root.add(harness.finish(), bag.finish())
  return root
}
