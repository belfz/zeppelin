import { Quaternion, Vector3 } from 'three'
import { outboard } from './apron.js'
import { decode, loopBuffer } from '../ambience.js'
import { nearestMast } from './mooring.js'
import { clamp, ramp, rangeToPort } from './route.js'
import { airfieldAudio } from './airfield-audio.js'

const outdoors = (walk) => !walk.active || outboard(walk.level)

// Windows admit more of the valley than an enclosed cabin or the hold.
// Filter and pan only the valley sources, leaving bell and motor cues alone.
export function aperture(w) {
  if (outdoors(w)) return 1
  if (w.onBridge) return 0.6
  if (w.x >= 64 && w.x < 94) return 0.12 + 0.72 * ramp(5.5, 12, Math.abs(w.y))
  return 0.16
}
export function airportLevels(ship, sun) {
  const mast = nearestMast(ship)
  const proximity =
    (1 - ramp(320, 1250, rangeToPort(ship, mast))) *
    (1 - ramp(50, 460, ship.altitude - mast.altitude))
  const daylight = ramp(-5, 5, sun)
  return { proximity, daylight, birds: daylight * proximity }
}
export function valleyAudio(ambience, walk, camera) {
  const offset = new Vector3(),
    view = new Vector3(),
    inverse = new Quaternion()
  let yard,
    airfield,
    rail,
    near,
    whistle,
    loading,
    requestedAirfield,
    last,
    lastTime = -1
  function load(ctx) {
    // Optional scenery only. A missing clip can never silence the helm.
    loading = true
    Promise.allSettled([
      decode(ctx, '/audio/rail.mp3').then((wav) => (rail = wav)),
      decode(ctx, '/audio/yard.mp3').then((wav) => (yard = loopBuffer(ctx, wav, 1.35))),
    ])
  }
  function loadAirfield(ctx) {
    // Decode the longer recording only on the first visit to an airport.
    requestedAirfield = true
    decode(ctx, '/audio/airfield.mp3')
      .then((buffer) => {
        airfield = airfieldAudio((cue) => play(ctx, buffer, false, cue), stop)
      })
      .catch((error) => console.warn('Airfield sound unavailable', error))
  }
  function play(ctx, buffer, repeat, cue) {
    const source = ctx.createBufferSource(),
      gain = ctx.createGain(),
      filter = ctx.createBiquadFilter()
    source.buffer = buffer
    source.loop = repeat
    filter.type = 'lowpass'
    filter.Q.value = -3
    gain.gain.value = 0
    source.connect(filter).connect(gain)
    const pan = repeat ? null : ctx.createStereoPanner()
    const out = pan ? gain.connect(pan) : gain
    out.connect(ambience.master)
    const voice = { source, gain: gain.gain, cutoff: filter.frequency, pan: pan?.pan }
    source.onended = () => {
      voice.ended = true
      out.disconnect()
      if (whistle?.source === source) whistle = null
    }
    if (cue) source.start(0, cue.start, cue.length)
    else source.start()
    return voice
  }
  function stop(voice) {
    if (!voice || voice.ended) return
    const time = ambience.context.currentTime
    voice.gain.setTargetAtTime(0, time, 0.03)
    voice.source.stop(time + 0.23)
  }
  function reset() {
    airfield?.reset()
    stop(near)
    stop(whistle)
    near = whistle = last = null
    lastTime = -1
  }
  function update(run, sky, { airport, locomotive }) {
    const ctx = ambience.context
    if (run.paused) return
    if (ambience.muted) {
      // Mute suspends the audio clock while the train keeps moving.
      // Let the pass go by without replaying it on the next unmute.
      if (near || whistle) reset()
      else airfield?.reset()
      if (locomotive && Math.abs(run.ship.s - locomotive.s) < 2400) last = locomotive.s
      return
    }
    if (!ambience.audible || !ambience.frame || ctx?.state !== 'running') return
    if (!loading) load(ctx)
    const now = ctx.currentTime
    if (now - lastTime < 0.045) return
    lastTime = now
    const a = run.ship
    const open = aperture(walk)
    const levels = airportLevels(a, sky.sun.geometric)
    const site = levels.proximity && !run.sortie ? airport : undefined
    const outside = outdoors(walk)
    if (site && outside && !requestedAirfield) loadAirfield(ctx)
    airfield?.update(site, outside ? camera : null, now, levels)
    if (yard && levels.birds > 0) {
      near ??= play(ctx, yard, true)
      near.cutoff.setTargetAtTime(850 + 6500 * open, now, 0.22)
      near.gain.setTargetAtTime(0.57 * open * levels.birds, now, 0.21)
    } else if (near) {
      stop(near)
      near = null
    }
    // A single call per overflight. A hidden engine is passing through
    // a tunnel. Let the previous echo decay out in the valley.
    if (last && Math.abs(a.s - last) > 9000) last = null
    if (!rail || !locomotive) return
    const { train, s, index } = locomotive
    train.getWorldPosition(offset)
    const distance = offset.distanceTo(camera.position)
    if (distance > 3600) return
    if (!whistle && last !== s && distance < 2550) {
      last = s
      whistle = play(ctx, rail, false)
    }
    if (!whistle) return
    view.copy(offset).sub(camera.position).applyQuaternion(inverse.copy(camera.quaternion).invert())
    const range = Math.max(1, distance)
    const closing = (-offset.x * a.airspeed) / range
    // Use real airspeed rather than the rate of scenery playback for
    // Doppler. The whistle and its echoes take their normal time.
    const pitch = [0.98, 1.055, 0.895, 1.01][index]
    const rate = (pitch * 343) / (343 - clamp(closing, -36, 36))
    whistle.source.playbackRate.setTargetAtTime(rate, now, 0.12)
    whistle.pan.setTargetAtTime(clamp(view.x / range, -0.87, 0.87), now, 0.08)
    whistle.cutoff.setTargetAtTime(980 + open * 3300, now, 0.2)
    whistle.gain.setTargetAtTime((0.34 * open) / (1 + (range / 2300) ** 2), now, 0.11)
  }
  return { update, reset }
}
