// Follow the public download route with the production game. Keep switching
// ships in a single tab, so an imported captain has to remove the last kit.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { market } from './market-fixture.mjs'
import { unloadAtMast } from './receiving-fixture.mjs'
import { openGame, passageBrowser } from './passage-browser.mjs'

const { browser, name } = await passageBrowser()
async function tour(url, offline) {
  const format = offline ? 'offline' : 'hosted'
  const out = 'artifacts/lounge/market-trials/' + name + '/' + format + '/'
  mkdirSync(out, { recursive: true })
  const errors = []
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, offline })
  page.on('pageerror', e => errors.push(e.message))
  if (offline) page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()) })
  page.setDefaultTimeout(12000)
  // Observe the shipped scene, including the actual attached rigs. No
  // test-only game API, storage edits or changes to the pilot's position.
  await page.addInitScript(() => {
    const three = window.__THREE_DEVTOOLS__ = new EventTarget()
    const scenes = []
    three.addEventListener('observe', ({ detail }) => {
      if (detail.isScene) scenes.push(new WeakRef(detail))
    })
    window.shipPart = name => scenes.some(ref => !!ref.deref()?.getObjectByName(name))
    window.reveals = 0
    new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes)
        if (node.id === 'fitting-reveal') window.reveals++
    }).observe(document, { childList: true, subtree: true })
  })
  const press = key => page.keyboard.press(key)
  const wait = selector => page.waitForSelector(selector)
  const action = id => page.click('[data-action=' + id + ']')
  const release = async () => {
    if (await page.evaluate(() => !!document.pointerLockElement)) await press('Tab')
  }
  async function load(id, port = false) {
    await release()
    const next = !(await page.isVisible('#opening'))
    if (next) {
      if (!(await page.isVisible('.dispatch-title'))) await press('p')
      await action('files')
    } else await page.click('[data-title=load]')
    await page.setInputFiles('#trip-import', 'docs/market/trials/' + id + '.json')
    if (next) await action('open-record')
    await page.waitForSelector('#trip-import', { state: 'detached' })
    await wait(port ? '.dispatch-title' : '#quadrant')
    console.log(format, 'loaded', id)
  }
  async function shot(id) {
    await page.waitForFunction(() => {
      const toast = document.querySelector('#orders')
      return !toast?.getClientRects().length || !toast.textContent.includes('Voyage resumed')
    })
    await page.screenshot({ path: out + id + '.png' })
    assert.deepEqual(errors, [])
  }
  const prompt = text => page.locator('#ladder').filter({ hasText: text }).waitFor()
  const checkShip = (yes, no) => page.waitForFunction(
    ([yes, no]) => yes.every(shipPart) && !no.some(shipPart), [yes, no])
  // Keep the last kilometre in real time. Read the pilot's instruments
  // and use the standard approach controls, including taking the line.
  async function firstFee() {
    await page.click('[data-title=load]')
    await page.setInputFiles('#trip-import', 'docs/passage/bookmarks/03-final.json')
    await wait('#beacon')
    await checkShip([], ['Helm_Boreas', ...kit])
    const range = metres => page.waitForFunction(limit => {
      const reading = document.querySelector('.deviations b').textContent
      return parseFloat(reading) * (reading.includes('km') ? 1000 : 1) <= limit
    }, metres, { timeout: 45000 })
    await range(920)
    await page.keyboard.down('ArrowDown')
    try {
      await page.waitForFunction(
        () => parseFloat(document.querySelectorAll('.deviations b')[3].textContent) < 3,
        null, { timeout: 21000 })
    } finally { await page.keyboard.up('ArrowDown') }
    await range(640)
    await press('c')
    await page.locator('#beacon').filter({ hasText: 'Brake now' }).waitFor({ timeout: 25000 })
    await press('z')
    await page.waitForSelector('[data-landing=line]:enabled', { timeout: 90000 })
    await shot('line')
    await press('l')
    await unloadAtMast(page)
    await page.waitForSelector('.receipt-title', { timeout: 40000 })
    assert.equal(await page.textContent('.receipt-title h2'), 'Delivery complete')
    await shot('first-receipt')
    await press('o')
    await wait('#market-panel .part')
    const balance = () => page.locator('.purse strong').evaluate(el =>
      Number(el.textContent.replace(/\D/g, '')))
    const fee = await balance()
    assert.equal(fee, 342)
    await market(page).buy('boreas-1')
    assert.equal(await balance(), fee - 300)
    await action('close')
    await wait('.receipt-title')
    await action('close')
    await press('h')
    await wait('#quadrant')
    await checkShip(['Helm_Boreas'], kit)
    await press('e')
    await wait('#location')
    await shot('first-fitting')
    assert.equal(await page.evaluate(() => window.reveals), 1)
    await page.reload()
    await page.click('[data-title=continue]', { timeout: 60000 })
    await wait('.dispatch-title')
    // Boreas geometry only mounts while the bridge is occupied.
    await action('close')
    await press('h')
    await wait('#quadrant')
    await checkShip(['Helm_Boreas'], kit)
    await press('o')
    await wait('#market-panel .part')
    assert.equal(await balance(), fee - 300)
    await market(page).inspect('boreas-1')
    assert.match(await page.innerText('#inspection'), /Fitted at Valdora/)
    assert.equal(await page.evaluate(() => window.reveals), 0)
    console.log(format, 'Manual approach, first fee', fee, 'ℳ, Mk I at the helm and Continue verified.')
  }
  const kit = ['Cargo_P04_spares', 'Helm_fault_meter', 'Cargo_P04_bench']
  try {
    await openGame(page, url)
    await page.waitForSelector('#opening', { timeout: 60000 })
    if (process.argv.includes('--arrival')) return await firstFee()
    await load('yard', true)
    await press('o')
    await wait('#market-panel .part')
    assert.match(await page.innerText('.purse'), /55,648/)
    await checkShip([], kit)
    await action('close')
    await load('flagship', true)
    await checkShip([...kit, 'Wheelhouse_armour', 'S04_load_gauge', 'S04_automatic_trim'], [])
    await press('o')
    await wait('#market-panel .part')
    assert.match(await page.innerText('.purse'), /5,518/)
    assert.match(await page.innerText('.ship-specs'), /192.4 km\/h[\s\S]*5,300 kg[\s\S]*140 HP/)
    assert.equal(await page.locator('.market [role=tab]').count(), 0)
    const active = {
      propulsion: ['clutch', 'engine-2', 'kestrel', 'tank-2'],
      defence: ['armour', 'lark', 'rifle'],
      controls: ['auto-trim', 'boreas-2', 'gauge', 'trim'],
      missions: ['sight'],
      miscellaneous: ['bench', 'helium', 'meter', 'repair-kit', 'spares'],
    }
    const earlier = []
    for (const [category, expected] of Object.entries(active)) {
      await page.click('.market [data-category=' + category + ']')
      const tiles = await page.locator('#market-panel .part').evaluateAll(nodes =>
        nodes.map(({ dataset }) => [dataset.item, dataset.state]))
      const ids = (...states) => tiles.filter(([, state]) => states.includes(state)).map(([id]) => id)
      assert.deepEqual(ids('standard', 'fitted').sort(), expected, category)
      earlier.push(...ids('earlier'))
      if (category === 'propulsion') await shot('flagship')
    }
    assert.deepEqual(earlier.sort(), ['boreas-1', 'engine-1', 'hydrogen', 'tank-1'])
    await market(page).inspect('bench')
    await wait('#market-panel [data-item=bench][data-state=fitted][aria-pressed=true]')
    await shot('bench')
    await market(page).inspect('kestrel')
    assert.match(await page.innerText('#inspection'), /Sell Quick clutch/)
    await action('close')

    await load('meter')
    await checkShip(kit, ['Wheelhouse_armour', 'S04_load_gauge'])
    assert.match(await page.innerText('#gyro-alert output'), /Isolator closed/)
    await shot('meter')
    await press('n')
    await press('i')
    await wait('#ladder')
    await press('e')
    await prompt('Fit spare fuse')
    await press('e')
    await prompt('Restore power')
    await press('e')
    await prompt('Check gyropilot')
    await press('h')
    await wait('#quadrant')
    await page.waitForSelector('#gyro-alert', { state: 'hidden' })

    await load('press')
    const task = page.locator('#cargo-duty')
    await task.click()
    await prompt('Inspect broken crate')
    await press('e')
    await release()
    await task.click()
    await prompt('Press patch')
    await shot('workshop')
    await press('e')
    await task.filter({ hasText: 'Kit in hand' }).waitFor()
    await release()
    await task.click()
    await prompt('Hold to repair crate')
    await page.keyboard.down('e')
    try { await task.waitFor({ state: 'hidden' }) } finally { await page.keyboard.up('e') }

    await load('ridge')
    await checkShip(['S04_load_gauge', 'S04_automatic_trim'], kit)
    await press('e')
    await release()
    await page.click('#location')
    await page.locator('#list button').getByText('Freight hatch', { exact: true }).click()
    await prompt('Parachute crane')
    await press('e')
    await wait('#load-gauge .auto-trim')
    await shot('ridge')
    assert.equal(await page.evaluate(() => window.reveals), 0)
    console.log(format, 'Verified trial ships, receipt, workshop, powered trim and zero installation replays.')
  } catch (e) {
    console.error(await page.evaluate(() => document.body.innerText.slice(-760)), errors)
    await page.screenshot({ path: out + 'failure.png' })
    throw e
  } finally { await page.close() }
}

try {
  if (!process.argv.includes('--offline')) {
    const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
    try { await tour(server.resolvedUrls.local[0], false) } finally { await server.close() }
  }
  if (!process.argv.includes('--served')) await tour(pathToFileURL('dist/Aurelia.html').href, true)
} finally { await browser.close() }
