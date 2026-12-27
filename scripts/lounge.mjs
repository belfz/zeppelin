import { WALK_SPEED } from '../src/walk.js'

// Fixed in ship coordinates. Keep these poses independent of the room menu.
export const views = [
  { name: 'entrance', x: 66, y: -9.05, yaw: 1.42, pitch: -0.085 },
  { name: 'opposite', x: 90.9, y: -7.45, yaw: -1.58, pitch: -0.065 },
  { name: 'handrail', x: 76, y: -11.7, yaw: 0, pitch: -0.245 },
  { name: 'seating', x: 76, y: -9.14, yaw: 0, pitch: -0.30 },
  { name: 'upholstery', x: 75.31, y: -7.8, yaw: -0.39, pitch: -0.94 },
  { name: 'teatime', x: 76, y: -8.25, yaw: 0, pitch: -0.96 },
  { name: 'joinery', x: 73.65, y: -7.31, yaw: 0.38, pitch: -0.52 },
]

export const route = { from: 73, to: 79, speed: WALK_SPEED, y: -10.95, pitch: -0.22, warmup: 2, passes: 12 }

// Playwright runs this function in the page. Three schedules its next frame
// before this observer, so draw counts and player position describe the same frame.
export async function walkBay(route) {
  const { walk, renderer } = window.lounge
  const { from, to, y, pitch, warmup, passes } = route
  const nextFrame = () => new Promise(requestAnimationFrame)
  const samples = []
  Object.assign(walk, { x: from, y, pitch, yaw: 0, phase: 0, bob: 0 })
  // Shorten the last step of every pass to hit the post exactly, even at low frame rates.
  let end = from
  window.lounge.beforeStep = (dt) => {
    walk.yaw = Math.atan2((from + to) / 2 - walk.x, -7.1 - y)
    const speed = dt > 0 ? Math.max(-1, Math.min(1, (end - walk.x) / (route.speed * dt))) : 0
    walk.stick.set(speed * Math.cos(walk.yaw), -speed * Math.sin(walk.yaw))
  }
  let last = await nextFrame()
  for (let pass = 0; pass < warmup + passes; pass++) {
    end = pass % 2 ? from : to
    const started = last
    while (Math.abs(end - walk.x) > 0.00001) {
      const time = await nextFrame()
      if (time - started > 30000 || Math.abs(walk.y - y) > 0.001)
        throw Error('Lounge walk blocked or off course')
      if (pass >= warmup) samples.push([pass - warmup + 1, walk.x, time - last, renderer.info.render.calls])
      last = time
    }
  }
  delete window.lounge.beforeStep
  walk.stick.set(0, 0)
  return samples
}

// Untimed check. Walk the inner aisle, cross the promenade and look back.
// Use the normal collision and camera updates all the way to the rail.
export async function approachRail({ entrance, handrail, speed }) {
  const { walk } = window.lounge
  Object.assign(walk, entrance, { bob: 0, phase: 0 })
  const frame = () => new Promise(requestAnimationFrame)
  for (const [axis, yaw] of [['x', Math.PI / 2], ['y', Math.PI]]) {
    const remaining = () => Math.abs(handrail[axis] - walk[axis])
    walk.turn(yaw - walk.yaw, 0)
    const start = performance.now()
    window.lounge.beforeStep = (dt) => walk.stick.set(0, dt ? -Math.min(1, remaining() / (speed * dt)) : 0)
    while (remaining() > 0.00001) {
      if ((await frame()) - start > 20000) throw Error('Route to handrail blocked on ' + axis)
    }
  }
  delete window.lounge.beforeStep
  walk.stick.set(0, 0)
  walk.turn(handrail.yaw - walk.yaw, walk.pitch - handrail.pitch)
  while (walk.bob > 0.00001) await frame()
  return [walk.x, walk.y, walk.yaw, walk.pitch]
}
