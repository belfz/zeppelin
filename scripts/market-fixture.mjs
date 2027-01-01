import assert from 'node:assert/strict'
import { itemById } from '../src/passage/catalogue.js'
import { marks } from '../src/passage/readings.js'

// Use the same controls at the freight office, on the receipt and aboard.
// The caller opens the market and can capture the pinned offer before buying.
export function market(page, click = (selector) => page.click(selector)) {
  async function inspect(id) {
    const { category, name } = itemById(id)
    await click('.market [data-category="' + category + '"]')
    await click('#market-panel [data-item="' + id + '"]')
    assert.equal(await page.textContent('#inspection.pinned .part-name'), name)
  }
  async function buy(id, preview) {
    await inspect(id)
    await preview?.()
    await click('#inspection [data-action=fit]')
    // Visible hardware gets a four-second camera shot. Every purchase
    // leaves a receipt pinned to the same part in its original tree.
    const tile = '#market-panel [data-item="' + id + '"][data-state=fitted][aria-pressed=true]'
    await page.waitForSelector('#fitting-reveal', { state: 'hidden', timeout: 15000 })
    await page.waitForSelector(tile + ':focus', { timeout: 15000 })
    const { category, name, price } = itemById(id)
    assert.equal(await page.getAttribute('.families [aria-checked=true]', 'data-category'), category)
    assert.equal(await page.textContent('#inspection.pinned .part-name'), name)
    assert.equal(await page.textContent('#fit-result'), marks(price) + ' paid · Port checkpoint saved')
    assert.equal(await page.locator('#inspection [data-action=fit]').count(), 0)
  }
  return { inspect, buy }
}
