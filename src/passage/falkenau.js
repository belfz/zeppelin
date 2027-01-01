import * as T from 'three'
import { yardKit } from './port-art.js'
import { windowBlue } from './depot.js'
import { ports } from './route.js'
import { apron } from './apron.js'
import { saddle } from './airway.js'

const verdigris = 0x387369,
  lead = 0x46525b,
  limestone = 0xf0d5a5,
  gold = 0xe7a644
const brick = 0x9d4432,
  iron = 0x25363e
const red = 0xff5325,
  candle = 0xffce84
const axis = new T.Vector3(1, 0, 0)

// The river runs by the east district. Work in a moored ship's frame
// (+x towards the pass, +z west) so the airfield is easy to keep clear.
function crossing({ box, rod, lamp }) {
  const x = -94
  box(x, 7, -1000, 19, 3.8, 442, lead)
  for (const z of [-1150, -1050, -950, -850]) {
    box(x, 2, z, 24, 13, 9, limestone)
    box(x, 6, z, 25, 2, 11, brick)
  }
  for (const side of [-1, 1]) {
    const u = x + 8.8 * side
    box(u, 10, -1000, 1.3, 1.8, 442, iron)
    for (let i = 0; i < 4; i++) {
      const arch = (j) => [u, 9 + 22 * Math.sin((j * Math.PI) / 14), -1200 + i * 100 + (j * 100) / 14]
      for (let j = 0; j < 14; j++) {
        const a = arch(j),
          b = arch(j + 1)
        rod(a, b, 1.12, verdigris)
        rod(a, [u, 8, a[2]], 0.34, lead)
        if (j === 0 || j === 7) lamp(u, a[1] + 1, a[2], 0.94, candle)
      }
    }
  }
}

function dome(root, x, y, z, r, h) {
  const section = [
    [0.84, 0],
    [1, 0.09],
    [1, 0.21],
    [0.91, 0.37],
    [0.65, 0.5],
    [0.29, 0.62],
    [0.085, 0.76],
    [0.04, 1],
  ]
  const geometry = new T.LatheGeometry(
    section.map(([u, v]) => new T.Vector2(u * r, h * v)),
    16,
  )
  const cupola = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({ color: verdigris, roughness: 0.48, metalness: 0.31 }),
  )
  cupola.position.set(x, y, z)
  root.add(cupola)
}

// Through binoculars the observer's 4 cm near plane leaves about a metre
// per depth step at the clock faces. Keep thin applied details in front
// of the masonry without enlarging their silhouettes or moving the camera.
function landmarkKit(kit) {
  const boxes = [],
    rods = [],
    hands = []
  function layer(order, dx = 0, dz = 0) {
    return {
      box(...args) {
        boxes.push(order, dx, dz)
        kit.box(...args)
      },
      rod(...args) {
        rods.push(order, dx, dz)
        kit.rod(...args)
      },
    }
  }
  function face(dx, dz) {
    return { ...layer(1, dx, dz), inset: layer(2, dx, dz), trim: layer(3, dx, dz) }
  }
  function hand(x, y, z, length, radius, minute) {
    hands.push({ slot: rods.length / 3, x, y, z, length, radius, minute })
    layer(3, 1, 0).rod([x, y, z], [x, y + length, z], radius, iron)
  }
  function finish(root) {
    kit.finish()
    // The bridge and approach lights follow the landmarks in these
    // batches. Their entries stay at zero. Never edit the shared shapes.
    const orders = { BoxGeometry: boxes, CylinderGeometry: rods }
    let paint, cylinders
    for (const mesh of root.children) {
      const data = mesh.isInstancedMesh && orders[mesh.geometry.type]
      if (!data) continue
      if (data === rods) cylinders = mesh
      const levels = new Int8Array(mesh.count * 3)
      levels.set(data)
      mesh.geometry = mesh.geometry.clone()
      mesh.geometry.setAttribute('course', new T.InstancedBufferAttribute(levels, 3))
      paint = mesh.material
    }
    const weather = paint.onBeforeCompile
    paint.onBeforeCompile = (shader) => {
      weather(shader)
      shader.vertexShader =
        'attribute vec3 course;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          /* glsl */ `
            #include <project_vertex>
            // Three 24-bit steps, capped at 4 m per layer. Keep the
            // far wall's trim from showing through a corner in front.
            vec3 outward = mat3(modelViewMatrix) * vec3(course.y, 0., course.z);
            float layer = course.x * step(0., -dot(outward, mvPosition.xyz));
            float w = gl_Position.w;
            gl_Position.z -= layer * min(3. / 8388608. * w,
                4. * abs(projectionMatrix[3][2]) / max(w, 1.));
          `,
        )
    }
    paint.customProgramCacheKey = () => 'Falkenau stonework'
    return clockHands(cylinders, hands)
  }
  return { ...face(0, 0), wall: layer(0), face, lamp: kit.lamp, hand, finish }
}

// Both dials face +X, so the observer's right is -Z. Upload only the
// four rod matrices when the minute changes, including on a save reload.
function clockHands(mesh, hands) {
  const pose = new T.Object3D()
  const shown = new T.Vector4()
  return (time) => {
    if (shown.equals(time)) return
    shown.copy(time)
    mesh.instanceMatrix.clearUpdateRanges()
    for (const { slot, x, y, z, length, radius, minute } of hands) {
      const right = minute ? time.x : time.z,
        up = minute ? time.y : time.w
      pose.position.set(x, y + (up * length) / 2, z - (right * length) / 2)
      pose.rotation.x = Math.atan2(-right, up)
      pose.scale.set(radius, length, radius)
      pose.updateMatrix()
      mesh.setMatrixAt(slot, pose.matrix)
      mesh.instanceMatrix.addUpdateRange(slot * 16, 16)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
}

// Set the arch and its two lights into a side wall or an end wall.
// Only the narrow central glass takes the yard's warm dusk lighting.
function lancet(kit, x, z, dx, dz, sill, spring, r) {
  const { box, rod, inset, trim } = kit.face(dx, dz)
  const h = spring - sill
  function panel(draw, y, offset, w, height, d, colour) {
    draw(x + dx * offset, y, z + dz * offset, dx ? d : w, height, dx ? w : d, colour)
  }
  rod([x, spring, z], [x + dx * 0.61, spring, z + dz * 0.61], r, iron)
  panel(box, sill + h / 2, 0.29, 2 * r, h, 0.8, 0x263e50)
  panel(inset.box, sill + h / 2, 0.91, 0.77 * r, h - 0.9, 0.34, windowBlue)
  panel(trim.box, sill + h / 2, 1.09, 0.48, h, 0.31, iron)
  panel(trim.box, sill, 0.68, 2 * r + 1.5, 0.9, 1.45, 0xd3b78e)
}

function rose(kit, x, y, z, sign) {
  const { rod, inset, trim } = kit.face(sign, 0)
  rod([x, y, z], [x + sign * 1.3, y, z], 7.6, lead)
  inset.rod([x + sign, y, z], [x + sign * 1.6, y, z], 6.3, windowBlue)
  for (let i = 0; i < 5; i++) {
    const spoke = new T.Quaternion().setFromAxisAngle(axis, (i * Math.PI) / 5)
    trim.box(x + sign * 1.8, y, z, 0.66, 0.62, 13.3, limestone, spoke)
  }
  trim.rod([x + sign * 1.5, y, z], [x + sign * 2.4, y, z], 1.8, gold)
}

function cathedral(root, kit) {
  const { box, rod, lamp, wall, inset, trim } = kit
  const x = -458,
    z = 625
  const stone = 0xc3aa88
  wall.box(x, 0.65, z, 153, 1.8, 130, 0x897d6b)
  wall.box(x, 18, z, 115, 37, 42, limestone)
  wall.box(x - 15, 17, z, 42, 36, 82, limestone)
  box(x, 3.2, z, 116.4, 3.6, 43.8, stone)
  box(x - 15, 3.2, z, 43.6, 3.6, 83.8, stone)
  box(x, 33.3, z, 115.5, 1.3, 43.5, stone)
  box(x - 15, 33.5, z, 43, 1.2, 83, stone)
  box(x - 15, 35.5, z, 44, 1.6, 84, lead)
  inset.box(x - 15, 36.3, z, 1.4, 1.4, 83.4, 0x718189)
  inset.box(x, 49.1, z, 119.4, 1.5, 2.6, lead)
  for (const sign of [-1, 1]) {
    const tilt = new T.Quaternion().setFromAxisAngle(axis, sign * 0.59)
    // Two overlapping sloping solids close the gables under the sheets.
    wall.box(x, 37.5, z + sign * 6.8, 114.5 - sign * 0.25, 10, 23, limestone, tilt)
    box(x, 42, z + sign * 10, sign < 0 ? 120 : 119.7, 2, 26, lead, tilt)
    box(x, 35.4, z + sign * 21, 118, 2.6, 1.9, lead)
    for (const u of [-52, -42, 12, 22, 32]) lancet(kit, x + u, z + sign * 21, 0, sign, 8, 26, 3.1)
    for (const u of [-56, -47, -38, 7, 17, 27, 37])
      box(x + u, 16, z + sign * 23, 2.2, 31, 5, limestone)
    // The transept has its own taller central light and projecting piers.
    for (const u of [-12, 0, 12])
      lancet(kit, x - 15 + u, z + sign * 41, 0, sign, 8, u ? 22 : 26, u ? 3.5 : 4.5)
    for (const u of [-19, -6.5, 6.5, 19]) {
      box(x - 15 + u, 16.8, z + sign * 42, 2.4, 31.4, 3.9, limestone)
      box(x - 15 + u, 32, z + sign * 42, 3.2, 1.4, 4.5, stone)
    }
    for (const u of [-36, 6]) lancet(kit, x + u, z + sign * 32, u < 0 ? -1 : 1, 0, 8, 25, 3.4)

    const a = x + 48,
      b = z + sign * 24
    wall.box(a, 33, b, 20, 66, 20, limestone)
    for (const dy of [6, 36, 52, 66]) box(a, dy, b, 22.3, 2, 22.3, lead)
    for (const dy of [16, 50, 64.5]) box(a, dy, b, 21, 0.95, 21, stone)
    for (const u of [-4, 0, 4]) {
      for (const k of [-1, 1]) {
        kit.face(k, 0).box(a + k * 10.1, 59, b + u, 1, 10, 2.4, iron)
        kit.face(0, k).box(a + u, 59, b + k * 10.1, 2.4, 10, 1, iron)
      }
      box(a + 10, 26, b + u, 1, 15, 2.2, u ? windowBlue : iron)
    }
    lancet(kit, a, b + sign * 10, 0, sign, 10, 30, 3.6)
    lancet(kit, a, b + sign * 10, 0, sign, 39, 46, 2.5)
    box(a + 10, 10.6, b, 1.2, 6.4, 5.2, iron)
    rod([a + 9, 44, b], [a + 11.2, 44, b], 6.9, lead)
    inset.rod([a + 11.2, 44, b], [a + 11.5, 44, b], 5.4, limestone)
    kit.hand(a + 11.6, 44, b, 4.5, 0.48, true)
    kit.hand(a + 11.6, 44, b, 3.1, 0.55, false)
    dome(root, a, 67, b, 11.8, 39)
    wall.rod([a, 105, b], [a, 115, b], 0.62, gold)
    wall.rod([a, 112, b - 3], [a, 112, b + 3], 0.53, gold)
    lamp(a, 108, b, 1.7, candle)

    rose(kit, x + sign * 57.5, 27.1, z, sign)
    lancet(kit, x - 57.5, z + sign * 13, -1, 0, 8, 25, 3.2)
    box(x + 59.6, 10, z + sign * 9.6, 4.6, 15, 2.7, limestone)
    box(x + 59.8, 16.9, z + sign * 9.6, 5.2, 1.5, 3.6, stone)
  }
  // Double oak doors under a broad arch, approached across the close.
  for (let i = 0; i < 4; i++)
    box(x + 65 - 2 * i, 1.7 + i * 0.48, z, 18 - 4 * i, 0.53, 26 - i, stone)
  wall.rod([x + 57, 11, z], [x + 60.2, 11, z], 8.3, stone)
  rod([x + 60, 11, z], [x + 60.6, 11, z], 6.6, iron)
  box(x + 59.3, 7, z, 2.9, 8.4, 13.2, iron)
  inset.box(x + 60.8, 7.5, z, 0.55, 8, 10, 0x643826)
  trim.box(x + 61.2, 7.5, z, 0.45, 8, 0.6, iron)
  box(x + 57.9, 40, z, 1.7, 7, 1.2, gold)
  box(x + 57.9, 41.5, z, 1.4, 1, 4.3, gold)
  for (const u of [-5, 5]) lancet(kit, x - 57.5, z + u, -1, 0, 7, 14, 2.4)
  wall.rod([x - 15, 34, z], [x - 15, 60, z], 18, limestone)
  rod([x - 15, 46, z], [x - 15, 47.5, z], 18.6, lead)
  for (let i = 0; i < 10; i++) {
    const angle = ((i + 0.5) * Math.PI) / 5
    const u = Math.sin(angle),
      v = Math.cos(angle)
    box(x - 15 + 17.1 * u, 52, z + 17.1 * v, 4.5, 7.6, 0.9, iron, angle)
    inset.box(x - 15 + 17.6 * u, 52, z + 17.6 * v, 2, 6.6, 0.6, windowBlue, angle)
  }
  rod([x - 15, 57, z], [x - 15, 61, z], 19, lead)
  dome(root, x - 15, 61, z, 22, 39)
  lamp(x - 15, 100, z, 1.65, candle)
}

// A stepped station hotel. Setbacks, tiled terraces, lit stairwells
// and a copper radio lantern read as one silhouette through the windscreen.
function hotel({ box, rod, lamp, wall, inset, face }) {
  const x = 253,
    z = -476
  wall.box(x, 1, z, 144, 2.1, 113, 0x907c62)
  for (const side of [-1, 1]) {
    const u = x + side * 40
    wall.box(u, 15, z, 38, 30, 62, limestone)
    box(u, 3, z, 39.5, 2, 63.5, lead)
    box(u, 31, z, 40, 3, 65, verdigris)
    inset.box(u, 32.5, z, 33, 0.7, 57, 0x7d8174)
    inset.box(u, 33.25, z, 14, 1.3, 29, lead)
    // Break the podium ribbons into bays on the square and station
    // sides. The return walls catch the sun at the stairwell landings.
    for (const k of [-1, 1]) {
      const front = face(0, k)
      for (let j = 0; j < 6; j++)
        front.box(u, 5 + 4 * j, z + k * 31, 34, 2, 1.3, j === 4 && k < 0 ? iron : windowBlue)
      for (let i = -2; i <= 2; i++)
        front.inset.box(u + i * 7, 16, z + k * 31.7, 1.3, 25, 1.6, i ? limestone : brick)
      face(-side, 0).box(u - side * 19, 16, z + k * 26, 1.2, 22, 3.2, windowBlue)
      front.box(u, 28.5, z + k * 31, 39, 0.95, 2.5, lead)
    }
    const end = face(side, 0)
    for (let j = 0; j < 6; j++) end.box(u + side * 19, 5 + 4 * j, z, 1.3, 2, 58, windowBlue)
    for (let i = -3; i <= 3; i++)
      end.inset.box(u + side * 19.7, 16, z + i * 8, 1.6, 25, 1.4, i ? limestone : brick)
  }
  for (let i = 0; i < 4; i++) {
    const y = 22 * i,
      d = 44 - i * 8
    wall.box(x, y + 11, z, d, 22, d, limestone)
    box(x, y + 22, z, d + 2, 1.6, d + 2, verdigris)
    for (const side of [-1, 1]) {
      const front = face(0, side),
        end = face(side, 0)
      for (let j = 0; j < 5; j++) {
        front.box(x, y + j * 4 + 3, z + (side * d) / 2, d - 5, 2.2, 0.9, windowBlue)
        end.box(x + (side * d) / 2, y + j * 4 + 3, z, 0.9, 2.2, d - 5, windowBlue)
      }
      for (const k of [-1, 1]) {
        front.inset.box(x + d * k * 0.29, y + 11, z + (side * d) / 2, 1.6, 21, 2.3, brick)
        if (i) end.inset.box(x + (side * d) / 2, y + 11, z + d * k * 0.24, 1.8, 21, 1.1, limestone)
      }
    }
  }
  // A glazed lobby and a broad copper canopy facing the flying field.
  box(x, 4.5, z + 24, 31, 5, 5, iron)
  for (let i = -2; i <= 2; i++) inset.box(x + i * 5.9, 4.5, z + 26.6, 4.8, 4, 0.65, windowBlue)
  for (const u of [-15, -5, 5, 15]) box(x + u, 4.5, z + 36, 1.2, 5, 1.2, limestone)
  box(x, 7.3, z + 30.5, 36, 1.35, 18, verdigris)
  box(x, 6.7, z + 39.5, 36, 0.58, 0.6, gold)
  rod([x, 88, z], [x, 97, z], 7, verdigris)
  rod([x, 96, z], [x, 120, z], 0.68, lead)
  lamp(x, 121, z, 1.4, red)
}

function passTowers(parent, relief, uniforms) {
  const root = new T.Group()
  root.name = 'Hochgrat · paired beacons'
  const { box, rod, lamp, finish } = yardKit(root, uniforms)
  const signals = []
  for (const side of [-1, 1]) {
    const x = side * 588,
      y = relief.elevation(saddle.s - x, saddle.t)
    box(x, y - 5, 0, 43, 27, 42, 0x716356)
    box(x, y + 9, 0, 45, 2, 44, limestone)
    box(x + side * 29, y, 0, 18, 28, 21, limestone)
    box(x + side * 29, y + 15, 0, 21, 3, 23, brick)
    const foot = (i) => [
      x + Math.sin((i * Math.PI) / 2 + 0.785) * 10,
      y + 9,
      Math.cos((i * Math.PI) / 2 + 0.785) * 10,
    ]
    for (let i = 0; i < 4; i++) {
      const post = foot(i)
      const point = (h, j) => [
        x + (foot(j)[0] - x) * (1 - 0.009 * h),
        y + h + 9,
        foot(j)[2] * (1 - 0.009 * h),
      ]
      rod(post, point(72, i), 0.88, lead)
      for (let j = 0; j < 8; j++) {
        rod(point(j * 9, i), point((j + 1) * 9, i + 1), 0.6, iron)
        rod(point(j * 9, i), point(j * 9, i + 1), 0.5, lead)
      }
    }
    for (let j = 0; j < 6; j++) {
      const d = 9 - j * 0.74
      box(x, y + 45 + j * 6, 0, d, 6.1, d, j % 2 ? limestone : brick)
    }
    rod([x, y + 80, 0], [x, y + 83, 0], 7, lead)
    rod([x, y + 83, 0], [x, y + 91, 0], 4.7, windowBlue)
    rod([x, y + 91, 0], [x, y + 94, 0], 6, brick)
    for (const t of [-1, 1]) lamp(x, y + 87, t * 4.5, 2.2, candle)
    const beacon = new T.Mesh(new T.SphereGeometry(3, 10, 8), new T.MeshBasicMaterial({ color: candle }))
    beacon.position.set(x, y + 96, 0)
    root.add(beacon)
    signals.push(beacon)
  }
  finish()
  parent.add(root)
  return (a, seconds) => {
    root.visible = Math.hypot(a.s - saddle.s, a.t - saddle.t) < 18500
    if (!root.visible) return
    root.position.set(a.s - saddle.s, -a.altitude, a.t - saddle.t)
    const pulse = 0.5 + 0.5 * Math.cos(seconds * 2.6)
    for (const [i, lens] of signals.entries())
      lens.scale.setScalar(0.7 + 2.35 * (i ? pulse : 1 - pulse) ** 8)
  }
}

// At two kilometres the lenses are smaller than a pixel. Preserve their
// apparent brightness at dusk without washing out the approach boards or
// lighting through the cockpit. The banks narrow toward the apron.
function pathLights(centre, kit, relief, { day }) {
  const pos = [],
    colours = []
  const f = ports.falkenau,
    lamps = apron.lamps
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 42; i++) {
      const flare = Math.max(0, i - 28)
      const x = lamps.start + (i + flare) * lamps.interval
      const z = sign * (lamps.offset + flare * 2.7)
      const tint = i < 6 ? 0xffc674 : i < 29 ? 0x9bffdf : 0xffdfa5
      const y = flare ? relief.elevation(f.s - z, f.t + x) - f.elevation + 1.5 : i < 12 ? 0.642 : 0.71
      if (flare) {
        kit.rod([x, y - 2, z], [x, y, z], 0.17, iron)
        kit.rod([x, y - 0.5, z], [x, y - 0.1, z], 0.29, limestone)
        kit.lamp(x, y, z, 0.42, tint)
      }
      pos.push(x, y, z)
      colours.push(...new T.Color(tint).toArray())
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('tint', new T.Float32BufferAttribute(colours, 3))
  const lenses = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms: { day },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      attribute vec3 tint;
      varying vec3 hue;
      uniform float day;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position,1.);
        gl_Position = projectionMatrix * mv;
        float d = length(mv.xyz);
        gl_PointSize = clamp(8600./max(1.,d),6.,23.);
        hue = tint * smoothstep(25.,156.,d) * (1.-smoothstep(2150.,6250.,d)) * (1.-day);
      }`,
      fragmentShader: `
      varying vec3 hue;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=dot(p,p);
        gl_FragColor=vec4(hue, .86*exp(-r*154.)+.26*exp(-r*21.));
      }`,
    }),
  )
  lenses.name = 'Hochgrat · final approach lamps'
  centre.add(lenses)
}

export function falkenau(parent, relief, uniforms) {
  const pass = passTowers(parent, relief, uniforms)
  const centre = new T.Group()
  centre.name = 'Falkenau · old town, station hotel and Aue bridge'
  centre.rotation.y = Math.PI / 2
  const kit = yardKit(centre, uniforms)
  const stonework = landmarkKit(kit)
  cathedral(centre, stonework)
  hotel(stonework)
  crossing(kit)
  pathLights(centre, kit, relief, uniforms)
  const clocks = stonework.finish(centre)
  parent.add(centre)
  const f = ports.falkenau
  return (a, seconds) => {
    pass(a, seconds)
    centre.visible = Math.hypot(a.s - f.s, a.t - f.t) < 18200
    if (centre.visible) {
      centre.position.set(a.s - f.s, f.elevation - a.altitude, a.t - f.t)
      clocks(uniforms.parishClock.value)
    }
  }
}
