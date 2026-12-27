import assert from 'node:assert/strict'
import { canStand } from '../src/walk.js'
import { readFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'
import { chromium } from 'playwright'

const output = 'artifacts/lounge/watch'
mkdirSync(output, { recursive: true })
const outDir = mkdtempSync(join(tmpdir(), 'aurelia-watch-'))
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
  const nav = JSON.parse(readFileSync('public/deck.json', 'utf8'))
  async function shot(name) {
    await page.waitForTimeout(500)
    await page.screenshot({path:join(output,name+'.jpg'),quality:95})
    assert.deepEqual(errors,[])
  }
  async function view(name,x,y,yaw,pitch,bridge=false) {
    assert.ok(canStand(nav,x,y,bridge),name)
    await page.evaluate(p=>Object.assign(window.lounge.walk,p) && true,{x,y,yaw,pitch,onBridge:bridge,bob:0})
    await shot(name)
  }
  await page.evaluate(()=>window.lounge.lighting.update({automatic:true}))
  await view('helm',41.58,-.32,-Math.PI/2,-.26,true)
  await view('dials',40.94,-.33,-Math.PI/2,-.36,true)
  await view('elevator',42.4,-.54,Math.PI,-.38,true)
  await view('chart',44.87,.55,0,-.82,true)
  await view('orders',42.3,.46,0,-.75,true)
  await page.evaluate(async ()=>{
    const {voyage,ship}=window.lounge
    const saved=voyage.observer
    for(const heading of [0,90,240,359]) {
      voyage.setObserver({...saved,heading})
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
      const card=ship.getObjectByName('Helm_compass_card')
      if(Math.abs(card.rotation.x-heading*Math.PI/180)>1e-5)throw Error('Incorrect compass rotation')
    }
    voyage.setObserver(saved)
  })
  await view('service',59,0,-1.56,-.11)
  await view('valve',52.8,.99,-.12,-.05)
  await view('passage',96,0,1.58,-.12)
  await view('ladder',49.6,0,-Math.PI/2,-.55)
  await page.keyboard.press('2')
  await page.evaluate(()=>{
    const {camera,controls}=window.lounge
    controls.target.set(-71,-15,0)
    camera.position.set(-68,-11,15)
    controls.update()
  })
  await shot('section')
} finally {
  await browser?.close()
  await server?.close()
  rmSync(outDir, { recursive: true, force: true })
}
