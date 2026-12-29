import { castTime } from './freight.js'
import { masts, pin } from './mooring.js'
import { mix, ramp } from './route.js'

// Let the orbit follow a moving target during the two yard operations.
// The frame is a function of elapsed time, so pausing or missing a frame
// cannot kick the camera. Any manual view change hands it back immediately.
export function dockCamera(camera, controls, reduced = matchMedia('(prefers-reduced-motion: reduce)')) {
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
  function lineFrame(run, u) {
    // The customs tower overlooks one side of the mast. Shoot from
    // above the railway on the other side. On a tall screen the camera
    // starts farther back, so clear the hangar roof before dollying in.
    const gap = run.approach
    const azimuth = -0.34 - 0.43 * u
    frame(
      -pin - gap.along * 0.47,
      -2.85 + u * 1.25,
      mix(94, 54, u),
      masts[run.to].dir > 0 ? Math.PI - azimuth : azimuth,
      mix(0.35, 0.105, u),
      gap.offset * 0.36,
    )
  }
  function update(run) {
    if (!shot) return
    if (shot !== run.phase || reduced.matches) return cancel()
    const t = run.phaseTime
    if (shot === 'casting') {
      // Start on the free side of the mast, then let the orbit settle
      // astern. Stay on that same orbit when the captain gets the helm.
      const rise = ramp(0.7, castTime - 1.2, t)
      const swing = ramp(1.3, castTime - 0.85, t)
      const azimuth = mix(-0.4, 0.98, swing)
      const wide = Math.max(255, 87 + 45 / Math.tan((camera.fov * Math.PI) / 360) / 0.57)
      frame(
        -113 * (1 - rise),
        mix(-4.2, 0, rise),
        mix(76, wide, rise),
        masts[run.from].dir > 0 ? Math.PI - azimuth : azimuth,
        0.17 + 0.22 * rise - 0.135 * swing,
      )
    } else {
      lineFrame(run, ramp(0.01, 1, t / run.line.until))
    }
  }
  function start(run) {
    if (reduced.matches) {
      if (run.phase === 'hauling') lineFrame(run, 0)
      return
    }
    shot = run.phase
    update(run)
  }
  return { start, cancel, update }
}
