import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { birds, aperture } from '../src/passage/valley-audio.js'
import { alongside } from '../src/passage/mooring.js'
for (const id of ['seeburg', 'valdora']) {
  const a = alongside(id)
  assert.equal(birds(a, 12), 1)
  assert.equal(birds(a, -9), 0)
  assert.equal(birds({ ...a, altitude: a.altitude + 510 }, 12), 0)
  assert.equal(birds({ ...a, t: 1500 }, 12), 0)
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
    const sounds = (lounge.sounds = { yard: [], rail: [] })
    AudioBufferSourceNode.prototype.start = function (...args) {
      const seconds = this.buffer?.duration
      if (this.loop && Math.abs(seconds - 22.41) < 0.03) sounds.yard.push(this)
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
  await record()
  await page.waitForTimeout(3300)
  await finish('yard')
  await press('p')
  await page.waitForFunction(() => lounge.ambience.context.state === 'suspended')
  await action('viewer')
  await click('#sail')
  await action('start')
  await press('e')
  await stop('Starboard window')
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
