// Shared short, repeatable sequences for the on-board interactions.
// A real earned balance and a regular game save, with no flight in the browser.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { marketAccount } from './market-career-fixture.mjs'
import { record } from './drop-fixture.mjs'
import { watch, captureLoop, option } from './night-watch-fixture.mjs'

export const fps = 30
export const film = process.argv.includes('--record')
export const dest = join('artifacts/lounge/crossing', option('take', 'review'))
mkdirSync(dest, { recursive: true })

export function alongside(walk, time = '1936-06-03T11:30:00Z') {
  const trip = marketAccount(18500)
  trip.helm = false
  trip.clock.setCalendar(Date.parse(time))
  trip.setCompression(1)
  const data = JSON.parse(record(trip))
  data.cabin.mode = 'interior'
  data.cabin.walk = { onBridge: false, level: null, ...walk }
  return JSON.stringify(data)
}

export async function aboard(packet, task) {
  const save = { name: 'watch.json', mimeType: 'application/json', buffer: Buffer.from(packet) }
  await watch(
    async (page) => {
      await page.evaluate((fps) => {
        const { renderer } = lounge
        renderer.setAnimationLoop(null)
        const ms = 1000 / fps
        let now = performance.now() + 20
        Object.defineProperty(performance, 'now', { value: () => now, configurable: true })
        window.draw = (n = 1) => {
          for (let i = 0; i < n; ++i) frameCallback((now += ms))
        }
        draw(6)
      }, fps)
      const step = (n = 1) => page.evaluate((n) => draw(n), n)
      const press = async (key) => {
        await page.keyboard.press(key)
        await step()
      }
      const still = async (label, hud = false) => {
        const path = join(dest, label + '.jpg')
        if (hud) return page.screenshot({ path, quality: 94 })
        const jpeg = await page.evaluate(() => {
          draw()
          return lounge.renderer.domElement.toDataURL('image/jpeg', 0.965).split(',')[1]
        })
        writeFileSync(path, Buffer.from(jpeg, 'base64'))
      }
      await task({ page, step, press, still })
    },
    { save, onFoot: JSON.parse(packet).cabin.mode !== 'helm', setup: captureLoop },
  )
}
