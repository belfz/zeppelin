// Run node scripts/simmer-review.mjs --take=simmer [--record].
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { aboard, alongside, dest } from './crossing-fixture.mjs'
import { appliances } from './galley-action-fixture.mjs'
import { duration } from '../src/simmer-sound.js'
const steel = { level: 'galley', x: 88.49, y: 4.1, yaw: -0.239, pitch: -0.203 }
const copper = { level: 'galley', x: 89.01, y: 4.11, yaw: 0.25, pitch: -0.467 }
const packet = alongside(steel)
await aboard(packet, async (controls) => {
  const { page, step, press, still } = controls
  const { status, go, cue, advance, finish } = await appliances(controls, duration)
  const simmer = () =>
    page.evaluate(() => {
      const mist = lounge.ship.getObjectByName('Galley_range_steam')
      return [lounge.simmer.active, mist.visible, mist.material.uniforms.seconds.value]
    })
  await page.evaluate(() => {
    lounge.passage.trip.clock.frameDelta = () => 1000 / 30
    draw(86)
    lounge.passage.trip.clock.frameDelta = () => 0
  })
  for (const [name, pose] of [
    ['steel', steel],
    ['copper', copper],
  ]) {
    if (name === 'copper') await go(pose)
    const ready = await status()
    assert.equal(ready.action, 'Bring to a simmer', JSON.stringify(ready))
    assert.ok(ready.mark)
    await still(name + '-before', true)
    await advance(24)
    await cue()
    await advance(10)
    await page.keyboard.press('e')
    await advance(3)
    assert.ok((await simmer())[2] > 0.44)
    assert.equal((await status()).voices, 1)
    assert.equal((await status()).action, null)
    await advance(64)
    await still(name + '-steam', true)
    await advance(61)
    assert.deepEqual((await simmer()).slice(0, 2), [false, false])
    assert.equal((await status()).voices, 0)
    assert.equal((await status()).action, ready.action)
  }
  finish()
  await press('e')
  await step(20)
  await press('Escape')
  const frozen = await simmer()
  assert.ok((await status()).paused)
  assert.equal((await status()).voices, 0)
  await step(18)
  assert.deepEqual(await simmer(), frozen)
  await press('Escape')
  await page.waitForFunction(() => lounge.ambience.context.state === 'running')
  await step(3)
  const resumed = await status()
  assert.ok(resumed.voices === 1 && resumed.take >= frozen[2])
  await page.click('#sound')
  await step()
  assert.equal((await status()).voices, 0)
  await page.keyboard.down('s')
  await step(16)
  await page.keyboard.up('s')
  assert.ok((await status()).y < copper.y - 0.3)
  await go('Galley')
  assert.match((await status()).action, /Turn off · Galley/)
  await press('e')
  assert.equal(await page.evaluate(() => lounge.lighting.circuits.level('galley')), 0)
  await press('e')
  await step(95)
  await go(steel)
  await press('e')
  assert.ok((await simmer())[0])
  assert.equal((await status()).voices, 0)
  await page.click('#sound')
  await page.waitForFunction(() => lounge.ambience.context.state === 'running')
  await step(3)
  assert.equal((await status()).voices, 1)
  await press('2')
  await step(12)
  assert.equal((await status()).voices, 0)
  await press('3')
  await step(134)
  await go(steel)
  assert.equal((await status()).action, 'Bring to a simmer')
  console.log(
    'Both lids, replay, pause, real sound graph, mute, walking, galley switch, orbit and return verified.',
  )
})
writeFileSync(join(dest, 'range.json'), packet)
