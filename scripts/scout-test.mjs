import assert from 'node:assert/strict'
import { Box3, Vector3, Matrix4, Quaternion, Triangle, BufferAttribute } from 'three'
import { boardPrompt, cruiseSpeed, Sortie, topSpeed, wrap } from '../src/sortie.js'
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
  for (const name of ['airframe', 'gear', 'skyhook', 'pilot', 'helmet', 'propeller', ...hinges]) {
    const node = rig[name]
    for (const p of gltf.meshes[node.mesh].primitives) {
      const a = gltf.accessors[p.attributes.POSITION]
      swept.union(new Box3(new Vector3(...a.min), new Vector3(...a.max)).applyMatrix4(transform(node)))
      triangles += gltf.accessors[p.indices].count / 3
    }
  }
  // Check the three tyre diameters and the track in the aircraft frame.
  const tread = gltf.meshes[rig.gear.mesh].primitives.find(
    (p) => gltf.materials[p.material].name === 'Lark • tread',
  )
  const rubber = new BufferAttribute(data(tread.attributes.POSITION), 3)
  const wheels = [new Box3(), new Box3(), new Box3()]
  const point = new Vector3()
  for (let i = 0; i < rubber.count; i++) {
    point.fromBufferAttribute(rubber, i)
    wheels[point.x > 0 ? 2 : point.z > 0 ? 1 : 0].expandByPoint(point)
  }
  for (const [i, wheel] of wheels.entries()) {
    const size = wheel.getSize(point)
    const diameter = i === 2 ? 0.24 : 0.584
    assert.ok(Math.abs(size.x - diameter) < 0.001 && Math.abs(size.y - diameter) < 0.001)
  }
  const track = wheels[1].getCenter(point).z - wheels[0].getCenter(point).z
  assert.ok(Math.abs(track - 1.74) < 0.001)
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
  const docked = { ...nav, access: { moored: true } }
  assert.equal(boardPrompt({ x, y, yaw, pitch, nav: docked }), 'Scout grounded · Docked')
  assert.ok(!new Sortie(docked).launch())
  for (const fps of [20, 60, 144]) {
    for (const sign of [1, -1]) {
      const controls = new Sortie(nav)
      controls.launch()
      controls.update(14)
      for (let i = 0; i / fps < 0.1; i++) controls.update(1 / fps, { climb: sign })
      const angle = controls.pitch * sign
      assert.ok(controls.elevator * sign > 0.7)
      controls.update(0.25)
      assert.ok(controls.pitch * sign > angle && controls.pitch * sign < 0.055, 'Small tap carries gently')
      controls.update(0.75)
      assert.ok(Math.abs(controls.pitchRate) < 0.001 && Math.abs(controls.elevator) < 0.001)

      for (const seconds of [0.4, 1.5, 2.5]) {
        const f = new Sortie(nav)
        f.launch()
        f.update(12)
        f.position.z = 700
        for (let i = 0; i < fps * seconds; i++) f.update(1 / fps, { climb: sign })
        const { pitch, bank, pitchRate } = f
        const height = f.position.y
        if (seconds === 2.5) assert.ok(Math.abs(bank) > 3)
        else assert.ok(f.track.y * sign < Math.sin(pitch) * sign, 'Nose leads flight path')
        f.update(0.1)
        assert.ok(f.pitchRate * sign > 0.2 * Math.abs(pitchRate))
        assert.ok(f.pitchRate * sign < 0.8 * Math.abs(pitchRate))
        const carry = f.pitch
        if (seconds < 2) assert.ok((carry - pitch) * sign > 0.02, 'Pitch coasts on release')
        f.update(2.9)
        assert.ok((f.position.y - height) * sign > 18)
        if (seconds < 2) {
          assert.ok(Math.abs(f.pitch) < Math.abs(carry), 'Gradual trim')
          assert.ok(f.pitch * sign > Math.abs(carry) * 0.4, 'No snap to horizontal')
          assert.ok((cruiseSpeed - f.speed) * sign > 0.7, 'Trade speed for altitude')
        } else assert.ok(Math.abs(f.bank) < Math.abs(bank), 'Inverted recovery')
        f.command('return')
        f.update(0.5)
        assert.ok(!f.aerobatic)
      }
      const rudder = new Sortie(nav)
      rudder.launch()
      rudder.update(14)
      rudder.command('return')
      rudder.update(1, { rudder: sign })
      assert.equal(rudder.guide, '')
      assert.ok(Math.abs(rudder.bank) < 0.001)
      assert.ok(rudder.rudder * sign > 0.99 && rudder.look * sign > 0.97)
      assert.ok(Math.abs(rudder.aileron) < 0.001)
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
        f.update(0.12)
        assert.ok(f.attitude.angleTo(held) > 0.05, 'Loop or barrel roll coasts through release')
        f.update(3.88)
        assert.equal(f.phase, 'flying')
        assert.ok(Math.abs(f.pitchRate) < 0.01 && Math.abs(f.bankRate) < 0.01)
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
    assert.ok(bank > 0.09 && bank < 0.17, 'Small bank on a short tap')
    assert.ok(wings.yaw > 0.02 && wings.yaw < 0.055, 'Fine heading correction')
    assert.ok(Math.abs(wings.bank) < 0.018)
    // Part stick still holds a turn, with the original maximum bank rate.
    for (const turn of [-0.75, 0.75, 0]) {
      for (let i = 0; i < fps * 3; i++) {
        const previous = wings.bank
        wings.update(1 / fps, { turn })
        assert.ok(Math.abs(wings.bank - previous) * fps <= Math.PI / 2 + 1e-6, 'Smooth bank reversal')
      }
      assert.ok(Math.abs(wings.aileron - turn * 0.53) < 0.01)
      assert.ok(Math.abs(wings.rudder - turn * 0.32) < 0.01)
      assert.equal(wings.phase, 'flying')
      assert.ok(Math.abs(wings.bank - turn * 56 * Math.PI / 180) < 0.002)
    }
    for (const turn of [-1, 1]) {
      const roll = new Sortie(nav)
      roll.launch()
      roll.update(14)
      roll.position.z = 700

      let heading, angle = 0
      for (let i = 0; i < 6 * fps; i++) {
        const previous = roll.bank
        roll.update(1 / fps, { turn })
        const delta = wrap(roll.bank - previous) * turn
        assert.ok(delta > 0 && delta * fps < 2.36, 'Continuous roll through the ±180° seam')
        angle += delta
        assert.ok(Math.abs(roll.pitch) < 0.12, 'Small lift loss in an uninterrupted roll')
        if (i === fps) heading = roll.yaw
        if (i > fps) assert.ok(Math.abs(roll.yaw - heading) < 0.04, 'No yaw oscillation')
        if (i === 3 * fps - 1) assert.ok(Math.abs(angle - 2 * Math.PI) < 0.15)
      }
      assert.ok(angle > 4 * Math.PI)
      assert.ok(roll.aileron * turn > 0.99 && Math.abs(roll.rudder) < 0.001)
      const previous = roll.bank
      roll.update(0.04, { turn: -turn })
      assert.ok(roll.bankRate * turn > 0 && wrap(roll.bank - previous) * turn > 0)
      roll.update(0.16, { turn: -turn })
      assert.ok(roll.bankRate * turn < -0.8)
      roll.stow()
      roll.launch()
      roll.update(14)
      roll.update(1.67, { turn })
      const inverted = roll.attitude.clone()
      const headingAtRelease = roll.yaw
      roll.update(0.12)
      assert.ok(Math.cos(roll.bank) < -0.95 && roll.bankRate * turn > 0.4)
      assert.ok(inverted.angleTo(roll.attitude) > 0.08)
      roll.update(4.5)
      assert.ok(!roll.aerobatic && Math.abs(roll.bank) < 0.015, 'Smooth upright recovery')
      assert.ok(Math.abs(roll.yaw - headingAtRelease) < 0.65, 'No violent heading swing')
      assert.ok(roll.pitch < -0.05, 'Lower nose as the inverted wing loses lift')
      roll.update(1.1, { climb: turn })
      const crest = roll.pitch
      roll.update(0.08, { climb: -turn })
      assert.ok(roll.pitchRate * turn < 0 && Math.abs(roll.pitch - crest) < 0.03)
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
    assert.ok(f.bank > 0.55 && f.bank < 0.7 && f.speed > cruiseSpeed + 8)
    const releaseBank = f.bank
    f.update(0.08)
    assert.ok(f.bank > releaseBank, 'Roll momentum after release')
    f.update(0.24)
    assert.ok(f.aileron < -0.1, 'Roll out with opposite aileron')
    f.update(0.68)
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
    // Capture can occur partway through the last rendered frame.
    f.update(2.6 - f.time)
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
    inbound.update(12)
    assert.ok(inbound.armed)
    inbound.position.copy(inbound.home)
    inbound.position.x += 0.01
    inbound.speed = speed
    assert.equal(inbound.matched, speed <= 46)
    inbound.update(0.002, { brake: true })
    assert.equal(inbound.phase, speed <= 46 ? 'recover' : 'crash')
  }
  const run = new Sortie(nav)
  run.launch()
  run.update(10)
  assert.equal(run.speed, cruiseSpeed)
  assert.equal(Math.round(run.speed * 3.6), 167)
  assert.ok(!run.matched)
  run.update(10, { boost: true })
  assert.equal(Math.round(run.speed * 3.6), 286)
  run.update(1.5, { boost: true, climb: -1 })
  assert.ok(run.pitch < -0.5 && run.speed <= topSpeed, 'Boosted dive respects the speed limit')
  run.update(5, { brake: true })
  assert.equal(Math.round(run.speed * 3.6), 126)
  const practice = new Sortie(nav)
  practice.launch()
  practice.update(10)
  practice.command('course')
  practice.update(4.2)
  assert.equal(practice.course.index, 1)
  practice.update(5)
  assert.match(practice.caption, /Missed gate/)
  practice.command('course')
  // Track each moving gate with the same bounded steering as the joystick.
  for (let i = 0; i < 1800 && practice.course; i++) {
    const target = practice.course.gates[practice.course.index]
    const v = target.clone().sub(practice.position)
    const limit = (x) => Math.max(-1, Math.min(1, x))
    practice.update(1 / 60, {
      turn: limit(2.5 * (Math.atan2(-v.z, Math.max(28, -v.x * 1.94)) - practice.yaw) - 0.4 * practice.bank),
      // Adjust elevator for the difference between the gate slope and current pitch.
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
  f.update(60)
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
