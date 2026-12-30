import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { writeFileSync } from 'node:fs'

await review('passage', async (page, out, errors) => {
  page.on('pageerror', (e) => console.log(e.stack))
  page.on('console', (e) => {
    if (e.type() === 'error') console.error(e.text().slice(-800))
  })
  await page.evaluate(() =>
    [...document.querySelectorAll('style')]
      .find((el) => el.textContent.includes('body > :not(canvas)'))
      .remove(),
  )
  const shot = async (name) => {
    await page.waitForTimeout(330)
    await page.screenshot({ path: out + '/' + name + '.jpg', quality: 92 })
    console.log(name)
  }
  const press = (key) => page.keyboard.press(key)
  const click = (name) => page.locator(name).click({ timeout: 6000 })
  const move = async (key, ms) => {
    await page.keyboard.down(key)
    await page.waitForTimeout(ms)
    await page.keyboard.up(key)
  }
  const at = async (stop) => {
    await click('#location')
    await page.locator('#list button').getByText(stop, { exact: true }).click()
    await press('Tab')
  }
  const reading = () =>
    page.evaluate(() => {
      const { trip: p } = lounge.passage
      return {
        phase: p.phase,
        at: p.realSeconds,
        utc: p.clock.utcMs,
        position: p.ship.s,
        drift: p.ship.t,
        altitude: p.ship.altitude,
        yaw: p.ship.heading,
        speed: p.ship.airspeed,
        range: p.fix.range,
        helm: p.helm,
      }
    })
  await press('1')
  await shot('entry')
  await click('#sail')
  await page.selectOption('#practice-wind', 'crosswind')
  await shot('route')
  await click('[data-action=start]')
  await shot('outbound')
  const start = await reading()
  assert.ok(start.helm)
  await move('a', 550)
  await move('ArrowUp', 250)
  await move('s', 400)
  const manual = await reading()
  assert.ok(manual.yaw < start.yaw && manual.altitude > start.altitude && manual.speed < start.speed)
  await press('v')
  await press('j')
  await press('c')
  await press('t')
  await shot('chart')
  await press('Escape')
  await press('p')
  await shot('pause')
  const paused = await reading()
  await page.waitForTimeout(400)
  assert.deepEqual(await reading(), paused)
  await press('p')
  await press('e')
  await at('Lounge')
  await shot('lounge')
  const away = await reading()
  assert.ok(!away.helm)
  await press('2')
  await shot('cutaway')
  await press('3')
  await at('Forward service')
  await press('e')
  await page.waitForFunction(() => lounge.walk.onBridge && !lounge.walk.climb)
  await move('w', 1050)
  assert.equal(await page.textContent('#ladder span'), 'Take helm')
  await press('e')
  await shot('returned')
  const returned = await reading()
  console.log({ start, manual, away, returned })
  assert.ok(returned.helm && returned.range < away.range - 2000)
  assert.ok(Math.abs(returned.utc - away.utc - (returned.at - away.at) * 20000) < 2)
  assert.equal(errors.length, 0)
  writeFileSync(out + '/walk.json', JSON.stringify({ start, manual, away, returned }, null, 2))

  for (const [s, name] of [
    [2500, 'lake'],
    [151000, 'pass'],
    [295000, 'valley'],
  ]) {
    await page.evaluate((s) => {
      const t = lounge.passage.trip
      const a = t.ship
      Object.assign(a, { s, t: 0, heading: 122, setHeading: 122, altitude: 2050, setAltitude: 2050 })
      t.clock.utcMs = Date.UTC(1936, 5, 1, 4, 30) + Math.round((s * 1000) / 30)
    }, s)
    await press('h')
    await shot(name + '-helm')
    await press('e')
    await at('Starboard window')
    await shot(name + '-window')
    await press('1')
    await page.evaluate(() => {
      lounge.camera.position.set(184, 25, -183)
      lounge.controls.update()
    })
    await shot(name + '-orbit')
  }
  await press('p')
  await click('[data-action=viewer]')
  assert.equal(await page.evaluate(() => lounge.passage.trip), null)
  await click('#sail')
  await click('[data-action=valdora]')
  await page.selectOption('#practice-wind', 'calm')
  await click('[data-action=start]')
  assert.equal((await reading()).yaw, 302)
  await shot('homebound')
  await page.evaluate(() => {
    lounge.passage.trip.ship.s = 1200
  })
  await page.waitForSelector('#logbook[open]', { timeout: 5000 })
  assert.equal((await reading()).phase, 'arrived')
  await shot('arrival')
})
