import assert from 'node:assert/strict'

// Aim down independent XEphem rays. Compare the diffuse signal at the
// centre of the frame with a black and a white map under the same sky.
// This also tests texture upload, seam handling and north/south orientation.
export async function galacticChecks(page, output) {
  const report = await page.evaluate(() => {
    const { draw, stage, clock, ref, scene, stars, point } = dome
    const { renderer, camera, T } = lounge
    const gl = renderer.getContext()
    const slot = stars.material.uniforms.milkyWay
    const original = slot.value
    const mask = stars.layers.mask
    const chart = document.createElement('canvas')
    const { width: w, height: h } = original.image
    chart.width = w
    chart.height = h
    const ctx = chart.getContext('2d')
    ctx.drawImage(original.image, 0, 0)
    const field = ctx.getImageData(0, 0, w, h).data
    function lookup(l, b) {
      const x = w * (0.5 - l / 360) - 0.5
      const y = h * 0.5 - (w * b) / 360 - 0.5
      const cell = (u, v) => field[4 * (v * w + ((u + w) % w))] / 255
      const u = Math.floor(x),
        v = Math.floor(y)
      const row = (j) => cell(u, j) * (1 + u - x) + cell(u + 1, j) * (x - u)
      return row(v) * (1 + v - y) + row(v + 1) * (y - v)
    }
    const solid = (v) => {
      const t = new T.DataTexture(new Uint8Array([v, v, v, 255]), 1, 1)
      t.needsUpdate = true
      return t
    }
    const black = solid(0),
      white = solid(255),
      rgba = new Uint8Array(16)
    function sample(map, rise) {
      slot.value = map
      renderer.render(scene, camera)
      gl.readPixels(
        gl.drawingBufferWidth / 2 - 1,
        gl.drawingBufferHeight / 2 - 1 + rise,
        2,
        2,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        rgba,
      )
      return rgba.reduce((s, v, i) => s + (i % 4 === 3 ? 0 : v), 0) / 12
    }
    function signal(delta = 0) {
      const rise = Math.round(
        0.5 *
          gl.drawingBufferHeight *
          camera.projectionMatrix.elements[5] *
          Math.tan((delta * Math.PI) / 180),
      )
      const zero = sample(black, rise)
      const full = sample(white, rise) - zero
      const seen = sample(original, rise) - zero
      return { seen, full }
    }
    const rays = []
    stars.layers.disableAll()
    const checks = ref.plane.map(([l, ...data]) => [[l, 0], ...data]).concat(ref.band)
    for (let i = 0; i < 5; i++) {
      for (const [[l, b], , ...views] of checks) {
        const [az, el] = views[i]
        if (el < 22) continue
        // The walking camera stops at 1.49 rad. Observe the zenith a few rows above centre.
        const pitch = Math.min(el, 84)
        const port = az > 90 && az < 270
        stage([i, az, pitch, port ? 85 : 31, port ? -34 : 43, 270], 'clear')
        const { seen, full } = signal(el - pitch)
        const expected = lookup(l, b)
        rays.push({
          watch: i,
          l,
          b,
          az,
          el,
          expected,
          seen,
          full,
          error: Math.abs(expected - seen / full),
        })
      }
    }
    // Move the ship under a fixed Cygnus ray, including a change of optics.
    const [az, el] = ref.band.find(([[l]]) => l === 73)[2]
    const turn = []
    for (const heading of [10, 65, 125, 170, 205]) {
      camera.zoom = heading === 205 ? 7 : 1
      camera.updateProjectionMatrix()
      stage([0, az, el, -34, 44, heading], 'clear')
      turn.push(signal().seen)
    }
    camera.zoom = 1
    camera.updateProjectionMatrix()
    const light = []
    for (const i of [0, 5, 7]) {
      stage([i, 177, 36, -34, 44, 177], 'clear')
      light.push(signal())
    }
    // Edit the stopped clock in place. The first new frame must respond.
    clock.setCalendar(Date.parse(ref.watches[0][0]))
    draw()
    const instant = signal()
    stage([5, 172, 20, -34, 44, 172], 'clear')
    point(lounge.sky.moon.azimuth, lounge.sky.moon.elevation)
    draw()
    const disc = signal()
    const [utc, latitude, longitude, altitude] = ref.watches[4]
    clock.setCalendar(Date.parse(utc))
    clock.setObserver({ latitude, longitude, altitude, heading: 175 })
    const [a, e] = ref.plane[0][6]
    point(a, e)
    draw()
    const other = signal()
    stars.layers.mask = mask
    white.dispose()
    black.dispose()
    draw()
    return { rays, turn, light, instant, disc, other }
  })
  output('galactic.json', JSON.stringify(report, null, 2))
  const {
    rays,
    turn,
    light: [clear, moon, dusk],
    instant,
    disc,
    other,
  } = report
  const max = Math.max(...rays.map((r) => r.error))
  console.log(
    'Diffuse checks',
    rays.length,
    'rays, maximum residual',
    max,
    turn,
    clear,
    moon,
    dusk,
    disc,
    instant,
    other,
  )
  assert.equal(rays.length, 41)
  for (const ray of rays) assert.ok(ray.full > 20 && ray.error < 0.09, JSON.stringify(ray))
  assert.ok(Math.max(...turn) - Math.min(...turn) < 3 && turn[0] > 18)
  assert.ok(clear.seen > 25 && moon.seen < 0.15 * clear.seen && dusk.full === 0)
  assert.ok(Math.abs(instant.seen / instant.full - clear.seen / clear.full) < 0.02)
  assert.equal(disc.full, 0)
  assert.ok(other.seen > 8)
}
