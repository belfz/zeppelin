// node scripts/market-art-review.mjs
// Pass --publish with Chromium to replace the two WebP sheets in docs.
// Add --bundles to inspect the hosted and portable builds in memory.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { passageBrowser } from './passage-browser.mjs'
import { catalogue, categories, itemById, unavailable } from '../src/passage/catalogue.js'
import { pictogram, sketch, wings } from '../src/passage/market-art.js'
import { marks } from '../src/passage/readings.js'

const publish = process.argv.includes('--publish')
const out = 'artifacts/lounge/market-art'
mkdirSync(out, { recursive: true })
if (publish) mkdirSync('docs/market/art', { recursive: true })

// This is an art proof. Show all the work, including hidden descendants.
// The badges exercise independent overlays and do not describe a save.
const badges = {
  fitted: '<path d="M3 8l3 3 7-7"/>',
  earlier: '<path d="M8 13V3M3 8l5-5 5 5"/>',
  closed: '<rect x="3" y="7" width="10" height="7" rx="1"/><path d="M5 7V5a3 3 0 0 1 6 0v2"/>',
  stock: '<path d="M3 8h10"/>',
  short: '<text x="8" y="13" text-anchor="middle" fill="currentColor" stroke="none" font-size="15">ℳ</text>',
  busy: '<path d="M6 4v8M10 4v8"/>',
}
const states = {
  'engine-1': 'earlier',
  'engine-2': 'fitted',
  'tank-1': 'fitted',
  'tank-2': 'short',
  albatross: 'closed',
  rifle: 'fitted',
  armour: 'busy',
  'armoured-frame': 'closed',
  'boreas-1': 'earlier',
  'boreas-2': 'fitted',
  sight: 'fitted',
  winch: 'stock',
  camera: 'stock',
  hydrogen: 'earlier',
  helium: 'fitted',
  'repair-kit': 'fitted',
}
function badge(status) {
  if (!status) return ''
  return `<i class="${status}"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor"
    stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${badges[status]}</svg></i>`
}

function tile({ id, name, art }) {
  const ring = ['kestrel', 'trim'].includes(id) ? ' ring' : ''
  const label = name.replace(' Mk ', '<br>Mk ')
  return `<div class="item"><div class="tile${ring}">${pictogram(art)}${badge(states[id])}</div>${label}</div>`
}

function board(mono) {
  const groups = Object.entries(categories).map(([key, title]) => {
    const row = catalogue
      .filter((part) => part.category === key)
      .map(tile)
      .join('')
    return `<h3>${title}</h3><div class="row">${row}</div>`
  })
  return `<article class="${mono ? 'mono' : ''}">
    <h2>${mono ? 'Greyscale' : 'Brass &amp; enamel'}</h2>${groups.join('')}
  </article>`
}

function header(title, caption) {
  return `<header>${wings}<h1>${title}</h1><span>${caption}</span></header>`
}

const tiles = `<section id="tiles">
  ${header('Equipment pictograms', '64 px tiles  ·  52 px illustrations')}
  <div class="pair">${board(false)}${board(true)}</div>
  <footer>
    <div>${badge('fitted')} Fitted</div><div>${badge('earlier')} Earlier grade</div>
    <div>${badge('closed')} Excluded</div><div>${badge('stock')} Out of stock</div>
    <div>${badge('short')} Short of funds</div><div>${badge('busy')} Order active</div>
    <div><i class="ring"></i> Keyboard focus</div>
    <div class="mystery"><div class="tile">${pictogram('?')}</div> Undiscovered</div>
  </footer>
</section>`

// The first row pairs the original gyrostats with the new nacelles and
// a planned instrument. Text and prices follow the same catalogue as play.
const examples = ['boreas-1', 'boreas-2', 'kestrel', 'albatross', 'camera']
function example(id) {
  const { art, name, price, notes, release } = itemById(id)
  const status = unavailable[release]
  return `<article class="paper">${sketch(art)}<b>${name}</b>
    <p>${notes}</p><small>${status || marks(price)}</small>
  </article>`
}
const others = catalogue.filter(({ id }) => !examples.includes(id))
const plates = `<section id="plates">
  ${header('Illustrated equipment catalogue', '236 px inspection plates')}
  <main>
    <h3 class="two">Grade change</h3><h3 class="two">Exclusive tuning kits</h3><h3>Out of stock</h3>
    ${examples.map(example).join('')}
    <h3 class="full">Workshop drawings</h3>
    ${others.map(({ art, name }) => `<article class="paper">${sketch(art)}<b>${name}</b></article>`).join('')}
  </main>
</section>`

const font = readFileSync('node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2')
const style = `<style>
@font-face { font-family: Manrope; src: url(data:font/woff2;base64,${font.toString('base64')}) }
* {box-sizing:border-box}
body {margin:0; font:600 14px/1.3 Manrope, sans-serif; color:#f9f0d7}
section {padding:24px 30px; width:max-content; background:radial-gradient(ellipse at 30% 0%, #1f3a43, #0d212b 84%)}
header, h3, footer, footer div {display:flex; align-items:center; gap:12px}
header {border-bottom:1px solid #bc9868; padding-bottom:16px; color:#f3ca86}
header span {margin-left:auto; font-size:16px}
.works-seal {width:75px}
h1, h2, h3 {margin:0; font:normal 30px Georgia,serif}
h2 {font-size:21px; margin-top:16px}
h3 {font:800 13px Manrope,sans-serif; text-transform:uppercase; letter-spacing:2px; color:#f3ca86; margin:9px 0}
h3::after {content:""; flex:1; height:1px; background:#ad936363}
.pair {display:flex; gap:38px}
.mono {filter:grayscale(1)}
.row {display:grid; grid-template-columns:repeat(8,88px)}
.item {font:650 12px/1.3 Manrope,sans-serif; text-align:center; text-wrap:balance; padding:0 6px; min-height:107px}
.tile {margin:0 auto 7px; width:64px; height:64px; border:1px solid #d5a85b; border-radius:11px; display:grid;
  place-items:center; position:relative; background:linear-gradient(143deg,#304c50,#193340 60%,#122938);
  box-shadow:inset 0 0 0 3px #0e222d, inset 0 0 0 4px #d4ae6e40, 0 3px 9px #060e1759}
.tile:has(i.fitted) {border-color:#9fe3ca; background:linear-gradient(150deg,#35685d,#1a4949 60%,#133741);
  box-shadow:inset 0 0 0 3px #103032, inset 0 0 0 4px #aaf2d370}
.tile:has(i.earlier,i.closed) {border-color:#bccdce; background:#243a40}
.tile:has(i.earlier,i.closed) .pictogram {opacity:.8}
.tile:has(i.stock,i.busy) {border-color:#ffbe98}
.pictogram {width:52px; height:52px}
i {display:grid; place-items:center; width:20px; height:20px; border-radius:50%; color:#122831; background:#9fe3ca;
  border:2px solid #15353e; font-style:normal}
i svg {width:14px; height:14px}
.tile i {position:absolute; top:-5px; right:-5px}
i.short {background:#ffdd96}
i.earlier,i.closed {background:#bccdce}
i.stock,i.busy {background:#ffbe98}
.ring {outline:2px solid #9af9ec; outline-offset:4px}
i.ring {border-radius:4px; background:transparent}
footer {gap:32px; border-top:1px solid #ad936363; padding-top:14px}
.mystery {margin-left:auto}
.mystery .tile {margin:0; border-color:#69848b; color:#c0c9bd}
main {display:grid; grid-template-columns:repeat(5,260px); gap:12px}
main h3 {margin:6px 0 0}
.two {grid-column:span 2}
.full {grid-column:1/-1}
.paper {padding:12px; display:flex; flex-direction:column; color:#183136; border-radius:6px; outline:1px solid #ac925a90;
  outline-offset:-5px; text-align:center; background:radial-gradient(ellipse at 70% 20%,#fff8e4,#f8ebce 61%,#ecd5ab)}
.etching {width:236px; display:block; margin-bottom:5px}
b {font:bold 18px/1.2 Georgia,serif}
p {margin:6px 4px 12px; line-height:1.45}
small {margin:auto 0 2px; padding-top:6px; border-top:1px solid #96794e99; color:#774221; font-size:14px}
</style>`

for (const draw of [pictogram, sketch]) {
  assert.throws(() => draw('missing-art'), RangeError)
  assert.equal(draw(null), draw('?'))
  assert.match(draw('?'), />\?<\/text>/)
  assert.doesNotMatch(draw('?'), /<defs|<use|<title|<image|<path|url\(/)
  const designs = catalogue.map(({ art }) => draw(art).replace(/plate-\d+-/g, ''))
  assert.equal(new Set(designs).size, catalogue.length, 'Two fittings share the same drawing')
}

const { browser, name } = await passageBrowser()
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  await page.context().setOffline(true)
  const second = catalogue.map(({ art }) => `<div>${sketch(art)}</div>`).join('')
  await page.setContent(`<!doctype html>${style}${tiles}${plates}<aside>${second}</aside>`)
  await page.evaluate(() => document.fonts.ready)
  const checks = await page.evaluate(async () => {
    const failures = []
    const ids = [...document.querySelectorAll('[id]')].map((node) => node.id)
    if (new Set(ids).size !== ids.length) failures.push('Duplicate SVG ID')
    const drawings = document.querySelectorAll('.pictogram,.etching')
    const badge = document.querySelector('.tile i').getBoundingClientRect()
    const frame = document.querySelector('.pictogram').getBoundingClientRect()
    const edge = (badge.left + badge.width / 2 - frame.left) / frame.width
    const top = (badge.top + badge.height / 2 - frame.top) / frame.height
    // At short window heights the 57px tile still carries the full badge.
    const radius = badge.width / 2 / 45
    for (const svg of drawings) {
      const label = svg.closest('.item, .paper')?.textContent.trim().replace(/\s+/g, ' ')
      if (svg.getAttribute('aria-hidden') !== 'true' || svg.querySelector('title,desc,[tabindex],a,image'))
        failures.push(label + ' exposes a label, focus stop or image')
      for (const ref of svg.innerHTML.matchAll(/(?:url\(#|href="#)([\w-]+)/g)) {
        if (document.getElementById(ref[1])?.ownerSVGElement !== svg)
          failures.push('Invalid paint or part ' + ref[1])
      }
      for (const text of svg.querySelectorAll('text')) {
        const { a, b, c, d } = text.getCTM()
        if (a * d - b * c < 0) failures.push(label + ' has mirrored lettering')
      }

      // Rotating a group also rotates its empty corners. Measure the actual
      // paint on a transparent margin instead of testing that bounding box.
      if (!svg.closest('aside, .mono')) {
        const proof = svg.cloneNode(true)
        const { x, y, width, height } = svg.viewBox.baseVal
        const canvas = document.createElement('canvas')
        canvas.width = width + 8
        canvas.height = height + 8
        proof.setAttribute('viewBox', [x - 4, y - 4, canvas.width, canvas.height].join(' '))
        const image = new Image()
        image.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(proof))
        await image.decode()
        const ctx = canvas.getContext('2d')
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
        const ink = () => ctx.getImageData(0, 0, canvas.width, canvas.height).data.some((v) => v > 30)
        if (!ink()) failures.push(label + ' has no ink')
        // Any tile may have a state mark in a different build.
        if (svg.matches('.pictogram')) {
          const pixels = ctx.getImageData(4, 4, width, height).data
          for (let i = 0; i < width * height; i++) {
            if (pixels[4 * i + 3] < 80) continue
            const dx = ((i % width) + 0.5) / width - edge
            const dy = (Math.floor(i / width) + 0.5) / height - top
            if (Math.hypot(dx, dy) < radius) {
              failures.push(label + ' collides with the badge')
              break
            }
          }
        }
        ctx.clearRect(4, 4, width, height)
        if (ink()) failures.push(label + ' spills outside its view box')
      }
    }
    for (const [selector, size] of [
      ['.tile', 64],
      ['.pictogram', 52],
      ['.etching', 236],
    ]) {
      for (const node of document.querySelectorAll(selector)) {
        if (node.getBoundingClientRect().width !== size) failures.push('Wrong size for ' + selector)
      }
    }
    return { failures, count: drawings.length }
  })
  assert.equal(checks.count, catalogue.length * 4 + 1)
  assert.deepEqual(checks.failures, [])
  assert.deepEqual(errors, [])

  for (const sheet of ['tiles', 'plates']) {
    const png = await page.locator('#' + sheet).screenshot({ path: `${out}/${name}-${sheet}.png` })
    if (!publish) continue
    const webp = await page.evaluate(async (data) => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + data
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      canvas.getContext('2d').drawImage(image, 0, 0)
      return canvas.toDataURL('image/webp', 0.82)
    }, png.toString('base64'))
    assert.match(webp, /^data:image\/webp;/)
    writeFileSync(`docs/market/art/${sheet}.webp`, Buffer.from(webp.split(',')[1], 'base64'))
  }
  console.log(
    `${catalogue.length} market drawings and pictograms checked twice, plus the mystery tile. Sheets in ${out}.`,
  )
} finally {
  await browser.close()
}

if (process.argv.includes('--bundles')) {
  const { build } = await import('vite')
  for (const mode of ['production', 'portable']) {
    const { output } = await build({ mode, build: { write: false, copyPublicDir: false }, logLevel: 'error' })
    const chunks = output.filter((file) => file.type === 'chunk')
    const parts = new Map(chunks.map((chunk) => [chunk.fileName, chunk]))
    // Trace only static imports. The hosted chooser may offer the full
    // desktop download without making it part of the viewer.
    function includesArt(entry) {
      const start = chunks.find((chunk) => chunk.moduleIds.some((id) => id.endsWith(entry)))
      assert.ok(start, 'No chunk for ' + entry)
      const graph = new Set([start])
      for (const chunk of graph) {
        if (chunk.moduleIds.some((id) => /\/market-(?:.*-)?(?:art|icons)\.js$/.test(id))) return true
        for (const name of chunk.imports) graph.add(parts.get(name))
      }
      return false
    }
    assert.ok(includesArt('/src/main.js'))
    if (mode === 'portable') assert.equal(chunks.length, 1)
    else {
      assert.ok(!includesArt('/src/entry.js'))
      assert.ok(!includesArt('/src/viewer/start.js'))
    }
  }
  console.log('Market art ships with the desktop and portable games. The chooser and viewer omit it.')
}
