import assert from 'node:assert/strict'
import { Box3, Vector3, Matrix4, Quaternion, Triangle, BufferAttribute } from 'three'
import { boardPrompt, Sortie } from '../src/sortie.js'
import { canStand, stops } from '../src/walk.js'

export function verifyScout(nav, gltf, glb) {
  const rig = Object.fromEntries(
    gltf.nodes.filter((n) => n.extras?.scoutPart).map((n) => [n.extras.scoutPart, n]),
  )
  const bin = glb.byteOffset + 28 + glb.readUInt32LE(12)
  const data = (i) => {
    const a = gltf.accessors[i],
      v = gltf.bufferViews[a.bufferView]
    const Type = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[
      a.componentType
    ]
    return new Type(
      glb.buffer,
      bin + (a.byteOffset || 0) + (v.byteOffset || 0),
      a.count * (a.type === 'VEC3' ? 3 : 1),
    )
  }
  function transform(n) {
    return new Matrix4().compose(
      new Vector3(...(n.translation || [])),
      new Quaternion(...(n.rotation || [])),
      new Vector3(...(n.scale || [1, 1, 1])),
    )
  }
  const swept = new Box3()
  let triangles = 0
  const hinges = Object.keys(rig).filter((key) => rig[key].extras.hinge)
  assert.deepEqual(hinges.sort(), ['elevator-1', 'elevator1', 'lower-1', 'lower1', 'rudder', 'upper-1', 'upper1'])
  for (const name of ['airframe', 'pilot', 'helmet', 'propeller', ...hinges]) {
    const node = rig[name]
    for (const p of gltf.meshes[node.mesh].primitives) {
      const a = gltf.accessors[p.attributes.POSITION]
      swept.union(new Box3(new Vector3(...a.min), new Vector3(...a.max)).applyMatrix4(transform(node)))
      triangles += gltf.accessors[p.indices].count / 3
    }
  }
  const { min, max } = swept
  const [a, b, c, d] = nav.scout.well
  assert.ok(min.y - nav.floor > 2.1)
  assert.ok(min.x + 125 > a + 0.6 && max.x + 125 < b - 0.6 && min.z > c + 0.5 && max.z < d - 0.5)
  console.log('Scout', triangles, 'triangles, span', max.z - min.z, 'headroom', min.y - nav.floor)
  min.y -= nav.scout.drop
  swept.expandByScalar(0.04)
  // The actual opened hatch leaves must clear the whole vertically extruded
  // bounding box. Include all stationary geometry including stays and lamps.
  const tri = new Triangle()
  for (const n of gltf.nodes) {
    if (n.mesh == null) continue
    const key = n.extras?.scoutPart
    const matrix = transform(n)
    if (key?.startsWith('shell'))
      matrix.multiply(new Matrix4().makeRotationX(key.endsWith('-1') ? -1.67 : 1.67))
    else if (key?.startsWith('deck')) {
      matrix.elements[12] += key.endsWith('-1') ? -4.13 : 4.13
      matrix.elements[13] -= 0.34
    } else if (key && !key.startsWith('winch')) continue
    for (const p of gltf.meshes[n.mesh].primitives) {
      const pos = gltf.accessors[p.attributes.POSITION]
      if (
        !swept.intersectsBox(new Box3(new Vector3(...pos.min), new Vector3(...pos.max)).applyMatrix4(matrix))
      )
        continue
      const xyz = new BufferAttribute(data(p.attributes.POSITION), 3)
      const idx = data(p.indices)
      for (let j = 0; j < idx.length; j += 3) {
        tri.setFromAttributeAndIndices(xyz, idx[j], idx[j + 1], idx[j + 2])
        for (const v of [tri.a, tri.b, tri.c]) v.applyMatrix4(matrix)
        assert.ok(!swept.intersectsTriangle(tri), n.name + ' blocks hoist at ' + tri.a.toArray())
      }
    }
  }
  const [x, y, yaw, pitch] = stops['Scout bay']
  assert.ok(canStand(nav, x, y))
  assert.equal(boardPrompt({ x, y, yaw, pitch, nav }), 'Fly the Lark')
  assert.ok(!boardPrompt({ x, y, yaw: yaw + Math.PI, pitch, nav }))
  assert.ok(!boardPrompt({ x: 110, y, yaw, pitch, nav }))
  assert.ok(!new Sortie({ ...nav, access: { moored: true } }).launch())
  for (const fps of [20, 60, 144]) {
    const controls = new Sortie(nav)
    controls.launch()
    controls.update(14) // Clear the bow before testing sustained climbs.
    // A quick tap should allow fine corrections, even at low frame rates.
    const tap = (climb) => {
      for (let i = 0; i / fps < 0.1; i++) controls.update(1 / fps, { climb })
      assert.ok(controls.elevator * climb > 0.7)
      const angle = controls.pitch
      controls.update(1)
      assert.equal(controls.pitch, angle)
      assert.equal(controls.pitchRate, 0)
      assert.ok(Math.abs(controls.elevator) < 0.001)
      return angle
    }
    const first = tap(-1)
    assert.ok(first < -0.02 && first > -0.055, 'Tap should pitch down by 1–3 degrees')
    assert.ok(tap(-1) < first)
    assert.ok(Math.abs(tap(1) - first) < 1e-8)
    assert.ok(Math.abs(tap(1)) < 1e-8)
    for (const sign of [1, -1]) {
      // Release during a gentle correction, a steep climb/dive and the
      // inverted half of a loop. The flight path must keep the same slope.
      for (const seconds of [0.4, 1.5, 2.5]) {
        const f = new Sortie(nav)
        f.launch()
        f.update(12)
        f.position.z = 700
        for (let i = 0; i < fps * seconds; i++) f.update(1 / fps, { climb: sign })
        const { pitch, yaw, bank } = f
        const height = f.position.y
        if (seconds === 2.5) assert.ok(Math.abs(bank) > 3)
        for (let i = 0; i < fps * 3; i++) f.update(1 / fps, { boost: i < fps, brake: i >= fps })
        assert.equal(f.pitch, pitch)
        assert.equal(f.yaw, yaw)
        assert.equal(f.bank, bank)
        assert.ok((f.position.y - height) * sign > 20)
        f.command('return')
        f.update(0.5)
        assert.notEqual(f.pitch, pitch)
      }
      const rudder = new Sortie(nav)
      rudder.launch()
      rudder.update(14)
      rudder.command('return')
      rudder.update(1, { rudder: sign })
      assert.equal(rudder.guide, '')
      assert.equal(rudder.bank, 0)
      assert.ok(rudder.rudder * sign > 0.99 && rudder.look * sign > 0.97)
      assert.equal(rudder.aileron, 0)
      assert.ok(rudder.yaw * sign > 0.45 && rudder.yaw * sign < 0.55)
      rudder.update(1)
      assert.ok(Math.abs(rudder.rudderRate) < 0.001)
      assert.ok(Math.abs(rudder.rudder) < 0.001)
      // Loop through both verticals, then fly a climbing/diving barrel roll
      // well clear of the moving ship. Check the actual path and orientation.
      for (const turn of [0, -1, 1]) {
        const f = new Sortie(nav)
        f.launch()
        f.update(12)
        f.position.z = 700
        let inverted = false, vertical = false, upright = false
        const up = new Vector3()
        const previous = new Quaternion()
        for (let i = 0; i < fps * (turn ? 3 : 6); i++) {
          const tracking = f.aerobatic
          previous.copy(f.attitude)
          f.update(1 / fps, { climb: sign, turn })
          if (!f.aerobatic) continue
          if (tracking) assert.ok(previous.angleTo(f.attitude) * fps < 2.8)
          up.set(0, 1, 0).applyQuaternion(f.attitude)
          if (up.y < -0.85) inverted = true
          if (inverted && up.y > 0.85) upright = true
          if (Math.abs(f.pitch) > 1.5) vertical = true
        }
        assert.ok(inverted && upright)
        if (turn) assert.ok((700 - f.position.z) * turn * sign > 25)
        else assert.ok(vertical)
        const held = f.attitude.clone()
        f.update(4)
        assert.equal(f.phase, 'flying')
        assert.ok(f.attitude.equals(held) && !f.pitchRate && !f.bankRate)
      }
    }
    const wings = new Sortie(nav)
    wings.launch()
    wings.update(14)
    let bank = 0
    for (let i = 0; i < fps * 1.5; i++) {
      wings.update(1 / fps, { turn: i / fps < 0.1 ? 1 : 0 })
      bank = Math.max(bank, wings.bank)
    }
    assert.ok(bank > 0.09 && bank < 0.15, 'Small bank on a short tap')
    assert.ok(wings.yaw > 0.02 && wings.yaw < 0.04, 'Fine heading correction')
    assert.ok(Math.abs(wings.bank) < 0.001)
    for (const turn of [-1, 1, 0]) {
      for (let i = 0; i < fps * 2; i++) {
        const previous = wings.bank
        wings.update(1 / fps, { turn })
        assert.ok(Math.abs(wings.bank - previous) * fps <= Math.PI / 2 + 1e-6, 'Smooth bank reversal')
      }
      assert.ok(Math.abs(wings.aileron - turn * 0.53) < 0.01)
      assert.ok(Math.abs(wings.rudder - turn * 0.32) < 0.01)
      assert.equal(wings.phase, 'flying')
      assert.ok(Math.abs(wings.bank - turn * 56 * Math.PI / 180) < 0.002)
    }
    const f = new Sortie(nav)
    f.launch()
    f.update(1.6)
    assert.equal(f.open, 1)
    assert.equal(f.rpm, 0)
    f.update(4)
    assert.equal(f.lift, 1)
    assert.ok(f.rpm < 0.001)
    f.update(4.4)
    assert.equal(f.phase, 'flying')
    f.update(0.48, { turn: 1, boost: true })
    assert.ok(f.bank > 0.6 && f.bank < 0.7 && f.speed > 64)
    f.update(0.23)
    assert.ok(f.aileron < -0.1, 'Roll out with opposite aileron')
    f.update(0.77)
    f.command('return')
    f.update(0.15, { turn: 1 })
    assert.equal(f.guide, '')
    f.command('return')
    let brake = false
    for (let i = 0; i < 80 * fps && f.phase === 'flying'; i++) {
      if (f.linedUp && f.astern < 70) brake = true
      f.update(1 / fps, { brake })
    }
    assert.equal(f.phase, 'recover')
    f.update(2.6)
    assert.equal(f.rpm, 0)
    assert.equal(f.lift, 1)
    f.update(6)
    assert.equal(f.phase, 'parked')
    assert.equal(f.open, 0)
    assert.equal(f.position.y, nav.scout.parked)
    assert.ok(f.launch())
  }
  // Cross the bar in one physics step. The HUD and latch must agree
  // on the extra closing speed allowed for a late braking approach.
  for (const speed of [41, 45.9, 46, 46.1]) {
    const inbound = new Sortie(nav)
    inbound.launch()
    inbound.update(11)
    inbound.position.copy(inbound.home)
    inbound.position.x += 0.01
    inbound.speed = speed
    assert.equal(inbound.matched, speed <= 46)
    inbound.update(0.002, { brake: true })
    assert.equal(inbound.phase, speed <= 46 ? 'recover' : 'crash')
  }
  const practice = new Sortie(nav)
  practice.launch()
  practice.update(10)
  practice.command('course')
  practice.update(3.2)
  assert.equal(practice.course.index, 1)
  practice.update(4)
  assert.match(practice.caption, /Missed gate/)
  practice.command('course')
  // Track each moving gate with the same bounded steering as the joystick.
  for (let i = 0; i < 1800 && practice.course; i++) {
    const target = practice.course.gates[practice.course.index]
    const v = target.clone().sub(practice.position)
    const limit = (x) => Math.max(-1, Math.min(1, x))
    practice.update(1 / 60, {
      turn: limit(2.5 * (Math.atan2(-v.z, Math.max(28, -v.x * 1.94)) - practice.yaw) - 0.4 * practice.bank),
      // Feed back pitch error now that neutral stick holds the slope.
      climb: limit(4 * (Math.atan2(v.y, Math.max(50, -v.x)) - practice.pitch)),
    })
  }
  assert.match(practice.caption, /Course complete/)
  practice.update(0.5, { turn: 1, climb: 1 })
  assert.ok(practice.aerobatic)
  practice.stow()
  assert.ok(!practice.aerobatic && !practice.rudderRate && !practice.bankRate)
  const f = new Sortie(nav)
  f.launch()
  f.update(11)
  f.command('return')
  f.update(38)
  assert.equal(f.phase, 'crash')
  assert.match(f.notice, /Too fast/)
  f.command('retry')
  f.update(4, { turn: 0.18 })
  assert.equal(f.phase, 'flying')
  // An offset pass misses the hook without ending the sortie. Fly back
  // manually at matching speed. Neither case requires the assist.
  f.position.copy(f.home).add(new Vector3(3, -6, 7))
  f.yaw = f.pitch = f.bank = 0
  f.speed = 35
  f.update(0.8, { turn: 0.001, brake: true })
  assert.match(f.caption, /Missed/)
  f.position.copy(f.home)
  f.position.x += 2
  f.update(0.5, { turn: 0.001, brake: true })
  assert.equal(f.phase, 'recover')
  console.log('Verified scout clearance, boarding, assisted and manual recovery, wave-off, strike and retry.')
}
