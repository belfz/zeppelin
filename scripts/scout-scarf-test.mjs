// Short, repeatable turbulence and clearance checks using the exported knot.
import assert from 'node:assert/strict'
import { Group, Vector3 } from 'three'
import { scoutScarf } from '../src/scout-scarf.js'
import { Sortie } from '../src/sortie.js'

export function verifyScarf(deck, gltf) {
  const knot = gltf.nodes.find((n) => n.extras?.scoutPart === 'pilot').extras.scarfKnot
  assert.equal(knot.length, 3)
  const nav = structuredClone(deck)
  nav.access.moored = false

  for (const [fps, rail] of [[20, false], [60, false], [60, true]]) {
    const f = new Sortie(nav)
    const pilot = new Group(),
      plane = new Group()
    plane.add(pilot)
    pilot.userData.scarfKnot = knot
    const update = scoutScarf(pilot)
    update(f, 0, rail)
    const cloth = pilot.getObjectByName('Lark • flying scarf')
    assert.deepEqual(cloth.position.toArray(), knot)
    const points = cloth.geometry.attributes.position
    const uv = cloth.geometry.attributes.uv
    const mid = Array.from({ length: points.count }, (_, i) => i).filter((i) => uv.getX(i) === 0.5)
    const tip = () => new Vector3().fromBufferAttribute(points, mid.at(-1))
    const rest = tip()
    assert.ok(rest.y < -0.5, 'The silk must hang down over the side')
    const p = new Vector3()
    function run(seconds, input = {}) {
      let path = 0
      for (let frame = 0; frame < fps * seconds; frame++) {
        const last = tip()
        f.update(1 / fps, input)
        plane.rotation.set(-f.bank, -f.yaw, -f.pitch, 'YZX')
        update(f, 1 / fps, rail)
        assert.equal(p.fromBufferAttribute(points, mid[0]).length(), 0, 'Moving knot')
        const travel = tip().distanceTo(last)
        assert.ok(travel < 6 / fps, 'Discontinuity in the loose end')
        if (frame >= (fps * seconds) / 2) path += travel
        // Ellipsoid of the headrest and the rolled lip around station 0.91
        // in scripts/scout.py, in the unbanked pilot-local frame.
        for (let i = 0; i < points.count; i++) {
          const { x, y, z } = p.fromBufferAttribute(points, i).add(cloth.position)
          assert.ok(x > 0.64 && y < 1.4, 'Silk in front of the knot or above the top wing')
          if (x < 0.88)
            assert.ok(Math.hypot((x - 0.82) / 0.051, (y - 0.571) / 0.104, z / 0.133) > 1)
          if (Math.abs(x - 0.91) < 0.028) {
            const gap = (Math.hypot((y - 0.03) / 0.412, z / 0.395) - 1) * 0.395
            assert.ok(Math.hypot(x - 0.91, gap) > 0.028, 'Silk intersects the cockpit rim')
          }
          // Check the largest of the two new profiles. The plate edge
          // stands 50 mm outboard and the bolt heads another 13 mm.
          if (rail && x >= 0.93 && x <= 1.47) {
            const t = (x - 0.91) / 0.29
            const h = y - 0.03 - 0.01 * t
            const angle = Math.atan2(h, z)
            const r = 0.395 - 0.035 * t
            const gap = (Math.hypot(h / (0.412 - 0.032 * t), z / r) - 1) * r
            if (Math.abs(angle) < 0.8)
              assert.ok(gap > 0.063, 'Silk intersects the raised side armour')
          }
        }
      }
      return (2 * path) / seconds
    }
    assert.ok(f.launch())
    run(10)
    assert.equal(f.phase, 'flying')
    assert.ok(tip().x > 0.8)
    const cruise = run(5)
    const boost = run(5, { boost: true })
    const frozen = points.array.slice()
    f.paused = true
    update(f, 1, rail)
    assert.deepEqual(points.array, frozen)
    f.paused = false
    const brake = run(5, { brake: true })
    assert.ok(boost > 1.4 * cruise && cruise > brake)
    run(3, { turn: 1 })
    run(3, { climb: 1 })
    // Place the plane back in the catch zone instead of flying a circuit.
    f.resetControls()
    f.speed = 35
    f.pitch = f.bank = f.yaw = 0
    f.position.copy(f.home)
    f.position.x += 0.1
    run(8, { brake: true })
    assert.equal(f.phase, 'recover')
    assert.ok(rest.distanceTo(tip()) < 0.001)
    console.log(fps + ' fps, tip speed in m/s', { cruise, boost, brake })
  }
}
