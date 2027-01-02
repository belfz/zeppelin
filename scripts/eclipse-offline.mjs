// Run after npm run build. Drive both shipping builds with the Sandbox controls.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { alongside } from '../src/passage/mooring.js'
import { observerAt } from '../src/passage/route.js'
import { openGame, passageBrowser } from './passage-browser.mjs'

const { browser } = await passageBrowser()
const output = 'artifacts/lounge/eclipse-offline'
function mast(id) {
  const { latitude, longitude, altitude } = observerAt(alongside(id))
  return { latitude, longitude, altitude }
}
const falkenau = mast('falkenau')
const seeburg = mast('seeburg')

async function run(address, offline) {
  const name = offline ? 'portable' : 'hosted'
  const folder = output + '/' + name
  mkdirSync(folder, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.context().setOffline(offline)
  const failures = []
  page.on('pageerror', (e) => failures.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('GL_INVALID')) failures.push(m.text().slice(-800))
  })
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (/^https?:/.test(url.protocol) && (offline || url.origin !== new URL(address).origin))
      failures.push(request.url())
  })
  await openGame(page, address)
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
  // Remove random northern lights from the moonlight comparison.
  await page.click('[data-title=settings]')
  await page.fill('#aurora', '0')
  assert.equal(await page.inputValue('#adaptation'), 'adaptive')
  await page.click('#menu-back')
  await page.click('[data-title=sandbox]')
  await page.click('#clock-toggle')
  await page.click('#pause')
  await page.click('#scenario summary')

  async function observe(site) {
    for (const [field, value] of Object.entries(site))
      await page.fill('#scenario [name=' + field + ']', String(value))
    await page.click('#scenario button')
  }

  async function setUTC(utc) {
    await page.click('#voyage [data-action=date-time]')
    const clock = page.locator('#chronometer')
    const [year, month, day, hour, minute] = utc.split(/[-T:]/)
    const dial = clock.locator('[aria-label=Month]')
    const turns = Number(month) - Number(await dial.getAttribute('aria-valuenow'))
    for (let i = 0; i < Math.abs(turns); i++)
      await clock.locator('[data-step=month][data-delta="' + Math.sign(turns) + '"]').click()
    await clock.locator('[name=year]').fill(year)
    await clock.locator('[data-day="' + Number(day) + '"]').click()
    await clock.locator('[name=hour]').fill(hour)
    await clock.locator('[name=minute]').fill(minute)
    await clock.locator('[data-action=apply]').click()
  }

  const levels = {}
  async function sample(label, utc) {
    const iso = utc + ':00.000Z'
    // At Seeburg change only the observer. Solar coverage must update even
    // if the paused clock has not advanced by a single second.
    if ((await page.getAttribute('#utc', 'datetime')) !== iso) await setUTC(utc)
    await page.waitForFunction((time) => document.querySelector('#utc').dateTime === time, iso)
    // Sample the rendered frame underneath the instruments, including the
    // adapted exposure. Keep a small spatial grid to catch misplaced shadows.
    levels[label] = await page.evaluate(async () => {
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      const ctx = document.createElement('canvas').getContext('2d')
      ctx.drawImage(document.querySelector('#view'), 0, 0, 64, 40)
      const rgba = ctx.getImageData(0, 0, 64, 40).data
      const cells = []
      for (let i = 0; i < rgba.length; i += 4)
        cells.push(0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2])
      return { cells, mean: cells.reduce((a, b) => a + b) / cells.length }
    })
    await page.screenshot({ path: folder + '/' + label + '.jpg', quality: 90 })
    assert.equal(await page.getAttribute('#utc', 'datetime'), iso)
    console.log(name, label, utc, levels[label].mean.toFixed(2))
  }

  await observe(falkenau)
  await sample('before', '1999-08-11T09:00')
  await sample('total', '1999-08-11T10:38')
  await observe(seeburg)
  await sample('south', '1999-08-11T10:38')
  await observe(falkenau)
  await sample('repeat', '1999-08-11T10:38')
  await sample('after', '1999-08-11T12:15')
  await observe(seeburg)
  await sample('partial', '2026-08-12T18:17')
  await sample('sunset', '2026-08-13T18:17')
  await sample('lunar', '2019-01-21T05:12')
  await sample('moonlit', '2019-01-22T05:12')
  await page.close()
  assert.deepEqual(failures, [])
  return levels
}

let server
try {
  const file = await run(pathToFileURL('dist/Aurelia.html').href, true)
  server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
  const site = await run(server.resolvedUrls.local[0], false)
  const report = {}
  for (const [key, { cells, mean }] of Object.entries(file)) {
    const diff = cells.reduce((s, v, i) => s + Math.abs(v - site[key].cells[i]), 0) / cells.length
    report[key] = { portable: mean, hosted: site[key].mean, meanAbsoluteDifference: diff }
  }
  writeFileSync(output + '/levels.json', JSON.stringify(report, null, 2) + '\n')
  for (const [key, row] of Object.entries(report))
    assert.ok(row.meanAbsoluteDifference < 3, key + ' differs between builds')
  for (const build of ['portable', 'hosted']) {
    const { before, total, south, repeat, after, partial, sunset, lunar, moonlit } = Object.fromEntries(
      Object.entries(report).map(([name, row]) => [name, row[build]]),
    )
    assert.ok(total > 0 && total < 0.68 * Math.min(before, after), build + ' totality')
    assert.ok(south > total + 4, build + ' local phase')
    assert.ok(Math.abs(total - repeat) < 2, build + ' reproducible totality')
    assert.ok(partial > lunar && partial < sunset * 0.94, build + ' partial sunset')
    assert.ok(lunar > 0 && lunar < moonlit * 0.91, build + ' shadowed moonlight')
  }
} finally {
  await server?.close()
  await browser.close()
}
