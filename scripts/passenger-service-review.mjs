import assert from 'node:assert/strict'
import { equip } from '../src/passage/airship.js'
import { alongside, fromYard, masts, pin } from '../src/passage/mooring.js'
import { storageKey } from '../src/save-file.js'
import { captain } from './captain-fixture.mjs'
import { unloadAtMast } from './receiving-fixture.mjs'
import { market } from './market-fixture.mjs'
import { browseTo, freightOffice } from './mission-fixture.mjs'
import { review } from './review.mjs'

// Exercise physical controls with the same deck in and out of service.
await review('passenger-service', async (page, out, errors) => {
  const { action, advance, click, lift, load, press, shot, stop, use } = await captain(page, out, errors)
  const board = (count) => page.evaluate((n) => lounge.doors.setPassengers(n), count)
  const prompt = async (label, locked = false) => {
    await page.waitForSelector('#ladder:has-text("' + label + '")')
    assert.equal(await page.locator('#ladder').isDisabled(), locked)
    assert.equal(await page.locator('#ladder kbd').isHidden(), locked)
  }
  const lights = () => page.evaluate(() => {
    const { circuits, emergency } = lounge.lighting
    const lamps = [...circuits.fixtures.values()].filter((f) => f.circuit === 'lounge')
    const power = new Set(lamps.map((f) => circuits.power(f.id)))
    if (power.size !== 1) throw Error('Expected all lounge lamps to change together')
    return [circuits.setting('lounge'), ...power, emergency.uniforms.alarm.value]
  })
  const faceSwitch = () => page.evaluate(() => {
    lounge.walk.go('Lounge')
    Object.assign(lounge.walk, { x: 89.4, y: -6.93, yaw: 0, pitch: -0.22 })
  })
  const master = async (on) => {
    await page.evaluate(() => {
      lounge.walk.go('Forward service')
      Object.assign(lounge.walk, { x: 56.45, y: 0.55 })
    })
    await page.waitForFunction(() => Math.abs(lounge.camera.position.x + 125 - 56.45) < 0.2)
    await page.evaluate(() => {
      const { ship, walk, camera } = lounge
      const lever = ship.children.find((n) => n.userData.switchCircuit === 'master')
      const v = lever.position.clone().sub(camera.position).normalize()
      walk.yaw = Math.atan2(v.x, -v.z)
      walk.pitch = Math.asin(v.y)
    })
    await prompt(on ? 'Turn on · Master lights' : 'Turn off · Master lights')
    await use()
    await prompt(on ? 'Turn off · Master lights' : 'Turn on · Master lights')
  }
  const faceCabin = async () => {
    await stop('Cabins')
    await page.evaluate(() => {
      const { walk } = lounge
      Object.assign(walk, { x: walk.nav.doors[0].station, y: 0, yaw: Math.PI, pitch: 0 })
    })
  }
  await page.evaluate(() => {
    lounge.voyage.setTime(Date.UTC(1936, 5, 1, 12))
    lounge.lighting.update({ automatic: true })
  })
  await faceSwitch()
  await prompt('Turn off · Lounge')
  await press('e')
  await prompt('Turn on · Lounge')
  await stop('Cabin 01')
  await board(8)
  await prompt('Cabin 01 · Occupied', true)
  await press('e')
  await shot('occupied')
  // Reserving cabins alone (e.g. on reload) never moves either switch.
  assert.deepEqual(await lights(), [0, 0, false])
  await click('#location')
  assert.ok(await page.locator('#list').getByText('Cabin 01', { exact: true }).isHidden())
  await page.evaluate(() => lounge.walk.go('Cabin 01'))
  assert.equal(await page.evaluate(() => lounge.walk.y), 0)
  await page.locator('#list').getByText('Cabin 09', { exact: true }).click()
  await page.evaluate(() => lounge.walk.releaseMouse())
  await page.waitForSelector('#location:has-text("Cabin 09")')
  await page.evaluate(() => {
    Object.assign(lounge.walk, { x: 68.05, y: 0.6, yaw: 1.93, pitch: -0.13 })
  })
  await shot('aisle')
  for (const [x, label] of [[77.166, 'WC 05'], [84.5, 'Cabin 09']]) {
    await page.evaluate((x) => { Object.assign(lounge.walk, { x, y: -0.15, yaw: Math.PI }) }, x)
    await prompt('Close · ' + label)
    await press('e')
    await prompt('Open · ' + label)
    await press('e')
  }
  await faceSwitch()
  await prompt('Turn on · Lounge')
  await press('e')
  await prompt('Turn off · Lounge')
  assert.deepEqual(await lights(), [1, 1, false])
  await stop('Lounge')
  await shot('noon')
  assert.ok(await page.evaluate(() => lounge.encounter.start(7)))
  await shot('alarm')
  assert.deepEqual(await lights(), [1, 0, true])
  await page.evaluate(() => lounge.encounter.stop())
  assert.deepEqual(await lights(), [1, 1, false])
  await page.evaluate(() => lounge.voyage.setTime(Date.UTC(1936, 5, 1, 23)))
  await shot('night')
  await press('1')
  await shot('windows')
  await press('3')
  await board(0)
  assert.deepEqual(await lights(), [1, 1, false])
  await stop('Cabin 01')
  // The jump faces the berths. Step into the room and turn back to the door.
  await page.evaluate(() => { Object.assign(lounge.walk, { y: -2.85, yaw: 0 }) })
  await prompt('Close and latch · Cabin 01')
  console.log('Verified occupied doors, menu, free rooms, lounge controls, alarm recovery and disembarkation.')

  // From here on only the real booking, restore and settlement paths
  // change occupancy. Start with both the master and lounge switched off.
  await faceSwitch()
  await prompt('Turn off · Lounge')
  await use()
  await master(false)
  assert.deepEqual(await lights(), [0, 0, false])
  await press('1')
  await click('#sail')
  await action('falkenau')
  await freightOffice(page, action)
  await page.evaluate(() => lounge.passage.trip.clock.setCalendar(Date.UTC(1936, 5, 1, 12)))
  await browseTo(page, action, 'lakes')
  await shot('booking')
  await action('accept')

  const party = async (aboard, setting = 1, powered = true) => {
    const state = await page.evaluate(() => {
      const { doors, walk } = lounge
      return {
        occupied: walk.nav.doors.filter((d) => d.occupied).map((d) => d.number),
        latched: doors.snapshot().filter((d) => d.phase < 0 && d.goal < 0).map((d) => d.number),
        vacant: walk.vacantCabin.name,
        accessible: !!walk.stopPoint('Cabin 01'),
      }
    })
    const cabins = aboard ? [1, 2, 3, 4] : []
    assert.deepEqual(state, {
      occupied: cabins,
      latched: cabins,
      vacant: aboard ? 'Cabin 09' : 'Cabin 01',
      accessible: !aboard,
    })
    assert.equal(await page.evaluate(() => lounge.lighting.circuits.master), powered)
    assert.deepEqual(await lights(), [setting, powered ? setting : 0, false])
  }
  const depart = async (bays) => {
    await use()
    for (const bay of bays) await lift(bay)
    await load('bridge')
    await click('#quay')
    await click('#quay')
    await advance(11)
    assert.equal(await page.evaluate(() => lounge.passage.trip.phase), 'cruise')
  }
  // Omit the cruise distance. Use the actual line order, mast capture,
  // controller settlement and yard exchange at each receiving airport.
  const dock = async (port) => {
    const ship = equip({ ...alongside(port), ...fromYard(masts[port], -pin - 32) }, 3)
    const result = await page.evaluate((ship) => {
      const trip = lounge.passage.trip
      trip.ship = ship
      trip.rate = trip.effectiveRate()
      return trip.order('line')
    }, ship)
    assert.equal(result, '')
    await advance(21)
    await unloadAtMast(page, { advance })
    await page.waitForSelector('#logbook[open]')
    assert.equal(await page.evaluate(() => lounge.passage.trip.port), port)
  }
  await party(true)
  await depart(['P03', 'S05'])
  await press('3')
  await use()
  await stop('Lounge')
  await shot('passenger-lit')
  await faceSwitch()
  await prompt('Turn off · Lounge')
  await shot('passenger-on')
  await use()
  await prompt('Turn on · Lounge')
  await party(true, 0)
  await shot('passenger-off')
  await stop('Lounge')
  await shot('passenger-dark')
  await press('1')
  await press('3')
  await party(true, 0)
  await master(false)
  await master(true)
  await party(true, 0)
  await faceSwitch()
  await prompt('Turn on · Lounge')
  await use()
  await prompt('Turn off · Lounge')
  await party(true)
  await master(false)
  await party(true, 1, false)
  await shot('passenger-master')
  // With the master cut the switch must still latch. Keep both switches
  // off through the save and the next mast, even with everyone aboard.
  await faceSwitch()
  await prompt('Turn off · Lounge')
  await use()
  await prompt('Turn on · Lounge')
  await party(true, 0, false)
  await faceCabin()
  await prompt('Cabin 01 · Occupied', true)
  await press('5')
  await page.waitForSelector('#save-toast[data-state=saved]')
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey('voyage'))
  assert.equal(saved.cabin.mode, 'interior')
  assert.equal(saved.cabin.lights.master, false)
  assert.ok(saved.cabin.lights.off.includes('lounge'))
  await page.reload()
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
  await press('1')
  await click('#sail')
  await action('continue-voyage')
  await prompt('Cabin 01 · Occupied', true)
  await use()
  await party(true, 0, false)
  await shot('resumed')
  await press('h')
  await page.waitForSelector('body.at-wheel #quadrant')
  await dock('seeburg')
  await party(true, 0, false)
  assert.match(await page.textContent('.service-party'), /8 passengers for Valdora/)
  await shot('through')
  // The yard also saves a port checkpoint when fitting equipment. Opening
  // it at a through stop must not count as a second boarding.
  await press('o')
  await market(page).buy('sight')
  await page.reload()
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
  await press('1')
  await click('#sail')
  await action('continue-port')
  await page.waitForSelector('.service-party')
  await party(true, 0, false)
  assert.equal(await page.evaluate(() => lounge.passage.trip.upgrades.sight.port), 'seeburg')
  await action('hatch')
  await depart(['P03'])
  await party(true, 0, false)
  await dock('valdora')
  await party(false, 0, false)
  await shot('receipt')
  await action('dispatch')
  await browseTo(page, action, 'cable')
  await action('accept')
  await party(false, 0, false)
  await stop('Cabin 01')
  await page.waitForFunction(() => lounge.walk.nav.doors[0].open === 1)
  await shot('vacant')
  console.log('Verified both light switches at noon, camera changes, Lakes quicksave, reload, through stop, arrival and next freight.')

  // Optionally replay exports from scripts/express-trial.mjs by passing
  // their service keys. Those saves have no pre-latched doors, so the
  // restored contract alone must reserve the right rooms at each mast.
  for (const service of process.argv.slice(2)) {
    assert.ok(['lakes', 'express'].includes(service))
    const calls = service === 'lakes'
      ? { loaded: true, exchange: true, receipt: false }
      : { loaded: true, 'one-down': true, dropped: true, line: true, exchange: false, inbound: false, receipt: false }
    for (const [stage, aboard] of Object.entries(calls)) {
      if (!(await page.locator('#logbook[open]').isVisible())) await press('p')
      await action('files')
      await page.setInputFiles('#trip-import', `artifacts/lounge/express-trial/${service}/${stage}.json`)
      await action('open-record')
      await party(aboard, 1)
      if (stage === 'one-down') {
        await use()
        await faceCabin()
        await prompt('Cabin 01 · Occupied', true)
        await use()
        await party(true, 1)
        await shot('express-field')
      } else if (stage === 'dropped') {
        // The lounge is on by default even at noon, but the switch works.
        await use()
        await stop('Lounge')
        await page.evaluate(() => lounge.passage.trip.clock.setCalendar(Date.UTC(1936, 5, 1, 12)))
        await party(true)
        await shot('express-noon')
        await faceSwitch()
        await prompt('Turn off · Lounge')
        await use()
        await prompt('Turn on · Lounge')
        await party(true, 0)
      } else if (stage === 'line') {
        // Take the actual Valdora line. Release must happen here even
        // though the same job continues to Falkenau with fresh cargo.
        assert.equal(await page.evaluate(() => lounge.passage.trip.order('line')), '')
        await advance(21)
        await party(false, 1)
        await unloadAtMast(page, { advance })
        await page.waitForSelector('#logbook[open]')
        await party(false, 1)
        await shot('express-release')
      } else if (stage === 'inbound') {
        await use()
        await faceCabin()
        await prompt('Open · Cabin 01')
        await use()
        await prompt('Close · Cabin 01')
        await shot('express-open')
        await faceSwitch()
        await prompt('Turn off · Lounge')
        await use()
        await prompt('Turn on · Lounge')
        await party(false, 0)
        await shot('express-switch')
        await use()
        await party(false, 1)
      }
    }
    console.log('Verified passenger cabins from', service, 'departure, exchange and final exports.')
  }
})
