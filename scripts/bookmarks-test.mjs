// Real version-one exports catch changes that a round trip through two
// newly changed functions cannot. Exercise the next action after loading.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { advance, checks, elevation, nav, plan, unloadDue } from './dispatch-fixture.mjs'
import { decode, encode } from '../src/passage/snapshot.js'
import { observerAt, wrap } from '../src/passage/route.js'
import { settle } from '../src/passage/settlement.js'

function open(name) {
  const raw = readFileSync('docs/passage/bookmarks/' + name + '.json', 'utf8')
  const { trip, cabin, slot, savedAt } = decode(raw, { plan, nav, elevation })
  const expected = JSON.parse(raw)
  // These files predate the pause-menu switch, including the 1× finals.
  expected.version = 3
  expected.survey = 'shore'
  const trim = expected.state.upgrades.trim
  expected.state.trades = trim
    ? [{ version: 1, sequence: 1, id: 'trim', action: 'buy', refund: 0, ...trim }]
    : []
  const { ship, clock } = expected.state
  ship.heading = wrap(ship.heading - 32)
  ship.setHeading = wrap(ship.setHeading - 32)
  clock.observer = observerAt(ship)
  expected.state.compression = 20
  expected.state.crash = false
  expected.state.skySeed = 0
  assert.deepEqual(JSON.parse(encode(trip, cabin, slot, savedAt)), expected)
  return trip
}

const start = open('01-departure')
assert.ok(!start.sealed && start.helm && start.trim.safe)
start.sealed = true
assert.equal(start.leave(checks), '')
advance(start, 10)
assert.equal(start.phase, 'cruise')

const view = open('02-silver-pass')
const range = view.fix.range
advance(view, 60, { onDeck: true })
assert.ok(!view.helm && view.ship.holdHeading && Math.abs(range - view.fix.range - 36000) < 1)

const yard = open('04-valdora')
assert.ok(yard.upgrades.trim && yard.balance === 62 && yard.port === 'valdora')
assert.equal(yard.book('machinery', plan), '')
assert.equal(yard.job.id, 'AL-0002')

const bell = open('05-lounge')
advance(bell, 16, { onDeck: true })
assert.equal(bell.gyropilot.state, 'healthy')
advance(bell, 5, { onDeck: true })
assert.equal(bell.gyropilot.state, 'blown')
assert.ok(!bell.helm && !bell.ship.holdHeading && !bell.ship.holdAltitude)

for (const name of ['03-final', '06-crosswind', '07-missed']) {
  const trip = open(name)
  const id = trip.job.id
  const before = trip.receipts.length
  if (name === '07-missed') {
    assert.ok(trip.miss && trip.order('line'))
    assert.equal(trip.order('wave'), '')
    for (let i = 0; trip.phase === 'circuit' && i < 500; i++) advance(trip, 1)
    assert.equal(trip.phase, 'cruise')
    assert.equal(trip.passes, 1)
  }
  const corrections = [2000, 1200, 640]
  for (let i = 0; i < 2100 && trip.approach.along > 54; i++) {
    const fix = trip.approach
    if (fix.along <= corrections[0]) {
      assert.equal(trip.order('plot'), '')
      corrections.shift()
    }
    if (fix.along < 400 && trip.ship.order > 6) assert.equal(trip.order('slow'), '')
    advance(trip, 0.1, fix.along < 920 && fix.vertical > 3 ? { lift: -1 } : {})
  }
  assert.equal(trip.order('line'), '', name)
  advance(trip, 19)
  unloadDue(trip)
  const { receipt } = settle(trip, id)
  assert.ok(receipt.complete)
  assert.equal(settle(trip, id).receipt, receipt)
  assert.equal(trip.receipts.length, before + 1)
}
console.log('Reopened seven v1 exports, including the bell, three manual captures and one retry.')
