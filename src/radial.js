// The Lark has a four-stroke nine-cylinder radial and a two-blade propeller.
// Bake an integer number of firing cycles once. Yield between complete
// strokes and sample blocks, keeping the noise stream and filter history.
const rate = 24000
export const shaftHz = 36
const tau = Math.PI * 2

export function* bakeRadial(context) {
  const size = rate * 4
  const exhaust = context.createBuffer(1, size, rate)
  const propeller = context.createBuffer(1, size, rate)
  const pipe = exhaust.getChannelData(0)
  const blades = propeller.getChannelData(0)
  let seed = 131
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
  // Each cylinder has a slightly different pipe length and exhaust pressure.
  // Carry pulse tails across the loop boundary, including the final firing.
  const strokes = (size / rate) * shaftHz * 4.5
  const pressure = [1, 0.77, 0.86, 0.63, 0.95, 0.7, 0.82, 1, 0.65]
  // Every ninth pulse has the same resonances. Keep full precision until
  // each noisy firing is mixed into the original Float32 loop.
  const length = Math.ceil(rate * 0.036)
  const tone = new Float64Array(length * pressure.length)
  const decay = new Float64Array(length)
  for (let cylinder = 0; cylinder < pressure.length; cylinder++) {
    const body = 103 + cylinder * 3
    for (let j = 0; j < length; j++) {
      const t = j / rate
      const pulse = Math.sin(tau * body * t) * Math.exp(-143 * t)
      const bark = Math.sin(tau * (body * 3.2 + 72) * t) * Math.exp(-310 * t)
      tone[cylinder * length + j] = pulse + 0.49 * bark
      if (cylinder === 0) decay[j] = Math.exp(-450 * t)
    }
    yield
  }
  for (let n = 0; n < strokes; n++) {
    const cylinder = n % 9
    const start = Math.round(((n + 0.058 * noise()) * size) / strokes)
    const power = pressure[cylinder] * (1 + 0.24 * noise())
    let crackle = 0
    for (let j = 0; j < length; j++) {
      crackle += (noise() - crackle) * 0.47
      const blast = crackle * decay[j]
      pipe[(size + start + j) % size] += power * (tone[cylinder * length + j] + 1.1 * blast)
    }
    if ((n + 1) % 12 === 0) yield
  }
  let air = 0, bass = 0
  for (let i = 0; i < size; i++) {
    const t = i / rate
    const angle = tau * shaftHz * t + 0.085 * Math.sin(tau * 2.25 * t) + 0.04 * Math.sin(tau * 5 * t)
    air += 0.22 * (noise() - air)
    bass += 0.045 * (air - bass)
    const blade = Math.cos(2 * angle)
    const thrum = 0.33 * blade + 0.14 * Math.sin(4 * angle) + 0.13 * Math.sin(angle)
    const wash = (2 * bass + 0.55 * air) * (1 + 0.58 * blade)
    blades[i] = Math.tanh(thrum + wash)
    pipe[i] = Math.tanh(0.94 * pipe[i])
    if ((i + 1) % 2400 === 0 && i + 1 < size) yield
  }
  return { exhaust, propeller }
}

// A raid, or unmuting in mid-air, can need the rest immediately.
export function radialBuffers(context, bake = bakeRadial(context)) {
  let step
  do step = bake.next()
  while (!step.done)
  return step.value
}

const idle = 0.16
const throttle = 0.035

export function radialEngine(context, buffers, destination, winchAt) {
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.value = -3
  filter.connect(destination)
  const start = context.currentTime
  // RPM is zero on the winch, but the original silent sources were
  // already easing from 1 to idle. Sum that exponential once per audio
  // quantum (playbackRate is k-rate). Suspension freezes this clock.
  const age = start - (winchAt ?? start)
  const quantum = (context.renderQuantumSize ?? 128) / context.sampleRate
  const remaining = (1 - idle) * Math.exp(-age / throttle)
  const offset = idle * age + (1 - idle - remaining) * quantum / (1 - Math.exp(-quantum / throttle))
  if (age) filter.frequency.value = 340 + (filter.frequency.value - 340) * Math.exp(-age / 0.065)
  function layer(buffer, output) {
    const source = context.createBufferSource()
    const gain = context.createGain()
    gain.gain.value = 0
    source.buffer = buffer
    source.loop = true
    source.connect(gain).connect(output)
    source.playbackRate.value = idle + remaining
    source.start(start, offset % buffer.duration)
    return { source, gain: gain.gain }
  }
  const exhaust = layer(buffers.exhaust, filter)
  const blades = layer(buffers.propeller, destination)
  return {
    update(flight, now) {
      const { rpm, power } = flight
      const active = flight.paused ? 0 : Math.min(1, rpm * 3)
      // Let the exhaust respond before the propeller has spun up to speed.
      const speed = Math.max(idle, rpm + 0.004 * Math.sin(17 * now) + 0.003 * Math.sin(29 * now))
      for (const layer of [exhaust, blades]) layer.source.playbackRate.setTargetAtTime(speed, now, throttle)
      filter.frequency.setTargetAtTime(340 + 2460 * power, now, 0.065)
      exhaust.gain.setTargetAtTime(active * (0.055 + 0.18 * power ** 1.6), now, 0.06)
      blades.gain.setTargetAtTime(active * (0.045 + 0.145 * rpm + 0.04 * power ** 4), now, 0.085)
    },
    stop() {
      const now = context.currentTime
      for (const layer of [exhaust, blades]) {
        layer.gain.setTargetAtTime(0, now, 0.015)
        layer.source.stop(now + 0.1)
      }
    },
  }
}
