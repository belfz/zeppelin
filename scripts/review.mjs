import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'
import { chromium } from 'playwright'

export async function review(folder, inspect, pageOptions = {}) {
  const output = 'artifacts/lounge/' + folder
  mkdirSync(output, { recursive: true })
  const outDir = mkdtempSync(join(tmpdir(), 'aurelia-watch-'))
  const options = { mode: 'baseline', build: { outDir }, logLevel: 'error' }
  let browser, server
  try {
    await build(options)
    server = await preview({ ...options, preview: { host: '127.0.0.1', port: 0, open: false } })
    browser = await chromium.launch({
      channel: existsSync(chromium.executablePath()) ? 'chromium' : 'chrome',
    })
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, ...pageOptions })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error' || m.text().includes('GL_INVALID')) errors.push(m.text().slice(-1200))
    })
    await page.goto(server.resolvedUrls.local[0])
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 45000 })
    await page.addStyleTag({ content: 'body > :not(canvas) {display:none!important}' })
    await inspect(page, output, errors)
    assert.deepEqual(errors, [])
  } finally {
    await browser?.close()
    await server?.close()
    rmSync(outDir, { recursive: true, force: true })
  }
}

export async function mirrorCost(page) {
  // Isolate the auxiliary pass from main-camera counters. The clock is paused.
  return page.evaluate(async () => {
    const { renderer, camera, lighting } = window.lounge
    const render = renderer.render
    const samples = []
    const frames = []
    const count = lighting.stats.mirror
    renderer.render = function (scene, view) {
      const start = performance.now()
      render.call(this, scene, view)
      if (view === camera || !view.layers.isEnabled(6)) return
      const { calls, triangles } = this.info.render
      samples.push({ calls, triangles, ms: performance.now() - start })
    }
    try {
      let last = await new Promise(requestAnimationFrame)
      for (let i = 0; i < 90; i++) {
        const now = await new Promise(requestAnimationFrame)
        frames.push(now - last)
        last = now
      }
    } finally {
      renderer.render = render
    }
    return {
      calls: samples[0]?.calls, triangles: samples[0]?.triangles,
      mirrorFrames: lighting.stats.mirror - count,
      medianCpuMs: samples.map((s) => s.ms).sort((a,b) => a-b)[45],
      medianFrameMs: frames.sort((a,b) => a-b)[45],
      gpu: renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? renderer.getContext().RENDERER),
    }
  })
}
