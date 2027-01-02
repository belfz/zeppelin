// Run after npm run build. Capture the page, including any overlay that leaks
// into the picture, with the same inputs in the served and portable game.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { crane } from './crane-fixture.mjs'
import { record } from './drop-fixture.mjs'
import { checkHeldOrder, openGame, passageBrowser, recordCamera } from './passage-browser.mjs'
import { openYard, waitForStroke } from './receiving-fixture.mjs'
import { secured } from './receiving-run.mjs'

const { browser, name } = await passageBrowser()
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })

async function review(offline) {
  const target = offline ? 'portable' : 'served'
  const out = `artifacts/lounge/hud348/${name}/${target}`
  mkdirSync(out, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, offline })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(-800))
  })
  if (offline)
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url())
    })
  await page.addInitScript(recordCamera)
  const key = (k) => page.keyboard.press(k)
  const wait = (selector) => page.waitForSelector(selector, { timeout: 45000 })
  const attached = (selector) => page.waitForSelector(selector, { state: 'attached', timeout: 60000 })
  const action = (id) => page.click(`#logbook [data-action=${id}]`)
  const locked = (yes) => page.waitForFunction((yes) => !!document.pointerLockElement === yes, yes)
  const shot = (label) => page.screenshot({ path: `${out}/${label}.png` })

  async function load(save) {
    const replace = !(await page.isVisible('#opening'))
    if (replace) {
      await key('p')
      await action('files')
    } else await page.click('[data-title=load]')
    await page.setInputFiles('#trip-import', typeof save === 'string' ? 'docs/' + save + '.json' : save)
    if (replace) await action('open-record')
    await wait('#route-card')
  }
  async function clean() {
    // Check descendants too. An SVG needle can override inherited visibility.
    const visible = await page.evaluate(async () => {
      await new Promise(requestAnimationFrame)
      return [...document.querySelectorAll('body *')]
        .filter((el) => el.getClientRects().length && getComputedStyle(el).visibility === 'visible')
        .map((el) => el.id || el.tagName)
    })
    assert.deepEqual(visible, ['view'])
    assert.equal(await page.locator('#view').evaluate((el) => getComputedStyle(el).cursor), 'none')
    assert.deepEqual(errors, [])
  }
  async function pair(label, control) {
    await wait(control)
    await shot(label + '-hud')
    const before = await page.evaluate(() => pose)
    await page.keyboard.down('F2')
    await page.keyboard.down('F2') // OS repeat
    await page.keyboard.up('F2')
    await page.mouse.move(1350, 40)
    await clean()
    await shot(label)
    if (label !== 'lark') assert.deepEqual(await page.evaluate(() => pose), before, label)
    await key('F2')
    await wait(control)
    console.log(target, label)
  }

  await openGame(page, offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0])
  await wait('#opening')
  await key('F2')
  await page.click('[data-title=help]')
  await wait('#guide dd:has-text("F2")')
  await page.click('#close')
  await load('express/saves/express/schedule')
  await wait('#schedule')
  await key('f')
  await page.waitForFunction(() => !!document.fullscreenElement)
  await pair('helm', '#quadrant')
  await key('F2')
  await key('5')
  await attached('#save-toast span')
  await clean()
  await checkHeldOrder(page, 's', () => key('1'))
  await clean()
  await key('F2')
  await wait('[data-order=camera] span:has-text("Bridge")')
  assert.ok(await page.evaluate(() => !!document.fullscreenElement))
  await pair('orbit', '#schedule')
  await key('F2')
  const distance = () => page.evaluate(() => Math.hypot(...pose.pos))
  const far = await distance()
  await page.mouse.wheel(0, -180)
  await page.waitForFunction((d) => Math.hypot(...pose.pos) < d - 2, far)
  await key('f')
  await page.waitForFunction(() => !document.fullscreenElement)
  await key('e')
  await locked(true)
  await key('2')
  await locked(false)
  await clean()
  await key('F2')
  await pair('cutaway', '#pins .pin:visible')
  assert.ok(await page.isHidden('#quadrant'))
  await key('F2')
  await key('m')
  await wait('#logbook .strip')
  await key('F2')
  await key('t')
  await wait('#chronometer')
  await page.click('#chronometer [data-action=cancel]')
  await key('m')
  await clean()

  // Replace a running passage via Pause while the HUD is still hidden.
  // The pirate alert must interrupt the shot, then leave the map hidden.
  await load('raid/starboard')
  await key('F2')
  await wait('.pirate-alarm')
  await key('F2')
  await action('close')
  await clean()
  await key('e')
  await page.keyboard.down('d')
  try {
    await attached('#ladder:not([hidden]):has-text("Raise rifle")')
  } finally {
    await page.keyboard.up('d')
  }
  await key('e')
  await attached('#rifle:not([hidden]) #bead:not([hidden])')
  await clean()
  await key('F2')
  await wait('#raid-plot')
  await wait('#bead')
  await key('F2')
  await load('parachute/sight/valley')
  await wait('#drop-sight')
  await key('F2')
  await clean()
  assert.ok(await page.locator('#drop-sight').evaluate((el) => el.hidden))
  await key('F2')
  await wait('#drop-sight')
  await load('passage/bookmarks/01-departure')
  await key('e')
  await locked(true)
  await key('Tab')
  await locked(false)
  await page.click('#location')
  await page.getByRole('button', { name: 'Freight hatch', exact: true }).click()
  await key('e')
  await pair('crane', '#loading-desk .crane-controls')
  await key('F2')
  await key('p')
  await wait('.crane-pause')
  await page.click('[data-load=resume]')
  await clean()
  await key('Escape')
  await clean()

  // The receiving camera cuts below the hull mid-stroke. The case must
  // still land, release and leave the manifest with the controls hidden.
  await load({
    name: 'post.json',
    mimeType: 'application/json',
    buffer: Buffer.from(record(secured('post'))),
  })
  await openYard(page)
  const hook = crane(page)
  await hook.raise()
  await hook.travel('S04')
  await wait('[data-pad=S04].ok')
  await key('F2')
  await clean()
  await key('e')
  await waitForStroke(page, 'Releasing the sling')
  await clean()
  await shot('yard')
  await waitForStroke(page, 'Case received')
  await clean()
  await key('m')
  await wait('#logbook .service-manifest:has-text("460 kg aboard")')
  await key('m')
  await clean()
  await key('F2')
  await wait('.cargo-title span:has-text("1 to unload")')
  await key('Escape')
  console.log(target, 'receiving platform')

  await load('passage/scenery/settlements/lookouts/04-lark')
  await pair('foot', '#ladder:has-text("Launch the Lark")')
  await page.click('#location')
  await key('F2')
  await clean()
  assert.equal(await page.getAttribute('#location', 'aria-expanded'), 'false')
  // Step out of reach, then approach the plane again with the HUD hidden.
  for (const [direction, away] of [['s', true], ['w', false]]) {
    await page.keyboard.down(direction)
    try {
      await page.waitForFunction((away) => document.querySelector('#ladder').hidden === away, away)
    } finally {
      await page.keyboard.up(direction)
    }
    await clean()
  }
  await page.mouse.click(720, 450)
  await locked(true)
  await key('b')
  await page.waitForFunction(() => pose.zoom === 7)
  await clean()
  await key('F2')
  await locked(true)
  await wait('#binoculars')
  await key('b')
  await page.waitForFunction(() => pose.zoom === 1)
  await key('F2')
  await key('e')
  await locked(false)
  // The body enters flight before the first launch frame hides the dials.
  await attached('#sortie:not([hidden]) .flight-controls:not([hidden])')
  await clean()
  await page.mouse.move(600, 440)
  await page.mouse.down()
  await page.mouse.move(825, 465, { steps: 6 })
  await page.mouse.up()
  await page.mouse.wheel(0, -180)
  await page.waitForFunction(() => Math.abs(pose.yaw) < 0.8)
  await clean()
  await key('F2')
  await pair('lark', '.flight-camera:has-text("Chase")')
  await key('F2')
  await key('m')
  await wait('#scout-map[open] canvas')
  await key('m')
  await clean()
  await key('p')
  await wait('.flight-menu button[data-flight=resume]')
  assert.ok(await page.isHidden('#sortie [data-instrument=horizon]'))
  await page.click('[data-flight=resume]')
  await clean()
  await key('p')
  await page.click('[data-flight=leave]')
  await page.click('[data-flight=discard]')
  await wait('#opening')
  await page.click('[data-title=new]')
  await action('start')
  await wait('#quadrant')
  await key('F2')
  await key('Escape')
  await action('viewer')
  await page.click('[data-title=sandbox]')
  await wait('#clock-toggle')
  await page.click('#clock-toggle')
  await key('F2')
  await clean()
  await key('2')
  await clean()
  await key('F2')
  await wait('#pins .pin:visible')
  assert.deepEqual(errors, [])
  await page.close()
}

try {
  await review(false)
  await review(true)
} finally {
  await server.close()
  await browser.close()
}
