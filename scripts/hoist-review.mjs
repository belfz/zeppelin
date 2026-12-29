import { review } from './review.mjs'
import assert from 'node:assert/strict'
await review('hoist', async (page, out, errors) => {
  page.on('pageerror', (e) => console.log(e.stack))
  page.on('console', (e) => {
    if (e.type() === 'error') console.log(e.text().slice(-800))
  })
  await page.evaluate(() =>
    [...document.querySelectorAll('style')]
      .find((el) => el.textContent.includes('body > :not(canvas)'))
      .remove(),
  )
  const press = (k) => page.keyboard.press(k)
  const shot = async (label) => {
    await page.waitForTimeout(320)
    await page.screenshot({ path: out + '/' + label + '.jpg', quality: 92 })
    console.log(
      label,
      await page.evaluate(() => [
        lounge.passage.handling?.stage,
        lounge.passage.handling?.time,
        lounge.lighting.stats.workBakes,
      ]),
    )
    assert.deepEqual(errors, [])
  }
  const action = (name) => page.click('[data-action=' + name + ']', { timeout: 3500 })
  const use = (name) => page.click('[data-load=' + name + ']', { timeout: 3500 })
  const wait = (stage) =>
    page.waitForFunction((stage) => lounge.passage.handling?.stage === stage, stage, { timeout: 18500 })
  const atTime = (t) =>
    page.waitForFunction((t) => lounge.passage.handling?.time >= t, t, { timeout: 18000 })
  await press('1')
  await page.click('#sail')
  await action('freight')
  await action('accept')
  await shot('hatch')
  await press('e')
  await wait('idle')
  await page.waitForTimeout(490)
  await shot('operate')
  await use('operate')
  await atTime(0.9)
  await press('Escape')
  await page.waitForFunction(() => !lounge.passage.handling)
  assert.equal(await page.evaluate(() => lounge.passage.trip.freight[0].bay), null)
  await press('e')
  await use('operate')
  await atTime(2.6)
  await shot('down')
  await atTime(6.6)
  await shot('lift')
  await wait('raised')
  await shot('sling')
  await press('r')
  await shot('blocked')
  assert.ok(await page.locator('[data-load=operate]').isDisabled())
  await press('r')
  await press('e')
  await atTime(9.4)
  await shot('trolley')
  await atTime(11.45)
  await shot('rollers')
  await atTime(13.45)
  await shot('transit')
  await atTime(16.1)
  await shot('lane')
  await wait('done')
  await shot('bed')
  await wait('idle')
  await shot('stowed')
  await use('S03')
  await use('rotate')
  await use('operate')
  await wait('raised')
  await use('operate')
  await wait('done')
  assert.equal(await page.evaluate(() => lounge.passage.trip.freight[0].bay), 'S03')
  await shot('restowed')
  await press('b')
  await shot('helmed')
  assert.ok(await page.evaluate(() => lounge.passage.trip.helm))
  await press('k')
  await press('k')
  await shot('out')
  await press('p')
  await action('viewer')
  await action('discard')
})
