import { decode } from '../../ambience.js'
import { winchDrive } from '../signals.js'
import { contactAge, hoistPose } from './deployment.js'

// The winch uses the hold's geared motor. Play the water strike faster
// than a hull impact and fade its tail into the returning tackle.
export function surveySound(ambience, signals) {
  const motor = winchDrive(ambience)
  let buffer,
    tackle,
    contact,
    voice,
    position = 0

  function stop() {
    motor(null)
    if (voice) {
      const { source, gain } = voice
      const now = gain.context.currentTime
      gain.gain.setTargetAtTime(0, now, 0.012)
      source.stop(now + 0.08)
      voice = null
    }
    tackle = contact = null
    position = 0
  }
  function update(run) {
    const ctx = ambience.context
    if (!ctx || !ambience.audible || ctx.state !== 'running' || run.paused) return stop()
    if (!buffer) buffer = decode(ctx, '/audio/impact-water.mp3').catch(() => null)
    const d = run.deployment
    const { open, lift } = hoistPose(run)
    if (d && !tackle) signals.sound('lock', 0.55)
    if (tackle && !d) signals.sound('lock', 0.48)
    if (d && d.reversal != null && !tackle?.returning) signals.sound('ratchet')
    const splash = run.freight[0].drop
    if (d && splash && !tackle?.released && contactAge(run, splash) + splash.seconds < 0.35)
      signals.sound('snap', 1.05)
    tackle = d ? { returning: d.reversal != null, released: !!splash } : null
    if (Math.floor(lift * 9) !== Math.floor(position * 9)) signals.sound('ratchet', 0.53)
    position = lift
    const travel = open < 1 ? 0.35 : 0.25 + 2.95 * lift * (1 - lift)
    motor(d ? { travel: splash ? travel * 0.27 : travel, x: 127, y: 0 } : null)
    if (!splash?.end || contact || contactAge(run, splash) > 0.45) return buffer
    contact = splash
    signals.sound(splash.hit ? 'ding' : 'missed-drop', 0.6)
    return buffer.then((clip) => {
      if (!clip || contact !== splash || !ambience.audible || ctx.state !== 'running') return
      const source = ctx.createBufferSource(),
        gain = ctx.createGain()
      source.buffer = clip
      source.playbackRate.value = 1.42
      source.connect(gain).connect(ambience.master)
      gain.gain.setValueAtTime(0.52, ctx.currentTime)
      gain.gain.setTargetAtTime(0, ctx.currentTime + 1.08, 0.75)
      source.onended = () => gain.disconnect()
      source.start()
      voice = { source, gain }
    })
  }
  return { update, stop }
}
