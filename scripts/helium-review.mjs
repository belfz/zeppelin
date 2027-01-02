// Run node scripts/helium-review.mjs --take=helium [--record] from the root.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { storageKey } from '../src/save-file.js'
import { fitEquipment } from '../src/passage/fitting.js'
import { market } from './market-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'
import { alongside, aboard, film, fps, dest } from './crossing-fixture.mjs'

const pose = { x: 142.3, y: 0, yaw: -1.375, pitch: 0.6 }
const ready = alongside(pose)
const saved = restore(ready)
assert.equal(fitEquipment(saved, 'helium'), '')
const converted = JSON.parse(record(saved))
converted.cabin = JSON.parse(ready).cabin
const dyed = JSON.stringify(converted)
const inspect = (page) =>
  page.evaluate(() => {
    const {
      ship,
      walk,
      camera,
      passage: { tour },
    } = lounge
    const materials = []
    for (const root of ship.children)
      if (root.name.startsWith('Cell_'))
        root.traverse(({ material: m }) => {
          if (m) materials.push([m.name, m.uuid, m.color.toArray(), m.map?.uuid])
        })
    const cells = materials
      .filter(([n]) => n === 'Gas cell silk')
      .map(([, id, color, texture]) => ({ id, color, texture }))
    return {
      colors: cells.map((x) => x.color),
      fittings: materials.filter(([n]) => n !== 'Gas cell silk'),
      textures: cells.map((x) => [x.id, x.texture]),
      pose: [walk.x, walk.y, walk.yaw, walk.pitch, ...camera.position.toArray()],
      active: tour.active,
    }
  })
function dye(state, gas) {
  assert.equal(state.colors.length, 16)
  for (const [r, g, b] of state.colors) {
    if (gas) assert.ok(b > g && g > r && g > 2)
    else assert.deepEqual([r, g, b], [1, 1, 1])
  }
}
async function views({ page, still, step, press }, label) {
  if (label !== 'skipped') await still('hold-' + label)
  await press('2')
  await step(4)
  await page.evaluate(() => {
    if (lounge.walk.active) throw Error('Missing cutaway')
    lounge.controls.target.set(3, -1, 0)
    lounge.camera.position.set(-11, 9, 101)
    lounge.controls.update()
  })
  await step(4)
  await still('cutaway-' + label)
}
await aboard(ready, async (controls) => {
  const { page, step, press, still } = controls
  const { inspect: pin } = market(page)
  const base = await inspect(page)
  dye(base, false)
  assert.equal(base.pose[0], pose.x)
  await press('o')
  await pin('helium')
  assert.deepEqual(await inspect(page), base)
  await page.click('[data-action=fit]')
  await step(2)
  const start = await inspect(page)
  dye(start, false)
  assert.ok(start.active)
  const amount = []
  for (let i = 0; i < fps * 4; i++) {
    if ([0, 24, 52, 80, 119].includes(i)) await still('reveal-' + String(i).padStart(3, '0'), true)
    if (film) await still('film-' + String(i).padStart(3, '0'), true)
    if (i % 10 === 0) amount.push((await inspect(page)).colors[0][2])
    await step()
  }
  await step(2)
  const final = await inspect(page)
  dye(final, true)
  assert.ok(!final.active)
  assert.deepEqual(final.fittings, base.fittings)
  assert.deepEqual(final.textures, base.textures)
  assert.deepEqual(final.pose, base.pose)
  assert.deepEqual(
    amount,
    [...amount].sort((a, b) => a - b),
  )
  assert.ok(new Set(amount).size >= 8)
  const receipt = await page.innerText('#fit-result')
  assert.match(receipt, /paid/)
  const checkpoint = await page.evaluate((k) => localStorage.getItem(k), storageKey('port'))
  assert.ok(restore(checkpoint).upgrades.helium)
  await pin('helium')
  await page.click('[data-action=sell]')
  await step()
  assert.deepEqual(await inspect(page), base)
  await viewsAfterClosing('before')
  async function viewsAfterClosing(tag) {
    for (let i = 0; i < 3 && (await page.isVisible('.market')); i++) await press('Escape')
    await step(3)
    await views(controls, tag)
  }
  await press('o')
  await pin('helium')
  await page.click('[data-action=fit]')
  await step(40)
  assert.ok((await inspect(page)).active)
  await press('Escape')
  const skipped = await inspect(page)
  assert.deepEqual(skipped.colors, final.colors)
  assert.ok(!skipped.active)
  assert.equal(await page.innerText('#fit-result'), receipt)
  await viewsAfterClosing('skipped')
  console.log(
    '16 cells, unchanged textures and rigging, full purchase, sale, repurchase and skip.',
    amount.map((x) => +x.toFixed(2)),
  )
})
await aboard(dyed, async (controls) => {
  const { page } = controls
  const state = await inspect(page)
  dye(state, true)
  assert.ok(!state.active)
  await views(controls, 'after')
  console.log('Existing helium save loaded without a tour.')
})
writeFileSync(join(dest, 'hydrogen.json'), ready)
writeFileSync(join(dest, 'helium.json'), dyed)
