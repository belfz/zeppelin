import { gearing } from './airframe-rig.js'

// The original four-car recording carries the wind-up and the bass.
// Add the new exhausts under that same room filter. Each stack has a
// slightly different firing rate, so the engines drift in and out of step.
// Integral cycles and wraparound tails keep the loop seam inaudible.
function exhaust(context, tune) {
  const race = tune.kit === 'kestrel'
  const quiet = tune.kit === 'albatross'
  const rate = 22050
  const seconds = 3
  const buffer = context.createBuffer(1, seconds * rate, rate)
  const out = buffer.getChannelData(0)
  const tau = 2 * Math.PI
  let seed = 1936
  function noise() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
  // Short straight pipes have a much sharper crack. The long expansion
  // box absorbs the high frequencies and favours the slower pressure wave.
  const body = quiet ? 74 : race ? 146 : 110
  const bark = race ? 0.87 : quiet ? 0.09 : 0.41
  const fires = tune.grade === 1 ? 143 : 212
  const pulse = new Float32Array(Math.round(0.063 * rate))
  for (let i = 0; i < pulse.length; i++) {
    const t = i / rate
    const phase = tau * (body * t + 0.23 * (1 - Math.exp(-t * 270)))
    pulse[i] = Math.sin(phase) * Math.exp(-t * 97) +
      bark * Math.exp(-t * 290) * (Math.sin(phase * 2.8) + 0.4 * Math.sin(phase * 5.41))
  }
  for (const spread of [-3, -1, 0, 2]) {
    const count = fires + spread
    const start = Math.round((1 + noise()) * rate * 0.2)
    for (let p = 0; p < count; p++) {
      const offset = start + Math.round((p + 0.042 * noise()) * out.length / count)
      const pressure = 1 + 0.22 * noise() + (p % 4 === 0 ? 0.25 : 0)
      for (let i = 0; i < pulse.length; i++) {
        const blow = i < 80 ? (1 - i / 80) * noise() * bark * 0.14 : 0
        out[(offset + i) % out.length] += 0.049 * pressure * (pulse[i] + blow)
      }
    }
  }
  return buffer
}

// Lazily create one extra source, only for a fitted engine. Retuning at
// the mast releases the old source. The mixer downstream handles camera
// position, volume, mute, suspension and aircraft fly-away distance.
export function engineNote(context, base, filter) {
  let pipes, level, variant
  return (tune, load, mix, now, underway) => {
    const grade = tune?.grade
    const key = tune?.kit ?? grade
    const ratio = gearing(tune)
    const power = mix * load
    if (key !== variant) {
      if (pipes) {
        level.gain.setTargetAtTime(0, now, 0.035)
        pipes.stop(now + 0.2)
        pipes = null
      }
      variant = key
    }
    const race = key === 'kestrel'
    const quiet = key === 'albatross'
    const pitch = (underway ? 0.51 + load * 0.56 : 1) * ratio
    base.rate.setTargetAtTime(pitch * (quiet ? 0.88 : 1), now, 0.23)
    base.gain.setTargetAtTime(power * (quiet ? 0.83 : grade ? 0.94 : 1), now, 0.28)
    if (!grade) return
    if (!pipes && power > 0) {
      level = context.createGain()
      level.gain.value = 0
      pipes = context.createBufferSource()
      pipes.buffer = exhaust(context, tune)
      pipes.loop = true
      pipes.connect(level).connect(filter)
      pipes.start(now)
    }
    if (!pipes) return
    pipes.playbackRate.setTargetAtTime((0.39 + 0.61 * load) * ratio, now, 0.17)
    const voice = race ? 0.92 : quiet ? 0.48 : grade === 2 ? 0.66 : 0.46
    level.gain.setTargetAtTime(power * voice * (0.52 + load * 0.48), now, 0.17)
  }
}
