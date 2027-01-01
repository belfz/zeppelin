import { browseTo } from './mission-fixture.mjs'
import { market } from './market-fixture.mjs'
import assert from 'node:assert/strict'
import { takeoff } from './takeoff.mjs'
import { crane } from './crane-fixture.mjs'
import { validTimes } from '../src/passage/journey.js'

// A new game from the title, a physical walk from the wheel and just
// the gauges the player can see. Share the arrival pilot with mast freight.
export async function airmail({
  page,
  result,
  quick,
  real,
  home,
  wave,
  crash,
  press,
  click,
  action,
  slot,
  shot,
  event,
  unlock,
  approach,
  prompt,
}) {
  const wait = (s, timeout = 14000) => page.waitForSelector(s, { timeout })
  const read = (s) => page.locator(s).innerText()
  const hold = async (key, fn) => {
    await page.keyboard.down(key)
    try {
      await fn()
    } finally {
      await page.keyboard.up(key)
    }
  }
  const until = async (test, value, dt = 0, timeout = 52000) => {
    // The voyage clock ignores gaps over two seconds as a sleeping machine.
    if (quick && dt) await page.evaluate((dt) => (window.skipMs = dt), Math.min(dt, 1650))
    await page.waitForFunction(test, value, { timeout })
  }
  const reach = async (metres, dt) =>
    until(
      (n) => {
        const t = document.querySelector('#route-card strong').textContent
        const m = t.match(/([0-9.]+)\s*(km|m)$/)
        if (!m || Number(m[1]) * (m[2] === 'm' ? 1 : 1000) > n) return false
        window.skipMs = 0
        return true
      },
      metres,
      dt,
      real ? (quick ? 395000 : 10200000) : quick ? 52000 : 290000,
    )
  const location = (name) =>
    until((n) => document.querySelector('#location span').textContent === n, name)
  const begin = Date.now()
  const h = crane(page),
    pads = ['P03', 'S05', 'P06']
  await browseTo(page, action, 'valley')
  await event('Booking and loading')
  await shot('quote')
  await action('accept')
  await prompt('Operate hoist')
  await press('e')
  await wait('#loading-desk[open]')
  for (const [i, pad] of pads.entries()) {
    if (i) await h.travel('S04')
    await h.raise()
    await h.travel(pad)
    await h.lower()
  }
  await shot('loaded')
  await press('h')
  await wait('#quadrant')
  if (crash || real) {
    await press('p')
    if (crash) await action('collision')
    if (real) await click('.pace label:has(input[value="1"])')
    await press('p')
  }
  await press('k')
  await page.waitForFunction(() => document.querySelector('#quay').textContent.includes('Undock'))
  await press('k')
  await event('Departure')
  await takeoff(page, { quick, handover: () => event('Handover') })
  await press('3')
  await event('Cruise to Auenhof')
  await reach(7850, real ? 1650 : 1340)
  await wait('#drop-inbound')
  await press('g')
  await press('c')
  await event('Arrival at field')
  await reach(4200, 800)
  await press('c')
  await reach(1200, 480)
  await press('c')
  await reach(340, 255)
  await shot('decelerate')
  // Read the braking prompt. Do not feed a value from the flight model to the controls.
  await until(
    () => {
      if (!document.querySelector('#drop-inbound strong').textContent.includes('Match wind now'))
        return false
      window.skipMs = 0
      return true
    },
    null,
    90,
    16000,
  )
  await press('z')
  await event('Turning into wind')
  await until(
    () => {
      if (!document.querySelector('#drop-inbound.made')) return false
      window.skipMs = 0
      return true
    },
    null,
    220,
  )
  console.log(await read('#drop-inbound'))
  await shot('parked')
  await event('Ladder and walk to S04')
  const start = Date.now()
  await press('e')
  await hold('s', () => prompt('Climb to forward service'))
  await press('e')
  await location('Forward service')
  await hold('w', async () => {
    await location('Cargo hold')
    // The S04 opening lies 20 m from the entry to the hold. Stay in
    // the clear centre aisle and turn left just short of its centre.
    await page.waitForTimeout(8340)
  })
  await hold('a', () => prompt('Parachute crane'))
  await unlock()
  await shot('hatch')
  result.walk = (Date.now() - start) / 1000
  console.log('Walk', result.walk, 's')
  await press('e')
  await wait('#loading-desk[open]')
  const releases = []
  for (const [i, pad] of pads.entries()) {
    await event('Rigging case ' + (i + 1))
    await h.travel(pad)
    await h.raise()
    await h.travel('S04')
    await h.operate()
    const lever = '#loading-desk[open] [data-load=operate].release:enabled'
    await wait(lever, 35000)
    if (!i) {
      await shot('release')
      await page.waitForTimeout(2000)
      await wait(lever, 35000)
    }
    await event('Drop ' + (i + 1))
    const before = await read('#drop-board')
    await h.operate()
    await wait('[data-load=skip]')
    if (i === 1) {
      await press('p')
      const frozen = await page.textContent('#drop-board')
      await page.waitForTimeout(620)
      assert.equal(await page.textContent('#drop-board'), frozen)
      await press('p')
    }
    await wait('#drop-board[data-state=won]')
    const after = await read('#drop-board')
    assert.match(after, new RegExp('Case ' + (i + 1) + ' delivered', 'i'))
    console.log(after.split('\n').slice(-2).join(' · '))
    releases.push({ before, after })
    await wait('#loading-desk[open] [data-load=bridge]')
    if (!i) {
      await event('Save on foot and restore')
      await press('p')
      await click('[data-load=files]')
      await action('write')
      await wait('#file-result:has-text("saved locally")')
      const save = await slot('voyage')
      assert.equal(save.freight[0].location, 'delivered')
      assert.equal(save.compression, real ? 1 : 20)
      await page.locator('.save-record button', { hasText: 'Resume voyage' }).click()
      await action('open-record')
      await prompt('Parachute crane')
      await press('e')
      await wait('#loading-desk[open]')
    }
  }
  await wait('#drop-account')
  assert.match(await read('#drop-account'), /660 ℳ credited/)
  await page.waitForTimeout(720)
  await shot('payout')
  await click('[data-load=port-seeburg]')
  await press('Escape')
  await page.waitForSelector('#loading-desk', { state: 'hidden' })
  assert.equal(await read('#drop-paid'), '660 ℳ balance')
  await wait('#route-card strong:has-text("Seeburg")')
  await press('1')
  await wait('#watch-loads')
  await press('4')
  await wait('#watch-loads[aria-pressed=true]')
  await event('Three canopies')
  await page.waitForTimeout(3500)
  await shot('flight')
  await press('3')
  await press('h')
  await wait('#quadrant')
  await press('m')
  await wait('.drop-tally')
  assert.match(await read('.drop-tally'), /660 ℳ paid/)
  await wait('[data-action=port-seeburg][aria-pressed=true]')
  const port = home ? 'Seeburg' : 'Valdora'
  if (!home) {
    await action('port-valdora')
    await wait('[data-action=port-valdora][aria-pressed=true]')
  }
  await shot('chart')
  await press('m')
  await event('Cruise to ' + port)
  await press('v')
  await press('c')
  // Clear the terrain before crossing Silver Pass or turning home.
  // Correct for the wind again on leaving the local bubble.
  await hold('ArrowUp', () =>
    until(
      () => {
        if (parseFloat(document.querySelector('[data-value=altitude]').textContent) < 2015) return false
        window.skipMs = 0
        return true
      },
      null,
      330,
      real && !quick ? 240000 : 120000,
    ),
  )
  await press('j')
  await press('c')
  await reach(home ? 52000 : 232000, real ? 1650 : 450)
  await press('c')
  await reach(home ? 37500 : 210000, real ? 1650 : 1280)
  await press('c')
  await event('Clear of field')
  if (real) await reach(37100, 1650)
  await approach(0)
  await event('Expenses at ' + port)
  const state = await slot('port')
  assert.equal(state.crash, crash)
  const receipt = state.receipts.at(-1)
  console.log('Office', receipt?.fee, receipt?.net, receipt?.balance)
  assert.equal(receipt.destination, port.toLowerCase())
  assert.equal(receipt.fee, 660)
  assert.ok(receipt.paidAt < receipt.captured)
  assert.equal(receipt.balance, 660 - receipt.bunker)
  assert.match(await read('.invoice .gross'), /Paid in flight/)
  assert.equal(receipt.complete, true)
  assert.equal(receipt.mass, 1480)
  assert.equal(receipt.passes, wave ? 1 : 0)
  assert.ok(validTimes(receipt.timings, Math.round(receipt.seconds * 60)))
  result.legs.push({ wallSeconds: (Date.now() - begin) / 1000, releases, receipt })
  await page.waitForTimeout(700)
  await shot('receipt')
  await click('.journey summary')
  assert.match(await page.innerText('.journey'), /Undocked .* · Docked .* UTC/)
  assert.equal(await page.innerText('.journey dt:has-text("Undocking") + dd'), '0m 10s')
  await shot('log')
  await action('dispatch')
  await action('market')
  await market(page).buy('boreas-1')
  await action('close')
  const paid = await slot('port')
  assert.equal(paid.balance, receipt.balance - 300)
  assert.equal(paid.upgrades.boreas.length, 1)
  await action('close')
  await event('Back at berth')
  await page.waitForTimeout(1900)
  await event('Settled')
  const flight = result.resources['Three canopies']
  const rest = result.resources.Settled
  console.log({ flight, rest })
  assert.equal(flight.canopies, 3)
  assert.equal(rest.canopies, 0)
  assert.ok(flight.rig.maps >= 4)
  assert.ok(flight.rig.created > flight.rig.disposed)
  assert.equal(rest.rig.created, flight.rig.created)
  assert.equal(rest.rig.disposed, rest.rig.created)
  for (const name of ['Clear of field', 'Back at berth']) {
    const { canopies, rig } = result.resources[name]
    assert.equal(canopies, 0)
    assert.deepEqual(rig, rest.rig)
  }
  assert.equal(rest.geometries, result.resources['Back at berth'].geometries)
  assert.equal(rest.textures, result.resources['Back at berth'].textures)
}
