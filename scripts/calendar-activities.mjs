import assert from 'node:assert/strict'
import { captain } from './captain-fixture.mjs'
import { crane } from './crane-fixture.mjs'
import { review } from './review.mjs'

// Two saved scenes. Advance only the lift, window, all-clear and launch.
await review('calendar-activities', async (page, out, errors) => {
  const { action, advance, click, press, stop } = await captain(page, out, errors)
  page.setDefaultTimeout(12000)
  const wait = (selector) => page.waitForSelector(selector)
  async function load(name, ready) {
    const active = await page.evaluate(() => !!lounge.passage.trip)
    if (active) {
      await press('p')
      await action('files')
    } else await page.evaluate(() => lounge.passage.enter('load'))
    await page.setInputFiles('#trip-import', 'docs/scout/freight/' + name + '.json')
    if (active) await action('open-record')
    await wait(ready)
    await page.evaluate(() => {
      // Hold still between scripted steps, but let a missing pause show up
      // as clock, fuel or movement drift while editing.
      lounge.passage.trip.clock.frameDelta = () =>
        document.querySelector('#chronometer[open]') ? 17 : 0
    })
  }
  const read = () =>
    page.evaluate(() => {
      const {
        passage: { trip: r, handling: hook, defence },
        flight: f,
        walk,
      } = lounge
      return {
        utc: r.clock.utcMs,
        ship: [r.steps, r.ship.s, r.ship.t, r.ship.altitude, r.ship.order, r.fuel, r.balance],
        crane: hook && [hook.stage, hook.item.id, hook.pose, hook.rotation],
        rifle: r.raid && [defence.raised, r.raid.elapsed, r.raid.round, walk.x, walk.y],
        scout: r.sortie && [
          f.phase,
          f.guide,
          f.position.toArray(),
          f.speed,
          f.bank,
          f.pitch,
          f.yaw,
        ],
      }
    })
  async function edit(activity) {
    const before = await read()
    const chart = activity === 'scout'
    if (chart) await press('t')
    for (const apply of [false, true]) {
      if (chart) await click('#scout-map[open] [data-action=date-time]')
      else await press('t')
      await wait('#chronometer[open]')
      for (const key of ['w', 'r', 'e', 't', 'p', '5']) await press(key)
      await page.fill('#chronometer [name=hour]', '23')
      await page.fill('#chronometer [name=minute]', '46')
      await press('ArrowUp')
      assert.deepEqual(await read(), before)
      if (apply) await click('#chronometer [data-action=apply]')
      else await press('Escape')
      await page.waitForSelector('#chronometer', { state: 'hidden' })
      if (chart) await wait('#scout-map[open]')
      if (activity === 'rifle') {
        await page.waitForFunction(() => {
          const { walk } = lounge
          return walk.looking && !walk.pendingLocks && !walk.lockOnEscapeUp
        })
      }
      if (apply) {
        const selected = new Date(before.utc)
        before.utc = selected.setUTCHours(23, 47, 0, 0)
      }
      assert.deepEqual(await read(), before)
    }
    if (chart) await press('t')
    assert.ok(await page.evaluate(() => !lounge.passage.trip.paused && !lounge.flight.paused))
    console.log('Clock applied and cancelled without disturbing', activity)
  }

  await load('01-workshop', '.dispatch-title')
  await action('accept')
  await wait('#ladder')
  await press('e')
  await wait('#loading-desk[open]')
  await crane(page, false, advance).raise()
  const { x, y } = (await read()).crane[2]
  await press('d') // A pending motor nudge must not move the load on return.
  await edit('crane')
  await advance(0.25)
  const pose = (await read()).crane[2]
  assert.deepEqual([pose.x, pose.y], [x, y])
  await press('Escape')
  await advance(3)
  await page.waitForSelector('#loading-desk', { state: 'hidden' })

  await load('02-free-flight', '#quadrant')
  await click('#help')
  await click('#test-pirates')
  await wait('.pirate-alarm')
  await action('close')
  await page.waitForFunction(() => !lounge.passage.trip.paused)
  await advance(1.25)
  await press('e')
  await page.evaluate(() => {
    Object.assign(lounge.walk, { x: 43.24, y: -0.96 })
  })
  await wait('#ladder:has-text("Raise rifle")')
  await press('e')
  await wait('#bead:not(.blocked)')
  await edit('rifle')
  await wait('#bead:not(.blocked)')
  await page.mouse.click(640, 400)
  assert.equal(await page.evaluate(() => lounge.passage.trip.raid.round), 1)
  await press('e')
  await page.evaluate(() => {
    const { raid } = lounge.passage.trip
    for (const plane of raid.planes) while (plane.hp) raid.strike(plane)
    lounge.walk.releaseMouse()
  })
  await advance(4.1)
  await page.waitForFunction(() => !lounge.passage.trip.raid)

  await stop('Scout bay')
  await wait('#ladder:has-text("Launch the Lark")')
  await press('e')
  await wait('body.flying #sortie')
  await advance(11)
  assert.equal((await read()).scout[0], 'flying')
  await edit('scout')
  const position = (await read()).scout[2]
  await advance(0.25)
  assert.notDeepEqual((await read()).scout[2], position)
})
