// Play the shipped game at normal speed. Use the same account as
// the market comparison and never read or write the simulation state.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { passageBrowser, openGame } from './passage-browser.mjs'

const { browser, name } = await passageBrowser()
const server = await preview({
  preview: { host: '127.0.0.1', port: 0, open: false },
  logLevel: 'error',
})

async function exercise(offline, free = false) {
  const format = (offline ? 'file' : 'served') + (free ? '-free' : '')
  const sample = free ? '02-free-flight' : '03-patrol'
  const buffer = readFileSync('docs/scout/freight/' + sample + '.json')
  const out =
    'artifacts/lounge/lark/' +
    name +
    '/' +
    format +
    (process.argv.includes('--walk') ? '-walk/' : '/')
  mkdirSync(out, { recursive: true })
  const errors = []
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', (e) => {
    console.error(e.message)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error' || /GL_INVALID|feedback loop/i.test(m.text()))
      errors.push(m.text().slice(-200))
  })
  if (offline) await page.context().setOffline(true)
  page.on('request', (r) => {
    const url = r.url()
    if ((offline && /^http/.test(url)) || url.endsWith('/audio/lookout.mp3')) errors.push(url)
  })
  const press = (k) => page.keyboard.press(k)
  const wait = (selector, timeout = 9000) => page.waitForSelector(selector, { timeout })
  const tell = async (label) => {
    await page.screenshot({ path: out + label + '.jpg', quality: 94 })
    console.log(
      format,
      label,
      await page.textContent('#route-card time'),
      await page.textContent('#integrity span'),
      await page.textContent('.flight-caption'),
    )
    assert.deepEqual(errors, [])
  }
  const cue = async (text, timeout) =>
    page.locator('.flight-caption').filter({ hasText: text }).waitFor({ timeout })
  try {
    await openGame(
      page,
      offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0],
    )
    await wait('#opening', 60000)
    await page.click('[data-title=load]')
    await page.setInputFiles('#trip-import', {
      name: 'lark-patrol.json',
      mimeType: 'application/json',
      buffer,
    })
    await wait('#quadrant', 35000)
    if (!free && offline) {
      await page.click('#help')
      await page.selectOption('#patrol-size', '2')
      await page.click('#test-pirates')
    }
    if (!free) {
      await wait('#logbook[open] .pirate-alarm', 30000)
      assert.deepEqual(await page.locator('.pirate-alarm dt').allTextContents(), ['Rifle', 'Lark'])
      await tell('alarm')
      await page.click('.pirate-alarm button')
      await wait('#integrity')
    }
    await press('e')
    await wait('#location')
    if (process.argv.includes('--walk')) {
      // Back away from the helm. Climbing turns us to face the centre aisle.
      const runTo = async (key, selector, timeout) => {
        await page.keyboard.down('ShiftLeft')
        await page.keyboard.down(key)
        try {
          await wait(selector, timeout)
        } finally {
          await page.keyboard.up(key)
          await page.keyboard.up('ShiftLeft')
        }
      }
      await runTo('s', '#ladder:has-text("Climb to forward service")', 6500)
      await press('e')
      await wait('#location:has-text("Forward service")')
      await runTo('w', '#ladder:has-text("Launch the Lark")', 35000)
    } else {
      if (await page.evaluate(() => !!document.pointerLockElement)) await press('Tab')
      await page.click('#location')
      await page.locator('#list').getByText('Scout bay', { exact: true }).click()
    }
    await wait('#ladder:has-text("Launch the Lark")')
    await tell('berth')
    await press('e')
    await wait('body.flying #sortie')
    await cue('Lowering', 5000)
    await page.waitForTimeout(1300)
    await tell('launch')
    await press('Escape')
    await wait('#sortie .flight-menu')
    assert.ok(!(await page.isVisible('[data-flight=end]')))
    assert.ok(!(await page.isVisible('[data-flight=raid]')))
    const stamp = await page.textContent('#route-card time')
    await tell('pause')
    await page.waitForTimeout(1210)
    assert.equal(await page.textContent('#route-card time'), stamp)
    await press('Escape')
    await cue('Engine run-up', 10000)
    await tell('run-up')
    if (free) {
      await wait('#sortie [data-instrument=horizon]', 10000)
      await page.keyboard.down('Space')
      await page.keyboard.down('x')
      await page.keyboard.down('a')
      await page.waitForTimeout(425)
      await page.keyboard.up('a')
      await tell('bank')
      await page.keyboard.up('Space')
      await page.keyboard.up('x')
      await press('c')
      assert.ok(!(await page.isVisible('#fire')))
      assert.ok(!(await page.isVisible('#raid')))
      assert.ok(!(await page.isVisible('[data-flight=course]')))
      await press('t')
      await wait('#scout-map[open] .scout-compass')
      await tell('chart')
      const at = await page.textContent('#route-card time')
      await page.waitForTimeout(1300)
      assert.equal(await page.textContent('#route-card time'), at)
      await press('Escape')
      await page.waitForSelector('#scout-map', { state: 'hidden' })
      await page.waitForTimeout(1250)
      assert.notEqual(await page.textContent('#route-card time'), at)
      await press('p')
      await wait('#sortie .flight-menu')
      assert.match(await page.textContent('#sortie .flight-menu p'), /Guns/)
      await page.click('[data-flight=resume]')
    } else {
      await wait('#fire', 10000)
      await page.keyboard.down('x')
      await page.waitForTimeout(900)
      await tell('engage')
      const start = Date.now()
      let hits = 0
      // Fire only at a green sight. Stop on friendly silhouettes.
      while ((await page.isVisible('#integrity')) && Date.now() - start < 55000) {
        if (await page.isVisible('#sight.ready, #sight.hit')) {
          await page.keyboard.down('Space')
          if (!hits++) await tell('locked')
          await page.waitForTimeout(88)
          await page.keyboard.up('Space')
        } else await page.waitForTimeout(20)
        if (await page.isVisible('#sortie .flight-menu')) break
      }
      await page.keyboard.up('x')
      await tell('clear')
      assert.ok(hits)
      assert.ok(!(await page.isVisible('#integrity')))
    }
    assert.ok(await page.isVisible('body.flying #sortie'))
    await press('r')
    await cue('Return assist', 3300)
    await page.waitForTimeout(1200)
    await tell('return')
    await cue(/Brake|Speed matched/, 75000)
    await page.keyboard.down('s')
    await tell('approach')
    await cue('Hook secured', 22000)
    await page.keyboard.up('s')
    await tell('hook')
    await cue('Hoisting', 6000)
    await page.waitForTimeout(1600)
    await tell('hoist')
    await wait('body:not(.flying) #location', 16000)
    await tell('aboard')
    assert.equal(await page.textContent('#location span'), 'Scout bay')
    await press('h')
    await wait('#quadrant')
    assert.ok(!(await page.isVisible('#raid')))
    await tell('helm')
  } catch (error) {
    await page.screenshot({ path: out + 'problem.jpg' })
    console.log(errors)
    throw error
  } finally {
    await page.close()
  }
}
try {
  for (const offline of [false, true]) {
    if (process.argv.includes(offline ? '--served' : '--offline')) continue
    if (!process.argv.includes('--raid')) await exercise(offline, true)
    if (!process.argv.includes('--free')) await exercise(offline)
  }
} finally {
  await browser.close()
  await server.close()
}
