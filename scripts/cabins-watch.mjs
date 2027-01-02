import { storageKey } from '../src/save-file.js'
import assert from 'node:assert/strict'
import { inspectRooms } from './night-rooms.mjs'

const x = 68 + 11 / 6
const wc = 68 + (5 * 11) / 6
const inside = [x - 0.45, -2.14, 2.77, -0.29]
const fromAisle = [x - 0.15, 0.6, 3.1, -0.3]
const door = [x - 0.07, -3.54, 0.12, -0.36]
const port = [x + 0.33, -3.86, 1.66, -0.16]
const bath = [wc - 0.76, -2.16, 2.24, -0.23]
const reflection = [wc + 0.18, -4.76, 0.76, -0.105]
const mirror = [wc + 0.53, -3.27, Math.PI / 2, -0.115]
const shower = [wc + 0.45, -4.69, -1.66, -0.19]
const corridor = [67.3, 0, Math.PI / 2, -0.22]
const lamp = { 'cabin-01': 0 }
const bathOff = { 'cabin-05': 0 }
const unlit = { aisle: 0 }
const dark = { lamps: lamp, shutters: { 1: 0 } }
const scenes = {
  corridor: { pose: corridor, publish: true },
  darkAisle: {
    pose: corridor,
    lamps: unlit,
    shutters: { 1: 1, 4: 1, 5: 1, 8: 1, 9: 1, 12: 1 },
    publish: true,
  },
  lit: { pose: inside, publish: true },
  inOpen: { pose: door, lamps: lamp, shutters: { 1: 1 }, publish: true },
  inPart: { pose: door, lamps: lamp, shutters: { 1: 0.52 }, publish: true },
  inClosed: { pose: door, ...dark, publish: true },
  inLatched: { pose: door, lamps: lamp, shutters: { 1: -0.24 } },
  outside: { pose: fromAisle, lamps: lamp, shutters: { 1: 1 }, publish: true },
  outsideHalf: { pose: fromAisle, lamps: lamp, shutters: { 1: 0.56 } },
  outsideClosed: { pose: fromAisle, ...dark },
  aisleOpen: { pose: fromAisle, lamps: unlit, shutters: { 1: 1 } },
  aislePart: { pose: fromAisle, lamps: unlit, shutters: { 1: 0.55 } },
  aisleClosed: { pose: fromAisle, lamps: unlit, shutters: { 1: 0 } },
  basin: { pose: port, publish: true },
  basinOff: { pose: port, ...dark },
  sleeping: { pose: inside, ...dark },
  mirrorUnlit: { pose: reflection, lamps: bathOff, shutters: { 5: -0.24 } },
  moon: { pose: inside, ...dark, time: 'moon', heading: 284, publish: true },
  dusk: { pose: inside, ...dark, time: 'dusk', publish: true },
  day: { pose: inside, ...dark, time: 'day', publish: true },
  bath: { pose: bath, publish: true },
  wc: { pose: [wc - 0.1, -4.26, 1.98, -0.41] },
  shower: { pose: shower, publish: true },
  six: { pose: [wc - 0.76, 2.16, Math.PI - 2.24, -0.23] },
  mirror: { pose: mirror, publish: true },
  reflectedOpen: { pose: reflection, lamps: bathOff, shutters: { 5: 1 }, publish: true },
  reflectedClosed: { pose: reflection, lamps: bathOff, shutters: { 5: 0 }, publish: true },
  near: { pose: inside, lamps: lamp, shutters: { 1: 1 } },
  opposite: { pose: inside, lamps: lamp, shutters: { 2: 1, 3: 1 } },
  darkHandle: { pose: door, lamps: lamp, shutters: { 1: -0.24 }, adapt: 0 },
  mirrorOff: { pose: mirror, lamps: bathOff, shutters: { 5: -0.24 }, publish: true },
  mirrorDark: { pose: mirror, master: false, shutters: { 5: -0.24 } },
  washOpen: { pose: [wc, -2.93, 0, -0.45], lamps: bathOff, shutters: { 5: 1 } },
  washClosed: { pose: [wc, -2.93, 0, -0.45], lamps: bathOff, shutters: { 5: -0.24 } },
  end: { pose: [90 - 11 / 6, 3.31, Math.PI, -0.31], lamps: { 'cabin-12': 0 }, shutters: { 12: 1 } },
  endClosed: {
    pose: [90 - 11 / 6, 3.31, Math.PI, -0.31],
    lamps: { 'cabin-12': 0 },
    shutters: { 12: 0 },
  },
}
const threshold = { strip: [0.28, 0.815, 0.4, 0.165], edge: [0.86, 0.8, 0.092, 0.17] }
const pane = { silver: [0.476, 0.318, 0.053, 0.166], floor: [0.05, 0.866, 0.14, 0.1] }
const carpet = { strip: [0.39, 0.952, 0.18, 0.04] }
await inspectRooms('cabins', scenes, {
  async exercise(page) {
    await page.evaluate(async (wc) => {
      await visitRoom({ pose: [wc, -2.93, 0, -0.17], lamps: { 'cabin-05': 0 }, shutters: { 5: 1 } })
      document.querySelectorAll('style').forEach((el) => {
        if (el.textContent.includes('body > :not(canvas)')) el.remove()
      })
    }, wc)
    const hint = (what) =>
      page
        .locator('#ladder')
        .filter({ hasText: what + ' · WC 05' })
        .waitFor({ timeout: 4000 })
    await hint('Close and latch')
    await page.keyboard.press('e')
    await hint('Unlatch and open')
    await page.keyboard.press('5')
    await page.waitForSelector('#save-toast[data-state=saved]', { timeout: 5000 })
    const saved = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)),
      storageKey('voyage'),
    )
    assert.equal(saved.cabin.doors[4].phase, -0.24)
    assert.ok(saved.cabin.lights.off.includes('cabin-05'))
    await page.reload()
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
    await page.keyboard.press('1')
    await page.click('#sail')
    await page.click('[data-action=continue-voyage]')
    await hint('Unlatch and open')
    assert.equal(await page.evaluate(() => lounge.lighting.circuits.level('cabin-05')), 0)
    await page.keyboard.press('e')
    await hint('Close and latch')
    console.log('Restored the latched WC and its dark fixture. Reopened it with E.')
  },
  probes: {
    inOpen: threshold,
    inPart: threshold,
    inClosed: threshold,
    inLatched: threshold,
    darkHandle: threshold,
    reflectedOpen: pane,
    reflectedClosed: pane,
    mirrorUnlit: pane,
    aisleOpen: carpet,
    aislePart: carpet,
    aisleClosed: carpet,
    washOpen: threshold,
    washClosed: threshold,
    end: threshold,
    endClosed: threshold,
  },
  check(r) {
    const l = (scene, key = 'frame') => r[scene].light[key]
    for (const prefix of ['in', 'aisle']) {
      assert.ok(l(prefix + 'Open', 'strip') > l(prefix + 'Part', 'strip') + 1, prefix + ' open')
      assert.ok(l(prefix + 'Part', 'strip') > l(prefix + 'Closed', 'strip') + 1, prefix + ' closing')
    }
    assert.ok(l('washOpen', 'strip') > l('washClosed', 'strip') + 2)
    assert.ok(l('end', 'strip') > l('endClosed', 'strip') + 2)
    assert.ok(l('inClosed') > l('darkHandle') + 6)
    assert.ok(Math.abs(l('inClosed', 'strip') - l('inLatched', 'strip')) < 0.2)
    assert.ok(l('reflectedOpen', 'silver') > l('reflectedClosed', 'silver') + 5)
    assert.ok(Math.abs(l('mirrorUnlit', 'silver') - l('reflectedClosed', 'silver')) < 0.2)
    assert.ok(l('mirror') > 2 * l('mirrorOff'))
    assert.ok(Math.abs(l('mirrorOff') - l('mirrorDark')) < 0.7)
    assert.ok(l('near') > l('sleeping') + 1)
    assert.ok(Math.abs(l('opposite') - l('sleeping')) < 0.5)
    assert.ok(l('moon') <= l('sleeping') + 0.5)
  },
})
