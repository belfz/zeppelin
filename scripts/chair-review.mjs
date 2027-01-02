// Actual voyage and keyboard controls. Sample in the two saloons, with no long flight.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { aboard, film, fps } from './crossing-fixture.mjs'
const packet = readFileSync('docs/express/saves/express/schedule.json', 'utf8')
const chairs = [
  ['window', 74.98, -8.13, 0, -0.8, Math.PI],
  ['reading', 69.45, -8.55, 0, -0.84, 2.77],
  ['dining', 67.97, 7.19, Math.PI / 2, -0.91, 0.42],
  ['opposite', 71.56, 7.19, -Math.PI / 2, -0.97, -0.44],
]
await aboard(packet, async ({ page, press, step, still }) => {
  const measure = () =>
    page.evaluate(() => {
      const {
        walk,
        camera,
        passage: { trip },
      } = lounge
      return {
        label: document.querySelector('#ladder').hidden
          ? null
          : document.querySelector('#ladder span').textContent,
        mark: !document.querySelector('#focus-point').hidden,
        eye: camera.position.toArray(),
        heading: walk.yaw,
        pitch: walk.pitch,
        seat: walk.seat?.chair.name,
        steps: window.steps,
        utc: trip.clock.utcMs,
        helm: trip.helm,
        paused: trip.paused,
      }
    })
  await page.evaluate((fps) => {
    window.steps = 0
    lounge.walk.onFootfall = () => window.steps++
    lounge.passage.trip.clock.frameDelta = () => 1000 / fps
  }, fps)
  async function approach([name, x, y, yaw, pitch]) {
    await page.evaluate(
      ({ x, y, yaw, pitch }) => {
        const { walk } = lounge
        walk.go(y < 0 ? 'Lounge' : 'Dining room')
        Object.assign(walk, { x, y, yaw, pitch })
        draw(4)
      },
      { x, y, yaw, pitch },
    )
    const state = await measure()
    assert.ok(state.mark && state.label?.startsWith('Sit'), JSON.stringify([name, state]))
    return state
  }
  let frame = 0
  await step(85)
  for (const chair of chairs) {
    const [name, , , , , glance] = chair
    const before = await approach(chair)
    await still(name + '-before', true)
    const capture = film && name !== 'reading' && name !== 'opposite'
    const advance = async (n) => {
      if (!capture) return step(n)
      for (let f = 0; f < n; f++) {
        await step()
        await still('film-' + String(frame++).padStart(3, '0'), true)
      }
    }
    await advance(26)
    await page.keyboard.press('e')
    if (!capture) {
      await step(2)
      await press('e')
    }
    if (name === 'reading') {
      await press('Escape')
      const frozen = await measure()
      assert.ok(frozen.paused)
      await step(9)
      assert.deepEqual((await measure()).eye, frozen.eye)
      await press('Escape')
    }
    await advance(31)
    const seated = await measure()
    assert.ok(seated.seat && !seated.mark && seated.label === 'Stand up', JSON.stringify(seated))
    assert.ok(seated.utc > before.utc)
    assert.ok(before.eye[1] - seated.eye[1] > 0.4)
    await still(name + '-seated', true)
    await page.keyboard.down('w')
    await press('Space')
    await advance(6)
    await page.keyboard.up('w')
    assert.deepEqual((await measure()).eye, seated.eye)
    for (let i = 1; i <= 48; i++) {
      await page.evaluate(
        ({ yaw, pitch, glance, i }) => {
          const w = lounge.walk
          const u = (1 - Math.cos((i * Math.PI) / 48)) / 2
          w.turn(yaw + (glance - yaw) * u - w.yaw, w.pitch - (pitch * (1 - u) - 0.09 * u))
        },
        { yaw: seated.heading, pitch: seated.pitch, glance, i },
      )
      await advance(1)
    }
    await still(name + '-window', true)
    await advance(28)
    if (!capture) {
      await page.evaluate(() => lounge.walk.turn(0, 20))
      await step()
      assert.ok((await measure()).pitch > -0.31)
      await still(name + '-down', true)
    }
    await page.keyboard.press('e')
    await advance(32)
    const back = await measure()
    assert.ok(!back.seat)
    assert.deepEqual(back.eye, before.eye)
    assert.equal(back.steps, before.steps)
    assert.ok(back.utc > seated.utc)
    await page.evaluate(() => lounge.walk.turn(0, 20))
    await step()
    assert.equal((await measure()).pitch, -1.49)
    await page.keyboard.down('s')
    await step(8)
    await page.keyboard.up('s')
    assert.notDeepEqual((await measure()).eye, back.eye)
    console.log(name, seated.seat, seated.eye, seated.heading)
  }
  await approach(chairs[0])
  await press('e')
  await step(30)
  await press('1')
  assert.ok(!(await measure()).seat)
  await press('3')
  await approach(chairs[2])
  await press('e')
  await step(12)
  await press('h')
  const helm = await measure()
  assert.ok(helm.helm && !helm.seat && !helm.mark)
  console.log('Clear on orbit and on transfer to helm. Frames', frame)
})
