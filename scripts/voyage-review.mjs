import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { review } from './review.mjs'
import { skyAt } from '../src/astronomy.js'
import { departure, origin } from '../src/voyage-clock.js'

// Each twelve-hour leg repeats the same changes, with the actual Sun and
// Moon moving continuously. Do not fast-forward the clock between samples.
async function passage({ departure, origin }) {
  const w = window.lounge
  const { voyage, renderer, walk, lighting, ship } = w
  const { circuits, stats } = lighting
  const gl = renderer.getContext()
  const gpu = gl.getParameter(
    gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
  )
  const frame = () => new Promise(requestAnimationFrame)
  const select = document.querySelector('#adaptation')
  select.value = 'adaptive'
  select.dispatchEvent(new Event('change'))
  lighting.update({ automatic: true })
  const hour = 3600000
  const elapsed = () => (voyage.utcMs - departure) / hour
  const camera = (mode) => document.querySelector('[data-mode="' + mode + '"]').click()
  function stop(name) {
    camera('interior')
    walk.go(name)
    walk.keys.clear()
  }
  const snapshots = []
  const memory = () => ({
    ...renderer.info.memory,
    programs: renderer.info.programs.length,
    heapMiB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(2) : null,
  })
  // Compile the initial room, all camera modes and the two primary probes.
  voyage.rate = 0
  voyage.setTime(departure)
  voyage.setObserver(origin)
  for (const view of ['exterior', 'cutaway', 'Pilots’ cabin', 'Cargo hold', 'Promenade']) {
    if (view === 'exterior' || view === 'cutaway') camera(view)
    else stop(view)
    for (let i = 0; i < 24; i++) await frame()
  }
  const events = [],
    counts = {},
    samples = [[], []]
  const maxes = { seconds: 0, ev: 0, solarStep: 0, moonStep: 0 }
  const compass = ship.getObjectByName('Helm_compass_card')
  let sky,
    lastSky,
    previousTime = departure,
    previousEV = 0,
    worstTransition = 0
  renderer.info.autoReset = false
  w.beginRender = () => renderer.info.reset()
  w.endRender = (s) => {
    sky = s
  }
  const initial = { ...stats }
  const log = (event) => events.push({ hour: +elapsed().toFixed(3), event })
  function doStep(i) {
    const step = i % 12
    if (step === 0) stop('Pilots’ cabin')
    if (step === 1) circuits.toggle('instruments')
    if (step === 2) camera('exterior')
    if (step === 3) camera('cutaway')
    if (step === 4) stop('Cargo hold')
    if (step === 5) circuits.toggle('cargo')
    if (step === 7) stop('Aft gallery')
    if (step === 9) stop('Forward service')
    if (step === 10) stop('Lounge')
    if (step === 11) circuits.toggle('lounge')
    if (step % 3 === 0) voyage.setObserver({ ...origin, heading: (origin.heading + 7 * (i / 3)) % 360 })
    log('step ' + i)
  }
  let next = 0,
    pauseEnd = 0,
    stopTime = 0,
    paused = 0,
    transition = false
  const bodies = ['sun', 'moon']
  let previous = await frame()
  previousEV = Math.log2(renderer.toneMappingExposure)
  const started = previous
  voyage.rate = 3600
  while (elapsed() < 48) {
    const t = await frame()
    const ms = t - previous
    previous = t
    if (!sky || gl.isContextLost()) throw Error('Missing sky or lost context')
    if (
      !Number.isFinite(sky.moon.fraction) ||
      Math.abs(compass.rotation.x - (sky.heading * Math.PI) / 180) > 1e-5
    )
      throw Error('Stale heading or phase')
    const ev = Math.log2(renderer.toneMappingExposure)
    const { calls, triangles } = renderer.info.render
    const h = elapsed()
    samples[h < 24 ? 0 : 1].push([ms, calls, triangles, renderer.getPixelRatio()])
    if (transition) worstTransition = Math.max(worstTransition, ms)
    else maxes.ev = Math.max(maxes.ev, Math.abs(ev - previousEV))
    transition = false
    previousEV = ev
    maxes.seconds = Math.max(maxes.seconds, (voyage.utcMs - previousTime) / 1000)
    if (lastSky) {
      for (const body of bodies) {
        const e = sky[body].geometric,
          old = lastSky[body].geometric
        const k = body === 'sun' ? 'solarStep' : 'moonStep'
        maxes[k] = Math.max(maxes[k], Math.abs(e - old))
        if (Math.sign(old) !== Math.sign(e)) {
          const id = body + (e >= 0 ? 'rise' : 'set')
          counts[id] = (counts[id] || 0) + 1
          events.push({ event: id, from: previousTime, to: voyage.utcMs })
        }
      }
    }
    lastSky = sky
    previousTime = voyage.utcMs
    if (pauseEnd) {
      if (voyage.utcMs !== stopTime) throw Error('Clock advanced during pause')
      if (t >= pauseEnd) {
        voyage.rate = 3600
        pauseEnd = 0
        paused++
      }
    }
    if (h >= next && next < 48) {
      if (next % 6 === 0) snapshots.push({ hour: next, ...memory(), ...stats })
      if (next % 12 === 8) {
        voyage.rate = 0
        stopTime = voyage.utcMs
        pauseEnd = t + 550
      }
      doStep(next++)
      transition = true
    }
    if (t - started > 150000) throw Error('Voyage timed out')
  }
  voyage.rate = 0
  snapshots.push({ hour: 48, ...memory(), ...stats })
  const delta = {}
  for (const k in stats) delta[k] = stats[k] - initial[k]
  const end = voyage.utcMs
  // Resume at real speed and walk the centre aisle into the hold.
  stop('Cabins')
  voyage.rate = 1
  walk.keys.add('KeyW')
  walk.yaw = Math.PI / 2
  let start = await frame()
  const walkTimes = []
  while (walk.x < 109) {
    const x = walk.x,
      t = await frame()
    if (walk.x === x) throw Error('Aisle blocked at ' + x)
    walkTimes.push(t - start)
    start = t
  }
  walk.keys.clear()
  function percentiles(a) {
    a.sort((a, b) => a - b)
    return [0.5, 0.95, 0.99, 1].map((q) => +a[Math.ceil(a.length * q) - 1].toFixed(2))
  }
  const days = samples.map((rows) => ({
    frames: rows.length,
    fps: +((1000 * rows.length) / rows.reduce((s, r) => s + r[0], 0)).toFixed(2),
    ms: percentiles(rows.map((r) => r[0])),
    draws: percentiles(rows.map((r) => r[1])),
    triangles: percentiles(rows.map((r) => r[2])),
    density: percentiles(rows.map((r) => r[3])),
  }))
  return {
    gpu,
    departure,
    origin,
    hours: (end - departure) / hour,
    days,
    paused,
    events,
    counts,
    maxes,
    worstTransition,
    delta,
    snapshots,
    walkMs: percentiles(walkTimes),
    walkSeconds: (voyage.utcMs - end) / 1000,
  }
}
await review('voyage', async (page, output) => {
  await page.context().setOffline(true)
  const report = await page.evaluate(passage, { departure, origin })
  writeFileSync(output + '/results.json', JSON.stringify(report, null, 2) + '\n')
  console.log(report.days, report.maxes, report.counts, report.delta, report.walkMs)
  assert.ok(report.hours >= 48 && report.hours < 48.2)
  assert.equal(report.paused, 4)
  assert.equal(report.delta.workBakes, 0)
  assert.ok(report.maxes.seconds < 600 && report.maxes.solarStep < 2 && report.maxes.moonStep < 2)
  for (const key of ['sky', 'rooms', 'projections']) {
    assert.ok(report.delta[key] > 0)
    for (let i = 1; i < report.snapshots.length; i++)
      assert.ok(report.snapshots[i][key] > report.snapshots[i - 1][key])
  }
  // An independent one-minute sweep of the same ephemeris catches missed crossings.
  for (const body of ['sun', 'moon']) {
    let sign = skyAt({ utcMs: departure, observer: origin })[body].geometric >= 0
    const crossings = report.events.filter((e) => e.event.startsWith(body))
    for (let minute = 1; minute <= 48 * 60; minute++) {
      const time = departure + minute * 60000
      const up = skyAt({ utcMs: time, observer: origin })[body].geometric >= 0
      if (up !== sign) {
        const crossing = crossings.shift()
        assert.equal(crossing?.event, body + (up ? 'rise' : 'set'))
        assert.ok(crossing.from <= time && crossing.to >= time - 60000)
        sign = up
      }
    }
    assert.equal(crossings.length, 0)
  }
})
