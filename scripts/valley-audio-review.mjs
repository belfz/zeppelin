import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { airportLevels, aperture } from '../src/passage/valley-audio.js'
import { alongside } from '../src/passage/mooring.js'
for (const id of ['seeburg', 'valdora', 'falkenau']) {
  const a = alongside(id)
  assert.deepEqual(airportLevels(a, 12), { proximity: 1, daylight: 1, birds: 1 })
  assert.deepEqual(airportLevels(a, -9), { proximity: 1, daylight: 0, birds: 0 })
  assert.equal(airportLevels({ ...a, altitude: a.altitude + 510 }, 12).proximity, 0)
  assert.equal(airportLevels({ ...a, t: 1500 }, 12).proximity, 0)
}
const inRoom = (y) => aperture({ active: true, x: 74, y })
assert.ok(inRoom(12) > inRoom(2) * 4)
await review('valley-audio', async (page, out, errors) => {
  const { click, press, action, advance, stop } = await captain(page, out, errors)
  await page.evaluate(() => {
    // Tap the master bus without changing the mix or system volume.
    const start = AudioBufferSourceNode.prototype.start,
      link = AudioNode.prototype.connect
    const to = new WeakMap()
    AudioNode.prototype.connect = function (node, ...args) {
      to.set(this, node)
      return link.call(this, node, ...args)
    }
    const sounds = (lounge.sounds = { yard: [], rail: [], steps: [], airfield: [] })
    AudioBufferSourceNode.prototype.start = function (...args) {
      const seconds = this.buffer?.duration
      if (args[2] === 0.4) sounds.steps.push(args[1])
      if (Math.abs(seconds - 49) < 0.03) {
        const gain = to.get(to.get(this))
        sounds.airfield.push({ offset: args[1], gain: gain.gain, pan: to.get(gain).pan })
      }
      if (this.loop && Math.abs(seconds - 22.41) < 0.03)
        sounds.yard.push({ source: this, gain: to.get(to.get(this)).gain })
      if (!this.loop && Math.abs(seconds - 6.4) < 0.03) {
        const gain = to.get(to.get(this)),
          pan = to.get(gain)
        const values = []
        sounds.rail.push(values)
        const measure = () => {
          values.push([this.playbackRate.value, pan.pan.value, gain.gain.value])
          if (values.length < 420) requestAnimationFrame(measure)
        }
        measure()
      }
      return start.apply(this, args)
    }
    lounge.record = () => {
      const { master, context } = lounge.ambience
      const dest = context.createMediaStreamDestination(),
        chunks = []
      master.connect(dest)
      const recorder = new MediaRecorder(dest.stream, { mimeType: 'audio/webm;codecs=opus' })
      recorder.ondataavailable = (e) => chunks.push(e.data)
      recorder.start()
      lounge.finish = () =>
        new Promise((resolve) => {
          recorder.onstop = () => {
            master.disconnect(dest)
            const reader = new FileReader()
            reader.onload = () => resolve(reader.result.split(',')[1])
            reader.readAsDataURL(new Blob(chunks))
          }
          recorder.stop()
        })
    }
  })
  const record = () => page.evaluate(() => lounge.record())
  async function finish(name) {
    const raw = await page.evaluate(() => lounge.finish())
    const file = Buffer.from(raw, 'base64')
    assert.ok(file.length > 12000)
    writeFileSync(out + '/' + name + '.webm', file)
  }
  await press('1')
  await click('#sail')
  await action('freight')
  await action('close')
  await page.waitForFunction(() => lounge.sounds.yard.length === 1)
  await press('3')
  await stop('Airport apron')
  await page.waitForFunction(() => lounge.sounds.yard[0].gain.value > 0.45)
  await record()
  await page.waitForTimeout(3300)
  await finish('yard')
  const [call, gap] = await page.evaluate(() => {
    // Measure the bird call and the quiet stretch between calls in the
    // decoded loop. A silent track and a baked-in wind bed both fail.
    const { buffer } = lounge.sounds.yard[0].source
    const rms = (start, end) => {
      const samples = buffer.getChannelData(0).subarray(start * buffer.sampleRate, end * buffer.sampleRate)
      return Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length)
    }
    return [rms(3.05, 3.34), rms(5.33, 6.93)]
  })
  assert.ok(call > 0.006 && gap < 0.0015, 'Airport call and gap RMS ' + [call, gap])
  const wind = () => page.evaluate(() => lounge.ambience.wind.value)
  assert.ok((await wind()) < 0.0001)
  await page.waitForFunction(() => lounge.sounds.airfield[0]?.gain.value > 0.05)
  assert.ok(await page.evaluate(() => lounge.sounds.airfield[0].pan.value > 0.45))
  await page.evaluate(() => { lounge.walk.yaw += Math.PI })
  await page.waitForFunction(() => lounge.sounds.airfield[0].pan.value < -0.45)
  await page.evaluate(() => { lounge.walk.yaw -= Math.PI })
  await page.keyboard.down('w')
  await page.waitForFunction(() => lounge.sounds.steps.length >= 2)
  await page.keyboard.up('w')
  const steps = await page.evaluate(() => lounge.sounds.steps)
  assert.ok(steps.every((offset) => offset >= 9.6 && offset < 12), 'Concrete apron')
  assert.notEqual(steps[0], steps[1])
  await stop('Starboard window')
  await page.waitForFunction(() => lounge.sounds.airfield[0].gain.value < 0.0001)
  assert.ok((await wind()) < 0.0001)
  await press('p')
  await page.waitForFunction(() => lounge.ambience.context.state === 'suspended')
  await action('viewer')
  await click('#sail')
  await action('start')
  await press('e')
  await stop('Starboard window')
  await page.waitForFunction(() => lounge.ambience.wind.value > 0.4)
  await press('1')
  await page.waitForFunction(() => lounge.ambience.wind.value < 0.0001)
  await press('3')
  await page.waitForFunction(() => lounge.ambience.wind.value > 0.4)
  console.log('Quiet exterior and apron, interior airflow restored in flight. Yard call and gap RMS', call, gap)
  async function flyTo(s) {
    const initial = await page.evaluate(() => lounge.passage.trip.ship.s)
    await advance((s - initial) / 600)
  }
  await flyTo(102200)
  await record()
  await page.waitForFunction(() => lounge.sounds.rail.length === 1)
  await page.waitForTimeout(5000)
  await finish('pass')
  const rows = await page.evaluate(() => lounge.sounds.rail[0])
  const first = rows[0][0],
    peak = Math.max(...rows.map((q) => q[2])),
    pan = rows.map((q) => q[1])
  console.log('Samples', rows.length, 'rail peak gain', peak, 'pan', Math.min(...pan), Math.max(...pan))
  assert.ok(peak > 0.07 && peak < 0.35)
  assert.ok(Math.max(...pan) - Math.min(...pan) > 0.15)
  assert.ok(Math.max(...rows.map((q) => q[0])) > first)
  await click('#sound')
  await page.waitForFunction(() => lounge.ambience.context.state === 'suspended')
  // At km 184 the locomotive has already entered the next tunnel.
  // Cross the open deck while muted, before the next train emerges.
  await flyTo(182500)
  await page.waitForTimeout(520)
  assert.equal(await page.evaluate(() => lounge.sounds.rail.length), 1)
  await click('#sound')
  await page.waitForTimeout(1100)
  assert.equal(await page.evaluate(() => lounge.sounds.rail.length), 1)
  await flyTo(245000)
  await press('h')
  await record()
  await page.waitForFunction(() => lounge.sounds.rail.length === 2, null, { timeout: 14500 })
  await page.waitForTimeout(4600)
  await finish('helm')
  assert.equal(await page.evaluate(() => lounge.sounds.yard.length), 1)
  console.log(
    'Daylight, night, distance, occlusion, yard mute, two trains and the silent middle crossing verified.',
  )
})
