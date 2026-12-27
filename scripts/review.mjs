import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'
import { chromium } from 'playwright'

export async function review(folder, inspect) {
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
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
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
