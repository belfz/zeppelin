import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { watch, destination, option } from './night-watch-fixture.mjs'

const scenes = {
  moonless: {},
  wheel: { view: 'wheel' },
  chart: { view: 'chart' },
  moon: { time: 'moon' },
  'moon-wheel': { time: 'moon', view: 'wheel' },
  turn: { time: 'moon', heading: 165 },
  'moon-aisle': { time: 'moon', view: 'aisle' },
  'moon-across': { time: 'september', heading: 55 },
  'moon-glass': { time: 'moon', view: 'glass' },
  glass: { view: 'glass', bridge: 1 },
  ...Object.fromEntries(
    [38, 55, 72, 87].map((heading) => [
      'sweep-' + heading,
      { time: 'september', heading, view: 'sweep' },
    ]),
  ),
  dusk: { time: 'dusk' },
  'dusk-wheel': { time: 'dusk', view: 'wheel' },
  day: { time: 'day' },
  'day-wheel': { time: 'day', view: 'wheel' },
  dim: { instruments: 0.24 },
  'dim-wheel': { instruments: 0.24, view: 'wheel' },
  'dim-chart': { instruments: 0.24, view: 'chart' },
  bright: { instruments: 1 },
  'bright-wheel': { instruments: 1, view: 'wheel' },
  'bright-chart': { instruments: 1, view: 'chart' },
  lamps: { bridge: 1, instruments: 1 },
  'lamps-wheel': { bridge: 1, instruments: 1, view: 'wheel' },
  'lamps-chart': { bridge: 1, instruments: 1, view: 'chart' },
  'lamps-only': { bridge: 1 },
  'dim-course': { view: 'course', instruments: 0.24 },
  'dim-moon': { view: 'course', instruments: 0.24, time: 'moon' },
  'moon-side': { view: [41.37, 0.34, -1.81, -0.24], time: 'moon', heading: 269 },
  'low-exposure': { offset: -0.5 },
  'high-exposure': { offset: 0.5 },
  aft: { view: 'aft' },
  'lamps-aft': { view: 'aft', bridge: 1 },
  aisle: { view: 'aisle' },
  'lamps-aisle': { view: 'aisle', bridge: 1 },
  switches: { view: 'switches' },
  controls: { view: 'controls', instruments: 0.24 },
  fixed: { mode: 'fixed' },
  reduced: { mode: 'reduced' },
  seen: { adapt: 4 },
  initial: { adapt: 0 },
}
// The PR uses ungraded browser captures from matching stops. Keep all
// diagnostics lossless in the ignored artifacts folder.
const publish = new Set([
  'moonless',
  'wheel',
  'moon',
  'moon-wheel',
  'moon-across',
  'dim-wheel',
  'bright-wheel',
  'dim-chart',
  'bright-chart',
  'chart',
  'lamps',
  'day',
  'day-wheel',
  'dusk',
  'dusk-wheel',
])
const exportPath = 'docs/night-watch/' + (option('root', '') ? 'before' : 'after')
const proof = process.argv.includes('--publish')
if (proof) mkdirSync(exportPath, { recursive: true })
// Read the actual displayed pixels before the WebGL framebuffer clears.
// Keep the patches in the same part of each 16:9 view at any resolution.
async function swatches() {
  const { renderer } = lounge
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const { width: w, height: h } = renderer.domElement
  ctx.canvas.width = w
  ctx.canvas.height = h
  const sample = (left, top, right, bottom) => {
    const x = Math.round(w * left),
      y = Math.round(h * top)
    const sx = Math.round(w * right) - x,
      sy = Math.round(h * bottom) - y
    const { data } = ctx.getImageData(x, y, sx, sy)
    let sum = 0
    for (let i = 0; i < data.length; i += 4)
      sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
    return +(sum / (sx * sy)).toFixed(2)
  }
  const previous = lounge.endRender
  return new Promise((resolve) => {
    lounge.endRender = (sky) => {
      lounge.endRender = previous
      previous(sky)
      ctx.drawImage(renderer.domElement, 0, 0, w, h)
      resolve({
        floor: sample(0.4, 0.6, 0.6, 0.83),
        ceiling: sample(0.3, 0.025, 0.66, 0.112),
        window: sample(0.006, 0.22, 0.123, 0.285),
        dial: sample(0.19, 0.255, 0.33, 0.442),
        chart: sample(0.24, 0.545, 0.67, 0.637),
        aisle: sample(0.28, 0.61, 0.77, 0.91),
      })
    }
  })
}

function check(v) {
  if (option('root', '')) return // archived game
  assert.ok(v.moonless.gain > 3.8)
  const rising = (field, ...keys) => {
    const samples = keys.map((key) => v[key].luma[field])
    assert.ok(
      samples.every((x, i) => !i || x > samples[i - 1]),
      field + ' ' + keys + ' ' + samples,
    )
  }
  rising('floor', 'fixed', 'reduced', 'moonless', 'lamps')
  rising('floor', 'low-exposure', 'moonless', 'high-exposure')
  rising('floor', 'initial', 'seen', 'moonless')
  rising('dial', 'wheel', 'dim-wheel', 'bright-wheel')
  rising('chart', 'chart', 'dim-chart', 'bright-chart')
  for (const key of ['dim', 'bright'])
    assert.ok(Math.abs(v[key].luma.window - v.moonless.luma.window) < 1)
  for (const key of ['lamps', 'day', 'fixed']) assert.equal(v[key].gain, 1)
  assert.ok(v.moonless.moon < 0 && v.moon.moon > 0 && v.moon.fraction > 0.99)
  assert.ok(v.moon.luma.window > v.moonless.luma.window)
  // The moonbeam crosses the lower part of the aisle during this turn.
  rising('aisle', 'sweep-38', 'sweep-72')
  rising('aisle', 'sweep-87', 'sweep-72')
  const reference = option('compare', '')
  if (reference) {
    const old = JSON.parse(readFileSync(reference + '/conditions.json', 'utf8'))
    for (const [view, scene] of Object.entries(v)) {
      assert.deepEqual(scene.observer, old[view].observer, view + ' position and attitude')
      for (const field of [
        'x',
        'y',
        'yaw',
        'pitch',
        'heading',
        'sun',
        'moon',
        'azimuth',
        'fraction',
        'utc',
      ])
        assert.equal(scene[field], old[view][field], view + ' ' + field)
    }
    for (const field of ['floor', 'ceiling']) {
      assert.ok(v.moonless.luma[field] < 0.7 * old.moonless.luma[field], field + ' too bright at night')
      assert.ok(Math.abs(v.day.luma[field] - old.day.luma[field]) < 2, field + ' changed in daylight')
    }
  }
}

const keys = option('shots', Object.keys(scenes).join(',')).split(',')
await watch(async (page, errors) => {
  await page.addStyleTag({ content: 'body > :not(canvas) {visibility:hidden!important}' })
  const values = {}
  for (const key of keys) {
    if (!scenes[key]) throw Error('Unknown view ' + key)
    const result = await page.evaluate((opts) => window.stageWatch(opts), scenes[key])
    await page.waitForTimeout(170)
    await page.evaluate(() => framesOfGame(2))
    if (errors.length) throw Error(errors.at(-1))
    result.luma = await page.evaluate(swatches)
    values[key] = result
    console.log(
      key,
      result.heading,
      result.sun.toFixed(1),
      result.moon.toFixed(1),
      result.gain?.toFixed(2),
      result.exposure.toFixed(2),
    )
    await page.screenshot({ path: destination + '/' + key + '.png' })
    if (proof && publish.has(key))
      await page.screenshot({ path: exportPath + '/' + key + '.jpg', quality: 94 })
  }
  writeFileSync(destination + '/conditions.json', JSON.stringify(values, null, 2))
  if (keys.length === Object.keys(scenes).length) check(values)
})
