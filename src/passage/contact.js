import { envelope } from './envelope.js'
import { breeze, siteRate, rangeTo, stationLimits } from './drop/station.js'
import { groundSurface } from './surface.js'
import { angle, deg, mix, vector, wrap } from './route.js'
import { localWind, voyageRate } from './mooring.js'
import { fly, winds } from './airship.js'
import { driveFor } from './drive.js'

// Interpolate a single 1/60 s steering tick. Heading crosses north by
// the short arc. Preserve orders and holds until contact is confirmed.
export function atContact(a, b, u) {
  const pose = { ...b }
  for (const key of ['s', 't', 'altitude', 'pitch', 'roll', 'turn', 'climb', 'rpm', 'airspeed'])
    pose[key] = mix(a[key], b[key], u)
  pose.heading = wrap(a.heading + angle(b.heading - a.heading) * u)
  return pose
}

export function contactWatch(relief, surface = groundSurface(relief)) {
  const shape = envelope()
  const src = shape.create(),
    dst = shape.create()
  // Even the highest bank and pitch possible under load are covered.
  const bottom = (a) =>
    a.altitude - 24 - 125 * Math.abs(Math.sin(a.pitch * deg)) - 25 * Math.abs(Math.sin(a.roll * deg))
  function sweep(a, b) {
    const peak = surface.nearby(a.s, a.t)
    if (Math.min(bottom(a), bottom(b)) > peak) return null
    shape.place(a, src)
    shape.place(b, dst)
    let first = Infinity,
      index
    for (let i = 0; i < src.length; i += 3) {
      if (Math.min(src[i + 2], dst[i + 2]) > peak) continue
      const u = surface.sweep(
        src[i],
        src[i + 1],
        src[i + 2],
        dst[i] - src[i],
        dst[i + 1] - src[i + 1],
        dst[i + 2] - src[i + 2],
      )
      if (u < first) {
        first = u
        index = i
        if (!u) break
      }
    }
    if (index === undefined) return null
    const s = mix(src[index], dst[index], first),
      t = mix(src[index + 1], dst[index + 1], first)
    return { ...surface.sample(s, t), part: shape.labels[index / 3], fraction: first }
  }

  // Vertical clearance to the most constrained point. Also used to
  // seat the wreck on sloping terrain throughout the exterior shot.
  function clearance(a) {
    shape.place(a, src)
    let gap = Infinity
    for (let i = 0; i < src.length; i += 3)
      gap = Math.min(gap, src[i + 2] - surface.height(src[i], src[i + 1]))
    return gap
  }

  // Fly a private copy under the current orders. The prediction changes
  // with the actual response of the elevators, throttle and gyropilot.
  // Never apply predicted steering, time or wind to the live ship.
  function forecast(run, velocity, input, load) {
    const { ship: a } = run
    const drive = driveFor(run)
    const freight = run.kind === 'freight'
    const wind = winds[run.weather]
    const site = run.job?.site
    let localTicks = run.delivery?.localTicks
    const horizon = 16
    // A real-time encounter or sortie also fixes the forecast at 1×.
    const cap = run.raid || run.sortie || run.airCrane ? 1 : run.compression
    const lead = horizon * cap
    if (relief.ceiling) {
      // Clear high-level cruise is very common. Include the maximum
      // reachable turn and throttle error in the broad test for a bend.
      const endS = a.s + velocity.s * lead,
        endT = a.t + velocity.t * lead
      const turn =
        input.steer ||
        Math.abs(a.turn) > 0.08 ||
        (a.holdHeading && Math.abs(angle(a.heading - a.setHeading)) > 0.1)
      const spread =
        150 +
        lead *
          ((input.throttle || turn ? drive.ahead * 2 : Math.abs(a.order - a.airspeed)) +
            (site
              ? 2 * site.gust + Math.hypot(wind.s, wind.t)
              : freight
                ? Math.hypot(wind.s, wind.t)
                : 0))
      const fall = input.lift < 0 ? -drive.climb * (load?.lift ?? 1) : Math.min(a.climb, 0)
      const base = a.holdAltitude ? Math.min(a.altitude, a.setAltitude) : a.altitude
      if (
        base + (bottom(a) - a.altitude) + fall * lead >
        relief.ceiling(
          Math.min(a.s, endS) - spread,
          Math.min(a.t, endT) - spread,
          Math.max(a.s, endS) + spread,
          Math.max(a.t, endT) + spread,
        ) +
          13
      )
        return null
    }
    const b = { ...a }
    // With a pilot actively lowering onto the line, watch the last
    // second for an overrun. Keep the full watch when the helm is
    // unattended, off-axis, or still on the compressed approach.
    const final = freight && run.helm && run.rate === 1 && input.lift < 0 && !run.miss && run.approach
    const aligned =
      final && final.range < 800 && Math.abs(final.offset) < 65 && Math.abs(final.heading) < 25
    const until = aligned ? 1.12 : horizon
    let seconds = 0,
      rate = Math.min(cap, run.rate)
    while (seconds <= until) {
      const axis = vector(b.heading)
      const pitch = Math.sin(b.pitch * deg),
        roll = Math.sin(b.roll * deg)
      const margin = rate <= 1.05 ? 0 : 1 + rate * 0.55
      function check(forward, starboard, below) {
        const s = b.s + axis.s * forward - axis.t * starboard
        const t = b.t + axis.t * forward + axis.s * starboard
        const gap = b.altitude + forward * pitch - starboard * roll - below - surface.height(s, t)
        if (gap > margin) return
        return { seconds, wet: surface.sample(s, t).wet }
      }
      const danger =
        check(125, 0, 0.25) ||
        check(118, 0, 9) ||
        check(82, 0, 22.16) ||
        check(20, 0, 21) ||
        check(-92, 0, 23.61) ||
        check(-109, 0, 22.55) ||
        check(-125, 0, 0.2) ||
        check(12.52, 23, 15.95) ||
        check(12.52, -23, 15.95) ||
        check(-35.48, 16, 20.59) ||
        check(-35.48, -16, 20.59) ||
        check(-100, 22.55, 0.4) ||
        check(-100, -22.55, 0.4)
      if (danger) return danger
      const dt = Math.min(0.18, 30 / Math.max(1, rate * Math.max(velocity.speed, Math.abs(b.airspeed))))
      const ambient = freight ? localWind(b, wind) : wind
      const predicted = site ? breeze(b, site, localTicks, ambient) : ambient
      if (site && rangeTo(b, site) <= stationLimits.local) localTicks += dt * 60
      fly(b, input, predicted, dt, dt * rate, drive, load)
      seconds += dt
      if (freight && cap > 1) rate = Math.min(cap, voyageRate(b), siteRate(b, site))
    }
    return null
  }
  return { sweep, clearance, forecast, surface }
}
