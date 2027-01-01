import assert from 'node:assert/strict'
import { itemById } from '../src/passage/catalogue.js'
import { marks } from '../src/passage/readings.js'

// Use the same controls at the freight office, on the receipt and aboard.
// The caller opens the market and can capture the pinned offer before buying.
export function market(page, click = (selector) => page.click(selector)) {
  async function inspect(id) {
    const { category, name } = itemById(id)
    await click('#market-tab')
    await click('.market [data-category="' + category + '"]')
    await click('#market-panel [data-item="' + id + '"]')
    assert.equal(await page.textContent('#inspection.pinned .part-name'), name)
  }
  async function buy(id, preview) {
    await inspect(id)
    await preview?.()
    await click('#inspection [data-action=fit]')
    // Visible hardware gets a four-second camera shot. Other purchases
    // reach Equipped immediately, without a reveal to dismiss.
    await page.waitForSelector('#equipped-panel [data-item="' + id + '"][aria-pressed=true]', {
      timeout: 15000,
    })
    await page.waitForSelector('#fitting-reveal', { state: 'hidden', timeout: 15000 })
    const { name, price } = itemById(id)
    assert.equal(await page.textContent('#inspection.pinned .part-name'), name)
    assert.equal(await page.textContent('#fit-result'), marks(price) + ' paid · Port checkpoint saved')
    assert.equal(await page.locator('#inspection [data-action=fit]').count(), 0)
  }
  return { inspect, buy }
}
