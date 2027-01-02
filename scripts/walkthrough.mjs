import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { review } from './review.mjs'
import { stops } from '../src/walk.js'
import { arrivals } from '../src/boarding.js'

// The free cabin shortcut uses the exported door station at full precision.
const { doors } = JSON.parse(readFileSync('public/deck.json'))
const destinations = {
  ...stops,
  ...arrivals,
  'Cabin 01': [doors.find((d) => d.number === 1).station, ...stops['Cabin 01'].slice(1)],
}

// Render a frame twice with identical lighting and transforms. Compare the
// instanced colour pass to the individual fittings retained for the mirrors.
function compare() {
  const { camera, renderer, ship } = window.lounge
  const scene = ship.parent
  const originals = scene.children.find(n => n.children.some(c => c.name === 'Room_01_washstand'))
  const batches = ship.children.filter(n => n.name.startsWith('Cabin fittings '))
  const canvas = renderer.domElement
  const copy = document.createElement('canvas')
  copy.width = canvas.width
  copy.height = canvas.height
  const ctx = copy.getContext('2d', { willReadFrequently: true })
  function render() {
    renderer.render(scene, camera)
    ctx.drawImage(canvas, 0, 0)
    return ctx.getImageData(0, 0, copy.width, copy.height).data
  }
  const after = render()
  const draws = renderer.info.render.calls
  originals.matrix.copy(ship.matrixWorld)
  originals.matrixWorldNeedsUpdate = true
  originals.visible = true
  for (const batch of batches) batch.visible = false
  const before = render()
  originals.visible = false
  for (const batch of batches) batch.visible = true
  let changed = 0
  for (let i = 0; i < before.length; i += 4) {
    for (let channel = i; channel < i + 3; channel++) {
      if (Math.abs(before[channel] - after[channel]) <= 8) continue
      changed++
      break
    }
  }
  return { before: renderer.info.render.calls, draws, changed }
}

await review('walkthrough', async (page, out) => {
  const session = await page.context().newCDPSession(page)
  const report = { comparisons: {}, laps: [] }
  // The baseline harness hides UI to take photos. Restore it for actual clicks.
  await page.addStyleTag({ content: 'body > main {display:block!important}' })
  const location = page.locator('#location span')
  const pose = () => page.evaluate(() => {
    const { x, y, yaw, pitch } = window.lounge.walk
    return [x, y, yaw, pitch]
  })
  for (const name of ['Pilots’ cabin', 'Promenade', 'Cargo hold', 'Aft gallery']) {
    await page.keyboard.press('2')
    const pin = page.locator('.pin').filter({ hasText: name })
    await pin.click({ timeout: 5000 })
    assert.equal(await location.textContent(), name)
    assert.deepEqual(await pose(), stops[name])
  }
  for (const [name, stop] of Object.entries(destinations)) {
    await page.keyboard.press('Escape')
    await page.click('#location')
    await page.locator('#list button').filter({hasText: name}).click()
    await page.waitForFunction(n => document.querySelector('#location span').textContent === n, name, {timeout: 3000})
    assert.deepEqual(await pose(), stop.slice(0, 4))
  }
  console.log('All four pins and', Object.keys(destinations).length, 'room arrivals passed.')
  await page.keyboard.press('Escape')
  await page.evaluate(() => {
    const { walk, lighting } = window.lounge
    walk.go('Cabin 01')
    walk.turn(.36, .12)
    lighting.update({ automatic: true })
  })
  const previous = await pose()
  await page.keyboard.press('1')
  await page.keyboard.press('2')
  await page.keyboard.press('Shift+Digit3')
  assert.deepEqual(await pose(), previous)
  const frame = () => page.evaluate(() => new Promise(requestAnimationFrame))
  await page.keyboard.press('Escape')
  await page.addStyleTag({ content: 'body > main {display:none!important}' })
  for (const name of ['Promenade', 'Cabins', 'Cabin 01', 'Bathrooms', 'Dining room', 'Cargo hold', 'Aft gallery', 'Cutaway', 'Glazing']) {
    if (name === 'Cutaway') await page.keyboard.press('2')
    else if (name === 'Glazing') {
      await page.keyboard.press('1')
      await page.evaluate(() => {
        const { controls, camera } = window.lounge
        controls.minDistance = 1
        controls.target.set(-46, -14.6, 7)
        camera.position.set(-46, -14.3, 35)
        controls.update()
      })
    } else await page.evaluate(n => { window.lounge.walk.go(n) }, name)
    await frame()
    await frame()
    const result = await page.evaluate(compare)
    console.log(name, result)
    report.comparisons[name] = result
    assert.ok(result.changed < 100, 'Inspect visible changes in ' + name)
    if (name === 'Cutaway' || name === 'Glazing')
      await page.screenshot({path: out + '/' + name + '.jpg', quality: 92})
  }
  assert.ok(report.comparisons.Promenade.draws < report.comparisons.Promenade.before)
  await page.keyboard.press('3')
  for (let lap = 0; lap < 6; lap++) {
    // One warm-up lap. Use the actual room transitions and simulation, but
    // step the long flight legs between key poses to keep this test short.
    const timings = await page.evaluate(async (names) => {
      const { walk, flight: f, renderer } = window.lounge
      const next = () => new Promise(requestAnimationFrame)
      const times = []
      const areas = {}
      let last = await next()
      for (const name of names) {
        walk.go(name)
        for (let i = 0; i < 30; i++) {
          const t = await next()
          times.push(t - last)
          last = t
        }
        areas[name] = [renderer.info.render.calls, renderer.info.render.triangles]
      }
      document.querySelector('#ladder').click()
      if (f.phase !== 'launch') throw Error('Boarding failed')
      for (const dt of [5, 2, 3]) {
        f.update(dt)
        await next()
      }
      f.command('return')
      for (let i = 0; i < 600 && f.phase === 'flying'; i++)
        f.update(.1, {brake: f.linedUp && f.astern < 70})
      if (f.phase !== 'recover') throw Error('Recovery failed')
      await next()
      f.update(8.35 - f.time)
      for (let i = 0; i < 60 && f.active; i++) await next()
      if (!walk.active || f.active) throw Error('Failed to return to Scout bay')
      times.sort((a,b) => a - b)
      return { areas, ms: [.5, .95, .99].map(p => +times[Math.floor(p * times.length)].toFixed(2)) }
    }, Object.keys(destinations).filter(n => n !== 'Scout bay').concat('Scout bay'))
    await session.send('HeapProfiler.collectGarbage')
    const { usedSize } = await session.send('Runtime.getHeapUsage')
    const memory = await page.evaluate(() => {
      const { info } = window.lounge.renderer
      return { ...info.memory, programs: info.programs.length }
    })
    const record = { lap, ms: timings.ms, ...memory, heapMiB: +(usedSize / 1048576).toFixed(2) }
    console.log(record)
    report.laps.push(record)
    report.areas = timings.areas
  }
  writeFileSync(out + '/results.json', JSON.stringify(report, null, 2) + '\n')
  for (const key of ['textures', 'geometries', 'programs'])
    assert.equal(report.laps.at(-1)[key], report.laps[1][key], key)
}, { viewport: { width: 1440, height: 900 } })
