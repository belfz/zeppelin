// Exercise the real camera, aperture, moving targets, pointer lock and the
// voyage HUD. The measurement build only shortens the wait between passes.
import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { outbound } from './breakage-fixture.mjs'
import { record } from './drop-fixture.mjs'
import { captain } from './captain-fixture.mjs'

await review(
  'defence',
  async (page, out, errors) => {
    const { click, action, press, shot, advance, stop } = await captain(page, out, errors)
    page.setDefaultTimeout(10500)
    const wait = (selector) => page.waitForSelector(selector)
    const hidden = (selector) => page.waitForSelector(selector, { state: 'hidden' })
    const read = (selector) => page.locator(selector).textContent()
    const freeze = () =>
      page.evaluate(() => {
        lounge.passage.trip.clock.frameDelta = () => 0
      })
    const summary = () =>
      page.evaluate(() => {
        const r = lounge.passage.trip
        const frames = lounge.ship.children.filter((o) => o.userData.casementAxis)
        return {
          raised: lounge.passage.defence.raised,
          looking: lounge.walk.looking,
          helm: r.helm,
          rate: r.rate,
          tripped: lounge.lighting.circuits.tripped,
          paused: r.paused,
          active: r.raid?.state,
          nav: r.ship.order,
          window: frames.map((f) => f.visible && f.quaternion.angleTo(new lounge.T.Quaternion()) > 1.5),
          hp: r.raid?.planes.map((p) => p.hp),
          shots: r.raid?.round,
          damage: 100 - (r.raid?.health ?? 100),
          at: r.raid?.elapsed,
          dt: r.clock.utcMs,
          side: -Math.sign(lounge.walk.y),
          eye: lounge.camera.position.z,
          feet: -lounge.walk.y,
          yaw: lounge.walk.yaw,
          pitch: lounge.walk.pitch,
          scale: lounge.walk.lookScale,
          zoom: lounge.camera.zoom,
          bank: r.balance,
          flight: lounge.flight.phase,
          pending: r.pirateDue,
        }
      })
    const load = async (skySeed) => {
      const save = record(outbound({ skySeed, key: 'optics' }))
      if (await page.evaluate(() => !!lounge.passage.trip)) {
        await press('p')
        await action('files')
      } else await page.evaluate(() => lounge.passage.enter('load'))
      await page.setInputFiles('#trip-import', {
        name: 'cargo.json',
        mimeType: 'application/json',
        buffer: Buffer.from(save),
      })
      if (skySeed === 1) await action('open-record')
      await wait('#quadrant')
      await page.evaluate(() => lounge.passage.defence.prepare())
      await freeze()
    }
    const fire = async () => {
      await page.mouse.down()
      await page.mouse.up()
    }
    async function checkPlot() {
      const data = await page.evaluate(() => {
        const { trip } = lounge.passage
        const dial = document.querySelector('#raid-plot')
        const { width, height } = dial.getBoundingClientRect()
        const points = [...dial.querySelectorAll('.raid-track')].map((track) => {
          if (getComputedStyle(track).display === 'none') return null
          const matrix = track.querySelector('.raid-marker').transform.baseVal.getItem(0).matrix
          return [matrix.e, matrix.f]
        })
        return {
          width,
          height,
          points,
          contacts: trip.raid.planes.map((p) => (p.hp ? [p.position.x, p.position.z] : null)),
        }
      })
      assert.ok(data.width > 150 && Math.abs(data.width - data.height) < 2, 'full circular plot')
      assert.doesNotMatch(await read('#lookout'), /starboard|port|in \d+ s|watch the|side ·/i)
      for (let i = 0; i < 2; i++) {
        const p = data.points[i]
        const target = data.contacts[i]
        if (!target) {
          assert.equal(p, null)
          continue
        }
        assert.equal(Math.sign(p[0]), -Math.sign(target[1]), 'port left, starboard right')
        assert.equal(Math.sign(p[1]), Math.sign(target[0]), 'bow up')
        assert.ok(Math.hypot(...p) < 94)
      }
      return data.points
    }
    const blockedPanes = () =>
      page.evaluate(() => {
        const { T, ship } = lounge
        const ray = new T.Raycaster()
        ray.near = 0.23
        ray.far = 1.6
        ray.layers.enableAll()
        const panes = []
        for (const root of ship.children)
          if (
            root.userData.casementAxis ||
            root.name === 'Wheelhouse_fairing' ||
            root.name.startsWith('Helm_') ||
            root.name.startsWith('Control_car')
          )
            root.traverse((o) => {
              if (o.isMesh) panes.push(o)
            })
        const blocked = []
        for (const side of [-1, 1])
          for (const yaw of [-0.35, 0, 0.35])
            for (const pitch of [-0.5, -0.13, 0.09]) {
              ray.set(new T.Vector3(-81.76, -18.98, side * 0.96), new T.Vector3(yaw, pitch, side).normalize())
              const hit = ray.intersectObjects(panes, false)[0]
              if (hit) blocked.push([side, yaw, pitch, hit.object.material.name])
            }
        return blocked
      })
    async function acknowledge(count, via, capture) {
      await wait('#logbook[open] .pirate-alarm')
      const options = page.locator('.pirate-alarm dl')
      assert.deepEqual(await options.locator('dt').allTextContents(), ['Rifle'])
      assert.match(await options.textContent(), /side window in the pilots’ cabin/)
      assert.match(await read('.pirate-alarm p'), count === 1 ? /A pirate plane is/ : /Two pirate planes are/)
      assert.ok(await page.isVisible('.pirate-alarm [data-action=close]:focus'))
      const paused = await summary()
      assert.ok(paused.paused && !paused.looking)
      assert.equal(paused.at, 0)
      assert.equal(paused.damage, 0)
      if (capture) await shot(capture)
      await press('e')
      await advance(90)
      const frozen = await summary()
      assert.equal(frozen.helm, paused.helm)
      assert.equal(frozen.at, 0)
      assert.equal(frozen.dt, paused.dt)
      assert.equal(frozen.damage, 0)
      if (via === 'click') await action('close')
      else await press(via)
      await hidden('#logbook')
      await page.waitForFunction(() => !lounge.passage.trip.paused)
    }
    const first = async (count) => {
      assert.equal((await summary()).helm, true)
      await click('#help')
      await page.selectOption('#patrol-size', String(count))
      if (count === 1) await shot('help-patrol')
      await click('#test-pirates')
      await acknowledge(count, count === 1 ? 'Enter' : 'click', 'alarm-' + count)
      await wait('#integrity')
      const before = await summary()
      assert.equal(before.rate, 1)
      assert.ok(before.tripped)
      assert.equal(before.hp.length, count)
      const incoming = await checkPlot()
      await advance(1.2)
      assert.notDeepEqual(await checkPlot(), incoming)
      assert.deepEqual(await blockedPanes(), [], 'no fixed pane, meeting rail or handles in either opening')
      if (count === 2) await shot('inbound-pair')
      assert.deepEqual((await summary()).window, [true, true, true, true])
      await fire()
      assert.equal((await summary()).shots, 0)
      if ((await summary()).looking) await press('Tab')
      await click('#help')
      assert.ok(await page.isDisabled('#test-pirates'))
      assert.ok(await page.isDisabled('#break-crate'))
      assert.ok(!(await page.isVisible('#attack')))
      await click('#close')
      await page.waitForFunction(() => !lounge.passage.trip.paused)
      return before
    }
    const approach = async (key, side) => {
      await page.keyboard.down(key)
      try {
        await page.waitForFunction((side) => -lounge.walk.y * side > 0.52, side)
      } finally {
        await page.keyboard.up(key)
      }
      await page
        .locator('#ladder')
        .filter({ hasText: side === 1 ? 'Raise rifle · Port' : 'Raise rifle · Starboard' })
        .waitFor()
      const position = await page.locator('.captain-dot').evaluate((dot) => ({
        x: dot.transform.baseVal.getItem(0).matrix.e,
        heading: dot.querySelector('.view-heading').style.display,
        cone: dot.querySelector('.view-sector').style.display,
      }))
      assert.equal(Math.sign(position.x), -side, 'marker follows the player across the bridge')
      assert.notEqual(position.heading, 'none')
      assert.equal(position.cone, 'none')
      await press('e')
      if ((await summary()).at === 0) {
        // A captain already next to the window can beat the hinges.
        // Don't let the eye, barrel or a round pass through closed glass.
        await advance(0.42)
        assert.ok(Math.abs((await summary()).eye) < 1.6)
        assert.ok(!(await page.isVisible('#bead')))
        await fire()
        assert.equal((await summary()).shots, 0)
        await advance(0.8)
      }
      await wait('#bead')
      const angle = await page
        .locator('.captain-dot')
        .evaluate((dot) => dot.transform.baseVal.getItem(1).matrix.a)
      assert.equal(Math.sign(angle), -side, 'arrow faces out from this window')
      assert.ok(await page.isVisible('.view-sector'))
      await page.waitForFunction(() => lounge.walk.looking && !lounge.walk.pendingLocks)
      const s = await summary()
      assert.ok(s.raised && s.looking)
      assert.ok(!s.helm)
      assert.equal(s.side, side)
      assert.ok(s.eye * side > 1.86 && s.eye * side < 2)
      assert.ok(Math.abs(s.feet) <= 1 && (s.eye - s.feet) * side > 0.9)
    }
    const leave = async (side = 1) => {
      await press('e')
      await page.waitForFunction(() => !lounge.passage.trip.helm)
      // Move aft past the port elevator stand on the way to that sash.
      if (side === 1) await page.keyboard.down('s')
      try {
        await approach(side === 1 ? 'a' : 'd', side)
      } finally {
        if (side === 1) await page.keyboard.up('s')
      }
    }
    const sight = async (block = false, far = false) => {
      // Relative mouse input goes through Walk's pointer-lock filter and aim
      // sensitivity. Small steps include a first real motion after recapture.
      await page.evaluate(async (block) => {
        const { walk, camera, passage } = lounge
        const plane = passage.trip.raid.planes.find((p) => p.hp && p.position.z * walk.y < 0)
        const dir = plane.position.clone().sub(camera.position)
        const yaw = Math.atan2(dir.x, -dir.z)
        const pitch = block ? -1.32 : Math.atan2(dir.y, Math.hypot(dir.x, dir.z))
        const scale = 0.003 * walk.lookScale
        for (let i = 0; i < 60; i++) {
          const turn = yaw - walk.yaw
          const dx = Math.round(Math.atan2(Math.sin(turn), Math.cos(turn)) / scale)
          const dy = Math.round((walk.pitch - pitch) / scale)
          if (!dx && !dy) break
          const part = (v) => Math.max(-39, Math.min(v, 39))
          walk.canvas.dispatchEvent(new MouseEvent('mousemove', { movementX: part(dx), movementY: part(dy) }))
        }
        await new Promise(requestAnimationFrame)
      }, block)
      await wait(block ? '#bead.blocked' : far ? '#bead:not(.on-target)' : '#bead.on-target')
    }
    const right = { button: 'right' }
    const brace = async () => {
      await page.mouse.down(right)
      await page.waitForFunction(() => lounge.camera.zoom === 1.6)
    }
    const unbrace = async () => {
      await page.mouse.up(right)
      await page.waitForFunction(() => lounge.camera.zoom === 1)
    }
    async function distantShot(at, index) {
      await time(at)
      await sight(false, true)
      const before = await summary()
      const sector = () => page.getAttribute('.view-sector', 'd')
      const wide = await sector()
      assert.equal(before.zoom, 1)
      assert.ok(!(await page.isVisible('#contact')))
      const distance = await page.evaluate(
        (i) => lounge.passage.trip.raid.planes[i].position.distanceTo(lounge.camera.position),
        index,
      )
      assert.ok(distance > 135 && distance < 150)
      if (!index) await shot('distant')
      await brace()
      const focused = await summary()
      assert.equal(focused.shots, before.shots, 'the right button alone cannot fire')
      assert.equal(focused.scale, before.scale / 1.6)
      assert.equal(focused.yaw, before.yaw)
      assert.equal(focused.pitch, before.pitch)
      assert.notEqual(await sector(), wide)
      await wait('#bead.on-target')
      await wait('#contact')
      if (!index) await shot('iron-sights')
      await unbrace()
      assert.equal((await summary()).scale, before.scale)
      assert.equal(await sector(), wide)
      assert.ok(!(await page.isVisible('#contact')))
      await brace()
      await hit(at, index)
      assert.equal((await summary()).zoom, 1.6, 'left button release keeps the rifle braced')
      await advance(0.43)
      if (!index) await shot('braced-bolt')
      await unbrace()
      console.log('Hit at', distance.toFixed(1), 'm from side', before.side)
    }
    const cross = async (side) => {
      await brace()
      await page.evaluate(() => {
        window.shoulder = []
        const sample = () => {
          const reach = Math.abs(lounge.camera.position.z)
          window.shoulder.push(reach)
          if (reach > 1.01 && window.shoulder.length < 180) requestAnimationFrame(sample)
        }
        sample()
      })
      await press('e')
      await hidden('#bead')
      await page.waitForFunction(() => window.shoulder.at(-1) <= 1.01)
      const positions = await page.evaluate(() => window.shoulder)
      assert.ok(positions[0] > 1.86 && positions.some((z) => z > 1.15 && z < 1.74), 'ease back from the sill')
      const lowered = await summary()
      assert.ok(!lowered.raised && lowered.scale === 1)
      await page.waitForFunction(() => lounge.camera.zoom === 1)
      await unbrace()
      await fire()
      assert.equal((await summary()).shots, lowered.shots)
      assert.deepEqual(lowered.window, [true, true, true, true])
      await approach('s', side)
    }
    const time = async (target) => {
      const { at } = await summary()
      assert.ok(target >= at - 0.001, target + ' after ' + at)
      await advance(target - at)
    }
    async function hit(at, index, label) {
      await time(at)
      await sight()
      const before = await summary()
      await checkPlot()
      assert.ok(await page.isVisible('#contact'))
      assert.ok(!(await read('#contact')))
      if (label) await shot(label)
      await page.mouse.down()
      await wait('#strike')
      assert.equal((await summary()).hp[index], before.hp[index] - 1)
      assert.equal((await summary()).shots, before.shots + 1)
      assert.doesNotMatch(await read('#defence'), /Hit\s*\d|\d\s*\/\s*\d/)
      if (label === 'port-sight') {
        await advance(1 / 60)
        await shot('flash')
        await advance(25 / 60)
        await shot('bolt')
      }
      await page.mouse.up()
      await fire()
      assert.equal((await summary()).shots, before.shots + 1, 'no repeat while the bolt is open')
      if (before.hp[index] > 1)
        assert.equal(
          await page.getAttribute('#contact', 'aria-valuenow'),
          String((before.hp[index] - 1) * 25),
        )
    }
    async function finish(count, before) {
      const last = await summary()
      assert.equal(last.active, 'won')
      assert.equal(last.shots, count * 4)
      assert.ok(last.raised)
      await advance(0.46)
      assert.equal((await summary()).raised, true)
      if (count === 2) await shot('last-shot')
      await advance(1)
      await hidden('#bead')
      assert.match(await read('#lookout'), /All clear/)
      await press('h')
      await wait('#quadrant')
      await advance(3)
      const after = await summary()
      assert.ok(after.helm && !after.raised && !after.tripped)
      assert.equal(after.nav, before.nav)
      assert.equal(after.rate, 20)
      assert.deepEqual(after.window, [false, false, false, false])
      assert.equal(after.scale, 1)
      assert.equal(after.zoom, 1)
      assert.equal(after.bank, before.bank)
      await hidden('#integrity')
      assert.equal((await blockedPanes()).length, 18, 'glazing restored')
      await hidden('#defence')
      assert.equal(after.active, undefined)
      assert.ok(Math.abs(after.dt - before.dt - 1000 * (last.at + 4.46)) < 20)
      console.log('Repelled', count, 'at', +last.at.toFixed(2), 's, lost', last.damage, '%')
    }
    try {
      await load(7)
      assert.deepEqual((await summary()).window, [false, false, false, false])
      assert.equal((await blockedPanes()).length, 18, 'closed at both windows before alarm')
      const one = await first(1)
      await leave()
      await time(15.7)
      await sight(true)
      await fire()
      assert.equal((await summary()).shots, 0, 'sill')
      await press('Space')
      await press('b')
      assert.equal(await page.evaluate(() => lounge.camera.zoom), 1)
      await brace()
      await fire()
      assert.equal((await summary()).shots, 0, 'zoom cannot bypass the sill')
      await press('Escape')
      await wait('#logbook[open]')
      await advance(40)
      assert.ok((await summary()).paused)
      assert.equal((await summary()).zoom, 1)
      await unbrace()
      assert.equal((await summary()).at.toFixed(1), '15.7')
      await press('Escape')
      await hidden('#logbook')
      await page.waitForFunction(() => lounge.walk.looking)
      await brace()
      await press('Tab')
      await page.waitForFunction(() => lounge.camera.zoom === 1)
      await unbrace()
      await page.mouse.click(710, 401)
      await page.waitForFunction(() => lounge.walk.looking)
      assert.equal((await summary()).shots, 0, 'a recapture click cannot fire')
      await brace()
      await press('1')
      await hidden('#bead')
      assert.equal((await summary()).raised, false)
      assert.equal((await summary()).zoom, 1)
      await unbrace()
      await fire()
      assert.equal((await summary()).shots, 0, 'exterior view')
      assert.deepEqual((await summary()).window, [true, true, true, true])
      await press('3')
      if ((await summary()).looking) await press('Tab')
      await stop('Scout bay')
      assert.ok(!(await page.isVisible('#berth')))
      await hidden('#ladder')
      await press('e')
      assert.equal((await summary()).flight, 'parked')
      assert.equal((await summary()).raised, false)
      await press('h')
      await time(20)
      assert.equal((await summary()).damage, 17.5)
      await leave(-1)
      await time(29.95)
      await sight()
      assert.ok(Math.abs((await summary()).yaw) > 0.85)
      await shot('lean-inbound')
      await hit(31.1, 0, 'starboard-sight')
      await hit(32.55, 0)
      await time(34.1)
      await sight()
      assert.ok(Math.abs((await summary()).yaw) > 0.85)
      await shot('lean-outbound')
      await time(36)
      assert.ok((await checkPlot())[0][0] > 0)
      await time(41)
      assert.ok((await checkPlot())[0][0] < 0)
      await cross(1)
      await hit(47.1, 0)
      // Sample an actual trail rather than jumping past the damaged pass.
      for (let frame = 0; frame < 33; frame++) await advance(1 / 30)
      await sight()
      await shot('smoke')
      await hit(48.55, 0)
      await finish(1, one)
      const two = await first(2)
      await leave()
      await distantShot(12.4, 0)
      await hit(16.55, 0, 'port-sight')
      await time(19)
      await cross(-1)
      await distantShot(22.4, 1)
      await hit(26.55, 1)
      await time(29)
      await cross(1)
      await hit(35.1, 0)
      await hit(36.55, 0)
      await time(39)
      await cross(-1)
      await hit(45.1, 1)
      await hit(46.55, 1)
      await finish(2, two)
      // Interrupt mouse look on a walk. Reading the alert must neither
      // move the captain to the bridge nor leave the cursor unlocked.
      await load(1)
      const walkIn = await summary()
      await advance((walkIn.pending - walkIn.dt) / 20000 - 1)
      await press('e')
      if ((await summary()).looking) await press('Tab')
      await stop('Scout bay')
      await page.mouse.click(710, 401)
      await page.waitForFunction(() => lounge.walk.looking)
      const position = () => page.evaluate(() => [lounge.walk.x, lounge.walk.y, lounge.walk.onBridge])
      const location = await position()
      await advance(1.3)
      await acknowledge(2, 'Enter', 'alarm-walking')
      await page.waitForFunction(() => lounge.walk.looking)
      assert.deepEqual(await position(), location)
      assert.equal((await summary()).helm, false)
      await press('h')
      await load(1)
      const { pending, dt } = await summary()
      assert.ok(pending > dt)
      await press('m')
      await advance((pending - dt) / 20000 + 0.3)
      await acknowledge(2, 'Escape', 'ambush')
      await wait('#integrity')
      const natural = await summary()
      assert.equal(natural.rate, 1)
      assert.equal(natural.pending, null)
      assert.equal(natural.hp.length, 2)
      assert.ok((await checkPlot())[0][0] > 0)
      await leave(-1)
      await advance(82)
      await wait('#incident')
      await hidden('#bead')
      assert.equal((await summary()).raised, false)
      await advance(3.2)
      await shot('lost')
      await press('Space')
      await wait('[data-action=retry-raid]')
      await shot('retry')
      await action('retry-raid')
      await freeze()
      await acknowledge(2, 'click')
      await wait('#integrity')
      const again = await summary()
      assert.ok(again.helm && again.tripped && !again.raised)
      assert.deepEqual(again.hp, natural.hp)
      assert.ok(Math.abs(again.dt - natural.dt) < 300)
      assert.equal(again.damage, 0)
      assert.equal(again.shots, 0)
      assert.ok((await checkPlot())[0][0] > 0)
      await advance(110)
      await wait('#incident')
      await press('Space')
      await action('recover')
      await hidden('#integrity')
      assert.equal((await summary()).active, undefined)
      assert.equal((await summary()).tripped, false)
      assert.deepEqual((await summary()).window, [false, false, false, false])
      console.log('Natural alert, loss, same-flight retry and recovery verified.')
    } catch (error) {
      await page.screenshot({ path: out + '/failed.jpg' })
      console.log(await summary(), errors)
      throw error
    }
  },
  { viewport: { width: 1512, height: 880 } },
)
