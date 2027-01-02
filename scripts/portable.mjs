// Bundle Vite's output as a double-clickable HTML file with no network requests.
import { gzipSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'

import { build } from 'vite'

// Build the single desktop entry in memory. Serving the split production
// bundle from file: would need module fetches and an HTTP origin.
const { output } = await build({
  mode: 'portable',
  build: { write: false, copyPublicDir: false },
  logLevel: 'error',
})
const files = new Map(output.map((item) => ['/' + item.fileName, Buffer.from(item.code ?? item.source)]))
if (output.filter((file) => file.type === 'chunk').length !== 1)
  throw new Error('The offline game must have exactly one script')
const load = (path) => files.get(path) ?? readFileSync('dist' + path)
const embedded = (path, type) => 'data:' + type + ';base64,' + load(path).toString('base64')
// Keep the models out of the JS parser and the data URL loader.
const model = gzipSync(load('/aurelia.glb')).toString('base64')
const traffic = load('/traffic.bin').toString('base64')
const rifle = gzipSync(load('/rifle.glb')).toString('base64')
const equipment = gzipSync(load('/equipment.glb')).toString('base64')
const propulsion = gzipSync(load('/propulsion.glb')).toString('base64')
const bathyscaphe = gzipSync(load('/bathyscaphe.glb')).toString('base64')
const consignments = gzipSync(load('/consignments.glb')).toString('base64')
const page = load('/index.html')
  .toString()
  .replace('</body>', '<!--\n' + load('/astronomy-license.txt') + load('/sky-credits.txt') + '-->\n</body>')
  .replaceAll('/mark.svg', embedded('/mark.svg', 'image/svg+xml'))
  .replace(/<link rel="stylesheet"[^>]+href="([^"]+)">/, (_, path) => {
    const css = load(path)
      .toString()
      .replace(/\/assets\/[\w.-]+\.woff2/g, (file) => embedded(file, 'font/woff2'))
    return '<style>' + css + '</style>'
  })
  .replace(/<script type="module"[^>]+src="([^"]+)"><\/script>/, (_, path) => {
    const js = load(path)
      .toString()
      .replaceAll('/mark.svg', embedded('/mark.svg', 'image/svg+xml'))
      .replaceAll('/deck.json', embedded('/deck.json', 'application/json'))
      .replaceAll('/stars.json', embedded('/stars.json', 'application/json'))
      .replaceAll('/relief.bin', embedded('/relief.bin', 'application/octet-stream'))
      .replaceAll('/shingle.webp', embedded('/shingle.webp', 'image/webp'))
      .replaceAll('/groves.webp', embedded('/groves.webp', 'image/webp'))
      .replaceAll('/pasture.webp', embedded('/pasture.webp', 'image/webp'))
      .replaceAll('/moon.jpg', embedded('/moon.jpg', 'image/jpeg'))
      .replaceAll('/clouds.jpg', embedded('/clouds.jpg', 'image/jpeg'))
      .replaceAll('/alps.jpg', embedded('/alps.jpg', 'image/jpeg'))
      .replace(/\/audio\/(lookout|rifle|siren|engine|wind|frame|footsteps|relay-on|relay-off|rail|yard|airfield|impact-ground|impact-ridge|impact-water|release|canopy|crate)\.mp3/g, (file) => embedded(file, 'audio/mpeg'))
      .replace(/<\/script/gi, '<\\/script')
    return '<script id="model-gzip" type="application/octet-stream">' + model +
      '</script><script id="traffic-gzip" type="application/octet-stream">' + traffic +
      '</script><script id="rifle-gzip" type="application/octet-stream">' + rifle +
      '</script><script id="equipment-gzip" type="application/octet-stream">' + equipment +
      '</script><script id="propulsion-gzip" type="application/octet-stream">' + propulsion +
      '</script><script id="bathyscaphe-gzip" type="application/octet-stream">' + bathyscaphe +
      '</script><script id="consignments-gzip" type="application/octet-stream">' + consignments +
      '</script><script type="module">' + js + '</script>'
  })
writeFileSync('dist/Aurelia.html', page)
