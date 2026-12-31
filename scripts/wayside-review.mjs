import { projectionTest } from './bridge-light-test.mjs'
import { linkageTest } from './linkage-test.mjs'
import { review } from './review.mjs'
import { sailings, crossings } from '../src/passage/wayside.js'
import { observerAt } from '../src/passage/route.js'

await review(
  'wayside',
  async (page, out, errors) => {
    await page.evaluate(() =>
      [...document.querySelectorAll('style')]
        .find((el) => el.textContent.includes('body > :not(canvas)'))
        .remove(),
    )
    await linkageTest(page)
    await projectionTest(page, out)
    await page.keyboard.press('1')
    await page.click('#sail')
    await page.click('[data-action=start]')
    await page.keyboard.press('1')
    await page.addStyleTag({ content: 'body > :not(canvas) {display:none!important}' })
    async function still(name, s, t, altitude, elapsed, cam, target = [0, 0, 0], hour = 7) {
      const position = { s, t, altitude, pitch: 0, roll: 0, heading: 90 }
      await page.evaluate(
        ({ position, observer, elapsed, cam, target, hour }) => {
          const {
            passage: { trip },
            camera,
            controls,
          } = lounge
          trip.pause(true)
          trip.elapsed = elapsed
          Object.assign(trip.ship, position)
          trip.clock.utcMs = Date.UTC(1936, 5, 1, hour, 30) + Math.round(elapsed * 1000)
          trip.clock.setObserver(observer)
          controls.target.fromArray(target)
          camera.position.fromArray(cam)
          controls.update()
        },
        { position, observer: observerAt(position), elapsed, cam, target, hour },
      )
      await page.waitForTimeout(360)
      await page.screenshot({ path: out + '/' + name + '.jpg', quality: 94 })
      console.log(name, errors[0] || '')
    }
    for (const [i, [s, t, k, h, left]] of crossings.entries()) {
      const seconds = (-left * Math.hypot(k, 1) + 150 - 137 * i) / (13 + i * 1.52)
      await still(
        'railway' + i,
        s,
        t,
        h + 180,
        seconds,
        [222, -109, (k > 0 ? -1 : 1) * 189],
        [0, -174, 0],
      )
      await still('overflight' + i, s - 296, t, 2050, seconds, [154, 160, 169])
    }
    const [s, t, x, z, h] = sailings[0]
    await still(
      'packet',
      s + Math.cos(1.79) * x,
      t + Math.sin(1.79) * z,
      h + 172,
      0,
      [102, -112, 82],
      [0, -170, 0],
    )
    for (const [s, name, t, altitude] of [
      [3500, 'lake', 0, 880],
      [74500, 'links', 0, 1680],
      [151000, 'silver', 0, 1750],
      [183000, 'needles', 0, 1960],
      [223000, 'verde', 0, 1540],
    ]) {
      await still(name, s, t, altitude, s / 30, [-148, 115, -207])
      await still(name + '-reverse', s, t, altitude, s / 30, [161, 41, 169])
      // Same route and morning sun as the airborne exercise.
      await still(name + '-dawn', s, t, 2050, s / 30, [174, 66, 195], [0, 0, 0], 4)
      await still(name + '-dawn-bow', s, t, 2050, s / 30, [-171, 53, -186], [0, 0, 0], 4)
    }
  },
  { viewport: { width: 1440, height: 900 } },
)
