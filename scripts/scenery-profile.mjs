import { writeFileSync } from 'node:fs'
import { sample, stops } from './scenery-paths.mjs'

// A deliberately conservative working set. Count shared buffers and images
// once, including scenery uniforms. Exclude render targets and driver copies.
function memory() {
  const sources = new Set(),
    arrays = new Set()
  const visit = (tex) => {
    if (tex?.isTexture && tex.image?.width && !tex.isRenderTargetTexture) sources.add(tex.image)
  }
  function attribute(a) {
    if (a?.array) arrays.add(a.array)
  }
  lounge.ship.parent.traverse((node) => {
    if (!node.geometry || !node.material) return
    for (const mat of [node.material].flat()) {
      Object.values(mat).forEach(visit)
      for (const uniform of Object.values(mat.uniforms || {})) visit(uniform?.value)
    }
    Object.values(node.geometry.attributes).forEach(attribute)
    attribute(node.geometry.index)
    attribute(node.instanceMatrix)
    attribute(node.instanceColor)
  })
  const mib = (bytes) => +(bytes / 1048576).toFixed(2)
  const info = lounge.renderer.info
  return {
    ...info.memory,
    programs: info.programs.length,
    meshMiB: mib([...arrays].reduce((n, a) => n + a.byteLength, 0)),
    rgbaMipMiB: mib(
      ([...sources].reduce((n, t) => n + t.width * t.height * (t.depth || 1), 0) * 4 * 4) / 3,
    ),
  }
}

async function fly({ poses, id }) {
  const w = lounge,
    { renderer } = w
  const gl = renderer.getContext()
  const dist = (a) => {
    a.sort((a, b) => a - b)
    return [0.5, 0.95, 0.99, 1].map((p) => +a[Math.ceil(a.length * p) - 1].toFixed(2))
  }
  const intervals = [],
    costs = [],
    calls = [],
    triangles = [],
    buffer = {}
  const frame = () => new Promise(requestAnimationFrame)
  const before = w.passage.beforeFrame
  // The replay resets renderer.info once per frame, before all passes.
  // The total already includes the anchor draw. Isolate its point count
  // to distinguish that work from the stars or other point sprites.
  let updates = 0,
    peakPoints = 0
  const render = renderer.render
  renderer.render = function (scene, camera) {
    if (this.getRenderTarget()?.texture.name !== 'Alpine root heights')
      return render.call(this, scene, camera)
    const { points } = this.info.render
    const result = render.call(this, scene, camera)
    updates++
    peakPoints = Math.max(peakPoints, this.info.render.points - points)
    return result
  }
  let start
  w.passage.beforeFrame = (t) => {
    start = performance.now()
    return before(t)
  }
  w.endRender = () => costs.push(performance.now() - start)
  let last = await frame()
  costs.length = 0
  updates = peakPoints = 0
  const programs = renderer.info.programs.length
  // Each camera fix is presented for one display frame on the 60 Hz test
  // machine. Attribute its interval to the submission, including the last one.
  for (const pose of poses) {
    w.setPose(pose)
    const time = await frame()
    intervals.push(time - last)
    const work = renderer.info.render
    calls.push(work.calls)
    triangles.push(work.triangles)
    const size = gl.drawingBufferWidth + 'x' + gl.drawingBufferHeight
    buffer[size] = (buffer[size] || 0) + 1
    last = time
  }
  renderer.render = render
  w.passage.beforeFrame = before
  w.endRender = null
  intervals.shift()
  intervals.push((await frame()) - last)
  const ms = dist(intervals)
  return {
    id,
    frames: intervals.length,
    ms,
    over50: intervals.filter((t) => t > 50.01).length,
    buffer,
    calls: dist(calls),
    anchors: { updates, peakPoints },
    triangles: dist(triangles),
    submit: dist(costs),
    addedPrograms: renderer.info.programs.length - programs,
  }
}

export async function measure({ setup, scenes, out, port, commit, version, viewport }) {
  const modes = (process.env.MODES || 'auto native economy').split(' ')
  for (const mode of modes) {
    const density = Number(process.env.DENSITY || 2)
    const { page, metadata } = await setup(mode, density)
    const info = { commit, version, viewport, density, mode, ...metadata, laps: [] }
    // Sample between ranges so neither scene traversal nor heap inspection
    // enters a measured frame. The last sample follows garbage collection.
    const settleLaps = process.env.SETTLE_LAPS === '1'
    const session =
      process.env.MEMORY || settleLaps ? await page.context().newCDPSession(page) : null
    async function afterCollection() {
      await session.send('HeapProfiler.collectGarbage')
      return usage()
    }
    async function usage() {
      const meshes = await page.evaluate(memory)
      const { usedSize, backingStorageSize } = await session.send('Runtime.getHeapUsage')
      return {
        ...meshes,
        heapMiB: +(usedSize / 1048576).toFixed(2),
        buffersMiB: +(backingStorageSize / 1048576).toFixed(2),
      }
    }
    if (session) info.start = await usage()
    const label = [mode, density, process.env.RUN].filter(Boolean).join('-')
    const save = () =>
      writeFileSync(out + '/time/' + label + '.json', JSON.stringify(info, null, 2))
    console.log(label, metadata)
    // Keep path generation and serialisation outside the timed interval.
    for (let lap = 0; lap < Number(process.env.LAPS || 2); lap++) {
      const row = { ranges: [] }
      info.laps.push(row)
      for (const id of scenes) {
        const length = Math.round(60 * stops[id])
        const poses = Array.from({ length }, (_, i) => sample(id, i / (length - 1), port))
        const data = await page.evaluate(fly, { poses, id })
        if (session) data.memory = await usage()
        row.ranges.push(data)
        console.log(lap, id, ...data.ms, data.over50, data.buffer, data.calls[0], data.triangles[0])
        save()
      }
      row.memory = await page.evaluate(memory)
      // For a repeated traversal, compare what is still in use at the
      // same point on each lap. Keep the standard timing runs unchanged.
      if (settleLaps) row.settled = await afterCollection()
      console.log(lap, row.settled || row.memory)
      save()
    }
    if (session) {
      info.settled = info.laps.at(-1)?.settled ?? (await afterCollection())
      save()
    }
    await page.close()
  }
}
