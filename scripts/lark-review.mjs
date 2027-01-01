// Fast-forward the voyage clock between real inputs. Exercise the same
// singleton across a crash, an early return, ship loss and a clean flight.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { patrolFlight } from './lark-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'

const manifest = record(patrolFlight())
await review(
  'lark-review',
  async (page, out, errors) => {
    const { advance, shot, press, click, action, stop } = await captain(page, out, errors)
    page.setDefaultTimeout(10500)
    const wait = (selector) => page.waitForSelector(selector)
    const release = () => page.evaluate(() => lounge.walk.releaseMouse())
    const freeze = () =>
      page.evaluate(() => {
        lounge.passage.trip.clock.frameDelta = () => 0
      })
    const state = () =>
      page.evaluate(() => {
        const {
          passage: { trip: r, defence },
          flight,
          lighting,
          camera,
          walk,
        } = lounge
        return {
          date: r.clock.utcMs,
          rate: r.rate,
          paused: r.paused,
          health: r.raid?.health,
          rounds: r.raid?.round,
          elapsed: r.raid?.elapsed,
          mode: r.raid?.state,
          impact: r.impact?.kind,
          gear: r.upgrades.lark,
          cargo: r.freight.map((c) => c.location),
          order: r.ship.order,
          fuel: r.fuel,
          s: r.ship.s,
          balance: r.balance,
          pilot: !!r.sortie,
          flying: flight.phase,
          raised: defence.raised,
          viewing: walk.looking,
          feet: walk.active,
          alarm: lighting.circuits.tripped,
          rifle: r.raid?.rifle,
          pending: r.pirateDue,
          zoom: camera.zoom,
          helm: r.helm,
          linked: r.sortie === flight && r.raid === flight.raid && flight.campaign === r,
          detached: !r.sortie && !flight.raid && !flight.active && !flight.campaign,
        }
      })
    const resume = async () => {
      await wait('.pirate-alarm')
      await freeze()
      assert.deepEqual(await page.locator('.pirate-alarm dt').allTextContents(), ['Rifle', 'Lark'])
      const now = await state()
      assert.ok(now.paused && now.detached && now.rifle && now.helm)
      assert.equal(now.elapsed, 0)
      await action('close')
      await wait('#integrity')
      await advance(1.2)
      return now
    }
    const embark = async () => {
      if ((await state()).helm) await press('e')
      await release()
      await stop('Scout bay')
      await wait('#ladder:has-text("Launch the Lark")')
      const before = await state()
      await press('e')
      await wait('body.flying #sortie')
      await advance(11)
      await wait('#fire')
      const inAir = await state()
      assert.ok(inAir.linked && !inAir.rifle && !inAir.helm && !inAir.feet && inAir.alarm)
      assert.equal(inAir.rate, 1)
      assert.equal(inAir.flying, 'flying')
      assert.ok(inAir.s > before.s + 200)
      assert.equal(inAir.order, before.order)
      assert.ok(inAir.fuel < before.fuel)
      assert.ok(await page.isVisible('#raid-plot .lark-dot'))
      assert.ok(!(await page.isVisible('#raid-plot .captain-dot')))
      assert.ok(!(await page.isVisible('#location')))
      assert.ok(!(await page.isVisible('#quadrant')))
      return inAir
    }
    const raise = async () => {
      await press('e')
      await page.keyboard.down('d')
      try {
        await page.waitForFunction(() => lounge.walk.y > 0.52)
      } finally {
        await page.keyboard.up('d')
      }
      await wait('#ladder:has-text("Raise rifle")')
      await press('e')
      await wait('#bead')
      assert.ok((await state()).raised)
      await press('e')
      await release()
    }
    const land = async (manual = false) => {
      await press('r')
      if (manual) {
        // A rudder tap cancels guidance but must leave the hook and
        // relative speed readable during a live raid.
        await page.evaluate(() => {
          const r = lounge.passage.trip
          for (let i = 0; i < 1100 && !r.sortieOutcome; i++) {
            const f = r.sortie
            if (f.linedUp && f.astern < 40 && f.matched) return
            const brake = f.linedUp && f.astern < 70
            r.advance(0.1, (dt, v) => r.step(dt, v, { lark: { brake } }))
          }
          throw Error('Could not line up')
        })
        await advance(1 / 60, { lark: { brake: true, rudder: 1 } })
        assert.equal(await page.evaluate(() => lounge.flight.guide), '')
        await wait('#sortie [data-instrument=hook]')
        await wait('#sortie [data-instrument=closure]')
        await shot('manual')
      }
      await page.evaluate(() => {
        const r = lounge.passage.trip
        let brake = false
        for (let i = 0; i < 1100 && !r.sortieOutcome; i++) {
          const f = r.sortie
          if (f.linedUp && f.astern < 70) brake = true
          r.advance(0.1, (dt, v) => r.step(dt, v, { lark: { brake } }))
        }
        if (r.sortieOutcome !== 'aboard') throw Error('Recovery failed: ' + r.sortieOutcome)
      })
      await wait('body:not(.flying) #location')
      const ret = await state()
      assert.ok(ret.detached && ret.feet)
      assert.equal(ret.zoom, 1)
      await release()
      return ret
    }
    try {
      await page.evaluate(() => lounge.passage.enter('load'))
      await page.setInputFiles('#trip-import', {
        name: 'lark.json',
        mimeType: 'application/json',
        buffer: Buffer.from(manifest),
      })
      await wait('#quadrant')
      await freeze()
      await advance(8.3)
      const saved = await resume()
      await raise()
      await embark()
      // Pull up directly under the envelope. Neither a pause nor practice
      // mode may resume a crashed pilot or move the ship under the menu.
      await advance(2, { lark: { climb: 1 } })
      await wait('#logbook[open] [data-action=last-save]')
      const impact = await state()
      assert.ok(impact.paused && impact.detached)
      assert.equal(impact.impact, 'lark')
      assert.match(await page.textContent('#logbook'), /Lark down[\s\S]*Hull strike/)
      assert.ok(!(await page.isVisible('[data-action=retry-raid]')))
      await shot('crash')
      await press('Escape')
      await press('r')
      await advance(40)
      assert.deepEqual(await state(), impact)
      await action('last-save')
      await wait('#quadrant')
      await freeze()
      await advance(8.3)
      const alarm = await resume()
      assert.equal(alarm.balance, saved.balance)
      assert.deepEqual(alarm.gear, saved.gear)
      assert.deepEqual(alarm.cargo, saved.cargo)
      console.log('Restored the imported save with cargo and fitted Lark after a hull strike.')
      await embark()
      const aboard = await land(true)
      assert.ok(aboard.alarm && aboard.rifle && aboard.health < 100)
      assert.equal(aboard.mode, 'attack')
      assert.equal(aboard.rate, 1)
      await shot('under-fire')
      await press('h')
      await wait('#quadrant')
      await raise()
      // A second launch cannot reset the encounter. Do not defend the
      // carrier, then retry from the ordinary Freight loss report.
      const again = await embark()
      assert.ok(again.health <= aboard.health && again.elapsed > aboard.elapsed + 10)
      await advance(100)
      await wait('#incident')
      const fire = await state()
      assert.equal(fire.impact, 'pirates')
      assert.ok(fire.detached && !fire.raised)
      await advance(3.2)
      await shot('lost')
      await press('Space')
      await wait('[data-action=retry-raid]')
      await action('retry-raid')
      assert.deepEqual(await resume(), alarm)
      console.log(
        'Returned early, raised the rifle, launched again, lost the carrier and retried the same alarm.',
      )
      await embark()
      await page.evaluate(() => {
        const r = lounge.passage.trip
        for (let i = 0; i < 400 && !r.sortieOutcome && !r.raid.sight(r.sortie).target; i++)
          r.advance(0.05, (dt, v) => r.step(dt, v, { lark: { pursue: true } }))
      })
      await wait('#sight.ready')
      const at = await state()
      await press('m')
      await wait('#scout-map[open] canvas')
      await advance(30)
      assert.equal((await state()).date, at.date)
      await shot('combat-chart')
      await press('m')
      await wait('#sight.ready')
      await wait('#guns .pirate-health')
      assert.equal(await page.getAttribute('#guns .pirate-health', 'aria-valuenow'), '100')
      await advance(0.08, { lark: { pursue: true, fire: true } })
      const hp = Number(await page.getAttribute('#guns .pirate-health', 'aria-valuenow'))
      assert.ok(hp > 0 && hp < 100)
      await shot('hit')
      await page.evaluate(() => {
        const r = lounge.passage.trip
        for (let i = 0; i < 400 && !r.sortieOutcome && r.raid.state === 'attack'; i++)
          r.advance(0.05, (dt, v) =>
            r.step(dt, v, { lark: { pursue: true, fire: !!r.raid.sight(r.sortie).target } }),
          )
      })
      await advance(6)
      const clear = await state()
      assert.equal(clear.flying, 'flying')
      assert.equal(clear.mode, 'won')
      assert.ok(clear.linked && !clear.alarm)
      assert.equal(clear.rate, 1)
      await press('Escape')
      await wait('.flight-menu:not([hidden])')
      await advance(12)
      assert.equal((await state()).date, clear.date)
      await click('[data-flight=resume]')
      const done = await land()
      assert.equal(done.mode, undefined)
      assert.equal(done.pending, null)
      assert.equal(done.rate, 20)
      assert.deepEqual(done.gear, saved.gear)
      assert.equal(done.balance, saved.balance)
      assert.deepEqual(done.cargo, saved.cargo)
      assert.ok(!done.alarm && !done.raised && !done.pilot && !done.helm)
      assert.ok(!(await page.isVisible('#raid')))
      await press('h')
      await wait('#quadrant')
      await press('Escape')
      await action('files')
      await action('write')
      await wait('#file-result:has-text("saved locally")')
      const download = page.waitForEvent('download')
      await action('export')
      const resumed = restore(readFileSync(await (await download).path(), 'utf8'))
      assert.equal(resumed.pirateDue, null)
      assert.equal(resumed.balance, saved.balance)
      assert.deepEqual(resumed.upgrades.lark, saved.gear)
      assert.ok(!resumed.raid && !resumed.sortie)
      assert.ok(Math.abs(resumed.fuel - done.fuel) < 0.001)
      console.log(
        'Victory, paused return at 1×, recovery, normal cruise rate and exported save verified.',
      )
    } catch (error) {
      console.log(await state(), errors)
      await page.screenshot({ path: out + '/problem.jpg' })
      throw error
    }
  },
  { viewport: { width: 1440, height: 900 } },
)
