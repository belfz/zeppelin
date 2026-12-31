// Both shipping builds, in real time. Import an ordinary flight at cruise,
// then use only the Help button and the player's controls. Observe the audio
// output as well as Web Audio starts so a silent or truncated file fails.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { preview } from 'vite'
import { openGame, passageBrowser } from './passage-browser.mjs'
import { outbound } from './breakage-fixture.mjs'
import { record } from './drop-fixture.mjs'

const { browser, name } = await passageBrowser()
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port: 0, open: false } })
const root = 'artifacts/lounge/defence/' + name + '/'
mkdirSync(root, { recursive: true })
const voyage = Buffer.from(record(outbound({ skySeed: 7, key: 'optics' })))
function listen() {
  const connect = AudioNode.prototype.connect
  const start = AudioBufferSourceNode.prototype.start
  window.clips = []
  window.audio = []
  AudioBufferSourceNode.prototype.start = function (...args) {
    if (args.length === 3)
      clips.push({ offset: args[1], end: args[1] + args[2], duration: this.buffer.duration })
    return start.apply(this, args)
  }
  AudioNode.prototype.connect = function (node, ...args) {
    if (node instanceof AudioDestinationNode) {
      const meter = this.context.createScriptProcessor(4096, 2, 2)
      window.rate = this.context.sampleRate
      meter.onaudioprocess = (e) => {
        const a = e.inputBuffer.getChannelData(0),
          b = e.inputBuffer.getChannelData(1)
        const block = new Int16Array(a.length * 2)
        for (let i = 0; i < a.length; i++) {
          block[i * 2] = Math.min(32767, Math.max(-32768, a[i] * 32767))
          block[i * 2 + 1] = Math.min(32767, Math.max(-32768, b[i] * 32767))
        }
        audio.push(btoa(String.fromCharCode(...new Uint8Array(block.buffer))))
      }
      connect.call(this, meter)
      connect.call(meter, node)
    }
    return connect.call(this, node, ...args)
  }
}
// Optional real-time acceptance run. This operates the shipping game,
// with no access to the simulation, enemy positions or internal clock.
async function patrol(page, prefix) {
  const press = (k) => page.keyboard.press(k)
  const snap = (label) => page.screenshot({ path: prefix + '-' + label + '.jpg', quality: 94 })
  const t = Date.now()
  await page.waitForSelector('.pirate-alarm')
  console.log('Natural attack after', Date.now() - t, 'ms at the helm')
  await press('Enter')
  await page.waitForSelector('#integrity')
  const start = Date.now()
  await page.waitForTimeout(1370)
  await snap('map')
  await press('e')
  // Follow the centre under the visible health bar. Feed bounded mouse
  // movements into pointer lock, including the low pass on the next lap.
  await page.evaluate(() => {
    const bar = document.querySelector('#contact')
    const bead = document.querySelector('#bead')
    const canvas = document.querySelector('#view')
    const step = (v) => Math.max(-32, Math.min(32, Math.round(v)))
    function track() {
      if (!bar.hidden && bead.getClientRects().length) {
        const x = ((parseFloat(bar.style.left) - 50) * innerWidth) / 100
        const y = ((parseFloat(bar.style.top) - 50) * innerHeight) / 100
        canvas.dispatchEvent(
          new MouseEvent('mousemove', { movementX: step(0.62 * x), movementY: step(0.62 * y) }),
        )
      }
      requestAnimationFrame(track)
    }
    track()
  })
  for (const [i, side] of ['Starboard', 'Port', 'Starboard', 'Port'].entries()) {
    if (i) {
      await press('e')
      // The rifle follows the passing aircraft. Turn square to the window
      // again using the captain's arrow, or backing up hits the elevator.
      await page.waitForFunction((sign) => {
        const { a, b } = document.querySelector('.captain-dot').transform.baseVal.getItem(1).matrix
        const turn = Math.atan2(-sign * b, sign * a)
        if (Math.abs(turn) < 0.02) return true
        const movementX = Math.max(-32, Math.min(32, Math.round(250 * turn)))
        document.querySelector('#view').dispatchEvent(new MouseEvent('mousemove', { movementX }))
      }, side === 'Port' ? 1 : -1, { timeout: 2200 })
    }
    const key = i ? 's' : 'd'
    await page.keyboard.down(key)
    try {
      await page
        .locator('#ladder')
        .filter({ hasText: 'Raise rifle · ' + side })
        .waitFor({ timeout: 2200 })
    } finally {
      await page.keyboard.up(key)
    }
    await press('e')
    await page.waitForSelector('#bead')
    await page.waitForFunction(() => !document.querySelector('#contact').hidden)
    await page.waitForTimeout(310)
    for (let j = 0; j < 2; j++) {
      await page.waitForFunction(() => document.querySelector('#bead.on-target'), null, { timeout: 2100 })
      const hp = Number(await page.getAttribute('#contact', 'aria-valuenow'))
      assert.equal(hp, 100 - 25 * (2 * Math.floor(i / 2) + j))
      console.log(side, 'shot at', (Date.now() - start) / 1000, 's, target', hp + '%')
      await page.mouse.click(720, 450)
      await page.waitForSelector('#strike', { timeout: 660 })
    }
    if (i < 3) {
      await page.waitForTimeout(1300)
      await snap('exit-' + i)
    }
  }
  await page.waitForSelector('#integrity', { state: 'hidden', timeout: 1500 })
  const result = await page.innerText('#lookout strong')
  assert.match(result, /All clear/)
  console.log(result)
  await page.waitForSelector('#defence', { state: 'hidden' })
  await press('h')
  await page.waitForSelector('#quadrant')
}

async function run(offline, full = false) {
  const prefix = root + (full ? 'patrol' : offline ? 'file' : 'served')
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: offline && !full ? 'reduce' : 'no-preference',
  })
  page.setDefaultTimeout(34000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (
      m.type() === 'error' ||
      /GL_INVALID|GLTFLoader|feedback loop|Could not load the rifle/i.test(m.text())
    )
      errors.push(m.text().slice(-340))
  })
  page.on('request', (req) => {
    if (req.url().endsWith('/audio/lookout.mp3')) errors.push('Campaign loaded directional voices')
    if (offline && /^https?:/.test(req.url())) errors.push(req.url())
  })
  if (offline) {
    await page.context().setOffline(true)
    // Data URLs in the portable file bypass the network request listener.
    await page.addInitScript(
      (voice) => {
        const fetch = window.fetch
        window.fetch = (...args) => {
          if (args[0] === voice) console.error('Campaign loaded directional voices')
          return fetch(...args)
        }
      },
      'data:audio/mpeg;base64,' + readFileSync('public/audio/lookout.mp3').toString('base64'),
    )
  }
  if (!full) await page.addInitScript(listen)
  const key = (k) => page.keyboard.press(k)
  const wait = (s) => page.waitForSelector(s)
  try {
    await openGame(page, offline ? pathToFileURL('dist/Aurelia.html').href : server.resolvedUrls.local[0])
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
    await page.click('[data-title=load]')
    await page.setInputFiles(
      '#trip-import',
      full
        ? 'docs/raid/starboard.json'
        : {
            name: 'optics.json',
            mimeType: 'application/json',
            buffer: voyage,
          },
    )
    await wait('#quadrant')
    if (full) {
      await patrol(page, prefix)
      return assert.deepEqual(errors, [])
    }
    await page.click('#help')
    await page.selectOption('#patrol-size', offline ? '1' : '2')
    await page.evaluate(() => {
      window.audio = []
      window.clips = []
    })
    await page.click('#test-pirates')
    await wait('.pirate-alarm')
    const frozen = await page.innerText('#route-card time')
    await page.waitForTimeout(1200)
    assert.equal(await page.innerText('#route-card time'), frozen)
    await page.click('.pirate-alarm button')
    await wait('#integrity')
    await key('e')
    // Walk diagonally round the port elevator stand to the open window.
    await page.keyboard.down('s')
    await page.keyboard.down('a')
    await page.locator('#ladder').filter({ hasText: 'Raise rifle · Port' }).waitFor()
    await page.keyboard.up('a')
    await page.keyboard.up('s')
    await key('e')
    await wait('#bead')
    // Both scripted Help patrols cross the sights around 135 m. Use
    // their respective bearings, in small relative mouse movements.
    await page.evaluate(
      ([x, y]) => {
        const canvas = document.querySelector('#view')
        while (x || y) {
          const movementX = Math.max(-35, x)
          const movementY = Math.min(2, y)
          canvas.dispatchEvent(new MouseEvent('mousemove', { movementX, movementY }))
          x -= movementX
          y -= movementY
        }
      },
      offline ? [-664, 7] : [-677, 30],
    )
    await page.mouse.down({ button: 'right' })
    await wait('#rifle.aimed #bead')
    await page.waitForFunction(() => !document.querySelector('#contact').hidden)
    await page.screenshot({ path: prefix + '-inbound.jpg', quality: 94 })
    // Sample on each animation frame. A selector wait backs off to 500 ms
    // and can catch the final frame of a moving target, or miss it entirely.
    await page.waitForFunction(
      () => {
        const bar = document.querySelector('#contact')
        return (
          document.querySelector('#bead.on-target') &&
          !bar.hidden &&
          Math.abs(parseFloat(bar.style.left) - 50) < 0.85
        )
      },
      null,
      { polling: 'raf', timeout: 6500 },
    )
    await page.mouse.down()
    await page.waitForSelector('#contact[aria-valuenow="75"]', { timeout: 1800 })
    await page.mouse.up()
    await page.screenshot({ path: prefix + '-hit.jpg', quality: 94 })
    await page.mouse.up({ button: 'right' })
    // Releasing at the same distance must immediately restore the
    // shorter range, even while the zoom is still easing out.
    await page.waitForSelector('#contact', { state: 'hidden', timeout: 600 })
    await page.waitForFunction(() => window.clips.some((c) => c.offset === 1.81))
    await page.waitForTimeout(1700)
    const { rate, blocks, clips } = await page.evaluate(() => ({
      rate: window.rate,
      blocks: window.audio,
      clips: window.clips,
    }))
    const pcm = Buffer.concat(blocks.map((s) => Buffer.from(s, 'base64')))
    writeFileSync(prefix + '-' + rate + '.pcm', pcm)
    let peak = 0,
      l = 0,
      r = 0
    for (let i = 0; i < pcm.length; i += 4) {
      const a = pcm.readInt16LE(i),
        b = pcm.readInt16LE(i + 2)
      peak = Math.max(peak, Math.abs(a), Math.abs(b))
      l += a * a
      r += b * b
    }
    console.log(
      prefix,
      rate,
      Math.round(pcm.length / 4 / rate) + ' s',
      clips.map((c) => c.offset),
      'peak',
      peak / 32768,
    )
    assert.ok(l > 0 && r > 0 && l !== r && peak > 1000 && peak < 32767)
    assert.ok(clips.every((c) => c.end <= c.duration + 0.01))
    for (const offset of [0, 1.02, 1.03, 1.81]) assert.ok(clips.some((c) => c.offset === offset))
    assert.ok(clips.some((c) => c.offset === 0 && c.end === 0.94))
    await key('e')
    await key('h')
    await wait('#quadrant')
    assert.deepEqual(errors, [])
  } catch (e) {
    await page.screenshot({ path: prefix + '-problem.jpg' })
    console.log(
      errors,
      await page.evaluate(() => [document.querySelector('#defence')?.innerText, window.clips]),
    )
    throw e
  } finally {
    await page.close()
  }
}
try {
  if (process.argv.includes('--patrol')) await run(true, true)
  else
    for (const offline of [false, true])
      if (!process.argv.includes(offline ? '--served' : '--offline')) await run(offline)
} finally {
  await browser.close()
  await server.close()
}
