import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { canStand } from '../src/walk.js'
import { captain } from './captain-fixture.mjs'
import { crane } from './crane-fixture.mjs'
import { climb } from './departure-fixture.mjs'
import { browseTo } from './mission-fixture.mjs'
import { review } from './review.mjs'

const orders = [
  ['valdora', 'cable', 'cable'],
  ['seeburg', 'optics', 'instruments'],
  ['falkenau', 'trunks', 'trunks'],
  ['seeburg', 'post', 'post'],
  ['falkenau', 'dairy', 'dairy'],
]

// Inspect the actual submitted Blender mesh. Check its complete envelope,
// including lashing hardware, against the live, quarter-turned collision box.
function measure() {
  const { ship, passage, renderer, T } = lounge
  const item = passage.trip.freight[0]
  const node = ship.children.find((n) => n.userData.orderId === item.id)
  const { width, height, depth, rotation, bay } = item
  const size = new T.Box3().setFromObject(node).getSize(new T.Vector3())
  const target = new T.Vector3(...(rotation ? [depth, height, width] : [width, height, depth]))
  if (size.distanceTo(target) > 0.001) throw Error('Freight changed size at ' + bay)

  // Each standard sling foot must meet solid hardware, even on an open rack.
  const gauge = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 0.085)
  gauge.layers.mask = node.layers.mask
  for (const x of [-0.48, 0.48]) {
    for (const z of [-0.41, 0.41]) {
      gauge.ray.origin.set(x, height + 0.05, z).applyQuaternion(node.quaternion).add(node.position)
      if (!gauge.intersectObject(node, false).length) throw Error('Missing lift point at ' + [x, z])
    }
  }
  return {
    placed: [bay, rotation, node.userData.form],
    triangles: node.geometry.index.count / 3,
    calls: renderer.info.render.calls,
  }
}

await review('consignments', async (page, out, errors) => {
  const { action, press, click, load, advance, use, shot } = await captain(page, out, errors)
  const hook = crane(page, false, advance)
  for (const [port, key, form] of orders) {
    await press('1')
    await click('#sail')
    await action(port)
    await action('freight')
    await browseTo(page, action, key)
    await action('accept')
    await use()
    await hook.raise()
    await hook.turn()
    await hook.travel('S03')
    await shot(form + '-crane')
    await hook.lower()
    assert.deepEqual((await page.evaluate(measure)).placed, ['S03', 1, form])
    await hook.raise()
    await hook.turn()
    await hook.travel('P03')
    await hook.lower()
    await load('close')
    await press('p')
    await action('files')
    await action('write')
    await action('read-voyage')
    await action('open-record')
    await page.waitForSelector('#logbook', { state: 'hidden' })
    await page.evaluate(() => {
      const { walk } = lounge
      walk.go('Cargo hold')
      Object.assign(walk, { x: 119.17, y: -1.63, yaw: Math.atan2(1.33, -1.83), pitch: -0.44 })
    })
    await advance(2.5)
    await shot(form + '-close')
    const result = await page.evaluate(measure)
    console.log(form, result)
    assert.deepEqual(result.placed, ['P03', 0, form])
    assert.ok(result.triangles < 16000)
    const nav = JSON.parse(readFileSync('public/deck.json'))
    nav.furniture = await page.evaluate(() => lounge.walk.nav.furniture)
    assert.equal(nav.furniture.filter((f) => f.orderId).length, 1)
    for (let x = 108; x < 148; x += 0.1)
      for (const y of [-1.6, 0, 1.6]) assert.ok(canStand(nav, x, y))
    assert.ok(!canStand(nav, 120.5, -3.46))

    await press('2')
    await page.evaluate(() => {
      const { controls, camera } = lounge
      controls.target.set(-4.5, -15.35, 3.46)
      camera.position.set(3.5, -12.6, 13.3)
      controls.update()
      const node = lounge.ship.children.find((n) => n.userData.orderId)
      node.onAfterRender = (_, __, view) => {
        if (view === camera) node.userData.inCutaway = true
      }
    })
    await shot(form + '-cutaway')
    assert.ok(await page.evaluate(() => lounge.ship.children.some((n) => n.userData.inCutaway)))

    if (form === 'instruments' || form === 'cable') {
      await press('h')
      await click('#quay')
      await click('#quay')
      await climb(page)
      await click('#help')
      if (form === 'instruments') {
        await click('#break-crate')
        await page.waitForSelector('.crate-alarm')
        await press('Enter')
        await click('#cargo-duty')
        await shot('instruments-spill')
      } else {
        assert.ok(await page.isDisabled('#break-crate'))
        await press('Escape')
      }
    }
    await press('p')
    await action('viewer')
    await action('discard')
  }
}, { viewport: { width: 1600, height: 940 } })
