import { indication, lockOf } from './boreas.js'
import { underway } from './release.js'
import { spindle } from './gyrostat.js'

// A low rotor and its reduction gear. Integer revolutions keep the
// bearing texture continuous around the loop. The load on the drive
// changes both pitch and contact noise, without a new source per gust.
function bearing(ctx) {
  const b = ctx.createBuffer(1, 2 * ctx.sampleRate, ctx.sampleRate)
  const pcm = b.getChannelData(0)
  let rough = 0
  for (let i = 0; i < pcm.length; i++) {
    const t = (i * 2 * Math.PI) / ctx.sampleRate
    const shaft = 109 * t + 0.065 * Math.sin(t * 7.5)
    const pressure = 0.85 + 0.15 * Math.sin(13 * t)
    rough += 0.18 * (Math.random() - 0.5 - rough)
    pcm[i] =
      0.019 * Math.sin(shaft) +
      0.007 * Math.sin(2 * shaft) +
      pressure *
        (0.0028 * Math.sin(6 * shaft) + 0.0032 * Math.sin(4 * shaft + Math.sin(7 * t)) + 0.15 * rough)
  }
  return b
}
export function gyroDrive(ambience, walk) {
  let voice, texture
  function spin(ctx) {
    const source = ctx.createBufferSource(),
      gain = ctx.createGain(),
      pan = ctx.createStereoPanner()
    source.buffer = texture ??= bearing(ctx)
    source.loop = true
    source.playbackRate.value = 0.63
    gain.gain.value = 0
    source.connect(gain).connect(pan).connect(ambience.master)
    source.onended = () => pan.disconnect()
    source.start()
    return { source, gain, pan }
  }
  return (r) => {
    const ctx = ambience.context
    // S04 keeps its own repeater. On the bridge, localise the same
    // bearing sound at the column as the captain walks around it.
    const desk = !!r?.airCrane && !underway(r)
    const bridge = walk.active && walk.onBridge
    if (!lockOf(r) || r.paused || (!bridge && !desk) || !ambience.audible || ctx?.state !== 'running') {
      if (voice) {
        voice.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.052)
        voice.source.stop(ctx.currentTime + 0.32)
        voice = null
      }
      return
    }
    const { effort } = indication(r)
    const { source, gain, pan } = (voice ??= spin(ctx))
    const now = ctx.currentTime
    const dx = spindle.x - walk.x,
      dy = spindle.y - walk.y
    const volume = desk ? 0.53 : 1 / (1 + 0.08 * (dx * dx + dy * dy))
    const side = Math.sin(Math.atan2(dx, dy) - walk.yaw)
    gain.gain.setTargetAtTime(volume * (0.27 + 1.5 * Math.sqrt(effort)), now, 0.11)
    pan.pan.setTargetAtTime(desk ? -0.51 : side * 0.78, now, 0.14)
    source.playbackRate.setTargetAtTime(0.94 + 0.59 * effort, now, 0.18)
  }
}
