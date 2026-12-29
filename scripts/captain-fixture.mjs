import assert from 'node:assert/strict'

// Use the public controls, with a shortened wait between orders in the
// instrumented review build. Production file tests use the browser clock.
export async function captain(page, out, errors, touch = false) {
  page.on('pageerror', (e) => console.log(e.stack))
  await page.evaluate(() =>
    [...document.querySelectorAll('style')]
      .find((el) => el.textContent.includes('body > :not(canvas)'))
      .remove(),
  )
  page.setDefaultTimeout(7500)
  const press = (k) => page.keyboard.press(k)
  const click = (sel) => (touch ? page.tap(sel) : page.click(sel))
  const action = (name) => click('[data-action=' + name + ']')
  const load = (name) => click('[data-load=' + name + ']')
  const use = () => (touch ? click('#ladder') : press('e'))
  const shot = async (label) => {
    await page.waitForTimeout(330)
    await page.screenshot({ path: out + '/' + label + '.jpg', quality: 94 })
    console.log(label)
    assert.deepEqual(errors, [])
  }
  const advance = async (seconds, keys = {}) =>
    page.evaluate(
      async ({ seconds, keys }) => {
        const r = lounge.passage.trip
        r.advance(seconds, (dt, v) => r.step(dt, v, keys))
        r.clock.disconnect()
        await new Promise(requestAnimationFrame)
        await new Promise(requestAnimationFrame)
      },
      { seconds, keys },
    )
  const wait = (stage) =>
    page.waitForFunction((stage) => lounge.passage.handling?.stage === stage, stage)
  const lift = async (bay, turn = false) => {
    if (bay) await load(bay)
    if (turn) await load('rotate')
    await load('operate')
    await advance(10)
    await wait('raised')
    await load('operate')
    await advance(18)
    await wait('done')
    await advance(2)
    await wait('idle')
  }
  const begin = async (scenario, job = 'accept', from = 'seeburg') => {
    await click('nav button[data-mode="exterior"]')
    await click('#sail')
    await action(from)
    await action('freight')
    await action('scene-' + scenario)
    await action(job)
  }
  const depart = async (scenario, from) => {
    await begin(scenario, 'accept', from)
    await use()
    await lift()
    await load('bridge')
    await click('#quay')
    await click('#quay')
    await advance(44)
    assert.equal(await page.evaluate(() => lounge.passage.trip.phase), 'cruise')
  }
  const stop = async (name) => {
    await click('#location')
    const entry = page.locator('#list').getByText(name, { exact: true })
    if (touch) await entry.tap()
    else await entry.click()
    await page.evaluate(() => lounge.walk.releaseMouse())
  }
  return { advance, click, action, load, use, shot, press, wait, lift, begin, depart, stop }
}
