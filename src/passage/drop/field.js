import * as T from 'three'
import { yardKit } from '../port-art.js'
import { countrysideLayer } from '../../visibility.js'

const brick = 0xa43f24,
  timber = 0x684433,
  cream = 0xf3dfa2,
  slate = 0x4a5355

function settlement(site, relief, uniforms) {
  const town = new T.Group()
  town.name = 'Parachute station · ' + site.name
  const { box, rod, lamp, finish } = yardKit(town, uniforms)
  const land = (x, z) => relief.elevation(site.s - x, site.t - z)
  const axis = new T.Vector3(1, 0, 0)
  for (let i = 0; i < 8; i++) {
    const x = ((i % 4) - 1.5) * 29 + ((i * 19) % 9)
    const z = 54 + Math.floor(i / 4) * 34 + ((i * 31) % 11)
    const y = land(x, z)
    const h = 6 + ((i * 7) % 5)
    box(x, y + h / 2 - 4, z, 18, h + 8, 12, i % 3 ? timber : cream)
    box(x, y - 2, z, 19, 7, 13, slate)
    for (const sign of [-1, 1]) {
      box(
        x,
        y + h - 1.2,
        z + sign * 3.5,
        21,
        0.78,
        8.35,
        i % 3 ? brick : slate,
        new T.Quaternion().setFromAxisAngle(axis, sign * 0.46),
      )
      box(x, y + h - 2.7, z + sign * 6.05, 19, 0.65, 0.95, timber)
      for (const dx of [-5, 0, 5]) {
        box(x + dx, y + h - 4.4, z + sign * 6.08, 1.8, 2, 0.28, slate)
        lamp(x + dx, y + h - 4.4, z + sign * 6.35, 0.61, 0xffd18c)
      }
    }
    box(x, y + h - 1.6, z, 18, 3.4, 6, timber)
    box(x + 5, y + h, z + 1, 1.7, 5, 1.55, slate)
  }
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12
    const x = Math.cos(a) * site.radius,
      z = Math.sin(a) * site.radius
    const y = land(x, z)
    rod([x, y - 3, z], [x, y + 3, z], 0.41, i % 2 ? brick : cream)
    lamp(x, y + 3.1, z, 0.84, 0xffdb94)
  }
  const x = -39,
    z = -17,
    y = land(x, z)
  for (let i = 0; i < 6; i++)
    rod([x, y - 2 + i * 4, z], [x, y + 2 + i * 4, z], 0.46, i % 2 ? brick : cream)
  lamp(x, y + 22.5, z, 0.85, 0xff6845)
  for (const sign of [-1, 1]) rod([x, y + 15, z], [x + 5 * sign, y - 3, z + 6], 0.085, slate)
  finish()
  // Swivel about the pole. +X in this frame points toward decreasing s.
  const sock = new T.Group()
  sock.position.set(x, y + 20, z)
  const cloth = yardKit(sock, uniforms)
  for (let i = 0; i < 5; i++) {
    cloth.rod(
      [i * 2, -i * 0.34, 0],
      [i * 2 + 2, -(i + 1) * 0.34, 0],
      1.61 - 0.23 * i,
      i % 2 ? cream : brick,
    )
  }
  cloth.finish()
  town.add(sock)
  town.traverse((n) => n.layers.set(countrysideLayer))
  return { town, sock }
}

export function outpostArt(root, relief, uniforms) {
  // At most one field draws. Reuse its static batches on repeat journeys.
  const fields = new Map()
  let active
  return (here, run) => {
    const site = run.job?.site
    if (active) active.town.visible = false
    const target = uniforms.outpost.value
    if (!site || site.water != null || Math.hypot(here.s - site.s, here.t - site.t) > 12000) {
      target.set(0, 0, 0)
      return
    }
    target.set(site.s, site.t, site.radius)
    if (!fields.has(site.name)) {
      const field = settlement(site, relief, uniforms)
      root.add(field.town)
      fields.set(site.name, field)
    }
    active = fields.get(site.name)
    const { town, sock } = active
    town.visible = true
    town.position.set(here.s - site.s, -here.altitude, here.t - site.t)
    // The sock stays in the field's gusts as either aircraft flies away.
    const wind = run.windAt(site)
    sock.rotation.y = Math.atan2(wind.t, -wind.s)
    sock.rotation.z = -0.45 / (1 + Math.hypot(wind.s, wind.t)) + 0.05 * Math.sin(run.elapsed * 4)
  }
}
