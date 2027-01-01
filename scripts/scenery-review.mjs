// node scripts/scenery-review.mjs <tag> stills|film|time|entry|lenses|clip|gpu|detail|woods [scene ...]
// Run against a frozen Vite baseline build. No readbacks or video encoders
// in the timing run. The shipping game does not expose a camera interface.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { preview } from 'vite'
import { captain } from './captain-fixture.mjs'
import { passageBrowser } from './passage-browser.mjs'
import { aboard, crew } from './alpine-paths.mjs'
import { sample, stops, reel } from './scenery-paths.mjs'

const [, , tag, action, ...args] = process.argv
assert.ok(
  ['stills', 'film', 'time', 'entry', 'lenses', 'clip', 'gpu', 'detail', 'woods'].includes(action),
)
const out = 'artifacts/lounge/scenery/' + tag
const commit = readFileSync(out + '/commit.txt', 'utf8').trim()
const port = process.env.PORT_ID || 'seeburg'
const prefix = port === 'seeburg' ? '' : port + '-'
const scenes = args.length
  ? args
  : action === 'film'
    ? reel
    : Object.keys(stops).filter((id) => !crew(id))
const rig = crew(scenes[0])
assert.ok(
  scenes.every((id) => crew(id) === rig),
  'Use a separate run for each starting save',
)
const rate = 30
const timed = ['time', 'entry', 'lenses', 'gpu', 'woods'].includes(action)
const viewport = timed ? { width: 1440, height: 900 } : { width: 1600, height: 900 }
mkdirSync(out + '/' + action, { recursive: true })
const server = await preview({
  build: { outDir: out + '/replay' },
  preview: { host: '127.0.0.1', port: 0, open: false },
  logLevel: 'error',
})
const { browser } = await passageBrowser()
const errors = []

function install({ optics, keepWeather, recording }) {
  const w = window.lounge,
    {
      renderer,
      camera,
      walk,
      passage: { trip },
    } = w
  const gl = renderer.getContext()
  const gpu = gl.getParameter(
    gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
  )
  walk.releaseMouse()
  trip.pause(!optics)
  if (!keepWeather) trip.skySeed = 221
  // Feed geographic fixes to the real scenery before the sky sample, terrain
  // rings, mast shadow, exposure, smoke, windows and traffic are updated.
  renderer.info.autoReset = false
  let pose
  // The Lark follows absolute fixes, but its chase camera damps its turn
  // over time. Extra display frames while the encoder is busy must not
  // advance that turn. Only picture capture uses the recorded path clock.
  if (recording) w.cameraTrack = []
  if (recording && w.scout) {
    const update = w.scout.update
    let previous
    w.scout.update = (dt, sky) => {
      if (pose?.plane) {
        const { seconds } = pose.plane
        // Settle the camera at the first pose of each independent pass.
        dt = previous == null || seconds < previous ? 3 : seconds - previous
        previous = seconds
      }
      update(dt, sky)
    }
  }
  const before = w.passage.beforeFrame
  w.passage.beforeFrame = (time) => {
    renderer.info.reset()
    if (pose) {
      Object.assign(trip.ship, pose.ship)
      trip.clock.setObserver(pose.observer)
      trip.clock.utcMs = pose.utcMs
      trip.elapsed = pose.elapsed
      trip.steps = Math.round((pose.realSeconds ?? pose.elapsed) * 60)
      if (pose.plane) {
        const { s, t, altitude, yaw, pitch, bank, seconds } = pose.plane
        const f = w.flight
        f.carrier.remember()
        f.position.set(trip.ship.s - s, altitude - trip.ship.altitude, trip.ship.t - t)
        Object.assign(f, { yaw, pitch, bank, airtime: 11 + seconds, elapsed: 11 + seconds })
        f.track.set(
          -Math.cos(yaw) * Math.cos(pitch),
          Math.sin(pitch),
          -Math.sin(yaw) * Math.cos(pitch),
        )
      } else if (pose.walk) Object.assign(walk, pose.walk)
      else Object.assign(walk, { x: 93, y: -23.5, pitch: 0.14, yaw: 0, level: 'apron' })
    }
    return before(time)
  }
  w.beginRender = () => {
    if (!pose) return
    camera.fov = pose.fov
    if (!optics) camera.zoom = pose.zoom ?? 1
    camera.clearViewOffset()
    if (pose.eye) {
      camera.position.fromArray(pose.eye)
      camera.lookAt(...pose.aim)
    }
    camera.updateMatrixWorld()
    if (
      pose.plane &&
      (w.flight.clearance < 3 || camera.position.distanceTo(w.flight.position) < 10)
    )
      throw Error('Survey camera or Lark too close to terrain')
  }
  w.setPose = (p) => {
    pose = p
  }
  w.picture = (p) =>
    new Promise((resolve) => {
      pose = p
      w.endRender = () => {
        w.endRender = null
        w.cameraTrack.push([...camera.matrixWorld.elements, ...camera.projectionMatrix.elements])
        const canvas = renderer.domElement
        if (canvas.width !== 1600 || canvas.height !== 900) throw Error('Drawing buffer changed')
        resolve(canvas.toDataURL('image/jpeg', 0.97).split(',')[1])
      }
    })
  return {
    gpu,
    firstView: performance.getEntriesByName('first-interior-render')[0]?.startTime,
    ...w.arrival,
  }
}

async function setup(mode, density) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: density })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('GL_INVALID')) errors.push(m.text().slice(-1250))
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
  await page.addStyleTag({
    content: 'body > :not(canvas):not(#binoculars) {display:none!important}',
  })
  const handle = await captain(page, out, errors)
  await page.evaluate((mode) => {
    const w = lounge
    const scale = document.querySelector('#render-scale')
    scale.value = mode
    scale.dispatchEvent(new Event('change'))
    w.arrival = {}
    document.addEventListener(
      'click',
      (e) => {
        const action = e.target.closest('[data-action]')?.dataset.action
        const start = performance.now()
        if (e.target.closest('#sail')) {
          w.officeStart = start
          // Keep the port selector's first visible frame separate from
          // the automation delay needed to select the port and job.
          function ready() {
            if (document.querySelector('[data-action=seeburg]')?.getClientRects().length)
              w.arrival.portsShown = +(performance.now() - start).toFixed(1)
            else if (!w.arrival.entry) requestAnimationFrame(ready)
          }
          requestAnimationFrame(ready)
        }
        if (action !== 'freight' && action !== 'apron') return
        if (action === 'freight') w.arrival.entry = +(start - w.officeStart).toFixed(1)
        w.endRender = () => {
          if (action === 'freight' ? !w.passage.trip : w.walk.level !== 'boarding') return
          w.arrival[action] = +(performance.now() - start).toFixed(1)
          w.endRender = null
        }
      },
      true,
    )
  }, mode)
  if (rig) await aboard(page, handle, rig)
  else {
    await handle.begin('quiet', 'apron', port)
    await page.waitForFunction(() => lounge.arrival.apron !== undefined)
  }
  if (action === 'entry') {
    // Fresh document and real keyboard input. Read the resulting pose at
    // submission, without a WebGL readback or a screenshot in the loop.
    await page.evaluate(() => {
      const w = lounge
      const y = w.walk.y
      document.addEventListener(
        'keydown',
        (event) => {
          if (event.code !== 'KeyW') return
          const start = performance.now()
          w.endRender = () => {
            if (w.walk.y === y) return
            w.arrival.key = +(performance.now() - start).toFixed(1)
            w.endRender = null
          }
        },
        { capture: true, once: true },
      )
    })
    await page.keyboard.down('w')
    await page.waitForFunction(() => lounge.arrival.key != null)
    await page.keyboard.up('w')
  }
  const metadata = await page.evaluate(install, {
    optics: action === 'lenses',
    recording: action === 'film' || action === 'stills',
    keepWeather: rig?.endsWith('-fix'),
  })
  return { page, metadata }
}

async function capture(page, id) {
  const frames = Math.round(stops[id] * rate)
  const file = out + '/' + action + '/' + prefix + id
  const pose = (i) => sample(id, i / (frames - 1), port)
  await page.evaluate(async (p) => {
    lounge.setPose(p)
    for (let i = 0; i < (p.plane ? 75 : 12); i++) await new Promise(requestAnimationFrame)
  }, pose(0))
  if (action === 'stills') {
    for (const [label, t] of [
      ['', 0],
      ['-mid', 0.5],
      ['-end', 1],
    ]) {
      const url = await page.evaluate((p) => lounge.picture(p), sample(id, t, port))
      writeFileSync(file + label + '.jpg', Buffer.from(url, 'base64'))
    }
  } else {
    const encoder = spawn(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-framerate',
        String(rate),
        '-i',
        '-',
        '-an',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-preset',
        'fast',
        '-crf',
        '14',
        '-movflags',
        '+faststart',
        file + '.mp4',
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    )
    const exit = once(encoder, 'exit')
    try {
      for (let i = 0; i < frames; i++) {
        const url = await page.evaluate((p) => lounge.picture(p), pose(i))
        if (!encoder.stdin.write(Buffer.from(url, 'base64'))) await once(encoder.stdin, 'drain')
      }
    } finally {
      encoder.stdin.end()
      assert.equal((await exit)[0], 0)
    }
  }
  const track = await page.evaluate(() => lounge.cameraTrack.splice(0))
  assert.equal(track.length, action === 'stills' ? 3 : frames)
  writeFileSync(file + '.camera.json', JSON.stringify(track) + '\n')
  assert.deepEqual(errors, [])
  console.log(id, track.length)
}

try {
  if (action === 'entry') {
    const runs = []
    for (let i = 0; i < Number(process.env.REPEATS || 4); i++) {
      const { page, metadata } = await setup('native', 2)
      runs.push(metadata)
      console.log(i, metadata)
      await page.close()
    }
    const meta = { commit, version: browser.version(), viewport, density: 2, mode: 'native', runs }
    writeFileSync(
      out + '/entry/' + (process.env.RUN || 'first') + '.json',
      JSON.stringify(meta, null, 2),
    )
  } else if (action === 'detail') {
    const { inspectOptics } = await import('./alpine-optics.mjs')
    const { page, metadata } = await setup('native', 1)
    const rows = await inspectOptics(page, scenes)
    writeFileSync(
      out + '/detail/optics.json',
      JSON.stringify({ commit, ...metadata, rows }, null, 2),
    )
    await page.close()
  } else if (action === 'woods') {
    const { inspectWoods } = await import('./scenery-woods.mjs')
    await inspectWoods({ setup, scenes, out, commit, version: browser.version() })
  } else if (action === 'gpu') {
    const { timeGpu } = await import('./scenery-gpu.mjs')
    await timeGpu({ setup, scenes, out, port, commit, version: browser.version(), viewport })
  } else if (action === 'clip') {
    const { inspectPatches } = await import('./scenery-culling.mjs')
    const { page } = await setup('native', 1)
    const data = await inspectPatches(page, port, scenes)
    const log = { commit, port, version: browser.version(), ...data }
    writeFileSync(
      out + '/clip/' + (process.env.RUN || port) + '.json',
      JSON.stringify(log, null, 2),
    )
    await page.close()
    assert.ok(data.result.every((r) => r.changed === 0))
  } else if (action === 'lenses') {
    const { glasses } = await import('./scenery-glasses.mjs')
    const { page, metadata } = await setup('native', 2)
    const result = await glasses(page, port, args.length ? args : ['scope'], out + '/lenses')
    const log = { commit, viewport, version: browser.version(), ...metadata, port, result }
    writeFileSync(
      out + '/lenses/' + (process.env.RUN || port) + '.json',
      JSON.stringify(log, null, 2),
    )
    await page.close()
  } else if (timed) {
    const { measure } = await import('./scenery-profile.mjs')
    await measure({ setup, scenes, out, port, commit, version: browser.version(), viewport })
  } else {
    const { page, metadata } = await setup('native', 1)
    console.log(tag, commit, metadata)
    for (const id of scenes) await capture(page, id)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
