import assert from 'node:assert/strict'

// Sample the actual drawing buffer twice, with and without the catalogue.
// Subtracting the sky avoids counting haze, the Milky Way, or terrain as stars.
export async function starChecks(page, shots, output) {
  const photometry = await page.evaluate((shots) => {
    const { draw, stage, clock, ref, stars, scene, point } = window.dome
    const { renderer, camera, T } = lounge
    const gl = renderer.getContext()
    const rad = Math.PI / 180
    function pixels(x, y, w, h) {
      const buf = new Uint8Array(w * h * 4)
      gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf)
      return buf
    }
    function difference(x, y, w, h) {
      const a = pixels(x, y, w, h)
      const mask = stars.layers.mask
      stars.layers.disableAll()
      renderer.render(scene, camera)
      stars.layers.mask = mask
      const b = pixels(x, y, w, h)
      return a.map((v, i) => Math.max(0, v - b[i]))
    }
    const project = ([az, el]) => {
      const a = (az - clock.observer.heading) * rad
      const r = Math.cos(el * rad)
      const dir = new T.Vector3(-r * Math.cos(a), Math.sin(el * rad), -r * Math.sin(a))
      const uv = dir.multiplyScalar(1090).add(camera.position).project(camera)
      return [((uv.x + 1) * gl.drawingBufferWidth) / 2, ((uv.y + 1) * gl.drawingBufferHeight) / 2]
    }
    function aperture(data, w, cx, cy, radius) {
      let total = 0,
        peak = 0,
        x = 0,
        y = 0
      const redBlue = [0, 0]
      for (let j = Math.floor(cy - radius); j <= cy + radius; j++)
        for (let i = Math.floor(cx - radius); i <= cx + radius; i++) {
          const dx = i + 0.5 - cx,
            dy = j + 0.5 - cy
          if (dx * dx + dy * dy > radius * radius) continue
          const index = (j * w + i) * 4
          const value = (data[index] + 2 * data[index + 1] + data[index + 2]) * 0.25
          total += value
          redBlue[0] += data[index]
          redBlue[1] += data[index + 2]
          x += value * dx
          y += value * dy
          peak = Math.max(peak, value)
        }
      return { peak, total, error: Math.hypot(x, y) / total, redMinusBlue: redBlue[0] - redBlue[1] }
    }
    function group(name, from, to) {
      stage(shots[name], name)
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight
      const data = difference(0, 0, w, h)
      const metrics = {}
      for (const [id, , , bearing] of ref.stars.slice(from, to)) {
        const [x, y] = project(bearing)
        metrics[id] = aperture(data, w, x, y, Math.max(2, 3 * renderer.getPixelRatio()))
      }
      return metrics
    }
    function sweep() {
      stage(shots.dipper, 'dipper')
      const values = []
      const e = Math.ceil(8 * renderer.getPixelRatio())
      for (let i = 0; i < 32; i++) {
        point(40 + i * 0.016, 34 + i * 0.004)
        draw()
        const [x, y] = project(ref.stars[3][3]) // Megrez
        const u = Math.floor(x) - e,
          v = Math.floor(y) - e
        values.push(aperture(difference(u, v, e * 2, e * 2), e * 2, x - u, y - v, e - 0.5).total)
      }
      return 1 - Math.min(...values) / Math.max(...values)
    }
    const scale = document.querySelector('#render-scale')
    const results = {}
    for (const mode of ['auto', 'native', 'retina']) {
      scale.value = mode === 'auto' ? 'auto' : 'native'
      scale.dispatchEvent(new Event('change'))
      if (mode === 'auto') draw(144) // four slow sampling windows
      if (mode === 'retina') renderer.setPixelRatio(2)
      const scaleInfo = (results[mode] = { ratio: renderer.getPixelRatio(), swing: sweep() })
      scaleInfo.points = {
        ...group('dipper', 0, 7),
        ...group('cassiopeia', 7, 12),
        ...group('orion', 12, 15),
        ...group('sisters', 21, 22),
      }
    }
    renderer.setPixelRatio(1)
    camera.zoom = 7
    camera.updateProjectionMatrix()
    results.glasses = group('binoculars', 15, 24)
    // HIP 17900 (V = 6.17) near the Pleiades belongs only to the
    // field-glass extension. Check its actual light at its J2000 position.
    const ra = 3.828758 * 15 * rad
    const dec = 23.711855 * rad
    const faint = new T.Vector3(Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec))
      .applyMatrix3(new T.Matrix3().fromArray(lounge.sky.stars))
      .multiplyScalar(1090)
      .add(camera.position)
      .project(camera)
    const x = ((faint.x + 1) * gl.drawingBufferWidth) / 2
    const y = ((faint.y + 1) * gl.drawingBufferHeight) / 2
    const u = Math.floor(x) - 5
    const v = Math.floor(y) - 5
    draw()
    results.hip17900 = aperture(difference(u, v, 10, 10), 10, x - u, y - v, 3)
    // An actual HYG star at 03h 56m 52s, +22.478° passes behind the
    // waning Moon. A lunar glare fade alone leaves a glowing speck.
    clock.setCalendar(Date.parse('1936-09-07T02:00:00Z'))
    draw()
    const m = lounge.sky.moon
    point(m.azimuth, m.elevation)
    draw()
    const s =
      gl.drawingBufferHeight *
      camera.projectionMatrix.elements[5] *
      Math.tan(rad * m.angularRadius) *
      0.5
    const r = Math.floor(s * 0.6)
    results.occultation = Math.max(
      ...difference(gl.drawingBufferWidth / 2 - r, gl.drawingBufferHeight / 2 - r, 2 * r, 2 * r),
    )
    camera.zoom = 1
    camera.updateProjectionMatrix()
    // Count distinct maxima across the same sky, at matched sidereal times.
    for (const name of ['orion', 'orionMoon', 'orionDusk']) {
      stage(shots[name], name)
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight
      const buf = difference(0, 0, w, h)
      let bright = 0,
        dim = 0
      for (let i = w * 4; i < buf.length - w * 4; i += 4) {
        const p = buf[i + 1]
        if (
          p > 10 &&
          p > buf[i - 3] &&
          p >= buf[i + 5] &&
          p > buf[i + 1 - w * 4] &&
          p >= buf[i + 1 + w * 4]
        ) {
          if (p >= 90) bright++
          else dim++
        }
      }
      results[name] = { dim, bright }
    }
    return results
  }, shots)
  output('stars.json', JSON.stringify(photometry, null, 2))
  const { auto, native, retina, glasses, occultation, orion, orionMoon, orionDusk } = photometry
  console.log('Star checks', orion, orionMoon, orionDusk, occultation)
  for (const { ratio, swing, points } of [auto, native, retina]) {
    console.log(
      ratio,
      '×',
      'swing',
      swing,
      'minimum peak',
      Math.min(...Object.values(points).map((p) => p.peak)),
    )
    assert.ok(swing < 0.1)
    for (const [name, { peak, error }] of Object.entries(points)) {
      assert.ok(peak >= 60, name + ' peak ' + peak)
      assert.ok(error < 1.6 * ratio + 0.3, name + ' centre ' + error)
    }
    assert.ok(points.Dubhe.redMinusBlue > 0 && points.Alkaid.redMinusBlue < 0)
    assert.ok(points.Megrez.total < points.Phecda.total && points.Phecda.total < points.Alioth.total)
  }
  assert.equal(auto.ratio, 0.5)
  assert.equal(native.ratio, 1)
  assert.equal(occultation, 0)
  for (const [name, { peak, error }] of Object.entries(glasses))
    assert.ok(peak > 50 && error < 2, name + ' in glasses')
  assert.ok(photometry.hip17900.peak > 40 && photometry.hip17900.error < 2, 'HIP 17900 in glasses')
  assert.ok(
    orion.dim > orion.bright && orionMoon.dim < 0.6 * orion.dim && orionDusk.dim < 0.6 * orion.dim,
  )
}
