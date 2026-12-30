import assert from 'node:assert/strict'

// Use the same new game button and saved random seed as a normal voyage.
// These seeds give two quiet legs, a fault after one hour on the first leg,
// or a fault after one hour on the second leg. Never edit a live order.
export async function freightOffice(page, action, faultOnLeg = 0) {
  const seed = [1, 40078, 7270][faultOnLeg]
  await page.locator('[data-action=freight]').evaluate((button, seed) => {
    button.addEventListener(
      'click',
      () => {
        const random = Math.random
        Math.random = () => {
          Math.random = random
          return seed / 0x100000000
        }
      },
      { once: true },
    )
  }, seed)
  await action('freight')
}

export async function browseTo(page, action, key) {
  const front = page.locator('[data-action=accept]')
  await front.waitFor()
  const count = (await page.locator('.back-sheet').count()) + 1
  for (let i = 0; i < count; i++) {
    if ((await front.getAttribute('data-mission')) === key) return
    await action('next')
  }
  assert.fail('Missing mission ' + key)
}
