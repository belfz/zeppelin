import * as T from 'three'
import { bench, brass, steel, ebony, enamel, ivory, red } from './hardware.js'
import { progress } from './gyropilot.js'
import { clamp } from './route.js'

const brassEdge = 0xffcb76,
  ceramic = 0xd8c9a6,
  patina = 0x254244
const TAU = 2 * Math.PI
const arc = (v) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(v, 0, 1))
export const panel = { x: 56, y: 1.94, height: 1.54 }

// A millimetre-scale instrument print. The face is lit from behind, like
// the engraved bridge instruments. Its needle and spindle are solid parts.
function print(width, height, paint) {
  const page = document.createElement('canvas')
  page.width = width
  page.height = height
  const c = page.getContext('2d')
  paint(c)
  const map = new T.CanvasTexture(page)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
function scale(c) {
  c.translate(256, 256)
  const g = c.createRadialGradient(0, 0, 66, 0, -13, 255)
  g.addColorStop(0, '#ffecbc')
  g.addColorStop(0.83, '#e1cd9e')
  g.addColorStop(1, '#70513b')
  c.fillStyle = g
  c.fillRect(-256, -256, 512, 512)
  c.fillStyle = '#242624'
  c.textAlign = 'center'
  c.font = '600 55px Georgia'
  c.fillText('V', 0, 45)
  c.font = 'bold 31px sans-serif'
  for (let i = 0; i <= 30; i++) {
    c.save()
    c.translate(0, 115)
    c.rotate((i / 30 - 0.5) * 1.78)
    c.fillStyle = i >= 27 ? '#ac3d29' : '#242624'
    c.fillRect(-2, -281, 4, i % 5 ? 16 : 34)
    if (i % 5 === 0) c.fillText(String(i), 0, -290)
    c.restore()
  }
  c.strokeStyle = '#704c2d'
  c.lineWidth = 3
  c.beginPath()
  c.arc(0, 115, 280, -Math.PI / 2 - 0.89, -Math.PI / 2 + 0.89)
  c.stroke()
  c.beginPath()
  c.arc(0, 115, 269, -1.14, -0.96)
  c.lineWidth = 10
  c.strokeStyle = '#3d7548'
  c.stroke()
}
export const voltmeterScale = () => print(512, 512, scale)
function badge(c) {
  c.fillStyle = '#181e1c'
  c.fillRect(0, 0, 768, 128)
  c.strokeStyle = c.fillStyle = '#deb77d'
  c.lineWidth = 3
  c.strokeRect(10, 10, 748, 108)
  c.font = 'bold 66px Georgia'
  c.textAlign = 'center'
  c.fillText('G Y R O P I L O T', 384, 88)
}
function plate(g, w, h, texture, p) {
  const geom = h ? new T.PlaneGeometry(w, h) : new T.CircleGeometry(w, 56)
  const m = new T.MeshBasicMaterial({ map: texture, toneMapped: false })
  const obj = new T.Mesh(geom, m)
  obj.position.set(...p)
  g.add(obj)
  return obj
}
function screw(j, x, y, z, size = 0.011) {
  j.disc(x, y, z, size, 0.007, brass)
  j.box([x, y, z + 0.0039], [0.0019, size * 1.54, 0.001], ebony, 'grip', 0, [0, 0, x * 56 + y * 32])
}
function mounts(j, x) {
  j.box([x, -0.018, 0.142], [0.125, 0.46, 0.032], ebony, 'grip', 0.01)
  j.box([x, -0.018, 0.163], [0.111, 0.44, 0.037], ceramic, 'paint', 0.012)
  for (const s of [-1, 1]) {
    const y = s * 0.135 - 0.018
    j.box([x, y, 0.185], [0.089, 0.066, 0.023], brass, 'alloy', 0.006)
    for (const dx of [-0.035, 0.035]) {
      j.box([x + dx, y, 0.211], [0.009, 0.055, 0.061], brassEdge, 'alloy', 0.004)
      j.rod([x + dx, y - 0.029, 0.241], [x + dx, y + 0.029, 0.241], 0.006, brass)
    }
    screw(j, x, y + s * 0.061, 0.183, 0.008)
    for (let i = 0; i < 3; i++)
      j.box([x, s * (0.064 + 0.011 * i) - 0.018, 0.184], [0.1, 0.005, 0.009], ivory, 'paint', 0.002)
  }
}
function cartridge(name, burnt) {
  const j = bench('Cargo_gyro_' + name)
  j.rod([0, -0.116, 0], [0, 0.116, 0], 0.028, burnt ? 0x44332c : ivory, 'paint', 26)
  // Fine copper continuity strip on the porcelain. The spent link has
  // a charred gap between two blackened ends.
  for (const sign of [-1, 1]) {
    const y = 0.134 * sign
    j.rod([0, y - 0.029, 0], [0, y + 0.029, 0], 0.033, brassEdge, 'alloy', 26)
    for (const b of [-0.026, 0.018])
      j.rod([0, y + b, 0], [0, y + b + 0.005, 0], 0.0345, brass, 'alloy', 26)
    j.rod(
      [0, 0.106 * sign, 0.028],
      [0, (burnt ? 0.024 : 0) * sign, 0.028],
      0.0035,
      burnt ? 0x151210 : brass,
      'alloy',
    )
    j.rod([0, 0.092 * sign, 0], [0, 0.1 * sign, 0], 0.03, burnt ? 0x39211b : red, 'paint', 26)
  }
  if (burnt) j.disc(0, 0, 0.027, 0.014, 0.006, 0x170e0a, 'grip')
  return j.finish()
}
function boxArt() {
  const j = bench('Cargo_gyro_cabinet')
  const { box, rod, disc, ring } = j
  for (const y of [-0.27, 0.25]) {
    box([0, y, -0.074], [1.11, 0.07, 0.061], patina, 'paint', 0.009)
    box([0, y, -0.094], [0.19, 0.075, 0.156], steel, 'alloy', 0.006)
    for (const side of [-0.52, 0.52]) screw(j, side, y, -0.04, 0.015)
  }
  for (const s of [-1, 1]) {
    const x = s * 0.375
    rod([x, 0.312, 0], [x, 0.55, 0], 0.022, 0xbd693b)
    rod([x, 0.55, 0], [x * 0.11, 0.8, -0.086], 0.022, 0xbd693b)
    rod([x * 0.11, 0.8, -0.086], [x * 0.11, 2.77, -0.086], 0.022, 0xbd693b)
    for (const h of [0.366, 0.386, 0.421, 0.538]) rod([x, h, 0], [x, h + 0.019, 0], 0.03, brass)
    for (const h of [0.85, 1.56, 2.67])
      rod([x * 0.11, h, -0.086], [x * 0.11, h + 0.041, -0.086], 0.027, steel)
    rod([x * 0.11, -1.54, -0.086], [x * 0.11, -0.35, -0.086], 0.022, ebony)
  }
  box([0, 0, 0.025], [1.014, 0.732, 0.161], 0x121f20, 'paint', 0.03)
  box([0, 0, 0.042], [1.006, 0.723, 0.177], enamel, 'paint', 0.031)
  box([0, 0, 0.125], [0.969, 0.692, 0.016], brass, 'alloy', 0.008)
  box([0, 0, 0.132], [0.96, 0.68, 0.018], 0x173b40, 'paint', 0.008)
  for (const x of [-0.452, 0.452]) for (const y of [-0.308, 0.308]) screw(j, x, y, 0.144)
  for (const y of [-0.211, 0.211]) {
    rod([-0.499, y - 0.065, 0.102], [-0.499, y + 0.065, 0.102], 0.019, brass)
    for (const h of [-0.056, -0.004, 0.046])
      rod([-0.499, y + h, 0.102], [-0.499, y + h + 0.01, 0.102], 0.021, ebony)
  }
  // Voltmeter case, glass retaining ring and winding adjuster.
  const dx = -0.246,
    dy = 0.068
  disc(dx, dy, 0.164, 0.183, 0.057, ebony, 'grip', 56)
  disc(dx, dy, 0.196, 0.163, 0.019, brass, 'alloy', 56)
  ring([dx, dy, 0.212], 0.153, 0.012, brassEdge)
  ring([dx, dy, 0.217], 0.137, 0.006, ebony, 'paint')
  for (let i = 0; i < 4; i++) {
    const t = (TAU * (i + 0.5)) / 4
    screw(j, dx + 0.172 * Math.cos(t), dy + 0.172 * Math.sin(t), 0.194, 0.007)
  }
  disc(dx, dy - 0.059, 0.23, 0.015, 0.021, ebony, 'grip')
  screw(j, dx, dy - 0.059, 0.243, 0.007)
  box([dx, -0.187, 0.149], [0.354, 0.069, 0.021], brass, 'alloy', 0.004)
  for (const x of [dx - 0.161, dx + 0.161]) screw(j, x, -0.187, 0.162, 0.006)
  for (let i = -6; i <= 6; i++) {
    const x = dx + 0.025 * i
    box([x, -0.274, 0.143], [0.013, 0.051, 0.003], ebony, 'grip')
    box([x, -0.254, 0.147], [0.015, 0.013, 0.012], patina, 'paint', 0.005)
  }
  // Knife switch and ceramic stand-offs.
  const lx = 0.041
  box([lx, -0.028, 0.153], [0.169, 0.44, 0.024], ebony, 'grip', 0.01)
  box([lx, -0.028, 0.169], [0.15, 0.42, 0.025], ceramic, 'paint', 0.009)
  for (const x of [lx - 0.042, lx + 0.042]) {
    for (const y of [-0.168, 0.086]) {
      box([x, y, 0.204], [0.04, 0.087, 0.055], brass, 'alloy', 0.005)
      for (const s of [-1, 1])
        box([x + 0.014 * s, y, 0.233], [0.007, 0.06, 0.044], brassEdge, 'alloy', 0.003)
      screw(j, x, y + (y > 0 ? -0.029 : 0.029), 0.231, 0.007)
    }
    for (const y of [-0.222, 0.166]) screw(j, x, y, 0.184, 0.008)
    for (let i = 0; i < 6; i++)
      box([x, -0.067 + i * 0.015, 0.183], [0.059, 0.008, 0.014], ivory, 'paint', 0.003)
  }
  for (const x of [0.231, 0.38]) mounts(j, x)
  disc(lx, 0.263, 0.165, 0.062, 0.047, ebony, 'paint', 32)
  ring([lx, 0.263, 0.194], 0.05, 0.01, brass)
  for (const x of [0.228, 0.377])
    for (const s of [-1, 1]) {
      box([x, 0.27 + 0.012 * s, 0.149], [0.101, 0.006, 0.011], steel, 'alloy', 0.002)
      box([x, -0.29 + 0.012 * s, 0.149], [0.101, 0.006, 0.011], steel, 'alloy', 0.002)
    }
  // The work lamp is supplied upstream of the fault. The reflector
  // shields the filament from the captain looking into the gauge.
  for (const x of [lx - 0.135, lx + 0.135]) {
    box([x, 0.351, 0.159], [0.026, 0.061, 0.16], brass, 'alloy', 0.006)
    screw(j, x, 0.351, 0.24, 0.009)
  }
  box([lx, 0.392, 0.177], [0.344, 0.037, 0.19], enamel, 'paint', 0.011)
  box([lx, 0.378, 0.265], [0.341, 0.031, 0.013], brass, 'alloy', 0.005)
  const cabinet = j.finish()
  const filament = new T.Mesh(
    new T.CylinderGeometry(0.013, 0.013, 0.237, 16),
    new T.MeshBasicMaterial({ color: 0xffe6a8, toneMapped: false }),
  )
  filament.rotation.z = Math.PI / 2
  filament.position.set(lx, 0.364, 0.194)
  cabinet.add(filament)
  plate(cabinet, 0.135, 0, voltmeterScale(), [dx, dy, 0.217])
  plate(cabinet, 0.293, 0.051, print(768, 128, badge), [dx, -0.187, 0.16])
  const needle = bench('Cargo_gyro_volts')
  needle.box([0, 0.07, 0], [0.005, 0.177, 0.003], ebony, 'grip')
  needle.box([0, 0.129, 0.001], [0.006, 0.047, 0.003], red)
  const pointer = needle.finish()
  pointer.position.set(dx, dy - 0.059, 0.222)
  const k = bench('Cargo_gyro_isolator')
  k.rod([-0.077, 0, 0], [0.077, 0, 0], 0.012, brass)
  for (const x of [-0.042, 0.042]) {
    k.box([x, 0.128, 0], [0.019, 0.282, 0.018], brassEdge, 'alloy', 0.003)
    k.rod([x, 0.239, 0], [x, 0.239, 0.062], 0.008, steel)
  }
  k.rod([-0.071, 0.239, 0.066], [0.071, 0.239, 0.066], 0.021, ebony, 'grip', 22)
  for (const s of [-1, 1]) {
    k.rod([s * 0.066, 0.239, 0.066], [s * 0.078, 0.239, 0.066], 0.022, brass)
    k.cap([s * 0.077, 0.239, 0.066], 0.019, ebony, 'grip')
  }
  const lever = k.finish()
  lever.position.set(lx, -0.168, 0.24)
  const spent = cartridge('link', true),
    link = cartridge('fuse', false),
    spare = cartridge('spare', false)
  cabinet.add(lever, pointer, spent, link, spare)
  return { cabinet, pointer, lever, spent, link, spare }
}
function annunciator() {
  const a = bench('Helm_gyropilot_repeater')
  a.box([0, 0.014, 0], [0.136, 0.032, 0.136], ebony, 'paint', 0.008)
  a.rod([0, 0.022, 0], [0, 0.051, 0], 0.055, brass, 'alloy', 26)
  for (let i = 0; i < 6; i++) {
    const x = 0.051 * Math.cos((TAU * i) / 6),
      z = 0.051 * Math.sin((TAU * i) / 6)
    a.rod([x, 0.04, z], [x, 0.117, z], 0.0035, brass)
  }
  a.rod([0, 0.113, 0], [0, 0.123, 0], 0.055, brass, 'alloy', 26)
  a.rod([0, 0.12, 0], [0, 0.136, 0], 0.025, ebony, 'grip', 26)
  return a.finish()
}
function optics(cabinet, repeat) {
  const map = print(128, 128, (c) => {
    const radial = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    radial.addColorStop(0, '#fff')
    radial.addColorStop(0.29, '#ffe9cc47')
    radial.addColorStop(0.63, '#fff7e713')
    radial.addColorStop(1, '#fff0')
    c.fillStyle = radial
    c.fillRect(0, 0, 128, 128)
  })
  const mat = new T.MeshBasicMaterial({ toneMapped: false })
  const glow = new T.SpriteMaterial({
    map,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  })
  for (const [parent, pos] of [
    [repeat, [0, 0.08, 0]],
    [cabinet, [0.041, 0.263, 0.196]],
  ]) {
    const s = new T.Sprite(glow)
    s.scale.setScalar(0.43)
    s.position.set(...pos)
    if (parent === repeat) s.position.x += 0.052
    else s.position.z += 0.05
    const lens = new T.Mesh(new T.SphereGeometry(0.044, 24, 16), mat)
    lens.position.set(...pos)
    if (parent === repeat) lens.scale.y = 1.28
    parent.add(lens, s)
  }
  return (a, run, powered) => {
    // Fault indication stays on the fuseboard's emergency battery.
    if (!powered && a.gyro) {
      mat.color.setHex(0x17332d)
      glow.opacity = 0
      return
    }
    const pulse = 0.5 + 0.5 * Math.cos(run.realSeconds * 5.2)
    const power = a.gyro ? 0.56 : run.gyropilot.acknowledged ? 0.56 : 0.35 + 0.65 * pulse
    mat.color.setHex(a.gyro ? 0x69e2be : 0xff9a21).multiplyScalar(0.28 + 0.97 * power)
    glow.color.setHex(a.gyro ? 0x45e1ae : 0xff8616)
    glow.opacity = a.gyro ? 0.29 : power
  }
}
export function switchboardArt({ nav, ship, deckLighting }) {
  const { cabinet, pointer, lever, spent, link, spare } = boxArt(),
    repeat = annunciator()
  cabinet.position.set(panel.x - 125, nav.floor + panel.height, -panel.y)
  repeat.position.set(40.03 - 125, nav.bridge.floor + 1.608, 0.166)
  const indicator = optics(cabinet, repeat)
  for (const group of [cabinet, repeat]) deckLighting.prepare(group)
  // The fuseboard has a shielded battery lamp. A faint wash on the
  // exposed porcelain and brass keeps it legible with Forward switched off.
  cabinet.traverse((node) => {
    if (!node.isMesh || !node.material.vertexColors) return
    const rgb = node.geometry.getAttribute('color')
    const pos = node.geometry.getAttribute('position')
    const shade = new T.Color()
    const glow = new Float32Array(rgb.count * 3)
    for (let i = 0; i < rgb.count; i++) {
      const y = pos.getY(i) + (node.parent === cabinet ? 0 : node.parent.position.y)
      const x = pos.getX(i) + (node.parent === cabinet ? 0 : node.parent.position.x)
      const d = (x - 0.04) ** 2 + (y - 0.34) ** 2
      const gain = 0.038 + 0.18 / (1 + 14 * d)
      shade
        .fromBufferAttribute(rgb, i)
        .multiplyScalar(gain)
        .toArray(glow, 3 * i)
    }
    node.geometry.setAttribute('bounce', new T.BufferAttribute(glow, 3))
    const material = node.material,
      compile = material.onBeforeCompile
    material.onBeforeCompile = (shader, renderer) => {
      compile.call(material, shader, renderer)
      shader.vertexShader =
        'attribute vec3 bounce; varying vec3 vBoardLight;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvBoardLight=bounce;',
        )
      shader.fragmentShader =
        'varying vec3 vBoardLight;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          'outgoingLight += vec3(1.,.80,.57)*vBoardLight;\n#include <opaque_fragment>',
        )
    }
    material.customProgramCacheKey = () => 'ship-inside-gyro'
  })
  const obstacle = { name: 'Gyropilot', x: panel.x, y: 1.84, width: 1.11, depth: 0.63, angle: 0 }
  function mount(on) {
    deckLighting.boardLamp.value = on
    if (!!cabinet.parent === on) return
    if (on) {
      nav.furniture = [...nav.furniture, obstacle]
      ship.add(cabinet, repeat)
    } else {
      nav.furniture = nav.furniture.filter((f) => f !== obstacle)
      ship.remove(cabinet, repeat)
    }
  }
  function update(run) {
    const part = run.gyropilot,
      stage = part.state,
      key = part.action?.key,
      p = progress(run)
    const rise =
      key === 'isolate'
        ? arc(p)
        : key === 'restore'
          ? 1 - arc(p)
          : Number(stage === 'isolated' || stage === 'replaced')
    lever.rotation.x = rise * 1.57
    pointer.rotation.z = 0.89 - (run.ship.gyro ? 1.424 + 0.004 * Math.sin(10 * run.realSeconds) : 0)
    const t = key === 'replace' ? p : part.used
    spent.visible = stage !== 'healthy' && t < 0.42
    const remove = arc(t / 0.42)
    spent.position.set(0.231, -0.018 - 0.32 * remove, 0.22 + 0.105 * arc(t / 0.16))
    spent.scale.setScalar(1 - arc((t - 0.31) / 0.11))
    link.visible = stage === 'healthy'
    link.position.set(0.231, -0.018, 0.22)
    const slide = arc((t - 0.38) / 0.62),
      bow = Math.sin(Math.PI * slide)
    spare.position.set(0.38 - 0.149 * slide, -0.018 + 0.056 * bow, 0.22 + 0.141 * Math.pow(bow, 0.63))
    spare.rotation.z = -bow * 0.23
    // Both status lenses are fed before the bridge dimmer.
    indicator(run.ship, run, deckLighting.circuits.supplied('instruments'))
  }
  return { mount, update }
}
