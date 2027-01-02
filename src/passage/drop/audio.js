import { decode } from '../../ambience.js'
import { clamp, ramp } from '../route.js'
import { age, underway, riskSeconds, riskTicks } from './release.js'
import { descent, snap } from './descent.js'

// Trimmed source onsets. Start the canvas sound early enough for the
// pressure transient to coincide with the deceleration of the load.
const cues = [
  ['/audio/release.mp3', 0, 0.85],
  ['/audio/canopy.mp3', snap - 0.43, 1.08],
]
function breeze(ctx, bus) {
  const wind = ctx.createBufferSource(),
    low = ctx.createBiquadFilter(),
    gain = ctx.createGain()
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = b.getChannelData(0)
  let last = 0
  for (let i = 0; i < data.length; i++) {
    const pressure = Math.random() - 0.5
    last += 0.12 * (pressure - last)
    data[i] = pressure * 0.27 + last * 1.6
  }
  wind.buffer = b
  wind.loop = true
  gain.gain.value = 0
  low.type = 'lowpass'
  low.Q.value = -2
  wind.connect(low).connect(gain).connect(bus)
  wind.start()
  return {
    source: wind,
    update(f, now) {
      const rush = clamp(-f.up / 27, 0, 1.1)
      const buffeting = 1 + 0.09 * Math.sin(f.time * 10) + 0.04 * Math.sin(f.time * 23)
      const fade = 1 - ramp(riskSeconds - 0.42, riskSeconds, f.time)
      gain.gain.setTargetAtTime((0.07 + 0.8 * rush ** 1.8) * buffeting * fade, now, 0.082)
      low.frequency.setTargetAtTime(370 + 3200 * rush ** 1.8, now, 0.06)
    },
  }
}
export function cargoSound(ambience, signals) {
  let active, voice, buffers
  function stop() {
    if (!voice) return
    const { gain, wind, clips } = voice
    const now = gain.context.currentTime
    gain.gain.setTargetAtTime(0, now, 0.008)
    for (const source of clips.values()) source.stop(now + 0.05)
    wind.source.onended = () => gain.disconnect()
    wind.source.stop(now + 0.05)
    voice = null
  }
  function update(r) {
    const item = r?.delivery && r.job?.key !== 'survey' && !r.impact && underway(r)
    // Start loading at S04, including when sound is first enabled in a shot.
    if (r?.airCrane && ambience.audible && ambience.context && !buffers) {
      buffers = []
      cues.forEach(([url], n) =>
        decode(ambience.context, url)
          .then((b) => (buffers[n] = b))
          .catch(() => {}),
      )
    }
    if (!item) {
      stop()
      if (active && r?.freight.includes(active) && active.drop.end === active.drop.start + riskTicks) {
        signals.sound(active.location === 'delivered' ? 'ding' : 'missed-drop', 0.88)
        if (r.delivery?.paidAt != null) signals.sound('stamp', 0.8)
      }
      active = null
      return
    }
    active = item
    const ctx = ambience.context
    if (r.paused || !ambience.audible || ctx?.state !== 'running') return stop()
    if (!voice) {
      const gain = ctx.createGain()
      gain.connect(ambience.master)
      voice = { gain, clips: new Map(), wind: breeze(ctx, gain) }
    }
    const now = ctx.currentTime
    voice.wind.update(descent(r, item), now)
    const time = age(r, item)
    for (const [i, [, start, volume]] of cues.entries()) {
      const buffer = buffers?.[i]
      const offset = time - start
      if (!buffer || offset < 0 || offset >= buffer.duration || voice.clips.has(i)) continue
      const source = ctx.createBufferSource(),
        level = ctx.createGain()
      source.buffer = buffer
      level.gain.setValueAtTime(0, now)
      level.gain.linearRampToValueAtTime(volume, now + 0.004)
      source.connect(level).connect(voice.gain)
      source.start(now, offset)
      voice.clips.set(i, source)
    }
  }
  return update
}
