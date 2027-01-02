import assert from 'node:assert/strict'
import { Box3, Group } from 'three'
import { Circuits } from '../src/circuits.js'
import { canStand, WALK_SPEED } from '../src/walk.js'
import { invoice } from '../src/passage/accounts.js'
import {
  acknowledgeCrash,
  breakCrate,
  crateFace,
  kitPoints,
  pressing,
  pressTicks,
  supplies,
  taskAt,
  useCase,
  wooden,
  workTicks,
} from '../src/passage/breakage.js'
import { inventory, quote, sellEquipment } from '../src/passage/fitting.js'
import { faultReading, operations, progress, service } from '../src/passage/gyropilot.js'
import { serviceFittings, serviceShots } from '../src/passage/service-fittings.js'
import { recover, settle } from '../src/passage/settlement.js'
import { tick } from '../src/passage/route.js'
import { carryHeight } from '../src/passage/stowage.js'
import { atCase, atFace, rack } from './breakage-fixture.mjs'
import { advance, nav, plan, unloadDue } from './dispatch-fixture.mjs'
import { record, restore, tamper } from './drop-fixture.mjs'
import { branch, drill, workshop } from './service-fittings-fixture.mjs'
import { flyToMast } from './tally-fixture.mjs'

const reload = (r) => restore(record(r))
const cabinet = atFace(kitPoints.spares),
  press = atFace(kitPoints.bench)
const aft = atFace(rack)
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const account = (r) => {
  const { parts, labour } = invoice(r, r.job.manifest)
  return [parts, labour]
}

// The manual kit stays fitted. Either first purchase stands alone and
// neither can leave the ship while its bench is still bolted down.
for (const ids of [[], ['spares'], ['meter'], ['spares', 'meter'], branch]) {
  const r = workshop(ids)
  const stock = inventory(r.upgrades)
  assert.ok(stock.get('repair-kit').active)
  assert.match(sellEquipment(r, 'repair-kit'), /Standard/)
  assert.equal(stock.get('bench').revealed, ids.length >= 2)
  assert.deepEqual(reload(r).upgrades, r.upgrades)
  for (const id of ['meter', 'spares']) {
    assert.equal(stock.get(id).active, ids.includes(id))
    if (r.upgrades.bench) assert.match(quote(r, id, 'sell').error, /Sell Service bench/)
  }
  for (const id of ids.toReversed()) assert.equal(sellEquipment(r, id), '')
  assert.deepEqual(reload(r).upgrades, workshop([]).upgrades)
}

// The bridge repeater observes the stock mechanism. No second cartridge,
// advance notice, changed failure tick, remote control or free yard labour.
const stock = drill([], 'fuse')
assert.equal(faultReading(stock), undefined)
for (const ids of [['meter'], branch]) {
  let r = drill(ids, 'fuse')
  assert.deepEqual(r.gyropilot, stock.gyropilot)
  assert.deepEqual(r.ship, stock.ship)
  assert.deepEqual(account(r), [18, 12])
  assert.match(service(r, 'replace'), /Live/)
  assert.match(service(r, 'restore'), /open/)
  assert.match(faultReading(r).status, /0 V · Isolator closed · 1 spare/)
  for (const [key, op] of Object.entries(operations)) {
    assert.equal(faultReading(r).instruction, op.label)
    assert.equal(service(r, key), '')
    advance(r, op.duration / 2)
    assert.equal(faultReading(r).instruction, 'Wait for mechanism')
    assert.match(
      faultReading(r).status,
      new RegExp({ isolate: 'opening', replace: 'open', restore: 'closing' }[key]),
    )
    const stroke = progress(r)
    r.pause(true)
    advance(r, 2)
    assert.equal(progress(r), stroke)
    r.pause(false)
    r = reload(r)
    assert.equal(progress(r), stroke)
    advance(r, op.duration / 2 + 0.02)
    assert.equal(r.gyropilot.state, op.after)
    assert.deepEqual(account(r), [18, key === 'restore' ? 0 : 12])
    assert.equal(r.gyropilot.spares, Number(key === 'isolate'))
  }
  assert.deepEqual(faultReading(reload(r)), {
    status: '24 V · Isolator closed · No spare',
    instruction: 'Power restored',
  })
  assert.ok(!r.ship.holdHeading && !r.ship.holdAltitude && r.ship.gyro)
  assert.equal(r.gyropilot.used, 1)
  assert.equal(r.order('plot'), '')
  assert.equal(r.order('altitude'), '')
}

function inspect(r) {
  assert.ok(breakCrate(r))
  assert.ok(acknowledgeCrash(r))
  const work = atCase(r)
  r.helm = false
  for (const pose of [aft, cabinet, press]) assert.equal(useCase(r, pose, rack), undefined)
  assert.equal(useCase(r, work, rack), 'inspect')
  assert.equal(useCase(r, work, rack), 'missing')
  for (const pose of [cabinet, press]) {
    for (const bad of [{ active: false }, { level: 'apron' }, { yaw: 0 }, { pitch: 0.7 }, { y: -4 }])
      assert.equal(taskAt(r, { ...pose, ...bad }, rack), undefined)
  }
  assert.equal(taskAt(r, cabinet, rack), r.upgrades.spares ? 'spares' : undefined)
  assert.equal(taskAt(r, press, rack), r.upgrades.bench ? 'bench' : undefined)
  return work
}

// A quiet job never takes a kit. Help can start the one existing incident.
// Going aft remains possible even with both P04 fittings installed.
for (const [ids, source] of [
  [[], 'tools'],
  [['meter'], 'tools'],
  [['spares'], 'spares'],
  [branch, 'tools'],
  [branch, 'spares'],
  [branch, 'bench'],
]) {
  let r = drill(ids)
  assert.equal(faultReading(r), undefined)
  assert.equal(r.breakage, null)
  assert.deepEqual(account(r), [0, 0])
  assert.match(sellEquipment(r, 'bench'), /mast/)
  const work = inspect(r)
  assert.equal(
    supplies(r, rack),
    r.upgrades.bench ? kitPoints.bench : r.upgrades.spares ? kitPoints.spares : rack,
  )
  const pose = { tools: aft, spares: cabinet, bench: press }[source]
  assert.equal(useCase(r, pose, rack), source)
  const b = r.breakage
  if (source === 'tools') {
    assert.ok(!Object.hasOwn(b, 'kit'))
    if (!r.upgrades.spares) tamper(r, (s) => (s.breakage.kit = { source: 'spares', step: s.steps }))
  } else {
    assert.deepEqual(b.kit, { source, step: r.steps })
    for (const edit of [
      (b) => (b.kit.step = b.at - 1),
      (b) => b.kit.step++,
      (b) => (b.kit.extra = true),
      (b) => (b.kit.source = 'tools'),
      (b) => (b.stage = 'inspected'),
      (b) => (b.work = 2),
    ])
      tamper(r, (s) => edit(s.breakage))
    if (!r.upgrades.bench) tamper(r, (s) => (s.breakage.kit.source = 'bench'))
  }
  if (source === 'bench') {
    assert.equal(pressTicks, 36)
    advance(r, 0.3, { repair: work })
    assert.equal(useCase(r, press, rack), 'pressing')
    assert.ok(pressing(r))
    const step = r.steps
    r.pause(true)
    advance(r, 1)
    assert.equal(r.steps, step)
    r.pause(false)
    r = reload(r)
    assert.ok(pressing(r))
    advance(r, 0.3, { repair: work })
    assert.equal(pressing(r), false)
    assert.equal(r.breakage.work, 0)
  }
  for (const pose of [aft, cabinet, press]) assert.equal(useCase(r, pose, rack), undefined)
  assert.equal(taskAt(r, work, rack), 'repair')
  const speed = source === 'bench' ? 2 : 1
  advance(r, 0.5, { repair: work })
  assert.equal(r.breakage.work, 30 * speed)
  for (const repair of [null, cabinet, { ...work, active: false }, { ...work, onBridge: true }])
    advance(r, 0.2, { repair })
  r.pause(true)
  advance(r, 1, { repair: work })
  r.pause(false)
  r = reload(r)
  assert.equal(r.breakage.work, 30 * speed)
  if (speed === 2) tamper(r, (s) => s.breakage.work++)
  advance(r, tick * (workTicks / speed - 31), { repair: work })
  assert.equal(r.breakage.stage, 'tools')
  advance(r, tick, { repair: work })
  assert.equal(r.breakage.stage, 'patched')
  assert.equal(reload(r).breakage.kit?.source, source === 'tools' ? undefined : source)
  assert.ok(!breakCrate(r))
  assert.deepEqual(account(r), [0, 0])
  assert.ok(recover(r))
  assert.equal(reload(r).breakage, null)
  assert.equal(r.receipts.length, 8)
}

// A mechanical press remains useful with the gyropilot down. Its patch
// has no effect on the blown cartridge, live contacts or quoted yard work.
{
  const r = drill(branch, 'fuse')
  const fault = structuredClone(r.gyropilot)
  const work = inspect(r)
  assert.equal(useCase(r, press, rack), 'bench')
  advance(r, 0.6)
  advance(r, 2.55, { repair: work })
  assert.equal(r.breakage.stage, 'patched')
  assert.deepEqual(reload(r).gyropilot, fault)
  assert.ok(!r.ship.gyro)
  assert.deepEqual(account(r), [18, 12])
}

// The accelerated strokes also work while the receiving yard withholds
// payment. Reopen halfway through a press, finish and reconcile the bill.
{
  let r = drill(branch)
  const work = inspect(r)
  flyToMast(r)
  r.helm = false
  assert.match(settle(r, r.job.id).error, /Repair/)
  assert.equal(useCase(r, press, rack), 'bench')
  advance(r, 0.2)
  r = reload(r)
  advance(r, 0.4)
  advance(r, 2.55, { repair: work })
  assert.equal(r.breakage.stage, 'patched')
  unloadDue(r)
  const { receipt } = settle(r, r.job.id)
  assert.deepEqual([receipt.parts, receipt.labour, receipt.sparesUsed], [0, 0, 0])
  assert.ok(!Object.hasOwn(receipt, 'kit'))
  assert.equal(r.breakage, null)
  assert.deepEqual(restore(record(r, 'port')).receipts.at(-1), receipt)
}

// Exercise the full moving envelopes in the actual freight plan, with
// the warehouse loads removed by loadArt. Check both P04 work positions,
// the passage, the other skids and a buyer standing on the old empty pad.
{
  const deck = structuredClone(nav)
  deck.furniture = deck.furniture.filter((f) => !plan.warehouse.includes(f.consignment))
  const before = [...deck.furniture]
  const circuits = new Circuits(nav.electrical)
  const ship = new Group()
  const rig = serviceFittings({
    ship,
    nav: deck,
    deckLighting: { circuits, prepare() {}, geometryChanged() {} },
  })
  const ids = new Set(['spares', 'bench'])
  const buyer = { x: 124.82, y: -3.4 }
  assert.ok(canStand(deck, buyer.x, buyer.y))
  rig.sync(ids, buyer)
  assert.ok(canStand(deck, buyer.x, buyer.y))
  rig.sync(ids)
  assert.equal(deck.furniture.length, before.length + 2)
  assert.equal(rig.get('meter'), null)
  for (const id of ids) {
    const { x, y } = kitPoints[id]
    assert.ok(!canStand(deck, x, y))
    const eye = atFace(kitPoints[id])
    assert.ok(canStand(deck, eye.x, eye.y))
    const root = rig.get(id)
    assert.equal(root.parent, ship)
    const foot = deck.furniture.find((f) => f.name === root.name)
    const box = new Box3()
    for (let steps = 0; steps <= pressTicks; steps++) {
      rig.update({ steps, breakage: { kit: { source: 'bench', step: 0 } } })
      box.union(new Box3().setFromObject(root, true))
    }
    assert.ok(box.min.y >= deck.floor - 0.0001 && box.max.y <= deck.floor + carryHeight)
    assert.ok(box.min.x >= foot.x - 125 - foot.width / 2 && box.max.x <= foot.x - 125 + foot.width / 2)
    assert.ok(box.min.z >= -foot.y - foot.depth / 2 && box.max.z <= -foot.y + foot.depth / 2)
  }
  for (let x = 113; x < 136; x += 0.1) for (const y of [-1.9, 0, 1.9]) assert.ok(canStand(deck, x, y))
  for (const bay of Object.values(plan.stations))
    for (const box of Object.values(plan.sources).filter(wooden)) {
      const pose = atFace(crateFace({ ...bay, ...box, rotation: Number(bay.width < bay.depth) }))
      assert.ok(canStand(deck, pose.x, pose.y))
      assert.ok(distance(pose, cabinet) < distance(pose, aft))
    }
  const lamp = rig.get('bench').children.find((node) => node.material?.isMeshBasicMaterial)
  const light = lamp.material.color.r
  circuits.setMaster(false)
  rig.update({})
  assert.ok(lamp.material.color.r < light * 0.02)
  circuits.setMaster(true)
  circuits.blackout(true)
  rig.update({})
  assert.ok(lamp.material.color.r < light * 0.02)
  circuits.blackout(false)
  rig.update({})
  assert.equal(lamp.material.color.r, light)
  const bag = rig.get('spares').getObjectByName('P04 reserve satchel')
  assert.ok(bag.visible)
  rig.update({ steps: 24, breakage: { kit: { source: 'spares', step: 0 } } })
  assert.ok(!bag.visible)
  rig.clear()
  assert.deepEqual(deck.furniture, before)
  assert.equal(ship.children.length, 0)
  rig.sync(ids)
  rig.update({})
  assert.ok(bag.visible)
  rig.dispose()
  assert.deepEqual(deck.furniture, before)
  for (const id of ids) assert.equal(rig.get(id), null)
}
for (const id of branch) {
  assert.ok(serviceShots[id].length >= 3)
  for (const [eye, aim, fov] of serviceShots[id]) {
    assert.ok([eye, aim].every((v) => v.length === 3 && v.every(Number.isFinite)))
    assert.ok(fov >= 25 && fov < 65)
  }
}
const saved = drill(branch)
const face = inspect(saved)
for (const end of [aft, cabinet]) {
  const count = Math.ceil(distance(face, end) / 0.1)
  for (let i = 0; i <= count; i++) {
    const t = i / count
    assert.ok(canStand(nav, face.x + (end.x - face.x) * t, face.y + (end.y - face.y) * t))
  }
}
const metres = 2 * (distance(face, aft) - distance(face, cabinet))
console.log(
  'P03 round trip saves',
  metres.toFixed(1),
  'm or',
  (metres / WALK_SPEED).toFixed(1),
  's on foot. Press 0.60 s + repair 2.55 s. Stock drills, meter, reload, yard and clearances passed.',
)
