import assert from 'node:assert/strict'
import { missionTime, VoyageClock } from '../src/voyage-clock.js'
import { equip } from '../src/passage/airship.js'
import { approachSite, outposts } from '../src/passage/drop/outposts.js'
import { scheduleForecast } from '../src/passage/forecast.js'
import { FreightRun } from '../src/passage/freight.js'
import { ports, route, voyageRates } from '../src/passage/route.js'
import { journeyMinutes, passengerFare } from '../src/passage/timetable.js'

const start = { port: 'seeburg' }
const field = { site: approachSite(outposts.valley.site, 'seeburg'), drops: 2 }
const mast = { port: 'valdora', pickups: 2 }
const finish = { port: 'falkenau' }
const stops = [start, field, mast, finish]
const run = new FreightRun({ skySeed: 11 })
const departed = missionTime(run.clock)
const group = { minutes: journeyMinutes(stops, 0, 2), tickets: 400, from: 0, to: 2, departed }
const forecast = (next = 1, prior) => scheduleForecast(run, stops, next, group, prior)
const move = (s, t = 0, heading = route.course, speed = route.cruise) => {
  run.ship = equip({ ...run.ship, s, t, heading }, speed)
}
const after = (minutes) => run.clock.setTime(departed + 60_000 * minutes)
assert.equal(scheduleForecast(run, stops, 1, null), null)
const boarding = scheduleForecast(run, stops, 1, { ...group, departed: null })
assert.equal(boarding.text, 'Schedule starts at cast-off')
assert.equal(forecast(3), null)
run.transition('cruise')
run.port = null
move(30000)
after(20)
const first = forecast()
assert.ok(first.margin > 0 && first.text.endsWith('min ahead of schedule'))
for (const rate of voyageRates) {
  run.setCompression(rate)
  run.clock.setCalendar(Date.UTC(1948 - rate, 0, 1))
  assert.deepEqual(forecast(), first)
}
run.clock = new VoyageClock(JSON.parse(JSON.stringify(run.clock)))
assert.deepEqual(forecast(), first)
run.weather = 'foehn'
assert.ok(forecast().margin > first.margin)
run.weather = 'calm'
move(30000, 0, 90, 45)
assert.ok(forecast().margin > first.margin)
move(30000, 0, 90, 25)
assert.ok(forecast().margin < first.margin)
move(30000, 0, 90, 0)
assert.match(forecast().text, /Awaiting cruise/)
move(30000, 0, 270)
assert.match(forecast().text, /resumes on course/)
move(30000, 20000)
after(35)
assert.ok(forecast().margin < first.margin)
run.phase = 'circuit'
assert.match(forecast().text, /Going around/)
run.phase = 'cruise'

// Holding for two cases, then making one drop and staying an extra hour.
move(field.site.s, field.site.t, 90, field.site.wind)
run.airCrane = {}
run.freight = [{ rig: {} }, { rig: {} }, {}]
const both = forecast()
run.freight[0].drop = { end: 4 }
assert.equal(forecast().margin, both.margin + 1)
after(95)
assert.ok(forecast().margin < -35)
assert.equal(run.balance, 0)
run.airCrane = null

// With 108 km to Valdora at cruise, 60 min plus approach remain.
move(ports.valdora.s - 108_000)
const onTime = group.minutes - 62
after(onTime)
assert.equal(forecast(2).text, 'On schedule')
after(onTime + 18)
assert.equal(forecast(2).text, '18 min behind schedule')
const near = forecast(2)
after(onTime + 17.99)
assert.equal(forecast(2, near).text, near.text)
after(onTime + 34.99)
const full = forecast(2)
assert.equal(full.reduction, 0)
after(onTime + 35)
assert.equal(forecast(2, full).reduction, 1)
after(onTime + 45)
assert.equal(forecast(2).text, '45 min behind schedule · est. −3% fare')
after(group.minutes + 80)
run.phase = 'secured'
assert.equal(forecast(2), null)
assert.equal(passengerFare(group, missionTime(run.clock)).net, 360)
assert.equal(run.balance, 0)

// A through party still needs a pickup and the curved airway over Hochgrat.
const through = { ...group, to: 3, minutes: journeyMinutes(stops, 0, 3) }
run.phase = 'berth'
run.freight = [{ location: 'warehouse' }, { location: 'secured' }]
const onward = () => scheduleForecast(run, stops, 3, through).margin
after(group.minutes)
const arriving = onward()
run.freight[0].location = 'secured'
assert.equal(onward(), arriving + 1)
after(group.minutes + 20)
assert.ok(onward() < arriving - 17)
console.log('Verified forecasts through a detour, airdrop, exchange and final approach.')
