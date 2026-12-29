// Bundle Vite's output as a double-clickable HTML file with no network requests.
import { gzipSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'

const load = (path) => readFileSync('dist' + path)
const embedded = (path, type) => 'data:' + type + ';base64,' + load(path).toString('base64')
// Keep the large binary out of the JS parser and the data URL loader.
const model = gzipSync(load('/aurelia.glb')).toString('base64')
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
      .replaceAll('/deck.json', embedded('/deck.json', 'application/json'))
      .replaceAll('/stars.json', embedded('/stars.json', 'application/json'))
      .replaceAll('/relief.bin', embedded('/relief.bin', 'application/octet-stream'))
      .replaceAll('/moon.jpg', embedded('/moon.jpg', 'image/jpeg'))
      .replaceAll('/clouds.jpg', embedded('/clouds.jpg', 'image/jpeg'))
      .replaceAll('/alps.jpg', embedded('/alps.jpg', 'image/jpeg'))
      .replace(/\/audio\/(lookout|siren|engine|wind|frame|relay-on|relay-off|rail|yard|impact-ground|impact-ridge|impact-water)\.mp3/g, (file) => embedded(file, 'audio/mpeg'))
      .replace(/<\/script/gi, '<\\/script')
    return '<script id="model-gzip" type="application/octet-stream">' + model +
      '</script><script type="module">' + js + '</script>'
  })
writeFileSync('dist/Aurelia.html', page)
