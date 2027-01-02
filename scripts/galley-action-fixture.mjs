import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { dest, film, fps } from './crossing-fixture.mjs'

// The film runs at a fixed frame rate regardless of the host GPU. Keep a
// copy of each actual Web Audio take so the offline film stays in sync.
export async function appliances({ page, step, still }, duration) {
  await page.evaluate(async (duration) => {
    const { ambience } = lounge
    await ambience.sync()
    if (ambience.context?.state !== 'running') throw Error('Audio did not start')
    const start = AudioBufferSourceNode.prototype.start
    const stop = AudioBufferSourceNode.prototype.stop
    window.voices = []
    AudioBufferSourceNode.prototype.start = function (at, offset) {
      if (this.buffer?.sampleRate === 24000 && Math.abs(this.buffer.duration - duration) < 0.001) {
        voices.push({ source: this, offset, stopped: false })
      }
      return start.apply(this, arguments)
    }
    AudioBufferSourceNode.prototype.stop = function () {
      const v = voices.find(({ source }) => source === this)
      if (v) v.stopped = true
      return stop.apply(this, arguments)
    }
  }, duration)
  const status = () =>
    page.evaluate(() => {
      const {
        walk,
        ambience,
        passage: { trip },
      } = lounge
      const prompt = document.querySelector('#ladder')
      return {
        action: prompt.hidden ? null : prompt.lastElementChild.textContent,
        mark: !document.querySelector('#focus-point').hidden,
        muted: ambience.muted,
        voices: voices.filter((v) => !v.stopped).length,
        take: voices.at(-1)?.offset,
        paused: trip.paused,
        x: walk.x,
        y: walk.y,
      }
    })
  const go = async (where) => {
    await page.evaluate((where) => {
      const { walk } = lounge
      if (typeof where === 'string') walk.go(where)
      else Object.assign(walk, where)
      draw(3)
    }, where)
  }
  let frame = 0
  const samples = []
  const advance = async (n, hud = true) => {
    if (!film) return step(n)
    for (let i = 0; i < n; i++) {
      if (hud) await step()
      await still('film-' + String(frame++).padStart(3, '0'), hud)
    }
  }
  const cue = async () => {
    const start = frame
    await page.keyboard.press('e')
    await advance(1)
    assert.equal((await status()).voices, 1)
    if (film) {
      const take = await page.evaluate(() => Array.from(voices.at(-1).source.buffer.getChannelData(0)))
      samples.push({ start, take })
    }
  }
  function finish() {
    if (!film) return
    const stride = 24000 / fps
    const mix = new Float32Array(frame * stride)
    for (const { start, take } of samples) mix.set(take, start * stride)
    writeFileSync(join(dest, 'effects.f32'), Buffer.from(mix.buffer))
    console.log(frame, 'frames,', samples.length, 'synchronised sounds at 24 kHz')
  }
  return { status, go, cue, advance, finish }
}
