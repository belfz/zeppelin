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
    function lookup(l, b, channel) {
      const x = w * (0.5 - l / 360) - 0.5
      const y = h * 0.5 - (w * b) / 360 - 0.5
      const cell = (u, v) => field[4 * (v * w + ((u + w) % w)) + channel] / 255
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
      return [0, 1, 2].map((c) => (rgba[c] + rgba[c + 4] + rgba[c + 8] + rgba[c + 12]) / 4)
    }
    function signal(delta = 0) {
      const rise = Math.round(
        0.5 *
          gl.drawingBufferHeight *
          camera.projectionMatrix.elements[5] *
          Math.tan((delta * Math.PI) / 180),
      )
      const zero = sample(black, rise)
      const subtract = (v, i) => v - zero[i]
      const whiteRise = sample(white, rise).map(subtract)
      const rgb = sample(original, rise).map(subtract)
      const mean = ([r, g, b]) => (r + g + b) / 3
      return { seen: mean(rgb), full: mean(whiteRise), rgb, whiteRise }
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
        const { rgb, full, whiteRise } = signal(el - pitch)
        const expected = rgb.map((_, c) => lookup(l, b, c))
        const seen = rgb.map((v, c) => v / whiteRise[c])
        rays.push({
          watch: i,
          l,
          b,
          az,
          el,
          expected,
          seen,
          full,
          error: Math.max(...expected.map((v, c) => Math.abs(v - seen[c]))),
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
    // At 7× with the point stars hidden, isolate the narrow dust lanes
    // around Cygnus. A smooth map can still pass every centring check.
    const side = 256
    const patch = new Uint8Array(4 * side * side)
    gl.readPixels(
      (gl.drawingBufferWidth - side) / 2,
      (gl.drawingBufferHeight - side) / 2,
      side,
      side,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      patch,
    )
    const grey = (i) => (patch[i] + 2 * patch[i + 1] + patch[i + 2]) / 4
    const d = 8
    let power = 0
    for (let y = 0; y < side; y++)
      for (let x = d; x < side - d; x++) {
        const i = 4 * (y * side + x)
        const baseline = (grey(i - 4 * d) + grey(i + 4 * d)) / 2
        power += (grey(i) - baseline) ** 2
      }
    const detail = Math.sqrt(power / (side * (side - 2 * d)))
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
    return { rays, turn, detail, light, instant, disc, other }
  })
  output('galactic.json', JSON.stringify(report, null, 2))
  const {
    rays,
    turn,
    detail,
    light: [clear, moon, dusk],
    instant,
    disc,
    other,
  } = report
  const max = Math.max(...rays.map((r) => r.error))
  console.log(
    'Diffuse light at',
    rays.length,
    'rays, maximum RGB residual',
    max.toFixed(4),
    'dust contrast at 7×',
    detail.toFixed(2),
    'clear / moon / dusk',
    [clear, moon, dusk].map((s) => s.seen.toFixed(2)).join(' / '),
  )
  assert.equal(rays.length, 41)
  assert.ok(detail > 0.7, 'Faint structure lost in field glasses, local RMS ' + detail)
  for (const ray of rays) assert.ok(ray.full > 20 && ray.error < 0.09, JSON.stringify(ray))
  // Both blue and warm star clouds must reach the screen. A monochrome
  // replacement would otherwise agree with its own source at every ray.
  const colour = rays.map(({ seen: [r, , b] }) => r - b)
  assert.ok(Math.max(...colour) > 0.08 && Math.min(...colour) < -0.08)
  assert.ok(Math.max(...turn) - Math.min(...turn) < 3 && turn[0] > 18)
  assert.ok(clear.seen > 25 && moon.seen < 0.15 * clear.seen && dusk.full === 0)
  assert.ok(Math.abs(instant.seen / instant.full - clear.seen / clear.full) < 0.02)
  assert.equal(disc.full, 0)
  assert.ok(other.seen > 8)
}
