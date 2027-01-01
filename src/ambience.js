import { topSpeed } from './sortie.js'
import { engineNote } from './engine-note.js'
import { footsteps } from './footsteps.js'
import { bakeRadial, radialBuffers, radialEngine } from './radial.js'

// The listener and the four propeller hubs use ship-local metres, independent of flight.
export function cabinMix({ x, y, yaw, onBridge }, hubs) {
  let weight = 0
  let lateral = 0
  let nearest = Infinity
  for (const hub of hubs) {
    const dx = hub.x - x
    const dy = hub.y - y
    const distance = Math.max(1, Math.hypot(dx, dy))
    const power = 1 / (100 + distance * distance)
    weight += power
    lateral += (power * (dx * Math.cos(yaw) - dy * Math.sin(yaw))) / distance
    nearest = Math.min(nearest, distance)
  }
  const near = 1 / (1 + (nearest / 29) ** 2)
  const passenger = x >= 64 && x < 94
  const cabins = passenger && Math.abs(y) < 5.76
  const window = passenger ? Math.max(0, Math.min(1, (Math.abs(y) - 6) / 6)) : 0
  return {
    engine: (0.36 + 0.55 * near) * (cabins ? 0.56 : 1),
    pan: weight ? (0.46 * lateral) / weight : 0,
    cutoff: cabins ? 320 : onBridge ? 700 : passenger ? 950 : 1400 + 1700 * near,
    wind: onBridge ? 0.08 : passenger ? 0.09 + 0.42 * window : 0.19,
    frame: cabins ? 0.17 : onBridge || passenger ? 0.29 : 0.49,
  }
}

// Crossfade after decoding so codec padding cannot create a gap at the loop point.
// The last sample then leads directly into the next sample of the original recording.
export function loopBuffer(context, audio, overlap) {
  const edge = Math.round(audio.sampleRate * 0.12)
  const fade = Math.round(audio.sampleRate * overlap)
  const length = audio.length - 2 * edge - fade
  const loop = context.createBuffer(audio.numberOfChannels, length, audio.sampleRate)
  for (let channel = 0; channel < audio.numberOfChannels; channel++) {
    const input = audio.getChannelData(channel)
    const out = loop.getChannelData(channel)
    out.set(input.subarray(edge + fade, edge + fade + length))
    for (let i = 0; i < fade; i++) {
      const t = ((i / (fade - 1)) * Math.PI) / 2
      const j = length - fade + i
      out[j] = out[j] * Math.cos(t) + input[edge + i] * Math.sin(t)
    }
  }
  return loop
}

export async function decode(context, url) {
  const response = await fetch(url)
  if (!response.ok) throw Error('Could not load an ambience track')
  return context.decodeAudioData(await response.arrayBuffer())
}

function bed(context, buffer, overlap, destination) {
  const gain = context.createGain()
  gain.gain.value = 0
  const source = context.createBufferSource()
  source.buffer = loopBuffer(context, buffer, overlap)
  source.loop = true
  source.connect(gain).connect(destination)
  source.start()
  return { gain: gain.gain, rate: source.playbackRate }
}

export class Ambience {
  interior = false
  muted = false
  volume = 0.7
  failed = false
  previousCue = -1
  nextUpdate = 0

  constructor(hubs, notify) {
    this.hubs = hubs
    this.notify = notify
    try {
      this.muted = localStorage.getItem('aurelia.muted') === 'true'
      const saved = Number(localStorage.getItem('aurelia.volume'))
      if (saved > 0 && saved <= 1) this.volume = saved
    } catch {
      // Storage can be disabled for a local HTML file.
    }
    document.addEventListener('visibilitychange', () => this.sync())
  }

  get audible() {
    return (this.interior || this.combat || this.passage) && !this.muted && !this.silenced && !document.hidden && !this.failed
  }

  setVolume(value) {
    this.muted = value === 0
    if (!this.muted) this.volume = value
    try {
      localStorage.setItem('aurelia.muted', String(this.muted))
      localStorage.setItem('aurelia.volume', String(this.volume))
    } catch {
      // Keep session preferences when storage is unavailable.
    }
    this.notify()
    this.sync()
  }

  toggle() {
    this.setVolume(this.muted ? this.volume : 0)
  }

  async load(context) {
    // A missing optional effect must never silence the engines.
    decode(context, '/audio/footsteps.mp3')
      .then((buffer) => { this.steps = footsteps(context, buffer, this.master) })
      .catch((error) => console.warn('Footsteps unavailable', error))
    const [engine, wind, frame, relayOn, relayOff] = await Promise.all([
      decode(context, '/audio/engine.mp3'),
      decode(context, '/audio/wind.mp3'),
      decode(context, '/audio/frame.mp3'),
      decode(context, '/audio/relay-on.mp3'),
      decode(context, '/audio/relay-off.mp3'),
    ])
    this.filter = context.createBiquadFilter()
    this.filter.type = 'lowpass'
    this.filter.Q.value = -3
    this.direction = context.createStereoPanner()
    this.filter.connect(this.direction).connect(this.master)
    this.motor = engineNote(context, bed(context, engine, 1.6, this.filter), this.filter)
    this.wind = bed(context, wind, 1.1, this.master).gain
    this.frame = frame
    this.relayOn = relayOn
    this.relayOff = relayOff
    this.nextCue = context.currentTime + 3.5
  }

  footfall(walk, speed, kind) {
    if (this.audible && walk.active) this.steps?.(walk, speed, kind)
  }

  async sync() {
    clearTimeout(this.pause)
    if (!this.audible) {
      if (!this.context) return
      const ctx = this.context
      this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.045)
      // Background tabs throttle timers, so suspend immediately when hidden.
      if (document.hidden) await ctx.suspend()
      else this.pause = setTimeout(() => ctx.suspend(), 350)
      return
    }
    try {
      // Create and resume within the click or key event that enters the interior.
      if (!this.context) {
        this.context = new AudioContext()
        this.master = this.context.createGain()
        this.master.gain.value = 0
        this.master.connect(this.context.destination)
        this.ready = this.load(this.context)
      }
      await Promise.all([this.context.resume(), this.ready])
      if (this.audible) {
        this.nextUpdate = 0
        this.master.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.12)
      }
    } catch (error) {
      this.failed = true
      this.notify()
      console.warn('Interior sound unavailable', error)
    }
  }

  // The Lark and the campaign raiders share one pair of loops. A raid
  // can finish a bake left midway through an abandoned launch.
  getRadial(immediate = true) {
    if (!this.radial) {
      this.bake ??= bakeRadial(this.context)
      this.radial = immediate ? radialBuffers(this.context, this.bake) : this.bake.next().value
      if (this.radial) this.bake = null
    }
    return this.radial
  }

  // Split the radial engine pulses from the underlying ship rumble. Reuse
  // the existing master bus so mute, volume and tab suspension still apply.
  fly(flight, impact = false) {
    if (!this.frame) return
    const ctx = this.context
    const now = ctx.currentTime
    if (!flight) {
      this.drive?.stop()
      this.drive = null
      this.winchAt = null
      this.nextUpdate = 0
      return
    }
    if (!this.audible) return
    if (!this.drive) {
      // The first 5.6 s are silent. Leave the wind, ship and release cues
      // running while we make one small block of engine sound per frame.
      const winching = flight.phase === 'launch' && !flight.rpm
      if (winching) this.winchAt ??= now
      const buffers = this.getRadial(!winching)
      if (buffers) this.drive = radialEngine(ctx, buffers, this.master, this.winchAt)
    }
    this.drive?.update(flight, now)
    const moving = flight.paused || flight.phase === 'crash' ? 0 : 1
    this.wind.setTargetAtTime(moving * (0.12 + 0.88 * (flight.speed / topSpeed) ** 2), now, 0.18)
    const power = flight.campaign?.ship.rpm ?? 1
    this.motor(this.tune, power, moving * 0.42 / (1 + flight.distance / 58), now, !!flight.campaign)
    this.direction.pan.setTargetAtTime(0, now, .15)
    this.filter.frequency.setTargetAtTime(2600, now, .3)
    if (impact) {
      const hit = ctx.createBufferSource()
      hit.buffer = this.relayOn
      hit.playbackRate.value = flight.phase === 'crash' ? .31 : .67
      const gain = ctx.createGain()
      gain.gain.value = .6
      hit.connect(gain).connect(this.master)
      hit.start()
    }
  }

  update(listener, ship, exterior, moored = false) {
    if (!this.audible || !this.frame) return
    const now = this.context.currentTime
    if (now < this.nextUpdate) return
    this.nextUpdate = now + 0.05
    const mix = exterior
      ? { engine: .82 / (1 + exterior.length() / 190), cutoff: 1820, pan: 0, wind: 0, frame: 0 }
      : cabinMix(listener, this.hubs)
    const load = moored ? 0 : (ship?.rpm ?? 1)
    this.motor(this.tune, load, mix.engine, now, !!ship)
    this.filter.frequency.setTargetAtTime(mix.cutoff, now, 0.32)
    this.direction.pan.setTargetAtTime(mix.pan, now, 0.09)
    // Fade the cabin airflow out promptly when stepping outside or docking.
    const wind = moored ? 0 : mix.wind * (ship ? 0.1 + 0.9 * Math.abs(ship.airspeed) / 30 : 1)
    this.wind.setTargetAtTime(wind, now, wind ? 0.38 : 0.06)
    if (!exterior && now >= this.nextCue) {
      this.creak(mix.frame)
      this.nextCue = now + 9 + Math.random() * 14
    }
  }

  // A short strap rub and the two padded barrels settling. Reuse this
  // mono cue at a lower pitch when the glasses drop against the coat.
  fieldGlasses(raised) {
    if (!this.audible || !this.context) return
    const ctx = this.context
    if (!this.strap) {
      this.strap = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.29), ctx.sampleRate)
      const pcm = this.strap.getChannelData(0)
      let low = 0, high = 0
      for (let i = 0; i < pcm.length; i++) {
        const t = i / ctx.sampleRate
        const noise = Math.random() - 0.5
        high += (noise - high) * (8800 / ctx.sampleRate)
        low += (high - low) * (2100 / ctx.sampleRate)
        const rustle = Math.sin(Math.PI * Math.min(1, t / 0.225)) ** 2
        let v = (high - low) * rustle * (0.13 + 0.06 * Math.sin(t * 63))
        for (const hit of [0.18, 0.207]) {
          const s = t - hit
          if (s >= 0) v += (0.057 * Math.sin(1190 * s) + low * 0.36) * Math.exp(-s * 78)
        }
        pcm[i] = v
      }
    }
    const source = ctx.createBufferSource()
    source.buffer = this.strap
    source.playbackRate.value = raised ? 1 : 0.82
    source.connect(this.master)
    source.start()
  }

  // Two short impacts, the spring releasing and the porcelain toggle seating.
  click(position, listener, on, master = false) {
    if (!this.audible || !this.context) return
    const ctx = this.context
    if (!this.snap) {
      this.snap = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.092), ctx.sampleRate)
      const samples = this.snap.getChannelData(0)
      for (let i = 0; i < samples.length; i++) {
        const t = i / ctx.sampleRate
        const hit = t < 0.026 ? t : t - 0.026
        samples[i] =
          (t < 0.026 ? 0.26 : 0.55) *
          Math.exp(-hit * 130) *
          (Math.random() - 0.5 + 0.55 * Math.sin(hit * 8700) + 0.3 * Math.sin(hit * 3300))
      }
    }
    // The heavier isolator snaps through its spring, closes a contactor
    // behind the panel and rings briefly against the cast housing.
    if (master && !this.contactor) {
      this.contactor = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.19), ctx.sampleRate)
      const samples = this.contactor.getChannelData(0)
      samples.set(this.snap.getChannelData(0))
      for (let i = 0; i < samples.length; i++) {
        const t = i / ctx.sampleRate - 0.049
        if (t < 0) continue
        samples[i] +=
          0.54 * Math.exp(-t * 42) * Math.sin(t * 1220) +
          0.16 * Math.exp(-t * 27) * Math.sin(t * 4480) +
          0.51 * Math.exp(-t * 220) * (Math.random() - 0.5)
      }
    }
    const dx = position.x + 125 - listener.x
    const dy = -position.z - listener.y
    const distance = Math.max(0.45, Math.hypot(dx, dy))
    const source = ctx.createBufferSource()
    source.buffer = master ? this.contactor : this.snap
    source.playbackRate.value = on ? 1.06 : 0.93
    const side = ctx.createStereoPanner()
    side.pan.value = (dx * Math.cos(listener.yaw) - dy * Math.sin(listener.yaw)) / distance
    const gain = ctx.createGain()
    gain.gain.value = 0.63 / (1 + distance * distance * 0.35)
    source.connect(gain).connect(side).connect(this.master)
    source.start()
  }

  relay(station, listener, on) {
    if (!this.audible || !this.relayOn || listener.onBridge || listener.x < 94) return
    const ctx = this.context
    const dx = station - listener.x
    const distance = Math.hypot(dx, listener.y, 4)
    const source = ctx.createBufferSource()
    source.buffer = on ? this.relayOn : this.relayOff
    // Each contactor has a slightly different pitch, stable on repeat visits.
    source.playbackRate.value = 0.95 + 0.045 * Math.sin(station * 1.7)
    const filter = ctx.createBiquadFilter()
    filter.frequency.value = 12500 / (1 + distance / 19)
    const side = ctx.createStereoPanner()
    side.pan.value = (dx * Math.cos(listener.yaw) + listener.y * Math.sin(listener.yaw)) / distance
    const gain = ctx.createGain()
    gain.gain.value = 0.65 / (1 + distance / 25)
    source.connect(filter).connect(side).connect(gain).connect(this.master)
    source.start()
  }

  creak(level) {
    // Four isolated four-second takes. Avoid consecutive repeats and vary the bearing.
    const cue = (this.previousCue + 1 + Math.floor(Math.random() * (this.previousCue < 0 ? 4 : 3))) % 4
    this.previousCue = cue
    const source = this.context.createBufferSource()
    source.buffer = this.frame
    source.playbackRate.value = 0.88 + 0.2 * Math.random()
    const gain = this.context.createGain()
    gain.gain.value = level * (0.8 + 0.2 * Math.random())
    const side = this.context.createStereoPanner()
    side.pan.value = (Math.random() - 0.5) * 1.35
    source.connect(gain).connect(side).connect(this.master)
    source.start(0, cue * 4, 3.98)
  }
}
