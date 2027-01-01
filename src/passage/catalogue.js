// IDs belong to the captain's account. A title, icon or place in a tree may
// change between editions. Never assign an old ID to a different fitting.
export const equipment = Object.freeze({ trim: 280, sight: 240, lark: 4200 })
export const instruments = [
  { name: 'Mk I', price: 300, motor: 1.55, helm: 8, lift: 0.82, servo: 0.66, feedback: 0.084 },
  { name: 'Mk II', price: 900, motor: 4.7, helm: 18, lift: 1.94, servo: 2.18, feedback: 0.16 },
]

export const categories = {
  propulsion: 'Propulsion',
  defence: 'Defence',
  controls: 'Controls',
  missions: 'Missions',
  miscellaneous: 'Miscellaneous',
}

// Build-time switches. A flag controls new sales, never existing ownership.
// Rescue and photography require independent mission releases.
export const releases = Object.freeze({
  rescue: false,
  photography: false,
  propulsion: true,
  controls: true,
  defence: true,
  airframes: false,
  maintenance: true,
})
export const unavailable = {
  airframes: 'Raider fire currently targets Aurelia alone. Frame protection is still in trials.',
  rescue: 'Rescue work is not available yet.',
  photography: 'Survey assignments are not available yet.',
}

function tree(category, release) {
  return (id, name, price, requires, effect, notes, options = {}) => ({
    id, name, price, requires, effect, notes, category, release,
    family: id, art: id, fitting: id, ...options,
  })
}

const power = tree('propulsion', 'propulsion')
const defence = tree('defence')
const controls = tree('controls')
const mission = tree('missions')
const other = tree('miscellaneous')
const standard = { standard: true, fitting: null }
const frame = { exclusive: 'airframe', release: 'airframes' }
const maintenance = { release: 'maintenance' }

function gyrostat(grade, benefit, notes) {
  const part = instruments[grade - 1]
  const previous = grade > 1 ? 'boreas-' + (grade - 1) : null
  return controls('boreas-' + grade, 'Boreas Gyrostat ' + part.name, part.price,
    previous ? [previous] : [], { boreas: grade }, notes,
    { family: 'boreas', grade, model: part.name, replaces: previous, benefit })
}

export const catalogue = [
  power('engine-1', 'Engine Mk I', 4000, [], { speed: 147.4, fullBurn: 1.1 },
    'A stronger drive for short crossings. Open the throttle when time matters.',
    { family: 'engine', grade: 1 }),
  power('tank-1', 'Fuel tank Mk I', 1400, [], { capacity: 4500 },
    'Carry extra fuel on long runs. The yard always leaves room for your freight.',
    { family: 'tank', grade: 1 }),
  power('engine-2', 'Engine Mk II', 8000, ['engine-1', 'tank-1'], { speed: 172.4, fullBurn: 1.2 },
    'A faster drive with a choice of two tuning kits. Keep the standard tune or fit one kit.',
    { family: 'engine', grade: 2, replaces: 'engine-1' }),
  power('tank-2', 'Fuel tank Mk II', 2800, ['tank-1'], { capacity: 5300 },
    'A second reservoir gives light loads room for a longer detour.',
    { family: 'tank', grade: 2, replaces: 'tank-1' }),
  power('kestrel', 'Kestrel', 5000, ['engine-2'], { kit: 'kestrel', speed: 192.4, fullBurn: 1.5 },
    'A racing tune. Trade range for a faster crossing at full power.', { exclusive: 'tuning' }),
  power('albatross', 'Albatross', 5000, ['engine-2'], { kit: 'albatross', speed: 162.4, fullBurn: 0.96 },
    'A long-range tune. Run the engines more gently and go farther on the same fuel.',
    { exclusive: 'tuning' }),
  power('clutch', 'Quick clutch', 1700, ['kestrel'], { accelerationTime: 0.7 },
    'Reach a faster order sooner. Close work at the mast feels the same.'),
  power('governor', 'Cruise governor', 1700, ['albatross'], { cruiseBurn: 0.88 },
    'Press V for economical cruise. The governor eases fuel use near cruising speed.'),

  defence('rifle', 'Bridge rifle', 0, [], { rifle: true },
    'Use the rifle at either side window in the pilots’ cabin during a raid.', standard),
  defence('armour', 'Bridge armour', 1800, ['rifle'], { bridgeDamage: 0.55 },
    'Reinforce the pilots’ cabin. Hits elsewhere still do full damage.', { release: 'defence' }),
  defence('lark', 'Lark scout', equipment.lark, ['rifle'], { lark: true },
    'Press E in Scout bay. Guns work only in raids. R guides you to the hook. Launch gear included.',
    { benefit: 'Scout ahead. Defend Aurelia.' }),
  defence('light-frame', 'Light airframe', 2200, ['lark'], { turnRadius: 0.8, scoutDamage: 1.15 },
    'Lighter panels let the Lark turn more tightly but offer less protection.', frame),
  defence('armoured-frame', 'Armoured airframe', 2200, ['lark'], { turnRadius: 1.1, scoutDamage: 0.75 },
    'Shield the Lark from gunfire. The extra weight widens your turns.', frame),

  gyrostat(1, 'Keeps the hatch over the drop site.',
    'Face the wind and stop over the target. Press U at the helm to hold position.'),
  gyrostat(2, 'Holds steady in stronger winds.',
    'Face the wind, stop and press U. This upgrade corrects drift faster than Mk I.'),
  controls('trim', 'Trim assist', equipment.trim, [], { trim: true },
    'A star shows where to lower each crate. Press F to see another spot.',
    { benefit: 'Helps balance your cargo.', fitting: null }),
  controls('gauge', 'Load gauge', 450, ['trim'], { gauge: true },
    'Compare the cases still aboard to see which drop leaves the ship best balanced.',
    { release: 'controls' }),
  controls('auto-trim', 'Automatic trim', 1800, ['boreas-2', 'gauge'], { autoTrim: true },
    'Ease the rise and roll as each case leaves. You still choose what to drop and when.',
    { release: 'controls' }),

  mission('sight', 'S04 Drop Sight', equipment.sight, [], { sight: true },
    'At the helm, line up the field centre with the crosshair on approach.',
    { benefit: 'Look down from the cargo hatch.' }),
  mission('winch', 'Rescue winch', 1900, ['sight'], { rescue: true },
    'A powered drum for lifting people aboard on future rescue flights.', { release: 'rescue' }),
  mission('sling', 'Fast sling', 950, ['winch'], { liftTime: 0.5, seats: 1 },
    'A light harness would bring one person up quickly.', { release: 'rescue', exclusive: 'lift' }),
  mission('cradle', 'Rescue cradle', 950, ['winch'], { seats: 2 },
    'A steady frame would carry two people in a single lift.', { release: 'rescue', exclusive: 'lift' }),
  mission('camera', 'Survey camera', 1100, [], { photography: true },
    'A film camera for mapping the valleys on future survey flights.', { release: 'photography' }),
  mission('lens', 'Wide lens', 850, ['camera'], { wideLens: true },
    'A wider view would cover more ground on each pass.', { release: 'photography' }),

  other('hydrogen', 'Hydrogen', 0, [], { gas: 'Hydrogen', hull: 100 },
    'The standard lifting gas in Aurelia’s cells.', standard),
  other('helium', 'Helium conversion', 12000, ['hydrogen'], { gas: 'Helium', hull: 140 },
    'Replace hydrogen with helium to withstand more damage during a raid.',
    { replaces: 'hydrogen', release: 'defence', fitting: null }),
  other('repair-kit', 'Repair kit', 0, [], { tools: true },
    'Replace a fuse in forward service or fetch tools in the aft gallery to mend a split case.', standard),
  other('spares', 'Spare parts', 600, ['repair-kit'], { spares: true },
    'Take a split-case kit at P04 instead of walking aft. One per job, restocked free at the mast.', maintenance),
  other('meter', 'Fault meter', 750, ['repair-kit'], { meter: true },
    'Check voltage, isolator and spare fuse from the helm. See the next safe step.', maintenance),
  other('bench', 'Service bench', 1900, ['spares', 'meter'], { bench: true },
    'Press a patch at P04 in 0.6 s. Mend the case in 2.55 s instead of 5.1 s.', maintenance),
]

// Require each item's entire ancestry to be possible on one ship. In
// particular, joining descendants of two different sides of a fork is invalid.
export function validateCatalogue(items, assets) {
  const byId = new Map()
  for (const item of items) {
    const { id, price, category, requires, art, fitting, effect, release } = item
    if (!/^[a-z][a-z0-9-]*$/.test(id) || id === 'constructor' || byId.has(id))
      throw Error('Invalid or duplicate fitting: ' + id)
    if (!Object.hasOwn(categories, category) || !Number.isSafeInteger(price) || price < 0 ||
        !!item.standard !== (price === 0) || !Array.isArray(requires) ||
        new Set(requires).size !== requires.length || !effect || !Object.keys(effect).length ||
        (release && !Object.hasOwn(releases, release)) || (item.standard && requires.length))
      throw Error('Invalid fitting: ' + id)
    if (!art || (assets && (!assets.art(art) || (fitting && !assets.fitting(fitting)))))
      throw Error('Missing artwork or fitting: ' + id)
    byId.set(id, item)
  }
  const done = new Map(), pending = new Set()
  function visit(id) {
    if (pending.has(id)) throw Error('Circular equipment dependency: ' + id)
    if (done.has(id)) return done.get(id)
    const item = byId.get(id)
    if (!item) throw Error('Unknown prerequisite: ' + id)
    if (item.replaces && !item.requires.includes(item.replaces))
      throw Error('Missing replaced grade: ' + id)
    pending.add(id)
    const choices = new Map()
    function add(group, choice) {
      if (choices.has(group) && choices.get(group) !== choice)
        throw Error('Impossible exclusive join: ' + id)
      choices.set(group, choice)
    }
    if (item.exclusive) add(item.exclusive, id)
    for (const parent of item.requires)
      for (const [group, choice] of visit(parent)) add(group, choice)
    pending.delete(id)
    done.set(id, choices)
    return choices
  }
  for (const { id } of items) visit(id)
  return byId
}

const index = validateCatalogue(catalogue)
export const itemById = (id) => index.get(id)

// Only the original gyrostat family has an array on disk. All new fittings,
// including grades, are keyed by permanent ID, independently of display order.
export function receipt(upgrades, id) {
  if (id === 'boreas-1' || id === 'boreas-2') return upgrades?.boreas?.[id === 'boreas-1' ? 0 : 1]
  return upgrades && Object.hasOwn(upgrades, id) ? upgrades[id] : undefined
}

export function setReceipt(upgrades, id, record) {
  if (id === 'boreas-1' || id === 'boreas-2') {
    if (record) (upgrades.boreas ??= []).push(record)
    else if (upgrades.boreas.pop() && !upgrades.boreas.length) delete upgrades.boreas
  } else if (record || id === 'trim') upgrades[id] = record ?? null
  else delete upgrades[id]
}

// Installation, eligibility and supply answer three different questions.
// A superseded fitting is still owned and still satisfies prerequisites.
export function inventory(upgrades, items = catalogue, flags = releases) {
  const owned = new Set()
  const replaced = new Map(), chosen = new Map(), children = new Map()
  for (const item of items) {
    if (!item.standard && !receipt(upgrades, item.id)) continue
    owned.add(item.id)
    if (item.replaces) replaced.set(item.replaces, item)
    if (item.exclusive) chosen.set(item.exclusive, item)
    for (const id of item.requires) {
      if (!children.has(id)) children.set(id, [])
      children.get(id).push(item)
    }
  }
  const states = new Map()
  for (const item of items) {
    const installed = owned.has(item.id)
    const missing = item.requires.filter((id) => !owned.has(id))
    const blockedBy = !installed && chosen.get(item.exclusive)
    states.set(item.id, {
      item, installed, active: installed && !replaced.has(item.id),
      paid: receipt(upgrades, item.id),
      replacedBy: replaced.get(item.id),
      dependants: children.get(item.id) ?? [],
      revealed: installed || !missing.length,
      missing, blockedBy,
      stocked: !item.release || !!flags[item.release],
    })
  }
  return states
}

// Parents contribute first. A tune can override a drive's speed independently
// of where the two entries happen to appear in the printed catalogue.
export function specification(upgrades, items = catalogue) {
  const stats = {
    speed: 122.4, fullBurn: 1, cruiseBurn: 1, accelerationTime: 1, capacity: 4100,
    turnRadius: 1, scoutDamage: 1, bridgeDamage: 1,
  }
  const states = inventory(upgrades, items)
  const applied = new Set()
  function apply(state) {
    if (!state?.installed || applied.has(state)) return
    applied.add(state)
    for (const id of state.item.requires) apply(states.get(id))
    if (state.active) Object.assign(stats, state.item.effect)
  }
  for (const state of states.values()) apply(state)
  return stats
}
