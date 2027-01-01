import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { pilot } from './drop-browser.mjs'
import { atField } from './drop-fixture.mjs'
import { crane } from './crane-fixture.mjs'
const dark = process.argv.includes('--dusk')
const quick = process.argv.includes('--short')
await review(
  'parachute/' + (dark ? 'dusk' : 'canopy'),
  async (page, out, errors) => {
    const { press, shot, loadFlight, advance, wait } = await pilot(page, out, errors)
    const r = atField({ phase: 8, utcMs: Date.UTC(1936, 5, 1, dark ? 19 : 13, dark ? 27 : 35) })
    await loadFlight(r)
    await press('e')
    await page.evaluate(() => lounge.walk.go('Freight hatch'))
    await press('e')
    await wait('idle')
    const { raise, travel, operate } = crane(page, false, advance)
    async function stage() {
      await raise()
      await travel('S04')
      await operate()
      await advance(5.8)
      await wait('staged')
      await page.waitForFunction(() => lounge.passage.trip.station.parked, null, { timeout: 24000 })
    }
    const state = () =>
      page.evaluate(() => {
        const { ship, passage, renderer, T } = lounge
        const list = passage.trip.freight
        const objects = list.map((f) => ship.parent.getObjectByName('Airdrop ' + f.id)).filter(Boolean)
        return {
          all: list.map((f) => f.location),
          canopies: objects.length,
          steps: passage.trip.steps,
          memory: renderer.info.memory,
          sail: objects.map((o) => o.getObjectByName('Shrouds and risers').count),
          height: objects.map((o) => o.position.y),
          mode: passage.belowHatch,
          muted: lounge.ambience.muted,
        }
      })
    await stage()
    console.log('before', await state())
    await shot('latched')
    await operate()
    await page.waitForSelector('[data-load=skip]')
    for (const sample of [12, 47, 83, 121, 156, 171, 205, 235, 257, 280, 300]) {
      await page.waitForFunction((frame) => {
        const r = lounge.passage.trip
        return r.steps - r.freight[0].drop.start >= frame
      }, sample)
      await page.screenshot({ path: out + '/fall-' + sample + '.jpg', quality: 94 })
      assert.deepEqual(errors, [])
    }
    await wait('idle')
    await shot('earned')
    assert.equal((await state()).all[0], 'delivered')
    if (quick) return
    // Re-enter before the first chute has landed. Skip during the second
    // exposure, pause and mute. Re-entry and Space never close it early.
    await press('Escape')
    await page.waitForFunction(() => !lounge.passage.handling)
    await press('e')
    await wait('idle')
    await stage()
    await operate()
    await page.waitForSelector('[data-load=skip]')
    await press('p')
    const paused = await state()
    await page.waitForTimeout(510)
    const held = await state()
    assert.equal(held.steps, paused.steps)
    assert.deepEqual(held.height, paused.height)
    await press('p')
    await page.click('[data-load=mute]')
    await press('Space')
    const short = await state()
    assert.equal(short.mode, false)
    assert.ok(short.muted)
    assert.equal(short.all[1], 'falling')
    await shot('skipped')
    await advance(6)
    await wait('idle')
    assert.equal((await state()).all[1], 'delivered')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await travel('P06')
    await stage()
    await operate()
    await advance(2.4)
    assert.equal((await state()).all[2], 'falling')
    assert.ok(!(await page.locator('#drop-account').isVisible()))
    assert.equal(await page.evaluate(() => lounge.passage.trip.balance), 0)
    assert.equal((await state()).mode, false)
    assert.ok(!(await page.locator('[data-load=skip]').isVisible()))
    await advance(3.2)
    await wait('idle')
    await page.waitForSelector('#drop-account')
    assert.match(await page.locator('#drop-account').innerText(), /660 ℳ credited/)
    assert.equal(await page.evaluate(() => lounge.passage.trip.balance), 660)
    await shot('payout')
    await page.click('#drop-account [data-port=seeburg]')
    assert.equal(await page.evaluate(() => lounge.passage.trip.to), 'seeburg')
    assert.match(await page.locator('.crane-hint').innerText(), /Seeburg plotted/)
    await press('Escape')
    await page.waitForSelector('#drop-paid')
    assert.equal(await page.locator('#drop-paid').innerText(), '660 ℳ balance')
    assert.match(await page.locator('#route-card strong').innerText(), /Seeburg/)
    await press('1')
    await advance(3)
    await page.waitForSelector('#watch-loads')
    await press('4')
    await page.waitForSelector('#watch-loads[aria-pressed=true]')
    await shot('three')
    const framing = await page.evaluate(() => {
      const { ship, passage, T } = lounge
      const c = passage.target()
      return passage.trip.freight.map((f) =>
        ship.parent
          .getObjectByName('Airdrop ' + f.id)
          .getWorldPosition(new T.Vector3())
          .project(c)
          .toArray(),
      )
    })
    console.log('framing', framing)
    assert.ok(framing.every(([x, y, z]) => Math.abs(x) < 0.9 && Math.abs(y) < 0.78 && Math.abs(z) < 1))
    await page.mouse.move(840, 490)
    await page.mouse.wheel(0, 90)
    await page.waitForSelector('#watch-loads[aria-pressed=false]')
    await page.click('#watch-loads')
    const flying = await state()
    console.log('three', flying)
    assert.equal(flying.canopies, 3)
    assert.deepEqual(flying.all, ['delivered', 'delivered', 'delivered'])
    assert.deepEqual(flying.sail, [40, 40, 40])
    await advance(165)
    const landed = await state()
    console.log('landed', landed)
    assert.equal(landed.canopies, 0)
    assert.ok(await page.locator('#watch-loads').isHidden())
    assert.deepEqual(landed.all, flying.all)
    assert.ok(landed.memory.geometries + 9 <= flying.memory.geometries)
    assert.ok(landed.memory.textures + 3 <= flying.memory.textures)
  },
  { viewport: { width: 1440, height: 900 } },
)
