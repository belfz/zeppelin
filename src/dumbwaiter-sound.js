import { sample } from './seed.js'

// The two shutters and winch share a clock with their mechanical contacts.
export const cycle = {
  leaves: 17,
  close: 0.045,
  start: 0.75,
  stop: 2.69,
  open: 2.87,
  end: 3.59,
  rollTime: 0.6,
  roll(age) {
    if (age <= 0) return 0
    if (age >= this.rollTime) return 1
    return 0.5 - 0.5 * Math.cos(Math.PI * age / this.rollTime)
  },
}

export function liftTake(context) {
  const rate = 24000
  const take = context.createBuffer(1, Math.round(cycle.end * rate), rate)
  const audio = take.getChannelData(0)
  let seed = 0
  const noise = () => 2 * sample(355, seed++, 0) - 1
  const turn = 2 * Math.PI

  // The motor spins up before the load moves. The gears run faster in
  // mid-shaft while the contactor and motor windings keep a steady buzz.
  let gear = 0, rumble = 0, wheel = 0, hiss = 0
  for (let i = 0; i < audio.length; i++) {
    const t = i / rate
    const n = noise()
    rumble += 0.036 * (n - rumble)
    wheel += 0.135 * (n - wheel)
    hiss += 0.37 * (n - hiss)
    const blade = (t - (t < cycle.start ? cycle.close : cycle.open)) / cycle.rollTime
    if (blade > 0 && blade < 1) {
      const sliding = Math.sin(blade * Math.PI)
      audio[i] += sliding * (wheel * 0.115 + (hiss - wheel) * 0.035)
    }
    const age = (t - cycle.start) / (cycle.stop - cycle.start)
    const coil = Math.max(0, Math.min(1, (t - cycle.start + 0.064) * 18, (cycle.stop + 0.07 - t) * 14))
    audio[i] += coil * (0.048 * Math.sin(turn * 100 * t) + 0.016 * Math.sin(turn * 200 * t) + 0.138 * rumble)
    if (age <= 0 || age >= 1) continue
    const speed = 4 * age * (1 - age)
    gear += turn * (39 + 26 * speed + 1.8 * wheel) / rate
    const belt = Math.sin(gear / 9)
    const teeth = Math.sin(gear * 6 + 0.4 * belt) + 0.6 * Math.sin(gear * 11)
    const grind = wheel * (0.076 + 0.021 * belt) + 0.012 * teeth
    audio[i] += Math.sqrt(speed) * (0.051 * Math.sin(gear) + grind + (hiss - wheel) * 0.027)
  }

  function strike(at, strength, modes) {
    const first = Math.round(at * rate)
    const pitch = 1 + 0.027 * noise()
    for (const [frequency, amplitude, decay] of modes) {
      const length = Math.min(audio.length - first, 7 * rate / decay)
      for (let i = 0; i < length; i++) {
        const t = i / rate
        const hit = frequency ? Math.sin(turn * frequency * pitch * t) : noise()
        audio[first + i] += strength * amplitude * hit * Math.exp(-decay * t)
      }
    }
  }
  const rim = [[281, 0.44, 94], [970, 0.24, 177], [0, 0.58, 254]]
  const catchPlate = [[108, 0.76, 42], [307, 0.39, 72], [857, 0.19, 103], [0, 0.49, 166]]
  for (const at of [cycle.close, cycle.open]) {
    strike(at - 0.03, 0.17, catchPlate)
    for (let leaf = 0; leaf < cycle.leaves; leaf++) {
      // Inverse roller motion locates each joint crossing the hood.
      const angle = Math.acos(1 - 2 * (leaf + 0.5) / cycle.leaves)
      const time = at + cycle.rollTime * angle / Math.PI
      strike(time, 0.079 + 0.047 * Math.sin(angle) + 0.039 * noise(), rim)
      strike(time + 0.006 + 0.003 * noise(), 0.044, rim)
    }
    strike(at + cycle.rollTime, 0.26, catchPlate)
    strike(at + cycle.rollTime + 0.034, 0.09, rim)
  }
  strike(cycle.start - 0.042, 0.088, catchPlate)
  // The brake engages first. Two saucers touch their rims, then settle.
  strike(cycle.stop - 0.012, 0.23, catchPlate)
  const china = [[1727, 0.39, 36], [3063, 0.41, 58], [4721, 0.37, 73], [0, 0.26, 370]]
  strike(cycle.stop + 0.014, 0.145, china)
  strike(cycle.stop + 0.056, 0.085, china)
  strike(cycle.stop + 0.125, 0.052, china)
  // Short, progressively duller reflections inside the wooden shaft.
  const delay = Math.round(rate * 0.016)
  let echo = 0
  for (let i = delay; i < audio.length; ++i) {
    echo += 0.45 * (audio[i - delay] - echo)
    audio[i] += 0.31 * echo
  }
  return take
}
