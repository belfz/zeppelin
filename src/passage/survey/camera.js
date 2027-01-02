import { PerspectiveCamera, Vector3 } from 'three'
import { deg, mix, ramp, route, tick } from '../route.js'
import { hoistPose, contactAge } from './deployment.js'
import { surveyHatch, surveyTravel, waterPosition } from './physics.js'

// All three shots use the real cradle and lake. The final camera tracks
// the measured splash, so drifting beyond a buoy won't lose the subject.
export function surveyCamera() {
  const camera = new PerspectiveCamera(40, 1, 0.045, 75000)
  const target = new Vector3(),
    boom = new Vector3(),
    vertical = new Vector3(0, 1, 0)
  const [x, , y] = surveyHatch
  const atRelease = new Vector3(x - 125, y - surveyTravel + 0.15, 0)
  const rail = new Vector3(x - 125 - 8.3, y - surveyTravel - 1.2, 11.6)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let outside,
    inset = 0
  function aim(run, root, panel) {
    const { ship, deployment: lift } = run
    const drop = run.freight[0].drop
    const { open, lift: travel } = hoistPose(run)
    // Retrace the camera move with the slings if the captain recalls the load.
    const frame = lift?.reversal != null ? 2 * lift.reversal - run.steps : run.steps
    const time = lift ? (frame - lift.start) * tick : 0
    if (!lift) inset = panel
    outside = !!drop || travel > 0.4
    camera.clearViewOffset()
    camera.up.set(0, 1, 0)
    if (drop) {
      // Hold the horizon on the water even as the airship springs up.
      const age = contactAge(run, drop)
      const u = ramp(-1, 5, age)
      const { s, t, altitude } =
        age < 0 ? waterPosition(drop.origin, drop.velocity, age + drop.seconds) : drop
      const water = drop.altitude - ship.altitude
      const high = Math.max(0, altitude - drop.altitude - 1.35)
      target.set(ship.s - s, water + 0.26 + high * 0.94, ship.t - t)
      boom.set(-7.3 + (reduced.matches ? 0 : u * 3.2), 0, 9.5)
      boom.applyAxisAngle(vertical, -(drop.heading - route.course) * deg)
      camera.position.copy(target).add(boom)
      camera.position.y = water + 3.45 + high * 0.36 + u * 0.6
      camera.up.applyQuaternion(root.quaternion)
      camera.position.applyQuaternion(root.quaternion)
      target.applyQuaternion(root.quaternion)
      // Start on the very same frame as the hanging load. Let the
      // horizon take over during free fall, before the skids touch.
      const release = 1 - ramp(-drop.seconds, -0.15, age)
      target.lerp(atRelease, release)
      camera.position.lerp(rail, release)
      camera.up.lerp(vertical, release).normalize()
      camera.fov = mix(33 + high * 1.2, 42, release)
    } else if (outside) {
      const centre = y - travel * surveyTravel
      camera.position.set(x - 125 - 8.3, Math.min(centre - 1.2, -28), 11.6)
      target.set(x - 125, Math.min(centre + 0.15, -21), 0)
      camera.fov = 42
    } else {
      const tilt = reduced.matches ? 0 : ramp(0, 3.5, time)
      camera.position.set(11.25 + 1.9 * tilt, -12.15 + 0.85 * tilt, 5.55 - 1.65 * tilt)
      target.set(x - 125 + 0.25, y - 0.35 - travel * surveyTravel, 0)
      camera.fov = mix(36, 55, open)
    }
    camera.aspect = innerWidth / innerHeight
    camera.lookAt(target)
    if (open < 1 && !outside && inset)
      camera.setViewOffset(
        innerWidth,
        innerHeight,
        (-inset * (1 - open)) / 2,
        0,
        innerWidth,
        innerHeight,
      )
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  return {
    aim,
    camera,
    get outside() {
      return outside
    },
  }
}
