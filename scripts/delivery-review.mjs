import assert from 'node:assert/strict'
import { review } from './review.mjs'

await review('delivery', async (page, out, errors) => {
  page.on('pageerror', (e) => console.log(e.stack))
  page.on('console', (e) => {
    if (e.type() === 'error') console.log(e.text().slice(-800))
  })
  await page.evaluate(() =>
    [...document.querySelectorAll('style')]
      .find((el) => el.textContent.includes('body > :not(canvas)'))
      .remove(),
  )
  const shot = async (label) => {
    await page.waitForTimeout(380)
    await page.screenshot({ path: out + '/' + label + '.jpg', quality: 92 })
    console.log(label)
  }
  const action = (name) => page.click('[data-action=' + name + ']', { timeout: 4500 })
  const press = (key) => page.keyboard.press(key)
  const orbit = ([x, y, z], target = [0, 0, 0]) =>
    page.evaluate(
      ({ x, y, z, target }) => {
        const { controls, camera } = lounge
        controls.target.fromArray(target)
        camera.position.set(x, y, z)
        controls.update()
      },
      { x, y, z, target },
    )
  const advance = (seconds) =>
    page.evaluate((s) => {
      const r = lounge.passage.trip
      r.advance(s, (dt, v) => r.step(dt, v, {}))
      r.clock.disconnect()
    }, seconds)
  await press('1')
  await page.click('#sail')
  await action('freight')
  await shot('offer')
  await action('close')
  await shot('jetty')
  await orbit([-181, 9, 38], [-125, -6, 0])
  await shot('pin')
  await press('t')
  await action('accept')
  await shot('moored')
  assert.equal(await page.evaluate(() => lounge.passage.trip.job.manifest.length), 1)
  await press('k')
  await shot('ready')
  await press('k')
  await shot('cast')
  await advance(19)
  await shot('turning')
  await advance(21)
  await page.waitForFunction(() => lounge.passage.trip.phase === 'cruise', null, { timeout: 5000 })
  await shot('clear')
  assert.equal(errors.length, 0)
})
