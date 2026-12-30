import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { crane } from './crane-fixture.mjs'
import assert from 'node:assert/strict'
const touch = process.argv.includes('--touch')
const viewport = touch ? { width: 390, height: 844 } : { width: 1440, height: 900 }
await review(
  touch ? 'hoist-touch' : 'hoist',
  async (page, out, errors) => {
    const { begin, shot, press, load, use, advance, wait, action } = await captain(
      page,
      out,
      errors,
      touch,
    )
    const { operate, raise, lower, travel, turn } = crane(page, touch)
    // Measure rendered parts independently of the travel meters. A cursor
    // following the controls with a stationary crane must fail this run.
    async function inspectRig() {
      const rig = await page.evaluate(() => {
        const { passage, ship, T, lighting } = lounge
        const { pose, item, load } = passage.handling
        const bridge = ship.getObjectByName('Cargo_travelling_bridge')
        const winch = ship.getObjectByName('Cargo_winching_engine')
        const trolley = ship.getObjectByName('S04_trolley')
        const block = ship.getObjectByName('S04_block')
        const falls = ship.getObjectByName('S04_falls')
        const crate = ship.children.find((n) => n.userData.orderId === item.id)
        const end = new T.Vector3(0, -1, 0).applyMatrix4(falls.matrix)
        const look = passage.target().getWorldDirection(new T.Vector3())
        return {
          gap: Math.max(
            Math.abs(bridge.position.x - (pose.x - 125)),
            Math.abs(winch.position.z + pose.y),
            trolley.position.distanceTo(falls.position),
            Math.abs(trolley.position.x - bridge.position.x),
            Math.abs(trolley.position.z - winch.position.z),
            end.distanceTo(block.position),
            Math.abs(block.position.y - pose.hook),
            Math.abs(crate.position.x - block.position.x),
            Math.abs(crate.position.z - block.position.z),
            Math.abs(crate.position.y - load.z),
          ),
          look,
          x: bridge.position.x,
          z: winch.position.z,
          drum: ship.getObjectByName('Cargo_winch_drum').rotation.x,
          bakes: lighting.stats.workBakes,
        }
      })
      assert.ok(rig.gap < 0.001, 'Cable, block and load agree to a millimetre')
      assert.ok(
        rig.look.x > 0.2 && rig.look.z < -0.25 && rig.look.y < -0.1,
        'Angled view across the hold',
      )
      return rig
    }
    const active = () =>
      page.evaluate(() => {
        const { passage, walk, ship } = lounge
        return {
          stage: passage.handling?.stage,
          freight: passage.trip.freight.map((f) => f.bay),
          furniture: walk.nav.furniture.filter((f) => f.orderId).length,
          models: ship.children.filter((n) => n.userData.orderId).length,
          lashed: walk.nav.access.lashed,
          steps: passage.trip.steps,
          pose: passage.handling?.pose,
        }
      })
    const pause = () => (touch ? load('pause') : press('p'))
    const resume = () => (touch ? load('resume') : press('p'))
    const cancel = () => (touch ? load('close') : press('Escape'))
    const closed = () => page.waitForFunction(() => !lounge.passage.handling)
    await begin('quiet')
    await shot('hatch')
    await use()
    await wait('idle')
    await shot('operate')
    await operate()
    await wait('lifting')
    await page.waitForTimeout(600)
    await cancel()
    await closed()
    const back = await active()
    assert.deepEqual(back.freight, [null])
    assert.equal(back.models, 0)
    assert.ok(back.lashed)
    await use()
    await operate()
    await wait('lifting')
    await page.waitForFunction(() => lounge.passage.handling.time >= 2.15)
    await shot('lift')
    await pause()
    const frozen = await active()
    const lifting = await inspectRig()
    assert.equal(frozen.stage, 'lifting')
    assert.ok(!frozen.lashed)
    await page.waitForTimeout(500)
    assert.deepEqual(await active(), frozen)
    await shot('pause')
    await resume()
    await wait('raised')
    await shot('sling')
    const raised = await inspectRig()
    assert.ok(Math.abs(raised.drum - lifting.drum) > 1)
    if (!touch) {
      await press('e')
      assert.match(await page.locator('#loading-desk [role=status]').textContent(), /Keep S04/)
      await page.keyboard.down('s')
      await page.waitForFunction(() => lounge.passage.handling.pose.y < 0.7)
      await page.keyboard.up('s')
      await press('e')
      assert.ok(!(await active()).lashed)
      await shot('aisle')
      await press('h')
      assert.equal((await active()).stage, 'raised')
    }
    await travel('P03')
    await turn()
    await shot('blocked')
    assert.ok(await page.locator('[data-load=operate]').isDisabled())
    await turn()
    await shot('lane')
    const port = await inspectRig()
    assert.ok(raised.x - port.x > 4 && port.z - raised.z > 6, 'Bridge and winch both travelled')
    assert.equal(port.bakes, raised.bakes, 'Travel uses a moving shadow without rebaking the deck')
    await lower()
    await shot('stowed')
    assert.deepEqual((await active()).freight, ['P03'])
    assert.equal((await active()).models, 1)
    assert.equal((await active()).furniture, 1)
    await raise()
    await travel('S03')
    await turn()
    await operate()
    await wait('lowering')
    await page.waitForTimeout(420)
    await cancel()
    await closed()
    assert.deepEqual((await active()).freight, ['P03'])
    assert.equal((await active()).models, 1)
    assert.equal((await active()).furniture, 1)
    assert.ok((await active()).lashed)
    await use()
    await raise()
    await travel('S03')
    await turn()
    await lower()
    await shot('restowed')
    assert.deepEqual((await active()).freight, ['S03'])
    if (touch) {
      for (const [width, height] of [
        [844, 390],
        [320, 568],
        [667, 375],
        [390, 844],
      ]) {
        await page.setViewportSize({ width, height })
        await shot('width-' + width)
        assert.ok(
          await page.evaluate(() => {
            const nodes = document.querySelectorAll('#loading-desk :is(button,[data-pad])')
            return [...nodes].every((n) => {
              const b = n.getBoundingClientRect()
              return (
                !b.width ||
                (b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight)
              )
            })
          }),
        )
      }
    }
    if (touch) await load('bridge')
    else {
      for (const key of ['b', 'Shift+h']) {
        await press(key)
        assert.ok(await page.isVisible('#loading-desk'))
        assert.ok(await page.isHidden('#binoculars'))
      }
      await press('h')
    }
    await shot('helmed')
    assert.ok(await page.evaluate(() => lounge.passage.trip.helm))
    await press('k')
    await press('k')
    await advance(5)
    await shot('out')
    await press('p')
    await action('viewer')
    await action('discard')
    console.log(
      'Verified manual travel, missed drops, pause, abort, re-lift, deck collision, helm and departure.',
    )
  },
  { viewport, hasTouch: touch },
)
