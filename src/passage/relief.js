import { localRelief } from './local-relief.js'
import { shelfEnd, withShelves } from './shore-rise.js'
import { clamp, mix } from './route.js'

import area from './region.json' with { type: 'json' }

export const grid = area.grid
// Dry-side offsets shared by the landscape painting and the settlement survey.
export const railway = 57
export const towpath = 116
// Spacing and diagonal of the full-detail ring under the ship. The GPU
// samples relief at the vertices and draws two flat triangles per square.
export const groundStep = 3

const elevation = Array.from({ length: 256 }, (_, i) => i * 8 + Math.max(0, i - 128) * 8)
export const maximumHeight = elevation.at(-1)

// The optional tail stores only the region affected by the new Bergtor
// valleys. Differences wrap in one byte. Look them up only on an old save,
// without a second height field on the GPU or a second regional download.
function previousHeights(bytes, patch) {
  if (!patch.length) return
  const head = new DataView(patch.buffer, patch.byteOffset, patch.byteLength)
  const [left, top, w, h] = [0, 2, 4, 6].map((p) => head.getUint16(p, true))
  if (patch.length !== 8 + w * h || left + w > grid.width || top + h > grid.height)
    throw Error('Incomplete valley survey')
  function post(i, j) {
    const current = bytes[2 * (j * grid.width + i)]
    const x = i - left, y = j - top
    if (x < 0 || y < 0 || x >= w || y >= h) return elevation[current]
    return elevation[(current + patch[8 + y * w + x]) & 255]
  }
  return (s, t) => {
    const x = clamp((s - grid.s) / grid.step, 0, grid.width - 1.001)
    const y = clamp((t - grid.t) / grid.step, 0, grid.height - 1.001)
    const i = Math.floor(x), j = Math.floor(y)
    return mix(
      mix(post(i, j), post(i + 1, j), x - i),
      mix(post(i, j + 1), post(i + 1, j + 1), x - i),
      y - j,
    )
  }
}

// Two bytes per post from model/relief.py. Unpack to linear metres before
// interpolation so the CPU, the chart and the GPU agree at the treeline.
export function readRelief(data) {
  const { width, height, step } = grid
  const bytes = data.subarray(0, width * height * 2)
  if (bytes.length !== width * height * 2) throw Error('Incomplete Alpine chart')
  const water = Array.from({ length: 256 }, (_, i) => 6 * (i - 128))
  function sample(s, t, table, offset) {
    const x = clamp((s - grid.s) / step, 0, width - 1.001)
    const y = clamp((t - grid.t) / step, 0, height - 1.001)
    const u = Math.floor(x), v = Math.floor(y)
    const i = (v * width + u) * 2 + offset
    const j = i + width * 2
    return mix(
      mix(table[bytes[i]], table[bytes[i + 2]], x - u),
      mix(table[bytes[j]], table[bytes[j + 2]], x - u),
      y - v,
    )
  }
  return {
    airports: true,
    previousElevation: previousHeights(bytes, data.subarray(bytes.length)),
    // Post a structured copy to the chart printer. The original survey
    // stays available to navigation and the terrain texture throughout.
    printWith: (worker) => worker.postMessage(bytes),
    // All possible posts (multiples of 8 or 16 m on land, 6 m at the
    // shore) are lossless in RG16F. Filtering the high and low bytes of
    // a height separately causes terracing on some mobile GPU samplers.
    textureData(encodeHalf) {
      const h = elevation.map(encodeHalf),
        w = water.map(encodeHalf)
      const channels = new Uint16Array(bytes.length)
      for (let i = 0; i < bytes.length; i += 2) {
        channels[i] = h[bytes[i]]
        channels[i + 1] = w[bytes[i + 1]]
      }
      return channels
    },
    elevation: (s, t) => sample(s, t, elevation, 0),
    waterline: (s, t) => sample(s, t, water, 1),
    // A bilinear cell never leaves the range of its signed corner
    // distances. Skip the bank chart entirely over solid land or open water.
    nearShore(s0, t0, s1, t1) {
      const i = clamp(Math.floor((s0 - grid.s) / step), 0, width - 2)
      const j = clamp(Math.floor((t0 - grid.t) / step), 0, height - 2)
      const u = clamp(Math.ceil((s1 - grid.s) / step), 1, width - 1)
      const v = clamp(Math.ceil((t1 - grid.t) / step), 1, height - 1)
      let wet = false,
        dry = false
      for (let y = j; y <= v; y++) {
        for (let x = i; x <= u; x++) {
          const d = water[bytes[2 * (y * width + x) + 1]]
          if (d < shelfEnd) wet = true
          if (d > 7.5) dry = true
          if (wet && dry) return true
        }
      }
      return false
    },
    // Every visible vertex is a convex combination of four chart posts.
    // Their maximum bounds every triangle in the requested rectangle.
    ceiling(s0, t0, s1, t1) {
      const i = clamp(Math.floor((s0 - grid.s) / step), 0, width - 2)
      const j = clamp(Math.floor((t0 - grid.t) / step), 0, height - 2)
      const u = clamp(Math.ceil((s1 - grid.s) / step), 1, width - 1)
      const v = clamp(Math.ceil((t1 - grid.t) / step), 1, height - 1)
      let peak = 0
      for (let y = j; y <= v; y++)
        for (let x = i; x <= u; x++) peak = Math.max(peak, bytes[2 * (y * width + x)])
      return elevation[peak]
    },
  }
}

export const alpineRelief = (bytes) => withShelves(localRelief(readRelief(bytes)))

// Load on demand, leaving startup and the inspection scene alone.
export async function fetchRelief() {
  const response = await fetch('/relief.bin')
  if (!response.ok) throw Error('Missing Alpine chart')
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'))
  return alpineRelief(new Uint8Array(await new Response(stream).arrayBuffer()))
}
