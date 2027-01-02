import assert from 'node:assert/strict'
import { crane } from './crane-fixture.mjs'

// Operate the real desk. Only pads flagged for this visit may be lifted.
// The instrumented reviews can advance the yard winch between inputs.
const desk = '#loading-desk.receiving[open]'

// Sample on each animation frame. The sling release lasts only 380 ms,
// shorter than a selector retry interval, and can happen with the HUD hidden.
export async function waitForStroke(page, label) {
  await page.waitForFunction(
    (label) => document.querySelector('#loading-desk [role=status] strong')?.textContent === label,
    label,
    { timeout: 14000 },
  )
}

export async function openYard(page, { touch = false } = {}) {
  const unload = page.locator('#quay', { hasText: 'Unload' })
  await unload.waitFor({ timeout: 42000 })
  if (touch) await unload.tap()
  else await page.keyboard.press('k')
  await page.waitForSelector('#ladder:visible')
  if (touch) await page.tap('#ladder')
  else await page.keyboard.press('e')
  await page.waitForSelector(desk + ' [data-pad=S04].receiver', { state: 'attached' })
}

export async function lowerOne(page, { touch = false, advance } = {}) {
  const hook = crane(page, touch, advance)
  const due = page.locator(desk + ' [data-pad].due')
  const count = await due.count()
  assert.ok(count > 0)
  if (!(await page.locator(desk + ' .active.due').count()))
    await hook.travel(await due.first().getAttribute('data-pad'))
  await hook.raise()
  await hook.travel('S04')
  if (await page.locator('[data-pad=S04].wrong').count()) await hook.turn()
  await page.waitForSelector('[data-pad=S04].active.ok', { state: 'attached' })
  await hook.operate()
  if (advance) await advance(6)
  if (count === 1) await page.locator(desk).waitFor({ state: 'hidden', timeout: 16000 })
  else {
    await page.waitForSelector(desk + ' [data-load=operate]:visible', { timeout: 16000 })
    assert.equal(await due.count(), count - 1)
  }
  return count - 1
}

export async function unloadAtMast(page, options) {
  await openYard(page, options)
  const count = await page.locator(desk + ' .due').count()
  assert.ok(count > 0)
  for (let i = 0; i < count; i++) await lowerOne(page, options)
}
