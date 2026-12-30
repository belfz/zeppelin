import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { hazard, hazards } from './incident-fixture.mjs'
import assert from 'node:assert/strict'

// Place the production ship on repeatable chart headings, then let
// normal simulation and the actual clearance system find the strike.
const touch = process.argv.includes('--touch')
const selected = process.argv.find((s) => s.startsWith('--only='))?.split('=')[1]
const viewport = touch ? { width: 390, height: 844 } : { width: 1440, height: 900 }
await review(
  touch ? 'impacts-touch' : 'impacts',
  async (page, out, errors) => {
    const { press, click, action, shot, stop } = await captain(page, out, errors, touch)
    await press('1')
    await click('#sail')
    await action('start')
    const pause = () => (touch ? click('#halt') : press('p'))
    const resume = () => (touch ? action('close') : press('p'))
    await pause()
    await action('collision')
    await click('input[name=pace][value="1"]')
    await shot('collision')
    await resume()
    let baseline
    const cases = Object.entries(hazards)
    if (!selected) cases.push(cases[0])
    for (const [name, h] of cases) {
      if (selected && name !== selected) continue
      if (name === 'drift') await stop('Lounge')
      const run = await page.evaluateHandle(() => lounge.passage.trip)
      await page.evaluate((r) => {
        r.clock.frameDelta = () => 0
        r.clock.setTime(Date.UTC(1936, 5, 1, 7, 30))
      }, run)
      await page.evaluate(hazard, { r: run, h, rate: name === 'drift' ? 20 : 1 })
      const fly = (seconds) =>
        page.evaluate(
          ({ r, h, seconds }) =>
            r.advance(seconds, (dt, v) => r.step(dt, v, h.descend ? { lift: -1 } : {})),
          { r: run, h, seconds },
        )
      await fly(1.2)
      await shot(name + '-warning')
      assert.ok(await page.evaluate((r) => !!r.warning, run))
      if (name === 'drift') {
        await press('t')
        await shot('drift-chart')
      }
      await fly(20)
      await page.waitForSelector('#incident', { state: 'visible' })
      await press('3')
      assert.equal(await page.evaluate(() => lounge.walk.active), false)
      for (const [at, label] of [
        [0.25, 'contact'],
        [0.93, 'burst'],
        [2.36, 'trail'],
        [5.9, 'settle'],
      ]) {
        const state = await page.evaluate(
          ({ r, at }) => {
            const film = r.impact
            r.advance(at - film.time)
            return [r.ship.s, r.ship.t, r.clock.utcMs, film.watch.clearance(r.ship), film.kind]
          },
          { r: run, at },
        )
        assert.ok(state[3] > -0.0001)
        assert.equal(state[4], name === 'drift' ? 'ridge' : name)
        await shot(name + '-' + label)
        const gap = await page.evaluate((r) => {
          const camera = lounge.passage.target()
          const root =
            lounge.world?.scene?.getObjectByName('Lake Constance to Valdora') ??
            lounge.ship.parent.getObjectByName('Lake Constance to Valdora')
          const c = camera.position.clone().applyQuaternion(root.quaternion.clone().invert())
          const a = r.ship
          return c.y + a.altitude - r.impact.watch.surface.height(a.s - c.x, a.t - c.z)
        }, run)
        assert.ok(gap >= 5)
        if (label === 'burst') {
          await pause()
          const frozen = await page.evaluate((r) => r.impact.time, run)
          await page.waitForTimeout(200)
          assert.equal(await page.evaluate((r) => r.impact.time, run), frozen)
          await resume()
        }
      }
      if (name === 'ridge') await page.evaluate((r) => r.advance(4), run)
      else await click('#incident button')
      await page.waitForSelector('[data-action=restart]')
      await shot(name + '-outcome')
      assert.equal(await page.evaluate((r) => r.phase, run), 'wreck')
      await action('restart')
      await run.dispose()
      await page.waitForTimeout(250)
      const count = await page.evaluate(() => {
        const { passage, renderer, walk } = lounge
        if (
          !passage.trip.helm ||
          !passage.trip.crash ||
          passage.trip.impact ||
          !walk.active ||
          document.body.classList.contains('impact')
        )
          throw Error('restart')
        return renderer.info.memory.geometries
      })
      console.log('After recovery', name, count)
      assert.ok(await page.evaluate(() => !lounge.ship.parent.getObjectByName('Wake and impact debris')))
      if (name === 'drift') baseline = count
      else if (baseline) assert.equal(count, baseline)
    }
    assert.deepEqual(errors, [])
  },
  { viewport, hasTouch: touch },
)
