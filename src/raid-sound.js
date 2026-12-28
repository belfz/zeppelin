import { Vector3, MathUtils } from 'three'

// Self-contained Web Audio effects, driven by the same world positions as
// the meshes. No autoplay, extra context or network dependency in the viewer.
function samples(ctx) {
  function buffer(seconds, sample) {
    const b = ctx.createBuffer(1, Math.round(seconds * 24000), 24000)
    const data = b.getChannelData(0)
    let low = 0,
      mid = 0
    for (let i = 0; i < data.length; i++) {
      const n = Math.random() * 2 - 1
      low += (n - low) * 0.042
      mid += (n - mid) * 0.38
      data[i] = sample(i / 24000, n, mid, low)
    }
    return b
  }
  const sin = Math.sin,
    tau = 2 * Math.PI
  return {
    // Uneven six-cylinder exhaust and a short, higher propeller beat.
    engine: buffer(2, (t, n, m, l) => {
      const a = 31 * tau * t + 0.11 * sin(t * tau * 2)
      const beat = 0.64 + 0.36 * sin(a * 2)
      return (
        0.27 * sin(a) +
        0.21 * sin(a * 3 + 0.4 * sin(a)) +
        0.13 * sin(a * 6) +
        beat * (0.48 * l + 0.12 * m + 0.07 * sin(a * 12))
      )
    }),
    gun: buffer(
      0.24,
      (t, n, m, l) =>
        0.36 * n * Math.exp(-108 * t) +
        (0.63 * m + 1.4 * l + 0.49 * sin(tau * t * (144 - 360 * t))) * Math.exp(-23 * t) +
        0.18 * n * Math.exp(-Math.abs(t - 0.053) * 210),
    ),
    siren: buffer(5, (t) => {
      // Two mismatched motor rotors beat against each other. Two sweeps
      // per buffer, with a slow mechanical tremor and a seamless loop.
      const sweep = tau * t * 0.4
      const drift = sin(tau * t * 1.8)
      const phase = tau * 448 * t - 365 * sin(sweep) + 1.3 * drift
      const second = tau * 461 * t - 374 * sin(sweep - 0.11) - drift
      const swell = 0.69 - 0.31 * Math.cos(sweep)
      const rasp = 1 + 0.11 * sin(tau * t * 14)
      return (
        swell *
        rasp *
        (0.26 * sin(phase) +
          0.17 * sin(second) +
          0.12 * sin(2 * phase) +
          0.066 * sin(3 * second) +
          0.04 * sin(5 * phase))
      )
    }),
    alarm: buffer(1.7, (t) => {
      const u = t % 0.85
      return (
        (0.3 * sin(tau * (365 * u + 195 * u * u)) + 0.12 * sin(tau * 2 * (365 * u + 195 * u * u))) *
        Math.min(1, u * 19, (0.85 - u) * 6)
      )
    }),
    thud: buffer(
      0.67,
      (t, n, m, l) =>
        (0.6 * sin(tau * t * (83 - 64 * t)) + 1.64 * l) * Math.exp(-9 * t) +
        0.47 * m * Math.exp(-55 * t) +
        0.28 * m * Math.exp(-40 * Math.abs(t - 0.12)),
    ),
    pass: buffer(
      0.32,
      (t, n, m) =>
        sin(t * 3100 - t * t * 2600) * 0.24 * Math.exp(-Math.abs(t - 0.12) * 33) + m * 0.18 * sin(t * 9),
    ),
    fire: buffer(3, (t, n, m, l) => 1.4 * l + 0.26 * m + (n > 0.986 ? n * 0.48 : 0)),
    boom: buffer(
      2,
      (t, n, m, l) =>
        0.61 * m * Math.exp(-5 * t) + (2.4 * l + 0.32 * sin(t * 290 - t * t * 68)) * Math.exp(-2.2 * t),
    ),
  }
}

export function spatial(source, camera, velocity) {
  const delta = new Vector3().subVectors(source, camera.position)
  const distance = delta.length()
  delta.normalize()
  const speed = delta.dot(velocity)
  const pan = delta.dot(new Vector3(1, 0, 0).applyQuaternion(camera.quaternion))
  return { distance, pan, doppler: MathUtils.clamp(343 / (343 + speed), 0.66, 1.52) }
}

export function raidSound(ambience) {
  let buffers, voice, bus, compressor, loops, previous, active, lastPass
  const listener = new Vector3(),
    relative = new Vector3()
  function stop() {
    active = null
    if (!bus) return
    for (const node of loops) node.source.stop()
    bus.disconnect()
    compressor.disconnect()
    loops = []
    bus = null
  }
  function play(buffer, gain, pan = 0, rate = 1, frequency = 14000, loop = false) {
    const c = ambience.context
    const source = c.createBufferSource(),
      level = c.createGain()
    const filter = c.createBiquadFilter(),
      side = c.createStereoPanner()
    source.buffer = buffer
    source.loop = loop
    source.playbackRate.value = rate
    level.gain.value = gain
    side.pan.value = pan
    filter.frequency.value = frequency
    source.connect(filter).connect(side).connect(level).connect(bus)
    source.start()
    if (loop) loops.push({ source, level, side, filter })
  }
  function update(r, camera, flight, walk, dt) {
    const c = ambience.context
    if (!c || !ambience.audible || !dt) {
      if (bus) bus.gain.setTargetAtTime(0, c.currentTime, 0.015)
      return
    }
    const now = c.currentTime
    if (active !== r) {
      stop()
      active = r
      buffers ??= samples(c)
      bus = c.createGain()
      loops = []
      compressor = c.createDynamicsCompressor()
      compressor.threshold.value = -16
      compressor.ratio.value = 5
      compressor.attack.value = 0.002
      bus.connect(compressor).connect(ambience.master)
      for (const p of r.planes) play(buffers.engine, 0, 0, 1, 1200, true)
      play(buffers.siren, 0, 0, 1, 2900, true)
      if (r.elapsed < 5) play(buffers.alarm, 0.35, r.side * 0.3)
      voice ??= fetch('/audio/lookout.mp3')
        .then((res) => res.arrayBuffer())
        .then((b) => c.decodeAudioData(b))
        .catch(() => null)
      const current = bus
      voice.then((b) => {
        if (b && bus === current && r.elapsed < 5) play(b, 0.87)
      })
      previous = camera.position.clone()
      lastPass = now
    }
    // Ignition may have occurred while muted. Restore the sustained roar
    // without replaying the initial impact on unmute.
    if (r.state === 'burning' && loops.length === r.planes.length + 1)
      play(buffers.fire, 0.7, 0, 1, 3100, true)
    bus.gain.setTargetAtTime(1, now, 0.03)
    const windowRow = walk.active && (Math.abs(walk.y) > 9 || walk.x >= 162)
    const outside = flight.active ? MathUtils.smoothstep(flight.lift, 0.05, 0.6) : walk.active ? 0 : 1
    const open = windowRow ? 0.55 : outside
    const alarm = loops[r.planes.length]
    const range = 1 / (1 + camera.position.length() / 220)
    const intensity = r.state === 'attack' ? (walk.active ? 0.48 : 0.31 * range) * (1 + r.warning * 0.25) : 0
    alarm.level.gain.setTargetAtTime(intensity, now, 0.13)
    alarm.source.playbackRate.setTargetAtTime(1 + r.warning * 0.07, now, 0.4)
    listener
      .subVectors(camera.position, previous)
      .multiplyScalar(1 / dt)
      .clampLength(0, 115)
    previous.copy(camera.position)
    const mix = r.planes.map((p) => {
      const m = spatial(p.position, camera, relative.subVectors(p.velocity, listener))
      const node = loops[p.id]
      const power = 1 / (1 + (m.distance / 48) ** 1.55)
      const level = p.hp && r.state === 'attack' ? (0.19 + 0.31 * open) * power : 0
      node.level.gain.setTargetAtTime(level, now, 0.045)
      node.filter.frequency.setTargetAtTime(480 + 4000 * open + power * 1300, now, 0.055)
      node.side.pan.setTargetAtTime(m.pan, now, 0.034)
      node.source.playbackRate.setTargetAtTime((1.11 + 0.045 * p.id) * m.doppler, now, 0.06)
      return m
    })
    for (const e of r.events) {
      const m = mix[e.id]
      const pitch = 0.87 + Math.random() * 0.25
      if (e.type === 'gun') play(buffers.gun, 0.52, r.round % 2 ? -0.4 : 0.4, pitch)
      if (e.type === 'friendly') play(buffers.thud, 0.48, spatial(e.at, camera, listener).pan, 0.78 * pitch)
      if (e.type === 'hit') play(buffers.thud, 0.23, 0, 2.1 * pitch)
      if (e.type === 'kill') play(buffers.boom, 0.55, m.pan, pitch)
      if (e.type === 'warning') play(buffers.alarm, 0.67, 0, 1 + r.warning * 0.25)
      if (e.type === 'fire') {
        play(buffers.boom, 0.95, 0, 0.75)
      }
      if (e.type !== 'raid' && e.type !== 'strafe') continue
      const volume = 1 / (1 + (m.distance / 104) ** 1.55)
      play(buffers.gun, 0.36 * volume, m.pan, pitch * 0.81, 490 + open * 6000)
      if (e.type === 'strafe') {
        if (now - lastPass > 0.43) {
          play(buffers.pass, 0.57, -m.pan, pitch)
          lastPass = now
        }
      } else {
        const impact = spatial(e.at, camera, listener)
        const close = 1 / (1 + impact.distance / 40)
        play(buffers.thud, close * (1 - 0.64 * open), impact.pan, pitch, 1350)
        if (ambience.frame && Math.random() < 0.1)
          play(ambience.frame, 0.44 * close, impact.pan, pitch * 1.35)
      }
    }
  }
  return { update, stop }
}
