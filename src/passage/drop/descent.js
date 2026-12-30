import { clamp, mix, ramp, tick } from '../route.js'
import { gust } from './station.js'
import { riskSeconds } from './release.js'

// Seconds after the mechanical catch clears. The pilot pulls the bag
// away before the large sail takes load. Radius is measured at the skirt.
export const unpin = 0.88,
  lineStretch = 2.58,
  snap = 3.5
export const skirtRadius = 8.6,
  lineLength = 15.8
export const fillAt = (time) =>
  time >= riskSeconds
    ? 1
    : 0.065 * ramp(unpin, lineStretch, time) +
      0.69 * ramp(lineStretch, 4.04, time) +
      0.245 * ramp(3.68, riskSeconds, time)
const falls = new WeakMap()
function initial({ origin, velocity }) {
  return {
    ...origin,
    vs: velocity.s,
    vt: velocity.t,
    up: velocity.up,
    step: 0,
    time: 0,
    fill: 0,
    load: 0,
    swingS: 0,
    swingT: 0,
    rateS: 0,
    rateT: 0,
    landed: null,
  }
}

function integrate(r, item, f) {
  const { drop, mass } = item
  const t = (f.time = ++f.step * tick)
  const w = gust(r.job.site, drop.weatherTick + f.step)
  const ds = w.s - f.vs,
    dt = w.t - f.vt
  const flow = Math.hypot(ds, dt, f.up)
  // Cd A for the skid, extraction chute and progressively unreefed
  // canopy. Compare the relative wind with the moving load. Interpolate
  // directly toward that wind so a fast opening never reverses the fall.
  f.fill = fillAt(t)
  const area =
    1.46 + 1.35 * ramp(unpin, unpin + 0.55, t) + Math.PI * skirtRadius ** 2 * 1.3 * f.fill ** 2
  const density = 1.225 * Math.exp(-f.altitude / 8800)
  const drag = 1 - Math.exp((-0.5 * density * area * flow * tick) / mass)
  const gravity = 9.81
  f.load = (flow * drag) / tick
  const vertical = f.up * (1 - drag) - gravity * tick
  f.s += (f.vs + ds * drag * 0.5) * tick
  f.t += (f.vt + dt * drag * 0.5) * tick
  f.altitude += (vertical + f.up) * tick * 0.5
  f.vs += ds * drag
  f.vt += dt * drag
  f.up = vertical

  // Two pendulum axes, driven by the deceleration of the canopy. A
  // slightly asymmetric bridle adds one short kick when the skirt opens.
  const length = Math.sqrt(lineLength ** 2 - (skirtRadius * f.fill) ** 2)
  const tension = f.load / length
  const force = (ramp(lineStretch, snap, t) * drag) / (tick * length)
  const kick = Math.exp(-((t - snap) ** 2) / 0.08) * 0.29
  const damping = 0.21 + 0.28 * ramp(snap, snap + 5, t)
  f.rateS += (-tension * f.swingS - f.rateS * damping + ds * force + kick) * tick
  f.rateT += (-tension * f.swingT - f.rateT * damping + dt * force - 0.43 * kick) * tick
  f.swingS = clamp(f.swingS + tick * f.rateS, -0.48, 0.48)
  f.swingT = clamp(f.swingT + tick * f.rateT, -0.48, 0.48)
  const ground = r.heightAt(f.s, f.t)
  if (f.altitude <= ground) {
    f.altitude = ground
    f.slope = r.slopeAt(f.s, f.t)
    f.landed = t
    f.vs = f.vt = f.up = 0
  }
}

// A cache of deterministic integration, not part of the score or the
// manifest. Rebuild the same trajectory after load from a single release
// sample. Detached loads follow voyage seconds even on departure at 20×.
export function descent(r, item) {
  const d = item.drop
  const steps = Math.max(0, Math.round((r.elapsed - d.separatedAt) / tick))
  let f = falls.get(d)
  if (!f || f.step > steps) {
    f = initial(d)
    falls.set(d, f)
  }
  while (f.step < steps && f.landed === null) integrate(r, item, f)
  return f
}
export function geometryAt(f, seconds) {
  const time = f.time
  const settle = f.landed === null ? 0 : ramp(0, 1.58, seconds - f.landed)
  const stage = ramp(unpin, lineStretch, time)
  const radius = skirtRadius * f.fill * (1 - 0.28 * settle)
  const length = Math.sqrt(lineLength ** 2 - radius ** 2)
  const span = stage * length
  const crown = stage * mix(4.05, 6.8, f.fill)
  return { stage, radius, span, crown, settle }
}
