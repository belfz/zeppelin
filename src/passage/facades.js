import { Quaternion, Vector3 } from 'three'
import { railBrass } from './rail-light.js'

// Distances run from the centre of each building towards its loading edge.
// The apron itself and the mast stay in the same ship-relative frame.
const slate = 0x304146,
  ivory = 0xf5ecd1,
  walnut = 0x754b36,
  grey = 0x848786,
  shadow = 0x292a28
const east = new Vector3(1, 0, 0)
const lean = (angle) => new Quaternion().setFromAxisAngle(east, angle)
const look = (side) => (side === 1 ? 0 : Math.PI)
function drain({ rod, tube }, x, z, h, side) {
  // Swaged downpipe and an outward facing shoe above the splash strip.
  const a = [x, h, z + 0.39 * side],
    b = [x, h - 0.52, z],
    c = [x, 0.29, z]
  tube(a, b, 0.119, grey)
  tube(b, c, 0.114, grey)
  rod(c, [x, 0.04, z + 0.41 * side], 0.129, slate)
  for (const height of [0.93, h - 0.69]) rod([x, height, z], [x, height + 0.087, z], 0.148, slate)
}

export function vestibule(kit, side, paint, port) {
  const { box, rod, tube, glass, wall } = kit
  const north = port === 'falkenau'
  const frame = north ? walnut : paint
  const z = (d) => (d - 81) * side
  const turn = look(side)
  const trim = side > 0 ? ivory : 0xffe6a3
  const sill = (x, y, v, w, h, d, colour) => box(x, y, z(v), w, h, d, colour)
  wall.render(0, 4.42, z(6.76), 10.5, 9.77, 4.39, frame)
  wall.stone(0, 0.15, z(9.13), 10.67, 1.08, 0.46, 0xc3b69d)
  sill(0, 4.37, 9.19, 10.63, 0.18, 0.61, trim)
  sill(0, 6.51, 9.22, 10.77, 0.27, 0.68, trim)
  sill(0, 8.85, 9.21, 10.76, 0.13, 0.61, trim)
  // Two continuous rooms sit behind the paired windows and mullions.
  for (const s of [-1, 1]) {
    const x = 2.866 * s
    const light = s < 0 ? 0.93 : 0.68
    glass(x, 2.52, z(9.018), 3.57, 3.56, turn, s < 0 ? 0 : 1, light)
    glass(x, 5.405, z(9.011), 3.57, 1.9, turn, 4, s < 0 ? 0.16 : 0.58)
    for (const u of [-1, 0, 1]) {
      const a = x + 1.79 * u
      sill(a, 3.53, 9.12, u === 0 ? 0.092 : 0.15, 5.74, 0.23, frame)
      sill(a, 3.53, 9.257, 0.034, 5.74, 0.057, trim)
    }
    for (const h of [1.32, 3.54, 5.71]) {
      sill(x, h, 9.059, 3.61, 0.061, 0.084, frame)
    }
    for (const i of [-1, 1]) sill(x + 0.895 * i, 3.56, 9.071, 0.047, 5.56, 0.092, frame)
    sill(x, 0.76, 9.19, 3.95, 0.15, 0.57, trim)
    sill(x, 0.66, 9.11, 3.81, 0.049, 0.4, shadow)
    // Suspended eyebrows with a fine metal lip and two stays.
    sill(x, 4.38, 9.684, 3.96, 0.125, 1.3, frame)
    sill(x, 4.39, 10.345, 3.99, 0.084, 0.093, railBrass)
    for (const u of [-1, 1]) {
      const a = x + u * 1.61
      tube([a, 4.4, z(10.21)], [a, 5.36, z(9.16)], 0.029, slate)
    }
    const a = 5.015 * s
    sill(a, 4.55, 9.137, 0.486, 8.35, 0.49, trim)
    for (const u of [-1, 0, 1]) sill(a + u * 0.098, 4.67, 9.417, 0.047, 7.77, 0.078, frame)
    for (const h of [0.73, 4.37, 6.53, 8.84]) sill(a, h, 9.17, 0.61, 0.18, 0.65, trim)
  }
  for (let i = 0; i < 5; i++) {
    const d = i === 0 ? 9.776 : 10.684 + (i - 0.5) * 0.367
    sill(
      0,
      -0.0375 - i * 0.088,
      d,
      3.63 + 0.19 * i,
      0.925 - i * 0.176,
      i === 0 ? 1.83 : 0.376,
      0xa99d89,
    )
    sill(0, 0.41 - i * 0.176, d + (i === 0 ? 0.89 : 0.18), 3.66 + 0.19 * i, 0.048, 0.077, trim)
  }
  // Passenger entrance, set back between the fluted piers. The centre
  // pair of oak doors, brass pushes, kick plates and transom share a frame.
  sill(0, 2.41, 8.99, 2.21, 4.08, 0.06, shadow)
  for (const s of [-1, 1]) {
    const x = s * 0.467
    wall.slide(x, 1.78, z(9.065), 0.916, 2.73, 0.11, walnut)
    glass(x, 2.084, z(9.136), 0.721, 1.74, turn, 3, 0.37)
    for (const j of [-1, 1]) sill(x + j * 0.371, 2.09, 9.16, 0.045, 1.86, 0.078, trim)
    for (const y of [1.19, 2.47, 2.97]) sill(x, y, 9.159, 0.77, 0.061, 0.063, trim)
    sill(x, 0.64, 9.131, 0.782, 0.302, 0.042, railBrass)
    sill(x, 0.979, 9.135, 0.722, 0.21, 0.029, 0x542c1c)
    const a = 0.126 * s
    for (const h of [1.46, 1.97]) tube([a, h, z(9.105)], [a, h, z(9.25)], 0.025, railBrass)
    rod([a, 1.41, z(9.25)], [a, 2.01, z(9.25)], 0.029, railBrass)
    sill(1.02 * s, 3.59, 9.27, 0.214, 5.65, 0.685, trim)
    sill(1.02 * s, 3.58, 9.65, 0.112, 5.51, 0.114, frame)
    for (const z0 of [9.56, 10.5, 12.12]) {
      const height = z0 > 11 ? 0.683 : 1.374
      tube([s * 1.6, height - 1.11, z(z0)], [s * 1.6, height, z(z0)], 0.046, frame)
    }
    const corner = [s * 1.6, 1.374, z(10.5)]
    rod([s * 1.6, 1.374, z(9.29)], corner, 0.051, railBrass)
    rod(corner, [s * 1.6, 0.64, z(12.234)], 0.051, railBrass)
  }
  glass(0, 3.78, z(9.026), 1.79, 0.93, turn, 3, 0.71)
  glass(0, 5.41, z(9.024), 1.79, 1.79, turn, 4, 0.29)
  for (let i = -1; i <= 1; i++) sill(i * 0.46, 4.815, 9.076, 0.05, 3.01, 0.088, frame)
  sill(0, 3.226, 10.01, 2.67, 0.152, 2.13, frame)
  sill(0, 3.315, 10.02, 2.69, 0.062, 2.17, trim)

  // A covered platform on each side connects the counter block to the yard.
  for (const s of [-1, 1]) {
    const a = 9.83 * s
    sill(a, 2.04, 8.684, 3.04, 3.03, 0.22, shadow)
    for (const i of [-1, 1]) {
      wall.slide(a + 0.682 * i, 1.93, z(8.82), 1.322, 2.71, 0.15, frame)
      sill(a + i * 0.233, 1.92, 8.921, 0.067, 0.41, 0.057, railBrass)
      sill(a + i * 1.492, 1.94, 8.972, 0.16, 2.98, 0.988, trim)
      sill(a + i * 2.636, 2.59, 12.33, 0.16, 4.03, 0.18, frame)
      tube([a + i * 2.636, 3.38, z(12.32)], [a + i * 2.636, 4.58, z(11.19)], 0.078, frame)
    }
    sill(a, 4.66, 10.73, 6.84, 0.182, 4.42, frame)
    sill(a, 4.65, 12.92, 6.92, 0.201, 0.127, trim)
    for (const offset of [-2.4, -1.2, 0, 1.2, 2.4])
      sill(a + offset, 4.525, 10.75, 0.123, 0.14, 4.22, north ? walnut : slate)
    drain(kit, 12.88 * s, z(8.995), 6.02, side)
    sill(13.71 * s, 2.84, 8.65, 0.44, 6.25, 0.44, ivory)
    for (const v of [-1, 1]) {
      sill(14.09 * s, 2.97, v * 8.34, 0.4, 6.37, 0.46, trim)
    }
    sill(14.19 * s, 3.02, 0, 0.5, 0.165, 16.9, frame)
    for (let i = -3; i <= 3; i++) sill(14.3 * s, 3.7, i * 2, 0.24, 1.23, 0.12, trim)
    for (const y of [1.17, 5.29, 5.72])
      sill(0, y, 8.517 * s, 28.44, 0.123, 0.22, y < 5 ? slate : trim)
  }
  if (north) {
    for (const s of [-1, 1])
      for (let i = 0; i < 7; i++) {
        const a = s * (5.83 + i * 1.24)
        sill(a, 5.71, 9.079, 0.224, 0.24, 1.15, walnut)
      }
    // Deep pitched roofs and snow rails on both sides of the timber hall.
    for (const s of [-1, 1]) {
      const x = s * 9.564
      for (const sign of [-1, 1]) {
        wall.zinc(x, 7.17, z(sign * 4.594), 10.875, 0.27, 9.848, 0x34615b, lean(sign * 0.21))
        sill(x, 6.239, sign * 9.34, 10.96, 0.28, 0.339, walnut)
        sill(x, 6.84, sign * 8.428, 10.96, 0.085, 0.087, slate)
        for (let i = 0; i < 6; i++)
          sill(x + (i - 2.5) * 2.035, 6.65, sign * 8.428, 0.067, 0.5, 0.083, slate)
        tube([s * 14.971, 6.106, z(9.43 * sign)], [s * 14.971, 8.245, z(0)], 0.153, walnut)
      }
      for (let j = 0; j < 8; j++) {
        sill(s * 14.116, 6.4 + j * 0.222, 0, 0.33, 0.239, 16.765 - j * 2.091, walnut)
      }
      sill(x, 8.16, 0, 10.93, 0.197, 0.54, slate)
    }
    // Glazed green ceramic lozenges beneath the watch room.
    for (let i = -5; i <= 5; i++) {
      const q = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 4)
      box(i * 0.817, 7.64, z(9.014), 0.54, 0.54, 0.11, ivory, q)
      box(i * 0.817, 7.64, z(9.07), 0.38, 0.38, 0.12, paint, q)
    }
  } else if (side < 0) {
    for (let i = -6; i <= 6; i++) sill(i * 0.737, 7.6, 9.061, 0.22, 1.96, 0.28, trim)
  } else {
    for (let i = 0; i < 3; i++)
      sill(0, 7.26 + i * 0.388, 9.049, 7.1 + i * 0.754, 0.093, 0.246, trim)
  }
}

export function watchDeck({ box, tube, rod, glass }, z, paint, north) {
  // A continuous watch gallery outside the signal room.
  const brace = north ? walnut : slate
  for (const s of [-1, 1]) {
    for (const y of [12.78, 13.47]) {
      box(0, y, z + s * 6.86, 13.75, 0.056, 0.066, brace)
      box(s * 6.86, y, z, 0.066, 0.056, 13.75, brace)
    }
    for (let i = -3; i <= 3; i++) {
      const a = i * 2.23
      box(a, 12.79, z + s * 6.86, 0.102, 1.49, 0.1, brace)
      box(s * 6.86, 12.79, z + a, 0.102, 1.49, 0.1, brace)
      if (i % 2 !== 0) {
        tube([a, 10.41, z + s * 5.2], [a, 11.86, z + s * 6.8], 0.088, brace)
        tube([s * 5.2, 10.41, z + a], [s * 6.8, 11.86, z + a], 0.088, brace)
      }
    }
    // Glazing extends behind the mullions. A dark fascia below the broad
    // eaves gives the room depth at noon and keeps the signal lens clear.
    glass(0, 16.5, z + s * 6.23, 12.32, 4.24, look(s), 1, s > 0 ? 0.71 : 0.63, 3)
    glass(s * 6.23, 16.5, z, 12.32, 4.24, Math.PI * 0.5 * s, 4, 0.88, 3)
    for (const h of [14.43, 18.55]) {
      box(0, h, z + s * 6.51, 13.91, 0.132, 0.77, ivory)
      box(s * 6.51, h, z, 0.77, 0.132, 13.91, ivory)
    }
    box(s * 6.99, 19.12, z, 0.13, 0.24, 14.18, brace)
    box(0, 19.12, z + s * 6.99, 13.89, 0.24, 0.13, brace)
    if (north)
      for (const y of [12.37, 13.02, 13.66]) {
        box(0, y, z + 5.33 * s, 10.35, 0.19, 0.23, walnut)
        box(s * 5.33, y, z, 0.23, 0.19, 10.35, walnut)
      }
  }
  rod([0, 19, z], [0, 19.51, z], 1.7, slate)
  rod([0, 19.51, z], [0, 19.72, z], 1.46, paint)
  rod([0, 21.3, z], [0, 21.52, z], 2.08, ivory)
}

export function spire({ box, rod, tube, glass }, z, side, paint) {
  for (let i = -1; i <= 1; i++) {
    const x = 2.46 * i
    glass(x, 15.95, z + side * 5.31, 1.27, 5.7, look(side), 3, 0.43 + i * 0.15)
    for (const h of [13.04, 18.86]) {
      box(x, h, z + side * 5.389, 1.74, 0.221, 0.523, ivory)
    }
    for (const s of [-1, 1]) {
      box(x + s * 0.704, 15.95, z + side * 5.416, 0.132, 5.65, 0.37, ivory)
      for (const y of [15.95, 24.51]) {
        const a = z + 2.26 * i
        glass(s * 5.31, y, a, 1.32, 5.46, (s * Math.PI) / 2, 3, (y < 18 ? 0.4 : 0.51) + i * 0.177)
        for (const h of [-2.77, 2.77]) box(s * 5.407, y + h, a, 0.47, 0.216, 1.72, ivory)
        for (let j = -2; j <= 2; j++) {
          box(s * 5.363, y + j, a, 0.178, 0.105, 1.47, paint)
          if (y < 18 && s < 0) box(x, y + j, z + side * 5.363, 1.39, 0.102, 0.164, paint)
        }
      }
    }
  }
  // Faceted copper reveal around the clock, deep sill and ridge brackets.
  for (let i = 0; i < 32; i++) {
    const p = (k) => [
      3.58 * Math.sin((Math.PI * k) / 16),
      24.6 + 3.58 * Math.cos((Math.PI * k) / 16),
      z + side * 5.367,
    ]
    tube(p(i), p(i + 1), 0.177, railBrass)
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      box(s * (4.56 - j * 0.31), 20.31, z + side * 5.37, 0.158, 22.03, 0.22, paint)
    }
    for (const h of [11.07, 19.92, 28.44, 30.77]) box(0, h, z + 5.46 * s, 11.31, 0.128, 0.26, slate)
    for (let i = -2; i <= 2; i++) {
      box(i * 2, 30.76, z + s * 5.76, 0.248, 0.72, 1.29, paint)
      box(s * 5.76, 30.76, z + i * 2, 1.29, 0.72, 0.248, paint)
    }
  }
  rod([0, 38.99, z], [0, 39.46, z], 0.41, railBrass)
}

export function loadingBay({ box, tube, rod, glass, wall }, x, h, z, side, paint, roof) {
  const face = (d) => z + d * side
  // Angled runoff shoe, receiver and a line of screw battens under the eaves.
  tube([x - 20.42, h + 0.53, face(9.12)], [x + 20.42, h + 0.53, face(9.12)], 0.16, grey)
  for (const s of [-1, 1]) {
    drain({ tube, rod }, x + s * 18.88, face(8.82), h + 0.54, side)
    box(x + s * 20.17, h + 0.24, z, 0.54, 0.24, 17.4, ivory)
    box(x + s * 20.43, h + 1.66, face(4.5), 0.34, 0.29, 9.78, paint, lean(side * 0.31))
    box(x + s * 20.43, h + 1.66, face(-4.5), 0.34, 0.29, 9.78, paint, lean(-side * 0.31))
    // Shaded courtyard with high stockroom lights.
    glass(x + s * 20.21, h * 0.66, z, 10.41, h * 0.32, Math.PI * 0.5 * s, 2, s < 0 ? 0.29 : 0.52, 3)
  }
  // Segment the ridge and clerestory. Only some stocks are illuminated.
  const centre = Math.max(roof + 1.03, h * 0.673)
  const ht = Math.min(h - 0.38 - centre, 1.08) * 2
  glass(x, centre, face(8.647), 37.04, ht, look(side), 2, 0.46 + Math.sin(x * 2.3) * 0.33, 7)
  for (let j = -8; j < 9; j++) box(x + j * 2.2, centre, face(8.742), 0.15, ht + 0.21, 0.23, ivory)
  for (const k of [-1, 1]) box(x, centre + k * ht * 0.5, face(8.747), 37.34, 0.18, 0.27, ivory)
  box(x, h + 3.06, z, 41.54, 0.289, 0.7, slate)
  for (let i = -2; i <= 2; i++) {
    const a = x + i * 6.34
    const top = roof - 0.313
    const open = (i === 1 && x % 2 === 0) || (i === -2 && x % 3 === 0)
    box(a, top - 0.182, face(9.076), 6.03, 0.157, 0.239, slate)
    const v = top - 0.38
    const height = v - 0.57
    // Door faces ride on a rail clear of the inner jambs. A part-open
    // leaf reveals the lashes of a crate rack just inside.
    if (open) glass(a, (v + 0.57) / 2, face(8.812), 4.97, height, look(side), 2, 0.77)
    for (const s of [-1, 1]) {
      const mid = a + s * (open ? 2.061 : 1.272)
      const w = open ? 1.87 : 2.474
      wall.slide(mid, 0.58 + height / 2, face(8.951), w, height, 0.19, paint)
      box(mid - s * (w * 0.5 - 0.087), 0.58 + height / 2, face(9.074), 0.117, height, 0.121, ivory)
      box(mid - s * (w * 0.5 - 0.321), 1.85, face(9.14), 0.07, 0.473, 0.167, slate)
      for (const y of [0.742, v - 0.114]) box(mid, y, face(9.058), w, 0.124, 0.09, slate)
      box(mid, v + 0.069, face(9.112), 0.296, 0.358, 0.14, grey)
      tube(
        [mid - s * (w * 0.5 - 0.24), v - 0.19, face(9.136)],
        [mid + s * (w * 0.5 - 0.24), 0.83, face(9.136)],
        0.048,
        slate,
      )
    }
  }
  for (const end of [-1, 1]) box(x + end * 17.8, 1.9, face(8.875), 3.12, 2.52, 0.46, paint)
  // Two timber buffers in front of each bay.
  for (let j = -5; j <= 5; j++) box(x + j * 3.13, 0.14, face(12.12), 0.44, 0.733, 0.21, walnut)
}

export function hangarDoors({ box, rod, tube, glass, wall }, z, paint, north) {
  const frame = north ? walnut : slate
  for (const side of [-1, 1]) {
    for (let i = 0; i < 13; i++) {
      const x = -205.2 + i * 17.64
      box(x, 3.98, z + side * 34.33, 0.417, 8.86, 0.468, frame)
      if (i % 2 === 0) drain({ rod, tube }, x, z + side * 34.7, 8.77, side)
    }
    box(-96, 8.811, z + side * 34.37, 224.12, 0.243, 0.672, grey)
    box(-96, 6.41, z + side * 34.37, 224.12, 0.166, 0.75, ivory)
    glass(-96, 7.6, z + side * 34.346, 224, 2.21, look(side), 2, 0.43, 32)
  }
  for (let i = -6; i <= 6; i++) {
    const u = z + 4 * i
    wall.slide(16.192, 10, u, 0.361, 21, 3.93, i % 2 ? paint : frame)
    glass(16.422, 15, u, 3.726, 3.85, Math.PI / 2, 2, 0.48 + Math.sin(i * 0.68) * 0.37)
    for (const v of [-1, 1]) box(16.438, 10, u + 1.898 * v, 0.224, 21, 0.14, frame)
    for (const y of [0.39, 5.747, 12.98, 17.06, 20.23]) box(16.491, y, u, 0.225, 0.191, 3.93, frame)
    box(16.481, 15, u, 0.135, 3.86, 0.081, ivory)
    box(16.481, 15, u, 0.135, 0.097, 3.91, ivory)
    for (const v of [0, 6.31]) {
      const a = i % 2 === 0 ? 1 : -1
      tube([16.42, v + 0.55, u - 1.865 * a], [16.42, v + 5.72, u + 1.865 * a], 0.076, grey)
    }
    if (i === -1 || i === 0) box(16.47, 1.77, u, 0.218, 3.38, 1.73, paint)
    box(16.491, 19.41, u, 0.261, 0.443, 0.57, grey)
  }
  box(16.42, 20.76, z, 0.839, 0.42, 54.1, ivory)
  box(16.85, 20.38, z, 0.291, 0.388, 53.42, frame)
  for (let i = -3; i <= 3; i++) box(16.33, 27.75, z + i * 2.62, 0.31, 0.23, 2.45, ivory)
}
