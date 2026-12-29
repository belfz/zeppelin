import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { canStand } from '../src/walk.js'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// Fixed lens, pose, observer, time, dimmer and lighting. Pause the
// simulation without covering the frame. Let the eyes and probes settle.
const nav = JSON.parse(readFileSync('public/deck.json'))
const tag = process.argv.includes('--before') ? 'before' : 'after'
await review(
  'control-car/' + tag,
  async (page, out, errors) => {
    const { click, press, action } = await captain(page, out, errors)
    await press('1')
    await click('#sail')
    await action('start')
    await page.evaluate(() => {
      const r = lounge.passage.trip
      r.pause(true)
      Object.assign(r.ship, { s: 118000, t: 0, heading: 122, altitude: 2050 })
      r.clock.setObserver({
        ...r.clock.observer,
        altitude: 2050,
        latitude: 47.15,
        longitude: 10.7,
        heading: 122,
      })
      lounge.lighting.update({ automatic: true })
    })
    const hour = async (h, m = 0) =>
      page.evaluate(
        ([h, m]) => {
          lounge.passage.trip.clock.setTime(Date.UTC(1936, 5, 1, h, m))
        },
        [h, m],
      )
    const shot = async (name) => {
      await page.waitForTimeout(1150)
      await page.screenshot({ path: out + '/' + name + '.jpg', quality: 94 })
      assert.deepEqual(errors, [])
      console.log(tag, name)
    }
    async function pose(name, x, y, yaw, pitch) {
      assert.ok(canStand(nav, x, y, true), name)
      await page.evaluate(
        (p) => {
          Object.assign(lounge.walk, p)
        },
        { x, y, yaw, pitch, onBridge: true, bob: 0 },
      )
      await shot(name)
    }
    await hour(8)
    await shot('wheel')
    await page.evaluate(() => {
      const { ship } = lounge
      const finishes = new Map()
      ship.getObjectByName('Helm_consoles_and_binnacles').traverse((n) => {
        if (n.isMesh) finishes.set(n.material.name, n.material)
      })
      const brass = finishes.get('Patinated brass')
      if (!brass.envMap || brass.envMap !== finishes.get('Instrument crystal').envMap)
        throw Error('Missing local window reflections')
      for (const mat of finishes.values()) {
        if (!mat.normalMap) continue
        if (
          !mat.normalScale ||
          mat.normalMap.colorSpace ||
          !mat.metalnessMap ||
          mat.metalnessMap.source !== mat.roughnessMap.source
        )
          throw Error(mat.name + ' data packing')
      }
      // Positive green on the first rising flute in the image. Blender
      // flips V on export, Three.js accounts for this in derivative TBN.
      const mat = finishes.get('Fluted rubber')
      const src = mat.normalMap.image
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 256
      const ctx = canvas.getContext('2d')
      ctx.drawImage(src, 0, 0)
      const px = ctx.getImageData(0, 0, 256, 256).data
      function slope(y) {
        let value = 0
        for (let x = 0; x < 256; x++) value += px[4 * (x + y * 256) + 1] - 127.5
        return value / 256
      }
      if (slope(0) < 24 || slope(16) > -24 || mat.normalScale.y !== -1)
        throw Error('Reversed deck tread')
    })
    await press('e')
    await page.evaluate(() => lounge.walk.releaseMouse())
    await page.addStyleTag({ content: 'body > :not(canvas){display:none!important}' })
    await pose('forward', 42.12, 0.34, -Math.PI / 2, -0.33)
    await pose('elevator', 42.4, -0.54, Math.PI, -0.38)
    await pose('chart', 44.87, 0.55, 0, -0.82)
    await pose('ladder', 42.78, -0.28, 1.52, -0.23)
    await pose('telegraphs', 42.3, 0.46, 0, -0.75)
    await hour(5, 15)
    await pose('detail', 40.94, -0.33, -Math.PI / 2, -0.36)
    await pose('sill', 41.23, 0.25, -0.68, -0.31)
    await hour(18, 44)
    await pose('dusk', 41.58, -0.32, -Math.PI / 2, -0.26)
    await hour(22)
    await page.evaluate(() => {
      const c = lounge.lighting.circuits
      c.setLevel('bridge', 0)
      c.setLevel('instruments', 0.24)
      if (c.level('instruments') !== 0.24) throw Error('dimmer')
    })
    await pose('night', 41.58, -0.32, -Math.PI / 2, -0.26)
    await pose('night-chart', 44.87, 0.55, 0, -0.82)
    await page.evaluate(() => [...document.querySelectorAll('style')].at(-1).remove())
    await press('p')
    await action('viewer')
    await click('#sail')
    await action('files')
    await page.setInputFiles('#trip-import', 'docs/passage/bookmarks/03-final.json')
    if (await page.isVisible('[data-action=open-record]')) await action('open-record')
    await page.waitForSelector('#beacon')
    await page.evaluate(() => lounge.passage.trip.pause(true))
    await shot('final')
  },
  { viewport: { width: 1440, height: 900 } },
)
