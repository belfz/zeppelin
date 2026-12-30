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
  return { ...ui, loadFlight }
}
