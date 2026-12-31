import { Vector3, MathUtils } from 'three'
import { radialBuffers } from './radial.js'
import { decode, loopBuffer } from './ambience.js'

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
  let siren, alarm, roar, rifle
  const listener = new Vector3(),
    relative = new Vector3()
  function stop() {
    active = null
    if (!bus) return
    for (const node of loops) node.source.stop()
    bus.disconnect()
    compressor.disconnect()
    loops = []
    alarm = roar = null
    bus = null
  }
  function play(buffer, gain, pan = 0, rate = 1, frequency = 14000, loop = false, clip) {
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
    if (clip) source.start(0, ...clip)
    else source.start()
    if (loop) {
      const node = { source, level, side, filter }
      loops.push(node)
      return node
    }
  }
  // The sound reel contains isolated takes. Trigger the bolt
  // from the same clock as the hand, never from a wall-clock timeout.
  function cue(reel, at, length, gain, pan, rate = 1) {
    const current = bus
    reel.then((b) => {
      if (b && current === bus && ambience.audible)
        play(b, gain, pan, rate, 14000, false, [at, length])
    })
  }
  function update(r, camera, flight, walk, dt) {
    const c = ambience.context
    if (!c || !ambience.audible || !dt) {
      if (bus) bus.gain.setTargetAtTime(0, c.currentTime, 0.015)
      return
    }
    const now = c.currentTime
    if (active !== r) {
      // A captain can unmute for the first time in the Lark. Keep the
      // rifle reel ready for the walk back, with no sandbox voice calls.
      const campaign = r.rifle || flight.campaign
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
      // Through an open casement the propeller beat separates from the
      // sharper cylinder pulses. Reuse the game's baked radial samples.
      if (campaign) {
        const { exhaust } = (ambience.radial ??= radialBuffers(c))
        for (const p of r.planes) loops[p.id].exhaust = play(exhaust, 0, 0, 1, 2400, true)
      }
      const current = bus
      // Only decode the warning tracks on the first audible raid. A retry or
      // exit during decoding must never start a second motor on the new bus.
      siren ??= decode(c, '/audio/siren.mp3')
        .then((b) => loopBuffer(c, b, 0.7))
        .catch(() => null)
      siren.then((b) => {
        if (b && bus === current && r.state === 'attack') alarm = play(b, 0, 0, 1, 3300, true)
      })
      if (campaign) rifle ??= decode(c, '/audio/rifle.mp3').catch(() => null)
      else {
        voice ??= decode(c, '/audio/lookout.mp3').catch(() => null)
        voice.then((b) => {
          if (b && bus === current && r.elapsed < 5) play(b, 0.87)
        })
      }
      previous = camera.position.clone()
      lastPass = now
    }
    // Ignition may have occurred while muted. Restore the sustained roar
    // without replaying the initial impact on unmute.
    if (r.state === 'burning' && !roar) roar = play(buffers.fire, 0.7, 0, 1, 3100, true)
    bus.gain.setTargetAtTime(1, now, 0.03)
    const windowRow = walk.active && (Math.abs(walk.y) > 9 || walk.x >= 162)
    const outside = flight.active ? MathUtils.smoothstep(flight.lift, 0.05, 0.6) : walk.active ? 0 : 1
    const open = r.rifle && walk.active && walk.onBridge ? 0.89 : windowRow ? 0.55 : outside
    if (alarm) {
      const running = r.state === 'attack'
      const range = 1 / (1 + camera.position.length() / 220)
      const level = walk.active ? 0.55 : 0.38 * range
      const duck = r.rifle
        ? 0.78
        : 0.52 + 0.48 * MathUtils.smoothstep(r.elapsed, 1.4, 2.4)
      const gain = running ? level * duck * (1 + r.warning * 0.19) : 0
      alarm.level.gain.setTargetAtTime(gain, now, running ? 0.12 : 0.36)
      alarm.filter.frequency.setTargetAtTime(walk.active ? 3300 : 650 + 2350 * range, now, 0.1)
      alarm.source.playbackRate.setTargetAtTime(running ? 1 + r.warning * 0.025 : 0.32, now, 0.62)
    }
    listener
      .subVectors(camera.position, previous)
      .multiplyScalar(1 / dt)
      .clampLength(0, 115)
    previous.copy(camera.position)
    const mix = r.planes.map((p) => {
      const m = spatial(p.position, camera, relative.subVectors(p.velocity, listener))
      const node = loops[p.id]
      const power = 1 / (1 + (m.distance / 48) ** 1.55)
      const level = p.hp && r.state === 'attack' ? (0.19 + (r.rifle ? 0.62 : 0.31) * open) * power : 0
      node.level.gain.setTargetAtTime(level, now, 0.045)
      node.filter.frequency.setTargetAtTime(480 + 4000 * open + power * 1300, now, 0.055)
      node.side.pan.setTargetAtTime(m.pan, now, 0.034)
      const speed = (1.11 + 0.045 * p.id) * m.doppler
      node.source.playbackRate.setTargetAtTime(speed, now, 0.06)
      if (node.exhaust) {
        const motor = node.exhaust
        motor.level.gain.setTargetAtTime(level * 0.76, now, 0.04)
        motor.side.pan.setTargetAtTime(m.pan, now, 0.03)
        motor.source.playbackRate.setTargetAtTime(speed * 0.86, now, 0.06)
        motor.filter.frequency.setTargetAtTime(380 + 3800 * open * power, now, 0.08)
      }
      return m
    })
    for (const e of r.events) {
      const m = mix[e.id]
      const pitch = 0.87 + Math.random() * 0.25
      if (r.rifle) {
        if (e.type === 'rifle') {
          cue(rifle, 0, 0.94, 1.18, 0.05, pitch * 0.93)
          play(buffers.thud, 0.5, 0, 0.84 * pitch)
        }
        if (e.type === 'raise') cue(rifle, 1.02, 0.66, 0.42, 0.1, 0.8)
        if (e.type === 'unlock') cue(rifle, 1.03, 0.64, 0.76, 0.23, pitch)
        if (e.type === 'close') cue(rifle, 1.81, 0.6, 0.57, 0.16, pitch)
      }
      if (e.type === 'gun') play(buffers.gun, 0.52, r.round % 2 ? -0.4 : 0.4, pitch)
      if (e.type === 'friendly') play(buffers.thud, 0.48, spatial(e.at, camera, listener).pan, 0.78 * pitch)
      if (e.type === 'hit') play(buffers.thud, 0.23, 0, 2.1 * pitch)
      if (e.type === 'kill') play(buffers.boom, 0.55, m.pan, pitch)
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
