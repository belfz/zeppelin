// Measure ordinary, offline Lark releases above the same four fixes on
// both public builds. Leave controls, clock, HUD and camera to the game.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { passageBrowser } from './passage-browser.mjs'

const source = 'docs/passage/scenery/alps/launches'
const keys = process.argv.slice(2)
const viewport = { width: 1440, height: 900 }
const deviceScaleFactor = 2
const { browser, name } = await passageBrowser()

function record(mode) {
  const scale = document.querySelector('#render-scale')
  scale.value = mode
  scale.dispatchEvent(new Event('change'))
  const view = document.querySelector('#view')
  const launch = [],
    chase = []
  let previous, lastCallback
  function frame(t) {
    // The animation timestamp follows display opportunities. Sample the
    // wall clock as well, so late main-thread callbacks remain visible.
    const now = performance.now()
    if (!document.body.classList.contains('flying')) {
      if (launch.length) throw Error('Flight interrupted')
    } else {
      const instrument = document.querySelector('#sortie [data-instrument=horizon]')
      const flying = launch.length > 0 && instrument && !instrument.hidden
      if (!flying && chase.length) throw Error('Unexpected end of free flight')
      if (previous != null) {
        const sample = [
          +(t - previous).toFixed(2),
          view.width,
          view.height,
          +(now - lastCallback).toFixed(2),
        ]
        if (flying) chase.push(sample)
        else launch.push(sample)
      }
      if (chase.length === 600) {
        window.flightTimes = { launch, chase }
        return
      }
    }
    previous = t
    lastCallback = now
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

function summary(data) {
  const ordered = (index) => data.map((row) => row[index]).sort((a, b) => a - b)
  const sorted = ordered(0),
    callbacks = ordered(3)
  const quantiles = (times) =>
    [0.5, 0.95, 0.99, 1].map((q) => times[Math.ceil(q * times.length) - 1])
  return {
    frames: data.length,
    intervals: quantiles(sorted),
    callbacks: quantiles(callbacks),
    delayedCallbacks: callbacks.filter((ms) => ms > 50.01).length,
    over50: sorted.filter((ms) => ms > 50.01).length,
    buffers: [...new Set(data.map(([, w, h]) => w + 'x' + h))],
  }
}

async function fly(game, save, mode) {
  const page = await browser.newPage({ offline: true, viewport, deviceScaleFactor })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push(req.url())
  })
  try {
    // Older versions cannot open files marked with a newer terrain revision.
    // Use the common survey tag for both. The launch fixes clear every survey.
    const data = JSON.parse(readFileSync(source + '/' + save))
    data.survey = 'bergtor'
    await page.goto(pathToFileURL(game + '/Aurelia.html').href)
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
    await page.click('[data-title=load]')
    await page.setInputFiles('#trip-import', {
      name: save,
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    })
    await page.waitForSelector('#ladder:has-text("Launch the Lark")')
    await page.evaluate(record, mode)
    await page.waitForFunction(
      (mode) => document.querySelector('#view').width === (mode === 'native' ? 2880 : 2160),
      mode,
    )
    await page.keyboard.press('e')
    await page.waitForFunction(() => window.flightTimes !== undefined, null, { timeout: 45000 })
    const { launch, chase } = await page.evaluate(() => window.flightTimes)
    assert.ok(launch.length && chase.length === 600)
    assert.deepEqual(errors, [])
    const result = { launch: summary(launch), chase: summary(chase) }
    if (mode === 'native')
      for (const stage of Object.values(result)) assert.deepEqual(stage.buffers, ['2880x1800'])
    console.log(save, mode, JSON.stringify(result))
    return result
  } finally {
    await page.close()
  }
}

try {
  const saves = readdirSync(source)
    .filter((s) => s.endsWith('.json'))
    .sort()
  assert.equal(saves.length, 4)
  for (const key of keys.length ? keys : ['survey', 'banks']) {
    const game = 'artifacts/lounge/scenery/' + key
    const out = game + '/standalone'
    mkdirSync(out, { recursive: true })
    const commit = readFileSync(game + '/commit.txt', 'utf8').trim()
    for (const mode of (process.env.MODES || 'native auto').split(' ')) {
      const result = {
        commit,
        viewport,
        deviceScaleFactor,
        mode,
        version: browser.version(),
        flights: {},
      }
      for (const save of saves) {
        result.flights[save] = await fly(game, save, mode)
        writeFileSync(
          out + '/' + name + '-' + mode + '.json',
          JSON.stringify(result, null, 2) + '\n',
        )
      }
    }
  }
} finally {
  await browser.close()
}
