import assert from 'node:assert/strict'
import { review } from './review.mjs'
import { readFileSync } from 'node:fs'
import { canStand } from '../src/walk.js'
import { holdPlan, assignCargo, preview } from '../src/passage/stowage.js'
const base = JSON.parse(readFileSync('public/deck.json'))
const plan = holdPlan(base)
const cargo = [assignCargo(plan, 'CASE-1', 'valdora', 'P01-A', 420)]
const first = preview(plan, cargo, 'CASE-1', 'P03', 0)
const next = preview(plan, first.projected, 'CASE-1', 'S03', 1)
await review('stowage', async (page, out, errors) => {
  const shot = async (label) => {
    await page.waitForTimeout(300)
    await page.screenshot({ path: out + '/' + label + '.jpg', quality: 92 })
  }
  const pose = (x, y, yaw, pitch) =>
    page.evaluate((p) => Object.assign(lounge.walk, p), { x, y, yaw, pitch })
  const set = async (items) => {
    const { furniture, casters, diff } = await page.evaluate((list) => {
      const { lighting, ship, freightArt, T, walk } = lounge
      const before = lighting.stats.workBakes
      freightArt.sync(list)
      const casters = ship.children
        .filter((n) => n.userData.orderId)
        .map((n) => {
          const bounds = new T.Box3().setFromObject(n)
          return {
            id: n.userData.orderId,
            size: bounds.getSize(new T.Vector3()).toArray(),
            x: n.position.x + 125,
            y: -n.position.z,
          }
        })
      return {
        furniture: walk.nav.furniture.filter((i) => i.consignment),
        casters,
        diff: lighting.stats.workBakes - before,
      }
    }, items)
    assert.equal(diff, 1)
    const nav = { ...base, furniture }
    const secured = items?.filter((i) => i.bay) || []
    assert.equal(casters.length, secured.length)
    for (const item of secured) {
      const piece = casters.find((c) => c.id === item.id)
      assert.equal(piece.x, item.x)
      assert.equal(piece.y, item.y)
      assert.ok(!canStand(nav, item.x, item.y))
      assert.ok(Math.abs(piece.size[0] - (item.rotation ? item.depth : item.width)) < 0.003)
      assert.ok(Math.abs(piece.size[2] - (item.rotation ? item.width : item.depth)) < 0.003)
    }
    if (items) assert.equal(furniture.length, plan.fixed.length + secured.length)
    return nav
  }
  await pose(119.1, -0.74, 2.63, -0.44)
  assert.ok(canStand(await set(cargo), 120.5, -3.46))
  await shot('clear')
  await set(first.projected)
  await shot('stowed')
  const after = await set(next.projected)
  assert.ok(canStand(after, 120.5, -3.46))
  await shot('moved')
  await pose(119.1, 0.74, 0.5, -0.44)
  await shot('across')
  await page.keyboard.press('2')
  await shot('cutaway')
  assert.ok(canStand(await set([]), 120.5, 3.46))
  const original = await set(null)
  assert.equal(original.furniture.length, base.freight.loads.length)
  assert.deepEqual(errors, [])
  console.log(
    'Verified measured dimensions, mesh identity, live walking footprints and one work shadow bake per transaction.',
  )
})
