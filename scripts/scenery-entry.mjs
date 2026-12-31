// Time the real portable file with its network disabled. Start each tag
// in a fresh browser, then reload in that browser. Sum the first view and
// the title → file picker and import → flight transitions separately.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { passageBrowser } from './passage-browser.mjs'

const viewport = { width: 1440, height: 900 }
const density = 2
const save = 'docs/passage/shores/seeburg.json'
const root = 'artifacts/lounge/scenery/'
const tags = process.argv.slice(2)
assert.ok(tags.length)
for (const [i, tag] of tags.entries()) {
  const out = root + tag + '/'
  const commit = readFileSync(out + 'commit.txt', 'utf8').trim()
  const file = pathToFileURL(out + 'Aurelia.html').href
  const { browser } = await passageBrowser()
  const results = []
  try {
    for (let n = 0; n < 3; n++) {
      const page = await browser.newPage({ offline: true, viewport, deviceScaleFactor: density })
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('request', (req) => {
        if (/^https?:/.test(req.url())) errors.push(req.url())
      })
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(-200))
      })
      await page.addInitScript(() => {
        const stats = (window.timing = {})
        document.addEventListener('DOMContentLoaded', () => {
          const splash = document.querySelector('#loading')
          const observer = new MutationObserver(() => {
            if (!splash.hidden) return
            stats.boot = performance.now()
            const view = document.querySelector('#view')
            stats.bootSize = [view.width, view.height]
            observer.disconnect()
          })
          observer.observe(splash, { attributes: true, attributeFilter: ['hidden'] })
        })
        document.addEventListener(
          'click',
          (e) => {
            if (!e.target.closest('[data-title=load]')) return
            const start = performance.now()
            const check = () => {
              if (document.querySelector('#logbook[open] #trip-import'))
                stats.office = performance.now() - start
              else requestAnimationFrame(check)
            }
            requestAnimationFrame(check)
          },
          true,
        )
        document.addEventListener(
          'change',
          (event) => {
            if (event.target.id !== 'trip-import') return
            const start = performance.now()
            const drawn = () => {
              if (
                ![...document.querySelectorAll('#to-helm,#quadrant')].some(
                  (e) => e.getClientRects().length,
                )
              ) {
                requestAnimationFrame(drawn)
                return
              }
              // Cross one complete animation callback with flight controls visible.
              requestAnimationFrame(() => {
                const view = document.querySelector('#view')
                stats.size = [view.width, view.height]
                stats.approach = performance.now() - start
              })
            }
            requestAnimationFrame(drawn)
          },
          true,
        )
      })
      try {
        await page.goto(file, { timeout: 60000 })
        await page.waitForFunction(() => timing.boot)
        await page.evaluate(() => {
          const scale = document.querySelector('#render-scale')
          scale.value = 'native'
          scale.dispatchEvent(new Event('change'))
        })
        await page.click('[data-title=load]')
        await page.waitForFunction(() => timing.office)
        await page.setInputFiles('#trip-import', save)
        await page.waitForFunction(() => timing.approach)
        const result = await page.evaluate(() => timing)
        assert.deepEqual(errors, [])
        assert.deepEqual(result.size, [2880, 1800])
        console.log(
          tag,
          n,
          Math.round(result.boot),
          Math.round(result.office),
          Math.round(result.approach),
          Math.round(result.boot + result.office + result.approach),
        )
        results.push(result)
      } finally {
        await page.close()
      }
    }
    mkdirSync(out + 'entry', { recursive: true })
    writeFileSync(
      out + 'entry/' + (process.env.RUN || 'portable') + '-' + i + '.json',
      JSON.stringify(
        { commit, save, viewport, density, version: browser.version(), results },
        null,
        2,
      ) + '\n',
    )
  } finally {
    await browser.close()
  }
}
