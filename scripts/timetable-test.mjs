import assert from 'node:assert/strict'
import { missionTime } from '../src/voyage-clock.js'
import { outposts } from '../src/passage/drop/outposts.js'
import { FreightRun } from '../src/passage/freight.js'
import { Passage, voyageRates } from '../src/passage/route.js'
import { journeyMinutes, passengerFare } from '../src/passage/timetable.js'

const seeburg = { port: 'seeburg' }
const auenhof = { site: outposts.valley.site, drops: 2 }
const valdora = { port: 'valdora', pickups: 2 }
const falkenau = { port: 'falkenau' }
const express = [seeburg, auenhof, valdora, falkenau]
const minutes = journeyMinutes(express, 0, 2)
assert.equal(minutes, 190)
assert.ok(minutes > journeyMinutes([seeburg, valdora], 0, 1))
assert.ok(minutes < journeyMinutes([seeburg, falkenau, valdora], 0, 2))
assert.equal(journeyMinutes(express, 2, 3), journeyMinutes([valdora, falkenau], 0, 1))
assert.throws(() => journeyMinutes(express, 0, 1))
assert.throws(() => journeyMinutes(express, 2, 2))

const group = { tickets: 400, minutes, departed: Date.UTC(1936, 5, 1, 8, 30) }
for (const [delay, adjustment] of [
  [-25, 20],
  [0, 20],
  [10, 20],
  [11, 19],
  [20, 10],
  [29, 1],
  [30, 0],
  [34, 0],
  [35, -4],
  [45, -12],
  [79, -36],
  [80, -40],
  [220, -40],
]) {
  const arrival = group.departed + (minutes + delay) * 60_000
  for (const t of [arrival, arrival + 59_999])
    assert.deepEqual(passengerFare(group, t), {
      tickets: 400,
      minutes: minutes + delay,
      late: Math.max(0, delay),
      adjustment,
      net: 400 + adjustment,
    })
}
assert.throws(() => passengerFare(group, group.departed - 1))
assert.equal(passengerFare({ ...group, tickets: 429 }, group.departed + minutes * 60_000).net, 450)

// Use the same fixed-step clock as play. A calendar edit, a pause and
// the first browser frame long after a reload contribute no travel time.
let voyage = new Passage({ utcMs: group.departed, skySeed: 42 })
const advance = (run, seconds) => run.advance(seconds, () => {})
for (const [rate, seconds] of [
  [20, 60],
  [5, 120],
  [1, 180],
]) {
  voyage.setCompression(rate)
  advance(voyage, seconds)
  voyage.pause(true)
  advance(voyage, 800)
  voyage.clock.setCalendar(Date.UTC(rate === 5 ? 1912 : 1957, 0, 1))
  voyage.pause(false)
  voyage = Passage.restore(JSON.parse(JSON.stringify(voyage)))
  voyage.frame(3_600_000, () => assert.fail('Unexpected offline progress'))
}
assert.equal(missionTime(voyage.clock) - group.departed, 33 * 60_000)
for (const rate of voyageRates) {
  const run = new FreightRun({ utcMs: group.departed, skySeed: 23 })
  run.ship.s = 100_000
  run.transition('cruise')
  run.setCompression(rate)
  advance(run, (60 * 32) / rate)
  run.ship.s = 400
  run.setCompression(rate)
  assert.equal(run.rate, 1)
  advance(run, 60)
  const fare = passengerFare({ ...group, minutes: 13 }, missionTime(run.clock))
  assert.equal(fare.minutes, 33)
  assert.equal(fare.adjustment, 10)
}
console.log('Verified passenger schedules, automatic slowdowns and whole-minute fares.')
