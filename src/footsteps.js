// Six individual heel-to-toe recordings per surface, 400 ms apart.
const surfaces = ['carpet', 'wood', 'metal', 'linoleum', 'concrete']
const takes = 6
const spacing = 0.4

export function floorMaterial({ level, onBridge, x, y, nav }) {
  if (onBridge) return 'wood'
  if (level === 'apron') return 'concrete'
  if (level === 'stage') return y < nav.access.stage[2] ? 'metal' : 'wood'
  if (level === 'galley') return 'linoleum'
  if (level === 'boarding' || level === 'landing' || x < 64 || x >= 94) return 'metal'
  // The washrooms have a linoleum inset. The aisle outside is still carpeted.
  if (Math.abs(Math.abs(y) - 3.55) < 2.07) {
    const side = y < 0 ? 'port' : 'starboard'
    const inset = nav.passengerRooms.some(
      (room) => room.type === 'bathroom' && room.side === side && Math.abs(x - room.station) < 1.75,
    )
    if (inset) return 'linoleum'
  }
  return 'carpet'
}

export function footsteps(context, buffer, master) {
  let previous = -1
  let side = 1
  return (walk, speed, kind) => {
    const rung = kind === 'rung'
    const landing = kind === 'touchdown'
    const surface = rung ? 'metal' : floorMaterial(walk)
    const pace = Math.min(1, speed / 5)
    const take = (previous + 1 + Math.floor(Math.random() * (previous < 0 ? takes : takes - 1))) % takes
    previous = take
    side *= -1
    const source = context.createBufferSource()
    source.buffer = buffer
    const pitch = rung ? 1.14 : landing ? 0.89 : 0.95 + 0.11 * pace
    source.playbackRate.value = pitch * (0.97 + 0.06 * Math.random())
    const gain = context.createGain()
    gain.gain.value = rung ? 0.36 : landing ? 0.58 + 0.5 * pace : 0.32 + 0.36 * pace
    const pan = context.createStereoPanner()
    pan.pan.value = landing ? 0 : side * 0.12
    source.connect(gain).connect(pan).connect(master)
    source.start(0, (surfaces.indexOf(surface) * takes + take) * spacing, spacing)
  }
}
