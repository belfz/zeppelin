import assert from 'node:assert/strict'
import { Box3, Vector3, PerspectiveCamera, EventDispatcher, Ray } from 'three'
import { attitude } from '../src/ship-shadows.js'
import { deg } from '../src/passage/route.js'
import { dockCamera } from '../src/passage/camera.js'
import { berthHeight, masts, pin, fromYard, yardPosition } from '../src/passage/mooring.js'
import { refusal } from '../src/passage/approach.js'
import { advance, prepared } from './dispatch-fixture.mjs'

// Keep both ends of the hawser in shot and clear of yard buildings.
// Use conservative boxes around the two silhouettes in depot.js and
// port-art.js, measured in metres from the foot of the mooring mast.
function skyline(m) {
  const y = berthHeight
  const rail = m.id === 'valdora' ? -1 : 1
  const block = (x, z, width, depth, height) =>
    new Box3(
      new Vector3(x - width / 2, -y, z - depth / 2),
      new Vector3(x + width / 2, height - y, z + depth / 2),
    )
  return {
    tower: block(0, -81 * rail, 14, 14, rail < 0 ? 40 : 24),
    shed: block(-96, 135 * rail, 225, 69, 43),
    tank: block(-86, -68 * rail, 15, 15, 27),
  }
}

function sightline(c, point, obstacles) {
  const sight = new Ray(c, point.clone().sub(c).normalize())
  for (const [label, box] of Object.entries(obstacles)) {
    const hit = sight.intersectBox(box, new Vector3())
    if (hit && hit.distanceTo(c) <= point.distanceTo(c)) return label
  }
}

let count = 0
for (const to of Object.keys(masts)) {
  const run = prepared({ from: to === 'seeburg' ? 'valdora' : 'seeburg', to, scenario: 'quiet' })
  advance(run, 10)
  const m = masts[run.to]
  const scenery = skyline(m)
  for (const aspect of [390 / 844, 1440 / 900, 844 / 390]) {
    const halfWidth = Math.min(0.59, 0.87 * aspect)
    const camera = new PerspectiveCamera((2 * Math.atan(halfWidth / aspect)) / deg, aspect, 0.48, 75000)
    const controls = new EventDispatcher()
    controls.target = new Vector3()
    controls.update = () => {
      camera.lookAt(controls.target)
      camera.updateMatrixWorld()
    }
    for (const matches of [false, true]) {
      const shot = dockCamera(camera, controls, { matches })
      for (const [along, offset, yaw, height] of [
        [54, 0, 0, 0],
        [62, 0, 0, 0],
        [16, 0, 0, 0],
        [57, -16, -12, 6],
        [57, 16, 12, 6],
        [57, -16, 12, 0],
        [57, 16, -12, 0],
      ]) {
        const ship = run.ship
        delete ship.tow
        Object.assign(ship, {
          ...fromYard(m, -(pin * Math.cos(yaw * deg) + along), offset - pin * Math.sin(yaw * deg)),
          altitude: m.altitude + height,
          heading: m.heading + yaw,
          pitch: 0,
          roll: 0,
          turn: 0,
          climb: 0,
          airspeed: 5,
          order: 5,
          pitchRate: 0,
        })
        run.rate = 1
        run.helm = true
        run.port = null
        run.transition('cruise')
        assert.equal(refusal(run.approach), '')
        assert.equal(run.order('line'), '')
        shot.start(run)
        const dt = run.line.until / 32
        for (let frame = 0; frame < 32; frame++) {
          shot.update(run)
          const { x, z } = yardPosition(m, ship)
          const toYard = (p) =>
            p
              .clone()
              .applyQuaternion(attitude(ship).invert())
              .applyAxisAngle(new Vector3(0, 1, 0), (m.heading - ship.heading) * deg)
              .add(new Vector3(-x, ship.altitude - m.altitude, -z))
          const eye = toYard(camera.position)
          const nose = toYard(new Vector3(-pin, 0, 0))
          const socket = new Vector3()
          for (const point of [nose, nose.clone().multiplyScalar(0.5), socket]) {
            const obstruction = sightline(eye, point, scenery)
            const screen = point
              .clone()
              .sub(toYard(new Vector3()))
              .applyAxisAngle(new Vector3(0, 1, 0), (ship.heading - m.heading) * deg)
              .applyQuaternion(attitude(ship))
              .project(camera)
            const visible =
              screen.z < 1 && screen.z > -1 && Math.abs(screen.x) < 0.9 && Math.abs(screen.y) < 0.85
            if (obstruction || !visible)
              assert.fail(
                JSON.stringify({
                  obstruction,
                  to: run.to,
                  aspect,
                  matches,
                  along,
                  offset,
                  yaw,
                  frame,
                  screen,
                  eye,
                  point,
                }),
              )
          }
          advance(run, dt)
          count++
        }
      }
    }
  }
}
console.log('Verified', count, 'winch views on both sides of the Alps.')
