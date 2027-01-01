import assert from 'node:assert/strict'
import { Group, Mesh, MeshStandardMaterial, Raycaster, Vector3 } from 'three'
import { BridgeRaid } from '../src/defence/raid.js'
import { eye } from '../src/defence/window.js'
import { Raid } from '../src/raid.js'
import { Sortie } from '../src/sortie.js'
import { defenceFittings, defenceShots } from '../src/passage/defence-fittings.js'
import { fitEquipment, inventory, quote, sellEquipment, specification } from '../src/passage/fitting.js'
import { tick } from '../src/passage/route.js'
import { recover } from '../src/passage/settlement.js'
import { defenceAccount, frames, install, trial } from './defence-fixture.mjs'
import { advance, nav } from './dispatch-fixture.mjs'
import { record, restore } from './drop-fixture.mjs'

const attack = { seed: 189, side: 1, count: 1 }
const close = (a, b, e = 1e-8) => assert.ok(Math.abs(a - b) < e, a + ' vs ' + b)
const stats = (r) => specification(r.upgrades)

// Both defences work before buying an aircraft. The public counter still
// refuses either prototype, including after selling the other branch.
{
  const r = defenceAccount()
  assert.ok(stats(r).rifle && !stats(r).lark)
  for (const id of frames.slice(1)) assert.ok(!quote(r, id).revealed)
  const balance = r.balance
  install(r, 'armour', 'helium')
  assert.equal(r.balance, balance - 13800)
  assert.equal(stats(r).bridgeDamage, 0.55)
  assert.equal(stats(r).hull, 140)
  assert.ok(fitEquipment(r, 'helium'))
  install(r, 'lark')
  for (const id of frames.slice(1)) {
    const offer = quote(r, id)
    assert.ok(offer.revealed && !offer.stocked && fitEquipment(r, id))
    assert.equal(offer.price, 2200)
  }
  install(r, 'light-frame')
  assert.equal(r.balance, balance - 20200)
  assert.ok(sellEquipment(r, 'lark'))
  assert.ok(quote(r, 'armoured-frame').blockedBy)
  const first = record(r, 'port')
  assert.equal(sellEquipment(r, 'light-frame'), '')
  assert.ok(fitEquipment(r, 'armoured-frame'))
  const next = restore(record(install(r, 'armoured-frame'), 'port'))
  assert.equal(stats(restore(first)).turnRadius, 0.8)
  assert.equal(stats(next).turnRadius, 1.1)
  assert.ok(!next.upgrades['light-frame'])
  for (const id of ['armoured-frame', 'lark', 'armour', 'helium'])
    assert.equal(sellEquipment(next, id), '')
  const stock = restore(record(next, 'port'))
  assert.ok(!stats(stock).lark && stats(stock).rifle)
  assert.equal(stats(stock).gas, 'Hydrogen')
  assert.equal(stats(stock).hull, 100)
  assert.equal(stats(stock).bridgeDamage, 1)
  assert.equal(stats(install(stock, 'helium')).hull, 140)
}

// Reapplying equipment after a reload or an unrelated purchase must
// never accumulate dye. Only the envelope panel in each cell is silk.
{
  const ship = new Group()
  const silk = new MeshStandardMaterial({ name: 'Gas cell silk' })
  const cables = new MeshStandardMaterial({ name: 'Graphite' })
  for (const name of ['Cell_02', 'Cell_01']) {
    const root = new Group()
    root.name = name
    ship.add(root.add(new Mesh(undefined, silk), new Mesh(undefined, cables)))
  }
  const kit = defenceFittings({ ship })
  const ids = new Set(['helium'])
  const original = silk.color.clone()
  kit.sync(ids)
  assert.equal(kit.get('helium').parent, ship)
  const blue = silk.color.clone()
  assert.ok(blue.b > blue.g && blue.g > blue.r)
  kit.tint(0)
  assert.ok(silk.color.equals(original))
  kit.tint(0.5)
  assert.ok(silk.color.b > original.b && silk.color.b < blue.b)
  for (let i = 0; i < 3; i++) kit.sync(ids)
  assert.ok(silk.color.equals(blue) && cables.color.equals(original))
  kit.clear()
  assert.ok(!kit.get('helium') && silk.color.equals(original))
}

// Exercise refit and lighting independently of the browser. The carrier
// owns the belt. The aeroplane and its control surfaces own the finish.
const ship = new Group(), airframe = new Group()
ship.add(airframe)
const stock = new MeshStandardMaterial()
stock.name = 'Lark • racing vermilion'
const original = stock.color.getHex()
let paint
const fittings = defenceFittings({
  ship,
  deckLighting: {
    prepare(group) {
      for (const mesh of group.children) mesh.material = mesh.material.clone()
    },
    geometryChanged() {},
  },
}, { airframe, setLivery: (fn) => { paint = fn?.(stock) ?? stock } })
for (const id of ['armour', ...frames.slice(1)]) assert.ok(defenceShots[id].length >= 3)
for (const id of frames.slice(1)) {
  const { upgrades } = trial(id)
  fittings.sync(new Set([...inventory(upgrades)].filter(([, s]) => s.active).map(([k]) => k)))
  const frame = fittings.get(id)
  assert.equal(frame.parent, airframe)
  assert.equal(airframe.children.length, 1)
  assert.notEqual(paint.color.getHex(), original)
  const surface = frame.children[0]
  const hangar = surface.material
  fittings.update({ sortie: { lift: 1 } })
  assert.notEqual(surface.material, hangar)
  fittings.update(null)
  assert.equal(surface.material, hangar)
}
const plates = fittings.get('armour')
assert.equal(plates.parent, ship)
ship.updateMatrixWorld()

// Compare every round in a high and a low pass. Independently raycast the
// actual fitting, including in the controls where it's absent in the game.
let path
for (const [ids, maximum, expected] of [
  [[], 100, 67.5], [['armour'], 100, 72.5625],
  [['helium'], 140, 107.5], [['helium', 'armour'], 140, 112.5625],
]) {
  const r = trial('standard', ids)
  const before = record(r)
  r.beginRaid(nav, attack)
  const { raid } = r
  assert.equal(raid.maxHealth, maximum)
  assert.equal(raid.healthPercent, 100)
  assert.throws(() => record(r), /all-clear/)
  assert.ok(sellEquipment(r, 'helium') && fitEquipment(r, 'armour'))
  const traces = []
  while (raid.elapsed < 38) {
    const { health, bridgeHits } = raid
    advance(r, tick)
    if (health === raid.health) continue
    const { from, to } = raid.tracers.at(-1)
    const length = from.distanceTo(to)
    const ray = new Raycaster(from, to.clone().sub(from).normalize(), 0, length)
    const [hit] = ray.intersectObject(plates)
    assert.equal(!!hit, raid.bridgeHits > bridgeHits)
    if (hit) {
      assert.ok(length - hit.distance < 0.12)
      assert.equal(raid.bridgeSide, Math.sign(hit.point.z))
    }
    close(health - raid.health, hit && ids.includes('armour') ? 0.6875 : 1.25)
    traces.push([raid.elapsed, ...from.toArray(), ...to.toArray()])
  }
  assert.deepEqual([raid.hits, raid.bridgeHits, raid.health], [26, 9, expected])
  // Neither fitting reduces lift or changes propulsion in this trial.
  const sample = { traces, ship: { ...r.ship }, payload: r.trim.payload, fuel: r.fuel }
  path ??= sample
  assert.deepEqual(sample, path)
  r.beginRaid(nav, attack)
  assert.equal(raid, r.raid)
  assert.equal(raid.health, expected)
  const retry = restore(before)
  retry.beginRaid(nav, attack)
  advance(retry, 38)
  assert.equal(retry.raid.health, expected)
  assert.equal(retry.balance, r.balance)
  advance(r, 220)
  assert.equal(r.phase, 'impact')
  assert.equal(raid.healthPercent, 0)
  advance(r, 6)
  assert.ok(recover(r) && !r.raid)
  assert.equal(stats(restore(record(r, 'port'))).hull, maximum)
}
fittings.clear()
assert.ok(!fittings.get('armour') && !airframe.children.length)
assert.equal(paint, stock)
assert.equal(stock.color.getHex(), original)
fittings.dispose()

// Even when aiming at the bridge, a shot from above can hit the envelope
// first. Credit no mitigation and do not indicate a strike on either side.
{
  const raid = new BridgeRaid(nav, attack, 30, trial('standard').upgrades)
  const p = raid.planes[0]
  p.position.set(raid.centre, 45, 10)
  assert.equal(raid.aimAtShip(p), 1)
  raid.incoming(p, 'raid')
  assert.equal(raid.health, 138.75)
  assert.equal(raid.bridgeHits, 0)
  assert.ok(raid.tracers[0].to.y > 0)
}

// Whole rounds on the envelope are independent of bridge protection.
// Compare exact threshold crossings, without rounding the HUD first.
for (const ids of [[], ['helium', 'armour']]) {
  const raid = new BridgeRaid(nav, attack, 30, trial('standard', ids).upgrades)
  while (raid.health > 0) {
    raid.damage(false)
    const hp = raid.maxHealth - raid.hits * 1.25
    assert.equal(raid.health, hp)
    assert.equal(raid.warning, hp <= raid.maxHealth * 0.2 ? 2 : hp <= raid.maxHealth * 0.65 ? 1 : 0)
    assert.equal(raid.state, hp ? 'attack' : 'burning')
  }
  assert.deepEqual(raid.events.map((e) => e.type), ['warning', 'warning', 'fire'])
}
const sandbox = new Raid(nav, 189)
assert.equal(sandbox.maxHealth, 100)
sandbox.damage(false)
assert.equal(sandbox.health, 99.834)
assert.equal(sandbox.bridgeHits, 0)
console.log('Verified both passes, fitted steel, intercepted rounds, warnings, loss, refits and Sandbox.')

// Take measurements in the air mass, independent of Aurelia's drift.
// On both headings, integrate horizontal air distance and the change in
// heading in radians between seconds two and three of 60% stick.
const builds = frames.map((id) => record(trial(id)))
function launch(data, armed = false, delay = 0) {
  const r = restore(data)
  if (armed) r.beginRaid(nav, attack)
  advance(r, delay)
  const f = new Sortie(nav)
  assert.ok(r.launchLark(f))
  assert.equal(f.raid, r.raid)
  advance(r, 11)
  assert.equal(f.phase, 'flying')
  return r
}
function radius(data, turn) {
  const r = launch(data)
  const f = r.sortie
  const input = { lark: { turn } }
  const track = () => f.track.clone().applyQuaternion(f.carrier.toChart)
  advance(r, 2, input)
  const start = track()
  let distance = 0, speed = 0
  for (let i = 0; i < 1 / tick; i++) {
    advance(r, tick, input)
    const p = track()
    distance += tick * f.speed * Math.hypot(p.x, p.z)
    speed += tick * f.speed
  }
  const end = track()
  const yaw = Math.atan2(start.x * end.z - start.z * end.x, start.x * end.x + start.z * end.z)
  return [speed, distance / Math.abs(yaw)]
}
for (const turn of [-0.6, 0.6]) {
  const [[speed, stock], [v1, light], [v2, heavy]] = builds.map((data) => radius(data, turn))
  close(v1, speed, 0.001)
  close(v2, speed, 0.001)
  close(light / stock, 0.8, 0.0001)
  close(heavy / stock, 1.1, 0.0001)
  console.log('Turn', turn, 'at', speed.toFixed(3), 'm/s. Radii in m',
    [stock, light, heavy].map((r) => r.toFixed(3)))
}

function aboard(r, manual = false) {
  const f = r.sortie
  if (!manual) f.command('return')
  let brake = manual
  for (let i = 0; i < 100 / tick && !r.sortieOutcome; i++) {
    if (f.linedUp && f.astern < 70) brake = true
    advance(r, tick, { lark: { brake } })
  }
  assert.equal(r.sortieOutcome, 'aboard', f.notice)
  r.clearLark()
  assert.equal(f.turnRadius, 1)
  assert.ok(!f.raid && !r.sortie)
}

for (const data of builds) {
  const r = launch(data, true, 19)
  const { raid, sortie: f } = r
  assert.ok(!raid.rifle && raid === f.raid)
  assert.throws(() => record(r), /Lark|all-clear/)
  advance(r, 8)
  assert.deepEqual([raid.hits, raid.bridgeHits, raid.health], [26, 9, 112.5625])
  // A real stray shot, then fly a manual final from inside the catch box.
  f.position.set(0, 0, 80)
  f.yaw = Math.PI / 2
  advance(r, tick, { lark: { fire: true } })
  assert.equal(raid.friendlyHits, 1)
  close(raid.health, 112.5625 - 0.85)
  f.position.copy(f.home).add(new Vector3(0.01, 0, 0))
  f.track.set(-1, 0, 0)
  f.speed = f.brakeSpeed
  f.yaw = f.pitch = f.bank = 0
  advance(r, tick, { lark: { brake: true } })
  assert.equal(f.phase, 'recover')
  aboard(r, true)
  assert.ok(r.raid === raid && raid.rifle && raid.health <= 112.5625 - 0.85)
  assert.equal(raid.friendlyHits, 1)
  advance(r, 48 - raid.elapsed)
  const target = raid.planes[0]
  const origin = eye(nav, 1)
  const hpBeforeShot = target.hp
  assert.ok(raid.shoot(1, origin, target.position.clone().sub(origin).normalize()))
  assert.equal(target.hp, hpBeforeShot - 1)

  const miss = launch(data)
  const pilot = miss.sortie
  advance(miss, 1)
  assert.ok(pilot.armed)
  pilot.position.copy(pilot.home).add(new Vector3(1, -8, 6))
  pilot.speed = pilot.brakeSpeed
  advance(miss, 0.4, { lark: { brake: true } })
  assert.match(pilot.caption, /Missed hook/)
  aboard(miss)

  const fight = launch(data, true)
  const battle = fight.raid
  while (battle.state === 'attack' && !fight.sortieOutcome && !fight.paused && battle.elapsed < 100) {
    advance(fight, tick, { lark: { pursue: true, fire: !!battle.sight(fight.sortie).target } })
  }
  assert.equal(battle.state, 'won')
  const hp = battle.health
  aboard(fight)
  assert.equal(battle.health, hp)
  assert.ok(hp > 0 && battle.healthPercent <= 100)
}
console.log('Verified identical damage, friendly fire, manual catch, go-around, pursuit and return on every frame.')
