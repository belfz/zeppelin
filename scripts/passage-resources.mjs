// Revisit scenery in the same WebGL context. A first pass alone cannot
// distinguish first-use uploads from fresh allocations at every visit.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { captain } from './captain-fixture.mjs'
import { review } from './review.mjs'

await review('trials', async (page, out, errors) => {
  const { click, action, press, use, begin, lift, load } = await captain(page, out, errors)
  page.setDefaultTimeout(20000)
  const rows = []
  async function measure(phase) {
    const counts = await page.evaluate(async () => {
      for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame)
      const { renderer, ship } = lounge
      let nodes = 0
      ship.traverse(() => nodes++)
      return { ...renderer.info.memory, programs: renderer.info.programs.length, nodes }
    })
    assert.deepEqual(errors, [])
    rows.push({ phase, ...counts })
    return counts
  }
  await press('1')
  await measure('viewer')
  const rounds = []
  for (let lap = 0; lap < 4; lap++) {
    const round = []
    for (const port of ['seeburg', 'valdora']) {
      await click('#sail')
      await action(port)
      await action('start')
      await press('1')
      // Shorten the waits, always allowing a render between chart steps.
      const arrived = await page.evaluate(async () => {
        const run = lounge.passage.trip
        for (let n = 0; n < 110 && run.phase === 'practice'; n++) {
          run.advance(5, (dt, v) => run.step(dt, v, {}))
          run.clock.disconnect()
          await new Promise(requestAnimationFrame)
        }
        return run.phase
      })
      assert.equal(arrived, 'arrived')
      await action('viewer')
      round.push(await measure('after ' + port))
    }
    // Load and remove a real case. Returning to the viewer must bring
    // back all the original linked equipment and retire the freight props.
    await begin('quiet')
    await use()
    await lift()
    await load('bridge')
    round.push(await measure('loaded'))
    await press('p')
    await action('viewer')
    await action('discard')
    round.push(await measure('unloaded'))
    rounds.push(round)
  }
  console.table(rows)
  writeFileSync(out + '/resources.json', JSON.stringify(rows, null, 2))
  // Allow the first pass in both directions to warm up all scenery, then
  // require stable counts at the same point in each subsequent round.
  for (const round of rounds.slice(2)) assert.deepEqual(round, rounds[1])
})
