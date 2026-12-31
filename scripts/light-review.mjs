import { boardingStep } from '../src/boarding.js'
import assert from 'node:assert/strict'
import { canStand } from '../src/walk.js'
import { readFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'
import { chromium } from 'playwright'

const output = 'artifacts/lounge/light'
mkdirSync(output, { recursive: true })
const outDir = mkdtempSync(join(tmpdir(), 'aurelia-light-'))
const options = { mode: 'baseline', build: { outDir }, logLevel: 'error' }
let browser, server
try {
  await build(options)
  server = await preview({ ...options, preview: { host: '127.0.0.1', port: 0, open: false } })
  browser = await chromium.launch({ channel: existsSync(chromium.executablePath()) ? 'chromium' : 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('GL_INVALID')) errors.push(m.text().slice(-1200))
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
  await page.addStyleTag({ content: 'body > :not(canvas) {display:none!important}' })
  const settle = () =>
    page.evaluate(async () => {
      // Let both staggered reflection captures complete before sampling.
      await new Promise((resolve) => setTimeout(resolve, 290))
      await new Promise(requestAnimationFrame)
    })
  async function shot(name) {
    await settle()
    await page.screenshot({ path: join(output, name + '.jpg'), quality: 92 })
    return page.evaluate(async () => {
      await new Promise(requestAnimationFrame)
      const ctx = document.createElement('canvas').getContext('2d')
      ctx.drawImage(document.querySelector('canvas'), 0, 0, 96, 60)
      return Array.from(ctx.getImageData(0, 0, 96, 60).data)
    })
  }
  const difference = (a, b) => a.reduce((s, c, i) => s + Math.abs(c - b[i]), 0) / (a.length * 0.75)
  const report = {}
  for (const [view, stop] of Object.entries({
    port: 'Seating bay',
    starboard: 'Dining room',
    helm: 'Pilots’ cabin',
    hold: 'Cargo hold',
    outside: null,
  })) {
    if (!stop) await page.keyboard.press('1')
    const frames = []
    for (const [label, heading, hour] of [
      ['port', 145, 5],
      ['starboard', 325, 5],
      ['noon', 325, 11],
    ]) {
      await page.evaluate(
        ({ heading, hour, stop }) => {
          const { walk, voyage, lighting } = window.lounge
          if (stop) walk.go(stop)
          // Keep the original wide comparison poses as the player arrivals now face switches.
          if (stop === 'Dining room') Object.assign(walk, { x: 66.8, y: 7.3, yaw: 1.93, pitch: -0.08 })
          if (stop === 'Cargo hold') Object.assign(walk, { x: 108.8, y: -6.8, yaw: 1.96, pitch: 0.08 })
          voyage.setTime(Date.UTC(1936, 5, 1, hour))
          voyage.setObserver({ ...voyage.observer, heading })
          lighting.update({ automatic: true })
        },
        { heading, hour, stop },
      )
      frames.push(await shot(view + '-' + label))
    }
    report[view] = { turn: difference(frames[0], frames[1]), time: difference(frames[1], frames[2]) }
    console.log(view, report[view], errors.slice(0, 2))
    assert.deepEqual(errors, [])
  }
  await page.keyboard.press('3')
  await page.evaluate(() => {
    const { walk, voyage } = window.lounge
    walk.go('Seating bay')
    voyage.setObserver({ ...voyage.observer, heading: 161 })
    voyage.setTime(Date.UTC(1936, 5, 1, 5))
  })
  const before = await shot('clear')
  // An invisible test caster isolates the shadow from the crate's own pixels.
  await page.evaluate(() => {
    const { T, ship, lighting } = window.lounge
    const crate = new T.Mesh(new T.BoxGeometry(1.5, 2, 1.3), new T.MeshStandardMaterial())
    crate.name = 'test-crate'
    crate.position.set(-49, -15, 11)
    crate.visible = false
    ship.add(crate)
    lighting.geometryChanged()
  })
  const blocked = await shot('shadow')
  await page.evaluate(() => {
    const { ship, lighting } = window.lounge
    ship.remove(ship.getObjectByName('test-crate'))
    lighting.geometryChanged()
  })
  const after = await shot('restored')
  report.crate = { blocked: difference(before, blocked), restored: difference(before, after) }
  console.log(report.crate)
  report.performance = await page.evaluate(async () => {
    const l = window.lounge
    const { voyage, renderer, lighting } = l
    const gl = renderer.getContext()
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    const result = { gpu: gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) }
    const pixel = new Uint8Array(4)
    for (const key of ['steady', 'turning']) {
      const start = { ...lighting.stats }
      const cpu = [],
        sync = [],
        intervals = []
      let t
      l.beginRender = () => {
        t = performance.now()
      }
      l.endRender = () => {
        cpu.push(performance.now() - t)
        // Force completion. This includes the readback and driver overhead.
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
        sync.push(performance.now() - t)
      }
      let last = await new Promise(requestAnimationFrame)
      for (let i = 0; i < 90; i++) {
        if (key === 'turning') voyage.setObserver({ ...voyage.observer, heading: 163 + i * 2 })
        const time = await new Promise(requestAnimationFrame)
        intervals.push(time - last)
        last = time
      }
      delete l.beginRender
      delete l.endRender
      const summary = (arr) => {
        arr.sort((a, b) => a - b)
        return ['median', 'p95'].reduce(
          (o, k, i) => ({ ...o, [k]: +arr[Math.floor(arr.length * [0.5, 0.95][i])].toFixed(2) }),
          {},
        )
      }
      result[key] = {
        cpu: summary(cpu),
        sync: summary(sync),
        interval: summary(intervals),
        updates: Object.fromEntries(Object.entries(lighting.stats).map(([k, v]) => [k, v - start[k]])),
      }
    }
    return result
  })
  console.log(report.performance)
  report.circuits = {}
  for (const [name, hour] of [
    ['noon', 12],
    ['night', 0],
  ]) {
    await page.evaluate((hour) => {
      const { voyage, walk, lighting } = window.lounge
      voyage.setTime(Date.UTC(1936, 5, 1, hour))
      walk.go('Seating bay')
      walk.pitch = -0.19
      lighting.circuits.setLevel('lounge', 1)
    }, hour)
    const all = await shot(name + '-all')
    const saved = await page.evaluate(() => {
      const { circuits } = window.lounge.lighting
      const state = circuits.toJSON()
      circuits.toggle('lounge')
      return state
    })
    const off = await shot(name + '-off')
    await page.evaluate((saved) => window.lounge.lighting.circuits.restore(saved), saved)
    const restored = await shot(name + '-restore')
    await page.evaluate(() => {
      const { walk, lighting } = window.lounge
      walk.go('Cabins')
      Object.assign(walk, { x: 71.66, y: 1.04, yaw: Math.PI, pitch: -0.08 })
      lighting.circuits.setLevel('cabin-01', 1)
    })
    const adjacent = await shot(name + '-cabins')
    await page.evaluate(() => window.lounge.lighting.circuits.setLevel('cabin-01', 0))
    const single = await shot(name + '-cabin-off')
    const half = (frame, left) => frame.filter((_, i) => i % (96 * 4) < 48 * 4 === left)
    const result = (report.circuits[name] = {
      lounge: difference(all, off),
      restored: difference(all, restored),
      left: difference(half(adjacent, true), half(single, true)),
      right: difference(half(adjacent, false), half(single, false)),
    })
    console.log(name, result)
    assert.ok(result.lounge > 2 && result.restored < 0.1)
    assert.ok(Math.max(result.left, result.right) > 1 && Math.min(result.left, result.right) < 0.1)
  }
  // Probe real GLB surfaces from the front, from behind and at the edge of
  // reach. This is intentionally outside frame timings and uses all layers.
  const comparisons = await page.evaluate(() => {
    const { T, ship, switches } = window.lounge
    const camera = new T.PerspectiveCamera()
    const ray = new T.Raycaster()
    ray.layers.enableAll()
    const pivots = ship.children.filter((node) => node.userData.switchCircuit)
    let checked = 0
    for (const lever of pivots) {
      const normal = new T.Vector3(0, 0, 1).applyQuaternion(lever.quaternion).setY(0).normalize()
      const tangent = new T.Vector3(normal.z, 0, -normal.x)
      for (const [front, side] of [
        [0.72, 0],
        [0.9, 0.45],
        [0.9, -0.45],
        [1.75, 0],
        [1.81, 0],
        [-0.72, 0],
      ]) {
        camera.position.copy(lever.position).addScaledVector(normal, front).addScaledVector(tangent, side)
        camera.position.y += 0.25
        camera.lookAt(lever.position)
        const direction = lever.position.clone().sub(camera.position)
        ray.far = direction.length() - 0.008
        ray.set(camera.position, direction.normalize())
        const expected =
          front > 0 &&
          camera.position.distanceTo(lever.position) <= 1.8 &&
          !ray.intersectObject(ship, true).some((hit) => hit.object !== lever)
        if ((switches.focus(camera)?.lever === lever) !== expected)
          throw Error('Switch ray mismatch at ' + [lever.name, front, side])
        checked++
      }
    }
    return checked
  })
  console.log('Matched full-ship visibility for', comparisons, 'switch approaches.')
  // Approach each Blender pivot from a legal standing position at midnight.
  const plates = await page.evaluate(() => {
    const { T, ship, lighting } = window.lounge
    lighting.circuits.setLevel('cabin-01', 1)
    return ship.children
      .filter((n) => n.userData.switchCircuit)
      .map((n) => {
        const id = n.userData.switchCircuit
        const outward = new T.Vector3(0, 0, 1).applyQuaternion(n.quaternion).setY(0).normalize()
        const distance = 0.72
        const pose = {
          x: n.position.x + 125 + outward.x * distance,
          y: -n.position.z - outward.z * distance,
          yaw: Math.atan2(-outward.x, outward.z),
          pitch: -Math.atan2(0.25, distance),
          onBridge: !!n.userData.bridgeSwitch,
          level: id === 'galley' ? 'galley' : null,
          bob: 0,
        }
        return { id, title: n.userData.title ?? lighting.circuits.groups.get(id).title, pose }
      })
  })
  const nav = JSON.parse(readFileSync('public/deck.json', 'utf8'))
  async function approach(pose) {
    if (pose.level) assert.equal(boardingStep(nav, pose.level, pose.x, pose.y, canStand), pose.level)
    else assert.ok(canStand(nav, pose.x, pose.y, pose.onBridge), JSON.stringify(pose))
    return page.evaluate(async (pose) => {
      Object.assign(window.lounge.walk, pose)
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      const action = document.querySelector('#ladder')
      return action.hidden ? null : action.lastElementChild.textContent
    }, pose)
  }
  plates.sort((a, b) => a.id.localeCompare(b.id) || a.pose.x - b.pose.x)
  let aisleOn = true
  for (const { id, title, pose } of plates) {
    if (id === 'aisle' && !aisleOn) {
      // Walk from the forward plate to the aft one with the lights out.
      // Both face across the aisle, so D carries us aft without turning.
      await page.keyboard.down('Shift')
      await page.keyboard.down('d')
      await page.waitForFunction((x) => window.lounge.walk.x >= x - 0.2, pose.x, { timeout: 10000 })
      await page.keyboard.up('d')
      await page.keyboard.up('Shift')
      assert.equal(await page.locator('#ladder span').textContent(), 'Turn on · Cabin aisle')
      assert.equal(await page.locator('#ladder').evaluate((el) => el.hidden), false)
    }
    if (id === 'bridge') {
      // Also approach from the helm, keeping the player on the accessible
      // side of the ladder throughout. The offline test starts at the landing.
      await page.evaluate(() => window.lounge.walk.go('Pilots’ cabin'))
      await page.keyboard.down('s')
      await page.waitForFunction(() => window.lounge.walk.x >= 45.65, null, { timeout: 3000 })
      await page.keyboard.up('s')
      await page.keyboard.down('ArrowRight')
      await page.waitForFunction(() => window.lounge.walk.yaw >= -0.05, null, { timeout: 3000 })
      await page.keyboard.up('ArrowRight')
      const prompt = page.locator('#ladder')
      assert.equal(await prompt.evaluate((el) => el.hidden), false)
      assert.equal(await prompt.locator('span').textContent(), 'Turn off · Pilots’ cabin')
      await shot('switch-bridge')
    }
    const action = await approach(pose)
    if (id === 'instruments') {
      assert.equal(action, 'Dim · Instruments')
      for (const next of ['Turn off', 'Brighten', 'Dim']) {
        await page.keyboard.press('e')
        assert.equal(await approach(pose), next + ' · Instruments')
      }
      continue
    }
    assert.equal(action, 'Turn ' + (id === 'aisle' && !aisleOn ? 'on' : 'off') + ' · ' + title, id)
    if (['lounge', 'cargo'].includes(id)) await shot('switch-' + id)
    if (id === 'lounge' || id === 'dining') {
      // Look aft down the window row before and after pressing the room switch.
      const side = id === 'lounge' ? 'port' : 'starboard'
      const view = { ...pose, x: 67, y: side === 'port' ? -10.13 : 10.13, yaw: Math.PI / 2, pitch: 0.08 }
      await approach(view)
      const lit = await shot(side + '-walk-on')
      assert.equal(await approach(pose), 'Turn off · ' + title)
      await page.keyboard.press('e')
      await approach(view)
      const dark = await shot(side + '-walk-off')
      assert.ok(difference(lit, dark) > 2, side)
      assert.equal(await approach(pose), 'Turn on · ' + title)
      await page.keyboard.press('e')
    }
    if (id === 'cargo') {
      // Inspect both spaces after operating the single physical entrance switch.
      const views = async (state) => {
        await approach({ ...pose, x: 110, y: 0, yaw: Math.PI / 2, pitch: 0.15 })
        const hold = await shot('hold-' + state)
        await approach({ ...pose, x: 171, y: 0, yaw: -Math.PI / 2, pitch: 0.15 })
        const gallery = await shot('gallery-' + state)
        return { hold, gallery }
      }
      const lit = await views('on')
      assert.equal(await approach(pose), 'Turn off · Hold & gallery')
      await page.keyboard.press('e')
      await page.waitForFunction(() => window.lounge.lighting.circuits.litRows === 0)
      const dark = await views('off')
      report.cargo = {}
      for (const area of ['hold', 'gallery']) {
        report.cargo[area] = difference(lit[area], dark[area])
        assert.ok(report.cargo[area] > 1, area)
      }
      assert.equal(await approach(pose), 'Turn on · Hold & gallery')
      await page.keyboard.press('e')
      await page.waitForFunction(() => window.lounge.lighting.circuits.litRows === 15)
    }
    if (id === 'aisle') {
      await page.keyboard.press('e')
      aisleOn = !aisleOn
      await settle()
      const angles = await page.evaluate(() =>
        window.lounge.ship.children
          .filter((n) => n.userData.switchCircuit === 'aisle')
          .map((n) => n.rotation.x),
      )
      assert.equal(angles.length, 2)
      for (const angle of angles)
        assert.ok(Math.abs(angle - ((aisleOn ? -1 : 1) * 34 * Math.PI) / 180) < 0.001)
    }
  }
  const { pose } = plates.find((p) => p.id === 'lounge')
  assert.equal(await approach({ ...pose, y: pose.y - 1.6 }), null)
  await page.keyboard.press('e')
  await page.evaluate(() => {
    const { T, ship } = window.lounge
    const wall = new T.Mesh(new T.BoxGeometry(0.4, 0.55, 0.16), new T.MeshBasicMaterial())
    wall.name = 'test-wall'
    wall.position.copy(ship.children.find((n) => n.userData.switchCircuit === 'lounge').position)
    wall.position.z += 0.35
    ship.add(wall)
  })
  assert.equal(await approach(pose), null)
  await page.keyboard.press('e')
  await page.evaluate(() => {
    const { ship } = window.lounge
    ship.remove(ship.getObjectByName('test-wall'))
  })
  assert.equal(await approach(pose), 'Turn off · Lounge')
  await page.keyboard.press('e')
  await shot('switch-off')
  assert.equal(await approach(pose), 'Turn on · Lounge')
  report.switches = plates.length
  assert.equal(plates.length, 23)
  console.log('Checked all switches, both aisle levers, blocked and distant use.')
  writeFileSync(join(output, 'results.json'), JSON.stringify(report, null, 2) + '\n')
  assert.deepEqual(errors, [])
  assert.ok(report.crate.blocked > 1 && report.crate.restored < 0.1)
  assert.ok(report.port.turn > 1 && report.starboard.turn > 1 && report.helm.turn > 1)
  assert.ok(report.hold.turn < 1 && report.hold.time < 1)
  assert.equal(report.performance.steady.updates.projections, 0)
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir, { recursive: true, force: true })
}
