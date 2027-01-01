import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inspectRooms } from './night-rooms.mjs'

const seeburg = [-34, -44, 1, 0.185, 'apron']
const gate = [93, -23.5, 0, 0.048, 'apron']
const treads = [93, -5.2, Math.PI, -0.68, 'boarding']
const deck = [93, -11.8, 0, 0.405, 'stage']
const port = [74, -33, 0.365, 0.104, 'apron']
const stbd = [74, 33, Math.PI - 0.365, 0.104, 'apron']
const shelter = [101, -1.7, -1.57, -0.195, 'apron']
const scenes = {}
const dark = '1936-09-15T20:30:00Z'
const probes = {}

for (const name of ['gate', 'gateOff', 'valdoraGate', 'valdoraOff', 'falkenauGate', 'falkenauOff']) {
  probes[name] = {
    portGreen: [0.419, 0.48, 0.036, 0.051],
    starGreen: [0.548, 0.48, 0.036, 0.051],
    walk: [0.45, 0.704, 0.097, 0.022],
    terminal: [0.009, 0.51, 0.22, 0.059],
    sill: [0.485, 0.384, 0.029, 0.081],
  }
}
for (const name of [
  'port',
  'portOff',
  'portOther',
  'portAll',
  'starboard',
  'starboardOff',
  'starboardOther',
]) {
  probes[name] = { pane: [0.4, 0.202, 0.16, 0.031], onGround: [0.34, 0.66, 0.29, 0.066] }
}
for (const name of ['bridge', 'bridgeOff', 'rear', 'rearOff']) {
  probes[name] = { onGround: [0.35, 0.687, 0.31, 0.06], pane: [0.45, 0.29, 0.12, 0.038] }
}
for (const name of ['centre', 'centreOff', 'shelter', 'beneath'])
  probes[name] = { keel: [0.36, 0.63, 0.36, 0.19] }
for (const name of ['lamp', 'lampOff'])
  probes[name] = { glass: [0.464, 0.417, 0.05, 0.058], base: [0.365, 0.627, 0.083, 0.176] }
for (const name of ['steps', 'stepsOff', 'lastLight'])
  probes[name] = { step: [0.38, 0.771, 0.24, 0.09], stage: [0.365, 0.37, 0.27, 0.12] }

function add(field, name, pose, options = {}, publish = true) {
  const save = 'docs/night-watch/apron/saves/' + field + '.json'
  const {
    state: {
      ship: { heading },
    },
  } = JSON.parse(readFileSync(save))
  scenes[name] = { save, pose, time: 'september', heading, publish, ...options }
}
const shot = (...args) => add('seeburg', ...args)
shot('mast', seeburg)
shot('mastDark', seeburg, { time: dark })
shot('gate', gate)
shot('gateDark', gate, { time: dark, master: false })
shot('gateOff', gate, { master: false }, false)
shot('steps', treads)
shot('stepsOff', treads, { master: false }, false)
shot('exit', [93, -1.22, Math.PI, -0.54, 'landing'])
shot('entry', deck)
shot('edge', [128, -49.3, -0.74, 0.06, 'apron'])
shot('beneath', shelter)
shot('shelter', shelter, { time: dark })
shot('underpost', [-17, -9, 0.82, 0.22, 'apron'])
shot('low', [52, -36.8, 1.077, -0.37, 'apron'])
shot('lamp', [58, -34.2, 0.56, -0.44, 'apron'])
shot('lampOff', [58, -34.2, 0.56, -0.44, 'apron'], { master: false }, false)
shot('port', port)
shot('portOff', port, { lamps: { lounge: 0 } })
shot('portOther', port, { lamps: { dining: 0 } }, false)
shot('portAll', port, { master: false }, false)
shot('starboard', stbd, {}, false)
shot('starboardOff', stbd, { lamps: { dining: 0 } }, false)
shot('starboardOther', stbd, { lamps: { lounge: 0 } }, false)
shot('bridge', [42, -12, 0.14, 0.045, 'apron'])
shot('bridgeOff', [42, -12, 0.14, 0.045, 'apron'], { lamps: { bridge: 0 } }, false)
shot('rear', [169, -29, -0.14, 0.11, 'apron'])
shot('rearOff', [169, -29, -0.14, 0.11, 'apron'], { lamps: { cargo: 0 } }, false)
shot('centre', [78, -2, 1.56, -0.44, 'apron'], {}, false)
shot('centreOff', [78, -2, 1.56, -0.44, 'apron'], { lamps: { lounge: 0, dining: 0 } }, false)
shot('twilight', seeburg, { time: 'dusk' })
shot('lastLight', treads, { time: 'dusk' })
shot('day', gate, { time: 'day' })
shot('orbit', gate, {
  orbit: [
    [0, -3, 0],
    [-164, 48, 195],
  ],
})
shot('home', [41.37, 0.34, -Math.PI / 2, -0.16, 'bridge'])
for (const id of ['valdora', 'falkenau']) {
  add(id, id, seeburg)
  add(id, id + 'Gate', gate)
  add(id, id + 'Off', gate, { master: false }, false)
  add(id, id + 'Dark', seeburg, { time: dark })
  add(id, id + 'Steps', treads, {}, false)
  add(id, id + 'Dusk', gate, { time: 'dusk' }, false)
}

// Advance the ordinary walk and collision response in short steps so
// that the edge of every airport is covered without a full charter.
async function exercise(page, errors, save) {
  const pos = await page.evaluate(
    async ({ save, pose, heading, time }) => {
      await visitRoom({ pose, heading, time })
      const { walk } = lounge
      const levels = []
      function leg(x, y) {
        walk.yaw = Math.atan2(x - walk.x, y - walk.y)
        walk.keys.add('KeyW')
        const velocity = walk.velocity()
        while (Math.hypot(walk.x - x, walk.y - y) > 0.0001) {
          const d = Math.hypot(walk.x - x, walk.y - y)
          walk.step(Math.min(1 / 60, d / velocity.length()), velocity)
          if (Math.hypot(walk.x - x, walk.y - y) >= d)
            throw Error(save + ' blocked at ' + [walk.x, walk.y, walk.level])
          if (walk.level !== levels.at(-1)) levels.push(walk.level)
        }
        walk.keys.clear()
      }
      const show = async (pitch, yaw) => {
        Object.assign(walk, { yaw, pitch, bob: 0 })
        await framesOfGame(4)
      }
      const audio = walk.onFootfall
      try {
        walk.onFootfall = null
        leg(93, -23)
        await show(0.04, 0)
        leg(93, -48.9)
        leg(-34, -48.9)
        await show(0.235, 0.94)
        leg(-34, -4)
        leg(-19, -4)
        await show(0.36, 1.52)
        leg(-19, -38)
        leg(93, -38)
        leg(93, -12)
        await show(0.38, 0)
        leg(93, -0.62)
        await show(-0.27, -1.47)
      } finally {
        walk.onFootfall = audio
      }
      return levels
    },
    { ...scenes.exit, save, heading: JSON.parse(readFileSync(save)).state.ship.heading },
  )
  assert.deepEqual(pos, ['landing', 'boarding', 'stage', 'apron', 'stage', 'boarding', 'landing'])
  await page.keyboard.press('h')
  await page.waitForFunction(() => lounge.passage.trip.helm && lounge.walk.onBridge)
  assert.deepEqual(errors, [])
  console.log(save, 'Reboarded and back at the wheel')
}
function check(views, old) {
  const light = (id) => views[id].light
  for (const [a, b] of [
    ['gate', 'gateOff'],
    ['valdoraGate', 'valdoraOff'],
    ['falkenauGate', 'falkenauOff'],
  ]) {
    for (const zone of ['portGreen', 'starGreen', 'terminal']) {
      assert.ok(Math.abs(light(a)[zone] - light(b)[zone]) < 1.6, a + ' independent ' + zone)
    }
    assert.ok(light(a).sill > light(b).sill + 6, a + ' B Deck bulb')
  }
  for (const key of ['step', 'stage'])
    assert.ok(Math.abs(light('steps')[key] - light('stepsOff')[key]) < 0.9, key)
  for (const key of ['glass', 'base'])
    assert.ok(Math.abs(light('lamp')[key] - light('lampOff')[key]) < 1.2, key)
  for (const side of ['port', 'starboard', 'bridge', 'rear']) {
    assert.ok(light(side).onGround - light(side + 'Off').onGround > 3, side + ' has a footprint')
    assert.ok(light(side).pane - light(side + 'Off').pane > 10, side + ' glass')
  }
  for (const side of ['port', 'starboard']) {
    for (const key of ['pane', 'onGround'])
      assert.ok(Math.abs(light(side)[key] - light(side + 'Other')[key]) < 1, side + ' isolated ' + key)
  }
  assert.ok(Math.abs(light('portAll').onGround - light('portOff').onGround) < 1.5)
  assert.ok(Math.abs(light('centre').keel - light('centreOff').keel) < 0.5, 'no light through the keel')
  assert.ok(light('beneath').keel > light('shelter').keel, 'indirect lunar light')
  assert.ok(light('mast').frame > light('mastDark').frame + 1, 'mast at full Moon')
  if (old) {
    assert.ok(Math.abs(light('day').frame - old.day.light.frame) < 1.8)
    assert.ok(Math.abs(light('home').frame - old.home.light.frame) < 6)
  }
}
await inspectRooms('apron', scenes, { exercise, probes, check })
