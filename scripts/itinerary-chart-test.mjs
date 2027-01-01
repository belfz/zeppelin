import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'

// Use the browser's real canvas text metrics and the offline relief survey.
const dir = 'artifacts/lounge/itinerary-chart'
mkdirSync(dir, { recursive: true })
const server = await createServer({
  configFile: false,
  server: { host: '127.0.0.1', port: 0, open: false },
  logLevel: 'error',
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({ channel: existsSync(chromium.executablePath()) ? 'chromium' : 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1080, height: 756 } })
  await page.route('**/chart.html', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<body style="margin:0"><canvas>' }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'chart.html')
  await page.evaluate(async () => {
    const { regionalChart } = await import('/src/passage/chart.js')
    const { journeys } = await import('/src/passage/itinerary.js')
    const { outposts } = await import('/src/passage/drop/outposts.js')
    const { readRelief } = await import('/src/passage/relief.js')
    const raw = (await fetch('/relief.bin')).body.pipeThrough(new DecompressionStream('gzip'))
    const chart = regionalChart(readRelief(new Uint8Array(await new Response(raw).arrayBuffer())))
    const prototype = CanvasRenderingContext2D.prototype
    const { fillText, setLineDash } = prototype
    const labels = []
    let dashed
    prototype.fillText = function (name, ...args) {
      if (name !== 'Wind') labels.push(String(name))
      return fillText.call(this, name, ...args)
    }
    prototype.setLineDash = function (segments) {
      if (segments.length) dashed = true
      return setLineDash.call(this, segments)
    }
    window.draw = ([names, next = 1, options = {}]) => {
      const stops = names.map((port) => (outposts[port] ? { site: outposts[port].site } : { port }))
      const route = { stops }
      const path = journeys(route)[next - 1]
      labels.length = 0
      dashed = false
      chart(document.querySelector('canvas'), path, {
        route, next, wind: { s: 2, t: 4 }, site: stops[next].site, ...options,
      })
      return { labels, dashed }
    }
  })
  const draw = (...args) => page.evaluate((args) => window.draw(args), args)
  const proof = (name) => page.screenshot({ path: dir + '/' + name + '.png' })
  const relay = ['seeburg', 'falkenau', 'valdora']
  const first = await draw(relay)
  assert.ok(first.dashed)
  assert.deepEqual(first.labels.filter((s) => /^\d+$/.test(s)).sort(), ['1', '2', '3'])
  await proof('relay')
  // Moving overlays must not reprint the surveyed route.
  const ship = { s: 0, t: 0, heading: 87 }
  assert.deepEqual((await draw(relay, 1, { ship })).labels, [])
  const repeated = await draw([...relay.slice(0, 2), 'seeburg'])
  assert.equal(repeated.labels.filter((s) => s === 'Seeburg').length, 1)
  assert.ok(repeated.labels.includes('3'))
  await proof('return')
  await draw(relay, 2)
  await proof('relay-second')
  const mixed = await draw(['valdora', 'falkenau', 'valley', 'seeburg'])
  assert.ok(mixed.labels.includes('Auenhof'))
  await proof('future-field')
  const fields = await draw(['seeburg', 'valley', 'valdora', 'alpine', 'seeburg'])
  assert.ok(fields.labels.includes('Auenhof') && fields.labels.includes('Lindenpass'))
  await proof('two-fields')
  const circuit = ['seeburg', 'valley', 'valdora', 'seeburg']
  const field = await draw(circuit, 1, { ship, compact: true })
  assert.ok(field.labels.includes('Auenhof') && field.labels.includes('4'))
  await proof('field')
  const second = await draw(circuit, 2, { returning: true })
  assert.ok(second.labels.includes('2') && !second.labels.includes('1'))
  await proof('after-field')
  const last = await draw(circuit, 3)
  assert.equal(last.dashed, false)
  assert.ok(last.labels.includes('4') && !last.labels.includes('Auenhof'))
  await proof('last')
  const direct = await draw(circuit, 3, { route: null })
  assert.ok(!direct.dashed && !direct.labels.includes('4'))
  await proof('direct')
  // The same pair of masts can appear twice on one service. Only the
  // index changes when the captain loads a save at the later visit.
  const twice = ['seeburg', 'valdora', 'seeburg', 'valdora']
  assert.ok((await draw(twice)).dashed)
  const revisit = await draw(twice, 3)
  assert.ok(!revisit.dashed && revisit.labels.includes('4') && !revisit.labels.includes('2'))
  console.log('Itinerary chart, repeated visits, field handoff, cache and standalone route passed')
} finally {
  await browser?.close()
  await server.close()
}
