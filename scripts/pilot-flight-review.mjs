// Short fixed-step scenes. The normal renderer and flight simulation run on
// every frame. Only the approach to the hook starts from a prepared position.
import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'

const record = process.argv.includes('--record')
const before = process.argv.includes('--original')
for (const freight of [false, true])
  await review('pilot-' + (freight ? 'freight' : 'sandbox'), async (page, out, errors) => {
    const { stop, press } = await captain(page, out, errors)
    if (freight) {
      await page.evaluate(() => lounge.passage.enter('load'))
      await page.setInputFiles('#trip-import', 'docs/scout/freight/02-free-flight.json')
      await page.waitForSelector('#quadrant')
      await page.evaluate(() => {
        lounge.passage.trip.clock.frameDelta = () => 0
      })
      await press('e')
      await page.evaluate(() => lounge.walk.releaseMouse())
    }
    await stop('Scout bay')
    await page.waitForSelector('#ladder:has-text("the Lark")')
    const film = record && freight
    await page.addStyleTag({ content: 'body > :not(canvas) {display:none!important}' })
    // Give the renderer the same frame times regardless of screenshot speed.
    await page.evaluate(
      async ({ film, before }) => {
        const { ship, flight: f, walk, camera, T, passage } = lounge
        const plane = ship.children.find((n) => n.userData.scoutPart === 'airframe')
        const pilot = plane.children.find((n) => n.userData.scoutPart === 'pilot')
        const cloth = pilot.getObjectByName('Lark • flying scarf')
        if (!before && !cloth) throw Error('Missing scarf on fitted Lark')
        if (pilot.visible) throw Error('Pilot visible when stowed')
        const raf = window.requestAnimationFrame.bind(window)
        const callbacks = []
        window.requestAnimationFrame = (cb) => callbacks.push(cb)
        let t = await new Promise((r) => raf(r))
        const dt = film ? 1000 / 24 : 50
        if (passage.trip) passage.trip.clock.frameDelta = () => (f.paused ? 0 : dt)
        const tip = new T.Vector3(),
          v = new T.Vector3()
        let lastTip,
          peak = 0
        const cameraFix = (u) => {
          const azimuth = -0.62 + u * 1.1
          const centre = new T.Vector3(1, 0.78, 0.1)
          const eye = centre
            .clone()
            .add(
              new T.Vector3(
                Math.sin(azimuth) * 2.08,
                0.36 + 0.2 * Math.cos(u * 6),
                Math.cos(azimuth) * 2.08,
              ),
            )
          camera.position.copy(plane.localToWorld(eye))
          camera.up.set(0, 1, 0).applyQuaternion(plane.quaternion)
          camera.near = 0.04
          camera.fov = 33
          camera.updateProjectionMatrix()
          camera.lookAt(plane.localToWorld(centre))
          camera.updateMatrixWorld()
        }
        window.stepPilot = ({ keys = '', frames = 1, u }) => {
          walk.keys.clear()
          for (const key of keys) walk.keys.add('Key' + key)
          if (u !== undefined) lounge.beginRender = () => cameraFix(u)
          else delete lounge.beginRender
          for (let i = 0; i < frames; i++) {
            t += dt
            const batch = callbacks.splice(0)
            if (!batch.length) throw Error('Frame missed')
            for (const cb of batch) cb(t)
            if (pilot.visible !== f.active) throw Error('Pilot visibility ' + f.phase)
            if (f.phase === 'crash') throw Error(f.notice)
            if (cloth) {
              const pos = cloth.geometry.attributes.position
              if (!pos.array.every(Number.isFinite)) throw Error('Invalid cloth coordinates')
              tip.fromBufferAttribute(pos, pos.count - 1)
              if (lastTip && f.active) peak = Math.max(peak, lastTip.distanceTo(tip))
              lastTip = v.copy(tip)
            }
          }
          return {
            phase: f.phase,
            paused: f.paused,
            tip: tip.toArray(),
            peak,
            speed: f.speed,
            bank: f.bank,
            version: cloth?.geometry.attributes.position.version,
            visible: pilot.visible,
          }
        }
        window.startCatch = () => {
          f.resetControls()
          f.speed = 35
          f.pitch = f.bank = f.yaw = 0
          f.position.copy(f.home)
          f.position.x += 0.1
          f.armed = true
        }
      },
      { film, before },
    )
    await press('e')
    const step = (frames, keys = '', u) =>
      page.evaluate((arg) => window.stepPilot(arg), { frames, keys, u })
    const fps = film ? 24 : 20
    const rest = await step(fps)
    assert.equal(rest.phase, 'launch')
    const launch = await step(5 * fps)
    assert.equal(launch.phase, 'launch')
    const cruise = await step(5 * fps)
    assert.equal(cruise.phase, 'flying')
    if (!before) assert.ok(cruise.tip[0] - rest.tip[0] > 0.25)
    await press('Escape')
    const frozen = await step(2)
    assert.ok(frozen.paused)
    assert.deepEqual(frozen.tip, cruise.tip)
    assert.equal(frozen.version, cruise.version)
    await press('Escape')
    const resumed = await step(1)
    assert.ok(!resumed.paused)
    if (!before) assert.ok(resumed.version > frozen.version)
    let frame = 0
    async function fly(seconds, keys) {
      if (!film) return step(seconds * fps, keys)
      let r
      for (let i = 0; i < seconds * fps; i++) {
        const u = 0.5 - 0.5 * Math.cos((Math.PI * frame) / (9 * fps))
        r = await step(1, keys, u)
        await page.screenshot({
          path: out + '/flight-' + String(frame++).padStart(3, '0') + '.jpg',
          quality: 94,
        })
      }
      return r
    }
    await fly(2, '')
    const fast = await fly(3, 'W')
    assert.ok(fast.speed > 70)
    const bank = await fly(0.5, 'D')
    assert.ok(Math.abs(bank.bank) > 0.2)
    const brake = await fly(3.5, 'S')
    assert.ok(brake.speed < 40)
    let high = 0,
      low = 0
    for (let i = 0; i < 16; i++) {
      const { bank } = await step(fps / 4, 'A')
      high = Math.max(high, bank)
      low = Math.min(low, bank)
    }
    assert.ok(high > 2.55 && low < -2.55)
    await page.evaluate(() => window.startCatch())
    const caught = await step(3, 'S')
    assert.equal(caught.phase, 'recover')
    const settled = await step(8 * fps)
    assert.equal(settled.phase, 'recover')
    if (!before) assert.ok(Math.abs(settled.tip[1] - rest.tip[1]) < 0.04)
    const aboard = await step(fps)
    assert.ok(!aboard.visible && aboard.phase === 'parked')
    console.log(
      freight ? 'Freight' : 'Sandbox',
      'launch, freeze, boost, bank, brake, roll, capture and stow',
      rest.tip,
      cruise.tip,
      fast.speed,
      brake.speed,
      settled.peak,
    )
  })
