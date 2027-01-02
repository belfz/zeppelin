// Run node scripts/dumbwaiter-review.mjs --take=lift [--record].
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { aboard, alongside, dest } from './crossing-fixture.mjs'
import { appliances } from './galley-action-fixture.mjs'
import { cycle } from '../src/dumbwaiter-sound.js'
const galley = { level: 'galley', x: 90.84, y: 3.88, yaw: 1.215, pitch: -0.165 }
const pantry = { level: null, x: 91.14, y: 3.98, yaw: 1.41, pitch: -0.14 }
const packet = alongside(galley)
await aboard(packet, async (controls) => {
  const { page, step, press, still } = controls
  const { status, go, cue, advance, finish } = await appliances(controls, cycle.end)
  const check = async (target, label) => {
    const info = await page.evaluate(() => {
      const { ship, lift } = lounge
      const trays = ship.children.filter((x) => x.userData.trayId)
      return [
        lift.position,
        lift.running,
        ...lift.shutters,
        ...trays.map((n) => [n.name, n.uuid, n.position.y]),
      ]
    })
    if (target == null) {
      assert.ok(info[1] && info[0] > 0 && info[0] < 1 && !info[2] && !info[3], JSON.stringify(info))
    } else assert.deepEqual(info.slice(0, 4), [target, false, 1 - target, target])
    const focus = await status()
    assert.equal(focus.action, label, JSON.stringify(focus))
    assert.equal(focus.mark, !!label)
    return info
  }
  await page.evaluate(() => {
    lounge.passage.trip.clock.frameDelta = () => 1000 / 30
    draw(86)
    lounge.passage.trip.clock.frameDelta = () => 0
  })
  const start = await check(0, 'Send up')
  await still('galley-loaded', true)
  await advance(26)
  await cue()
  await advance(7)
  await page.keyboard.press('e')
  await advance(15)
  await still('galley-closed', true)
  // Look along the guides through the same diagnostic section as #69.
  // Leave the shutter and carriage models intact.
  async function section(fov) {
    await page.keyboard.press('2')
    await page.evaluate((fov) => {
      const { controls, camera } = lounge
      controls.minDistance = 1
      controls.target.set(93.15 - 125, -16.03, -4.54)
      camera.position.set(80 - 125, -16.03, -4.54)
      camera.near = 12.9
      camera.fov = fov
      camera.updateProjectionMatrix()
      controls.update()
    }, fov)
  }
  await section(27)
  await advance(28, false)
  await still('section')
  await check(null, null)
  await advance(26, false)
  await page.keyboard.press('3')
  await page.evaluate((p) => Object.assign(lounge.walk, p), pantry)
  await advance(4)
  await still('pantry-closed', true)
  await advance(41)
  const top = await check(1, 'Send down')
  await still('pantry-loaded', true)
  assert.deepEqual(
    top.slice(4).map(([name, id]) => [name, id]),
    start.slice(4).map(([name, id]) => [name, id]),
  )
  assert.deepEqual(
    top
      .slice(4)
      .map((row, i) => +(row[2] - start[i + 4][2]).toFixed(2))
      .sort(),
    [0, 2.88],
  )
  await advance(19)
  await cue()
  await advance(24)
  await page.keyboard.press('e')
  await section(19)
  await advance(29, false)
  await check(null, null)
  await advance(25, false)
  await page.keyboard.press('3')
  await page.evaluate((p) => Object.assign(lounge.walk, p), galley)
  await advance(40)
  await check(0, 'Send up')
  finish()
  // Walk to the other hatch without using a bookmark, starting the lift again.
  await press('e')
  const walk = async (x, y) => {
    const [a, b] = await page.evaluate(
      ({ x, y }) => {
        const w = lounge.walk
        const dx = x - w.x,
          dy = y - w.y
        w.yaw = Math.atan2(dx, dy)
        w.keys.add('KeyW')
        draw(Math.round((Math.hypot(dx, dy) * 30) / 2.4))
        w.keys.clear()
        return [w.x, w.y]
      },
      { x, y },
    )
    assert.ok(Math.hypot(x - a, y - b) < 0.08, 'Blocked on way to ' + [x, y] + ' at ' + [a, b])
  }
  for (const [x, y] of [
    [91.06, 2.3],
    [91.05, -6.61],
    [92.52, -6.61],
    [92.52, 0.46],
    [91.14, 2.38],
    [91.14, 3.98],
  ])
    await walk(x, y)
  await go({ yaw: pantry.yaw, pitch: pantry.pitch })
  await check(1, 'Send down')
  await press('e')
  await step(44)
  await press('Escape')
  const paused = await check(null, null)
  await step(21)
  assert.deepEqual(await check(null, null), paused)
  await press('Escape')
  await step(83)
  await check(0, 'Call lift')
  await press('e')
  await step(116)
  await check(1, 'Send down')
  await go('Serving pantry')
  await check(1, 'Send down')
  await go(galley)
  await check(1, 'Call lift')
  await press('e')
  await step(120)
  await check(0, 'Send up')
  await go({ level: 'galley', x: 88.49, y: 4.1, yaw: -0.239, pitch: -0.203 })
  assert.equal((await status()).action, 'Bring to a simmer')
  await go('Galley')
  assert.match((await status()).action, /Turn off · Galley/)
  console.log(
    'Round trip, shutter interlock, same tray, two calls, blocked repeats, walk upstairs, camera change, pause and nearby interactions pass.',
  )
})
writeFileSync(join(dest, 'lift.json'), packet)
