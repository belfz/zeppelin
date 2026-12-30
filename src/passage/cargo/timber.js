import * as T from 'three'
import { sample } from '../../seed.js'
import { bench, ebony } from '../hardware.js'

// The workshop shares four finishes across all spills. Lighting.prepare()
// can keep one enclosed material for each instead of one per voyage.
let finishes
function pine() {
  const width = 512,
    height = 192
  const pixels = new Uint8Array(width * height * 4)
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const u = i / width,
        v = j / height
      const warp = 2 * Math.sin(13 * u + 8 * v) + 1.4 * Math.sin(5 * u + 20 * v)
      const knot = Math.hypot((u - 0.64) * 5, (v - 0.31) * 2.8)
      const y = j + warp + 3 * Math.sin(knot * 18) * Math.exp(-knot * 4)
      const ray = Math.sin(y * 1.6 + 1.4 * Math.sin(y * 0.34))
      const noise = sample(i, j, 17) - 0.5
      const shade =
        227 +
        ray * 10 +
        12 * Math.sin(y * 0.38) +
        15 * noise -
        38 * Math.pow(Math.max(0, ray), 10) -
        75 * Math.exp(-knot * 12)
      const o = 4 * (j * width + i)
      pixels[o] = Math.min(255, shade + 4)
      pixels[o + 1] = Math.min(255, shade)
      pixels[o + 2] = shade * 0.94
      pixels[o + 3] = 255
    }
  const map = new T.DataTexture(pixels, width, height)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}
export function shop(name) {
  if (!finishes) {
    const map = pine()
    const finish = (roughness, metalness, extra = {}) =>
      new T.MeshStandardMaterial({ vertexColors: true, roughness, metalness, ...extra })
    finishes = {
      wood: finish(0.76, 0.015, { map, bumpMap: map, bumpScale: 0.0018 }),
      alloy: finish(0.31, 0.44),
      paint: finish(0.39, 0.17),
      grip: finish(0.84, 0.018),
    }
  }
  return bench('Cargo_' + name, finishes)
}

// Plane of each board is XY, with the torn edges extruded along Z.
// Vary the grain across the rows, including the broken stubs.
function timber(b, points, thickness, at, colour, row, tilt) {
  const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
  const g = new T.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelSegments: 1,
    bevelSize: 0.0025,
    bevelThickness: 0.0025,
  })
  g.translate(0, 0, -thickness / 2)
  const { uv } = g.attributes
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, 0.61 * uv.getX(i) + 0.07 * row + 0.5, uv.getY(i) * 1.3 + 0.29 * row + 0.5)
  }
  b.paint(g, at, colour, 'wood', tilt && new T.Quaternion().setFromEuler(new T.Euler(...tilt)))
}

export function plank(b, width, height, at, tint, layer, tilt) {
  const w = width / 2,
    h = height / 2
  timber(
    b,
    [
      [-w, -h],
      [w, -h],
      [w, h],
      [-w, h],
    ],
    0.045,
    at,
    tint,
    layer,
    tilt,
  )
}

export function cavity(b, { sill, top, front: d, width: w, unit }) {
  const y = (sill + top) / 2
  // Back, lining, lip and a shadow gap between overlapping lining boards.
  b.box([0, y, d - 0.445], [2 * w + 0.018, top - sill + 0.02, 0.03], 0x623c25, 'grip')
  for (let i = 0; i < 5; i++) {
    b.box(
      [w * (i - 2) * 0.4, y, d - 0.415],
      [w * 0.4 - 0.009, top - sill, 0.034],
      i % 2 ? 0x916644 : 0x785330,
      'wood',
    )
  }
  // The upper board has peeled away from the staples and hangs at one end.
  const flap = [
    [-w, -unit * 0.48],
    [-w, 0],
    [w, 0],
    [w, -0.04],
    [0.84 * w, -0.037],
    [0.94 * w, -0.065],
    [0.3 * w, -0.078],
    [0.52 * w, -0.105],
    [-0.1 * w, -0.092],
    [0.21 * w, -0.135],
    [-0.18 * w, -0.117],
    [-0.78 * w, -unit * 0.54],
  ]
  timber(b, flap, 0.027, [0, top - 0.009, d - 0.036], 0xefbc7c, 5, [0.46, 0.01, 0.025])
  for (let j = 0; j < 20; j++) {
    const s = j % 2 ? 1 : -1
    const x = (sample(j, 7, 5) - 0.5) * w * 1.77
    const z = d - 0.32 + 0.15 * sample(j, 4, 0)
    const h = top - 0.04 - sample(j, 3, 7) * unit
    b.rod([x, h, z], [x + 0.09 * s, h - 0.14 * sample(j, 1, 7), z + 0.11], 0.007, 0xd2995e, 'grip', 4)
  }
  for (const s of [-1, 1]) {
    b.box([s * w, y, d - 0.244], [0.022, top - sill, 0.39], 0x8c542d, 'wood')
    b.box([0, s > 0 ? top : sill, d - 0.244], [w * 2, 0.021, 0.39], s > 0 ? 0x805034 : 0xd19252, 'wood')
    for (let i = 0; i < 4; i++) {
      const h = unit / 2 - 0.006
      const points = [
        [0, -h],
        [0, h],
      ]
      const seed = i + 4 * s
      const broken = (s < 0 ? [0.65, 0.16, 0.29, 0.71] : [0.19, 0.47, 0.12, 0.34])[i]
      for (let j = 0; j <= 12; j++) {
        const reach =
          w * (broken + 0.12 * sample(seed, j, 2) + (j % 2 === 0 ? 0.025 : 0.28) * sample(j, seed, 3))
        points.push([-s * reach, h * (1 - (2 * j) / 12)])
      }
      timber(
        b,
        points,
        0.026,
        [s * (w + 0.004), sill + (i + 0.5) * unit, d - 0.054],
        i % 2 ? 0xf0b875 : 0xd89a58,
        i,
      )
      // Thin strands of fresh sapwood where the fibres have pulled apart.
      for (let n = 0; n < 3; n++) {
        const height = sill + (i + 0.15 + 0.33 * n) * unit
        const reach = w * (broken + 0.29 * sample(seed, n, 7))
        b.rod(
          [s * w, height, d - 0.055],
          [s * (w - reach), height - 0.012, d + 0.028 * sample(n, seed, 3)],
          0.004,
          0xf5c587,
          'grip',
          4,
        )
      }
    }
    b.box([s * (w - 0.045), sill + 0.035, d - 0.21], [0.082, 0.055, 0.34], 0x9a653d, 'wood')
  }
}

export function debris(b, d) {
  // Torn lengths and a bent nail on the deck. Keep the centre path clear.
  for (const [x, z, r, i] of [
    [-0.61, 0.64, 0.34, 1],
    [0.84, 0.49, -0.56, 2],
    [-0.18, 0.27, -0.11, 3],
  ]) {
    const tips = [
      [-0.36, -0.052],
      [-0.38, 0.054],
      [0.18, 0.054],
      [0.28, 0.042],
      [0.1, 0.026],
      [0.32, 0.014],
      [0.18, -0.011],
      [0.25, -0.026],
      [0.11, -0.03],
      [0.22, -0.052],
    ]
    timber(b, tips, 0.022, [x, 0.025, d + z], i === 2 ? 0xe7a762 : 0xffcb8b, i, [-Math.PI / 2, 0, r])
  }
  for (let i = 0; i < 32; i++) {
    const x = 2.2 * (sample(i, 0, 9) - 0.5)
    const z = d + 0.18 + sample(i, 0, 8) * 0.89
    const len = 0.027 + 0.169 * sample(i, 0, 10)
    b.rod(
      [x, 0.013, z],
      [x + len, 0.015, z + 0.078 * (sample(i, 0, 7) - 0.5)],
      0.004 + 0.008 * sample(i, 0, 5),
      i % 3 ? 0xf4c184 : 0xc48343,
      'grip',
      4,
    )
  }
  b.rod([-0.03, 0.014, d + 0.96], [0.09, 0.013, d + 0.89], 0.009, ebony)
  b.rod([-0.02, 0.012, d + 0.955], [-0.052, 0.065, d + 0.954], 0.009, ebony)
}
