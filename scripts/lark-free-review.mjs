// The long flight and impact trials use the normal flight clock at 1×.
// Advance between points of interest and seed the chart-edge approaches.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { market } from './market-fixture.mjs'
import { sheet } from '../src/passage/airway.js'
import { openFlight, patrolFlight, larkAccount } from './lark-fixture.mjs'
import { record } from './drop-fixture.mjs'
import { version } from '../src/save-file.js'
import { catalogueVersion } from '../src/passage/equipment-ledger.js'

const sample = (name) => readFileSync('docs/scout/freight/' + name + '.json', 'utf8').trim()
// These public v2 files predate the shore survey, master lighting switch
// and trading ledger. Compare the rest of each voyage without rewriting it.
function checkSample(name, run) {
  const expected = JSON.parse(sample(name))
  const paid = expected.state.upgrades.lark
  expected.version = version
  expected.survey = 'shore'
  expected.cabin.lights.master = true
  expected.state.trades = paid
    ? [{ version: catalogueVersion, sequence: 1, id: 'lark', action: 'buy', refund: 0, ...paid }]
    : []
  assert.deepEqual(JSON.parse(record(run, expected.slot)), expected)
}
checkSample('01-workshop', larkAccount())
checkSample('02-free-flight', openFlight())
checkSample('03-patrol', patrolFlight())

await review(
  'lark-free',
  async (page, out, errors) => {
    const { press, shot, stop, advance, action, click } = await captain(page, out, errors)
    page.setDefaultTimeout(12500)
    const wait = (s) => page.waitForSelector(s)
    const inspect = () =>
      page.evaluate(() => {
        const {
          flight: f,
          passage: { trip: r },
        } = lounge
        return {
          away: !!r.sortie,
          flying: f.phase,
          pilot: f.carrier?.observer,
          course: !!f.course,
          ship: r.ship.s,
          date: r.clock.utcMs,
          altitude: r.ship.altitude,
          fuel: r.fuel,
          helm: r.helm,
          rate: r.rate,
          hp: r.raid?.health,
          alarm: !!r.raid,
          paid: r.upgrades.lark?.price,
          loss: r.impact?.kind,
          stage: r.phase,
          left: r.exitedBy,
          balance: r.balance,
          paused: r.paused,
          aided: f.guide,
          pending: r.pirateDue,
          gap: f.distance,
        }
      })
    const profile = async (label) => {
      if (!process.argv.includes('--profile')) return
      const frame = await page.evaluate(async () => {
        const { renderer } = lounge
        renderer.info.autoReset = false
        lounge.beginRender = () => renderer.info.reset()
        const frames = []
        let last = await new Promise(requestAnimationFrame)
        for (let i = 0; i < 140; i++) {
          const now = await new Promise(requestAnimationFrame)
          if (i >= 20) frames.push(now - last)
          last = now
        }
        frames.sort((a, b) => a - b)
        const { calls, triangles } = renderer.info.render
        return {
          calls,
          triangles,
          scale: renderer.getPixelRatio(),
          median: frames[60],
          p95: frames[114],
        }
      })
      console.log(label, frame)
    }
    async function load(sampleName) {
      const active = await page.evaluate(() => !!lounge.passage.trip)
      if (active) {
        if (!(await page.isVisible('#logbook[open]'))) await press('p')
        await action('files')
      } else await page.evaluate(() => lounge.passage.enter('load'))
      await page.setInputFiles('#trip-import', {
        name: 'cruise.json',
        mimeType: 'application/json',
        buffer: Buffer.from(sample(sampleName)),
      })
      if (active) await action('open-record')
    }
    async function berth(fitted, label) {
      await wait('.dispatch-title')
      await press('Escape')
      await press('3')
      await wait('#location')
      await page.evaluate(() => lounge.walk.releaseMouse())
      await stop('Scout bay')
      const check = () =>
        page.evaluate(() => {
          const {
            ship,
            walk,
            passage: { trip },
          } = lounge
          const parts = ship.children.map((n) => n.userData.scoutPart)
          return [
            !!trip.upgrades.lark,
            walk.nav.scout.fitted,
            parts.includes('airframe'),
            parts.includes('trapeze'),
            trip.balance,
          ]
        })
      const expected = (yes) => [yes, yes, yes, yes, yes ? 124 : 4324]
      assert.deepEqual(await check(), expected(fitted))
      assert.ok(!(await page.isVisible('#ladder:has-text("Launch the Lark")')))
      if (!fitted) await press('e')
      assert.ok(!(await page.isVisible('#sortie')))
      await shot(label)
      return check
    }
    async function start(fix = {}, sampleName = '02-free-flight') {
      await load(sampleName)
      await wait('#quadrant')
      await page.evaluate((fix) => {
        const r = lounge.passage.trip
        r.clock.frameDelta = () => 0
        if (fix.s) {
          Object.assign(r.ship, fix, {
            heading: 90,
            setHeading: 90,
            setAltitude: fix.altitude,
            roll: 0,
            pitch: 0,
            turn: 0,
            climb: 0,
          })
          r.setCrash(true)
        }
      }, fix)
      await press('e')
      await page.evaluate(() => lounge.walk.releaseMouse())
      await stop('Scout bay')
      await wait('#ladder:has-text("Launch the Lark")')
      const before = await inspect()
      await press('e')
      await wait('body.flying #sortie')
      await advance(11)
      const flight = await inspect()
      assert.ok(flight.away && !flight.alarm && !flight.helm && flight.flying === 'flying')
      assert.equal(flight.rate, 1)
      assert.ok(Math.abs((flight.date - before.date) / 1000 - 11) < 0.01)
      assert.ok(flight.fuel < before.fuel && flight.ship > before.ship)
      return flight
    }
    async function returned() {
      await wait('body:not(.flying) #location')
      const result = await inspect()
      assert.ok(!result.away && !result.alarm)
      assert.equal(result.flying, 'parked')
      assert.equal(result.paid, 4200)
      assert.equal(result.balance, 124)
      await page.evaluate(() => lounge.walk.releaseMouse())
    }
    async function failure(label, heading, body, beyond = false) {
      await wait('#logbook[open] h2')
      const state = await inspect()
      assert.ok(!state.away && !state.helm && state.paused)
      assert.ok(!(await page.isVisible('#sortie')))
      const text = await page.textContent('#logbook')
      assert.doesNotMatch(text, /undefined|NaN|Infinity/)
      assert.match(await page.textContent('#logbook h2'), heading)
      assert.match(text, body)
      await press('Escape')
      await advance(15)
      assert.deepEqual(await inspect(), state)
      await shot(label)
      if (beyond) await action('abandon')
      await action('recover')
      await wait('[data-action=next]')
      const atPort = await inspect()
      assert.equal(atPort.stage, 'berth')
      assert.equal(atPort.paid, state.paid)
      assert.equal(atPort.balance, state.balance)
      assert.ok(!atPort.loss && !atPort.away && !atPort.left)
    }
    try {
      // Buy beside the empty berth. Reopen the automatic port checkpoint,
      // then import the earlier account in the same scene.
      await load('01-workshop')
      const check = await berth(false, 'empty')
      await page.setViewportSize({ width: 1600, height: 900 })
      await press('o')
      await market(page).buy('lark', async () => {
        assert.equal(await page.textContent('#inspection .projected strong'), '124 ℳ')
        await shot('market')
      })
      await action('close')
      await page.setViewportSize({ width: 1440, height: 900 })
      await wait('#location')
      await page.evaluate(() => lounge.walk.releaseMouse())
      assert.deepEqual(await check(), [true, true, true, true, 124])
      await shot('fitted')
      await press('p')
      await action('files')
      await action('read-port')
      await action('open-record')
      await berth(true, 'reloaded')
      await load('01-workshop')
      await berth(false, 'earlier')
      console.log('Berth, fitting in place and both directions of loading verified.')
      // Fly well beyond the ship, inspect both markers and rejoin. The
      // gun, tracking aid and slalom course should all be unavailable.
      const launched = await start()
      await press('c')
      await advance(180, { lark: { boost: true, fire: true, pursue: true } })
      const away = await inspect()
      assert.ok(!away.alarm && !away.course && away.away)
      assert.ok(away.gap > 7500 && away.ship - launched.ship > 4800)
      assert.ok(!(await page.isVisible('#raid')))
      await profile('Free flight')
      await shot('cruise')
      await press('m')
      await wait('#scout-map[open] .scout-compass')
      await advance(10)
      assert.equal((await inspect()).date, away.date)
      await shot('chart')
      await click('[data-flight=close-chart]')
      await press('r')
      await page.evaluate(() => {
        const r = lounge.passage.trip
        let brake = false
        for (let i = 0; i < 6000 && !r.sortieOutcome; i++) {
          const f = r.sortie
          if (f.linedUp && f.astern < 70) brake = true
          r.advance(0.1, (dt, v) => r.step(dt, v, { lark: { brake } }))
        }
        if (r.sortieOutcome !== 'aboard') throw Error('Recovery failed: ' + r.sortieOutcome)
      })
      await returned()
      assert.equal((await inspect()).rate, 20)
      console.log('Free flight and recovery from ' + Math.round(away.gap) + ' m confirmed.')

      // Make sure chart exits explicitly identify which craft left first.
      const border = { s: sheet.east - 750, t: 0, altitude: 3550 }
      for (const scout of [true, false]) {
        await start(border)
        await wait('#sortie .flight-caution')
        if (!scout)
          await page.evaluate(() => {
            const f = lounge.flight
            f.yaw = Math.PI
            f.track.set(1, 0, 0)
          })
        await advance(30, { lark: { boost: true } })
        await failure(
          scout ? 'scout-outside' : 'ship-outside',
          /Beyond the chart/,
          scout ? /Lark left/ : /Aurelia left/,
          true,
        )
      }

      // The pilot is clear above the valley. Aurelia has no reserve lift
      // in Crash mode and continues into the actual rock wall ahead.
      await start({ s: 174000, t: 39000, altitude: 1480 })
      await page.evaluate(() => {
        lounge.flight.position.y = 1150
      })
      await advance(24)
      await wait('#incident')
      await press('Space')
      await failure('carrier-impact', /Mountain strike/, /Order AL-0009 lost/)
      await start()
      await page.evaluate(() => {
        const f = lounge.flight
        f.position.y -= f.clearance - 1
      })
      await advance(0.1)
      await failure('scout-impact', /Lark down/, /Ground strike/)
      // Retain the brake cue on final even under a low-flying carrier.
      await start({ s: 70000, t: 0, altitude: 870 })
      await press('r')
      await page.evaluate(() => {
        const r = lounge.passage.trip
        for (let i = 0; i < 800 && !r.sortieOutcome && !r.sortie.caption.startsWith('Brake'); i++)
          r.advance(0.1, (dt, v) => r.step(dt, v, {}))
      })
      await wait('#sortie .flight-caption:has-text("Brake")')
      await wait('#sortie .flight-caution:has-text("Low altitude")')
      await shot('low-approach')
      await advance(32, { lark: { brake: true } })
      await returned()
      // A real raid scheduled while aloft must wait for the hatch to shut.
      const pending = await start({}, '03-patrol')
      await advance(170)
      const deferred = await inspect()
      assert.ok(
        deferred.date > pending.pending && !deferred.alarm && deferred.pending === pending.pending,
      )
      await press('p')
      await click('[data-flight=leave]')
      await wait('[data-flight=discard]')
      await press('Escape')
      assert.ok((await inspect()).away)
      await press('p')
      await click('[data-flight=leave]')
      await click('[data-flight=discard]')
      await page.waitForFunction(() => !lounge.passage.trip)
      assert.ok(
        await page.evaluate(
          () => !lounge.flight.active && !lounge.flight.carrier && !lounge.flight.raid,
        ),
      )
      console.log(
        'Crew absence, deferred raid, low carrier, both chart exits and both crash recoveries verified.',
      )
    } catch (error) {
      console.log(await inspect(), errors)
      await page.screenshot({ path: out + '/problem.jpg' })
      throw error
    }
  },
  { viewport: { width: 1440, height: 900 } },
)
