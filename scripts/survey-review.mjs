import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { passageBrowser, openGame } from './passage-browser.mjs'
import { sample } from './survey-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'
import { storageKey } from '../src/save-file.js'

const { browser, name } = await passageBrowser()
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
const dev = process.env.VIEWER
const captures = 'artifacts/lounge/survey/' + name
const film = process.argv.includes('--film')
const proofs = process.argv.includes('--proofs')

// As the boat settles, the wake is still against all three visible lenses.
// Check the actual composite, including the separate transparent foam pass.
async function checkViewports(page, shot) {
  const [bow, side, aft, wake] = await page.evaluate(async (jpeg) => {
    const image = new Image()
    image.src = 'data:image/jpeg;base64,' + jpeg
    await image.decode()
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    // The camera has a fixed vertical field of view. Sample small patches
    // relative to the centre so the same check works on both aspect ratios.
    const { width, height } = image
    const patch = (x, y) => {
      const r = Math.round(height * 0.008)
      const u = Math.round(width / 2 + x * height)
      const v = Math.round(height / 2 + y * height)
      ctx.drawImage(image, u - r, v - r, r * 2, r * 2, 0, 0, 1, 1)
      return [...ctx.getImageData(0, 0, 1, 1).data]
    }
    return [patch(-0.308, 0.094), patch(-0.045, 0.094), patch(0.165, 0.054), patch(-0.308, 0.16)]
  }, shot.toString('base64'))
  assert.ok(wake[1] > Math.max(bow[1], aft[1]) + 25, 'Foam should stay outside the viewports')
  assert.ok(side[0] > 45 && side[1] < side[0] + 10, 'The seat should remain visible through the glass')
}

async function test(stage, offline) {
  const size =
    film || proofs
      ? { width: 1600, height: 900 }
      : offline
        ? { width: 1280, height: 720 }
        : { width: 1600, height: 950 }
  const page = await browser.newPage({ viewport: size, offline })
  const folder = captures + '/' + (offline ? 'portable' : 'hosted') + '/' + stage
  mkdirSync(folder, { recursive: true })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.stack)
    console.error(e.stack?.slice(0, 900))
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text().slice(-800))
      console.log(m.text().slice(-800))
    }
  })
  if (offline)
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url())
    })
  page.setDefaultTimeout(18000)
  const press = (k) => page.keyboard.press(k)
  const shot = async (label) => {
    await page.evaluate(async () => {
      await document.fonts.ready
      const animations = document.querySelector('#logbook')?.getAnimations({ subtree: true }) || []
      await Promise.allSettled(
        animations.filter((a) => a.effect.getTiming().iterations === 1).map((a) => a.finished),
      )
    })
    const frame = await page.screenshot({ path: folder + '/' + label + '.jpg', quality: 94 })
    if (stage === 'hit' && label === 'settle') await checkViewports(page, frame)
    console.log(stage, label)
    assert.deepEqual(errors, [])
  }
  const step = (ms = 0) =>
    page.evaluate(async (ms) => {
      do {
        window.still += Math.min(ms, 500)
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        ms -= 500
      } while (ms > 0)
    }, ms)
  const save = async () => {
    await press('5')
    await page.waitForSelector('#save-toast[data-state=success], #save-toast[data-state=saved]', {
      timeout: 5000,
    })
    return restore(await page.evaluate((k) => localStorage.getItem(k), storageKey('voyage')))
  }
  await page.addInitScript(() => {
    // Capture only at simulated timestamps, with real input and real WebGL.
    const request = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (callback) => request((t) => callback(window.still ?? t))
  })
  try {
    const delay = stage === 'delay'
    const port = stage === 'office' || delay
    const miss = stage.startsWith('miss')
    const r = sample(port ? 'office' : stage)
    const owner = !!r.upgrades.lark
    const raw = record(r, port ? 'port' : 'voyage')
    const continuing = stage === 'return'
    let requests = 0,
      allow
    const gate = new Promise((resolve) => {
      allow = resolve
    })
    if (!offline && (port || stage === 'next')) {
      await page.route('**/bathyscaphe.glb', async (route) => {
        requests++
        if (delay) {
          if (requests === 1) return route.fulfill({ contentType: 'model/gltf-binary', body: 'invalid' })
          await gate
        }
        await route.continue()
      })
    }
    if (continuing)
      await page.addInitScript(([k, data]) => localStorage.setItem(k, data), [storageKey('voyage'), raw])
    writeFileSync(folder + '/start.json', raw)
    await openGame(
      page,
      offline ? pathToFileURL('dist/Aurelia.html').href : dev || server.resolvedUrls.local[0],
    )
    if (continuing) {
      await page.click('[data-title=continue]', { timeout: 45000 })
      await page.waitForSelector('#quadrant', { timeout: 50000 })
      await page.evaluate(() => {
        window.still = performance.now()
      })
    } else {
      await page.click('[data-title=load]', { timeout: 45000 })
      await page.waitForSelector('[data-action=import]', { timeout: 50000 })
      await page.evaluate(() => {
        window.still = performance.now()
      })
      await page.setInputFiles('#trip-import', {
        name: stage + '.json',
        mimeType: 'application/json',
        buffer: Buffer.from(raw),
      })
      await page.waitForSelector('#trip-import', { state: 'detached', timeout: 45000 })
    }
    await step()
    async function scoutRoom() {
      if (await page.evaluate(() => !!document.pointerLockElement)) await press('Tab')
      await page.click('#location')
      await page.locator('#list button').getByText('Scout bay', { exact: true }).click()
      await step()
    }
    if (port) {
      await page.waitForSelector('.mission-sheet')
      await press('ArrowLeft')
      await page.waitForSelector('[data-mission=survey]')
      assert.match(await page.locator('.mission-sheet').innerText(), /takes the Lark/)
      await shot('offer')
      assert.equal(requests, 0)
      if (delay) {
        await page.click('[data-mission=survey]')
        await page.waitForSelector('[data-mission=survey]:has-text("Retry")')
        await page.click('[data-mission=survey]')
        await page.waitForSelector('[data-mission=survey]:has-text("Preparing")')
        await press('ArrowRight')
        await page.waitForSelector('[data-mission]:not([data-mission=survey])')
        const response = page.waitForResponse('**/bathyscaphe.glb')
        allow()
        await (await response).finished()
        await step()
        await press('ArrowLeft')
        await page.waitForSelector('[data-mission=survey]:has-text("Accept")')
      }
      await page.click('[data-mission=survey]')
      await page.waitForSelector('#location:has-text("Scout bay")')
      if (!offline) assert.equal(requests, delay ? 2 : 1)
      await step()
      await shot('bay')
      await press('2')
      await step()
      await shot('cutaway')
      await press('3')
      await press('h')
      await press('k')
      await step()
      await shot('sealed')
      return
    }
    if (stage.endsWith('final') || stage === 'early') {
      await page.waitForSelector('#quadrant')
      await shot('final')
      await press('l')
      await step(22500)
      await page.waitForSelector('.receipt-title')
      const slip = await page.locator('#logbook').innerText()
      assert.match(
        slip,
        miss ? /Mission failed/i : stage === 'early' ? /Bathyscaphe returned/i : /Bathyscaphe deployed/i,
      )
      if (miss || stage === 'early') assert.match(slip, /No payment earned/)
      assert.equal(slip.includes('Lark aboard'), owner)
      await shot('receipt')
      await page.click('[data-action=close]')
      await press('3')
      await step()
      await scoutRoom()
      await shot('restored')
      assert.ok(!(await page.isVisible('#ladder:has-text("Launch the Lark")')))
      const checkpoint = restore(await page.evaluate((k) => localStorage.getItem(k), storageKey('port')))
      assert.equal(!!checkpoint.upgrades.lark, owner)
      assert.equal(checkpoint.job, null)
      assert.equal(checkpoint.receipts.at(-1).fee, miss || stage === 'early' ? 0 : r.job.fee)
      return
    }
    if (continuing) {
      await shot('resume')
      await press('e')
      await scoutRoom()
      assert.ok(await page.isHidden('#ladder:has-text("Launch the Lark")'))
      await shot('empty')
      await press('h')
      await page.waitForSelector('#quadrant')
      await page.click('#help')
      await page.click('#test-pirates')
      await page.waitForSelector('#logbook[open] .pirate-alarm')
      assert.deepEqual(await page.locator('.pirate-alarm dt').allTextContents(), ['Rifle'])
      await shot('raid')
      return
    }
    if (stage === 'next') {
      await page.waitForSelector('#quadrant')
      await press('e')
      await scoutRoom()
      await page.waitForSelector('#ladder:has-text("Launch the Lark")')
      await shot('ready')
      await press('e')
      await page.waitForSelector('body.flying #sortie')
      await step(3300)
      await shot('launch')
      await step(10000)
      await shot('flying')
      assert.equal(requests, 0)
      return
    }
    if (stage === 'approach') {
      await page.waitForSelector('#drop-inbound')
      await shot('inbound')
      await press('g')
      await press('c')
      // Only read the bridge instruments. Follow the same short-lived
      // matching cue a player sees as the lake fills the windscreen.
      const prompt = page.locator('#drop-inbound strong')
      let matched = false
      for (let i = 0; i < 245; i++) {
        await step(500)
        const note = await prompt.textContent()
        if (!matched && note.includes('C · Correct')) await press('c')
        if (!matched && note.includes('Z · Match wind now')) {
          await shot('brake')
          await press('z')
          matched = true
        }
        if (matched && note.includes('Parked')) break
      }
      assert.match(await prompt.textContent(), /Parked/)
    }
    await page.waitForSelector('[data-field=survey]')
    await shot('approach')
    await press('m')
    await shot('chart')
    await press('m')
    if (stage === 'guest' || stage === 'high') {
      await press('e')
      await scoutRoom()
      await page.waitForSelector('#ladder:has-text("Operate bathyscaphe winch")')
      await shot('on-foot')
      await press('e')
    } else await press('Space')
    await page.waitForSelector('#survey-deck[open]')
    await step()
    await shot('winch')
    if (film || proofs) {
      await press('F2')
      await step()
      assert.ok(await page.isHidden('.sea-instruments'))
      const dir = folder + (film ? '/frames/' : '/proofs/')
      mkdirSync(dir, { recursive: true })
      await press('Space')
      const stride = film ? 1 : 8
      for (let frame = 0; frame < 360; frame += stride) {
        await step(frame ? (stride * 1000) / 30 : 0)
        if (frame % 120 === 0) console.log(stage, frame)
        await page.screenshot({ path: dir + String(frame).padStart(4, '0') + '.jpg', quality: 97 })
      }
      assert.deepEqual(errors, [])
      return
    }
    if (stage === 'high') {
      assert.match(await page.locator('.sea-instruments p').innerText(), /Descend/)
      await press('Space')
      await step(2000)
      assert.ok(await page.isDisabled('[data-sea=release]'))
      await press('h')
      await page.waitForSelector('#quadrant')
      await press('g')
      await step(19000)
      await shot('corrected')
      await press('Space')
      await page.waitForSelector('.sea-instruments')
      await shot('retry')
      assert.ok(await page.isEnabled('[data-sea=release]'))
      await press('Space')
      await step(3800)
      await press('Escape')
      await step(4050)
      assert.match(await page.locator('.sea-instruments p').innerText(), /back aboard/)
      await shot('recalled')
    }
    await press('Space')
    await step(1400)
    await shot('opening')
    await step(1200)
    await shot('well')
    await step(1400)
    await shot('lower')
    await step(1860)
    await shot('suspended')
    await step(720)
    await shot('fall')
    await step(870)
    await shot('impact')
    await step(330)
    await shot('spray')
    await step(470)
    await shot('wash')
    await step(1540)
    await shot('settle')
    await step(2500)
    await shot('outcome')
    const result = await page.locator('.sea-result').innerText()
    assert.match(result, miss ? /Mission failed/ : /Bathyscaphe deployed/)
    assert.equal(result.includes('Lark'), owner)
    assert.ok(await page.locator('.sea-result').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    await step(1500)
    assert.equal(await page.locator('.sea-result').innerText(), result)
    await page.click('[data-sea=port-falkenau]')
    await press('Enter')
    await page.waitForSelector('#survey-deck', { state: 'detached' })
    await step()
    await shot('helm')
    const back = await save()
    assert.equal(back.to, 'falkenau')
    assert.equal(back.freight[0].drop.hit, !miss)
    assert.equal(back.balance, r.balance + (miss ? 0 : r.job.fee))
    await press('m')
    await shot('return')
    await press('m')
    await press('g')
    await press('v')
    await press('c')
    await step(3500)
    await shot('climbing')
    assert.deepEqual(errors, [])
  } catch (e) {
    await page.screenshot({ path: folder + '/error.jpg' }).catch(() => {})
    console.error((await page.locator('body').innerText()).slice(-660))
    throw e
  } finally {
    await page.close()
  }
}
try {
  const stages =
    film || proofs
      ? ['hit']
      : [
          'office',
          'approach',
          'hit',
          'miss',
          'guest',
          'high',
          'night',
          'return',
          'miss-final',
          'hit-final',
          'guest-final',
          'early',
          'next',
        ]
  if (!film && !proofs && !process.argv.includes('--offline')) stages.push('delay')
  for (const stage of process.env.STAGES?.split(',') ?? stages)
    await test(stage, process.argv.includes('--offline'))
} finally {
  await browser.close()
  await server.close()
}
