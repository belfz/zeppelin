import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { skyAt } from '../src/astronomy.js'
import { fieldName } from '../src/passage/apron.js'
import { captain } from './captain-fixture.mjs'
import { review } from './review.mjs'

const viewport = { width: 1440, height: 900 }
const peak = Date.parse('1999-08-11T10:38:00Z')

async function measure({ view, middle, stepMs }) {
  const { passage, renderer, camera, lighting, eyes } = lounge
  const { clock } = passage.trip
  const info = renderer.info
  const frames = 181
  const first = middle - ((frames - 1) / 2) * stepMs
  const frame = () => new Promise(requestAnimationFrame)
  const pose = () => [...camera.position, ...camera.quaternion, camera.fov, camera.zoom]
  clock.setCalendar(first)
  for (let i = 0; i < 60; i++) await frame()
  const cameraPose = pose()
  const previous = { ...lighting.stats }
  const stamps = [],
    fenced = [],
    submit = [],
    calls = [],
    triangles = [],
    exposure = [],
    coverage = []
  const before = passage.beforeFrame
  let start
  // Index the clock by rendered frame. Slower machines still see both contacts.
  // Time the simulation, ephemeris and all render passes through submission.
  info.autoReset = false
  passage.beforeFrame = (time) => {
    if (stamps.length <= frames) stamps.push(time)
    if (stepMs && submit.length < frames) clock.setCalendar(first + submit.length * stepMs)
    info.reset()
    start = performance.now()
    return before(time)
  }
  lounge.endRender = ({ sun }) => {
    if (submit.length === frames) return
    submit.push(performance.now() - start)
    calls.push(info.render.calls)
    triangles.push(info.render.triangles)
    exposure.push(renderer.toneMappingExposure)
    coverage.push(sun.eclipse?.obscuration ?? 0)
  }
  try {
    // The following frame provides the end timestamp of the last interval.
    for (let i = 0; i <= frames; i++) await frame()
    // At a steady 60 Hz a heavier shader can cost time without missing a
    // refresh. Isolate that case with a separate pass through GPU readback.
    // This measures the whole pipeline including the stall, not pure GPU time.
    if (!stepMs) {
      const gl = renderer.getContext()
      const pixel = new Uint8Array(4)
      lounge.endRender = () => {
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
        fenced.push(performance.now() - start)
      }
      for (let i = 0; i < 36; i++) await frame()
    }
  } finally {
    passage.beforeFrame = before
    delete lounge.endRender
    info.autoReset = true
  }
  if (
    stamps.length !== frames + 1 ||
    submit.length !== frames ||
    document.hidden ||
    passage.trip.paused ||
    eyes.mode !== 'adaptive' ||
    renderer.getPixelRatio() !== 1 ||
    pose().some((n, i) => n !== cameraPose[i])
  )
    throw Error(
      'Expected uninterrupted native-resolution rendering with a fixed camera and adaptive exposure',
    )

  function dist(values) {
    values.sort((a, b) => a - b)
    const at = (q) => +values[Math.ceil(q * values.length) - 1].toFixed(2)
    return { median: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) }
  }
  return {
    view,
    utc: new Date(middle).toISOString(),
    stepMs,
    frames,
    cameraPose,
    fps: +((1000 * frames) / (stamps.at(-1) - stamps[0])).toFixed(1),
    frameMs: dist(stamps.slice(1).map((t, i) => t - stamps[i])),
    submitMs: dist(submit),
    fencedMs: stepMs ? null : dist(fenced),
    calls: dist(calls),
    triangles: dist(triangles),
    refreshes: Object.fromEntries(
      ['sky', 'rooms', 'mirror'].map((key) => [key, lighting.stats[key] - previous[key]]),
    ),
    resources: { ...info.memory, shaders: info.programs.length },
    exposure: [Math.min(...exposure), Math.max(...exposure)],
    obscuration: [Math.min(...coverage), Math.max(...coverage)],
    totalFrames: coverage.filter((x) => x === 1).length,
  }
}

await review(
  'eclipse-profile',
  async (page, out, errors) => {
    const { begin, press, stop } = await captain(page, out, errors)
    page.setDefaultTimeout(45000)
    await begin('quiet', 'apron', 'falkenau')
    await page.evaluate(() => lounge.walk.releaseMouse())
    await stop(fieldName)
    const baseline = await page.evaluate(() => {
      const { renderer, lighting, aurora, passage } = lounge
      for (const [id, value] of [
        ['render-scale', 'native'],
        ['adaptation', 'adaptive'],
      ]) {
        const field = document.getElementById(id)
        field.value = value
        field.dispatchEvent(new Event('change'))
      }
      lighting.update({ automatic: true })
      aurora.chance = 0
      // Keep scenery and dock activity identical without pausing the eye response.
      passage.trip.clock.frameDelta = () => 0
      const gl = renderer.getContext()
      return {
        observer: passage.trip.clock.observer,
        port: passage.trip.port,
        gpu: gl.getParameter(
          gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
        ),
        browser: navigator.userAgent,
      }
    })
    assert.equal(baseline.port, 'falkenau')
    const { sun } = skyAt({ utcMs: peak, observer: baseline.observer })
    await page.evaluate(({ azimuth, elevation }) => {
      const { walk, passage } = lounge
      const rad = Math.PI / 180
      Object.assign(walk, {
        x: -34,
        y: 44,
        yaw: (azimuth - passage.trip.clock.observer.heading - 90) * rad,
        pitch: elevation * rad,
      })
    }, sun)
    await press('b')
    await page.waitForFunction(() => lounge.walk.level === 'apron' && lounge.camera.zoom === 7)
    const report = { viewport, ...baseline, rows: [] }
    console.log(baseline.gpu)
    console.log(
      'View, UTC midpoint, ms/frame step, fps, p95 frame, median submit, median fenced, calls, probes',
    )
    for (const view of ['binoculars', 'helm']) {
      if (view === 'helm') {
        await press('b')
        await press('h')
        await page.waitForFunction(
          () => lounge.walk.onBridge && lounge.passage.trip.helm && lounge.camera.zoom === 1,
        )
      }
      // Alternate order. First hold maximum, then sweep 10:35–10:41 UTC.
      const ordinary = peak + 86400000
      for (const stepMs of [0, 2000]) {
        const pair = []
        for (const middle of stepMs ? [peak, ordinary] : [ordinary, peak]) {
          const row = await page.evaluate(measure, { view, middle, stepMs })
          console.log(
            view,
            row.utc,
            stepMs,
            row.fps,
            row.frameMs.p95,
            row.submitMs.median,
            row.fencedMs?.median ?? '-',
            row.calls.median,
            row.refreshes,
          )
          assert.deepEqual(errors, [])
          assert.ok(row.calls.median > 0)
          if (!stepMs) assert.deepEqual(row.refreshes, { sky: 0, rooms: 0, mirror: 0 })
          if (sun.eclipse && middle === peak) {
            assert.ok(row.totalFrames > 0)
            assert.equal(row.totalFrames < row.frames, !!stepMs)
          } else assert.equal(row.obscuration[1], 0)
          pair.push(row)
        }
        assert.deepEqual(pair[0].cameraPose, pair[1].cameraPose)
        report.rows.push(...pair)
        writeFileSync(out + '/results.json', JSON.stringify(report, null, 2) + '\n')
      }
    }
  },
  { viewport, deviceScaleFactor: 1 },
)
