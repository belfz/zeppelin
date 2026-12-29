import assert from 'node:assert/strict'
import { mobileDevice, preference, selectExperience } from '../src/experience.js'

const desktop = {
  agent: 'Firefox',
  platform: 'Win32',
  points: 0,
  coarse: false,
  fine: true,
  hover: true,
}
const hybrid = { ...desktop, points: 10 }
const phone = {
  agent: 'Android',
  platform: 'Linux armv8l',
  points: 5,
  coarse: true,
  fine: false,
  hover: false,
}
for (const laptop of [desktop, hybrid, { ...hybrid, coarse: true }])
  assert.equal(mobileDevice(laptop), false)
for (const mobile of [
  phone,
  { ...hybrid, platform: 'MacIntel' },
  { ...hybrid, agent: 'Android' },
  { ...phone, agent: 'Linux' },
  { ...phone, agent: 'Firefox', points: 0 },
  { ...hybrid, mobile: true },
])
  assert.equal(mobileDevice(mobile), true)
for (const mobile of [false, true])
  for (const released of [false, true]) {
    const choose = (requested, saved) => selectExperience({ requested, saved, mobile, released })
    assert.equal(choose(), mobile && released ? 'viewer' : 'desktop')
    assert.equal(choose('unknown', 'typo'), choose())
    assert.equal(choose('choose'), 'choose')
    assert.equal(choose('viewer', 'desktop'), 'viewer')
    assert.equal(choose('desktop', 'viewer'), mobile ? 'confirm' : 'desktop')
    assert.equal(choose('desktop', 'desktop'), 'desktop')
    assert.equal(choose(undefined, 'desktop'), 'desktop')
    assert.equal(choose(undefined, 'viewer'), 'viewer')
  }
const denied = preference(() => {
  throw Error('private browsing')
})
assert.equal(denied.read(), null)
denied.write('desktop')
console.log(
  'Verified experience selection on touch-first screens, hybrid laptops, external pointers, overrides and denied storage.',
)
