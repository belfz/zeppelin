// Additional production checks for #366. Run from the repository root.
// node scripts/night-transitions.mjs --dir=../bridge/dist --label=baseline
// node scripts/night-transitions.mjs --dir=dist --label=rollout
// Optional --areas=stairs,ladder,approach --format=hosted|standalone
// --fixtures only writes the playable saves. --output=path/file.json
// selects the report and save directory. Default report is <label>-extra.json.
import assert from 'node:assert/strict'
import { readFileSync as read, writeFileSync as write } from 'node:fs'
import { join } from 'node:path'
import { consignment, record, restore } from './drop-fixture.mjs'
import { frameStats, profileBuild, profileOptions, round, sha } from './night-route-profile.mjs'
import { skyAt } from '../src/astronomy.js'

const options = profileOptions(['stairs', 'ladder', 'approach'], { flag: 'fixtures', suffix: '-extra' })
const { label, areas, output } = options
const utc = '1936-06-03T22:30:00Z'
const report = { label, utc, areas, fixtures: {} }
const cases = []
for (const area of areas) {
  const approach = area === 'approach'
  const r = approach
    ? restore(read('docs/passage/bookmarks/03-final.json', 'utf8'))
    : consignment({ key: 'optics', docked: true, utcMs: Date.parse(utc), compression: 1 })
  r.clock.setCalendar(Date.parse(utc))
  r.setCompression(1)
  r.helm = approach
  const p = JSON.parse(record(r))
  if (!approach) {
    p.cabin.mode = 'interior'
    p.cabin.walk =
      area === 'stairs'
        ? { x: 93, y: -11.4, yaw: 0, pitch: 0.25, level: 'stage', onBridge: false }
        : JSON.parse(read('docs/raid/master/by-the-fuses.json', 'utf8')).cabin.walk
  }
  p.cabin.lights.off = ['bridge']
  p.cabin.lights.levels.instruments = 0.24
  const raw = JSON.stringify(p)
  const restored = restore(raw)
  const { sun, moon } = skyAt(restored.clock)
  assert.ok(sun.elevation < -16 && moon.elevation > 14)
  report.fixtures[area] = {
    sha: sha(raw),
    sun: sun.elevation,
    moon: moon.elevation,
    heading: r.ship.heading,
    phase: r.phase,
    port: r.port,
    walk: p.cabin.walk,
    along: approach ? r.approach.along : null,
  }
  console.log(area, report.fixtures[area])
  cases.push({ area, save: raw, run: (page) => run(page, area) })
  write(join(output, area + '.night.json'), raw)
}
if (!options.fixtures) {
  await profileBuild(options, report, cases, 'sha')
}

function instrument() {
  // Collect the shared uniforms before the measurement, then only read them.
  // No GL fences or pixel reads in the timed interval. The local watch light
  // is absent on #356. Never substitute global exposure for per-room gain.
  window.beginTransfer = (ms) =>
    new Promise((ready) => {
      const { watchRenderer: r, watchScene: scene } = window
      const { info, properties } = r
      let local, bridge
      scene.traverse((o) => {
        if (!o.material || !properties.has(o.material)) return
        const u = properties.get(o.material).uniforms
        local ??= u?.watchLight?.value
        bridge ??= u?.bridgeGain
      })
      requestAnimationFrame((first) => {
        const reset = info.autoReset
        info.autoReset = false
        info.reset()
        const intervals = [],
          calls = [],
          exposure = [],
          watchLight = [],
          bridgeGain = []
        let last = first
        const from = window.watchCamera.position.toArray()
        window.transfer = new Promise((done) =>
          requestAnimationFrame(function tick(now) {
            intervals.push(now - last)
            last = now
            calls.push(info.render.calls)
            info.reset()
            exposure.push(r.toneMappingExposure)
            if (local) watchLight.push(local.z)
            if (bridge) bridgeGain.push(bridge.value)
            if (now - first < ms) return requestAnimationFrame(tick)
            info.autoReset = reset
            done({
              intervals,
              calls,
              exposure,
              watchLight,
              bridgeGain,
              from,
              to: window.watchCamera.position.toArray(),
            })
          }),
        )
        ready()
      })
    })
}
function range(v) {
  if (!v.length) return null
  assert.ok(v.every((n) => n > 0 && Number.isFinite(n)))
  const delta = v.slice(1).map((n, i) => Math.abs(Math.log2(n / v[i])))
  return {
    start: round(v[0]),
    end: round(v.at(-1)),
    low: round(Math.min(...v)),
    high: round(Math.max(...v)),
    maxStepEV: +Math.max(0, ...delta).toFixed(4),
  }
}

async function run(page, area) {
  const samples = []
  await page.evaluate(instrument)
  const press = (key) => page.keyboard.press(key)
  const hint = (text) => page.locator('#ladder').filter({ hasText: text }).waitFor()
  const at = async (name) => assert.equal(await page.textContent('#location span'), name)
  async function sample(name, ms, key, hold = false) {
    await page.evaluate((ms) => window.beginTransfer(ms), ms)
    if (key) await (hold ? page.keyboard.down(key) : press(key))
    let point
    try {
      point = await page.evaluate(() => window.transfer)
    } finally {
      if (hold) await page.keyboard.up(key)
    }
    const row = {
      name,
      ...frameStats(point),
      global: range(point.exposure),
      local: range(point.watchLight),
      bridge: range(point.bridgeGain),
    }
    console.log(area, JSON.stringify(row))
    samples.push({ ...row, ...point })
  }

  if (area === 'stairs') {
    await at('Boarding platform')
    await sample('Boarding stairs up', 4800, 'w', true)
    await at('B Deck landing')
    await sample('Boarding stairs down', 4800, 's', true)
    await at('Boarding platform')
    await sample('Cutaway from apron', 1200, '2')
    await page.waitForSelector('[data-mode=cutaway][aria-pressed=true]')
    await sample('Cutaway to apron', 1200, '3')
    await page.waitForSelector('[data-mode=interior][aria-pressed=true]')
    await at('Boarding platform')
  } else if (area === 'ladder') {
    await hint('Turn off · Master lights')
    await sample('Master off at fuses', 4400, 'e')
    await hint('Turn on · Master lights')
    await sample('Master on at fuses', 1500, 'e')
    await hint('Turn off · Master lights')
    if (await page.evaluate(() => !!document.pointerLockElement)) await press('Tab')
    await page.click('#location')
    await page.locator('#list button').getByText('Forward service', { exact: true }).click()
    await hint('Descend to pilots')
    await sample('Ladder down', 3950, 'e')
    await sample('Walk to wheel', 1950, 'w', true)
    await hint('Take helm')
    await sample('Take helm', 1300, 'e')
    await page.waitForSelector('body.at-wheel #quadrant')
    await press('e')
    await hint('Take helm')
    await sample('Wheel to ladder', 2060, 's', true)
    await hint('Climb to forward service')
    await sample('Ladder up', 3950, 'e')
    await at('Forward service')
  } else {
    await sample('Valdora night final', 3600)
    await sample('Helm to exterior', 1400, '1')
    await page.waitForSelector('body.at-wheel [data-mode=exterior][aria-pressed=true]', {
      state: 'attached',
    })
    await sample('Exterior to helm', 1600, '3')
    await page.waitForSelector('body.at-wheel [data-mode=interior][aria-pressed=true]', {
      state: 'attached',
    })
    await page.waitForSelector('#quadrant')
  }
  return samples
}
