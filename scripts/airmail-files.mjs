import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { market } from './market-fixture.mjs'

// Import the walkthrough's real files one after another. Each load replaces
// a live game, including an office stop and the two matched Ridge watches.
export async function playFiles(page) {
  const dir = 'docs/parachute/bookmarks'
  const all = readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
  assert.equal(all.length, 9)
  const press = (k) => page.keyboard.press(k)
  const action = (id) => page.click('[data-action=' + id + ']')
  const wait = (selector) => page.waitForSelector(selector, { timeout: 10000 })
  for (const [index, name] of all.entries()) {
    console.log(name)
    if (!index) await page.click('[data-title=load]')
    else {
      await press('p')
      await action('files')
    }
    await page.setInputFiles('#trip-import', dir + '/' + name)
    if (index) await action('open-record')
    if (name.includes('workshop')) {
      await action('market')
      await market(page).inspect('boreas-1')
      await wait('#inspection [data-action=fit]:enabled')
      await action('close')
      await wait('.dispatch-title')
      await action('close')
      await wait('#route-card')
      continue
    }
    await wait('#quadrant')
    if (name.includes('collect')) {
      await wait('#drop-paid')
      assert.equal(await page.locator('#drop-paid').innerText(), '440 ℳ balance')
      await wait('[data-landing=line]:enabled')
      await press('l')
      const invoice = page.locator('.invoice .gross')
      await invoice.waitFor({ timeout: 26000 })
      assert.match(await invoice.innerText(), /Paid in flight.*440 ℳ/s)
      break
    }
    await wait('#drop-inbound')
    if (index >= 4 && index <= 6) {
      const key = page.locator('#drop-inbound [data-field=boreas]')
      // Allow the first instrument frame of the imported flight to replace the previous one.
      await wait('#drop-inbound [data-field=boreas][aria-pressed=' + !name.includes('hand') + ']')
      assert.match(await key.innerText(), name.includes('alpine') ? /Mk I$/ : /Mk II$/)
    }
    if (index === 7) {
      await press('m')
      await wait('.drop-tally')
      const table = await page.locator('.drop-tally').innerText()
      assert.match(table, /180 ℳ/)
      assert.match(table, /Outside circle by 1\.1 cm\s+0 ℳ/)
      await press('m')
    }
  }
  console.log(
    'All nine practice files resumed. Verified 440 ℳ paid in flight and reconciled at the airport.',
  )
}
