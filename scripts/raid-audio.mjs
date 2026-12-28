import { review } from './review.mjs'
import { writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

// Sample the actual stereo master, after distance filtering and dynamics.
// Capture in real time so the siren, engine rate and passes remain in sync.
await review('raid', async (page, out) => {
  await page.evaluate(() => {
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (target, ...args) {
      if (target instanceof AudioDestinationNode) {
        const c = this.context
        const tap = c.createScriptProcessor(4096, 2, 2)
        window.recording = []
        window.rate = c.sampleRate
        tap.onaudioprocess = (e) => {
          const b = e.inputBuffer
          const a = b.getChannelData(0),
            d = b.getChannelData(1)
          const block = new Int16Array(a.length * 2)
          for (let i = 0; i < a.length; i++) {
            block[i * 2] = Math.min(32767, Math.max(-32768, a[i] * 32767))
            block[i * 2 + 1] = Math.min(32767, Math.max(-32768, d[i] * 32767))
          }
          window.recording.push(btoa(String.fromCharCode(...new Uint8Array(block.buffer))))
        }
        connect.call(this, tap)
        connect.call(tap, target)
      }
      return connect.call(this, target, ...args)
    }
    const { walk, encounter } = lounge
    walk.go('Starboard window')
    walk.y = -11.93
    walk.yaw = Math.PI
    encounter.start(1234)
  })
  for (const name of ['gallery', 'flight']) {
    await page.waitForFunction(() => lounge.flight.raid.elapsed >= 14, null, { timeout: 50000 })
    const [rate, chunks] = await page.evaluate(() => [window.rate, window.recording])
    const pcm = Buffer.concat(chunks.map((s) => Buffer.from(s, 'base64')))
    let peak = 0,
      l = 0,
      r = 0
    for (let i = 0; i < pcm.length; i += 4) {
      const a = pcm.readInt16LE(i),
        b = pcm.readInt16LE(i + 2)
      l += a * a
      r += b * b
      peak = Math.max(peak, Math.abs(a), Math.abs(b))
    }
    console.log(
      name,
      rate,
      pcm.length / 4 / rate,
      peak / 32768,
      [l, r].map((x) => 10 * Math.log10((x * 4) / pcm.length / 32768 ** 2)),
    )
    assert.ok(peak > 1000 && peak < 32767)
    writeFileSync(out + '/' + name + '.pcm', pcm)
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-f',
      's16le',
      '-ar',
      String(rate),
      '-ac',
      '2',
      '-i',
      out + '/' + name + '.pcm',
      '-b:a',
      '160k',
      out + '/' + name + '.mp3',
    ])
    if (name === 'gallery') {
      await page.evaluate(() => {
        lounge.encounter.stop()
        lounge.walk.go('Scout bay')
      })
      await page.keyboard.press('e')
      await page.evaluate(() => {
        const { flight: f } = lounge
        f.update(10)
      })
      await page.waitForTimeout(300)
      await page.evaluate(() => {
        window.recording = []
        lounge.encounter.start(1234)
      })
    }
  }
})
