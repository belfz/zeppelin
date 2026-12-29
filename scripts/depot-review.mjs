import { review } from './review.mjs'
import { captain } from './captain-fixture.mjs'
import assert from 'node:assert/strict'

await review(
  'depot',
  async (page, out, errors) => {
    const { click, action, press, shot, advance } = await captain(page, out, errors)
    page.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(-800))
    })
    await press('1')
    for (const [id, side] of [
      ['seeburg', 1],
      ['valdora', -1],
    ]) {
      await click('#sail')
      await action(id)
      await action('freight')
      await action('close')
      const hide = await page.addStyleTag({ content: 'body > :not(canvas) {display:none!important}' })
      async function orbit(name, from, to) {
        await page.evaluate(
          ({ from, to }) => {
            const { camera, controls } = lounge
            controls.target.fromArray(to)
            camera.position.fromArray(from)
            controls.update()
          },
          { from, to },
        )
        await shot(id + '-' + name)
      }
      const position = () =>
        page.evaluate(() => {
          const view = lounge.ship.parent
          const clock = view.getObjectByName('Valdora · station clock'),
            beam = view.getObjectByName('Seeburg · rotating beacon')
          return {
            angle: beam.rotation.y,
            minute: clock.material.map.version,
            ship: lounge.passage.trip.ship.heading,
          }
        })
      await orbit('morning', [-71, 3, -41 * side], [-124, -12, -81 * side])
      const now = await position()
      await advance(85)
      const later = await position()
      assert.equal(now.ship, side > 0 ? 302 : 122)
      if (side > 0) assert.ok(later.angle > now.angle)
      else assert.ok(later.minute > now.minute)
      await page.evaluate(() => lounge.passage.trip.clock.setTime(Date.UTC(1936, 5, 1, 8, 15)))
      await orbit('station', [-88, -1, -28 * side], [-124, -7, -81 * side])
      await orbit('yard', [-99, 11, 45 * side], [-48, -21, 77 * side])
      await orbit('stores', [-104, -5, -55 * side], [-36, -19, -83 * side])
      await orbit('mast', [-187, 10, -44 * side], [-125, -6, 0])
      await page.evaluate(() => lounge.passage.trip.clock.setTime(Date.UTC(1936, 5, 1, 21, 30)))
      await orbit('evening', [-168, 1, -101 * side], [-65, -10, 0])
      await hide.evaluate((el) => el.remove())
      await press('p')
      await action('viewer')
    }
  },
  { viewport: { width: 1440, height: 900 } },
)
