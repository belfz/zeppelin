import assert from 'node:assert/strict'
import { review } from './review.mjs'

await review('boarding', async (page, output, errors) => {
  const shot = async (name) => {
    await page.waitForTimeout(340)
    await page.screenshot({ path: output + '/' + name + '.jpg', quality: 94 })
    assert.deepEqual(errors, [])
    console.log(name)
  }
  async function pose(name, stop, extra = {}) {
    await page.evaluate(
      ({ stop, extra }) => {
        const { walk } = window.lounge
        walk.go(stop)
        Object.assign(walk, extra)
      },
      { stop, extra },
    )
    await shot(name)
  }
  const state = (moored, stop = 5) =>
    page.evaluate(
      ({ moored, stop }) => {
        const choose = document.querySelector('#berth')
        choose.value = moored ? 'moored' : 'flight'
        choose.onchange()
        if (moored && window.lounge.walk.nav.access.stop !== stop) {
          const slider = document.querySelector('#hoist')
          slider.value = stop
          slider.oninput()
        }
        const p = window.lounge.walk.nav.access
        return [p.moored, p.stop]
      },
      { moored, stop },
    )
  async function orbit(name, mode, centre, eye) {
    await page.keyboard.press(mode)
    await page.evaluate(
      ({ eye, centre }) => {
        const { camera, controls } = window.lounge
        controls.minDistance = 1
        controls.target.fromArray(centre)
        camera.position.fromArray(eye)
        controls.update()
      },
      { eye, centre },
    )
    await shot(name)
  }
  await page.evaluate(() => {
    window.lounge.voyage.setTime(Date.UTC(1936, 5, 1, 13))
    window.lounge.lighting.update({ automatic: true })
  })
  await pose('stair', 'Saloon stairs')
  for (const id of ['flight', 'moored']) {
    const open = id === 'moored'
    await page.keyboard.press('3')
    assert.deepEqual(await state(open), [open, 5])
    await pose('landing-' + id, 'B Deck landing', { y: 1.13, pitch: -0.28 })
    await pose('well-' + id, 'Freight hatch')
    await orbit('underside-' + id, '1', [-32, -21, 4], [-17, -26, 13])
    await orbit('belly-' + id, '1', [1, -20, -4.5], [14, -25, -11])
    await orbit('section-' + id, '2', [-33, -18, 2], [-27, -17, 18])
    await orbit('hold-' + id, '2', [1, -16, -4.6], [4, -14, -19])
  }
  await page.keyboard.press('3')
  await pose('boarding', 'B Deck landing', { level: 'stage', x: 93, y: -12.61, yaw: 0, pitch: 0.42 })
  assert.deepEqual(await state(false), [true, 5])
  await pose('ascent', 'B Deck landing', { x: 91.05, y: 0.96, pitch: 0.24 })
  await pose('tackle', 'Freight hatch', { x: 122.8, y: 4.7, yaw: 1.53, pitch: 0.17 })
  for (const step of [0, 1, 2, 3, 4, 5]) {
    assert.deepEqual(await state(true, step), [true, step])
    if (step === 1) assert.deepEqual(await state(false), [true, step])
    await shot('lift-' + step)
  }
  assert.deepEqual(await state(false), [false, 5])
})
