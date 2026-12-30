// Mechanical transients on the cabin's existing master bus. The bell uses
// short inharmonic modes of a struck casting. The chain uses the onboard
// contactor recording and a damped bass resonance. All delays are real time.
export function signals(ambience) {
  let paper
  function sound(name, level = 1) {
    const { context: ctx, master } = ambience
    if (!ctx || !ambience.audible || ctx.state !== 'running') return
    const now = ctx.currentTime
    function ring(freq, gain, decay, delay = 0, attack = 0.003, bend = 0) {
      const o = ctx.createOscillator(),
        v = ctx.createGain(),
        t = now + delay
      o.frequency.setValueAtTime(freq, t)
      o.frequency.exponentialRampToValueAtTime(freq + bend, t + decay)
      v.gain.setValueAtTime(0, t)
      v.gain.linearRampToValueAtTime(gain * level, t + attack)
      v.gain.exponentialRampToValueAtTime(0.00001, t + decay)
      o.connect(v).connect(master)
      o.start(t)
      o.stop(t + decay + 0.01)
    }
    function knock(pitch, gain, delay) {
      if (!ambience.relayOn) return
      const o = ctx.createBufferSource(),
        v = ctx.createGain()
      o.buffer = ambience.relayOn
      o.playbackRate.value = pitch
      v.gain.value = gain * level
      o.connect(v).connect(master)
      o.start(now + delay)
    }
    if (name === 'paper') {
      // The leading edge lifts, two creases unfold and the sheet lands
      // on the shelf. Reuse the short rustle on later visits to the chart.
      if (!paper) {
        paper = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.41), ctx.sampleRate)
        const samples = paper.getChannelData(0)
        let previous = 0
        const bump = (x) => Math.exp(-x * x)
        for (let i = 0; i < samples.length; i++) {
          const x = i / ctx.sampleRate
          const drag = 0.38 * bump((x - 0.069) / 0.036) + 0.58 * bump((x - 0.2) / 0.08)
          const fold = bump((x - 0.102) / 0.004) + 0.66 * bump((x - 0.263) / 0.007)
          const grain = Math.random() - 0.5
          samples[i] = (grain - 0.72 * previous) * (drag + fold) * (0.8 + 0.2 * Math.sin(x * 118))
          previous = grain
        }
      }
      const source = ctx.createBufferSource(),
        edge = ctx.createBiquadFilter(),
        v = ctx.createGain()
      source.buffer = paper
      edge.type = 'lowpass'
      edge.frequency.setValueAtTime(6600, now)
      edge.frequency.exponentialRampToValueAtTime(1630, now + 0.38)
      v.gain.value = 0.21 * level
      source.connect(edge).connect(v).connect(master)
      source.start(now)
      ring(129, 0.049, 0.12, 0.292, 0.008, -38)
    } else if (name === 'stamp') {
      // A spring-loaded die on the receipt. Match the recoil of .stamp.
      knock(1.41, 0.14, 0.12)
      knock(0.65, 0.39, 0.245)
      ring(103, 0.122, 0.31, 0.248, 0.01, -57)
      ring(262, 0.041, 0.19, 0.245, 0.004, -125)
      knock(1.86, 0.125, 0.36)
    } else if (name === 'terrain') {
      // Alternating pitches of the low clearance horn, distinct from
      // the high gyropilot bell and the two notes at the outer beacon.
      for (const [dt, f] of [
        [0, 392],
        [0.245, 277],
      ]) {
        ring(f, 0.103, 0.75, dt, 0.033, -5)
        ring(f * 1.013, 0.051, 0.63, dt, 0.029, -4)
        ring(f * 2, 0.031, 0.51, dt, 0.017, -11)
        ring(f * 3, 0.024, 0.33, dt, 0.015, -14)
      }
    } else if (name === 'fault') {
      // The service bell has a fast interrupter and a much smaller cup
      // than the low-pitched bells at the radio beacons.
      for (const dt of [0, 0.119, 0.243, 0.364, 0.49, 0.617]) {
        knock(1.84, 0.086, dt)
        ring(1149, 0.043, 0.66, dt)
        ring(1171, 0.018, 0.52, dt)
        ring(2239, 0.015, 0.33, dt)
        ring(3242, 0.012, 0.22, dt)
      }
    } else if (name === 'missed-drop') {
      knock(0.77, 0.21, 0)
      ring(233, 0.128, 0.39, 0, 0.026, -66)
      ring(117, 0.095, 0.46, 0.025, 0.014, -24)
    } else if (name === 'snap') {
      knock(0.9, 0.38, 0)
      knock(1.36, 0.18, 0.066)
      ring(138, 0.08, 0.23, 0.004, 0.005, -60)
    } else if (name === 'cartridge' || name === 'seat') {
      const up = name === 'seat'
      knock(up ? 1.26 : 1.55, 0.17, 0)
      ring(up ? 1640 : 1260, 0.021, 0.34, 0.017)
      ring(up ? 985 : 664, 0.029, 0.42, 0.04)
      knock(2.4, 0.13, 0.09)
    } else if (name === 'lock') {
      knock(0.48, 0.43, 0)
      knock(0.77, 0.39, 0.24)
      ring(73, 0.24, 0.86, 0.04, 0.027, -33)
      ring(188, 0.061, 0.55, 0.23, 0.004, -19)
    } else if (name === 'ratchet') {
      knock(1.43, 0.092, 0)
      ring(118, 0.046, 0.2, 0.01, 0.004, -37)
    } else if (name === 'horn') {
      for (const f of [103, 107.2, 156.3, 207.8, 311, 416.1]) {
        ring(f, (0.063 * 130) / f, 3.65, 0, 0.49, -f * 0.034)
      }
    } else {
      const bell = name === 'bell'
      for (const delay of bell ? [0, 0.38] : [0]) {
        knock(1.89, 0.072, delay)
        const fundamental = bell ? 645 : 858
        for (const [ratio, strength, length] of [
          [1, 0.063, 2.1],
          [1.007, 0.038, 1.8],
          [2.46, 0.027, 1.83],
          [3.73, 0.019, 0.78],
          [5.3, 0.011, 0.26],
        ])
          ring(fundamental * ratio, strength, length, delay)
      }
    }
  }
  let stage,
    previousTrip,
    nextCaution = 0,
    lastLink = -1
  function update(trip) {
    const phase = trip.phase
    if (trip !== previousTrip) {
      previousTrip = trip
      nextCaution = 0
    }
    if (!trip.warning) nextCaution = 0
    else if (!trip.paused && ambience.audible && trip.realSeconds >= nextCaution) {
      sound('terrain')
      nextCaution = trip.realSeconds + (trip.warning.seconds < 4 ? 1.15 : 3.2)
    }
    let next = phase
    if (phase === 'cruise') {
      const nav = trip.fix,
        d = nav.range
      next = d < 550 ? 'brake' : d < 2200 ? 'field' : d < 35000 ? 'arrival' : 'cruise'
      if (nav.regional && nav.next && nav.legRange < 15000) next = 'turn'
      if (!trip.dropTarget && trip.to === 'falkenau' && d < 17200 && d > 2200)
        next = d > 6800 ? 'ridge' : 'basin'
    }
    if (next !== stage) {
      stage = next
      if (next === 'casting' || next === 'circuit') sound('horn')
      if (next === 'hauling' || next === 'secured') sound('lock')
      if (next === 'arrival' || next === 'field' || next === 'brake')
        sound('bell', next === 'arrival' ? 1 : 0.71)
      if (['cruise', 'turn', 'ridge', 'basin'].includes(next)) sound('ding', 0.67)
    }
    if (phase === 'hauling' && trip.phaseTime > 1.3 && !trip.paused) {
      const link = Math.floor(trip.approach.range * 1.35)
      if (link !== lastLink) sound('ratchet')
      lastLink = link
    }
  }
  return { sound, update }
}

// A geared electric hoist. Modulate a continuous motor and its narrow
// gearbox resonance with actual rope or bridge speed, including reversals.
// Release every source at rest so an idle station makes no sound.
export function winchDrive(ambience) {
  let voice
  function motor(ctx) {
    const bus = ctx.createGain(),
      pan = ctx.createStereoPanner()
    bus.gain.value = 0
    bus.connect(pan).connect(ambience.master)
    const sources = []
    for (const [pitch, gain, type] of [
      [1, 0.044, 'triangle'],
      [2.032, 0.018, 'sine'],
      [6.15, 0.004, 'sine'],
      [8.3, 0.0025, 'sine'],
    ]) {
      const o = ctx.createOscillator(),
        v = ctx.createGain()
      o.type = type
      v.gain.value = gain
      o.frequency.value = 55 * pitch
      o.connect(v).connect(bus)
      o.start()
      sources.push({ o, pitch })
    }
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) {
      const teeth = 0.42 + 0.17 * Math.sin((2 * Math.PI * 17 * i) / samples.length)
      samples[i] = 0.153 * teeth * (Math.random() - 0.5)
    }
    const brush = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter()
    brush.buffer = buffer
    brush.loop = true
    filter.type = 'bandpass'
    filter.frequency.value = 1220
    filter.Q.value = 1.6
    brush.connect(filter).connect(bus)
    brush.start()
    function volume(v, time) {
      bus.gain.setTargetAtTime(v, time, 0.064)
    }
    function update(p, t) {
      const onDeck = !p.label
      const speed = p.travel
      const rpm = (onDeck ? 42 : 52) + speed * (onDeck ? 21 : 40)
      for (const { o, pitch } of sources) o.frequency.setTargetAtTime(pitch * rpm, t, 0.087)
      brush.playbackRate.setTargetAtTime(rpm / 70, t, 0.086)
      volume((onDeck ? 0.64 : 0.93) * (0.1 + speed), t)
      pan.pan.setTargetAtTime(
        Math.max(-0.55, Math.min(0.55, (p.x - 125) * 0.079 - p.y * 0.044)),
        t,
        0.15,
      )
    }
    function stop(t) {
      volume(0, t)
      brush.stop(t + 0.36)
      for (const { o } of sources) o.stop(t + 0.36)
      brush.onended = () => pan.disconnect()
    }
    return { update, stop }
  }
  return (p) => {
    const ctx = ambience.context
    if (!p || !ambience.audible || ctx?.state !== 'running') {
      voice?.stop(ctx.currentTime)
      voice = null
    } else {
      voice ??= motor(ctx)
      voice.update(p, ctx.currentTime)
    }
  }
}
