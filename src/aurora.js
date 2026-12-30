// A voyage carries one seed. Indexing the sequence by local night also
// works when a captain jumps over days or scrubs the Sandbox clock back.
export const defaultChance = 35
export const newSkySeed = () => Math.floor(Math.random() * 0x100000000)

export function sandboxSeed() {
  const name = 'aurelia.sandboxSky'
  const seed = newSkySeed()
  try {
    const value = localStorage.getItem(name)
    if (value && /^\d+$/.test(value) && Number(value) <= 0xffffffff) return Number(value)
    localStorage.setItem(name, seed)
  } catch {
    // The game can still run from a file or with storage disabled.
  }
  return seed
}

// Noon to noon in local mean solar time. The chosen night is the one
// containing local midnight, including the hours after UTC midnight.
export function nightOf({ utcMs, observer }) {
  return Math.floor(utcMs / 86400000 + observer.longitude / 360 + 0.5)
}

// A repeatable 32-bit mixer. Separate samples for selection and appearance
// keep faint, active and quiet nights equally likely at every threshold.
export function nightPattern(seed, night) {
  function sample(channel) {
    let v = seed ^ Math.imul(night, 0x9e3779b1) ^ Math.imul(channel, 0x6d2b79f5)
    v = Math.imul(v ^ (v >>> 16), 0x7feb352d)
    v = Math.imul(v ^ (v >>> 15), 0x846ca68b)
    return ((v ^ (v >>> 16)) >>> 0) / 0x100000000
  }
  return { draw: sample(1), shape: sample(2), phase: sample(3), vigour: sample(4) }
}

function ease(x) {
  const t = Math.max(0, Math.min(1, x))
  return t * t * (3 - 2 * t)
}

// Sun height follows the voyage clock. Ray motion uses played seconds,
// so a speed change never scrubs the curtains or speeds them up twentyfold.
// A preference change has its own gentle fade, even under a stopped clock.
export class Aurora {
  constructor(seed) {
    this.sandboxSeed = seed
    this.sandboxTime = 0
    this.chance = defaultChance
  }

  update(clock, sky, trip, dt) {
    const night = nightOf(clock)
    const seed = trip?.skySeed ?? this.sandboxSeed
    const fresh = seed !== this.seed || night !== this.night
    if (fresh) {
      this.seed = seed
      this.night = night
      this.pattern = nightPattern(seed, night)
    }
    const { draw, phase, vigour } = this.pattern
    const target = Number(draw * 100 < this.chance)
    const step = dt / 1.8
    this.fade = fresh ? target : this.fade + Math.max(-step, Math.min(step, target - this.fade))
    if (!trip && clock.rate) this.sandboxTime += dt
    this.seconds = trip ? trip.realSeconds : this.sandboxTime
    const dark = ease((-sky.sun.geometric - 6) / 9)
    const t = this.seconds + phase * 270
    this.activity = ease(0.5 + 0.48 * Math.sin(t * 0.086) + 0.26 * Math.sin(t * 0.163))
    // The panorama has its own spatial mask. A local shower can also
    // obscure the entire sky without changing the night's selection.
    const clear = 1 - ease(sky.cloudCover ?? 0)
    this.visibility = ease(this.fade) * dark * clear
    this.brightness = this.visibility * (0.36 + this.activity * 0.73) * (0.8 + vigour * 0.4)
  }
}
