import assert from 'node:assert/strict'
import { grid } from '../src/passage/relief.js'
import { reliefInk } from '../src/passage/chart.js'
import { sheet } from '../src/passage/airway.js'
import { terrain } from './dispatch-fixture.mjs'

const { elevation, waterline } = terrain
const { step, width, height } = grid
const index = (s, t) => Math.round((t - grid.t) / step) * width + Math.round((s - grid.s) / step)

// Trace wet neighbours on the published grid. A river mouth needs a
// continuous path of wet posts. A diagonal corner alone is no channel.
function connected(s, t) {
  const seen = new Set()
  function visit(i) {
    if (seen.has(i)) return
    const x = grid.s + (i % width) * step
    const y = grid.t + Math.floor(i / width) * step
    if (waterline(x, y) < 0) seen.add(i)
  }
  visit(index(s, t))
  for (const i of seen) {
    if (i % width > 0) visit(i - 1)
    if (i % width < width - 1) visit(i + 1)
    if (i >= width) visit(i - width)
    if (i < (height - 1) * width) visit(i + width)
  }
  return seen
}

const river = connected(3500, 5620)
const chainage = (i) => grid.s + (i % width) * step
assert.ok([...river].some((i) => chainage(i) < sheet.west))
assert.ok([...river].some((i) => chainage(i) > sheet.east))

// Compare the chart colours at open water and on the points between
// the arms. These posts are well beyond the antialiased edge.
function blue(s, t) {
  const [red, , blue] = reliefInk(elevation, waterline, s, t, 0, 0)
  return blue > red
}
function basin(posts, level, ...points) {
  for (const [s, t] of points) {
    assert.ok(posts.has(index(s, t)), 'Disconnected water at ' + [s, t])
    assert.ok(waterline(s, t) < -240 && blue(s, t), 'Expected open water at ' + [s, t])
    assert.equal(elevation(s, t), level)
  }
}
function headland(s, t, name) {
  assert.ok(waterline(s, t) > 500 && !blue(s, t), name)
}

// Follow the river from both arms of Lake Constance, through the Twin
// Lakes and Lago Verde, to the sheltered bay and upper bend at Valdora.
basin(river, 392, [-17600, 3100], [-13300, 4440], [-13300, 15400], [-16200, 17700])
headland(-13300, 9300, 'Seeburg headland')
basin(river, 704, [68700, -3370], [74200, -2450], [78700, -2000])
basin(river, 1088, [221300, 4460], [228700, -650])
basin(river, 800, [297950, -9910], [307500, -11000], [313100, -17900], [312000, -22800])
headland(300800, -9660, 'Valdora bay shelter')
headland(303000, -16900, 'Inside of the Valdora bend')

// Brunnsee and Kronsee each have their own drainage.
basin(connected(106000, 49000), 744, [95800, 52500], [117500, 45500])
basin(connected(167000, -93500), 1088, [168500, -88600], [173500, -99800])
console.log('Verified the river from chart edge to chart edge, six basins and their headlands.')
