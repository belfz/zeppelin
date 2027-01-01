// Fixed inspection cameras, but real Freight saves, controls, raid and rig.
// Fast-forward only between the named poses. No sale override in the game.
import assert from 'node:assert/strict'
import { defenceShots } from '../src/passage/defence-fittings.js'
import { eye } from '../src/defence/window.js'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { advance as fly, nav } from './dispatch-fixture.mjs'
import { record } from './drop-fixture.mjs'
import { depart } from './lark-fixture.mjs'
import { defenceAccount, frames, install, trial } from './defence-fixture.mjs'

await review('defence-fittings', async (page, out, errors) => {
  const { click, press, action, advance, stop, shot } = await captain(page, out, errors)
  page.setDefaultTimeout(15000)
  const wait = (selector) => page.waitForSelector(selector)
  const release = () => page.evaluate(() => lounge.walk.releaseMouse())
  const freeze = () => page.evaluate(() => { lounge.passage.trip.clock.frameDelta = () => 0 })
  async function load(frame, data = record(trial(frame)), port = false) {
    const next = await page.evaluate(() => !!lounge.passage.trip)
    if (next) {
      await press('p')
      await action('files')
    } else await page.evaluate(() => lounge.passage.enter('load'))
    await page.setInputFiles('#trip-import', {
      name: frame + '.json', mimeType: 'application/json', buffer: Buffer.from(data),
    })
    if (next) await action('open-record')
    if (port) {
      await wait('.dispatch-title')
      await press('Escape')
      await press('3')
      await wait('#location')
      await release()
      await stop('Scout bay')
    } else await wait('#quadrant')
    await freeze()
    await advance(0)
    await page.evaluate(() => lounge.lighting.update({ automatic: true }))
  }
  async function checkFrame(frame, armour = true) {
    const kit = await page.evaluate(() => {
      const { scout, ship } = lounge
      const plane = scout.airframe
      const skins = []
      plane.traverse((node) => {
        if (node.material?.name === 'Lark • racing vermilion') skins.push(node.material.color.getHex())
      })
      return {
        armour: !!ship.getObjectByName('Wheelhouse_armour'),
        attached: plane.parent === ship,
        hoist: ship.children.some((node) => node.userData.scoutPart === 'trapeze'),
        colours: [...new Set(skins)],
        frames: plane.children.filter((node) => node.userData.scoutPart?.endsWith('-frame'))
          .map((node) => node.userData.scoutPart),
      }
    })
    const attached = frame !== 'empty'
    assert.equal(kit.armour, armour)
    assert.equal(kit.attached, attached)
    assert.equal(kit.hoist, attached)
    const variant = frame?.endsWith('-frame')
    assert.deepEqual(kit.frames, variant ? [frame] : [])
    if (variant) assert.deepEqual(kit.colours, [frame === 'light-frame' ? 0x167d82 : 0x344953])
    else {
      assert.ok(kit.colours.length)
      assert.ok(!kit.colours.includes(0x167d82) && !kit.colours.includes(0x344953))
    }
  }
  async function inspect(name, lens, aloft = false) {
    const hide = await page.addStyleTag({ content: 'body > :not(canvas) {display:none!important}' })
    await page.evaluate(({ lens: [eye, target, fov], aloft }) => {
      const { T, camera, scout } = lounge
      const frame = scout.airframe
      lounge.beginRender = () => {
        const toWorld = (point) => {
          const p = new T.Vector3(...point)
          return aloft ? frame.localToWorld(p) : p
        }
        camera.position.copy(toWorld(eye))
        camera.up.set(0, 1, 0)
        camera.fov = fov
        camera.near = 0.045
        camera.far = 75000
        camera.lookAt(toWorld(target))
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld()
      }
    }, { lens, aloft })
    await advance(0)
    await page.screenshot({ path: out + '/' + name + '.jpg', quality: 94 })
    await page.evaluate(() => { delete lounge.beginRender })
    await hide.evaluate((el) => el.remove())
    assert.deepEqual(errors, [])
  }
  async function bay() {
    await press('e')
    await release()
    await stop('Scout bay')
    await wait('#ladder:has-text("Launch the Lark")')
  }
  async function alarm(weapons = ['Rifle', 'Lark']) {
    await click('#help')
    await page.selectOption('#patrol-size', '1')
    await click('#test-pirates')
    await wait('.pirate-alarm')
    assert.deepEqual(await page.locator('.pirate-alarm dt').allTextContents(), weapons)
    await action('close')
    await wait('#integrity')
  }
  async function integrity(maximum = 140) {
    const state = await page.evaluate(() => {
      const raid = lounge.passage.trip.raid
      const meter = document.querySelector('#integrity meter')
      return [raid.health, meter.value, meter.max, document.querySelector('#integrity span').textContent]
    })
    assert.equal(state[1], state[0])
    assert.equal(state[2], maximum)
    assert.equal(state[3], Math.max(1, Math.round(100 * state[0] / maximum)) + '%')
    return state[0]
  }
  async function compact(flying) {
    for (const [width, height] of [[844, 390], [568, 320], [390, 844], [768, 1024]]) {
      await page.setViewportSize({ width, height })
      await advance(0)
      const panel = await page.locator('#integrity').boundingBox()
      assert.ok(panel.x >= 0 && panel.x + panel.width <= width)
      if (flying) {
        // The small speed dial is centred 112 px above the bottom.
        assert.ok(panel.y + panel.height < height - 112 - 43)
      } else {
        for (const selector of ['#lookout', '#locations', '#quadrant', '#quadrant .bridge-line']) {
          const box = await page.locator(selector).boundingBox()
          assert.ok(box.x + box.width <= panel.x || box.y + box.height <= panel.y ||
            box.y >= panel.y + panel.height, selector + ' covers the plot at width ' + width)
        }
      }
      if (width === 844) await shot(flying ? 'lark-compact' : 'bridge-compact')
    }
    await page.setViewportSize({ width: 1440, height: 900 })
  }
  async function retry(frame) {
    for (const warning of [1, 2]) {
      await page.evaluate((level) => {
        const r = lounge.passage.trip
        while (r.raid.warning < level && r.raid.elapsed < 220 && !r.paused)
          r.advance(0.1, (dt, v) => r.step(dt, v, {}))
      }, warning)
      await wait('#integrity[data-warning="' + warning + '"]')
      assert.ok(await integrity() <= (warning === 1 ? 91 : 28))
    }
    await advance(220)
    await wait('#incident')
    assert.equal(await page.evaluate(() => lounge.passage.trip.raid.health), 0)
    await press('Space')
    await wait('[data-action=retry-raid]')
    await action('retry-raid')
    await wait('.pirate-alarm')
    await freeze()
    await action('close')
    await wait('#integrity')
    await checkFrame(frame)
    assert.equal(await integrity(), 140)
  }
  async function rifleWin() {
    const percent = await page.evaluate((point) => {
      const r = lounge.passage.trip
      const origin = new lounge.T.Vector3(...point)
      for (const time of [14.2, 15.4, 16.6, 17.8]) {
        r.advance(time - r.raid.elapsed, (dt, v) => r.step(dt, v, {}))
        const ray = r.raid.planes[0].position.clone().sub(origin).normalize()
        if (!r.raid.shoot(1, origin, ray)) throw Error('Shot blocked')
      }
      if (r.raid.state !== 'won') throw Error('Rifle raid did not clear')
      return Math.round(100 * r.raid.health / r.raid.maxHealth)
    }, eye(nav, 1).toArray())
    await wait('#lookout:has-text("All clear")')
    assert.ok((await page.textContent('#lookout')).includes('Aurelia ' + percent + '%'))
    await advance(4.5)
  }
  async function recover() {
    await press('r')
    await page.evaluate(() => {
      const r = lounge.passage.trip
      let brake = false
      for (let i = 0; i < 1000 && !r.sortieOutcome; i++) {
        const f = r.sortie
        if (f.linedUp && f.astern < 70) brake = true
        r.advance(0.1, (dt, v) => r.step(dt, v, { lark: { brake } }))
      }
      if (r.sortieOutcome !== 'aboard') throw Error('Recovery failed ' + r.sortieOutcome)
    })
    await wait('body:not(.flying) #location')
    await release()
  }

  assert.ok(await page.evaluate(() => lounge.encounter.start(189)))
  await wait('#integrity')
  assert.equal(await page.locator('#integrity meter').getAttribute('max'), '100')
  assert.equal(await page.isVisible('#raid-fittings'), false)
  await page.evaluate(() => lounge.encounter.stop())
  for (const frame of frames) {
    await load(frame)
    await checkFrame(frame)
    if (frame === 'standard') {
      for (const [i, lens] of defenceShots.armour.entries()) await inspect('armour-' + i, lens)
      for (const side of [-1, 1]) await inspect(side === 1 ? 'liner-port' : 'liner-starboard', [
        [-82.06, -19.32, 0.19 * side], [-81.70, -20.08, 1.48 * side], 43,
      ])
    }
    await bay()
    const lenses = defenceShots[frame] ?? defenceShots['light-frame']
    for (const [i, lens] of lenses.entries()) await inspect(frame + '-bay-' + i, lens)
    await press('h')
    await wait('#quadrant')
    await alarm()
    assert.equal(await integrity(), 140)
    await advance(16.1)
    const hp = await integrity()
    assert.ok(hp < 140)
    await wait('#raid-fittings .struck')
    assert.equal(await page.locator('#raid-plot .bridge-sides .struck').count(), 1)
    if (frame === 'standard') {
      await shot('bridge-hit')
      await compact(false)
    }
    await bay()
    await press('e')
    await wait('body.flying #sortie')
    await advance(7.7)
    await checkFrame(frame)
    await advance(5.3)
    await wait('#fire')
    await checkFrame(frame)
    assert.equal(await page.evaluate(() => lounge.flight.turnRadius),
      frame === 'standard' ? 1 : frame === 'light-frame' ? 0.8 : 1.1)
    assert.ok(await integrity() < hp)
    // Let the slipstream run out to the end of the silk after the jump.
    await page.waitForFunction(() => {
      const cloth = lounge.scout.airframe.getObjectByName('Lark • flying scarf')
      const points = cloth.geometry.attributes.position
      return points.getX(points.count - 1) > 0.8
    })
    if (frame === 'standard') {
      await shot('lark-hud')
      await compact(true)
    }
    await inspect(frame + '-flight', [[-5.8, 1.26, 9.2], [0.02, 0.26, 0], 30], true)
    await inspect(frame + '-side', [[2.34, 1.16, 5.2], [0.55, 0.14, 0], 30], true)
    await recover()
    await checkFrame(frame)
    assert.ok(await integrity() < hp)
    assert.ok(await page.evaluate(() => lounge.passage.trip.raid.rifle))
    await press('h')
    await wait('#quadrant')
    if (frame === 'armoured-frame') {
      await retry(frame)
      await rifleWin()
    }
    console.log('Verified', frame, 'in the bay, on the hook, in flight and back aboard under fire.')
  }
  await load('light-frame')
  await alarm()
  await bay()
  await press('e')
  await wait('body.flying #sortie')
  await advance(11)
  const percent = await page.evaluate(() => {
    const r = lounge.passage.trip
    while (r.raid.state === 'attack' && !r.sortieOutcome && !r.paused && r.raid.elapsed < 100) {
      r.advance(1 / 60, (dt, v) =>
        r.step(dt, v, { lark: { pursue: true, fire: !!r.raid.sight(r.sortie).target } }))
    }
    if (r.raid.state !== 'won') throw Error('Could not clear the raid with the scout')
    return Math.round(100 * r.raid.health / r.raid.maxHealth)
  })
  await advance(2)
  await wait('.flight-caption:has-text("Aurelia ' + percent + '%")')
  await recover()
  await press('h')
  await wait('#quadrant')
  await load('standard', record(trial('standard', [])))
  await checkFrame('standard', false)
  const empty = depart(defenceAccount(), 'optics')
  fly(empty, 55)
  await load('empty', record(empty))
  await checkFrame('empty', false)
  await alarm(['Rifle'])
  assert.equal(await integrity(100), 100)
  assert.equal(await page.locator('#raid-fittings > div:visible').count(), 0)
  await rifleWin()
  console.log('Verified loss, retry, all-clear, original livery, empty bay and stock rifle.')
  const berthed = install(defenceAccount(), 'lark', 'armour', 'helium', 'armoured-frame')
  await load('berthed', record(berthed, 'port'), true)
  await checkFrame('armoured-frame')
  assert.ok(!(await page.isVisible('#ladder:has-text("Launch the Lark")')))
  for (const id of ['armour', 'armoured-frame']) {
    for (const [i, lens] of defenceShots[id].entries()) await inspect('mast-' + id + '-' + i, lens)
  }
}, { viewport: { width: 1440, height: 900 } })
