// A controlled cost check, separate from the independent full-game timings.
// Alternate the same forest with and without the four near forms. Leave
// trunks, distant trees, contact shadows and ground cover otherwise alone.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { sample } from './scenery-paths.mjs'

async function compare(pose) {
  const { renderer, ship, camera } = lounge
  const gl = renderer.getContext()
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
  if (!ext) throw Error('A GPU with timer queries is required')
  const blocks = ship.parent.getObjectByName('Valley settlements')
  const close = blocks.children.filter((m) => m.material?.defines?.BOUGH)
  const leaves = new Set()
  blocks.traverse((m) => {
    if (m.material?.defines?.FIR && !m.material.defines.BOUGH) leaves.add(m.material)
  })
  if (close.length !== 4 || leaves.size !== 1) throw Error('Missing stand')
  const [far] = leaves
  for (const mat of [far, ...close.map((m) => m.material)])
    if (mat.transparent || !mat.depthWrite) throw Error('Expected cutout foliage with depth writes')
  const size = [gl.drawingBufferWidth, gl.drawingBufferHeight]
  const frame = () => new Promise(requestAnimationFrame)
  lounge.setPose(pose)
  for (let i = 0; i < 32; i++) await frame()
  const saved = far.onBeforeRender
  const disable = () => {
    far.uniforms.focalLength.value = 0
  }
  const draws = 4
  const queries = []
  const end = lounge.endRender
  const rows = [[], []]
  const order = [0, 1, 1, 0]
  gl.getParameter(ext.GPU_DISJOINT_EXT)
  try {
    // Start the timer after the regular frame. Every submission underneath
    // uses the same camera and clock, with warmed shaders and stable buffers.
    for (let i = 0; i < 80; i++) {
      const mode = order[i % 4]
      const query = gl.createQuery()
      queries.push(query)
      far.onBeforeRender = mode ? saved : disable
      for (const mesh of close) mesh.visible = !!mode
      lounge.endRender = () => {
        lounge.endRender = null
        gl.beginQuery(ext.TIME_ELAPSED_EXT, query)
        for (let j = 0; j < draws; j++) renderer.render(ship.parent, camera)
        gl.endQuery(ext.TIME_ELAPSED_EXT)
      }
      await frame()
    }
    for (
      let i = 0;
      i < 150 && !gl.getQueryParameter(queries.at(-1), gl.QUERY_RESULT_AVAILABLE);
      i++
    )
      await frame()
    if (gl.getParameter(ext.GPU_DISJOINT_EXT)) throw Error('Disjoint tree query')
    queries.forEach((q, i) => {
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) throw Error('Missing tree query')
      rows[order[i % 4]].push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6 / draws)
    })
    if (gl.getError() !== gl.NO_ERROR) throw Error('Tree pass failed')
    const trees = close.map((q) => q.geometry.instanceCount)
    const triangles = close.reduce(
      (sum, m) => sum + (m.geometry.instanceCount * m.geometry.index.count) / 3,
      0,
    )
    const [farMs, closeMs] = rows.map((r) => {
      const copy = r.slice().sort((a, b) => a - b)
      return [0.5, 0.95].map((p) => +copy[Math.ceil(p * copy.length) - 1].toFixed(3))
    })
    return { size, draws, trees, triangles, farMs, closeMs, rows }
  } finally {
    lounge.endRender = end
    far.onBeforeRender = saved
    for (const mesh of close) mesh.visible = true
    for (const q of queries) gl.deleteQuery(q)
  }
}

// A return and a new document must reproduce the same roots, pigment,
// yaw, size and image. Read after drawing, outside every timer query.
async function revisit(list) {
  const { renderer, ship } = lounge
  const gl = renderer.getContext()
  const close = ship.parent
    .getObjectByName('Valley settlements')
    .children.filter((m) => m.material?.defines?.BOUGH)
  async function digest(data) {
    const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  }
  const results = []
  for (const pose of list) {
    lounge.setPose(pose)
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
    const centre = new Uint8Array(512 * 256 * 4)
    await new Promise((resolve) => {
      const old = lounge.endRender
      lounge.endRender = () => {
        lounge.endRender = old
        gl.readPixels(
          (gl.drawingBufferWidth - 512) / 2,
          (gl.drawingBufferHeight - 256) / 2,
          512,
          256,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          centre,
        )
        resolve()
      }
    })
    if (gl.getError() !== gl.NO_ERROR) throw Error('Missing crown sample')
    const roots = await Promise.all(
      close.map((m) => {
        const floats = m.material.uniforms.nearTrees.value.image.data
        return digest(floats.subarray(0, m.geometry.instanceCount * 8))
      }),
    )
    results.push({
      counts: close.map((m) => m.geometry.instanceCount),
      roots,
      centre: await digest(centre),
    })
  }
  return results
}

async function retrace(setup, page) {
  const path = [
    ['forest-return', 0.08],
    ['forest-return', 0.92],
    ['grove-7', 0.5],
    ['dense-7', 0.5],
    ['dense-stand', 0.5],
  ]
  const fixes = path.map(([id, u]) => sample(id, u))
  const route = await page.evaluate(revisit, [...fixes, ...fixes.toReversed()])
  const fresh = await setup('native', 2)
  try {
    const again = await fresh.page.evaluate(revisit, fixes)
    for (const [index, entry] of again.entries()) {
      assert.ok(entry.counts.some((n) => n > 0))
      assert.deepEqual(route[index], route.at(-1 - index), 'Return to ' + path[index].join(' '))
      assert.deepEqual(entry, route[index], 'Reload ' + path[index].join(' '))
    }
    console.log(
      'Reproduced crown samples after return and reload',
      again.map((x) => x.counts),
    )
    return { path, route, again }
  } finally {
    await fresh.page.close()
  }
}

export async function inspectWoods({ setup, scenes, out, commit, version }) {
  const { page, metadata } = await setup('native', 2)
  const runs = {}
  try {
    for (const id of scenes) {
      const row = await page.evaluate(compare, sample(id, 0.5))
      assert.deepEqual(row.size, [2880, 1800])
      assert.ok(row.rows.every((r) => r.length === 40 && r.every((v) => v > 0)))
      assert.ok(row.triangles > 0)
      console.log(id, row.trees, row.triangles, row.farMs, row.closeMs)
      runs[id] = row
    }
    const returns = await retrace(setup, page)
    writeFileSync(
      out + '/woods/trees.json',
      JSON.stringify({ commit, version, ...metadata, runs, returns }, null, 2),
    )
  } finally {
    await page.close()
  }
}
