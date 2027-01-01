import { sample } from './seed.js'

// Each release of steam rocks the lid, followed by several smaller bounces.
// The same contacts drive the movement and excite the metal in the recording.
export const duration = 4.25
const vents = [
  { at: 0.12, angle: -0.96, force: 0.57 },
  { at: 0.95, angle: 0.78, force: 0.95 },
  { at: 1.57, angle: -0.44, force: 0.66 },
  { at: 2.15, angle: 0.87, force: 1 },
  { at: 2.91, angle: -1.08, force: 0.87 },
]
export const knocks = vents.flatMap(({ at, angle, force }) =>
  [1, 0.51, 0.26, 0.12].map((bounce, i) => {
    const from = at
    at += (0.13 + 0.13 * force) * Math.sqrt(bounce)
    return { from, at, angle: i % 2 ? -angle : angle, force: force * bounce, vents: i < 2 }
  }),
)

export function simmerTake(context, radius) {
  const rate = 24000
  const take = context.createBuffer(1, duration * rate, rate)
  const water = take.getChannelData(0)
  let seed = Math.round(radius * 1000)
  const random = () => sample(354, seed++, 0)
  const turn = 2 * Math.PI

  // Trapped bubbles ring briefly and rise in pitch as they burst. A dense
  // layer of pinpricks sits behind the occasional larger, lower gurgles.
  for (let at = 0; at < 3.63; at += 0.001 + 0.005 * random()) {
    const size = random() ** 2
    const frequency = 255 + 400 * (1 - size) + (1 - size) ** 2 * 1170
    const decay = 95 + frequency * 0.14
    let volume = (0.044 + size * 0.114) * (0.26 + random())
    const fade = Math.exp(-decay / rate)
    const start = Math.floor(at * rate)
    for (let i = 0; i < (5 * rate) / decay; i++) {
      const t = i / rate
      const wave = Math.sin(turn * frequency * t * (1 + t * 9))
      water[start + i] += volume * wave
      volume *= fade
    }
  }
  let low = 0, mid = 0, vent = 0
  for (let i = 0; i < water.length; i++) {
    const t = i / rate
    const noise = random() * 2 - 1
    low += 0.095 * (noise - low)
    mid += 0.38 * (noise - mid)
    const boil = Math.max(0, Math.min(1, t / 0.27, (3.77 - t) / 0.54))
    water[i] = boil * (water[i] + low * 0.14)
    if (t >= vents[vent + 1]?.at) vent++
    const age = Math.max(0, t - vents[vent].at)
    const hiss = Math.min(1, age / 0.084) * Math.max(0, 1 - age / 0.59) ** 2
    water[i] += (noise - mid) * (hiss * vents[vent].force * 0.06 + boil * 0.014)
  }
  // The smaller lid over the copper pan rings higher. Let the last seats
  // sound a little more clearly as the water dies away.
  const pitch = turn * Math.sqrt(0.183 / radius)
  for (const { at, force } of knocks) {
    const start = Math.round(at * rate)
    const level = Math.sqrt(force) * (at > 3 ? 0.22 : 0.15)
    for (let i = 0; i < rate * 0.15; i++) {
      const t = i / rate
      const ring = 0.4 * Math.sin(pitch * 941 * t) + 0.47 * Math.sin(pitch * 2183 * t)
      const tick = Math.sin(pitch * 3851 * t) + 1.8 * (random() - 0.5)
      water[start + i] += level * (ring * Math.exp(-t * 32) + tick * Math.exp(-t * 205))
    }
  }
  return take
}
