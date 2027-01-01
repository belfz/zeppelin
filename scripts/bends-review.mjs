// The same pre-change waybill, time and surveying cameras on both revisions.
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import { readRelief } from '../src/passage/relief.js'
import { reliefPixels, width, height } from '../src/passage/chart.js'

const terrain = readRelief(gunzipSync(readFileSync('public/relief.bin')))
await review(
  'bends-' + (process.argv[2] || 'after'),
  async (page, out, errors) => {
    const { press, shot } = await captain(page, out, errors)
    const raw = Buffer.from(reliefPixels(terrain)).toString('base64')
    const png = await page.evaluate(
      ({ raw, width, height }) => {
        const c = document.createElement('canvas')
        c.width = width
        c.height = height
        const pixels = Uint8ClampedArray.from(atob(raw), (c) => c.charCodeAt(0))
        c.getContext('2d').putImageData(new ImageData(pixels, width, height), 0, 0)
        return c.toDataURL('image/png').split(',')[1]
      },
      { raw, width, height },
    )
    writeFileSync(out + '/paper.png', Buffer.from(png, 'base64'))
    async function load(name) {
      if (name !== 'pilot') {
        await page.reload()
        await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
      }
      await page.evaluate(() => lounge.passage.enter('load'))
      await page.setInputFiles('#trip-import', 'docs/passage/bends/' + name + '.json')
      await page.waitForSelector('#quadrant', { timeout: 14000 })
      await page.evaluate(() => {
        lounge.passage.trip.clock.frameDelta = () => 0
      })
    }
    await load('pilot')
    await shot('helm')
    await press('m')
    await page.waitForSelector('#chart-watch')
    await shot('chart')
    await press('m')
    await page.waitForSelector('#chart-fix', { state: 'hidden' })
    await press('e')
    await page.evaluate(() => {
      lounge.walk.releaseMouse()
      Object.assign(lounge.walk, { x: 44.86, y: 0.36, yaw: 0, pitch: -0.65 })
    })
    await page.waitForSelector('#ladder:has-text("Read the chart")')
    await shot('table')
    const table = await page.evaluate(
      () =>
        lounge.ship
          .getObjectByName('Helm_navigation_chart')
          .material.map.image.toDataURL('image/png')
          .split(',')[1],
    )
    writeFileSync(out + '/profile.png', Buffer.from(table, 'base64'))
    if (process.argv[2] !== 'before') {
      await load('timing')
      await press('m')
      await page.waitForSelector('#chart-watch:has-text("Felsbogen · ~")')
      await shot('timing')
      await load('../falkenau/inland')
      await page.evaluate(() => {
        const run = lounge.passage.trip
        run.advance(3.2, (dt, v) => run.step(dt, v, {}))
      })
      await press('m')
      await page.waitForSelector('#chart-watch:has-text("Birchau")')
      await shot('inland')
    }
    for (const name of ['bend', 'north', 'spur', 'drop']) {
      await load(name)
      await press('1')
      await page.addStyleTag({ content: 'body > :not(canvas) {display:none!important}' })
      await page.evaluate((name) => {
        const w = lounge,
          c = w.camera
        w.beginRender = () => {
          c.clearViewOffset()
          c.zoom = 1
          c.fov = 65
          c.position.set(380, 140, -115)
          c.up.set(0, 1, 0)
          c.lookAt(
            -3300,
            name === 'drop' ? -1080 : name === 'spur' ? -1560 : -1850,
            name === 'north' ? 0 : 530,
          )
          c.updateProjectionMatrix()
          c.updateMatrixWorld()
        }
      }, name)
      await page.waitForTimeout(1000)
      await shot(name)
    }
  },
  { viewport: { width: 1600, height: 1000 } },
)
