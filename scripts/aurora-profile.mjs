import { review } from './review.mjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// Fixed, paused night in the instrumented build. Use the same main, probe,
// exposure and occlusion paths as play, with a reproducible shutter time.
const viewport = { width: 1440, height: 900 }
const utc = '1936-06-18T23:10:00Z'

async function registration(utc) {
  const { T, ship, renderer, voyage, aurora } = lounge
  const frame = () => new Promise(requestAnimationFrame)
  voyage.rate = 0
  voyage.setTime(Date.parse(utc))
  aurora.sandboxSeed = 700
  aurora.sandboxTime = 0
  aurora.chance = 100
  aurora.fade = 1
  document.querySelector('[data-mode=exterior]').click()
  await frame()
  const scene = ship.parent
  let dome
  scene.traverse((o) => {
    if (o.isMesh && o.material.uniforms?.aurora) dome = o
  })
  const width = 320,
    height = 160
  const target = new T.WebGLRenderTarget(width, height, { colorSpace: T.SRGBColorSpace })
  const camera = new T.PerspectiveCamera(54, 2, 0.1, 1650)
  async function sample(heading, pitch, roll) {
    voyage.setObserver({ ...voyage.observer, heading, pitch, roll })
    await frame()
    await frame()
    // Look at the same patch of northern sky in ship coordinates. Isolate
    // the actual dome and star field from the very different silhouettes.
    const sky = dome.parent
    camera.position.copy(sky.position)
    const a = (heading * Math.PI) / 180
    camera.lookAt(camera.position.clone().add(new T.Vector3(-Math.cos(a), 0.44, Math.sin(a))))
    camera.quaternion.premultiply(
      new T.Quaternion().setFromEuler(new T.Euler((roll * Math.PI) / 180, 0, (pitch * Math.PI) / 180)),
    )
    const data = new Uint8Array(width * height * 4)
    renderer.setRenderTarget(target)
    renderer.render(sky, camera)
    renderer.readRenderTargetPixels(target, 0, 0, width, height, data)
    renderer.setRenderTarget(null)
    return data
  }
  const north = await sample(0, 0, 0)
  const difference = (other) =>
    north.reduce((sum, c, i) => sum + Math.abs(c - other[i]), 0) / (width * height * 3)
  const errors = []
  for (const [heading, pitch, roll] of [
    [75, 0, 0],
    [122, 8, 7],
    [242, 0, -12],
    [359, -7, 14],
  ]) {
    errors.push({ heading, pitch, roll, meanError: difference(await sample(heading, pitch, roll)) })
  }
  aurora.chance = aurora.fade = 0
  const contrast = difference(await sample(0, 0, 0))
  target.dispose()
  const gl = renderer.getContext()
  const gpu = gl.getParameter(
    gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
  )
  return { errors, contrast, gpu, version: navigator.userAgent }
}

async function timed(view) {
  const { renderer, aurora, voyage, walk, controls, camera, lighting } = lounge
  const frame = () => new Promise(requestAnimationFrame)
  const windowView = view === 'window'
  const mode = windowView ? 'interior' : view
  voyage.setObserver({ ...voyage.observer, heading: 232, roll: 0, pitch: 0 })
  document.querySelector('[data-mode=' + mode + ']').click()
  if (windowView) walk.go('Starboard window')
  else {
    controls.enableDamping = false
    camera.position.setFromSphericalCoords(266, Math.PI / 2 + 0.24, -0.75)
    controls.update()
  }
  const gl = renderer.getContext()
  const pixel = new Uint8Array(4)
  const rows = []
  const dist = (samples) => {
    samples.sort((a, b) => a - b)
    const at = (q) => Number(samples[Math.ceil(q * samples.length) - 1].toFixed(2))
    return { median: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) }
  }
  renderer.info.autoReset = false
  for (const enabled of [false, true, true, false]) {
    aurora.fade = Number(enabled)
    aurora.chance = enabled ? 100 : 0
    aurora.sandboxTime = 0
    for (let i = 0; i < 32; i++) await frame()
    const stores = { ...renderer.info.memory, shaders: renderer.info.programs.length }
    const deltas = [],
      costs = [],
      calls = []
    let start,
      synced = false
    const probes = lighting.stats.sky
    lounge.beginRender = () => {
      renderer.info.reset()
      start = performance.now()
    }
    lounge.endRender = () => {
      if (synced) {
        // A separate diagnostic pass with a GPU fence. This includes the
        // readback itself and is deliberately excluded from frame intervals.
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
        costs.push(performance.now() - start)
      } else calls.push(renderer.info.render.calls)
    }
    let previous = await frame()
    for (let i = 0; i < 152; i++) {
      aurora.sandboxTime += 1 / 60
      const now = await frame()
      deltas.push(now - previous)
      previous = now
    }
    synced = true
    for (let i = 0; i < 48; i++) {
      aurora.sandboxTime += 1 / 60
      await frame()
    }
    delete lounge.beginRender
    delete lounge.endRender
    rows.push({
      view,
      enabled,
      frames: deltas.length,
      fps: +((1000 * deltas.length) / deltas.reduce((a, b) => a + b)).toFixed(1),
      frameMs: dist(deltas),
      fencedMs: dist(costs),
      calls: dist(calls),
      stores,
      skyRefreshes: lighting.stats.sky - probes,
    })
  }
  renderer.info.autoReset = true
  return rows
}

await review(
  'aurora/performance',
  async (page, out, errors) => {
    const report = { utc, viewport, ...(await page.evaluate(registration, utc)), rows: [] }
    console.log(
      'Same geographic rays MAE',
      report.errors,
      'Lights on vs off',
      report.contrast,
      report.gpu,
    )
    assert.ok(report.contrast > 8)
    for (const point of report.errors) assert.ok(point.meanError < 0.8)
    for (const view of ['exterior', 'cutaway', 'window']) {
      const rows = await page.evaluate(timed, view)
      for (const row of rows) {
        console.log(
          row.view,
          row.enabled,
          row.fps,
          row.frameMs.p95,
          row.fencedMs.median,
          row.calls.median,
        )
        assert.equal(row.skyRefreshes, 0)
        assert.equal(row.calls.median, rows[0].calls.median)
        assert.deepEqual(row.stores, rows[0].stores)
      }
      assert.deepEqual(errors, [])
      report.rows.push(...rows)
      writeFileSync(out + '/results.json', JSON.stringify(report, null, 2) + '\n')
    }
  },
  { viewport, deviceScaleFactor: 1 },
)
