import assert from 'node:assert/strict'
import { sample } from './scenery-paths.mjs'

// Press the actual B key and let the normal 7x optical animation run.
// Include the first turn and both transitions. Never read a framebuffer
// during the sample. STILLS=1 adds a separate inspection afterwards.
export async function glasses(page, port, views, out) {
  const tests = []
  for (const id of views) {
    const poses = Array.from({ length: 240 }, (_, i) => sample(id, i / 239, port))
    if (id === 'scope') for (const p of poses) p.fov = 69
    await page.evaluate((poses) => {
      const w = lounge
      const sizes = new Set(),
        calls = [],
        triangles = [],
        times = [],
        zoom = []
      let index = 0
      w.lens = { calls, triangles, zoom, times }
      function present(t) {
        const { camera, renderer } = w
        if (index) {
          times.push(t)
          sizes.add(renderer.domElement.width + 'x' + renderer.domElement.height)
          zoom.push(camera.zoom)
          calls.push(renderer.info.render.calls)
          triangles.push(renderer.info.render.triangles)
        }
        if (index === poses.length) {
          w.lens.sizes = [...sizes]
          return
        }
        w.setPose(poses[index++])
        requestAnimationFrame(present)
      }
      requestAnimationFrame(present)
    }, poses)
    const toggle = async (i, power) => {
      await page.waitForFunction((i) => lounge.lens.zoom.length >= i, i)
      await page.keyboard.press('b')
      await page.waitForFunction(
        (n) =>
          lounge.camera.zoom === n && document.querySelector('#binoculars').hidden === (n === 1),
        power,
        { timeout: 3500 },
      )
    }
    await toggle(21, 7)
    await toggle(162, 1)
    await page.waitForFunction(() => lounge.lens.sizes)
    const { calls, triangles, times, zoom, sizes } = await page.evaluate(() => lounge.lens)
    assert.equal(zoom.length, 240)
    assert.ok(zoom.includes(7) && zoom.some((k) => k > 1 && k < 7))
    assert.equal(zoom.at(-1), 1)
    const dist = (a) =>
      [0.5, 0.95, 0.99, 1].map(
        (q) => +a.sort((a, b) => a - b)[Math.ceil(a.length * q) - 1].toFixed(2),
      )
    const intervals = times.slice(1).map((t, i) => t - times[i])
    const r = {
      id,
      frames: intervals.length,
      sizes,
      ms: dist(intervals),
      over50: intervals.filter((t) => t > 50.01).length,
      calls: dist(calls),
      triangles: dist(triangles),
    }
    tests.push(r)
    console.log(id, r.ms, r.over50, r.sizes)
    if (process.env.STILLS) {
      await page.evaluate((p) => lounge.setPose(p), poses[110])
      await toggle(0, 7)
      await page.screenshot({ path: out + '/' + port + '-' + id + '.jpg', quality: 92 })
      await toggle(0, 1)
    }
  }
  return tests
}
