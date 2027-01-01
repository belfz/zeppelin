import assert from 'node:assert/strict'
import { DataUtils, Vector3 } from 'three'
import { localRelief, localStep } from '../src/passage/local-relief.js'
import { heightWindow, localWindows } from '../src/passage/local-window.js'
import { groundStep } from '../src/passage/relief.js'
import { mix } from '../src/passage/route.js'
import { terrain } from './dispatch-fixture.mjs'

const source = terrain.offset ? terrain : localRelief(terrain)
let reads = 0
const chart = heightWindow(
  {
    offset(i, j) {
      reads++
      return source.offset(i, j)
    },
  },
  16,
)
const texel = ({ image }, i, j) =>
  DataUtils.fromHalfFloat(
    image.data[(j & (image.width - 1)) * image.width + (i & (image.width - 1))],
  )
let last
for (const [i, j] of [
  [9413, -493],
  [9413, -493],
  [9412, -493],
  [9412, -496],
  [9415, -492],
  [9415, -477],
  [9398, -477],
  [-1, -1],
  [1, 0],
  [1, -15],
  [9413, -493],
]) {
  const overlap = last
    ? Math.max(0, 16 - Math.abs(last.i - i)) * Math.max(0, 16 - Math.abs(last.j - j))
    : 0
  const version = chart.texture.version
  reads = 0
  chart.follow({ s: (i + 0.1) * localStep, t: (j + 0.9) * localStep })
  assert.equal(reads, 256 - overlap)
  assert.equal(chart.texture.version - version, Number(overlap !== 256))
  for (let x = i - 8; x < i + 8; x++)
    for (let y = j - 8; y < j + 8; y++)
      assert.equal(texel(chart.texture, x, y), source.offset(x, y))
  last = { i, j }
}

// World posts are at texel centres. Read what the two bilinear samplers
// get at real 3 m terrain vertices, including the wrap in both directions.
function offset(texture, s, t) {
  const x = s / localStep,
    y = t / localStep
  const i = Math.floor(x),
    j = Math.floor(y)
  return mix(
    mix(texel(texture, i, j), texel(texture, i + 1, j), x - i),
    mix(texel(texture, i, j + 1), texel(texture, i + 1, j + 1), x - i),
    y - j,
  )
}
const uniforms = { here: { value: new Vector3() } }
const follow = localWindows(source, uniforms)
let extent = 0
function check(here, { value: texture }) {
  const x = Math.floor(here.s / groundStep),
    y = Math.floor(here.t / groundStep)
  for (let i = x - 48; i <= x + 48; i += 3)
    for (let j = y - 48; j <= y + 48; j += 5) {
      const s = i * groundStep,
        t = j * groundStep
      const lift = offset(texture, s, t)
      extent = Math.max(extent, Math.abs(lift))
      const h = Math.fround(source.survey.elevation(s, t) + lift)
      assert.ok(Math.abs(h - source.elevation(s, t)) < 0.001)
    }
}
const home = { s: 151551, t: -8193 }
follow(home, home)
assert.equal(uniforms.carrierFocus.value.z, 0)
check(home, uniforms.highGround)
for (const delta of [0, 16, -32, 99, -20000, 128000, 1]) {
  const lark = { s: 152098 + delta, t: -7979 + delta / 2 }
  follow(lark, home)
  assert.equal(uniforms.carrierFocus.value.z, 1)
  check(lark, uniforms.highGround)
  check(home, uniforms.carrierGround)
}
assert.ok(extent > 1)
assert.equal(uniforms.highGround.value.image.data.byteLength, 128 * 1024)
assert.equal(uniforms.carrierGround.value.image.data.byteLength, 8 * 1024)
