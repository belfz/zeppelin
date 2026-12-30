import { captain } from './captain-fixture.mjs'
import { record } from './drop-fixture.mjs'

// Import through the same file validation and cockpit restoration as the
// portable game. A save is never injected into the live simulation.
export async function pilot(page, out, errors) {
  const ui = await captain(page, out, errors)
  await ui.press('1')
  await ui.click('#sail')
  async function loadFlight(r) {
    const active = await page.evaluate(() => !!lounge.passage.trip)
    if (active) await ui.click('#halt')
    await ui.action('files')
    const data = record(r)
    await page.setInputFiles('#trip-import', {
      name: 'approach.json',
      mimeType: 'application/json',
      buffer: Buffer.from(data),
    })
    if (active) await ui.action('open-record')
    await page.waitForFunction(
      () => lounge.passage.trip?.helm && !document.querySelector('#logbook[open]'),
    )
  }
  async function walkToCrane() {
    async function hold(key, until, timeout = 5000) {
      await page.keyboard.down(key)
      try {
        await page.waitForFunction(until, null, { timeout })
      } catch (error) {
        console.error(
          'On foot',
          await page.evaluate(() => {
            const { x, y, yaw, level, onBridge, ladderAction } = lounge.walk
            return { x, y, yaw, level, onBridge, ladderAction }
          }),
        )
        throw error
      } finally {
        await page.keyboard.up(key)
      }
    }
    await ui.press('e')
    await hold('s', () => !!lounge.walk.ladderAction)
    await ui.press('e')
    await page.waitForFunction(() => !lounge.walk.onBridge && !lounge.walk.climb)
    await page.keyboard.down('Shift')
    try {
      await hold('w', () => lounge.walk.x >= 123.76, 26500)
    } finally {
      await page.keyboard.up('Shift')
    }
    await hold('a', () => lounge.walk.y >= 2.6)
    await page.locator('#ladder').filter({ hasText: 'Parachute crane' }).waitFor()
  }
  return { ...ui, loadFlight, walkToCrane }
}
