import assert from 'node:assert/strict'

// Start with a free cursor on board. Exercise the real camera buttons and
// shortcuts in both builds, including an actual orbit with damping still live.
export async function checkWalkReturn(page, game) {
  const press = (key) => page.keyboard.press(key)
  const click = (mode) => page.click('nav [data-mode=' + mode + ']')
  const room = page.locator('#location span')
  const range = page.locator('#route-card strong')
  const read = () => page.evaluate(() => window.pose)
  const locked = () =>
    page.waitForFunction(() => document.pointerLockElement === document.querySelector('#view'))
  const release = async () => {
    await press(game ? 'Tab' : 'Escape')
    await page.waitForFunction(() => !document.pointerLockElement)
  }
  const look = (movementX, movementY) =>
    page.dispatchEvent('#view', 'mousemove', { movementX, movementY })

  for (const { stop, key, turn, buttons } of [
    { stop: 'Lounge', key: 'a', turn: -510, buttons: true },
    { stop: 'B Deck landing', key: 'w', turn: 94, buttons: false },
  ]) {
    await page.click('#location')
    await page.locator('#list button').getByText(stop, { exact: true }).click()
    await locked()
    await page.waitForFunction(
      (name) => document.querySelector('#location span').textContent === name,
      stop,
    )
    // Move away from the destination and turn on both axes. Restoring just
    // the room name, the previous deck or the original arrival must fail.
    const arrival = await read()
    await page.keyboard.down(key)
    await page.waitForFunction(
      ([x, , z]) => Math.hypot(pose.pos[0] - x, pose.pos[2] - z) > 0.4,
      arrival.pos,
    )
    await page.keyboard.up(key)
    await look(-28, -18)
    await look(turn, 8)
    await page.waitForFunction(
      (p) => Math.abs(pose.yaw - p.yaw) > 0.15 && pose.pitch !== p.pitch,
      arrival,
    )
    const before = await read()
    if (buttons) {
      await release()
      await click('exterior')
    } else await press('1')
    await page.waitForFunction((near) => !document.pointerLockElement && pose.near !== near, before.near)
    const outside = await read()
    const from = game && (await range.textContent())
    await page.mouse.move(820, 420)
    await page.mouse.down()
    await page.mouse.move(470, 310, { steps: 8 })
    await page.mouse.up()
    await page.waitForFunction(
      ([x, , z]) => Math.hypot(pose.pos[0] - x, pose.pos[2] - z) > 30,
      outside.pos,
    )
    if (game)
      await page.waitForFunction(
        (s) => document.querySelector('#route-card strong').textContent !== s,
        from,
      )
    if (buttons) await click('interior')
    else await press('3')
    await locked()
    await page.waitForFunction((near) => pose.near === near, before.near)
    assert.equal(await room.textContent(), stop)
    const after = await read()
    // Both floors are flat. Use the resting eye height on that deck so
    // the last footstep's vertical bob doesn't enter the comparison.
    assert.deepEqual(after.pos, [before.pos[0], arrival.pos[1], before.pos[2]])
    assert.deepEqual(after.angles, before.angles)
    await look(2, -1)
    await page.waitForFunction((p) => pose.yaw !== p.yaw, before)
    const turned = await read()
    assert.ok(Math.abs(turned.yaw - before.yaw - 0.006) < 1e-6)
    assert.ok(Math.abs(turned.pitch - before.pitch - 0.003) < 1e-6)

    // Reselecting the active view should leave both the eye and the cursor alone.
    await press('3')
    await page.evaluate(() => new Promise(requestAnimationFrame))
    assert.deepEqual(await read(), turned)
    await locked()
    await release()
    await click('interior')
    await page.evaluate(() => new Promise(requestAnimationFrame))
    assert.deepEqual(await read(), turned)
    assert.equal(await page.textContent('#tips span'), 'Click to look')
  }
  console.log(game ? 'Underway' : 'Sandbox', 'resumed both walks and mouse look after orbit.')
}
