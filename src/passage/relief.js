import { clamp, mix } from './route.js'

export const grid = { step: 128, width: 3072, height: 640, s: -46080, t: -40960 }

// Two bytes per post from model/relief.py. Unpack to linear metres before
// interpolation so the CPU, the chart and the GPU agree at the treeline.
export function readRelief(bytes) {
  const { width, height, step } = grid
  if (bytes.length !== width * height * 2) throw Error('Incomplete Alpine chart')
  const rgba = new Uint8Array(width * height * 4)
  for (let i = 0, j = 0; i < bytes.length; i += 2, j += 4) {
    const metres = bytes[i] * 8 + Math.max(0, bytes[i] - 128) * 8
    rgba[j] = metres >> 8
    rgba[j + 1] = metres & 255
    rgba[j + 2] = bytes[i + 1]
    rgba[j + 3] = 255
  }
  function at(i) {
    return rgba[i] * 256 + rgba[i + 1]
  }
  function sample(s, t, read) {
    const x = clamp((s - grid.s) / step, 0, width - 1.001)
    const y = clamp((t - grid.t) / step, 0, height - 1.001)
    const i = (Math.floor(y) * width + Math.floor(x)) * 4
    const j = i + width * 4
    return mix(mix(read(i), read(i + 4), x % 1), mix(read(j), read(j + 4), x % 1), y % 1)
  }
  const shore = (i) => 6 * (rgba[i + 2] - 128)
  return {
    rgba,
    elevation: (s, t) => sample(s, t, at),
    waterline: (s, t) => sample(s, t, shore),
  }
}

// Load on demand, leaving startup and the inspection scene alone.
export async function fetchRelief() {
  const response = await fetch('/relief.bin')
  if (!response.ok) throw Error('Missing Alpine chart')
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'))
  return readRelief(new Uint8Array(await new Response(stream).arrayBuffer()))
}
