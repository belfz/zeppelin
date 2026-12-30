import * as T from 'three'
import { bench, brass, enamel, steel, ivory } from '../hardware.js'
import { fitted, indication } from './boreas.js'
import { deg } from '../route.js'

const bronze = 0x87512c,
  black = 0x14191c
const glass = () =>
  new T.MeshPhysicalMaterial({
    transparent: true,
    depthWrite: false,
    roughness: 0.13,
    metalness: 0.18,
    color: 0xb8dae3,
    opacity: 0.18,
    clearcoat: 1,
    clearcoatRoughness: 0.07,
  })
function printFace(name, helm) {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const p = c.getContext('2d')
  p.translate(256, 256)
  const ink = helm ? '#ffe5ac' : '#211f18'
  const finish = p.createRadialGradient(-20, 11, 45, 0, 0, 260)
  finish.addColorStop(0, helm ? '#244245' : '#fff4d0')
  finish.addColorStop(0.83, helm ? '#142d33' : '#edd5a1')
  finish.addColorStop(1, helm ? '#060f12' : '#a47c47')
  p.fillStyle = finish
  p.fillRect(-256, -256, 512, 512)
  p.fillStyle = ink
  p.strokeStyle = ink
  p.textAlign = 'center'
  for (const [a, b, col] of [
    [-120, -96, '#c34f29'],
    [96, 120, '#c34f29'],
    [-34, 34, helm ? '#61c4ac' : '#056854'],
  ]) {
    p.beginPath()
    p.strokeStyle = col
    p.arc(0, 0, 221, (a - 90) * deg, (b - 90) * deg)
    p.lineWidth = 11
    p.stroke()
  }
  for (let i = -20; i <= 20; i++) {
    p.save()
    p.rotate(i * 6 * deg)
    p.fillRect(i % 4 ? -1.5 : -3, -213, i % 4 ? 3 : 6, i % 4 ? 15 : 32)
    p.restore()
  }
  p.font = 'bold 34px Georgia,serif'
  for (let j = -2; j <= 2; j++) {
    const t = j * 60 * deg
    p.fillText(Math.abs(50 * j), 149 * Math.sin(t), -149 * Math.cos(t) + 11)
  }
  p.font = 'bold 26px Georgia,serif'
  p.fillText(name, 0, 114)
  p.font = '24px Georgia,serif'
  p.fillText(helm ? 'L   ◇   R' : '−   %   +', 0, 153)
  p.fillRect(-69, 172, 138, 2)
  p.font = 'bold 15px Georgia,serif'
  p.fillText('B O R E A S', 0, 204)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshBasicMaterial({ map, color: 0xdfdbcb, toneMapped: false })
}
function dial(body, chassis, x, helm, lens) {
  const y = 0.035
  chassis.disc(x, y, 0.069, 0.104, 0.028, bronze, 'alloy', 48)
  chassis.disc(x, y, 0.084, 0.098, 0.021, black, 'paint', 48)
  chassis.ring([x, y, 0.089], 0.096, 0.006, brass)
  chassis.ring([x, y, 0.099], 0.087, 0.0023, ivory)
  const face = new T.Mesh(new T.CircleGeometry(0.0875, 56), printFace(helm ? 'RUDDER' : 'THRUST', helm))
  face.position.set(x, y, 0.095)
  const dome = new T.Mesh(new T.SphereGeometry(0.089, 36, 13, 0, 2 * Math.PI, 0, Math.PI * 0.5), lens)
  dome.geometry.scale(1, 0.12, 1).rotateX(Math.PI * 0.5)
  dome.position.set(x, y, 0.103)
  const pointer = bench(helm ? 'Boreas course' : 'Boreas thrust')
  const colour = helm ? 0xffbe5b : 0x9e2619
  pointer.rod([0, -0.021, 0], [0, 0.077, 0], 0.0027, colour, 'paint', 8)
  pointer.disc(0, -0.018, 0, 0.0053, 0.002, colour)
  pointer.disc(0, 0, 0, 0.011, 0.006, black)
  pointer.disc(0, 0, 0.004, 0.0065, 0.004, brass)
  const arm = pointer.finish()
  arm.position.set(x, y, 0.099)
  body.add(face, arm, dome)
  return arm
}

// A glazed centrifugal rotor, driven from the engagement spindle.
function governor(body, chassis, lens) {
  const base = 0.168
  const wheel = bench('Boreas governor')
  for (const side of [-1, 1]) {
    const y = base + 0.052 + side * 0.048
    chassis.rod([0, y - 0.007, 0], [0, y + 0.007, 0], 0.078, bronze, 'alloy', 36)
    chassis.rod([0, y - 0.002, 0], [0, y + 0.002, 0], 0.079, brass, 'alloy', 36)
    wheel.rod([0, side * 0.039, 0], [0, side * 0.022, 0], 0.013, steel)
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2
      const x = Math.cos(a) * 0.047,
        z = Math.sin(a) * 0.047
      wheel.rod([0, side * 0.032, 0], [x, 0, z], 0.0032, brass)
      if (side > 0) wheel.cap([x, 0, z], 0.011, brass, 'alloy')
    }
  }
  chassis.cap([0, base + 0.102, 0], 0.018, brass, 'alloy')
  wheel.rod([0, -0.047, 0], [0, 0.047, 0], 0.006, black)
  wheel.rod([0, -0.006, 0], [0, 0.006, 0], 0.038, steel, 'alloy', 24)
  const cylinder = new T.Mesh(new T.CylinderGeometry(0.069, 0.069, 0.087, 40, 1, true), lens)
  const spindle = wheel.finish()
  spindle.position.y = cylinder.position.y = base + 0.052
  for (const side of [-1, 1]) {
    for (const z of [-0.041, 0.041])
      chassis.rod([side * 0.057, base, z], [side * 0.057, base + 0.1, z], 0.0034, steel)
  }
  body.add(cylinder, spindle)
  return spindle
}

function build(world) {
  const panel = new T.Group()
  panel.name = 'Helm_Boreas'
  // On the starboard sill, aft of the voice pipe. Keep the centre
  // window and both wheel rims clear from the captain's eye.
  panel.position.set(40.76 - 125, world.nav.bridge.floor + 1.53, -1.252)
  panel.rotation.y = 1.016
  const work = bench('Boreas case')
  const lens = glass()
  work.box([0, 0, -0.004], [0.503, 0.334, 0.124], enamel, 'paint', 0.029)
  work.box([0, 0, 0.053], [0.498, 0.327, 0.019], brass, 'alloy', 0.024)
  work.box([0, 0, 0.063], [0.481, 0.307, 0.009], 0x143534, 'paint', 0.021)
  for (const side of [-1, 1]) {
    for (const edge of [-1, 1]) {
      const x = side * 0.224,
        y = edge * 0.135
      work.disc(x, y, 0.07, 0.009, 0.006, brass)
      work.box([x, y, 0.074], [0.012, 0.002, 0.0015], black, 'grip', 0, [0, 0, side * 0.4])
    }
    work.rod([side * 0.248, 0.022, 0], [side * 0.268, 0.022, 0], 0.038, brass, 'alloy', 24)
    work.box([side * 0.261, -0.094, 0], [0.012, 0.287, 0.05], bronze, 'alloy', 0.005)
    work.disc(side * 0.26, -0.182, 0.026, 0.008, 0.004, brass)
  }
  work.rod([-0.267, -0.235, 0], [0.267, -0.235, 0], 0.017, brass)
  // Two inclined stays tie into the rail. All distances in metres.
  for (const x of [-0.102, 0.102]) {
    const foot = new T.Vector3(40.72 + x * 2 - 125, world.nav.bridge.floor + 0.793, -1.39 - x * 0.38)
    const p = panel.worldToLocal(foot)
    const pt = (q) => [p.x, p.y + q, p.z]
    work.rod(pt(-0.045), pt(0.004), 0.044, bronze, 'alloy', 24)
    work.rod(pt(-0.002), pt(0.01), 0.035, brass, 'alloy', 24)
    work.rod(pt(0), [x, -0.235, 0], 0.016, brass)
    work.rod(pt(0), [x * 0.22, -0.235, 0], 0.007, steel)
    work.cap([x, -0.235, 0], 0.024, bronze)
  }
  const course = dial(panel, work, 0.116, true, lens)
  const power = dial(panel, work, -0.116, false, lens)
  const spindle = governor(panel, work, lens)
  // Guarded switch, ivory ball grip and a pair of quadrant stops.
  const lever = bench('Boreas clutch')
  for (const side of [-1, 1]) {
    work.box([side * 0.027, -0.094, 0.083], [0.012, 0.074, 0.032], bronze, 'alloy', 0.005)
    work.disc(side * 0.027, -0.094, 0.1, 0.005, 0.008, steel)
    lever.rod([0, 0, 0], [side * 0.024, 0, 0], 0.01, brass)
  }
  lever.rod([0, 0, 0], [0, 0, 0.121], 0.008, steel)
  lever.rod([0, 0, 0.076], [0, 0, 0.115], 0.014, brass)
  lever.cap([0, 0, 0.125], 0.031, 0x9f2814, 'grip')
  lever.disc(0, 0, 0.154, 0.013, 0.004, ivory)
  const handle = lever.finish()
  handle.name = 'Boreas lever'
  handle.position.set(0, -0.094, 0.091)
  work.ring([-0.169, -0.102, 0.074], 0.023, 0.006, brass)
  const lamp = new T.Mesh(
    new T.SphereGeometry(0.023, 20, 12),
    new T.MeshBasicMaterial({ toneMapped: false }),
  )
  lamp.position.set(-0.169, -0.102, 0.073)
  const badge = bench('Boreas second stage')
  for (const x of [0.139, 0.173]) {
    work.box([x, -0.103, 0.069], [0.018, 0.048, 0.004], black, 'grip')
    const stripe = x === 0.139 ? work : badge
    stripe.box([x, -0.103, 0.072], [0.014, 0.045, 0.006], brass, 'alloy', 0.002)
  }
  const grade = badge.finish()
  panel.add(work.finish(), handle, lamp, grade)
  world.deckLighting.prepare(panel)
  // The lens and off-white faces catch the window even in a dim cabin.
  panel.traverse((n) => {
    if (n.material?.vertexColors) {
      n.material.emissive.setHex(0x261e10)
      n.material.emissiveIntensity = 0.85
    }
  })
  let lastTime,
    angle = 0
  function draw(r, p) {
    const target = p.target ? 1 : 0
    const dt = r.realSeconds - lastTime
    angle = lastTime !== undefined ? T.MathUtils.lerp(angle, target, 1 - Math.exp(-dt * 20)) : target
    handle.rotation.x = 0.635 - angle * 1.27
    power.rotation.z = -p.thrust * 120 * deg
    course.rotation.z = -p.helm * 120 * deg
    lamp.material.color.setHex(
      p.state === 'At limit'
        ? 0xff6330
        : p.state === 'Correcting'
          ? 0xffd865
          : p.target
            ? 0x5fffd7
            : 0x293f3c,
    )
    if (p.target && dt > 0)
      spindle.rotation.y = (spindle.rotation.y + dt * (6 + p.effort * 11)) % (2 * Math.PI)
    grade.visible = p.grade.name === 'Mk II'
    lastTime = r.realSeconds
  }
  return {
    panel,
    handle,
    draw,
    hide() {
      panel.removeFromParent()
      lastTime = undefined
    },
  }
}

export function binnacle(world, canvas, camera, available, toggle) {
  let art
  const ray = new T.Raycaster(),
    point = new T.Vector2()
  function hit(e) {
    if (!art?.panel.parent || !available()) return false
    const rect = canvas.getBoundingClientRect()
    point.set(
      ((e.clientX - rect.left) * 2) / rect.width - 1,
      1 - ((e.clientY - rect.top) * 2) / rect.height,
    )
    ray.setFromCamera(point, camera)
    return ray.intersectObject(art.handle, true).length > 0
  }
  canvas.addEventListener('pointermove', (e) => canvas.classList.toggle('at-clutch', hit(e)))
  // Consume the same click that would otherwise enter mouse look.
  // The lever moves when operated, so only hit-test it once.
  canvas.addEventListener(
    'click',
    (e) => {
      if (e.button !== 0 || !hit(e)) return
      e.preventDefault()
      e.stopImmediatePropagation()
      toggle()
    },
    true,
  )
  return (r, visible) => {
    if (!fitted(r) || !visible) {
      if (art?.panel.parent) {
        art.hide()
        canvas.classList.remove('at-clutch')
      }
      return
    }
    if (!art) art = build(world)
    if (!art.panel.parent) world.ship.add(art.panel)
    art.draw(r, indication(r))
  }
}
