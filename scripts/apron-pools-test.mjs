import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { apron } from '../src/passage/apron.js'
import { boardingRamp, edgeLamp, fieldBoundary } from '../src/passage/apron-art.js'
import { boardingLights } from '../src/passage/apron-pools.js'
import { alongside, berthHeight, masts, pin } from '../src/passage/mooring.js'

// Collect the same bulbs yardKit would instance, without building meshes.
const lamps = []
const skip = () => {}
const kit = { box: skip, rod: skip, tube: skip, place: skip, lamp: (...args) => lamps.push(args) }
const { access } = JSON.parse(readFileSync(new URL('../public/deck.json', import.meta.url)))
const close = (x, y) => assert(Math.abs(x - y) < 1e-6, `${x} vs ${y}`)
const { centre, gate, first, pitch, pairs } = boardingLights
boardingRamp(kit)
assert.equal(lamps.length, 2 * (pairs + 1))
assert.equal(centre, access.threshold[0])
close(berthHeight, -access.ground)
for (const [x, y, z, , color] of lamps) {
  const green = color === 0x88ffdb
  const i = Math.round((z - first[2]) / pitch[2])
  if (!green) {
    assert.equal(color, 0xffd691)
    assert(i >= 0 && i < pairs)
    const fraction = (z + access.threshold[1]) / (access.threshold[1] - access.foot)
    const tread = access.threshold[2] + fraction * (access.ground - access.threshold[2])
    close(y - 0.48, tread + berthHeight)
  }
  const light = green ? gate : first.map((v, j) => v + i * pitch[j])
  close(Math.abs(x - centre), light[0])
  close(y, light[1])
  close(z, light[2])
  // Apply the port scene's translation and heading, then undo the ship's
  // heading. Each light must sit over the same rail in the Blender model.
  for (const mast of Object.values(masts)) {
    const here = alongside(mast.id)
    const { s, t } = mast.axis
    const east = here.s - mast.s + x * s - z * t
    const south = here.t - mast.t + x * t + z * s
    close(east * s + south * t + pin, x)
    close(mast.ground - here.altitude + y + berthHeight, y)
    close(-east * t + south * s, z)
  }
}

lamps.length = 0
fieldBoundary(kit)
assert.equal(lamps.length, 34)
for (const [x, , z] of lamps) {
  const span = Math.abs(z) === 50 ? (x + 40) / (324 / 13) : z / 25
  close(span, Math.round(span))
}
lamps.length = 0
const { start, interval, end, offset } = apron.lamps
for (let x = start; x <= end; x += interval) edgeLamp(kit, x, offset, x < 144)
assert.equal(lamps.length, 12)
for (const [x, y, z, , color] of lamps) {
  close(x % 24, 12)
  close(y, 0.142)
  close(z, 31)
  assert.equal(color, x < 144 ? 0xffc674 : 0x9bffdf)
}
