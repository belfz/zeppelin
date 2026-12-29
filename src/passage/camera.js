import { pin } from './mooring.js'
import { mix, ramp } from './route.js'

// Let the orbit follow a moving target during the two yard operations.
// The frame is a function of elapsed time, so pausing or missing a frame
// cannot kick the camera. Any manual view change hands it back immediately.
export function dockCamera(camera, controls) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let shot
  function cancel() {
    shot = null
  }
  controls.addEventListener('start', cancel)

  function frame(x, y, distance, azimuth, elevation, z = 0) {
    // Preserve horizontal coverage in the narrower portrait frustum.
    const halfWidth = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect
    const radius = distance * Math.max(1, 0.59 / halfWidth)
    controls.target.set(x, y, z)
    camera.position.setFromSphericalCoords(radius, Math.PI / 2 - elevation, azimuth).add(controls.target)
    controls.update()
  }
  function update(run) {
    if (!shot) return
    if (shot !== run.phase || reduced.matches) return cancel()
    const t = run.phaseTime
    if (shot === 'casting') {
      // Watch the bow separate. Pull back above the yard and keep most
      // of the camera's compass bearing as the hull swings away below.
      const rise = ramp(0.6, 13, t),
        turn = ramp(6, 37, t),
        exit = ramp(18, 43, t)
      frame(
        -109 * (1 - rise),
        -6 + 6 * rise,
        86 + 184 * rise - 22 * exit,
        -0.46 - 0.56 * rise + 1.79 * turn,
        0.145 + 0.17 * rise - 0.346 * exit,
      )
    } else {
      const u = ramp(0.01, 1, t / run.line.until)
      const gap = run.approach
      frame(
        -pin - gap.along * 0.47,
        -4.7 + u * 3.1,
        mix(105, 54, u),
        -0.31 - 0.46 * u,
        0.164 - 0.077 * u,
        gap.offset * 0.36,
      )
    }
  }
  function start(run) {
    if (reduced.matches) {
      if (run.phase === 'hauling') frame(-pin - run.approach.along * 0.49, -5, 101, -0.34, 0.17)
      return
    }
    shot = run.phase
    update(run)
  }
  return { start, cancel, update }
}
