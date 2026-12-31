// Optional WebGL diagnostic. Keep timer queries and readback out of the
// normal frame interval runs. Redraws hold the camera and clock still to
// measure sustained work separately from a GPU idling between vsyncs.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { sample, stops } from './scenery-paths.mjs'

async function record({ poses, draws }) {
  const w = window.lounge
  const { renderer, camera, ship } = w
  const gl = renderer.getContext()
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
  if (!ext) throw Error('WebGL timers unavailable')
  const bits = gl.getQuery(ext.TIME_ELAPSED_EXT, ext.QUERY_COUNTER_BITS_EXT)
  if (!bits) throw Error('No elapsed-time counter')
  const size = [gl.drawingBufferWidth, gl.drawingBufferHeight]
  const frame = () => new Promise(requestAnimationFrame)
  const queries = poses.map(() => gl.createQuery())
  const work = []
  const before = w.passage.beforeFrame
  const end = w.endRender
  function redraw() {
    for (let i = 1; i < draws; i++) renderer.render(ship.parent, camera)
  }
  w.setPose(poses[0])
  for (let i = 0; i < 14; i++) {
    await frame()
    redraw()
  }
  gl.getParameter(ext.GPU_DISJOINT_EXT)
  let n = 0
  try {
    w.passage.beforeFrame = (t) => {
      const clock = before(t)
      gl.beginQuery(ext.TIME_ELAPSED_EXT, queries[n])
      return clock
    }
    w.endRender = () => {
      const { calls, triangles } = renderer.info.render
      redraw()
      gl.endQuery(ext.TIME_ELAPSED_EXT)
      work.push([calls, triangles, renderer.info.render.calls, renderer.info.render.triangles])
    }
    for (const pose of poses) {
      w.setPose(pose)
      await frame()
      n++
    }
  } finally {
    w.endRender = end
    w.passage.beforeFrame = before
  }
  try {
    for (
      let i = 0;
      i < 150 && !gl.getQueryParameter(queries.at(-1), gl.QUERY_RESULT_AVAILABLE);
      i++
    )
      await frame()
    if (gl.getParameter(ext.GPU_DISJOINT_EXT)) throw Error('Disjoint WebGL clock')
    const times = queries.map((key) => {
      if (!gl.getQueryParameter(key, gl.QUERY_RESULT_AVAILABLE)) throw Error('Missing timer result')
      return gl.getQueryParameter(key, gl.QUERY_RESULT) / 1e6 / draws
    })
    if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL error during timing')
    const sorted = times.slice().sort((a, b) => a - b)
    const milliseconds = [0.1, 0.5, 0.95, 0.99, 1].map(
      (q) => +sorted[Math.ceil(q * sorted.length) - 1].toFixed(3),
    )
    return { size, bits, milliseconds, times, work }
  } finally {
    for (const key of queries) gl.deleteQuery(key)
  }
}

export async function timeGpu({ setup, scenes, out, port, commit, version, viewport }) {
  const mode = 'native'
  const samples = Number(process.env.COUNT || 120)
  const draws = Number(process.env.DRAWS || 1)
  assert.ok(Number.isInteger(samples) && samples > 0)
  assert.ok(Number.isInteger(draws) && draws > 0)
  const { page, metadata } = await setup(mode, 2)
  const runs = {}
  const id = process.env.RUN || 'trial'
  try {
    for (const name of scenes) {
      const frames = Math.round(stops[name] * 60)
      const n = Math.min(samples, frames)
      const offset = Math.floor((frames - n) / 2)
      const poses = Array.from({ length: n }, (_, i) =>
        sample(name, (offset + i) / (frames - 1), port),
      )
      const row = await page.evaluate(record, { poses, draws })
      assert.deepEqual(row.size, [viewport.width * 2, viewport.height * 2])
      assert.ok(row.times.every((t) => t > 0))
      assert.equal(row.work.length, n)
      console.log(id, name, row.size.join('×'), n, draws, ...row.milliseconds)
      runs[name] = row
    }
    const log = { commit, version, viewport, port, mode, draws, ...metadata, runs }
    writeFileSync(out + '/gpu/' + id + '.json', JSON.stringify(log, null, 1))
  } finally {
    await page.close()
  }
}
