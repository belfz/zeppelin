import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import assert from 'node:assert/strict'

// Fixed lens and ship-relative positions for the ordinary orbit and
// close-ups. The 12 m lens placement is for inspection of the bearings.
await review(
  'airframe',
  async (page, out, errors) => {
    const { click, action, press, stop } = await captain(page, out, errors)
    await press('1')
    await click('#sail')
    await action('start')
    await press('1')
    const hide = await page.addStyleTag({ content: 'body > :not(canvas){display:none!important}' })
    await page.evaluate(() => {
      const {
        passage: { trip },
        controls,
      } = lounge
      controls.minDistance = 5
      trip.setCompression(false)
      trip.clock.setTime(Date.UTC(1936, 5, 1, 7, 30))
      Object.assign(trip.ship, { s: 110000, t: 0, order: 0, airspeed: 0, rpm: 0 })
    })
    const camera = async (target, eye) =>
      page.evaluate(
        ([at, pos]) => {
          lounge.controls.target.fromArray(at)
          lounge.camera.position.fromArray(pos)
          lounge.controls.update()
        },
        [target, eye],
      )
    const shot = async (label) => {
      await page.waitForTimeout(140)
      await page.screenshot({ path: out + '/' + label + '.jpg', quality: 94 })
      assert.deepEqual(errors, [])
      console.log(label)
    }
    const rotor = () =>
      page.evaluate(() => {
        const all = lounge.ship.children.filter((n) => n.name.startsWith('Rotor'))
        if (all.length !== 4) throw Error('Missing rotor')
        return all.map((n) => [
          n.rotation.x,
          n.getObjectByName('Airscrew exposure').visible,
          n.children.some((c) => c.visible && c.name !== 'Airscrew exposure'),
        ])
      })
    const engine = () => camera([-13.4, -12.5, 21.4], [-3.4, -11, 27.1])
    if (!process.argv.includes('--tail'))
      for (const [label, speed, delay] of [
        ['stop', 0, 6300],
        ['slow', 5, 1750],
        ['cruise', 30, 2500],
        ['full', 34, 1700],
        ['coast', 0, 980],
        ['rest', 0, 5550],
      ]) {
        await engine()
        await page.evaluate((speed) => {
          Object.assign(lounge.passage.trip.ship, { order: speed, airspeed: speed, rpm: speed / 34 })
        }, speed)
        await page.waitForTimeout(delay)
        await shot('engine-' + label)
        const spins = await rotor()
        if (label !== 'coast')
          for (const [angle, sweep, solid] of spins) {
            assert.equal(sweep, speed > 5)
            assert.equal(solid, speed <= 5)
            assert.equal(angle, spins[0][0])
          }
        await camera([0, 0, 0], [198, 38, 148])
        await shot('orbit-' + label)
        if (label === 'cruise') {
          await press('p')
          const frozen = await rotor()
          await page.waitForTimeout(310)
          assert.deepEqual(await rotor(), frozen)
          await press('p')
        }
        if (label === 'rest') assert.deepEqual(await rotor(), spins)
      }
    // Read the live pivots after the ordinary flight controller poses them.
    const pose = () =>
      page.evaluate(() => {
        const a = lounge.passage.trip.ship
        const leaves = lounge.ship.children.filter((n) => n.userData.tailSurface)
        if (leaves.length !== 4) throw Error('Missing steering surface')
        for (const n of leaves) {
          const rudder = n.userData.tailSurface === 'rudder'
          const angle = rudder ? n.rotation.y : n.rotation.z
          const helm = rudder ? (24 * a.turn) / 4.6 : (22 * a.climb) / 5
          if (Math.abs(angle * (180 / Math.PI) - helm) > 0.0001) throw Error(n.name + ' out of step')
        }
        return [a.turn, a.climb]
      })
    const aft = () => camera([95, 0, 0], [157, 21, 33])
    const pin = () => camera([105.5, 14, 0], [110.3, 15, 7.3])
    await page.evaluate(() => {
      Object.assign(lounge.passage.trip.ship, {
        order: 30,
        airspeed: 30,
        altitude: 2300,
        holdHeading: false,
        holdAltitude: false,
      })
    })
    await aft()
    await shot('tail-neutral')
    for (const [name, yaw, lift] of [
      ['right', 'd', 'ArrowUp'],
      ['left', 'a', 'ArrowDown'],
    ]) {
      await page.keyboard.down(yaw)
      await page.keyboard.down(lift)
      await page.waitForTimeout(1860)
      const sign = yaw === 'd' ? 1 : -1
      const state = await pose()
      assert.ok(
        state.every((v) => v * sign > 4),
        state,
      )
      await shot('tail-' + name)
      await press('p')
      await page.keyboard.up(yaw)
      await page.keyboard.up(lift)
      const frozen = await pose()
      await page.waitForTimeout(160)
      assert.deepEqual(await pose(), frozen)
      await press('p')
      await page.keyboard.down(yaw)
      await page.keyboard.down(lift)
      await pin()
      await shot('hinge-' + name)
      await aft()
      await page.keyboard.up(yaw)
      await page.keyboard.up(lift)
    }
    await page.waitForTimeout(3950)
    assert.ok((await pose()).every((v) => Math.abs(v) < 0.025))
    await page.evaluate(() => {
      const r = lounge.passage.trip
      r.setCompression(true)
      Object.assign(r.ship, {
        setHeading: r.ship.heading + 60,
        setAltitude: 3200,
        holdHeading: true,
        holdAltitude: true,
      })
    })
    await press('2')
    await page.waitForTimeout(1350)
    assert.ok((await pose()).every((v) => v > 3))
    await press('3')
    if (await page.evaluate(() => lounge.passage.trip.helm)) await press('e')
    await hide.evaluate((n) => n.remove())
    await stop('Aft gallery')
    await page.evaluate(() => Object.assign(lounge.walk, { yaw: Math.PI / 2, pitch: 0 }))
    await shot('aft-gallery')
    assert.ok((await pose())[0] > 3)
  },
  { viewport: { width: 1440, height: 900 } },
)
