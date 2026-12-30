import { decode } from '../../ambience.js'
import { strikes } from '../breakage.js'

// One short recording cut into the break, the latch and four hammer hits.
// Cue when a work tick crosses a nail, never on a key repeat or a reload.
export function foley(ambience) {
  let reel
  function prepare() {
    if (ambience.context && !ambience.muted)
      reel ??= decode(ambience.context, '/audio/crate.mp3').catch(() => null)
  }
  async function cue(offset, duration, volume, pitch = 1, ended) {
    if (!ambience.audible) return ended?.()
    prepare()
    const ctx = ambience.context,
      recording = await reel
    if (!recording || !ambience.audible || ctx.state !== 'running') return ended?.()
    const voice = ctx.createBufferSource(),
      gain = ctx.createGain()
    voice.buffer = recording
    voice.playbackRate.value = pitch
    gain.gain.value = volume
    voice.connect(gain).connect(ambience.master)
    voice.onended = () => {
      voice.disconnect()
      gain.disconnect()
      ended?.()
    }
    voice.start(ctx.currentTime, offset, duration)
  }
  function tap(before, work) {
    for (const [i, t] of strikes.entries()) {
      if (t <= before || t > work) continue
      const last = t === strikes.at(-1)
      cue(3.2 + 0.5 * (i % 4), 0.46, last ? 0.35 : 0.59, last ? 1.19 : [0.91, 1, 0.95, 1.05][i % 4])
    }
  }
  return {
    prepare,
    tap,
    crash: (ended) => cue(0, 1.9, 0.86, 1, ended),
    collect: () => cue(2, 1.1, 0.55),
  }
}
