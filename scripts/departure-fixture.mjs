// Instrumented test pilot. This also runs in the baseline viewer, so use
// only the same orders and axes available on the bridge, with no imports.
// Stop when clear of the field at the requested height and cruising speed.
export function flyDeparture(r, turn = 1) {
  function advance(seconds, keys = {}) {
    r.advance(seconds, (dt, v) => r.step(dt, v, keys))
  }
  if (r.phase === 'casting') advance(Math.max(0, 10 - r.phaseTime))
  if (r.phase !== 'cruise' || !r.helm) throw Error('Expected the captain to have control')
  if (r.order('cruise')) throw Error('Cruise rejected')
  const a = r.ship
  for (let i = 0; i < 6000; i++) {
    const keys = {}
    if (!a.holdHeading) {
      if (Math.abs(r.fix.turn) < 4) r.order('plot')
      else keys.steer = turn
    }
    if (!a.holdAltitude) {
      if (a.altitude + (a.climb * r.rate) / 1.45 < 2048) keys.lift = 1
      else if (a.climb < 0.24) r.order('altitude')
    }
    if (a.holdHeading && a.holdAltitude && Math.abs(a.turn) < 0.05 && r.distance > 7000) {
      r.order('plot')
      return
    }
    advance(0.1, keys)
  }
  throw Error('Departure stalled ' + JSON.stringify(r.ship))
}

export async function climb(page) {
  const run = await page.evaluateHandle(() => lounge.passage.trip)
  await page.evaluate(flyDeparture, run)
  await run.dispose()
  await page.waitForSelector('#quadrant:not(.casting)')
}
