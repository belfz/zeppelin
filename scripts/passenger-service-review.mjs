import assert from 'node:assert/strict'
import { equip } from '../src/passage/airship.js'
import { alongside, fromYard, masts, pin } from '../src/passage/mooring.js'
import { storageKey } from '../src/save-file.js'
import { captain } from './captain-fixture.mjs'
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
    return [circuits.setting('lounge'), Math.min(...lamps.map((f) => circuits.power(f.id))),
      emergency.uniforms.alarm.value]
  })
  const faceSwitch = () => page.evaluate(() => {
    Object.assign(lounge.walk, { x: 89.4, y: -6.93, yaw: 0, pitch: -0.22 })
  })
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
  assert.deepEqual(await lights(), [0, 1, false])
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
  await prompt('Lounge lit for passengers', true)
  await press('e')
  assert.deepEqual(await lights(), [0, 1, false])
  await stop('Lounge')
  await shot('noon')
  await page.evaluate(() => lounge.lighting.circuits.setMaster(false))
  assert.deepEqual(await lights(), [0, 1, false])
  assert.ok(await page.evaluate(() => lounge.encounter.start(7)))
  await shot('alarm')
  assert.deepEqual(await lights(), [0, 0, true])
  await page.evaluate(() => lounge.encounter.stop())
  assert.deepEqual(await lights(), [0, 1, false])
  await page.evaluate(() => lounge.voyage.setTime(Date.UTC(1936, 5, 1, 23)))
  await shot('night')
  await press('1')
  await shot('windows')
  await press('3')
  await board(0)
  await page.evaluate(() => lounge.lighting.circuits.setMaster(true))
  assert.deepEqual(await lights(), [0, 0, false])
  await faceSwitch()
  await prompt('Turn on · Lounge')
  await press('e')
  assert.deepEqual(await lights(), [1, 1, false])
  await stop('Cabin 01')
  // The jump faces the berths. Step into the room and turn back to the door.
  await page.evaluate(() => { Object.assign(lounge.walk, { y: -2.85, yaw: 0 }) })
  await prompt('Close and latch · Cabin 01')
  console.log('Verified occupied doors, menu, free rooms, lounge override, alarm recovery and disembarkation.')

  // From here on only the real booking, restore and settlement paths
  // change occupancy. Start with the captain's lounge switch turned off.
  await faceSwitch()
  await prompt('Turn off · Lounge')
  await use()
  await press('1')
  await click('#sail')
  await action('falkenau')
  await freightOffice(page, action)
  await browseTo(page, action, 'lakes')
  await shot('booking')
  await action('accept')

  const party = async (aboard, setting = 0) => {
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
    assert.deepEqual(await lights(), [setting, aboard ? 1 : setting, false])
  }
  const depart = async (bays) => {
    await use()
    for (const bay of bays) await lift(bay)
    await load('bridge')
    await click('#quay')
    await click('#quay')
    await advance(11)
    assert.equal(await page.evaluate(() => lounge.passage.trip.phase), 'cruise')
    await party(true)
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
    await page.waitForSelector('#logbook[open]')
    assert.equal(await page.evaluate(() => lounge.passage.trip.port), port)
  }
  await party(true)
  await depart(['P03', 'S05'])
  await press('3')
  await use()
  await faceCabin()
  await prompt('Cabin 01 · Occupied', true)
  await press('5')
  await page.waitForSelector('#save-toast[data-state=saved]')
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey('voyage'))
  assert.equal(saved.cabin.mode, 'interior')
  assert.ok(saved.cabin.lights.off.includes('lounge'))
  await page.reload()
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
  await press('1')
  await click('#sail')
  await action('continue-voyage')
  await prompt('Cabin 01 · Occupied', true)
  await use()
  await party(true)
  await shot('resumed')
  await press('h')
  await page.waitForSelector('body.at-wheel #quadrant')
  await dock('seeburg')
  await party(true)
  assert.match(await page.textContent('.service-party'), /8 passengers for Valdora/)
  await shot('through')
  await action('hatch')
  await depart(['P03'])
  await dock('valdora')
  await party(false)
  await shot('receipt')
  await action('dispatch')
  await browseTo(page, action, 'cable')
  await action('accept')
  await party(false)
  await stop('Cabin 01')
  await page.waitForFunction(() => lounge.walk.nav.doors[0].open === 1)
  await shot('vacant')
  console.log('Verified Lakes booking, departure, cabin quicksave, reload, through stop, arrival and next freight.')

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
        // Moving the calendar leaves the ticket clock intact. At noon
        // with ordinary lights off, the lounge still owes guests light.
        await use()
        await stop('Lounge')
        await page.evaluate(() => {
          lounge.passage.trip.clock.setCalendar(Date.UTC(1936, 5, 1, 12))
          lounge.lighting.circuits.setMaster(false)
        })
        await shot('express-noon')
        await faceSwitch()
        await prompt('Lounge lit for passengers', true)
        await use()
        await party(true, 1)
      } else if (stage === 'line') {
        // Take the actual Valdora line. Release must happen here even
        // though the same job continues to Falkenau with fresh cargo.
        assert.equal(await page.evaluate(() => lounge.passage.trip.order('line')), '')
        await advance(21)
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
