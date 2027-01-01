// Reach the Lark from the fitted helm and return at Kestrel's full speed.
// Step the actual sortie between key presses. No scout pose is injected.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { driveFor } from '../src/passage/drive.js'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { driveWorkshop, driveLeg } from './drive-fixture.mjs'
import { record } from './drop-fixture.mjs'

const run = driveWorkshop('lark', 'engine-1', 'tank-1', 'engine-2', 'kestrel', 'clutch')
const speed = driveFor(run).ahead
const saved = record(driveLeg(run, { speed, rate: 20, scenario: 'wind' }))
if (process.argv.includes('--publish')) writeFileSync('docs/market/propulsion/intercept.json', saved + '\n')

await review('fast-carrier', async (page, out, errors) => {
  const { press, shot, advance, stop } = await captain(page, out, errors)
  const wait = selector => page.waitForSelector(selector, { timeout: 15000 })
  await page.evaluate(() => lounge.passage.enter('load'))
  await page.setInputFiles('#trip-import', {
    name: 'intercept.json', mimeType: 'application/json', buffer: Buffer.from(saved),
  })
  await wait('#quadrant')
  await page.waitForFunction(() => {
    const { ship, ambience } = lounge
    return ship.children.some(part => part.userData.fitting === 'kestrel') &&
      !!ship.getObjectByName('Helm_airspeed_200') && ambience.tune.kit === 'kestrel'
  })
  await shot('helm')
  await press('e')
  await page.evaluate(() => lounge.walk.releaseMouse())
  await stop('Scout bay')
  await wait('#ladder:has-text("Launch the Lark")')
  await press('e')
  await wait('body.flying #sortie')
  await advance(11)
  assert.equal(await page.evaluate(() => lounge.flight.phase), 'flying')
  await advance(30)
  assert.match(await page.evaluate(() => lounge.flight.caption), /^Boost/)
  await shot('astern')
  await press('r')
  const brake = await page.evaluate(() => {
    const { flight, passage: { trip } } = lounge
    for (let i = 0; i < 1200 && !trip.sortieOutcome; i++) {
      if (flight.caption.startsWith('Brake')) return flight.caption
      trip.advance(0.1, (dt, v) => trip.step(dt, v, {}))
    }
    throw Error('Could not intercept ' + trip.sortieOutcome)
  })
  assert.equal(brake, 'Brake · Aim for 210 km/h')
  await shot('brake')
  await page.keyboard.down('s')
  try {
    await advance(2.6, { lark: { brake: true } })
    assert.equal(await page.evaluate(() => lounge.flight.matched), true)
    await shot('matched')
    await advance(16, { lark: { brake: true } })
  } finally {
    await page.keyboard.up('s')
  }
  await wait('body:not(.flying) #location')
  assert.deepEqual(await page.evaluate(() => {
    const { walk, flight, passage: { trip } } = lounge
    return [walk.active, flight.phase, trip.ship.order, trip.ship.airspeed, trip.rate]
  }), [true, 'parked', speed, speed, 20])
  await shot('aboard')
})
