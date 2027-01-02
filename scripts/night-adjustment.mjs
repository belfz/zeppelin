// Exercise the eye response in the real renderer and input loop. Use a
// fixed animation step so a slow machine cannot change the measured times.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { watch, captureLoop, clocks } from './night-watch-fixture.mjs'
import { storageKey } from '../src/save-file.js'

const folder = 'artifacts/lounge/rollout/adjustment'
mkdirSync(folder, { recursive: true })
const report = {}
await watch(
  async (page) => {
    await page.evaluate((time) => {
      const {
        walk,
        eyes,
        renderer,
        lighting,
        passage: { trip },
        ambience,
      } = lounge
      renderer.setAnimationLoop(null)
      let now = performance.now() + 50
      const dt = 1000 / 30
      Object.defineProperty(performance, 'now', { value: () => now, configurable: true })
      const frames = (n, turn = 0) => {
        const result = []
        for (let i = 0; i < n; ++i) {
          if (turn) walk.turn(turn / n, 0)
          frameCallback((now += dt))
          result.push({
            ev: Math.log2(renderer.toneMappingExposure),
            gain: lighting.watchLight.value.z,
            step: trip.steps,
            utc: trip.clock.utcMs,
            rate: trip.rate,
            sun: lounge.sky.sun.elevation,
            paused: trip.paused,
            walk: walk.active,
          })
        }
        return result
      }
      const choose = (name, value) => {
        const input = document.getElementById(name)
        input.value = value
        input.dispatchEvent(new Event(name === 'exposure' ? 'input' : 'change'))
      }
      ambience.muted = true
      lighting.circuits.setMaster(false)
      trip.clock.setCalendar(Date.parse(time))
      walk.go('Starboard window')
      choose('adaptation', 'adaptive')
      frames(8)
      eyes.bridgeEV = 0
      window.probe = { frames, choose }
    }, clocks.moonless)
    const sample = (n, turn = 0) => page.evaluate(([n, turn]) => probe.frames(n, turn), [n, turn])
    const press = (key) => page.keyboard.press(key)
    const close = (actual, expected, tol = 0.001) =>
      assert.ok(Math.abs(actual - expected) < tol, actual + ' expected ' + expected)
    const snap = async (name) => {
      const jpeg = await page.evaluate(() => {
        probe.frames(1)
        return lounge.renderer.domElement.toDataURL('image/jpeg', 0.965).split(',')[1]
      })
      writeFileSync(folder + '/' + name + '.jpg', Buffer.from(jpeg, 'base64'))
    }

    // Change direction while the eye is still adjusting. Pause in the
    // middle, then finish the same four-second interval of playing time.
    const a = await sample(52, 2.4)
    const pressed = a.at(-1)
    await press('Escape')
    const paused = await sample(45)
    assert.ok(paused.every((s) => s.paused && s.ev === pressed.ev && s.gain === pressed.gain))
    await press('Escape')
    const b = await sample(68, -2.4)
    assert.ok(b.every((s) => !s.paused))
    const intervals = a.concat(b)
    for (const [i, s] of intervals.entries()) {
      close(s.gain, 2 ** (2 * (1 - 2 ** (-(i + 1) / 120))))
      close(s.ev, a[0].ev)
    }
    report.reversal = { pausedAt: pressed.gain, resumedAt: b[0].gain, four: b.at(-1).gain }
    console.log('Turn and pause', report.reversal)

    // A camera cut has no eye lift outside. A quick look back inside
    // resumes from a decayed value, not from scratch.
    for (const key of ['1', '2']) {
      const start = (await sample(5)).at(-1)
      await press(key)
      const away = await sample(10)
      assert.ok(away.every((s) => !s.walk && s.gain === 1))
      await press('3')
      const returned = (await sample(1))[0]
      assert.ok(returned.walk && returned.gain > 1.3 && returned.gain < start.gain)
      close(start.ev, returned.ev)
      report[key === '1' ? 'exterior' : 'cutaway'] = [start.gain, away[0].gain, returned.gain]
    }
    const jump = async (name) =>
      page.evaluate((name) => {
        document.querySelector('#location').click()
        const btn = [...document.querySelectorAll('#list button')].find(
          (b) => !b.hidden && b.textContent === name,
        )
        if (!btn) throw Error('Missing stop ' + name)
        btn.click()
        return probe.frames(1)[0].gain
      }, name)
    const dark = await jump('Cargo hold')
    await sample(100)
    const back = await jump('Starboard window')
    assert.ok(dark > 1.3 && back > dark)
    report.jumps = { dark, back }
    const trim = (v) => page.evaluate((v) => probe.choose('exposure', v), v)
    for (const mode of ['adaptive', 'reduced', 'fixed']) {
      await page.evaluate((mode) => {
        probe.choose('adaptation', mode)
        lounge.eyes.bridgeEV = 0
      }, mode)
      const r = await sample(600)
      const response = { adaptive: 1, reduced: 0.4, fixed: 0 }[mode]
      close(r[119].gain, 2 ** response)
      close(r.at(-1).gain, 2 ** (1.9375 * response))
      await trim(-0.5)
      const low = (await sample(1))[0].ev
      await trim(0.5)
      const high = (await sample(1))[0].ev
      close(high - low, 1)
      await trim(0)
      report[mode] = { four: r[119].gain, twenty: r.at(-1).gain, low, high }
      console.log(mode, report[mode])
      await snap(mode)
    }
    // 20 times the voyage rate must not get 20 times the adaptation.
    await page.evaluate(() => {
      const {
        eyes,
        passage: { trip },
      } = lounge
      probe.choose('adaptation', 'adaptive')
      eyes.bridgeEV = 0
      trip.clock.frameDelta = () => 1000 / 30
    })
    for (let i = 0; i < 3; i++) await press('Shift+Period')
    const fast = await sample(120)
    assert.ok(fast.every((s) => s.rate === 20))
    close(fast.at(-1).gain, 2)
    close(fast.at(-1).utc - fast[0].utc, (119 * 20000) / 30, 2)
    await page.evaluate(() => lounge.passage.trip.clock.setCalendar(Date.UTC(1936, 5, 1, 19, 23)))
    await sample(100)
    const dusk = await sample(660)
    assert.ok(dusk.every((s) => s.rate === 20 && !s.paused))
    const peak = (k) => Math.max(...dusk.slice(1).map((v, i) => Math.abs(v[k] - dusk[i][k])))
    report.twilight = {
      sun: [dusk[0].sun, dusk.at(-1).sun],
      rate: dusk[0].rate,
      globalChange: peak('ev'),
      gainChange: peak('gain'),
    }
    console.log('Accelerated dusk', report.twilight)
    assert.ok(dusk[0].sun > dusk.at(-1).sun + 0.4 && peak('ev') < 0.012 && peak('gain') < 0.02)
    // The global meter is now in motion too. Neither curve nor the voyage
    // clock should move while the captain reads the pause menu.
    await press('Escape')
    const held = await sample(30)
    const prior = dusk.at(-1)
    assert.ok(
      held.every((s) => s.paused && s.ev === prior.ev && s.gain === prior.gain && s.utc === prior.utc),
    )
    await press('Escape')
    assert.ok(!(await sample(1))[0].paused)
    await page.evaluate(() => {
      const {
        passage: { trip },
      } = lounge
      trip.setCompression(1)
      trip.clock.frameDelta = () => 0
    })
    await press('5')
    await page.waitForSelector('#save-toast[data-state=saved]')
    const packet = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)),
      storageKey('voyage'),
    )
    assert.equal(packet.cabin.lights.master, false)
    await page.reload()
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
    await press('1')
    await page.click('#sail')
    await page.click('[data-action=continue-voyage]')
    await page.waitForFunction(() => lounge.passage.trip && lounge.walk.active)
    const resumed = await page.evaluate(() => {
      const { walk, lighting, eyes } = lounge
      return { x: walk.x, y: walk.y, master: lighting.circuits.master, eye: eyes.bridgeEV }
    })
    assert.equal(resumed.master, false)
    close(resumed.x, packet.cabin.walk.x)
    close(resumed.y, packet.cabin.walk.y)
    // The measurement build opens with Fixed selected. Eye history is
    // transient and must not be copied from the old observation.
    assert.equal(resumed.eye, 0)
    const restored = await page.evaluate(async () => {
      lounge.lighting.update({ automatic: true })
      const field = document.getElementById('adaptation')
      field.value = 'adaptive'
      field.dispatchEvent(new Event('change'))
      for (let i = 0; i < 8; i++) await new Promise(requestAnimationFrame)
      return lounge.lighting.watchLight.value.z
    })
    assert.ok(restored > 1 && restored < 1.2)
    report.resumed = resumed
    console.log('Resumed', resumed)
  },
  { setup: captureLoop },
)
writeFileSync(folder + '/adjustment.json', JSON.stringify(report, null, 2))
