import * as T from 'three'
import { masts, berthHeight, yardPosition } from './mooring.js'
import { apron } from './apron.js'
import { boardingRamp, edgeLamp, fieldBoundary } from './apron-art.js'
import { yardShade, yardSample } from './yard-shade.js'
import { customs, goodsTrain, warehouse, weathering, windowBlue } from './depot.js'
import { ramp } from './route.js'

// Local x goes aft from the socket. +z points to port of a captured ship.
// Keep the field, its yards and mast in port coordinates even during cutaway.
const iron = 0x344c53,
  truss = 0x52636a,
  ivory = 0xf3e6ca,
  tile = 0x813e33,
  amber = 0xe6a24c
const up = new T.Vector3(0, 1, 0)

export function yardKit(parent, yard) {
  const boxGeo = new T.BoxGeometry()
  const rodGeo = new T.CylinderGeometry(1, 1, 1, 10)
  const ball = new T.SphereGeometry(1, 10, 7)
  const metal = new T.MeshStandardMaterial({ roughness: 0.72, metalness: 0.16 })
  if (yard) weathering(metal, yard)
  const bulbs = new T.MeshBasicMaterial()
  const batches = new Map()
  function place(geo, x, y, z, w, h, d, paint, q, material = metal) {
    if (!batches.has(geo)) batches.set(geo, { geo, material, list: [] })
    const rotation =
      typeof q === 'number' ? new T.Quaternion().setFromAxisAngle(up, q) : q || new T.Quaternion()
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), rotation, new T.Vector3(w, h, d))
    batches.get(geo).list.push([m, paint])
  }
  function box(x, y, z, w, h, d, color, angle) {
    place(boxGeo, x, y, z, w, h, d, color, angle)
  }
  function rod(a, b, r, color) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b)
    const mid = start.clone().lerp(end, 0.5),
      v = end.sub(start)
    place(
      rodGeo,
      mid.x,
      mid.y,
      mid.z,
      r,
      v.length(),
      r,
      color,
      new T.Quaternion().setFromUnitVectors(up, v.normalize()),
    )
  }
  function lamp(x, y, z, r, color) {
    place(ball, x, y, z, r, r, r, color, null, bulbs)
  }
  function finish() {
    for (const { geo, material, list } of batches.values()) {
      const mesh = new T.InstancedMesh(geo, material, list.length)
      list.forEach(([matrix, paint], i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, new T.Color(paint))
      })
      mesh.computeBoundingSphere()
      parent.add(mesh)
    }
  }
  return { box, rod, lamp, finish }
}

function rampTower(frame, paint) {
  const { box, rod, lamp, finish } = yardKit(frame)
  const height = berthHeight
  const side = (i, y) => {
    const r = 4.2 - y * 0.12
    return [-8 + (i % 4 < 2 ? 1 : -1) * r, y, (i % 4 === 0 || i % 4 === 3 ? 1 : -1) * r]
  }
  for (let i = 0; i < 4; i++) {
    rod(side(i, -0.3), side(i, 23), 0.24, truss)
    const [x, , z] = side(i, 0)
    box(x, 0.24, z, 1.9, 1, 1.9, 0x776b59)
    for (let j = 0; j < 7; j++) {
      const lo = j * 3.2,
        hi = lo + 3.2
      const color = j % 2 ? ivory : paint
      rod(side(i, lo), side(i + 1, lo), 0.15, color)
      rod(side(i, lo), side(i + 1, hi), 0.103, color)
      rod(side(i + 1, lo), side(i, hi), 0.103, color)
    }
    const p = (j, y) => [
      -8 + 4.4 * Math.cos((j * Math.PI) / 2 + Math.PI / 4),
      y,
      4.4 * Math.sin((j * Math.PI) / 2 + Math.PI / 4),
    ]
    for (let j = 0; j < 4; j++) {
      const a = p(i, 22.58),
        b = p(i + 1, 22.58)
      const x = a[0] + ((b[0] - a[0]) * j) / 4,
        z = a[2] + ((b[2] - a[2]) * j) / 4
      rod([x, 22.6, z], [x, 23.72, z], 0.05, iron)
    }
    for (const y of [23.19, 23.72]) rod(p(i, y), p(i + 1, y), 0.05, paint)
    lamp(...p(i, 23.81), 0.14, 0xffd69a)
  }
  // Passenger lift cage and a caged access ladder.
  box(-8, 10.96, 0, 1.65, 22.4, 1.65, 0x26373e)
  for (const z of [-1, 1]) {
    for (const x of [-9, -7]) rod([x, 0, z], [x, 22, z], 0.06, ivory)
    rod([-9.7, 0, 0.45 * z], [-9.7, 22.5, 0.45 * z], 0.065, iron)
  }
  for (let i = 0; i < 53; i++)
    rod([-9.7, 0.3 + i * 0.42, -0.45], [-9.7, 0.3 + i * 0.42, 0.45], 0.04, truss)
  box(-8, 22.4, 0, 6.65, 0.42, 6.65, iron)
  box(-8, 22.7, 0, 6.5, 0.18, 6.5, paint)
  rod([-8, 22.8, 0], [-8, 24.6, 0], 1.24, iron)
  rod([-8, 23.1, 0], [-8, 23.4, 0], 1.44, amber)
  rod([-9, height, 0], [-0.4, height, 0], 0.48, iron)
  for (let i = 0; i < 6; i++)
    rod([-6.6 + i, height, 0], [-6 + i, height, 0], 0.52, i % 2 ? ivory : paint)
  rod([-1.25, height, 0], [-0.21, height, 0], 0.72, truss)
  rod([-0.25, height, 0], [0, height, 0], 0.58, amber)
  for (const z of [-1, 1]) {
    rod([-7, 23.15, z * 0.8], [-1.8, height, z * 0.21], 0.12, iron)
    rod([-7, 27, z * 0.46], [-1.7, height + 0.21, z * 0.28], 0.036, iron)
  }
  rod([-7, 24.6, 0], [-7, 27.7, 0], 0.16, paint)
  rod([-7, 27.04, 0], [-7, 27.52, 0], 0.61, iron)
  lamp(-7, 27.75, 0, 0.41, 0xff4b28)
  // Two chequered boards below the socket line up with the control car.
  for (const z of [-5, 5]) {
    rod([-5, 1.2, z], [-5, 10, z], 0.17, ivory)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++)
        box(-4.75, 5.9 + i, z - 0.5 + j, 0.14, 1, 1, (i + j) % 2 ? ivory : paint)
    lamp(-5, 10, z, 0.26, 0xffc475)
  }
  finish()
}

function depotSign(root, port, x, y, z) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 128
  const c = canvas.getContext('2d')
  c.fillStyle = port.id === 'valdora' ? '#78362d' : '#16485b'
  c.fillRect(0, 0, 1024, 128)
  c.strokeStyle = c.fillStyle = '#f1deb1'
  c.lineWidth = 4
  c.strokeRect(7, 7, 1010, 114)
  c.textAlign = 'center'
  c.font = 'bold 80px Georgia, serif'
  c.fillText(port.id.toUpperCase().split('').join(' '), 512, 91)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const s = new T.Mesh(
    new T.PlaneGeometry(33, 4.125),
    new T.MeshStandardMaterial({ map, roughness: 0.8 }),
  )
  s.position.set(x, y, z)
  s.rotation.y = Math.PI / 2
  root.add(s)
}

// A single apron receives the analytical hull shadow, including the long
// low-sun shadow at departure. No second 250 m shadow map is needed.
function pavement(root, uniforms) {
  const material = new T.MeshStandardMaterial({ color: 0xad9d84, roughness: 0.88 })
  const boarding = { value: 0 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.aggregate = uniforms.grain
    shader.uniforms.raySun = uniforms.raySun
    shader.uniforms.powerSun = uniforms.solar
    shader.uniforms.yardDay = uniforms.diffuse
    shader.uniforms.boarding = boarding
    shader.uniforms.fieldMask = uniforms.fieldMask
    shader.vertexShader =
      'varying vec3 yard, inShip;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      yard=position;
      inShip=(modelMatrix*vec4(position,1.)).xyz;
      #include <project_vertex>`,
      )
    shader.fragmentShader =
      yardSample +
      'varying vec3 yard, inShip; uniform sampler2D aggregate; uniform vec3 raySun; uniform float powerSun, yardDay, boarding;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        vec2 st = yard.xz;
        vec2 slab=st/vec2(12.,9.);
        float block = texture2D(aggregate,(floor(slab)+.5)/512.).b-.5;
        vec2 edge = abs(fract(slab-.5)-.5);
        vec2 coverage = smoothstep(vec2(0.),max(fwidth(slab),vec2(.004)),edge);
        float joint = mix(.55,1.,min(coverage.x,coverage.y));
        float fleck = texture2D(aggregate,st/16.).r-.5;
        float stain = texture2D(aggregate,st/730.).a-.5;
        float tyre = 1.-smoothstep(.2,1.3,abs(abs(st.y)-2.4));
        float grit = texture2D(aggregate,st/3.5).a-.5;
        diffuseColor.rgb *= joint*(1.+.23*block+.27*fleck+.16*stain-.15*tyre+.14*grit);
        vec3 p=inShip/vec3(125.,21.,21.);
        vec3 d=normalize(raySun/vec3(125.,21.,21.));
        float separation=length(p+max(0.,dot(-p,d))*d);
        float occlusion=1.-smoothstep(.87,1.08,separation);
        float tower=length(st-vec2(-130.,0.));
        float contact=(1.-smoothstep(0.,12.,tower))*.34 + .29*(1.-smoothstep(1.,2.,length(p)));
        vec2 site=st+vec2(122.,0.);
        float works=groundShadow(site);
        vec2 lantern = vec2(mod(site.x,24.)-12.,abs(site.y)-31.);
        float pool=dot(lantern,lantern);
        float row=step(0.,site.x);
        contact+=.4*row*(1.-smoothstep(.32,1.63,pool));
        vec2 foot=site-vec2(93.,13.2);
        vec2 rim=max(abs(foot+vec2(0.,2.5))-vec2(3.5,2.5),0.);
        contact+=.34*boarding*(1.-smoothstep(0.,1.4,length(rim)));
        float dusk=1.-smoothstep(.025,.56,yardDay);
        // Use the nearest glass in each row. This costs one surface
        // evaluation even at night with every lantern in sight.
        vec3 amber=vec3(1.,.51,.19), mint=vec3(.29,1.,.74);
        vec3 spill=mix(amber,mint,step(144.,site.x))*row*.69*exp(-.51*pool);
        vec2 gate=vec2(abs(foot.x)-1.52,foot.y);
        float lamp=exp(-.235*dot(gate,gate));
        spill+=boarding*mint*(.3*lamp+.12*exp(-.07*dot(gate,gate)));
        totalEmissiveRadiance += spill*diffuseColor.rgb*dusk;
        diffuseColor.rgb *= max(.19,1.-contact-.57*max(occlusion,works)*powerSun);
        `,
      )
  }
  const { centre, length, width } = apron.concrete
  const pad = new T.Mesh(new T.BoxGeometry(length, 0.435, width), material)
  pad.position.set(centre, apron.surface - 0.435 / 2, 0)
  root.add(pad)
  return boarding
}

function portScene(site, uniforms) {
  const root = new T.Group()
  const frame = new T.Group()
  const kit = yardKit(root, uniforms)
  const { box, rod, lamp, finish } = kit
  const alpine = site.id === 'valdora'
  const paint = alpine ? tile : site.id === 'falkenau' ? 0x217062 : 0x1d5265
  const side = alpine ? -1 : 1
  root.name = site.id + ' · mast and customs apron'
  root.add(frame)
  rampTower(frame, paint)
  // A low raised apron, concrete expansion joints and the concentric
  // capstan rails. The two timber stages rest on this surface.
  const lamps = pavement(root, uniforms)
  fieldBoundary(kit)
  const rampGroup = new T.Group()
  rampGroup.name = 'Passenger ramp and wheel guards'
  const rampKit = yardKit(rampGroup, uniforms)
  boardingRamp(rampKit)
  rampKit.finish()
  root.add(rampGroup)
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 72; i++) {
      const p = (n) => [
        -8 + Math.cos((n * Math.PI) / 36) * (15 + r * 1.6),
        -0.239,
        Math.sin((n * Math.PI) / 36) * (15 + r * 1.6),
      ]
      rod(p(i), p(i + 1), 0.084, r === 1 ? amber : iron)
    }
  }
  for (const z of [-1, 1]) {
    for (let i = 0; i < 29; i++) {
      const x = apron.lamps.start + i * apron.lamps.interval
      box(x, -0.29, z * 25, 12, 0.14, 0.53, ivory)
      if (i < 11) box(x + 12, -0.23, z * 25, 9, 0.04, 0.32, amber)
      const offset = z * apron.lamps.offset
      if (x <= apron.lamps.end) edgeLamp(kit, x, offset, i < 6)
      else {
        box(x, -0.2, offset, 1.42, 0.45, 1.42, iron)
        lamp(x, 0.21, offset, 0.44, 0x9bffdf)
      }
      if (i % 2 === 0) {
        rod([x, -0.4, z * 55], [x, 3.8, z * 55], 0.15, ivory)
        rod([x, 1.4, z * 55], [x, 2.4, z * 55], 0.17, paint)
        lamp(x, 3.86, z * 55, 0.31, 0xffdac0)
      }
    }
    if (z === 1)
      for (let i = 0; i < 7; i++) {
        const x = 312 + i * 46
        box(x, -0.468, 0, 4, 0.13, 56, ivory)
        box(x, -0.393, 0, 4.05, 0.03, 7, amber)
      }
    const anchors = apron.anchors
    for (let x = anchors.start; x <= anchors.end; x += anchors.interval) {
      box(x, -0.235, z * 6, 10, 0.05, 0.22, ivory)
      const offset = z * anchors.offset
      rod([x, -0.28, offset], [x, 0.21, offset], 0.28, iron)
      rod([x, 0.11, offset], [x, 0.29, offset], anchors.radius, amber)
    }
  }
  // The barrel-vault sheds have lattice end frames, corrugated roofs,
  // clerestory glazing and a painted fascia facing the arrival lane.
  const hangarZ = side * 135
  const at = (i, x = 0, r = 34) => [
    x,
    8 + Math.sin((i * Math.PI) / 22) * r,
    hangarZ + Math.cos((i * Math.PI) / 22) * r,
  ]
  for (let i = 0; i < 22; i++) {
    const a = at(i),
      b = at(i + 1)
    const mid = ((i + 0.5) * Math.PI) / 22
    const rot = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -mid)
    box(
      -96,
      (a[1] + b[1]) * 0.5,
      (a[2] + b[2]) * 0.5,
      224,
      5.12,
      0.52,
      i % 4 === 1 ? 0x607a80 : 0x7d8c8a,
      rot,
    )
    box(
      15.85,
      (a[1] + 8) * 0.5,
      (a[2] + b[2]) * 0.5,
      0.31,
      Math.max(a[1], b[1]) - 7.8,
      Math.abs(a[2] - b[2]) + 0.06,
      iron,
    )
    rod(at(i, 16.2), at(i + 1, 16.2), 0.34, ivory)
    rod(at(i, 16.2, 29), at(i + 1, 16.2, 29), 0.16, paint)
    rod(at(i, 16.2), at(i + 1, 16.2, 29), 0.16, paint)
    for (let j = -13; j <= 0; j++) rod(at(i, 16 * j, 34.34), at(i + 1, 16 * j, 34.34), 0.16, truss)
  }
  box(-96, 3.7, hangarZ, 224, 9, 68, paint)
  for (const dz of [-34, 34]) {
    box(-96, 7.6, hangarZ + dz, 224, 2.2, 0.64, windowBlue)
    for (let x = -206; x <= 16; x += 7) box(x, 7.6, hangarZ + dz, 0.26, 2.35, 0.8, ivory)
  }
  for (let i = -6; i <= 6; i++) {
    box(16.22, 10, hangarZ + 4 * i, 0.38, 21, 3.88, i % 2 ? paint : truss)
    box(16.46, 15, hangarZ + 4 * i, 0.14, 3.8, 3.66, windowBlue)
  }
  depotSign(root, site, 16.54, 24, hangarZ)
  for (const z of [-1, 1])
    for (let i = 0; i < (z === side ? 3 : 6); i++) {
      const sx = z === side ? -122 + i * 51 : 42 + i * 47,
        sz = z === side ? -116 * side : -side * 89
      const h = 7 + (i % 3) * 1.8
      box(sx, h * 0.5 - 0.4, sz, 40, h + 1, 17, alpine ? 0xc0ad85 : 0xb8b8ac)
      for (const sign of [-1, 1]) {
        const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), sign * 0.31)
        box(sx, h + 1.6, sz + 4.55 * sign, 41, 0.52, 9.73, alpine ? tile : truss, q)
      }
      box(sx, h * 0.54, sz + 8.59 * side, 37, 2, 0.24, windowBlue)
      for (let j = -8; j < 9; j++) box(sx + j * 2.2, h * 0.54, sz + 8.75 * side, 0.23, 2.1, 0.12, ivory)
      warehouse(kit, sx, h, sz, side, alpine)
      box(sx + 13, h * 0.77, sz + 3, 1.3, h, 1.3, iron)
    }
  // Low freight yard, water tank, siding and signal lamps.
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + 0.78
    const p = [-86 + 5 * Math.sin(a), -0.5, -68 * side + 5 * Math.cos(a)]
    rod(p, [p[0], 21, p[2]], 0.49, truss)
  }
  rod([-86, 18, -68 * side], [-86, 26, -68 * side], 7, paint)
  for (let i = 0; i <= 6; i++)
    rod([-86, 18 + i * 1.3, -68 * side], [-86, 18.19 + i * 1.3, -68 * side], 7.2, ivory)
  lamp(-86, 26.8, -68 * side, 0.43, 0xff5523)
  goodsTrain(kit, side)
  const animate = customs(root, kit, side, paint)
  finish()
  function boarding(open) {
    rampGroup.visible = open
    lamps.value = open ? 1 : 0
  }
  return { root, frame, animate, boarding }
}

export function portArt(parent, uniforms, renderer) {
  const fields = Object.values(masts).map((m) => {
    const { root, frame, animate, boarding } = portScene(m, uniforms)
    parent.add(root)
    root.rotation.y = Math.atan2(-m.axis.t, m.axis.s)
    return { m, root, frame, animate, boarding }
  })
  const shadow = yardShade(renderer, uniforms, fields)
  return (a, utc, seconds, openPort) => {
    let nearest
    for (const field of fields) {
      const { m, root, frame } = field
      const range = Math.hypot(a.s - m.s, a.t - m.t)
      root.visible = range < 18000
      if (!root.visible) continue
      field.boarding(openPort === m.id)
      if (range < 8000) nearest = field
      field.animate(utc, seconds)
      root.position.set(a.s - m.s, m.ground - a.altitude, a.t - m.t)
      // Collapse the telescoping head into the pit on a low overrun. It
      // must never sweep through the occupied ship during an unsafe pass.
      const { x, z } = yardPosition(m, a)
      const along = -x
      const proximity = (1 - ramp(100, 125, along)) * ramp(-185, -132, along)
      frame.position.y =
        -30 * proximity * (1 - ramp(26, 64, a.altitude - m.ground)) * (1 - ramp(29, 48, Math.abs(z)))
    }
    shadow(nearest)
  }
}
