import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { review } from './review.mjs'

await review('exposure', async (page, output) => {
  await page.evaluate(() => {
    const { lighting, renderer } = window.lounge
    lighting.update({ automatic: true })
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    ctx.canvas.width = 64
    ctx.canvas.height = 40
    window.readLight = () => {
      ctx.drawImage(renderer.domElement, 0, 0, 64, 40)
      const data = ctx.getImageData(0, 0, 64, 40).data
      let sum = 0
      for (let i = 0; i < data.length; i += 4)
        sum += data[i] * 0.213 + data[i + 1] * 0.715 + data[i + 2] * 0.072
      return {
        mean: +(sum / 2560).toFixed(2),
        ev: +Math.log2(renderer.toneMappingExposure).toFixed(4),
        bridgeGain: +lighting.bridgeGain.value.toFixed(4),
      }
    }
  })
  const results = {}
  for (const [name, time] of Object.entries({
    noon: '06-01T11:20',
    twilight: '06-01T20:20',
    night: '03-22T03:00',
  })) {
    await page.evaluate((t) => window.lounge.voyage.setTime(Date.parse('1936-' + t + ':00Z')), time)
    for (const stop of ['Starboard window', 'Cargo hold', 'Pilots’ cabin']) {
      for (const mode of ['fixed', 'adaptive']) {
        const key = name + '-' + stop.split(' ')[0] + '-' + mode
        results[key] = await page.evaluate(
          async ({ stop, mode }) => {
            const {
              walk,
              lighting: { circuits },
            } = window.lounge
            walk.go(stop)
            circuits.setLevel('bridge', 0)
            circuits.setLevel('instruments', 0.24)
            const select = document.querySelector('#adaptation')
            select.value = mode
            select.dispatchEvent(new Event('change'))
            for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame)
            return window.readLight()
          },
          { stop, mode },
        )
        if (mode === 'fixed') assert.equal(results[key].ev, 0)
        if (mode === 'fixed' || name === 'noon' || stop !== 'Pilots’ cabin')
          assert.equal(results[key].bridgeGain, 1)
        else if (name === 'night') assert.ok(results[key].bridgeGain > 1)
        await page.screenshot({ path: output + '/' + key + '.jpg', quality: 92 })
      }
    }
  }
  const route = await page.evaluate(async () => {
    const {
      walk,
      voyage,
      renderer,
      lighting: { circuits },
    } = window.lounge
    voyage.setTime(Date.UTC(1936, 5, 1, 11, 20))
    walk.go('Dining room')
    Object.assign(walk, { x: 66.2, y: 11.0, yaw: 0, pitch: -0.08 })
    const rows = []
    let last = 0,
      maxStep = 0,
      ev = 0
    const start = performance.now()
    const frame = async () => {
      const now = await new Promise(requestAnimationFrame)
      const next = Math.log2(renderer.toneMappingExposure)
      if (rows.length) maxStep = Math.max(maxStep, Math.abs(next - ev))
      ev = next
      if (now - last > 250) {
        last = now
        rows.push({
          ms: Math.round(now - start),
          x: +walk.x.toFixed(2),
          y: +walk.y.toFixed(2),
          ...window.readLight(),
        })
      }
    }
    const wait = async (n) => {
      for (let i = 0; i < n; i++) await frame()
    }
    const move = async (key, axis, until) => {
      walk.keys.add(key)
      while (until(walk[axis])) {
        const old = walk[axis]
        await frame()
        if (walk[axis] === old) throw Error('Stuck at ' + [walk.x, walk.y])
      }
      walk.keys.delete(key)
    }
    await wait(140)
    walk.keys.add('ShiftLeft')
    await move('KeyS', 'y', (y) => y > 0.1)
    walk.yaw = Math.PI / 2
    await move('KeyW', 'x', (x) => x < 111)
    circuits.toggle('cargo')
    await wait(280)
    circuits.toggle('cargo')
    await move('KeyS', 'x', (x) => x > 66.3)
    walk.yaw = 0
    await move('KeyW', 'y', (y) => y < 10.8)
    walk.keys.clear()
    await wait(150)
    return { maxStep, rows }
  })
  assert.ok(route.maxStep < 0.09)
  assert.ok(Math.max(...route.rows.map((r) => r.ev)) > 0.7)
  assert.ok(route.rows.at(-1).ev < -0.2)
  console.log(results, route.maxStep, route.rows.length)
  writeFileSync(output + '/results.json', JSON.stringify({ results, route }, null, 2) + '\n')
})
