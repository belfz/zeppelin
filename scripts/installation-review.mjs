// Observe the game camera and clock while purchasing through the two
// shipping entry points. Future mission sales require a separate edition.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { storageKey } from '../src/save-file.js'
import { fitEquipment } from '../src/passage/fitting.js'
import { marks } from '../src/passage/readings.js'
import { itemById } from '../src/passage/catalogue.js'
import { record, restore } from './drop-fixture.mjs'
import { marketAccount } from './market-career-fixture.mjs'
import { testEdition } from './market-edition.mjs'
import { market } from './market-fixture.mjs'
import { passageBrowser, openGame, recordCamera } from './passage-browser.mjs'

const { browser, name } = await passageBrowser()
const film = process.argv.includes('--film')
const flags = process.argv.slice(2)
const directory = 'artifacts/lounge/installations/' + name + '/'
const viewport = { width: 1280, height: 800 }

// Sample only submitted frames. A sale, a save load or an unavailable
// fitting must never sneak in an extra shot, even for one frame.
function observe() {
  window.shots = []
  let active
  function frame(time) {
    if (document.querySelector('#fitting-reveal.playing')) {
      if (!active) {
        active = { start: time, frames: [], clocks: [] }
        shots.push(active)
      }
      active.frames.push({ time, ...window.pose })
      const clock = document.querySelector('#route-card time')?.textContent
      if (active.clocks.at(-1) !== clock) active.clocks.push(clock)
    } else if (active) {
      active.duration = time - active.start
      active = null
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
function legacy() {
  const account = marketAccount()
  assert.equal(fitEquipment(account, 'sight'), '')
  const packet = JSON.parse(record(account, 'port'))
  packet.version = 2
  delete packet.state.trades
  return { name: 's04.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(packet)) }
}

async function check(group, url, release) {
  const dir = directory + group + '/'
  mkdirSync(dir, { recursive: true })
  const recordVideo = film && !release ? { dir, size: viewport } : undefined
  const page = await browser.newPage({ viewport, recordVideo })
  page.setDefaultTimeout(11000)
  const errors = []
  const loads = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', r => {
    if (r.url().endsWith('/equipment.glb')) loads.push(r.url())
    if (url.startsWith('file:') && /^https?:/.test(r.url())) errors.push(r.url())
  })
  if (url.startsWith('file:')) await page.context().setOffline(true)
  await page.addInitScript(recordCamera)
  if (group === 'systems') await page.addInitScript(() => {
    // Keep an ordinary file:// build offline, including the saved game reload.
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
      if (detail.isScene) window.modelScenes.push(detail)
    })
    window.modelScenes = []
  })
  await page.addInitScript(observe)
  const click = selector => page.click(selector)
  const press = key => page.keyboard.press(key)
  const show = selector => page.waitForSelector(selector)
  const absent = selector => page.waitForSelector(selector, { state: 'detached' })
  const still = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() =>
    requestAnimationFrame(() => resolve(window.pose)))))
  const count = () => page.evaluate(() => shots.length)
  const slot = () => page.evaluate(k => localStorage.getItem(k), storageKey('port'))
  const { inspect } = market(page)
  const boot = () => page.waitForSelector('#loading', { state: 'hidden', timeout: 65000 })
  const snap = label => page.screenshot({ path: dir + label + '.png' })
  async function purchase(id, skip = false, rapid = false) {
    await inspect(id)
    const n = await count()
    if (recordVideo) await page.waitForTimeout(1100)
    if (rapid) await page.dblclick('[data-action=fit]')
    else await click('[data-action=fit]')
    await show('#fitting-reveal.playing')
    const message = await page.textContent('.fitting-toast')
    if (id === 'lark') assert.equal(message, 'Your Lark is ready in the cargo bay.')
    else assert.ok(message.includes(itemById(id).name))
    await page.waitForFunction(n => shots.length > n, n)
    if (recordVideo && id === 'boreas-2' && skip === true) await page.waitForTimeout(1320)
    if (group === 'systems' || group === 'frames') {
      await page.waitForTimeout(1950)
      await snap(id)
    }
    if (skip === 'button') await click('#fitting-reveal button')
    else if (skip) {
      await page.waitForTimeout(630)
      await page.keyboard.down('Escape')
      await page.keyboard.down('Escape')
      await page.keyboard.up('Escape')
    }
    await absent('#fitting-reveal')
    await show(`#market-panel [data-item="${id}"][data-state=fitted][aria-pressed=true]`)
    assert.equal(await page.textContent('#inspection.pinned .part-name'), itemById(id).name)
    await page.waitForFunction(() => shots.at(-1)?.duration > 0)
    assert.equal(await count(), n + 1)
    const { frames, duration, clocks } = await page.evaluate(() => shots.at(-1))
    if (skip) assert.ok(duration < 3900)
    else {
      assert.ok(duration > 3700 && duration < 4700, 'Shot duration ' + duration)
      assert.equal(clocks.length, 1, 'Clock moved during installation')
      assert.ok(frames.length > 10)
      assert.notDeepEqual(frames[2].pos, frames.at(-2).pos)
      const ms = frames.slice(1).map(({ time }, i) => time - frames[i].time).sort((a,b) => a - b)
      console.log(group, id, 'duration / p95 / max (ms)', ...[duration, ms[Math.floor(ms.length * 0.95)], ms.at(-1)].map(Math.round))
    }
    if (recordVideo) await page.waitForTimeout(1150)
    assert.ok((await page.textContent('#fit-result')).includes(marks(itemById(id).price) + ' paid'))
  }
  async function sell(id) {
    const n = await count()
    await inspect(id)
    await click('[data-action=sell]')
    const tile = `#market-panel [data-item="${id}"][tabindex="0"]`
    await show(tile + ':is([data-state=available], [data-state=short])')
    assert.match(await page.textContent('#fit-result'), /returned/)
    assert.equal(await page.isVisible('#inspection.pinned'), false)
    await still()
    assert.equal(await count(), n)
  }
  async function changePosition(location) {
    await show('#location')
    if (await page.evaluate(() => !!document.pointerLockElement)) await press('Tab')
    await click('#location')
    await page.locator('#list').getByText(location, { exact: true }).click()
    await show('#to-market')
    if (await page.evaluate(() => !!document.pointerLockElement)) await press('Tab')
    await still()
    assert.equal(await page.textContent('#location span'), location)
  }
  try {
    await openGame(page, url)
    await boot()
    await click('[data-title=load]')
    await page.setInputFiles('#trip-import', release ? legacy() : 'docs/scout/freight/01-workshop.json')
    await show('.dispatch-title')
    await press('o')
    await show('#market-panel .part')
    assert.equal(await count(), 0)
    if (group === 'systems') {
      await market(page).buy('trim')
      assert.equal(await count(), 0)
      await purchase('gauge')
      await purchase('boreas-1', 'button')
      await purchase('boreas-2', 'button')
      await purchase('auto-trim')
      for (const id of ['gauge', 'boreas-2']) {
        await inspect(id)
        assert.match(await page.innerText('#inspection'), /Sell Automatic trim/)
        assert.equal(await page.locator('#inspection [data-action=sell]').count(), 0)
      }
      await purchase('armour')
      await purchase('helium')
      assert.match(await page.innerText('.ship-specs'), /140 HP/)
      await page.reload()
      await boot()
      await click('[data-title=continue]')
      await show('.dispatch-title')
      await press('o')
      await inspect('helium')
      assert.equal(await count(), 0)
      const blueCells = () => page.evaluate(() => {
        const cells = new Set()
        for (const scene of modelScenes) scene.traverse(mesh => {
          const m = mesh.material
          if (m?.name === 'Gas cell silk' && m.color.b > m.color.g) cells.add(mesh)
        })
        return cells.size
      })
      assert.equal(await blueCells(), 16)
      await sell('helium')
      assert.match(await page.innerText('.ship-specs'), /100 HP/)
      assert.equal(await blueCells(), 0)
      await purchase('helium', true)
      assert.equal(await blueCells(), 16)
      await sell('helium')
      await purchase('lark', 'button')
      for (const id of ['light-frame', 'armoured-frame']) {
        await inspect(id)
        assert.match(await page.innerText('#inspection'), /Out of stock/i)
        assert.equal(await page.locator('#inspection [data-action=fit]').count(), 0)
      }
      await snap('trial-only')
      for (const id of ['lark', 'armour', 'auto-trim', 'gauge']) await sell(id)
      const beforeService = restore(await slot()).balance
      for (const id of ['meter', 'spares', 'bench']) await purchase(id)
      for (const id of ['spares', 'meter']) {
        await inspect(id)
        assert.match(await page.innerText('#inspection'), /Sell Service bench/)
        assert.equal(await page.locator('#inspection [data-action=sell]').count(), 0)
      }
      for (const id of ['bench', 'spares', 'meter']) await sell(id)
      assert.equal(restore(await slot()).balance, beforeService - 975)
      console.log(group, 'Installed S04, bridge plates and the workshop. Gas, blockers, prototype stock and removal verified.')
      return
    }
    if (group === 'frames') {
      await purchase('lark', 'button')
      for (const id of ['light-frame', 'armoured-frame']) {
        await purchase(id)
        await inspect('lark')
        assert.equal(await page.locator('#inspection [data-action=sell]').count(), 0)
        await sell(id)
      }
      await sell('lark')
      console.log('Both test frames fitted, filmed and removed.')
      return
    }
    if (release) {
      const old = restore(legacy().buffer.toString())
      assert.equal(await page.textContent('.purse strong'), marks(old.balance))
      const first = await slot()
      for (const [family, id] of [['rescue','winch'], ['photography','camera']]) {
        await inspect(id)
        assert.equal(await page.isVisible('#inspection [data-action=fit]'), release.includes(family))
        if (!release.includes(family)) await snap(id + '-unavailable')
        assert.equal(await page.locator(`[data-item=${id === 'winch' ? 'sling' : 'lens'}]`).count(), 0)
      }
      assert.equal(await slot(), first)
      assert.equal(loads.length, 0)
      if (group === 'missing') {
        await page.route('**/equipment.glb', r => r.abort('failed'))
        await inspect('camera')
        await click('[data-action=fit]')
        await show('.installation-note')
        assert.match(await page.textContent('.installation-note'), /pilots’ cabin/)
        assert.match(await page.textContent('#fit-result'), /saved/)
        assert.equal(await count(), 0)
        assert.equal(await page.textContent('.purse strong'), marks(old.balance - itemById('camera').price))
        await snap('fallback')
      } else {
        const both = release.length === 2
        if (release.includes('photography')) {
          await purchase('camera', !both)
          await purchase('lens', !both)
        }
        if (release.includes('rescue')) {
          await purchase('winch', !both)
          await purchase('sling', !both)
          await inspect('cradle')
          assert.equal(await page.locator('#inspection [data-action=fit]').count(), 0)
          await sell('sling')
          await purchase('cradle', !both)
          await sell('cradle')
          await sell('winch')
        }
        if (release.includes('photography')) {
          await sell('lens')
          await sell('camera')
        }
        assert.equal(loads.length, release.length ? 1 : 0)
      }
      console.log(group, 'Old S04, availability, account and geometry checks passed.')
      return
    }

    await purchase('lark', false, true)
    assert.equal(restore(await slot()).balance, 124)
    await snap('lark-receipt')
    await sell('lark')
    const restored = restore(await slot())
    assert.equal(restored.balance, 3064)
    assert.equal(restored.upgrades.lark, undefined)
    await click('[data-action=close]')
    await click('[data-action=apron]')
    await changePosition('Airport apron')
    for (const [id, location] of [['boreas-1','Airport apron'], ['boreas-2','Lounge']]) {
      if (id === 'boreas-2') await changePosition(location)
      await press('o')
      const before = await still()
      await purchase(id, id === 'boreas-2')
      const after = await still()
      assert.deepEqual(after.pos, before.pos)
      assert.deepEqual(after.angles, before.angles)
      await click('[data-action=close]')
      assert.equal(await page.textContent('#location span'), location)
    }
    await press('o')
    await sell('boreas-2')
    assert.equal(await page.getAttribute('#market-panel [data-item=boreas-1]', 'data-state'), 'fitted')
    await purchase('boreas-2', 'button')
    assert.equal(restore(await slot()).balance, 1594)
    const paid = await slot()
    await page.reload()
    await boot()
    await click('[data-title=continue]')
    await show('.dispatch-title')
    await press('o')
    await inspect('boreas-2')
    assert.equal(await count(), 0)
    assert.match(await page.innerText('#inspection'), /Fitted at/)
    await page.evaluate(() => {
      Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError') }
    })
    await purchase('sight', true)
    assert.match(await page.textContent('.save-warning'), /this tab only/)
    assert.equal(await slot(), paid)
    assert.equal(loads.length, 0)
    console.log(group, 'Clock, rapid input, skipped grade, repurchase, camera return, load and save warning passed.')
  } catch (e) {
    await snap('failure')
    console.error(group, errors)
    throw e
  } finally {
    await page.close()
    if (recordVideo) console.log(await page.video().path())
    assert.deepEqual(errors, [])
  }
}

try {
  const systems = flags.includes('--systems')
  if (!flags.includes('--fixtures') && !systems) {
    if (!flags.includes('--offline')) {
      const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
      try { await check('served', server.resolvedUrls.local[0]) } finally { await server.close() }
    }
    if (!flags.includes('--served')) await check('offline', pathToFileURL('dist/Aurelia.html').href)
  }
  if (systems || !flags.some(flag => ['--offline', '--served', '--fixtures'].includes(flag))) {
    await check('systems', pathToFileURL('dist/Aurelia.html').href, [])
    const server = await testEdition({ flags: ['airframes'] })
    try { await check('frames', server.resolvedUrls.local[0], ['airframes']) } finally { await server.close() }
  }
  if (!systems && !flags.includes('--served') && !flags.includes('--offline')) {
    for (const [name, flags] of Object.entries({
      stock: [], missing: ['photography'], rescue: ['rescue'], survey: ['photography'], both: ['rescue', 'photography'],
    })) {
      const server = await testEdition({ flags })
      try { await check(name, server.resolvedUrls.local[0], flags) } finally { await server.close() }
    }
  }
} finally {
  await browser.close()
}
