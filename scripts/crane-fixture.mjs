import assert from 'node:assert/strict'

import { readFileSync } from 'node:fs'
import { holdPlan } from '../src/passage/stowage.js'

const plan = holdPlan(JSON.parse(readFileSync('public/deck.json')))
const [x, y] = plan.loading

// Read the accessible travel gauges. Only physical key or touch holds
// move a motor, including in the uninstrumented portable file.
export function crane(page, touch = false, advance) {
  const button = (name) => '[data-load=' + name + ']'
  const action = (name, key) => (touch ? page.tap(button(name)) : page.keyboard.press(key))
  const wait = (sel) => page.waitForSelector(sel, { timeout: 9500 })
  const operate = () => action('operate', 'e')
  const turn = async () => {
    await action('rotate', 'r')
    if (advance) await advance(0.55)
    await wait('[data-load=rotate]:enabled')
  }
  async function travel(bay) {
    const spot = bay === 'S04' ? { x, y } : plan.stations[bay]
    const meters = page.locator('#loading-desk [role=meter]')
    let session
    if (touch) session = await page.context().newCDPSession(page)
    try {
      for (const horizontal of [true, false]) {
        const index = horizontal ? 0 : 1
        const destination = horizontal ? spot.x : spot.y
        const diff = destination - Number(await meters.nth(index).getAttribute('aria-valuenow'))
        if (Math.abs(diff) < 0.45) continue
        const positive = diff > 0
        const direction = horizontal ? (positive ? 'right' : 'left') : positive ? 'up' : 'down'
        const key = { right: 'd', left: 'a', down: 's', up: 'w' }[direction]
        if (touch) {
          const box = await page.locator('[data-move=' + direction + ']').boundingBox()
          await session.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
          })
        } else await page.keyboard.down(key)
        try {
          await page.waitForFunction(
            ({ index, destination, positive }) => {
              const dial = document.querySelectorAll('#loading-desk [role=meter]')[index]
              return (
                (destination - Number(dial.getAttribute('aria-valuenow'))) * (positive ? 1 : -1) < 0.58
              )
            },
            { index, destination, positive },
            { timeout: 7900 },
          )
        } finally {
          if (touch)
            await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
          else await page.keyboard.up(key)
        }
      }
    } finally {
      await session?.detach()
    }
    await page.locator('[data-pad=' + bay + '].active').waitFor({ state: 'attached', timeout: 3000 })
  }
  async function raise() {
    await wait('[data-load=operate]:enabled')
    await operate()
    if (advance) await advance(5)
    await wait('[data-load=rotate]')
  }
  async function lower() {
    await wait('[data-load=operate]:enabled')
    await operate()
    if (advance) await advance(3)
    await wait('[data-load=operate]:enabled')
    assert.ok(!(await page.locator(button('rotate')).isVisible()))
  }
  async function lift(bay = 'P03', rotate = false) {
    if (await page.locator('[data-pad=S04].source').count()) await travel('S04')
    await raise()
    await travel(bay)
    if (rotate) await turn()
    await lower()
  }
  return { travel, operate, turn, raise, lower, lift }
}
