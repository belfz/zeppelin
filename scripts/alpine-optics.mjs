// A separate readback pass. Hold a still world and move the projection in
// eighths of one pixel, then revisit the first sample after a 7× excursion.
// Measure local contrast and departures from linear motion in display luma.
import { sample } from './scenery-paths.mjs'
import assert from 'node:assert/strict'

async function sweep(pose) {
  const w = lounge
  const gl = w.renderer.getContext()
  const view = w.beginRender
  const { drawingBufferWidth: width, drawingBufferHeight: height } = gl
  const cols = 256,
    rows = 128
  const pixels = new Uint8Array(cols * rows * 4)
  const frame = () => new Promise(requestAnimationFrame)
  let dx = 0
  w.setPose(pose)
  const read = () =>
    new Promise((resolve) => {
      w.endRender = () => {
        w.endRender = null
        gl.readPixels(
          (width - cols) / 2,
          (height - rows) / 2,
          cols,
          rows,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          pixels,
        )
        const luma = new Float32Array(cols * rows)
        for (let i = 0; i < luma.length; i++) {
          const j = i * 4
          luma[i] = 0.2126 * pixels[j] + 0.7152 * pixels[j + 1] + 0.0722 * pixels[j + 2]
        }
        resolve(luma)
      }
    })
  const stats = (list) => {
    let sum = 0
    for (const n of list) sum += n * n
    list.sort((a, b) => a - b)
    const cut = (q) => +list[Math.floor(q * list.length)].toFixed(3)
    return { rms: +Math.sqrt(sum / list.length).toFixed(3), p95: cut(0.95), p99: cut(0.99) }
  }
  w.beginRender = () => {
    view()
    w.camera.setViewOffset(width, height, dx, 0, width, height)
    w.camera.updateMatrixWorld()
  }
  try {
    for (let i = 0; i < 24; i++) await frame()
    const rowsByPhase = []
    for (let i = 0; i <= 8; i++) {
      dx = i / 8
      rowsByPhase.push(await read())
    }
    const start = rowsByPhase[0]
    const contrast = [],
      residual = [],
      increment = [],
      returning = []
    dx = 0
    w.setPose({ ...pose, zoom: pose.zoom === 7 ? 1 : 7 })
    await frame()
    await frame()
    w.setPose(pose)
    const back = await read()
    for (let i = 0; i < start.length; i++) {
      if (i % cols === cols - 1) continue
      contrast.push(Math.abs(start[i + 1] - start[i]))
      returning.push(Math.abs(back[i] - start[i]))
      for (let j = 1; j <= 8; j++) {
        const expected = start[i] + ((start[i + 1] - start[i]) * j) / 8
        residual.push(Math.abs(rowsByPhase[j][i] - expected))
        increment.push(Math.abs(rowsByPhase[j][i] - rowsByPhase[j - 1][i]))
      }
    }
    if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL readback failed')
    return {
      width,
      height,
      contrast: stats(contrast),
      residual: stats(residual),
      increment: stats(increment),
      returning: stats(returning),
    }
  } finally {
    w.beginRender = view
    w.endRender = null
  }
}

export async function inspectOptics(page, scenes) {
  const results = []
  for (const id of scenes) {
    const row = await page.evaluate(sweep, sample(id, 0.5))
    assert.deepEqual([row.width, row.height], [1600, 900])
    console.log(id, row.contrast.rms, row.residual.rms, row.increment.p99, row.returning.p99)
    results.push({ id, ...row })
  }
  const survey = await page.evaluate(() => {
    const material = lounge.ship.parent.getObjectByName('Alpine districts').children[0].material
    const atlas = material.uniforms.pasture.value.image
    const ctx = new OffscreenCanvas(atlas.width, atlas.height).getContext('2d')
    ctx.drawImage(atlas, 0, 0)
    const image = ctx.getImageData(0, 0, atlas.width, atlas.height).data
    const tags = new Set()
    for (let i = 3; i < image.length; i += 4) tags.add(image[i])
    return { width: atlas.width, min: Math.min(...tags), max: Math.max(...tags), codes: tags.size }
  })
  if (survey.codes > 1) {
    assert.equal(survey.min, 64)
    assert.equal(survey.max, 255)
    assert.ok(survey.codes > 120)
  }
  console.log('Pasture', survey)
  return { survey, samples: results }
}
