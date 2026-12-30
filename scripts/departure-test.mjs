import assert from 'node:assert/strict'
import { prepared, advance } from './dispatch-fixture.mjs'
import { flyDeparture } from './departure-fixture.mjs'
import { castTime } from '../src/passage/freight.js'
import { masts, bow, yardPosition } from '../src/passage/mooring.js'
import { angle } from '../src/passage/route.js'

assert.equal(castTime, 10)
for (const [from, m] of Object.entries(masts))
  for (const scenario of ['quiet', 'wind'])
    for (const job of ['optics', 'machinery']) {
      const shipStates = []
      for (const fps of [20, 30, 60, 144]) {
        const r = prepared({ from, job, scenario })
        const a = r.ship
        const utc = r.clock.utcMs
        for (let i = 0; i < fps * 10; i++) {
          if (i === fps * 4) {
            const state = JSON.stringify(r.ship)
            r.pause(true)
            advance(r, 90)
            assert.equal(JSON.stringify(a), state)
            assert.equal(r.phaseTime.toFixed(2), '4.00')
            r.pause(false)
          }
          assert.equal(r.phase, 'casting')
          assert.equal(r.rate, 1)
          advance(r, 1 / fps, { steer: 1, lift: -1, throttle: 1 })
          assert.ok(-yardPosition(m, bow(a)).x >= -1e-5)
        }
        assert.equal(r.phase, 'cruise')
        assert.equal(r.clock.utcMs - utc, 10000)
        assert.equal(r.realSeconds, 10)
        assert.ok(r.helm && !a.holdAltitude && !a.holdHeading && !r.assisting)
        assert.equal(a.order, 0)
        assert.equal(a.setAltitude, a.altitude)
        assert.ok(Math.abs(a.airspeed) < 0.05 && Math.abs(a.turn) < 0.1 && Math.abs(a.climb) < 0.1)
        assert.equal(a.heading, m.heading)
        assert.ok(Math.abs(a.altitude - m.altitude - 22.63) < 0.01)
        assert.ok(Math.abs(-yardPosition(m, bow(a)).x - 20) < 0.01)
        shipStates.push({ ...a })
        assert.deepEqual(shipStates[0], a)
        advance(r, 8)
        assert.ok(
          Math.abs(a.s - shipStates[0].s) < 0.1 && Math.abs(a.altitude - shipStates[0].altitude) < 0.1,
        )
        assert.ok(a.heading === m.heading && !r.assisting)
        const sign = fps === 20 ? -1 : 1
        advance(r, 0.5, { steer: sign, lift: 1, throttle: 1 })
        assert.ok(a.climb > 0 && a.airspeed > 0 && a.turn * sign > 0)
        if (fps === 20 || fps === 60) {
          if (fps === 20) r.setCompression(1)
          flyDeparture(r, sign)
          assert.ok(a.holdAltitude && a.holdHeading)
          assert.ok(Math.abs(angle(a.heading - r.fix.course)) < 1)
          assert.ok(Math.abs(a.altitude - 2050) < 15)
          assert.equal(r.rate, fps === 20 ? 1 : 20)
        }
      }
      const a = shipStates[0]
      console.log(
        from,
        job,
        scenario,
        '10.0 s',
        a.altitude.toFixed(2) + ' m ASL',
        a.heading + '°',
        (a.airspeed * 3.6).toFixed(1) + ' km/h',
        'bow gap ' + (-yardPosition(m, bow(a)).x).toFixed(2) + ' m',
      )
    }
