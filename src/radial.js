// The Lark has a four-stroke nine-cylinder radial and a two-blade propeller.
// Bake an integer number of firing cycles once. No audio fetch or synthesis
// work in the render loop, and both layers stay locked to the crankshaft.
const rate = 24000
export const shaftHz = 36
const tau = Math.PI * 2

export function radialBuffers(context) {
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
  for (let n = 0; n < strokes; n++) {
    const cylinder = n % 9
    const start = Math.round(((n + 0.058 * noise()) * size) / strokes)
    const power = pressure[cylinder] * (1 + 0.24 * noise())
    const body = 103 + cylinder * 3
    let crackle = 0
    for (let j = 0; j < rate * 0.036; j++) {
      const t = j / rate
      crackle += (noise() - crackle) * 0.47
      const pulse = Math.sin(tau * body * t) * Math.exp(-143 * t)
      const bark = Math.sin(tau * (body * 3.2 + 72) * t) * Math.exp(-310 * t)
      const blast = crackle * Math.exp(-450 * t)
      pipe[(size + start + j) % size] += power * (pulse + 0.49 * bark + 1.1 * blast)
    }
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
  }
  return { exhaust, propeller }
}

export function radialEngine(context, buffers, destination) {
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.value = -3
  filter.connect(destination)
  const start = context.currentTime
  function layer(buffer, output) {
    const source = context.createBufferSource()
    const gain = context.createGain()
    gain.gain.value = 0
    source.buffer = buffer
    source.loop = true
    source.connect(gain).connect(output)
    source.start(start)
    return { source, gain: gain.gain }
  }
  const exhaust = layer(buffers.exhaust, filter)
  const blades = layer(buffers.propeller, destination)
  return {
    update(flight, now) {
      const { rpm, power } = flight
      const active = flight.paused ? 0 : Math.min(1, rpm * 3)
      // Let the exhaust respond before the propeller has spun up to speed.
      const speed = Math.max(0.16, rpm + 0.004 * Math.sin(17 * now) + 0.003 * Math.sin(29 * now))
      for (const layer of [exhaust, blades]) layer.source.playbackRate.setTargetAtTime(speed, now, 0.035)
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
