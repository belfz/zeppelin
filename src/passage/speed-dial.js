import { CanvasTexture, Mesh } from 'three'
import { deg, route } from './route.js'

// Same 512 px transfer, ivory ink and 270° sweep as helm_prints.py.
// The open green V marks cruise. The vermilion band starts at full power
// for the fitted drive, including its fractional km/h.
function engrave(texture, limit) {
  const ctx = texture.image.getContext('2d')
  const angle = (speed) => (speed / 200 - 0.5) * 270 * deg
  const ivory = '#fff0c8'
  function arc(radius, thickness, ink, start = 0, end = 2 * Math.PI) {
    ctx.beginPath()
    ctx.arc(0, 0, radius, start, end)
    ctx.strokeStyle = ink
    ctx.lineWidth = thickness
    ctx.stroke()
  }
  function text(value, x, y, size) {
    ctx.font = 'bold ' + size + 'px Arial, sans-serif'
    ctx.fillStyle = ivory
    // Tuck the three-digit figures inside the longest graduations.
    ctx.fillText(value, x, y, value >= 100 ? 52 : 150)
  }
  ctx.save()
  ctx.fillStyle = '#132328'
  ctx.fillRect(0, 0, 512, 512)
  ctx.translate(256, 256)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const r of [226, 233]) arc(r, 3, ivory)
  for (let speed = 0; speed <= 200; speed += 5) {
    const major = speed % 25 === 0
    const a = angle(speed)
    ctx.save()
    ctx.rotate(a)
    ctx.fillStyle = ivory
    ctx.fillRect(major ? -3 : -1.5, -222, major ? 6 : 3, major ? 34 : 15)
    ctx.restore()
    if (major) text(speed, 154 * Math.sin(a), -154 * Math.cos(a), 39)
  }
  text('km/h', 0, 91, 35)
  text('LZ 131', 0, 137, 21)
  const red = '#ff714d'
  arc(229.5, 10, red, angle(limit) - Math.PI / 2, angle(200) - Math.PI / 2)
  ctx.save()
  ctx.rotate(angle(limit))
  ctx.beginPath()
  ctx.moveTo(-10, -224)
  ctx.lineTo(0, -190)
  ctx.lineTo(10, -224)
  ctx.fillStyle = red
  ctx.fill()
  ctx.restore()
  ctx.rotate(angle(route.cruise * 3.6))
  ctx.beginPath()
  ctx.moveTo(-10, -221)
  ctx.lineTo(0, -193)
  ctx.lineTo(10, -221)
  ctx.strokeStyle = '#77e2c3'
  ctx.lineWidth = 6
  ctx.stroke()
  ctx.restore()
  texture.needsUpdate = true
}

function fit(prints) {
  // All six fixed transfers share one indexed mesh. Extract only tile 1,
  // using its original vertices so the face still sits exactly beneath
  // the existing hand and crystal. Keep the shared atlas untouched.
  const stock = prints.geometry
  const uv = stock.attributes.uv
  const face = [],
    others = []
  for (let i = 0; i < stock.index.count; i += 3) {
    const j = stock.index.getX(i)
    const target = Math.floor(uv.getX(j) * 4) === 1 && uv.getY(j) < 0.25 ? face : others
    target.push(j, stock.index.getX(i + 1), stock.index.getX(i + 2))
  }
  if (!face.length) throw Error('Airspeed transfer missing from helm')
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const texture = new CanvasTexture(canvas)
  const source = prints.material
  texture.colorSpace = source.map.colorSpace
  texture.anisotropy = source.map.anisotropy
  texture.flipY = false
  texture.repeat.set(4, 4)
  texture.offset.x = -1
  const material = source.clone()
  material.map = texture
  // Material.clone omits the native helm lighting hooks. Keep the
  // airspeed card under the same hooded lamp and instrument dimmer.
  material.defines = { ...source.defines }
  material.onBeforeCompile = source.onBeforeCompile
  material.customProgramCacheKey = source.customProgramCacheKey

  const card = new Mesh(stock.clone().setIndex(face), material)
  card.name = 'Helm_airspeed_200'
  card.layers.mask = prints.layers.mask
  prints.geometry = stock.clone().setIndex(others)
  prints.add(card)
  return {
    texture,
    remove() {
      card.removeFromParent()
      prints.geometry.dispose()
      prints.geometry = stock
      card.geometry.dispose()
      material.dispose()
      texture.dispose()
    },
  }
}

// Construct once per bridgeRig. The returned full scale is also the divisor
// for the existing airspeed needle. Calling without a limit restores stock.
export function speedDial(ship) {
  const panel = ship.getObjectByName('Helm_consoles_and_binnacles')
  const prints = panel?.children.find((node) => node.material?.name === 'Navigation transfers')
  let installed, current
  return (limit = 0) => {
    if (!(limit > 160)) {
      installed?.remove()
      installed = current = undefined
      return 160
    }
    // The control-only rig used for flight checks omits all static meshes.
    if (prints && limit !== current) {
      installed ??= fit(prints)
      engrave(installed.texture, limit)
      current = limit
    }
    return 200
  }
}
