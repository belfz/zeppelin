import assert from 'node:assert/strict'

// Fly the production builds from the visible compass and altimeter. The
// quick runs advance frame timestamps between inputs, never ship state.
export async function takeoff(page, { touch = false, quick = true, handover } = {}) {
  const panel = page.locator('#quadrant')
  const order = async (key, cmd) =>
    touch ? page.tap('[data-order=' + cmd + ']') : page.keyboard.press(key)
  const wait = async (target, ms) => {
    if (quick) await page.evaluate((dt) => (window.skipMs = dt), ms)
    await page.waitForFunction(
      (target) => {
        const read = (name) =>
          parseFloat(document.querySelector('[data-value=' + name + ']').textContent)
        const error = ((read('heading') - read('course') + 540) % 360) - 180
        const ready =
          target === 'hand'
            ? document.querySelector('#quadrant:not(.casting) [data-axis=rise]')?.offsetWidth
            : target === 'turn'
              ? Math.abs(error) < 5
              : target === 'height'
                ? read('altitude') >= 1975
                : Math.abs(read('climb')) < 0.25
        if (ready) window.skipMs = 0
        return !!ready
      },
      target,
      { timeout: quick ? 35000 : target === 'height' ? 360000 : 120000 },
    )
  }
  await page.waitForSelector('#quadrant.casting')
  await page.waitForSelector('#orders:has-text("Undocking")')
  await wait('hand', 430)
  if (handover) await handover()
  assert.match(await page.textContent('#orders'), /You have control/)
  for (const name of ['altitude', 'heading'])
    assert.equal(await panel.locator('[data-order=' + name + ']').getAttribute('aria-pressed'), 'false')
  assert.equal(parseFloat(await page.textContent('[data-value=order]')) + 0, 0)
  const session = touch ? await page.context().newCDPSession(page) : null
  const point = async (name, id) => {
    const { x, y, width, height } = await page.locator('[data-axis=' + name + ']').boundingBox()
    return { x: x + width / 2, y: y + height / 2, id }
  }
  const fingers = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  await order('v', 'cruise')
  if (touch) {
    await fingers('touchStart', [await point('rise', 1), await point('starboard', 2)])
  } else {
    await page.keyboard.down('ArrowUp')
    await page.keyboard.down('d')
  }
  await wait('turn', 440)
  if (touch) await fingers('touchEnd', [])
  else await page.keyboard.up('d')
  await order('c', 'plot')
  if (touch) await fingers('touchStart', [await point('rise', 1)])
  await wait('height', 370)
  if (touch) await fingers('touchEnd', [])
  else await page.keyboard.up('ArrowUp')
  await wait('settle', 150)
  await order('j', 'altitude')
  await order('c', 'plot')
  assert.ok(Math.abs(parseFloat(await page.textContent('[data-value=altitude]')) - 2050) < 100)
  if (session) await session.detach()
}
